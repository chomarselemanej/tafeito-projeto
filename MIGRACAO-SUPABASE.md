# Migração Firebase → Supabase

## 1. Criar o projeto Supabase
1. supabase.com → *New project* (região mais próxima, por exemplo Europe/Frankfurt) e guarda a palavra-passe da base de dados.
2. *Project Settings → API*: copia o **Project URL**, a chave **anon (ou publishable)** e a chave **service_role**. Esta última é secreta.

## 2. Criar as tabelas e as regras de segurança
1. *SQL Editor → New query*, cola **todo** o conteúdo de `supabase/schema.sql` e carrega *Run*. É seguro repetir.
2. Deve aparecer "Success". Em *Table Editor* ficam 10 tabelas (profiles, user_private, leads, …).

## 3. Ativar o login com Google
1. Google Cloud Console → *APIs e serviços → Credenciais*: podes reutilizar o cliente OAuth que já tinhas ou criar um novo (tipo *Web*).
2. Em *URIs de redirecionamento autorizados* acrescenta: `https://SEU-PROJETO.supabase.co/auth/v1/callback`
3. Supabase → *Authentication → Providers → Google*: ativa e cola o **Client ID** e o **Client Secret**.
4. Supabase → *Authentication → URL Configuration*:
   - **Site URL:** o endereço do Render (`https://algo.onrender.com`)
   - **Redirect URLs:** `https://algo.onrender.com/**` e `http://localhost:3000/**`

## 4. Variáveis no Render (*Environment*)
| Variável | Valor |
| --- | --- |
| `VITE_SUPABASE_URL` | Project URL |
| `VITE_SUPABASE_ANON_KEY` | chave anon/publishable |
| `SUPABASE_SERVICE_ROLE_KEY` | chave service_role (secreta) |
| `ADMIN_EMAIL` | o teu e-mail de administrador |
| `OTP_HMAC_SECRET` | texto longo e aleatório |
| `GEMINI_API_KEY` | a tua chave |
| `NODE_VERSION` | `22` |

As variáveis `VITE_*` entram na compilação: depois de as mudares, faz *Manual Deploy → Clear build cache & deploy*.
No computador, as mesmas variáveis vão para o ficheiro `.env`.

## 5. Tornar-te administrador
1. Abre o site e entra uma vez com Google.
2. No SQL Editor corre (com o teu e-mail):
```sql
insert into public.admins (user_id)
select id from auth.users where lower(email) = lower('SEU-EMAIL@gmail.com')
on conflict do nothing;
```

## 6. Testar
1. Cliente faz um pedido → profissional desbloqueia → as moedas descem 8 e o contacto aparece.
2. Tenta comprar moedas: o servidor credita (precisa de `SUPABASE_SERVICE_ROLE_KEY`) e o saldo sobe sozinho.
3. Painel admin: verificar BI e reembolsar.

## O que NÃO foi migrado
Os dados que estavam no Firestore (contas, pedidos, saldos de teste) **não passam** automaticamente. Cada pessoa entra de novo com Google e começa com 60 moedas.
Se tinhas dados reais para guardar, diz-me e preparo um script de exportação.

## Ficheiros antigos do Firebase que podes apagar do repositório
Depois de enviares o projeto novo para o GitHub, apaga estes ficheiros (o GitHub não apaga sozinho o que deixou de existir):

| Ficheiro | Porquê |
| --- | --- |
| `src/firebase.ts` | substituído por `src/supabase.ts` |
| `src/services/firestoreSync.ts` | substituído por `src/services/supabaseSync.ts` |
| `firebase-applet-config.json` | configuração do projeto Firebase |
| `firebase-blueprint.json` | modelo de dados do Firestore (agora em `supabase/schema.sql`) |
| `firestore.rules` | regras do Firestore (agora são políticas RLS no SQL) |
| `firestore.rules.test.ts` | tabela de casos do Firestore (testes agora em `supabase/test_schema.sql`) |
| `eslint.config.mjs` | só servia para validar as regras do Firestore |
| `security_spec.md`, `walkthrough.md`, `REVISAO-FIREBASE.md` | documentos sobre o Firebase |
| `bun.lock` (se existir) | ainda lista as dependências do Firebase |
| `package-lock.json` | **substitui** pelo novo deste projeto (não apagues sem pôr o novo) |

No Firebase Console, só apaga o projeto `abiding-cascade-2kpm1` depois de o site novo estar a funcionar há alguns dias.

## Segurança das moedas (testado)
`supabase/test_schema.sql` corre 27 verificações num Postgres real, incluindo: o utilizador não consegue pôr moedas a si próprio, desbloquear sem pagar, forjar transações, auto-verificar o BI nem ver contactos sem desbloquear; o 4.º profissional é recusado; o crédito é idempotente.
Para repetir: `psql -f supabase/test_schema.sql` num Postgres local.

## Passaporte como alternativa ao BI (validação de identidade)
Profissionais e empresas podem validar a identidade com **BI** ou **Passaporte** (tipo + número + fotografia).
- **Base de dados já existente:** volta a correr `supabase/schema.sql` no SQL Editor. Acrescenta `id_document_type` ('BI' por defeito) e `id_document_number` à tabela `user_private` sem perder dados.
- **Formulário:** `src/components/IdDocumentUploader.tsx` (partilhado pelo modo Profissional e pelo painel da Empresa). BI = 12 dígitos + 1 letra; Passaporte = 6 a 12 letras/números.
- **Painel Admin:** cada cartão mostra a etiqueta BI/Passaporte, o número e a imagem; os botões passam a dizer "Aprovar BI" / "Aprovar Passaporte".
- A aprovação continua exclusiva do administrador (enviar um Passaporte não verifica a conta).
