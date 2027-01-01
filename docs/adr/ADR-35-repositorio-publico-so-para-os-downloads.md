# ADR-35 — Repositório público só para os downloads

- **Status:** aceito pelo dono em 2026-12-31 (B-03, fase 3).
- **Contexto:** o repositório do código vai ficar privado, e release de repositório privado só abre para colaborador. O app também precisa de um endereço público para saber que há versão nova, e esse endereço fica gravado nele.
- **Decisão:**
  - Um segundo repositório, `JorgeMombach/jamals-tabletop`, público, só com as releases e um README de uso. Nasce na 0.29.0.
  - O texto dele mora aqui, em `publico/`. O README da raiz fica só com o que é do código.
  - Um fluxo à parte (`downloads.yml`) roda depois do CD prod e copia a release já publicada: os mesmos arquivos, conferidos pelo `SHA256SUMS.txt`. O CD prod não muda.
  - A chave (`DOWNLOADS_TOKEN`) escreve só naquele repositório e fica no ambiente `prod`. Sem ela, o fluxo avisa e não faz nada.
- **Alternativas:**
  - Publicar direto lá pelo CD prod: uma falha lá pararia a publicação daqui.
  - Hospedar os downloads em outro lugar (S3, site próprio): custo e mais uma coisa para cuidar.
  - Manter o código público: o dono pretende vender o app.
- **Consequências:** o README de uso e as notas não podem ter link para o código; o `release-notes.mjs --publico` tira os do CHANGELOG. Correção só no README público sai com a próxima versão ou pelo botão do fluxo. A chave vence e precisa ser renovada. O Docker continua descrito só aqui, até o dono decidir se a imagem segue pública.
