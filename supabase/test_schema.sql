-- Teste local (Postgres puro). Simula o ambiente Supabase e tenta "fazer batota".
-- Uso: psql -v ON_ERROR_STOP=1 -f supabase/test_schema.sql
\set ON_ERROR_STOP on
drop schema if exists auth cascade; drop schema if exists public cascade; create schema public;
drop schema if exists t cascade; create schema t;
do $$ begin
  if not exists (select 1 from pg_roles where rolname='anon') then create role anon nologin; end if;
  if not exists (select 1 from pg_roles where rolname='authenticated') then create role authenticated nologin; end if;
  if not exists (select 1 from pg_roles where rolname='service_role') then create role service_role nologin bypassrls; end if;
end $$;
create schema auth;
create table auth.users(id uuid primary key default gen_random_uuid(), email text, raw_user_meta_data jsonb default '{}'::jsonb, phone text);
create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub', true),'')::uuid $$;
grant usage on schema public, auth to anon, authenticated, service_role;
alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
alter default privileges in schema public grant all on functions to anon, authenticated, service_role;
drop publication if exists supabase_realtime; create publication supabase_realtime;
\i supabase/schema.sql
grant all on all tables in schema public to service_role;

create table t.res(name text, ok boolean);
grant all on schema t to public; grant all on t.res to public;
create function t.chk(n text, c boolean) returns void language sql as $$ insert into t.res values (n, coalesce(c,false)) $$;
create function t.fails(n text, q text) returns void language plpgsql as $$
begin
  begin execute q; insert into t.res values (n, false);
  exception when others then insert into t.res values (n, true); end;
end $$;
create function t.as_user(u uuid) returns void language plpgsql as $$
begin perform set_config('request.jwt.claim.sub', u::text, true); execute 'set local role authenticated'; end $$;

do $$
declare A uuid; B uuid; C uuid; D uuid; E uuid; ADM uuid; v int; n int; r record;
begin
  insert into auth.users(email, raw_user_meta_data) values ('a@x.com','{"full_name":"Cliente A"}') returning id into A;
  insert into auth.users(email) values ('b@x.com') returning id into B;
  insert into auth.users(email) values ('c@x.com') returning id into C;
  insert into auth.users(email) values ('d@x.com') returning id into D;
  insert into auth.users(email) values ('e@x.com') returning id into E;
  insert into auth.users(email) values ('adm@x.com') returning id into ADM;
  insert into public.admins values (ADM);

  perform t.chk('novo utilizador recebe perfil e 60 moedas', (select coins_balance from public.user_private where user_id=B)=60);

  -- cliente A cria pedido + contacto
  perform t.as_user(A);
  insert into public.leads(id, author_uid, service_name, masked_phone) values ('lead1', A, 'Canalizador', '+258 84 *** ****');
  insert into public.lead_contacts(lead_id, author_uid, client_name, phone) values ('lead1', A, 'Cliente A', '+258 84 111 2222');
  reset role;

  -- B não vê o contacto antes de desbloquear
  perform t.as_user(B);
  select count(*) into n from public.lead_contacts; perform t.chk('B não vê contacto antes de pagar', n=0);
  perform t.fails('B não pode inventar moedas (update direto)', $q$update public.user_private set coins_balance=99999 where user_id=auth.uid()$q$);
  perform t.fails('B não pode inserir unlock grátis', $q$insert into public.unlocks(lead_id,pro_uid,cost_coins) values ('lead1',auth.uid(),8)$q$);
  perform t.fails('B não pode forjar transação', $q$insert into public.transactions(id,owner_uid,kind,type) values ('x',auth.uid(),'coin','TOPUP')$q$);
  perform t.fails('B não pode creditar via credit_topup', $q$select public.credit_topup(auth.uid(),0,500,'w1','c1','a','b','c','d','mpesa',100)$q$);
  perform t.fails('B não pode reembolsar (não é admin)', $q$select public.admin_refund_coins(auth.uid(),50,'r1','a','b')$q$);
  update public.profiles set kyc_status='Verificado', display_name='Pro B' where id=auth.uid();
  reset role;
  perform t.chk('B não consegue auto-verificar KYC (mas muda o nome)', (select kyc_status='Pendente' and display_name='Pro B' from public.profiles where id=B));

  -- B envia Passaporte (com validade) como documento de identidade
  perform t.as_user(B);
  perform t.fails('documento com validade expirada é recusado', $q$update public.user_private set id_document_expiry=current_date-1 where user_id=auth.uid()$q$);
  update public.user_private set id_document_type='Passaporte', id_document_number='AB1234567', id_document_expiry=current_date+400, id_document_url='data:image/png;base64,AAAA' where user_id=auth.uid();
  perform t.fails('tipo de documento inválido é recusado', $q$update public.user_private set id_document_type='Cartao' where user_id=auth.uid()$q$);
  update public.user_private set id_document_type='DIRE' where user_id=auth.uid();
  update public.user_private set id_document_type='Passaporte' where user_id=auth.uid();
  perform t.fails('B não pode ter mais de 5 categorias', $q$update public.profiles set pro_categories=array['a','b','c','d','e','f'] where id=auth.uid()$q$);
  update public.profiles set pro_categories=array['Eletricista','Canalizador'] where id=auth.uid();
  reset role;
  perform t.chk('B guarda Passaporte + número + validade', (select id_document_type='Passaporte' and id_document_number='AB1234567' and id_document_expiry>current_date from public.user_private where user_id=B));
  perform t.chk('B guarda categorias', (select cardinality(pro_categories)=2 from public.profiles where id=B));
  perform t.chk('enviar Passaporte não verifica o KYC', (select kyc_status='Pendente' from public.profiles where id=B));

  -- sem aprovação do admin, não desbloqueia ofertas
  perform t.as_user(B);
  perform t.fails('B sem aprovação não desbloqueia', $q$select * from public.unlock_lead('lead1','tx-x','a','b')$q$);
  reset role;

  -- admin: não aprova documento sem validade / expirado; aprova documento válido
  perform t.as_user(ADM);
  update public.profiles set kyc_status='Verificado' where id=B;
  reset role;
  perform t.chk('admin aprova B com documento válido', (select kyc_status='Verificado' from public.profiles where id=B));
  perform t.as_user(B);
  update public.user_private set id_document_number='AB7654321' where user_id=auth.uid();
  reset role;
  perform t.chk('trocar o documento volta o estado a Pendente', (select kyc_status='Pendente' from public.profiles where id=B));
  perform set_config('request.jwt.claim.sub','',true);
  update public.user_private set id_document_expiry=current_date-5 where user_id=B;
  perform t.as_user(ADM);
  perform t.fails('admin não aprova documento expirado', $q$update public.profiles set kyc_status='Verificado' where id=B$q$);
  reset role;
  perform set_config('request.jwt.claim.sub','',true);
  update public.user_private set id_document_expiry=current_date+300 where user_id=B;
  perform t.as_user(ADM);
  update public.profiles set kyc_status='Verificado' where id=B;
  reset role;
  perform t.chk('admin aprova B depois de validade corrigida', (select kyc_status='Verificado' from public.profiles where id=B));
  perform t.as_user(C);
  update public.user_private set id_document_number='C1', id_document_url='x' where user_id=auth.uid();
  reset role;
  perform t.as_user(ADM);
  perform t.fails('admin não aprova documento sem validade', $q$update public.profiles set kyc_status='Verificado' where id=(select user_id from public.user_private where id_document_number='C1')$q$);
  reset role;

  -- B desbloqueia
  perform t.as_user(B);
  select * into r from public.unlock_lead('lead1','tx-b1','Desbloqueio','Canalizador');
  perform t.chk('B recebe o contacto ao pagar', r.phone='+258 84 111 2222');
  select coins_balance into v from public.user_private where user_id=B;
  perform t.chk('B pagou 8 moedas (60→52)', v=52);
  select * into r from public.unlock_lead('lead1','tx-b2','Desbloqueio','Canalizador');
  select coins_balance into v from public.user_private where user_id=B;
  perform t.chk('segundo desbloqueio não cobra outra vez', v=52);
  select count(*) into n from public.lead_contacts; perform t.chk('B agora vê o contacto', n=1);
  reset role;

  -- aprova C, D e E (documento válido) para poderem desbloquear
  perform set_config('request.jwt.claim.sub','',true);
  update public.user_private set id_document_number='X12345', id_document_url='data:image/png;base64,AAAA', id_document_expiry=current_date+200 where user_id in (C,D,E);
  update public.profiles set kyc_status='Verificado' where id in (C,D,E);
  -- C não vê contacto
  perform t.as_user(C);
  select count(*) into n from public.lead_contacts; perform t.chk('C (sem pagar) não vê contacto', n=0);
  reset role;

  -- sem moedas
  update public.user_private set coins_balance=3 where user_id=D;
  perform t.as_user(D);
  perform t.fails('sem moedas suficientes não desbloqueia', $q$select * from public.unlock_lead('lead1','tx-d1','a','b')$q$);
  reset role;
  perform t.chk('saldo de D intacto', (select coins_balance from public.user_private where user_id=D)=3);

  -- registo por telemóvel: metadados -> perfil, categorias (máx. 5) e conta privada
  insert into auth.users(email, phone, raw_user_meta_data)
    values (null, '258841234567', '{"full_name":"Pro Tel","portal":"profissional","contact_email":"pro@tel.mz","categories":["a","b","c","d","e","f","g"]}');
  perform t.chk('registo por telemóvel guarda telefone, email e papel', (select p.phone='+258841234567' and p.email='pro@tel.mz' and f.role='profissional' from public.user_private p join public.profiles f on f.id=p.user_id where p.phone='+258841234567'));
  perform t.chk('registo limita a 5 categorias', (select cardinality(pro_categories)=5 from public.profiles where display_name='Pro Tel'));
  perform t.chk('login por email devolve o telemóvel', public.login_phone_for_email('PRO@tel.mz')='258841234567');
  insert into auth.users(email, phone, raw_user_meta_data) values (null, '258821111111', '{"full_name":"Hack","portal":"admin"}');
  perform t.chk('papel inválido cai para profissional (nunca admin)', (select role='profissional' from public.profiles where display_name='Hack'));

  -- limite de 3 profissionais
  perform t.as_user(C); perform public.unlock_lead('lead1','tx-c1','a','b'); reset role;
  perform t.as_user(E); perform public.unlock_lead('lead1','tx-e1','a','b'); reset role;
  perform t.chk('3 desbloqueios => lead cheio', (select status='full' and unlocks_count=3 from public.leads where id='lead1'));
  update public.user_private set coins_balance=60 where user_id=D;
  perform t.as_user(D);
  perform t.fails('4º profissional não desbloqueia', $q$select * from public.unlock_lead('lead1','tx-d2','a','b')$q$);
  reset role;
  perform t.as_user(A);
  perform t.fails('autor não desbloqueia o próprio pedido', $q$select * from public.unlock_lead('lead1','tx-a1','a','b')$q$);
  reset role;

  -- avaliações
  perform t.as_user(C);
  perform t.fails('C não pode avaliar pedido de A', $q$insert into public.reviews(id,author_uid,lead_id,rating) values ('rv1',auth.uid(),'lead1',1)$q$);
  reset role;
  perform t.as_user(A);
  insert into public.reviews(id,author_uid,lead_id,rating,comment) values ('rv2',A,'lead1',5,'ótimo');
  reset role;
  perform t.chk('A avalia o seu pedido', (select count(*)=1 from public.reviews));

  -- anon
  execute 'set local role anon';
  select count(*) into n from public.leads; perform t.chk('anon vê pedidos públicos', n=1);
  perform t.fails('anon não lê contactos', $q$select * from public.lead_contacts$q$);
  perform t.fails('anon não lê contas privadas', $q$select * from public.user_private$q$);
  reset role;

  -- servidor (service_role) credita; idempotente
  execute 'set local role service_role';
  perform public.credit_topup(D, 100, 50, 'w-1','c-1','Carregamento','d','Compra','d','mpesa',100);
  perform public.credit_topup(D, 100, 50, 'w-1','c-1','Carregamento','d','Compra','d','mpesa',100);
  reset role;
  perform t.chk('top-up credita 50 moedas uma só vez (60→110)', (select coins_balance=110 and wallet_balance_mzn=100 from public.user_private where user_id=D));

  -- admin reembolsa
  perform t.as_user(ADM);
  perform public.admin_refund_coins(D, 8, 'rf-1','Reembolso','spam');
  reset role;
  perform t.chk('admin reembolsa 8 moedas', (select coins_balance=118 from public.user_private where user_id=D));

  -- candidatura herda dono da vaga
  perform t.as_user(A);
  insert into public.vacancies(id, owner_uid, title) values ('v1', A, 'Pedreiro');
  reset role;
  perform t.as_user(B);
  insert into public.applications(id, vacancy_id, vacancy_owner_uid, candidate_uid, candidate_name) values ('ap1','v1',B,B,'Pro B');
  reset role;
  perform t.chk('candidatura: dono da vaga definido pelo servidor', (select vacancy_owner_uid=A from public.applications where id='ap1'));
  perform t.as_user(C);
  select count(*) into n from public.applications; perform t.chk('terceiros não veem candidaturas', n=0);
  reset role;
end $$;

select case when ok then 'PASS' else 'FAIL' end as resultado, name from t.res order by ok, name;
select count(*) filter (where not ok) as falhas, count(*) as total from t.res;
