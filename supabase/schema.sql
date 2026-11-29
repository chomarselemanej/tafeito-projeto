-- =====================================================================
-- TáFeito — esquema Supabase (substitui Firebase Auth + Firestore)
-- Executar UMA vez no SQL Editor do Supabase. É seguro voltar a correr.
-- =====================================================================

-- ---------- TABELAS ----------
create table if not exists public.profiles (
  id            uuid primary key references auth.users(id) on delete cascade,
  display_name  text not null default 'Utilizador TáFeito' check (char_length(display_name) <= 100),
  role          text not null default 'profissional',
  kyc_status    text not null default 'Pendente' check (kyc_status in ('Pendente','Em análise','Verificado','Rejeitado')),
  availability  text not null default 'NOW' check (availability in ('NOW','TODAY','PAUSE_TOMORROW','OFFLINE')),
  pro_bio       text not null default 'Prestador de serviços registado na plataforma TáFeito.' check (char_length(pro_bio) <= 500),
  province      text not null default 'Maputo Cidade',
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);

create table if not exists public.user_private (
  user_id            uuid primary key references auth.users(id) on delete cascade,
  email              text not null default '',
  phone              text not null default '',
  wallet_balance_mzn numeric not null default 0 check (wallet_balance_mzn >= 0),
  coins_balance      integer not null default 60 check (coins_balance >= 0),
  id_document_url    text not null default '' check (char_length(id_document_url) <= 400000),
  id_document_type   text not null default 'BI' check (id_document_type in ('BI','Passaporte','DIRE')),
  id_document_number text not null default '' check (char_length(id_document_number) <= 20),
  id_document_expiry date,
  company_sector     text not null default '' check (char_length(company_sector) <= 120),
  company_nuit       text not null default '' check (char_length(company_nuit) <= 30),
  updated_at         timestamptz not null default now()
);

-- Bases de dados já criadas antes: acrescenta as colunas novas (seguro repetir)
alter table public.user_private add column if not exists id_document_type   text not null default 'BI';
alter table public.user_private add column if not exists id_document_number text not null default '';
alter table public.user_private add column if not exists id_document_expiry date;
alter table public.user_private add column if not exists company_sector     text not null default '';
alter table public.user_private add column if not exists company_nuit       text not null default '';
alter table public.user_private drop constraint if exists user_private_id_document_type_check;
alter table public.user_private drop constraint if exists user_private_id_document_type_chk;
alter table public.user_private add constraint user_private_id_document_type_chk check (id_document_type in ('BI','Passaporte','DIRE'));
do $$ begin
  alter table public.user_private add constraint user_private_id_document_number_chk check (char_length(id_document_number) <= 20);
exception when duplicate_object then null; end $$;
do $$ begin
  alter table public.user_private add constraint user_private_company_chk check (char_length(company_sector) <= 120 and char_length(company_nuit) <= 30);
exception when duplicate_object then null; end $$;

-- Categorias de trabalho do profissional (até 5) para as notificações de ofertas
alter table public.profiles add column if not exists pro_categories text[] not null default '{}';
do $$ begin
  alter table public.profiles add constraint profiles_pro_categories_chk check (cardinality(pro_categories) <= 5);
exception when duplicate_object then null; end $$;

create table if not exists public.admins (
  user_id uuid primary key references auth.users(id) on delete cascade
);

create table if not exists public.leads (
  id                  text primary key check (char_length(id) <= 128),
  author_uid          uuid not null references auth.users(id) on delete cascade,
  service_name        text not null check (char_length(service_name) <= 120),
  specialty_id        text not null default '' check (char_length(specialty_id) <= 32),
  description         text not null default '' check (char_length(description) <= 1000),
  province            text not null default 'Maputo Cidade',
  city                text not null default 'Maputo Cidade',
  bairro              text not null default 'Centro',
  space_type          text not null default 'Casa',
  materials_provider  text not null default 'Profissional fornece',
  urgency             text not null default 'Urgente',
  preferred_date      text,
  preferred_time_slot text,
  masked_phone        text not null default '',
  unlock_cost         integer not null default 40 check (unlock_cost between 0 and 10000),
  unlock_cost_coins   integer not null default 8 check (unlock_cost_coins between 1 and 500),
  unlocks_count       integer not null default 0 check (unlocks_count >= 0),
  max_unlocks         integer not null default 3 check (max_unlocks between 1 and 10),
  status              text not null default 'open' check (status in ('open','full','completed','cancelled')),
  reported_spam       boolean not null default false,
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now()
);
create index if not exists leads_status_idx on public.leads(status, created_at desc);

-- Contacto real do cliente: separado para nunca ir para a lista pública
create table if not exists public.lead_contacts (
  lead_id               text primary key references public.leads(id) on delete cascade,
  author_uid            uuid not null references auth.users(id) on delete cascade,
  client_name           text not null default 'Cliente',
  phone                 text not null default '',
  address_reference     text,
  latitude              double precision,
  longitude             double precision,
  gps_accuracy_meters   double precision,
  created_at            timestamptz not null default now()
);

create table if not exists public.unlocks (
  lead_id    text not null references public.leads(id) on delete cascade,
  pro_uid    uuid not null references auth.users(id) on delete cascade,
  pro_name   text not null default '',
  cost_coins integer not null,
  created_at timestamptz not null default now(),
  primary key (lead_id, pro_uid)
);

create table if not exists public.vacancies (
  id              text primary key check (char_length(id) <= 128),
  owner_uid       uuid not null references auth.users(id) on delete cascade,
  company_name    text not null default 'Empresa',
  title           text not null default 'Vaga',
  province        text not null default 'Maputo Cidade',
  city_zone       text not null default 'Centro',
  duration        text not null default 'Tempo Inteiro',
  min_experience  text not null default '1 ano',
  contract_type   text not null default '',
  salary_mzn      text not null default 'A combinar',
  description     text not null default '' check (char_length(description) <= 1200),
  status          text not null default 'Aberta' check (status in ('Aberta','Encerrada')),
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);

create table if not exists public.applications (
  id                 text primary key check (char_length(id) <= 128),
  vacancy_id         text not null references public.vacancies(id) on delete cascade,
  vacancy_owner_uid  uuid not null references auth.users(id) on delete cascade,
  candidate_uid      uuid not null references auth.users(id) on delete cascade,
  candidate_name     text not null default 'Candidato',
  phone              text not null default '',
  province           text not null default 'Maputo Cidade',
  experience         text not null default '1 ano',
  note               text not null default '' check (char_length(note) <= 600),
  status             text not null default 'Pendente',
  interview_date     text,
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now()
);

create table if not exists public.transactions (
  id          text primary key check (char_length(id) <= 128),
  owner_uid   uuid not null references auth.users(id) on delete cascade,
  kind        text not null check (kind in ('wallet','coin')),
  type        text not null,
  label       text not null default '',
  detail      text not null default '',
  amount_mzn  numeric,
  coins_delta integer,
  provider    text,
  created_at  timestamptz not null default now()
);
create index if not exists transactions_owner_idx on public.transactions(owner_uid, created_at desc);

create table if not exists public.reviews (
  id          text primary key check (char_length(id) <= 128),
  author_uid  uuid not null references auth.users(id) on delete cascade,
  lead_id     text not null references public.leads(id) on delete cascade,
  client_name text not null default 'Cliente',
  pro_name    text not null default 'Profissional',
  rating      integer not null check (rating between 1 and 5),
  comment     text not null default '' check (char_length(comment) <= 600),
  created_at  timestamptz not null default now()
);

-- ---------- FUNÇÕES AUXILIARES ----------
create or replace function public.is_admin()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.admins where user_id = auth.uid());
$$;

create or replace function public.touch_updated_at()
returns trigger language plpgsql as $$
begin new.updated_at = now(); return new; end $$;

-- Documento de identidade: nunca aceitar validade expirada; trocar o documento volta o estado a "Pendente"
create or replace function public.guard_user_private_doc()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is not null and not public.is_admin() then
    if new.id_document_expiry is distinct from old.id_document_expiry
       and new.id_document_expiry is not null and new.id_document_expiry <= current_date then
      raise exception 'documento_expirado: a data de validade do documento já passou';
    end if;
    if new.id_document_url is distinct from old.id_document_url
       or new.id_document_type is distinct from old.id_document_type
       or new.id_document_number is distinct from old.id_document_number
       or new.id_document_expiry is distinct from old.id_document_expiry then
      perform set_config('tafeito.kyc_reset', '1', true);
      update public.profiles set kyc_status = 'Pendente' where id = new.user_id and kyc_status <> 'Pendente';
      perform set_config('tafeito.kyc_reset', '', true);
    end if;
  end if;
  return new;
end $$;
drop trigger if exists trg_user_private_doc on public.user_private;
create trigger trg_user_private_doc before update on public.user_private
  for each row execute function public.guard_user_private_doc();

-- Login por email: devolve o telemóvel (conta criada com telemóvel + palavra-passe)
create or replace function public.login_phone_for_email(p_email text)
returns text language sql stable security definer set search_path = public, auth as $$
  select u.phone from auth.users u join public.user_private p on p.user_id = u.id
  where lower(p.email) = lower(trim(p_email)) and coalesce(u.phone, '') <> '' limit 1;
$$;
revoke all on function public.login_phone_for_email(text) from public;
grant execute on function public.login_phone_for_email(text) to anon, authenticated;

drop trigger if exists trg_profiles_touch on public.profiles;
create trigger trg_profiles_touch before update on public.profiles
  for each row execute function public.touch_updated_at();
drop trigger if exists trg_leads_touch on public.leads;
create trigger trg_leads_touch before update on public.leads
  for each row execute function public.touch_updated_at();
drop trigger if exists trg_vacancies_touch on public.vacancies;
create trigger trg_vacancies_touch before update on public.vacancies
  for each row execute function public.touch_updated_at();
drop trigger if exists trg_applications_touch on public.applications;
create trigger trg_applications_touch before update on public.applications
  for each row execute function public.touch_updated_at();
drop trigger if exists trg_user_private_touch on public.user_private;
create trigger trg_user_private_touch before update on public.user_private
  for each row execute function public.touch_updated_at();

-- Novo utilizador (Google ou telemóvel + palavra-passe): cria perfil + conta privada com 60 moedas
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  v_name text;
  v_meta jsonb := coalesce(new.raw_user_meta_data, '{}'::jsonb);
  v_portal text;
  v_cats text[];
  v_contact_email text;
  v_phone text;
begin
  v_name := left(coalesce(
    nullif(v_meta->>'full_name', ''),
    nullif(v_meta->>'name', ''),
    nullif(split_part(coalesce(new.email, ''), '@', 1), ''),
    'Utilizador TáFeito'), 100);
  v_portal := case when v_meta->>'portal' in ('cliente','profissional','empresa') then v_meta->>'portal' else 'profissional' end;
  v_cats := coalesce(array(
    select left(c, 60) from jsonb_array_elements_text(
      case when jsonb_typeof(v_meta->'categories') = 'array' then v_meta->'categories' else '[]'::jsonb end
    ) as c limit 5), '{}');
  v_contact_email := left(coalesce(nullif(new.email, ''), nullif(v_meta->>'contact_email', ''), ''), 120);
  v_phone := case when coalesce(new.phone, '') <> '' then '+' || left(new.phone, 20) else '' end;

  insert into public.profiles (id, display_name, role, pro_categories)
    values (new.id, v_name, v_portal, v_cats) on conflict do nothing;
  insert into public.user_private (user_id, email, phone, company_sector, company_nuit)
    values (new.id, v_contact_email, v_phone,
            left(coalesce(v_meta->>'company_sector', ''), 120), left(coalesce(v_meta->>'company_nuit', ''), 30))
    on conflict do nothing;
  return new;
end $$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- Utilizadores que já existam antes do trigger
insert into public.profiles (id, display_name)
  select u.id, left(coalesce(nullif(u.raw_user_meta_data->>'full_name',''), split_part(coalesce(u.email,''),'@',1), 'Utilizador TáFeito'), 100)
  from auth.users u on conflict do nothing;
insert into public.user_private (user_id, email)
  select u.id, left(coalesce(u.email,''),120) from auth.users u on conflict do nothing;

-- O cliente NÃO pode alterar papel nem estado KYC (só o admin).
-- O admin só pode VERIFICAR quem tem documento com número e data de validade ainda válida.
create or replace function public.guard_profile_update()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  v_doc record;
begin
  if auth.uid() is not null and not public.is_admin() then
    new.role := old.role;
    new.id := old.id;
    -- única exceção: o sistema repõe "Pendente" quando o utilizador troca o documento
    if not (coalesce(current_setting('tafeito.kyc_reset', true), '') = '1' and new.kyc_status = 'Pendente') then
      new.kyc_status := old.kyc_status;
    end if;
  elsif auth.uid() is not null and new.kyc_status = 'Verificado' and old.kyc_status is distinct from 'Verificado' then
    select id_document_url, id_document_number, id_document_expiry into v_doc
      from public.user_private where user_id = new.id;
    if not found or coalesce(v_doc.id_document_url, '') = '' or coalesce(v_doc.id_document_number, '') = '' then
      raise exception 'documento_em_falta: o utilizador ainda não enviou o documento de identidade';
    end if;
    if v_doc.id_document_expiry is null or v_doc.id_document_expiry <= current_date then
      raise exception 'documento_expirado: a data de validade falta ou já passou';
    end if;
  end if;
  return new;
end $$;
drop trigger if exists trg_profiles_guard on public.profiles;
create trigger trg_profiles_guard before update on public.profiles
  for each row execute function public.guard_profile_update();

-- A candidatura herda sempre o dono da vaga (o cliente não escolhe)
create or replace function public.set_application_owner()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  select owner_uid into new.vacancy_owner_uid from public.vacancies where id = new.vacancy_id;
  if new.vacancy_owner_uid is null then raise exception 'vaga_inexistente'; end if;
  return new;
end $$;
drop trigger if exists trg_applications_owner on public.applications;
create trigger trg_applications_owner before insert on public.applications
  for each row execute function public.set_application_owner();

-- ---------- MOEDAS: SÓ ATRAVÉS DE FUNÇÕES SEGURAS ----------

-- Desbloquear contacto: desconta moedas, regista e devolve o contacto, tudo atómico.
create or replace function public.unlock_lead(p_lead_id text, p_tx_id text, p_label text, p_detail text)
returns table (client_name text, phone text)
language plpgsql security definer set search_path = public as $$
declare
  v_uid uuid := auth.uid();
  v_lead public.leads%rowtype;
  v_cost integer;
  v_pro text;
begin
  if v_uid is null then raise exception 'not_authenticated'; end if;

  select * into v_lead from public.leads where id = p_lead_id for update;
  if not found then raise exception 'lead_not_found'; end if;

  -- já desbloqueado: devolve o contacto sem cobrar outra vez
  if exists (select 1 from public.unlocks where lead_id = p_lead_id and pro_uid = v_uid) then
    return query select c.client_name, c.phone from public.lead_contacts c where c.lead_id = p_lead_id;
    return;
  end if;

  -- só profissionais aprovados pelo administrador (com documento válido) podem desbloquear ofertas
  if coalesce((select kyc_status from public.profiles where id = v_uid), '') <> 'Verificado' then
    raise exception 'kyc_required';
  end if;

  if v_lead.author_uid = v_uid then raise exception 'own_lead'; end if;
  if v_lead.status <> 'open' or v_lead.unlocks_count >= v_lead.max_unlocks then raise exception 'lead_full'; end if;

  v_cost := v_lead.unlock_cost_coins;

  perform 1 from public.user_private where user_id = v_uid for update;
  if not found then raise exception 'no_account'; end if;
  if (select coins_balance from public.user_private where user_id = v_uid) < v_cost then
    raise exception 'insufficient_coins';
  end if;

  select display_name into v_pro from public.profiles where id = v_uid;

  update public.user_private set coins_balance = coins_balance - v_cost where user_id = v_uid;
  insert into public.unlocks (lead_id, pro_uid, pro_name, cost_coins)
    values (p_lead_id, v_uid, coalesce(v_pro, ''), v_cost);
  update public.leads
    set unlocks_count = unlocks_count + 1,
        status = case when unlocks_count + 1 >= max_unlocks then 'full' else 'open' end
    where id = p_lead_id;
  insert into public.transactions (id, owner_uid, kind, type, label, detail, coins_delta)
    values (left(p_tx_id, 128), v_uid, 'coin', 'UNLOCK',
            left(coalesce(nullif(p_label, ''), 'Desbloqueio de Contacto'), 100),
            left(coalesce(p_detail, v_lead.service_name), 240), -v_cost)
    on conflict (id) do nothing;

  return query select c.client_name, c.phone from public.lead_contacts c where c.lead_id = p_lead_id;
end $$;

-- Denunciar pedido como spam (qualquer utilizador com sessão)
create or replace function public.report_lead_spam(p_lead_id text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'not_authenticated'; end if;
  update public.leads set reported_spam = true where id = p_lead_id;
end $$;

-- Reembolso feito pelo admin
create or replace function public.admin_refund_coins(p_user uuid, p_coins integer, p_tx_id text, p_label text, p_detail text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'forbidden'; end if;
  if p_coins <= 0 or p_coins > 1000 then raise exception 'invalid_amount'; end if;
  update public.user_private set coins_balance = coins_balance + p_coins where user_id = p_user;
  insert into public.transactions (id, owner_uid, kind, type, label, detail, coins_delta)
    values (left(p_tx_id, 128), p_user, 'coin', 'REFUND',
            left(coalesce(nullif(p_label, ''), 'Reembolso de Moedas'), 100),
            left(coalesce(p_detail, 'Reembolso de pedido denunciado'), 240), p_coins)
    on conflict (id) do nothing;
end $$;

-- Crédito de carregamento: SÓ o servidor (service_role) depois de o pagamento confirmar.
create or replace function public.credit_topup(
  p_user uuid, p_wallet_delta numeric, p_coins integer,
  p_wallet_tx_id text, p_coin_tx_id text,
  p_wallet_label text, p_wallet_detail text,
  p_coin_label text, p_coin_detail text,
  p_provider text, p_amount_mzn numeric)
returns void language plpgsql security definer set search_path = public as $$
begin
  if exists (select 1 from public.transactions where id = left(p_wallet_tx_id, 128)) then
    return; -- idempotente: não credita duas vezes
  end if;
  update public.user_private
    set wallet_balance_mzn = least(10000000, wallet_balance_mzn + greatest(0, p_wallet_delta)),
        coins_balance = least(1000000, coins_balance + greatest(0, p_coins))
    where user_id = p_user;
  insert into public.transactions (id, owner_uid, kind, type, label, detail, amount_mzn, provider)
    values (left(p_wallet_tx_id, 128), p_user, 'wallet', 'TOPUP', left(p_wallet_label, 100), left(p_wallet_detail, 240), p_wallet_delta, p_provider);
  insert into public.transactions (id, owner_uid, kind, type, label, detail, coins_delta, amount_mzn, provider)
    values (left(p_coin_tx_id, 128), p_user, 'coin', 'TOPUP', left(p_coin_label, 100), left(p_coin_detail, 240), p_coins, p_amount_mzn, p_provider);
end $$;

revoke all on function public.credit_topup(uuid, numeric, integer, text, text, text, text, text, text, text, numeric) from public, anon, authenticated;
grant execute on function public.credit_topup(uuid, numeric, integer, text, text, text, text, text, text, text, numeric) to service_role;
revoke all on function public.admin_refund_coins(uuid, integer, text, text, text) from public, anon;
grant execute on function public.admin_refund_coins(uuid, integer, text, text, text) to authenticated;
revoke all on function public.unlock_lead(text, text, text, text) from public, anon;
grant execute on function public.unlock_lead(text, text, text, text) to authenticated;
revoke all on function public.report_lead_spam(text) from public, anon;
grant execute on function public.report_lead_spam(text) to authenticated;

-- ---------- SEGURANÇA (RLS) ----------
alter table public.profiles      enable row level security;
alter table public.user_private  enable row level security;
alter table public.admins        enable row level security;
alter table public.leads         enable row level security;
alter table public.lead_contacts enable row level security;
alter table public.unlocks       enable row level security;
alter table public.vacancies     enable row level security;
alter table public.applications  enable row level security;
alter table public.transactions  enable row level security;
alter table public.reviews       enable row level security;

-- profiles
drop policy if exists profiles_select on public.profiles;
create policy profiles_select on public.profiles for select to authenticated
  using (id = auth.uid() or public.is_admin());
drop policy if exists profiles_update on public.profiles;
create policy profiles_update on public.profiles for update to authenticated
  using (id = auth.uid() or public.is_admin()) with check (id = auth.uid() or public.is_admin());

-- user_private: o cliente só pode mexer em telefone / BI ou Passaporte / email, NUNCA em saldos
drop policy if exists user_private_select on public.user_private;
create policy user_private_select on public.user_private for select to authenticated
  using (user_id = auth.uid() or public.is_admin());
drop policy if exists user_private_update on public.user_private;
create policy user_private_update on public.user_private for update to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

-- admins: ninguém lê pelo cliente (is_admin() trata disso)
-- leads: lista pública, criação pelo autor, edição limitada
drop policy if exists leads_select on public.leads;
create policy leads_select on public.leads for select to anon, authenticated
  using (status in ('open','full','completed') or author_uid = auth.uid() or public.is_admin());
drop policy if exists leads_insert on public.leads;
create policy leads_insert on public.leads for insert to authenticated
  with check (author_uid = auth.uid() and unlocks_count = 0 and status = 'open'
              and max_unlocks = 3 and reported_spam = false);
drop policy if exists leads_update on public.leads;
create policy leads_update on public.leads for update to authenticated
  using ((author_uid = auth.uid() and status <> 'completed') or public.is_admin())
  with check (author_uid = auth.uid() or public.is_admin());

-- lead_contacts: autor, admin, ou profissional que desbloqueou
drop policy if exists lead_contacts_select on public.lead_contacts;
create policy lead_contacts_select on public.lead_contacts for select to authenticated
  using (author_uid = auth.uid() or public.is_admin()
         or exists (select 1 from public.unlocks u where u.lead_id = lead_contacts.lead_id and u.pro_uid = auth.uid()));
drop policy if exists lead_contacts_insert on public.lead_contacts;
create policy lead_contacts_insert on public.lead_contacts for insert to authenticated
  with check (author_uid = auth.uid()
              and exists (select 1 from public.leads l where l.id = lead_id and l.author_uid = auth.uid()));

-- unlocks: só leitura (a escrita é feita por unlock_lead)
drop policy if exists unlocks_select on public.unlocks;
create policy unlocks_select on public.unlocks for select to authenticated
  using (pro_uid = auth.uid() or public.is_admin()
         or exists (select 1 from public.leads l where l.id = unlocks.lead_id and l.author_uid = auth.uid()));

-- vacancies
drop policy if exists vacancies_select on public.vacancies;
create policy vacancies_select on public.vacancies for select to anon, authenticated using (true);
drop policy if exists vacancies_insert on public.vacancies;
create policy vacancies_insert on public.vacancies for insert to authenticated
  with check (owner_uid = auth.uid());
drop policy if exists vacancies_update on public.vacancies;
create policy vacancies_update on public.vacancies for update to authenticated
  using (owner_uid = auth.uid() or public.is_admin()) with check (owner_uid = auth.uid() or public.is_admin());

-- applications
drop policy if exists applications_select on public.applications;
create policy applications_select on public.applications for select to authenticated
  using (candidate_uid = auth.uid() or vacancy_owner_uid = auth.uid() or public.is_admin());
drop policy if exists applications_insert on public.applications;
create policy applications_insert on public.applications for insert to authenticated
  with check (candidate_uid = auth.uid() and status = 'Pendente');
drop policy if exists applications_update on public.applications;
create policy applications_update on public.applications for update to authenticated
  using (vacancy_owner_uid = auth.uid() or public.is_admin())
  with check (vacancy_owner_uid = auth.uid() or public.is_admin());

-- transactions: só leitura do próprio histórico
drop policy if exists transactions_select on public.transactions;
create policy transactions_select on public.transactions for select to authenticated
  using (owner_uid = auth.uid() or public.is_admin());

-- reviews: leitura pública; só o autor do pedido avalia
drop policy if exists reviews_select on public.reviews;
create policy reviews_select on public.reviews for select to anon, authenticated using (true);
drop policy if exists reviews_insert on public.reviews;
create policy reviews_insert on public.reviews for insert to authenticated
  with check (author_uid = auth.uid()
              and exists (select 1 from public.leads l where l.id = lead_id and l.author_uid = auth.uid()));

-- ---------- PERMISSÕES POR COLUNA (os saldos nunca são editáveis pelo cliente) ----------
revoke all on all tables in schema public from anon, authenticated;
grant select on public.profiles, public.user_private, public.leads, public.lead_contacts, public.unlocks,
                public.vacancies, public.applications, public.transactions, public.reviews to authenticated;
grant select on public.leads, public.vacancies, public.reviews to anon;

grant update (display_name, pro_bio, availability, kyc_status, role, pro_categories) on public.profiles to authenticated; -- kyc/role são repostos pelo trigger se não for admin
grant update (phone, id_document_url, id_document_type, id_document_number, id_document_expiry, company_sector, company_nuit, email) on public.user_private to authenticated;
grant insert on public.leads to authenticated;
grant update (status, description) on public.leads to authenticated;
grant insert on public.lead_contacts to authenticated;
grant insert on public.vacancies to authenticated;
grant update (status) on public.vacancies to authenticated;
grant insert on public.applications to authenticated;
grant update (status, interview_date) on public.applications to authenticated;
grant insert on public.reviews to authenticated;

-- ---------- TEMPO REAL ----------
do $$ begin
  begin alter publication supabase_realtime add table public.user_private; exception when others then null; end;
  begin alter publication supabase_realtime add table public.profiles;     exception when others then null; end;
  begin alter publication supabase_realtime add table public.transactions; exception when others then null; end;
  begin alter publication supabase_realtime add table public.leads;        exception when others then null; end;
end $$;

-- ---------- ADMINISTRADOR ----------
-- Depois de entrares uma vez com Google, corre (troca pelo teu e-mail):
--   insert into public.admins (user_id)
--   select id from auth.users where lower(email) = lower('chomarselemanej@gmail.com')
--   on conflict do nothing;
