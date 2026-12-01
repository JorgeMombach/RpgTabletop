---
name: teste-visual
description: Como conferir mudanças na tela do Jamal's Tabletop sem desperdício - abrir o dev, montar cenas prontas (rpgDev.cena), tirar foto do mapa em tamanho real (rpgDev.foto), comparar antes e depois, e montar ou abrir páginas de teste visual (npm run paginas). Use em qualquer mudança que apareça no mapa ou na interface, antes de pedir aprovação visual.
---

# Teste em tela

Mudança visual sempre sai com **antes e depois**, para o dono aprovar. Use os atalhos abaixo em vez de montar a cena à mão e de capturas do navegador (que vêm reduzidas para ~600 px).

## Abrir

1. `preview_start` com o nome `dev` (servidor :3999 + Vite :5173). Abrir pelo `localhost`, que entra como mestre.
2. `tabs_context`: o painel do navegador tem que estar **exibido** (escondido, o navegador segura os quadros: animação parada, fps de ~1). Se estiver escondido, `show_pane` com `preview`.
3. Esperar o `window.rpgDev` existir (só em desenvolvimento): `for (let i = 0; i < 30 && !window.rpgDev; i++) await new Promise(r => setTimeout(r, 500))`.
4. O servidor de dev reinicia quando muda algo em `shared/` ou `server/`: o estado em memória (cenas) some. Monte a cena de novo depois.

## `window.rpgDev` (`client/src/dev/devTools.ts`)

| Atalho | O que faz |
|---|---|
| `await rpgDev.cena("ponte")` | Cena nova "Teste: ponte", montada pelas ações do jogo, já ativa e enquadrada. Cenas: `ponte`, `objetos` (todos os tipos), `mar` (neve + mar aberto), `sombras` (entardecer), `clima` (lago, mar, píer e neve). Devolve o id. |
| `await rpgDev.foto("nome")` | Foto da tela do mapa em tamanho real, gravada em `.dev/fotos/nome.png` (fora do git). Devolve o caminho: abrir com a ferramenta de leitura de arquivo. |
| `await rpgDev.foto("nome", { col, row, cols, rows })` | Só uma área, em casas (bom para comparar de perto). |
| `rpgDev.ajustar()` | Enquadra o mapa (antes da foto, para o mesmo enquadramento). |
| `await rpgDev.act("prop:add", {...})` | Qualquer ação do jogo, sem procurar o módulo. |
| `rpgDev.estado()`, `rpgDev.app`, `rpgDev.chao` | Estado do jogo, store do client e saídas do chão (ex.: `chao.setState({ resolution: 0.6 })`). |
| `await rpgDev.limpar()` | Apaga todas as cenas "Teste: …". |

Cena nova que vai ser usada de novo: acrescentar em `BUILDERS` no `devTools.ts`, em vez de montar à mão na sessão.

## Antes e depois

1. Montar a cena e tirar a foto **antes** de mexer no código (`foto("x-antes")`).
2. Mudar; a página recarrega sozinha (HMR). Se o estado sumiu, `cena(...)` de novo.
3. `ajustar()`, esperar ~2 s e `foto("x-depois")`, mesma área.
4. Para comparar sem perder a foto de antes, deixar uma constante temporária desligando a mudança (marcar `// TEMP` e tirar depois, conferindo com busca).
5. Mandar as duas fotos ao dono (`SendUserFile`).

## Página de teste (desenho novo antes de entrar no app)

Para desenho novo (objeto, material, efeito), o padrão é uma página de teste aprovada antes de ir para o app, como `docs/design/objetos-2-16-teste.html`:

- `npm run paginas` serve `docs/design/` em `http://127.0.0.1:5197/` (lista na raiz), com as texturas do chão (`grass_01.webp`…) de `client/public/terreno/`.
- Copiar a página parecida mais recente e mudar só o necessário. Ter os botões *Hoje* (o desenho atual do app) e *Novo*, luz (dia, entardecer, luar), zoom e *Variar*.
- O GLSL novo fica num arquivo próprio, igual ao que vai para o app, para passar sem reescrever.
- Aprovada, a página fica em `docs/design/` e o documento do assunto ganha um parágrafo com a data e o que mudou.

## Editar arquivos sem tropeçar

- Texto com crase, `${…}` ou várias linhas (GLSL, TS com template string): escrever com a ferramenta de escrita/edição de arquivo. Não usar `node -e` nem heredoc no shell (o shell come as crases e o comando falha ou grava pela metade).
- Script de várias trocas: um `.cjs` no scratchpad com uma função que confere que cada trecho aparece **uma vez só** antes de trocar.

## Celular

Jogador em tela pequena: `resize_window` com `mobile` e entrar como jogador pelo IP da rede (não `localhost`). Voltar ao `desktop` no fim.
