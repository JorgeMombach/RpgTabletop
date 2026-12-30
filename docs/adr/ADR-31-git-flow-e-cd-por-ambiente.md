# ADR-31 — Git Flow, e publicação por ambiente (dev e prod)

- **Status:** aceito pelo dono em 2026-12-30; vale depois da 2.27.0. Substitui o [ADR-14](ADR-14-ci-cd-no-github-actions.md) na parte da publicação.
- **Contexto:** outra pessoa vai mexer no projeto, e o dono quer saber exatamente o que entra na `master`. A release saía de qualquer tag `v*`, sem conferir se o commit estava na `master` nem se os testes tinham passado. A imagem Docker ia ao ar antes de os executáveis terminarem: na 2.21.0, o `latest` saiu 16 minutos antes da release.
- **Decisão:**
  - **Branches:** o trabalho entra na `develop`, sem aprovação. Na `master` só entram, por PR aprovado, `develop`, `release/X.Y.Z` (opcional) e `hotfix/*`. Um check do PR confere a origem.
  - **Versão:** quem mexe no app sobe a versão na própria branch (`npm run versao`), e o mesmo check cobra.
  - **Prod:** versão nova na `master` publica sozinha, sem pausa. Nada vai ao ar antes de testes, os três apps e a imagem Docker passarem. A tag é criada no fim: é resultado, não gatilho. O `latest` nunca volta para uma versão menor.
  - **Dev:** só pelo botão, de qualquer branch. Gera um app com nome, dados e faixa DEV próprios, que convive com o de produção, e, se pedido, a imagem `:dev`.
  - **CI sem repetição** (depois da 2.27.1): os três apps e a imagem Docker só são gerados no PR para a `master` e na publicação. Na `develop` rodam só os testes. Antes, o mesmo código gerava o app do Mac até seis vezes.
- **Alternativas:**
  - Continuar com a tag, conferindo se está na `master`: ainda depende de alguém criá-la no commit certo.
  - Aprovação manual antes de publicar: repete a que o PR já teve.
  - Subir a versão depois do merge, por robô: ele teria que gravar direto na `master`, furando a proteção.
  - Publicar os apps já gerados no PR: pouparia mais uma rodada, mas eles não sairiam do commit que está na `master`.
  - `develop` como branch padrão do GitHub: o README público descreveria o que ainda não foi lançado.
- **Consequências:** defeito que só aparece no empacotamento é visto no PR para a `master`, não no da `develop`. Um passo a mais até a `master`, e a volta dela para a `develop` depois de cada publicação é à mão. "Ambiente" aqui é o canal de onde se baixa, já que não há servidor hospedado. As regras de branch ficam no GitHub, fora do repositório ([docs/git-flow.md](../git-flow.md) diz quais são). Quem tem acesso de escrita ainda consegue criar uma release à mão pela página do GitHub.
