# Revisão de segurança — Firestore (TáFeito)

Revisão estática das regras (`firestore.rules`) e do código (`firestoreSync.ts`, `server.ts`).
**Ainda não foi feita com dados reais**: isso exige acesso ao teu projeto Firebase (ver "Como validar com dados reais").

## Já corrigido neste pacote
- **Avaliações (`reviews`)**: só o autor do pedido pode avaliar.
- **Moedas (problema crítico, antes nos pontos 1 e 2)**: nas regras do Firestore,
  - o dono da conta já **não consegue aumentar** `coinsBalance` nem `walletBalanceMzn` (só manter ou diminuir);
  - a conta nova só pode ser criada com 60 moedas e carteira a 0;
  - o desbloqueio de um contacto só é aceite se, **no mesmo lote**, o saldo desce exatamente o custo do pedido (`unlockCostCoins`);
  - o cliente passou a descontar com `increment(-custo)` em vez de enviar um saldo absoluto.
- Validado com o linter do Firebase (`npx eslint firestore.rules`, sem erros) e `tsc` sem erros.
  **Não foi testado com o emulador** (não consegui descarregá-lo neste ambiente). Teste antes de publicar.

## O que muda na app por causa disto
- **Comprar moedas (aumentar saldo)** já não funciona pelo cliente: o Firestore recusa. É o comportamento certo, mas a compra
  só volta a gravar quando o servidor creditar depois de confirmar o pagamento (webhook M-Pesa/e-Mola) ou quando um admin creditar à mão.
  Enquanto isso, a compra aparece no ecrã mas não persiste ao recarregar.
- Reembolsos feitos por admin continuam a funcionar (o admin pode aumentar saldos).

## Problemas que continuam abertos (por gravidade)

### 1. ALTO — falta o crédito feito pelo servidor
O `server.ts` não identifica o utilizador (não verifica o token do Firebase) e guarda um estado único em ficheiro.
Para creditar moedas com segurança, o servidor precisa de `firebase-admin`, de verificar o token de cada pedido e de escrever no Firestore
depois de o pagamento ser confirmado. Precisa das credenciais de serviço e do M-Pesa/e-Mola.

### 2. ALTO — contas já criadas
Se alguém já abusou, há saldos inflacionados. Antes de lançar: no Console do Firestore, ordenar `users/*/private` por `coinsBalance`
e conferir os valores altos com o livro de transações.

### 3. ALTO — livro de transações escrito pelo cliente
`transactions` aceita criação pelo próprio utilizador, por isso não serve como registo contabilístico fiável (pode forjar créditos). Deve ser escrito só pelo servidor, depois do webhook do M-Pesa ou e-Mola.

### 4. MÉDIO — BI guardado como texto no Firestore
`idDocumentUrl` aceita até 400 000 caracteres no documento. É pesado e sensível. Recomendação: Firebase Storage com regras (só dono e admin leem) e guardar apenas o caminho.

### 5. MÉDIO — dois sistemas de dados
O `server.ts` guarda estado em `.data/tafeito-store.json` e a app também escreve no Firestore. O ficheiro local perde-se em hospedagens sem disco persistente. Escolher o Firestore como fonte única.

### 6. BAIXO
- Email do admin escrito nas regras. Melhor usar só a coleção `admins`.
- `leads` com `get` público está bem, porque o telefone fica em `private/contact`.
- Sem App Check: ativá-lo reduz abuso por scripts.

## Como validar com dados reais
1. No Firebase Console: Firestore → exportar (ou `gcloud firestore export`) para um bucket.
2. Importar no emulador: `firebase emulators:start --import ./export`.
3. O ficheiro `firestore.rules.test.ts` é só uma tabela de casos (não executa nada). Escrever testes reais com `@firebase/rules-unit-testing` para: (a) dono tenta pôr `coinsBalance` alto (deve falhar); (b) utilizador avalia pedido de outro; (c) profissional lê `contact` sem desbloqueio.
4. Só publicar as regras novas depois: `firebase deploy --only firestore:rules`.
