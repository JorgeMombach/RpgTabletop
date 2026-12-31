# ADR-32 — Disposição da tela: colunas ou mapa aberto

- **Status:** aceito pelo dono em 2026-12-31. Proposto em 2026-12-30 (B-106) por jpprestes1, depois de ver o [protótipo](../design/mapa-aberto-teste.html).
- **Contexto:** com os temas prontos, o app ainda parecia a versão anterior: o esqueleto (duas colunas fixas e o mapa no meio) era o mesmo. O protótipo mostrou o mapa na tela toda, com os painéis por cima.
- **Decisão:**
  - **Duas disposições**, escolhidas em *Configurações*, *Este dispositivo*: **Colunas** (padrão) e **Mapa aberto**. É preferência de cada aparelho (`screenLayout`), como o tema; não vai ao servidor nem à sessão.
  - **Os painéis são os mesmos.** `OpenShell` só muda o lugar deles: gaveta à esquerda (as abas do topo), ficha à direita quando alguém está selecionado, estandartes da iniciativa em cima e a barra de quem age embaixo. A lógica dos dados é uma só (`useDicePanel`), usada pelo painel e pela barra.
  - **O mapa não muda de tamanho** quando uma placa abre ou fecha. O enquadramento usa o espaço livre entre elas (`freeArea`), e só se refaz sozinho se a pessoa não mexeu na visão.
  - **O celular do jogador** continua com a tela dele (`MobileShell`).
- **Alternativas:**
  - Trocar as colunas pelo mapa aberto: quem já usa o app perderia o costume de uma vez.
  - Só recolher as colunas: já existe, mas esconde a iniciativa, os dados e a ficha juntos.
- **Consequências:** painel novo precisa de lugar nas duas disposições (a gaveta sai de `gmLayout.ts`, igual às colunas) e conferência nas duas. O que flutua sobre o mapa usa as variáveis `--open-left`, `--open-right` e `--foot`, para não ficar embaixo de uma placa.
