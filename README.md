# TáFeito

Plataforma de serviços em Moçambique: o cliente pede orçamento grátis e até 3 profissionais verificados desbloqueiam o contacto com moedas. App web e PWA (React + Vite), servidor Express e Firebase (Auth + Firestore).

## Correr localmente
1. `npm install`
2. Copia `.env.example` para `.env` e preenche o que tiveres (nada é obrigatório para testar em modo seguro).
3. `npm run dev` (arranca o servidor e o site)

Outros comandos: `npm run lint` (tipos), `npm run build`, `npm start`.

## Variáveis de ambiente (`.env`)
| Variável | Para quê |
| --- | --- |
| `GEMINI_API_KEY` | Sugestão de serviço por IA |
| `APP_URL`, `ADMIN_EMAIL` | URL pública e conta de administração |
| `MPESA_*`, `EMOLA_*`, `PAYMENT_WEBHOOK_SECRET` | Pagamentos (à espera das credenciais das operadoras) |
| `OTP_HMAC_SECRET` e provedor de WhatsApp | Verificação por código |
| `VITE_GA_ID` | Google Analytics 4 (opcional, só com consentimento) |

O `.env` nunca vai para o GitHub.

## Publicar
- O site precisa de um servidor Node (Cloud Run, Render, Railway…), porque `server.ts` trata OTP, pagamentos e desbloqueios. Não serve em hospedagem só estática.
- Regras do Firestore: `firebase deploy --only firestore:rules` (testar antes no emulador).
- Depois de mudar `VITE_GA_ID`, volta a compilar.

## Estado e pendências
Ver `REVISAO-FIREBASE.md` (segurança) e `walkthrough.md` (auditoria anterior).
Pendente: credenciais M-Pesa/e-Mola, WhatsApp/SMS, crédito de moedas feito pelo servidor, domínio e e-mail profissional.

## Pastas
- `src/` app e componentes · `server.ts` API · `firestore.rules` regras
- `public/` ficheiros publicados (ícones, páginas legais, SEO)
- `reference/` capturas e protótipo antigo (não publicados)
