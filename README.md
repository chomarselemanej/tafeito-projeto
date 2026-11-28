# TáFeito

Plataforma de serviços em Moçambique: o cliente pede orçamento grátis e até 3 profissionais verificados desbloqueiam o contacto com moedas. App web e PWA (React + Vite), servidor Express e **Supabase** (login com Google + base de dados).

## Correr localmente
1. `npm install`
2. Copia `.env.example` para `.env` e preenche `VITE_SUPABASE_URL` e `VITE_SUPABASE_ANON_KEY`.
3. `npm run dev` e abre `http://localhost:3000`.

Outros comandos: `npm run lint` (tipos), `npm run build`, `npm start`.

## Supabase
Toda a configuração passo a passo está em **`MIGRACAO-SUPABASE.md`**. A base de dados cria-se com `supabase/schema.sql`
(e `supabase/test_schema.sql` testa as regras de segurança num Postgres local).

## Variáveis de ambiente
| Variável | Para quê |
| --- | --- |
| `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY` | Ligação ao Supabase (entram na compilação) |
| `SUPABASE_SERVICE_ROLE_KEY` | Só no servidor: credita moedas depois do pagamento |
| `ADMIN_EMAIL`, `OTP_HMAC_SECRET`, `GEMINI_API_KEY` | Administração, OTP e IA |
| `MPESA_*`, `EMOLA_*`, `PAYMENT_WEBHOOK_SECRET` | Pagamentos (à espera das credenciais) |
| `VITE_GA_ID` | Google Analytics 4 (opcional, só com consentimento) |

O `.env` nunca vai para o GitHub.

## Publicar
O site precisa de um servidor Node (Render, Railway, Cloud Run…), porque `server.ts` trata OTP e pagamentos.
Build: `npm install --include=dev && npm run build` · Start: `npm start`.

## Pastas
`src/` app · `server.ts` API · `supabase/` base de dados · `public/` ficheiros publicados · `reference/` referências (não publicadas)
