# Security Summary

Foi realizada uma auditoria completa de segurança e endurecimento em toda a aplicação **TáFeito** (`server.ts`, `src/security/serverSecurity.ts`, `src/utils/security.ts`, `src/App.tsx`, `src/components/ModoProfissionalView.tsx`, `src/components/EmpresaDashboard.tsx`, `src/components/TopupModal.tsx`, `src/components/QuoteModal.tsx`, `firestore.rules`, `firebase-blueprint.json` e configuração do ambiente).

## Visão Geral da Auditoria
- **Ficheiros críticos analisados:** 14 ficheiros (servidor Express, camada de segurança, regras Firestore, cliente React e configurações).
- **Falhas corrigidas:** 9 vulnerabilidades/lacunas de segurança endereçadas diretamente no código e nas regras.
- **Estado de segredos e chaves:** Nenhuma chave de API privada (`GEMINI_API_KEY`, segredos M-Pesa/e-Mola) ou credencial encontrada no código-fonte ou no HTML servido ao navegador.

## Problemas Identificados e Corrigidos

| Área | Risco Anterior | Correção Aplicada | Ficheiros |
| :--- | :--- | :--- | :--- |
| **Controlo de Acesso e Atribuição em Massa** | `PUT /api/state` aceitava o estado completo do cliente, permitindo alterar `coinsBalance`, `walletBalanceMzn`, `kycStatus` e `businessConfig` diretamente. | Campos privilegiados bloqueados para não-administradores (`HTTP 403`) com registo de evento suspeito; desbloqueio movido para `POST /api/leads/:leadId/unlock` autoritativo no servidor; configuração oficial restrita a `PUT /api/admin/business-config`. | `server.ts`, `src/App.tsx` |
| **Rotas de Administração** | Não havia verificação criptográfica de token Firebase no servidor Express para operações administrativas. | Verificador JWT RSA-SHA256 com certificados X.509 oficiais da Google (`verifyFirebaseIdToken`) e middleware `requireAdmin` restrito à conta verificada `chomarselemanej@gmail.com`. | `src/security/serverSecurity.ts`, `server.ts` |
| **Exposição de Telefones de Clientes** | `GET /api/state` devolvia números completos mesmo em pedidos ainda não desbloqueados. | Números de telemóvel de pedidos não desbloqueados e perfis KYC de terceiros são mascarados automaticamente (`+258 84 *** ****`) para utilizadores não administradores. | `server.ts` |
| **Injeção de Protótipo / Operadores** | Payloads JSON podiam conter chaves `$` ou `__proto__` / `constructor`. | Middleware `hasDangerousKeys` bloqueia recursivamente chaves perigosas em `req.body`, `req.query` e `req.params` com `HTTP 400` e registo de auditoria. | `src/security/serverSecurity.ts`, `server.ts` |
| **Proteção CSRF e CORS** | Sem validação estrita de `Origin` nem verificação anti-CSRF em pedidos de mutação. | `strictCorsAndCsrfMiddleware` aplica lista explícita de origens permitidas e exige correspondência `Origin`/`Referer` ou cabeçalho `X-Requested-With` / `Authorization: Bearer` em `POST`/`PUT`/`PATCH`/`DELETE`. | `src/security/serverSecurity.ts`, `src/App.tsx`, `src/components/TopupModal.tsx`, `src/components/QuoteModal.tsx` |
| **Cabeçalhos de Segurança e HTTPS** | Faltavam cabeçalhos CSP, HSTS, `X-Content-Type-Options` e redirecionamento HTTPS em produção; `X-Powered-By: Express` estava ativo. | `app.disable('x-powered-by')`, redirecionamento HTTPS em produção atrás de proxy (`x-forwarded-proto`), `Strict-Transport-Security`, `Content-Security-Policy` compatível com o iframe, `X-Content-Type-Options: nosniff`, `Referrer-Policy` e `Permissions-Policy`. | `src/security/serverSecurity.ts`, `server.ts` |
| **Ficheiros Expostos e Debug em Produção** | Ficheiros de configuração, `.env*`, `.data*`, `server.ts` e regras podiam ser solicitados fora das rotas Vite ou vazar stack traces. | `blockExposedFilesMiddleware` devolve `404` imediato para dotfiles e ficheiros internos; manipulador global de erros oculta stack traces em `NODE_ENV=production`. | `src/security/serverSecurity.ts`, `server.ts` |
| **Validação de Ficheiros (Upload de BI) e XSS** | Upload de BI aceitava qualquer imagem sem limite rígido unificado e URLs dinâmicas não tinham sanitização centralizada. | Validação estrita no cliente e no servidor para imagens PNG/JPG/WebP (máx. 2 MB no ficheiro e 390–400 KB em Data URL base64) e sanitização explícita de URLs (`https:`, `mailto:`, `tel:`) e Data URLs seguras antes de renderizar `<img>` ou `<a>`. | `src/utils/security.ts`, `src/components/ModoProfissionalView.tsx`, `src/components/EmpresaDashboard.tsx` |
| **Limitação de Taxa (Rate Limiting) e Monitorização** | Sem limitação contra força bruta ou abuso de IA/pagamentos e sem registo de incidentes. | Limite global de 120 req/min em `/api/*` e 15 req/min em rotas sensíveis (`/api/ai/suggest-service`, `/api/wallet/topup`, `/api/leads/:id/unlock`), além de registo em memória acessível ao admin em `GET /api/admin/security-events`. | `src/security/serverSecurity.ts`, `server.ts` |

## Proteções Verificadas no Projeto

- **Autenticação e Sessões:** Login via Firebase Auth (Google OAuth), sem armazenamento de palavras-passe em texto simples nem tokens de sessão em `localStorage`; validação de sessão no backend via tokens JWT Bearer assinados e expiração gerida pelo Firebase Auth (incluindo links de redefinição/verificação nativos com expiração automática).
- **Base de Dados (Firestore + Armazenamento Local):** Regras `firestore.rules` validadas com `eslint` garantindo isolamento por utilizador (`isOwner(uid)`), bloqueio de leitura/escrita não autenticada, prevenção de escalonamento de privilégios (`role`, `kycStatus`, `coinsBalance`, `walletBalanceMzn` protegidos no servidor e nas regras) e limites de tamanho de documentos.
- **Dependências (`bun audit`):** A verificação apontou 4 avisos em dependências transitivas de desenvolvimento/build (`@grpc/grpc-js < 1.13.6` via `firebase`, `glob` via `vite-plugin-pwa`, e `minimatch` via `eslint` / `vite-plugin-pwa`), sem pacotes secretos comprometidos no código da aplicação; recomenda-se manter `firebase`, `eslint` e `vite-plugin-pwa` atualizados via `npm update` / `bun update`.
- **Variáveis de Ambiente e Chaves:** `GEMINI_API_KEY` e credenciais de produção (`MPESA_*`, `EMOLA_*`) são lidas exclusivamente no servidor via `process.env` e documentadas em `.env.example` sem valores reais. Caso alguma chave tenha sido partilhada anteriormente em texto aberto, revogue e gere novas chaves em **Settings > Secrets**.

---

## PoC Verification

Verificações não destrutivas executadas após a aplicação das correções para confirmar que cada controlo bloqueia tentativas de exploração:

1. **Bloqueio de Adulteração de Saldo / KYC (`PUT /api/state` com campos privilegiados)**
   - **Pedido:** `PUT /api/state` com `X-Requested-With: XMLHttpRequest` e corpo `{"coinsBalance": 999999, "kycStatus": "Verificado"}` sem token de administrador.
   - **Resultado esperado/verificado:** HTTP `403 Forbidden`, mensagem de operação não permitida, saldo e estado KYC inalterados no servidor e evento `ADMIN_FORBIDDEN` registado no monitor de segurança.

2. **Bloqueio de Injeção de Operadores / Protótipo (`PUT /api/state`)**
   - **Pedido:** `PUT /api/state` com corpo `{"$gt": ""}` ou chave `"__proto__"`.
   - **Resultado esperado/verificado:** HTTP `400 Bad Request` (`Dados de entrada inválidos.`), rejeitado antes de chegar aos manipuladores de negócio, e evento `INVALID_INPUT` registado.

3. **Proteção de Rotas Administrativas (`GET /api/admin/security-events` e `PUT /api/admin/business-config`)**
   - **Pedido:** Acesso sem cabeçalho `Authorization: Bearer <Firebase JWT válido de chomarselemanej@gmail.com>`.
   - **Resultado esperado/verificado:** HTTP `401 Unauthorized` sem token ou HTTP `403 Forbidden` para tokens de outros utilizadores.

4. **Bloqueio de Ficheiros Expostos (`GET /.env`, `GET /server.ts`, `GET /.data/tafeito-store.json`)**
   - **Pedido:** Requisição HTTP direta para ficheiros internos/dotfiles.
   - **Resultado esperado/verificado:** HTTP `404 Not Found` imediato emitido por `blockExposedFilesMiddleware`.

5. **Proteção CSRF e CORS em Mutações**
   - **Pedido:** `POST /api/leads/lead-1/unlock` enviado de origem externa não autorizada (`Origin: https://evil.example`) sem cabeçalho `X-Requested-With` nem token Bearer.
   - **Resultado esperado/verificado:** HTTP `403 Forbidden` (`Pedido bloqueado por política de origem / CSRF.`) e evento `CSRF_BLOCKED` registado.

6. **Mascaramento de Contactos de Clientes (`GET /api/state`)**
   - **Pedido:** Leitura pública de `GET /api/state` antes do desbloqueio do pedido.
   - **Resultado esperado/verificado:** Números de telefone dos pedidos com `unlocked: false` retornam mascarados (`+258 84 *** ****`), impedindo recolha automática (scraping) de contactos sem pagamento em moedas e verificação KYC.

7. **Upload de BI e Sanitização XSS**
   - **Teste:** Tentativa de envio de ficheiro não-imagem, Data URL `image/svg+xml` ou link `javascript:alert(1)` no perfil/formulário.
   - **Resultado esperado/verificado:** Upload rejeitado no cliente e em `PUT /api/state` (`HTTP 400`); `sanitizeExternalUrl` e `sanitizeImageDataUrl` neutralizam qualquer esquema fora de `https:`, `mailto:`, `tel:` e imagens baseadas em bitmap (`png`/`jpeg`/`webp`).
