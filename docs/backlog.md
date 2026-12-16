# Backlog

A fila do que fazer. Uma sessão de agente (ou uma pessoa) pega **o primeiro item "pronto para fazer"** de cima para baixo, faz numa branch própria e, ao parar, atualiza o item. Itens feitos saem daqui no fechamento da versão (o histórico até a 2.16 está em [historico/backlog-ate-2.16.md](historico/backlog-ate-2.16.md); os da 2.17, em [historico/backlog-2.17.md](historico/backlog-2.17.md)); o que o usuário percebe vai para o CHANGELOG.

## Como usar

- **Pedido novo do dono** vira um item no fim de *Fila* (ou onde ele mandar), com o número seguinte (`B-NN`). Ideia solta, sem decisão, vai para *Ideias*.
- **Antes de começar:** ler só o item, os documentos e ADRs que ele cita e as skills do assunto (tabela no `CLAUDE.md`). Item grande ou com escolha do dono: propor o plano em fases e esperar o "segue".
- **Pronto** é o do `CLAUDE.md` (typecheck, testes, teste em tela com antes/depois quando aparece, medição quando pesa, CHANGELOG e roteiro de teste) mais o *Pronto quando* do item.
- **Ao parar** (terminou, sessão acabou ou mudou de assunto): atualizar o status e as *Notas* (o que foi feito, o que falta, decisões e o porquê). É isso que a próxima sessão lê; a conversa não vai junto.
- **Decisão que muda como o projeto é feito** vira um ADR em [adr/](adr/README.md).
- **Defeito pequeno achado no caminho** (não quebra o uso): uma linha em [pendencias.md](pendencias.md), na área dele.

### Formato do item

```markdown
### B-NN — Título curto (P | M | G) · status
- **Por quê:** o que o dono quer e para quê (palavras dele quando der).
- **Pronto quando:** o que dá para conferir no fim.
- **Testes:** unitário (qual arquivo/caso), em tela (cena e o que comparar), desempenho (quais cenários), ou "não se aplica" com o motivo.
- **Onde mexer:** caminhos prováveis e documentos/ADRs de referência.
- **Notas:** (a sessão escreve ao parar) feito, falta, decisões.
```

Tamanho: P = uma sessão curta; M = uma sessão; G = dividir em fases (cada fase cabe numa sessão). Status: `ideia` → `pronto para fazer` → `em andamento (branch)` → `feito (vX.Y.Z)` ou `em espera (motivo)`.

## Fila

**Versão em andamento: 2.18**, tudo na branch `feat/ajustes-2.18` (pedido do dono em 2026-12-09: correções e melhorias juntas numa versão só, sem pressa de lançar; item novo entra na mesma branch). Todos os achados de 2026-12-09 foram vistos no **notebook**, no app baixado.

### B-23 — Amostras e ícones do painel Construir prontos antes de abrir (M) · feito, na branch feat/ajustes-2.18
- **Por quê:** "ícones seguem demorando pra renderizar o correto e ainda apresentam por alguns instantes o ícone antigo" (pisos, terrenos, pontes, tochas). "Em objetos, eu clico na lista e fica um tempão a tela travada até abrir a lista" (só na primeira vez). O dono aceita o app demorar um pouco mais para abrir ou entrar, se depois não travar.
- **Causa provável:** as amostras do B-13 (`map/GroundSwatch.tsx`) mostram o desenho antigo (`fallback`) enquanto o programa da placa compila e tentam de novo a cada 400 ms; os ícones dos objetos (`propIcon`) são desenhados todos juntos na primeira abertura da lista, no fio principal. Medir antes de mexer: quanto é compilar programa e quanto é desenhar cada ícone.
- **Pronto quando:** abrir pela primeira vez Terreno, Piso, Ponte, Escada, Tochas e Objetos mostra o desenho certo sem passar pelo antigo e sem travar a tela (nenhum quadro > 100 ms ao abrir a lista de objetos no notebook).
- **Caminhos a comparar (escolher medindo):** (1) compilar os programas e desenhar as amostras em segundo plano logo depois de entrar na sessão, aos poucos (um por quadro ocioso, `requestIdleCallback`), para estarem prontas quando o painel abrir; (2) compilar em paralelo (`KHR_parallel_shader_compile`) e esperar pronto sem travar; (3) guardar as amostras já desenhadas entre aberturas do app (no app do mestre, em arquivo de cache; no navegador, `IndexedDB`), chaveado pela versão do app; (4) enquanto não fica pronta, um espaço neutro (sem o desenho antigo, que engana). Provavelmente 1 + 4, e 3 se ainda pesar.
- **Testes:** em tela, gravar a primeira abertura de cada painel (antes/depois); desempenho: quadros longos ao abrir a lista de objetos e tempo de entrar na sessão (não pode piorar muito; anotar o número).
- **Onde mexer:** `client/src/map/GroundSwatch.tsx`, `ground/GroundRenderer.ts` (`swatch`, `propIcon`), `ground/glKit.ts` (`drawToImage`), `map/torchIcons.ts`, `components/BuildPanel.tsx`; histórico do B-13 em [historico/backlog-2.17.md](historico/backlog-2.17.md).
- **Notas:** Medição de antes (2026-12-09, notebook, AMD Radeon integrada, D3D11, dev no navegador; primeira abertura de cada ferramenta numa cena sem objetos, medidor com `PerformanceObserver` de tarefas longas, `requestAnimationFrame` e tempo de cada chamada WebGL):
  - **Objetos:** uma tarefa de **~2,2 s** travando a tela. 27 ícones pedidos juntos; os programas já estavam prontos (nenhuma compilação): **1,8 s são o `readPixels`** do `drawToImage` esperando a placa terminar de assar as formas (a maioria 4–8 ms; quatro de 150–680 ms).
  - **Tochas:** **~11 s de tela travada**, em tarefas de 0,6–1,8 s: cada ícone cria um contexto WebGL e compila o programa do modelo **de forma síncrona** (`getProgramParameter` somou 8,7 s). Trocar a cor refaz tudo.
  - **Piso:** 6 amostras prontas só aos **5,6 s** (compilação em paralelo), mostrando o desenho antigo até lá; dois `readPixels` de 140–175 ms.
  - **Terreno:** 12 amostras prontas aos **5,3 s**; `readPixels` de 60–100 ms.
  - **Ponte:** pronta aos **7,1 s**; um quadro de **6,2 s** sem tarefa longa no fio principal (a placa parada compilando: compilar em paralelo não livra o desenho do mapa no D3D).
  - **Escada:** o programa leva **mais de 8 s**: o `GroundSwatch` desiste depois de 20 tentativas (8 s) e **fica no desenho antigo para sempre** (até reabrir o painel). Pedido depois de ~30 s, sai na hora.
  - Entrar na sessão: as amostras ficam possíveis (aquarelas carregadas) ~8 s depois de criar a cena.

  **Feito (2026-12-09), em cinco fases:**
  - **Espaço neutro, sem desistir:** `GroundSwatch`, `PropIcon` e `TorchIcon` mostram um `Skeleton` enquanto a placa prepara e tentam até conseguir (o desenho antigo só sem placa ou com ela falhando). Corrigiu a escada presa no desenho antigo.
  - **Faixa fixa** (`map/swatchStrip.ts`): cada amostra é uma faixa de 256 px (× 2) por material, e o painel mostra o meio dela. A aparência é a mesma (mesmo centro e mesma casa); a imagem deixa de depender da largura da coluna.
  - **Guardar entre aberturas** (`map/iconCache.ts`): `IndexedDB` `rpg-icones`, chave `versão|tipo|id`. Versão nova apaga as antigas, e um banco sem a tabela é recriado. **No dev fica desligado** (a versão não muda quando o desenho muda); para testar, `localStorage.rpgIconCache = "1"`. Exceção registrada no ADR-04.
  - **Preparo em segundo plano** (`map/iconWarmup.ts`, só o mestre, ligado no `GroundLayer`; fila em `map/idleQueue.ts`, com teste em `server/test/idle-queue.test.ts`): um trabalho por quadro ocioso; o que espera programa compilar volta para o fim da fila. Ordem: objetos, amostras, tochas na cor escolhida.
  - **Leitura da placa sem esperar** (`startImageRead`/`finishImageRead` em `glKit.ts`: buffer de pixels + `fenceSync`), usada nas amostras (`GroundRenderer.swatch`) e nos ícones do catálogo (`PropPass.iconOf`). A prévia que segue o mouse (com `seed`) continua com `drawToImage` síncrono, senão piscaria o desenho 2D a cada variação.
  - **Tochas num contexto só** (`torchIcons.ts`): um programa por modelo, compilado em paralelo; a cor é um uniform.

  **Medição de depois (mesmo notebook):**
  - **Build de produção, cache vazio:** nenhuma tarefa longa do preparo no fio principal. Abrir pela primeira vez: Objetos 63 ms, Terreno 52 ms, Paredes 89 ms; Tochas, Piso, Ponte e Escada sem tarefa longa. Meta (< 100 ms) cumprida.
  - **Dev, cache vazio:** as 60 imagens (27 objetos, 23 amostras, 10 tochas) prontas ~10 s depois de o motor subir, com a maior tarefa no fio principal em 60 ms. Ainda há 2 quadros longos (1,4 s e 3,1 s) com o mapa parado: é a placa compilando os programas (no D3D, compilar em paralelo não livra o desenho do mapa). Acontece só na primeira entrada de cada versão.
  - **Dev, com cache:** abrir cada painel 0,2–0,3 s até tudo aparecer. Trocar a cor das tochas: 66 ms (antes ~11 s).
  - No dev, toda troca de ferramenta custa 110–380 ms (Mover e Paredes também); no build de produção cai para < 100 ms. É o React em modo dev, não este item.

  **Armadilhas:**
  - O Chrome guarda programas compilados no disco: depois da primeira medição, a compilação fica bem mais rápida e não dá para repetir o "frio" de verdade. Numa instalação nova o preparo deve levar mais (a escada passava de 8 s).
  - Abrir o `rpg-icones` sem versão num script de teste cria o banco vazio, sem a tabela. O app agora recria, mas a medição daquele momento sai errada.
  - Painel do navegador escondido segura os quadros a 1 por segundo e atrasa o `requestIdleCallback`: medir com ele à vista.

  **Falta:** conferir no app baixado do notebook (roteiro 2.18). Nenhuma foto de antes/depois: a aparência das amostras e dos ícones não mudou; o que muda é o tempo e o espaço neutro.

### B-24 — Prévia de tocha diferente da tocha escolhida (P) · feito, na branch feat/ajustes-2.18
- **Por quê:** "tu clica em uma tocha, aparece outro preview, mas a que é colocada no mapa é a que você selecionou". Não acontece em todas; o dono não lembra quais.
- **Pronto quando:** para cada modelo de tocha, a prévia no mapa (`PlacePreview`) e o ícone do painel são o mesmo modelo que é posto.
- **Testes:** em tela, percorrer todos os modelos (cena com mapa vazio), foto da prévia e da tocha posta lado a lado; unitário se a causa for um mapeamento (índice ou chave de modelo).
- **Onde mexer:** `client/src/map/PlacePreview.tsx`, `map/torchModels.ts`, `map/torchIcons.ts`, `map/MapTorches.tsx`.
- **Notas:** **Causa:** a prévia (`PlacePreview`) usava `drawMapTorch`, o desenho 2D de reserva (sem WebGL 2), que só tem três desenhos e troca os outros por um parecido (`DRAW` em `mapTorchArt.ts`: fogueira→braseiro, lanterna/velas/lamparina/orbe→tocha fincada, candelabro→ferro). O ícone do painel e a tocha posta vêm da placa, por isso só 6 modelos "erravam".

  **Feito (2026-12-09):** a prévia (`TorchGhost` em `PlacePreview.tsx`) usa a imagem do ícone do painel (`torchIconImage`, já preparada em segundo plano e guardada pelo B-23), na cor escolhida, posta no mapa no tamanho e no ponto da tocha. O enquadramento do ícone saiu para `map/torchIconFrame.ts` (puro: `torchIconFrame`, `torchIconOnMap`), usado pelo ícone e pela prévia; `TORCH_CELLS` foi para `torchModels.ts` (sem React, dá para testar). Teste: `server/test/torch-icon-frame.test.ts`. Enquanto a imagem não sai, nada (sem desenho antigo); sem WebGL 2, o desenho 2D de antes. Conferido em tela nos 9 modelos (posta e prévia lado a lado, `.dev/fotos/b24-depois.png`).

  **Diferenças que ficaram (aceitas):** a prévia é a imagem de 72 px do ícone, então em zoom alto fica um pouco menos nítida que a tocha posta, e o corpo sai mais claro (`ICON_BODY_LIFT`, que o ícone usa para não sumir no painel escuro). Com 50% de opacidade, não atrapalha.

### B-25 — Píer só em piso de madeira; pedra vira cais (P) · feito, na branch feat/ajustes-2.18
- **Por quê:** hoje qualquer piso pintado sobre a água ganha estacas, "até tapete pode virar píer". Decisão do dono: tábuas (corrida e larga) viram píer com estacas; laje de pedra vira cais (a face de pedra já existe no `floorShader.ts`); os outros (ladrilho, mosaico, tapete) não viram píer.
- **Pronto quando:** ladrilho, mosaico e tapete não podem ser pintados sobre a água (a pincelada não cobre as casas de água, e o painel avisa por que); tábuas e laje continuam como hoje. Arquivo de sessão antigo com esses pisos sobre a água: decidir na sessão entre manter como está ou apagar ao carregar (recomendado: manter, sem estacas).
- **Testes:** unitário no servidor (pincelada de tapete sobre água não grava essas casas; tábua grava); em tela, foto de cada material na beira da água.
- **Onde mexer:** `shared/src/floor.ts` (`FLOOR_MATERIALS`), `server/src/actions/floor.ts`, `client/src/map/ground/floorShader.ts` (estacas e cais), `map/floor/FloorOptions.tsx`; [design/pisos.md](design/pisos.md), [design/pontes.md](design/pontes.md).
- **Notas:** **Feito (2026-12-09):**
  - `FLOOR_ON_WATER` (`shared/src/floor.ts`): tábuas → `"pier"`, laje → `"quay"`, ladrilho/mosaico/tapete → `null`. `paintFloor` ganhou o parâmetro `terrain`: com ele, material `null` pula os pontos finos de água (`fineWaterTest` em `shared/src/water.ts`: rasa + funda + mar > 127, o mesmo corte do desenho do píer). Passam o terreno: o servidor (`actions/floor.ts`), a prévia do pincel (`BattleMap.tsx`) e o desfazer (`mapHistory.ts`), então os três dão o mesmo resultado.
  - Pincelada toda sobre a água com tapete: aceita, sem mudar nada (sem erro, para não pipocar aviso a cada pedaço da pincelada). O aviso é o texto do painel (`floor.landOnlyHint`; e `floor.quayHint` para a laje), nos três idiomas.
  - Desenho (`floorShader.ts`): o cais agora é só da laje (`MATERIAL == 3`; antes 3 a 5).
  - **Mapa antigo:** decidido manter (a recomendação do item): ladrilho/mosaico/tapete já sobre a água ficam, chapados, sem cais nem estacas. `floor:restore` (desfazer e arquivo) não filtra. O mesmo vale para pintar água por baixo de um tapete depois: ele fica.
  - Teste: `server/test/floor.test.ts`, "sobre a água: tábuas (píer) e laje (cais) pintam; ladrilho, mosaico e tapete pulam a água" (falha sem o terreno na chamada do servidor). Fotos: `.dev/fotos/b25-depois.png` (os seis materiais atravessando a margem) e `b25-antigo.png` (ladrilho antigo sobre a água, chapado).

### B-26 — Moldura fácil de achar e rápida na primeira vez (P) · feito, na branch feat/ajustes-2.18
- **Por quê:** "a opção de moldura está muito perdida, sempre demoro pra achar" (o dono vai passando as abas); e ligar a moldura pela primeira vez demora bastante no notebook. Hoje fica no painel do mapa, em *Moldura da cena* (`components/MapPanel.tsx`).
- **Pronto quando:** o dono escolheu o lugar novo (propor 2 opções com foto: a moldura como ferramenta no painel *Construir*, junto do que desenha o mapa; ou um botão na barra do mapa), e ligar a moldura na primeira vez não trava (medir antes: suspeita de compilar o programa da moldura na hora; entra no pré-carregamento do B-23).
- **Testes:** em tela, foto antes/depois do lugar; desempenho, o quadro mais longo ao ligar a moldura pela primeira vez.
- **Onde mexer:** `components/MapPanel.tsx`, `components/BuildPanel.tsx`, `map/ground/framePass.ts`; [design/moldura.md](design/moldura.md). Ligado ao B-32 (menos botões): o lugar escolhido aqui deve caber no desenho de lá.
- **Notas:**
  - Medição de antes (2026-12-09, notebook, Radeon integrada, D3D11; `docs/desempenho/2026-12-09-moldura-antes.json`): ligar a moldura pela primeira vez trava a página **4,8 s**; 4,2 s são o `getProgramParameter` esperando o programa da moldura compilar. Causa: `FramePass.draw` usa `linkProgram` (compila esperando) no primeiro desenho, fora do `ProgramCache` e do `warm` do B-23.
  - Opções de lugar fotografadas (`.dev/fotos/b26-opcaoA.png`: ladrilho *Moldura* no Construir, na vaga ao lado de *Escada*, opções embaixo; `b26-opcaoB.png`: botão *Moldura* na barra do mapa, opções num balão). Protótipo temporário marcado `// TEMP (B-26)` em `BuildPanel.tsx`, `BattleMap.tsx`, `MapPanel.tsx` e `components/frameProto.ts`: tirar depois da escolha. **Escolhida a opção A** (Construir).
  - Fase 2 feita (rapidez): `FramePass` usa `ProgramCache` (compila em paralelo; enquanto compila a moldura não aparece e `pending` entra no `busy` do `GroundRenderer`, que pede mais quadros) e ganhou `warm()`; `GroundRenderer.warm({ frame: true })` é chamado junto dos objetos quando o mapa do mestre abre (`GroundLayer.tsx`). Depois (`docs/desempenho/2026-12-09-moldura-depois.json`): ligar pela primeira vez **0,26 s** (era 4,8 s), o mesmo que qualquer mudança da moldura (170–220 ms, anotado nas pendências); a entrada não mudou com o `warm` (A/B: 5,03 s somados em quadros lentos com e sem). Sem teste automático: o caminho é WebGL e os testes rodam no Node; a prova é a medição.
  - Fase 3 feita (lugar): protótipo tirado. As opções saíram de `MapPanel.tsx` para `components/FrameOptions.tsx` (lê o mapa do estado). No `BuildPanel.tsx`, o ladrilho *Moldura* (`IconFrame`, textos `build.frame`/`build.frameTip` nos três idiomas) entra na grade depois de *Escada*, num `BuildTile` comum a todos. **Decidido: a moldura não é `MapTool`**: ferramenta trava o arrastar do mapa (só *Mover* arrasta), e para acertar a moldura o mestre quer mexer no mapa. O ladrilho abre as opções e põe o mapa em *Mover*; escolher uma ferramenta (clique ou tecla) fecha de vez (Esc depois não reabre). Sem tecla de atalho (as letras livres batem com WASD e os atalhos de token). Cabe no B-32: não acrescenta botão à barra. Fotos: `.dev/fotos/b26-antes.png` (no painel *Mapa*) e `b26-depois.png`. README e `design/moldura.md` atualizados.
  - Fotos em tamanho real da interface: script do Electron no scratchpad (abre `localhost:5173`, entra como Mestre, roda os cliques e grava `capturePage`); a captura do painel do navegador sai pequena demais.

### B-27 — Efeito no chão avisa o mestre e rola o dano (M) · feito, na branch feat/ajustes-2.18
- **Por quê:** "possibilitar que efeitos no chão (fogo, gás etc.) deem dano por turno em quem estiver sobre eles, ou ao menos avise ao mestre". Decidido: **aviso + atalho**, dentro do ADR-06 (o app não decide dano nem quem foi atingido).
- **Como fica:** o efeito ganha um campo opcional *Dano por turno* (expressão de dado digitada, ex.: `2d6`, e um tipo livre, ex.: "fogo"). No **início do turno** de um combatente cujo token está dentro da área (mesma regra de "início do turno" das condições, E15), o mestre vê um aviso: "Goblin 2 começa o turno dentro de *Muralha de fogo* (2d6)", com **Rolar e aplicar** (rola no servidor, ADR-07, vai ao log e subtrai da vida; o mestre pode mudar o valor antes, para metade ou resistência) e **Ignorar**. Sem dado no efeito, só o aviso. Fora de combate, nada.
- **Decidido (2026-12-13):** mestre vê e aplica todos; jogador vê e aplica só os dos próprios aliados (mesma permissão da vida). Vale no **início do turno** e ao **entrar** na área, em qualquer turno (empurrado também), **uma vez por turno por efeito** (regra do 5e). Efeito que chega ao token (criado/arrastado por cima, aura que anda) não avisa: o mestre aplica na mão.
- **Pronto quando:** aviso aparece no turno certo, para os tokens dentro da área (de qualquer tamanho), e o atalho rola e aplica; jogador não recebe vida de mob pelo aviso (`view.ts`).
- **Testes:** unitário no servidor (quem está dentro no início do turno, token grande pegando a borda, efeito inativo não avisa, jogador não vê vida de mob); em tela, o aviso e o log.
- **Onde mexer:** `shared/src/events.ts` (campo no efeito, ação de aplicar), `server/src/actions/effects.ts`, `server/src/actions/initiative.ts` (início do turno), `server/src/view.ts`; skill `acao-nova` (campo novo no arquivo de sessão); [design/efeitos.md](design/efeitos.md).
- **Notas:**
  - **Fase 1 feita (contrato e geometria):** `EffectDamage { dice, type }` opcional em `MapEffect` e `EffectState` (`shared/src/types.ts`); `damage` em `effect:add` e `effect:transform`, ação nova `effect:damage` (dono ou mestre), `LIMITS.effectDamageType` (24). Validação em `effectDamage()` (`server/src/actions/effects.ts`): a expressão passa por `normalizeExpression` (guarda "2d6+1"). Transformar troca o dano (ausente = o estado novo não dá dano); voltar ao anterior devolve o dano de antes. Arquivo de sessão lê e grava (reusa `effectDamage`).
  - **Quem está dentro:** `combatantInEffect()` em `shared/src/effectArea.ts` (o `areaPolygonCells` saiu de `client/src/map/effects/effectLayout.ts` para lá). Regra: o centro de alguma casa do token (`footprint`, miúdo incluso) cai na área, com a borda contando; pintura = alguma casa pintada. Testes em `server/test/effect-area.test.ts`.
  - **Fase 2 feita (servidor):** `server/src/actions/hazards.ts`. Avisos (`HazardWarning`, com nome, tipo e dano do efeito copiados) em `combat.hazards`; somem em `newTurn`/`resetCombat` e não vão no arquivo de sessão. Gatilhos: `warnStartOfTurn` em `startTurnOf` (depois de contar a duração; quem atrasou não repete) e `warnOnEnter` no `token:move` (fora → dentro, em qualquer turno; vindo de fora do mapa não conta). Uma vez por turno por efeito: `WeakMap` preso ao objeto do combate (`combat.turn`), vale mesmo depois de aplicar/ignorar. Só efeito ligado **e com dano** avisa (decisão: avisar em toda teia/névoa/escuridão seria barulho). `hazard:apply` (`half`, `value` digitado) rola no servidor, loga (mob/NPC escondido) e tira a vida por `changeHp()` (extraído do `hp:change`: vida temporária, lembrete de Concentração, fase do chefe). `hazard:dismiss`. Permissão = `editable()`. `view.ts` (`combatFor`): jogador só recebe avisos dos próprios aliados. Testes em `server/test/hazards.test.ts`.
  - **Não avisa (de propósito):** "Reunir aliados" (`allies:gather`) e crescer de tamanho não contam como entrar; efeito que chega ao token também não.
  - **Fase 3 feita (client):** `EffectDamageFields` e `damageOf()` em `client/src/components/FixEffectModal.tsx` (campo *Dano por turno* + *Tipo* ao fixar e ao transformar); no painel Efeitos, o dano na linha do efeito e o botão de chama (`DamageEditor`, popover com `effect:damage`). Aviso: `client/src/components/HazardWarnings.tsx`, no painel Iniciativa logo abaixo dos controles da vez (aparece também no celular), com *Metade*, *Valor* digitado, **Rolar e aplicar** / **Aplicar N** e **Ignorar**. Textos `effects.damage*` e `hazard.*` em pt-BR/en/es. Conferido no app (dev): dois avisos (começou o turno / entrou), metade (rolou 8, aplicou 4), valor digitado (7), editar dano no painel e o formulário.
  - **Armadilha:** não rodar `npx prettier` (o projeto não usa; ele baixa e reformata o arquivo inteiro com 80 colunas).
  - **Fase 4 feita (documentação):** linha em *Adicionado* no CHANGELOG, seção "Efeito no chão avisa e rola o dano (B-27)" em `docs/testes/2.18.md`, frase no README (parágrafo do *Mapa*, depois de *transforma*).
  - **Fica de fora (virar item se fizer falta):** lembrete sem dano (ex.: "Teia: teste de FOR"); aviso quando o efeito chega ao token (criado/arrastado por cima, aura que anda); "Reunir aliados" e crescer de tamanho contando como entrar; o "Desfazer" do movimento não tira o aviso que o movimento gerou.
  - **Não conferido na tela:** a vista do jogador (computador e celular); o filtro por papel tem teste no servidor.

### B-28 — Objetos novos: barcos, corpos, armas caídas e restos de batalha (M) · feito, na branch feat/ajustes-2.18
- **Por quê:** "adicionar mais objetos (barcos, corpos, espadas caídas…)". Já existem: árvore, pinheiro, palmeira, arbusto, rocha, pedras, tronco caído, toco, entulho, barril, caixote(s), tábuas, mesa, pilar, estátua, ossos, altar, tenda, carroça, poço, estante, cama, sacos, cogumelos, flores, grama alta.
- **Lista proposta (o dono corta ou acrescenta):** *na água:* barco a remo, barco pequeno com vela, destroços boiando; *restos de batalha:* corpo caído (humanoide, com variação de roupa), corpo de fera, esqueleto inteiro, espada caída, machado caído, lança, escudo caído, flechas cravadas no chão, mancha de sangue; *acampamento e estrada:* fogueira (apagada e acesa, a acesa com luz como as tochas), carroça virada, barril quebrado, caixote quebrado, cerca de madeira, placa de caminho, saco de dormir; *masmorra:* corrente e grilhões na parede, gaiola, pilha de moedas, jarro e ânfora, tapeçaria rasgada no chão.
- **Decidido (2026-12-13):** lista aprovada inteira pelo dono (os quatro grupos). Depois da página de teste, **corpo caído e corpo de fera saíram do escopo** (decisão do dono: não ficam para depois; ver Notas). Barco balança leve, só sobre água. A fogueira acesa já existe como fonte de luz (`MAP_TORCH_STYLES`, `campfire`); como objeto entra só a apagada *(chamada minha, falta o dono confirmar)*.
- **Pronto quando:** lista aprovada; desenho aprovado em página de teste (ADR-22, como `objetos-2-16-teste.html`); objetos no painel com tamanho padrão por tipo.
- **Testes:** página de teste aprovada; em tela, cena com todos os novos; desempenho na cena pesada (objetos novos não podem pesar).
- **Onde mexer:** `shared/src/types.ts` (`PROP_KINDS`, `PROP_DEFAULTS`), `client/src/map/props/` (`propShapes.ts`, `propShader.ts`); [design/objetos.md](design/objetos.md).
- **Plano (fases):** 1. página de teste do lote A (água e batalha, 12 tipos); 2. página do lote B (acampamento e masmorra, 12); 3. entrada no app (contrato, formas, tinta nova, balanço do barco, nomes, ícones, desenho 2D sem WebGL 2, teste no servidor); 4. cena com todos, desempenho, CHANGELOG, roteiro e `design/objetos.md`.
- **Notas:**
  - *Revisão do dono (2026-12-13):* **aprovados** barco a remo, barco com vela, destroços, espada, machado, lança, escudo e mancha de sangue. **Reprovados** corpo caído e corpo de fera ("dá para ver que é feito à mão no canvas"; o dono sugeriu buscar arte pronta). Esqueleto "ok, dá para polir" e flechas "parecem voando". Feito em seguida: flechas bem em pé (72°–80°; vista de cima curtas, sombra comprida), haste escura no pé e clara em cima, penas só em estrela vistas de ponta (as penas ao longo da haste viravam um triângulo que lia como ponta de flecha voando), furo escuro com anel de terra e torrões; esqueleto com costelas em arco que voltam ao meio, esterno, clavículas, bacia com asas achatadas, sacro e arco do púbis. Corpos tirados da página e do GLSL: o dono decidiu tirá-los do escopo de vez (nem arte pronta nem outra tentativa). Flechas e esqueleto esperam nova olhada do dono.
  - *Arte pronta para os corpos (pesquisa de 2026-12-13):* não achei corpo visto de cima que seja livre **e** combine com o estilo. "Top down dead things" (OpenGameArt) é CC-BY 3.0 em pixel art; o pacote da LetargicDev (CC0) é de pixel art simples; "Blood & Bodies" da 2-Minute Tabletop é pago (US$ 5) e licença de uso em mapa, sem garantia de poder ir dentro de um programa distribuído; o "Undead Top Down Token Pack" é pago e feito com IA. Além disso, objeto em imagem precisaria de um caminho novo no desenho (hoje todo objeto é forma calculada no atlas): decisão de estrutura, com ADR. É o mesmo achado do caminho A em `design/objetos.md`.
  - *Fase 1 (2026-12-13), página de teste:* [objetos-2-18-teste.html](design/objetos-2-18-teste.html) com o GLSL em [objetos-2-18-glsl.js](design/objetos-2-18-glsl.js), no formato do app (`Hit`, `take`, `M_*`), para passar sem reescrever. Tipos e nomes no app: `rowboat`, `sailboat`, `wreckage`, `corpse`, `beast`, `skeleton`, `sword`, `axe`, `spear`, `shield`, `arrows`, `blood`. Alcance e altura de sombra de cada um estão em `KINDS` no topo da página (vão para `PROP_EXTENT` e `PROP_CAST`).
  - *Materiais:* o atlas guarda o material em 4 bits e os 16 já estão em uso. As cores novas (pele, cabelo, pelo cinza e pardo, ouro, couro, aço, pano escuro) entram como **tons da tinta** (`M_PAINT`), nos níveis vagos do tom × 15 (1, 3, 5, 7, 8, 10, 12, 14). As 8 cores de hoje ficam onde já caíam (tom = i/7 → níveis 0, 2, 4, 6, 9, 11, 13, 15), então flores e afins não mudam. No app, `paintColor` vira o `OBJETOS_2_18.PAINT` (cor + detalhe por nível + `paintGloss` + `paintInk`); `albedo` já recebe `edge`.
  - *Novidades no desenho que vão para o `propShader`:* brilho do sol (aço, ouro, sangue molhado; `pow(n·h, 40)`); contorno quase sem traço no sangue (`paintInk`); veio da madeira ao comprido em x nos tipos novos (o `grainAcross` por tipo); barco e destroços **balançam só sobre água** (giro e deslize pequenos em `local()`, `uFloat`) com um anel de espuma em volta. No app falta decidir de onde vem "está na água" (amostra do terreno no centro do objeto, como `drownedPlants.ts`).
  - *Armadilha de compilação:* cada chamada de `shapeAt` copia a forma inteira no programa. Com 6 chamadas, o corpo e o esqueleto levavam ~15 s cada para compilar (sem cache, Windows/ANGLE); com uma chamada só dentro de um laço (`uNoUnroll` como **uniform**, nunca `const`), ~3,5 s, dos quais ~1,3 s são o fixo da página. O `propBakeFragment` do app chama a forma 3 vezes (o ponto e dois vizinhos): na fase 3, passar para uma chamada num laço, o que vale para todos os tipos (medir a primeira abertura antes e depois).
  - *Fase 2 (2026-12-13), lote B na mesma página:* botão **Lote** (`?lote=b`; cada lote compila só as suas formas). Formas em `OBJETOS_2_18.SHAPES_B`; ajudantes dos dois lotes em `HELPERS` (`pick4`, `takeRound`, `stainAt`, `bloodPool`). Usa do app `rockAt`, `crateBox`, `sackAt` e `takeHit` (copiados para a página iguais). Nomes no app: `campfireOut`, `cartTipped`, `barrelBroken`, `crateBroken`, `fence`, `signpost`, `bedroll`, `shackles`, `cage`, `coins`, `pottery`, `tapestry`. Alcance e sombra em `KINDS` (placa e gaiola com sombra saindo do pé).
  - *Tinta, troca de níveis:* com os corpos fora, os níveis de pele, cabelo e pelo ficaram livres e viraram **cobre** (1, com brilho; moedas e cadeado), **carvão** (3, rachado em células; fogueira e furo do barril), **cinza** (5, também a pena cinza das flechas) e **terracota** (7; jarros). Palha é `M_CLOTH` claro (o amarelo da tinta lia como queijo ou ouro).
  - *Ajustes feitos olhando a página:* furo do barril com borda quase preta (sem isso lia só como aduela escura) e aro cortado no furo; moedas viraram um monte (uma moeda por célula, as de baixo aparecendo entre as de cima) com pilhas e soltas em volta (moedas soltas do tamanho real sumiam como pontinhos); cerca com mourões e travessas mais grossos; letras da placa em traços sorteados (antes parecia régua); gaiola com barras arredondadas, argola no topo e cadeado; saco de dormir com canto do pé virado e costura do acolchoado; tapeçaria com buracos menores e de borda nítida. Lote B espera a olhada do dono.
  - *Revisão do dono, lote B (2026-12-13):* **ok** fogueira apagada, saco de dormir e correntes e grilhões; barril quebrado e tapeçaria "ok, dá para melhorar". **Reprovados** carroça virada ("totalmente 2D"), caixote quebrado, cerca ("estranha"), placa e gaiola (só deu para entender pelo rótulo), moedas ("sem textura, genérico") e jarro e ânfora ("feito no Paint"). O dono disse que a qualidade dos desenhos vinha caindo em relação aos objetos que já existiam, e o jogo é um produto para vender. Plano aprovado: (1) régua de qualidade na página; (2) desenho comum melhor (sombra de contato e de cantos calculada no preparo do atlas, brilho de chanfro na aresta, texturas CC0 de madeira, metal e barro com o ok do dono para baixar, leve inclinação mostrando a lateral nos objetos altos); (3) refazer os reprovados e polir o resto, conferindo os aprovados do lote A contra a régua.
  - *Fase de qualidade 1, régua (2026-12-13):* a página ganhou a linha **App:** no fim (barril, caixotes, carroça, poço, tenda, estátua, tronco caído, toco, pedregulho), com as formas copiadas do app por [objetos-referencia-gerar.cjs](design/objetos-referencia-gerar.cjs) para [objetos-referencia-glsl.js](design/objetos-referencia-glsl.js) (gerar de novo se o app mudar), o veio da madeira como no app (`uGrain`) e os materiais que faltavam na página (pedra lavrada, tijolo, água, chama). `?ref=0` esconde. Conferir todo objeto novo contra ela: volume em toda peça, brilho na aresta, sombra de contato, textura de verdade, forma que se entende sem rótulo. Achado: na página (sem a sombra e a luz da cena do app), a carroça do app também é bem simples; a sensação de 3D do jogo vem muito da sombra projetada e da luz da cena. A fase 2 deve subir o padrão dos novos acima dessa linha, não só igualar.
  - *Fase de qualidade 2, acabamento (2026-12-13):* a página passou a **assar** cada objeto uma vez numa textura, como o app (`bakeFragment`: forma + inclinação, com o mesmo formato do atlas do app), e a desenhar com um programa só (`DRAW_FS`) que lê dela; a sombra também lê da textura. Antes, calcular a forma a cada quadro com o acabamento novo derrubou o contexto WebGL da página. Acabamento novo (botão **Acabamento: Hoje / Novo**): sombra de cantos (12 pontos em dois anéis, raio 0,045 e 0,12; o que está mais alto ao lado escurece), chanfro (perto da borda de cada parte a normal vira para fora, pela direção em que a distância à borda cresce) e sombra de contato no chão em volta do pé. **No app:** a sombra de cantos vai no canal B da inclinação (hoje vazio, `outSlope = vec4(n.xy, 0, 1)`) e o chanfro já sai na normal assada; o contato no chão é o `sd` de fora do atlas. Medido (notebook, ANGLE): assar os 63 objetos da página leva 46 ms sem e 68 ms com o acabamento (~0,35 ms a mais por objeto, uma vez só); cada programa de assar compila em 0,2 a 0,6 s sem cache. Nada muda no custo por quadro.
  - *Texturas candidatas (ambientCG, CC0 confirmado em docs.ambientcg.com/license):* madeira `Wood060` (escura, áspera) e `Wood059` (gasta, acinzentada); ferro `Metal041B` (enferrujado); barro `Clay009`; palha `ThatchedRoof001A`. Zips 1K-JPG de 6 a 11 MB cada (~43 MB, só na pasta temporária); no projeto ficariam só cor e relevo (normal) em webp, ~100 a 300 KB cada, convertidos no navegador (não há `sharp`/`cwebp` no projeto). Atenção: as texturas do chão são aquarela pintada à mão (Jonas Voland, CC0); foto pode destoar, então a ideia é usar a foto só como detalhe (relevo e variação de claro e escuro) sobre a cor da nossa paleta. Download espera o ok do dono.
  - *Texturas (2026-12-13, ok do dono):* baixadas as 5 e reduzidas para 512 px em JPEG (cor + relevo normal GL), em `client/public/objetos/` com `LICENCA.txt` (~770 KB no total; o Vite copia para o build, mas o app ainda não usa). `scripts/paginas.mjs` serve essa pasta e `.jpg`. Na página, botão **Textura: Sem / Com**: cada foto vira uma textura só (RG = relevo, B = claro/escuro em volta da média, A = quanto o vermelho passa do azul), nas unidades 8 a 12; `detailAt` soma o relevo à inclinação assada e multiplica a cor da paleta pelo claro/escuro (a cor continua a nossa). Madeira clara (`M_WOOD`) = Wood059, escura (`M_DARK`) = Wood060, seguindo o veio (`grainCoord`); ferro (`M_IRON` e tinta aço) = Metal041B, com a ferrugem tingindo o `M_IRON`; barro (tinta `P_CLAY`) = Clay009; palha (`M_CLOTH` com tom > 0,93) = ThatchedRoof001A, sem a trama de tecido. Na palha do caixote quebrado tirei as listras desenhadas na forma (brigavam com a foto e viravam zebra). Visto de perto: correntes e grilhões ganharam ferrugem e leem bem; madeira com veio de verdade (também na linha App); barro com poros. Palha ainda é só uma mancha clara: refazer na fase 3. **Armadilha:** GLSL não aceita `cond ? samplerA : samplerB` (tipo opaco); escolher a textura com `if`. Bordas assadas a 170 pontos por casa serrilham um pouco no "bem de perto" (o app também assa); conferir a resolução do atlas do app na integração.
  - *Fase de qualidade 3, refeitos (2026-12-13), esperando o dono olhar antes do polimento (barril, caixote, tapeçaria e revisão do lote A):*
    - **Objetos em pé desenhados um pouco de lado** (`LEAN = 0.5` em `OBJETOS_2_18.HELPERS`): um ponto na altura z aparece LEAN·z mais para cima na tela. Ao longo do raio de visão o mais alto é o mais perto, então `take` (fica o de h maior) já resolve quem está na frente, e a luz pela inclinação escurece as faces viradas para longe do sol. Ajudantes: `uprightCoord` (face de tábua em pé), `postAt` (poste com topo de anéis), `railAt`, `uprightBar`, `vesselAt` (sólido de revolução achado descendo pelo raio, 24 passos + 5 de ajuste), `coinStackAt` (cilindro com a borda de cada moeda). Na página, `UPRIGHT` (placa, cerca, gaiola, jarros, moedas): veio em pé na madeira escura (`uGrain` 3, `grainSwapped`), **sombra que sai do pé** (`uLean`: a varredura procura o ponto na altura t·cast desenhado LEAN·altura acima, e só aceita altura nessa faixa) e sombra de contato só perto do chão.
    - **Carroça virada → "Carroça tombada":** caixa aberta como a do app, mas inclinada (fundo e guarda descem de um lado; a luz pega a rampa), roda de pé vista de lado, a outra roda deitada no chão com dois raios faltando e o aro rachado, eixo quebrado, varal partido, carga escorregada e derramada.
    - **Cerca:** mourões em pé com o topo à vista e travessas pregadas na frente; no vão quebrado uma travessa pendurada até o chão e outra no chão. **Placa:** poste quadrado em pé, de uma a três tábuas em seta para os lados com as letras na face, pedras no pé. **Gaiola:** 14 barras em pé até o aro do meio e cúpula até a argola; as da frente passam na frente do chão (tábuas, palha, às vezes ossos), cadeado de cobre na frente; sombra gradeada. Tamanho na página 0,65 (antes 0,47).
    - **Jarros:** vaso e jarro em pé (barriga, faixa escura contornando o bojo, boca com o escuro de dentro, alças dos lados); a ânfora deitada e os cacos continuam vistos de cima. **Moedas:** moedas do monte inclinadas (elipse e altura por moeda: luz e brilho variam), monte mais alto, colunas em pé com a borda de cada moeda à vista (às vezes de prata).
    - Sombra (todos os sólidos): a ponta da sombra agora também respeita a altura; antes uma peça baixa e espalhada (a roda no chão) projetava um "fantasma" inteiro no fim. **Conferir no app** se `PROP_DRAW_FRAGMENT` tem o mesmo defeito.
    - **Decisão pendente:** a inclinação é assada no espaço do objeto, então girar o objeto gira o lado que aparece (a cerca girada parece tombar). Opções: assar os tipos em pé por giro (atlas maior) ou travar o giro deles em passos que mantêm o "de lado". Lote A compila sem erro com os ajudantes novos.
    - *Dono aprovou os refeitos e o "de lado" (2026-12-13).* Polimento: barril com cada aduela abaulada (a luz muda de uma para outra) e o fundo de dentro menos chapado; tapeçaria amarrotada (ondas largas e vincos numa direção sorteada); caixote já tinha ganhado a palha de foto. **Falta:** rever o lote A contra a régua (flechas e esqueleto ainda esperam o dono; os barcos e destroços podem ganhar o "de lado" no mastro e na vela) e depois a integração no app.
    - *Lote A contra a régua (2026-12-13; dono aprovou flechas e esqueleto):* armas, escudo, sangue e barco a remo já estavam no nível. **Destroços** refeitos: a proa de um barco partida (borda, fundo de tábuas, costelas passando da quebra, farpas claras), duas a quatro tábuas soltas em volta e, às vezes, um caixote ou um barril de pé boiando (antes eram só tábuas soltas, pareciam gravetos); tamanho na página 1,0 (antes 0,85). **Barco com vela:** mastro, retranca, estai e vela em pé (LEAN): a vela aberta mostra a face (triângulo com os panos e às vezes a faixa) e a enrolada fica sobre a retranca, amarrada; o casco continua visto de cima. O barco girado parece adernar, o que fica natural. *Ajuste (dono achou o mastro deslocado e o estai solto):* o mastro sobe a partir do convés (`DECK` 0,4: o pé fica no meio do casco, com uma carlinga), o estai desce até a roda de proa e a sombra do barco conta o "de lado" só acima do convés (`uLeanBase` na página). `uprightBar` foi para os ajudantes comuns; na página, `UPRIGHT` (sombra que sai do pé) inclui o barco com vela e `UPRIGHT_GRAIN` (veio em pé na madeira escura) fica só para placa, cerca e gaiola. **Próximo passo:** integração no app (lista na *Fase 2* acima, mais: `LEAN` e a sombra em pé no `PROP_DRAW_FRAGMENT`, a decisão do giro dos objetos em pé, a sombra sem fantasma na ponta, as texturas de foto e a régua de veio por tipo).
  - *Integração no app, plano (aprovado 2026-12-13):* 1. base do desenho sem tipos novos; 2. lote A no app (contrato, extents/casts, nomes, ícones, teste no servidor; barco balança só sobre água); 3. lote B e os objetos em pé (sombra a partir do pé com a altura em pé assada no `outSlope.a`; giro assado por objeto, com o giro na chave do atlas e novo preparo ao soltar; conferir a sombra fantasma); 4. cena com todos, desempenho na cena pesada, CHANGELOG, roteiro, `objetos.md` e a skill `objeto-novo` com os caminhos do app. Sem WebGL 2, os tipos novos mostram só o ícone do painel.
  - *Integração, fase 1 (2026-12-14), base do desenho:* vale para todos os objetos de hoje.
    - **Preparo** (`propBakeFragment`, `propShader.ts`): uma chamada só de `shapeAt` num laço de 15 (o ponto, os dois vizinhos e 12 pontos de sombra de cantos em dois anéis), chanfro na normal e sombra de cantos no canal B da inclinação.
    - **Desenho** (`PROP_DRAW_FRAGMENT`): sombra de cantos, brilho do sol (`paintGloss`), traço por cor da tinta (`paintInk`) e sombra de contato no chão (só na camada de baixo, fora árvores, `uContact`).
    - **Fotos de detalhe** (`propDetails.ts`, unidades 5 a 9; `GroundLayer` carrega e o `GroundRenderer.setPropDetails` passa): madeira, ferro com ferrugem, barro e palha. A cor continua a da paleta. Sem as fotos, sai o desenho com veio calculado.
    - **Tinta:** `paintColor` da página, com 16 cores. As 8 de hoje ficam nos mesmos níveis; o sangue (13) ganhou borda seca.
    - **Atlas:** resolução 96 por casa (`PROP_TIERS = [96, 48, 24]`), cabem 72 grandes e 100 pequenos; mesma memória. **Orçamento de preparo por quadro:** `BAKE_POINTS_PER_FRAME` (2 grandes a 96, ~3 ms), com pelo menos um por quadro e no máximo 6.
    - **Barraca:** a lona vai até 0,92, porque acima de 0,93 o tecido vira palha.
    - **Armadilha de desempenho:** com `texture()` dentro de `if` (uma foto por material), o Direct3D/ANGLE lia as cinco fotos em todo ponto. O desenho dos objetos foi de p90 3,1 para 10 ms. Com `textureLod` e o nível calculado pelo tamanho do pixel (`detailLod`), voltou para 3,2 ms.
    - **Medições** em [desempenho/2026-12-14-b28-fase1.json](desempenho/2026-12-14-b28-fase1.json): bench `forestWind`, `zoom` e `pan` igual antes e depois, dentro do ruído. Preparo a 96: ~1,2 ms o pequeno e ~1,6 ms o grande.
    - **Fotos** em `.dev/fotos/b28-fase1-{antes,depois}{,-perto}.png`.
    - **Teste:** `prop-layout.test.ts` cobre a resolução 96 e o lado dos lugares.
  - *Integração, fase 2 (2026-12-14), lote A no app:*
    - **Contrato:** 10 tipos no fim de `PROP_KINDS` (`rowboat`, `sailboat`, `wreckage`, `skeleton`, `sword`, `axe`, `spear`, `shield`, `arrows`, `blood`), todos no chão e sem tapar a visão (`PROP_DEFAULTS`). Teste em `props.test.ts`.
    - **Tabelas do client:** `PROP_EXTENT` e `PROP_CAST` (os da página; sangue 0,01, porque o teste pede sombra > 0), `ROOM` do espalhar, `PROP_LABEL` e os nomes em pt-BR, en e es.
    - **Formas:** `propShapesNew.ts`, gerado do `objetos-2-18-glsl.js` sem reescrever (ajudantes + `SHAPES`; as crases dos comentários viraram aspas). Só os programas de preparo dos tipos novos levam esse GLSL (`LOT_A` em `propShader.ts`); os de antes compilam igual. O lote B entra do mesmo jeito na fase 3.
    - **Veio:** `grainMode` 0 (madeira ao comprido em x) para os tipos a partir de `rowboat`.
    - **Na água:** `FLOATING_KINDS` (barcos e destroços). `propPass.setProps` recebe o terreno gravado (`GroundLayer` passa o `committed`) e marca quem tem o centro na água (`waterProbe` em `drownedPlants.ts`, a mesma conta das plantas afogadas, com o mar da borda aberta). Vai na linha como `vKind.w = 2` (1 continua sendo a copa transparente). No desenho: balanço da página e anel de espuma no lugar da sombra de contato. A espuma ficou mais forte que na página (alfa 0,65, largura 0,1), porque o anel fino sumia nos reflexos da água do app.
    - **Quadros:** com algum objeto boiando, `swaying` fica ligado e os objetos são redesenhados a cada quadro, como com vento.
    - **Sem WebGL 2:** marca redonda na cor do material (`marker` em `propArt.ts`).
    - **Dev:** cena pronta `rpgDev.cena("lote-a")`.
    - **Medido** em [desempenho/2026-12-14-b28-fase2.json](desempenho/2026-12-14-b28-fase2.json): o bench ficou igual (p95 17,0–17,1); barcos balançando com 136 objetos a 60 fps; preparo novo compila em 0,1–1,0 s cada (esqueleto 1 s), em paralelo, fora da página.
    - **Fica para a fase 3:** a vela e o mastro em pé (LEAN) já saem da forma, mas a sombra ainda sai como a de objeto deitado e o "de lado" gira com o barco. Também falta conferir a sombra fantasma.
  - *Integração, fase 3 (2026-12-14), lote B e objetos em pé:*
    - **Contrato:** 12 tipos no fim de `PROP_KINDS` (`campfireOut` … `tapestry`), todos no chão e sem tapar a visão. Teste em `props.test.ts` (inclui girar a placa). Tabelas do client como no lote A.
    - **Formas:** `propShapesNew.ts` ganhou `PROP_SHAPES_LOT_B`. É gerado da página e depois transformado (na fase 4 o script foi para `docs/design/objetos-2-18-gerar.cjs`): a subida fixa em -y (`LEAN`) virou o vetor `uLeanVec` (a subida da tela no espaço do objeto), com `leanFrame`/`fromLeanFrame`/`leanDown`/`acrossLean` nos ajudantes; `uprightCoord` resolve o sistema 2×2. A placa deixa as tábuas sempre de frente (giradas 90° ficavam de quina e sumiam); o giro escolhe o lado da seta.
    - **Giro assado:** os em pé (`UPRIGHT_KINDS` em `propLayout.ts`: barco com vela, placa, cerca, gaiola, jarros, moedas) têm o giro (grau inteiro) na chave do atlas (`propSlotKey`) e o preparo recebe `leanVector(rotation)`. Durante o giro pela alça a forma antiga acompanha; ao soltar, assa a nova. Teste em `prop-layout.test.ts`.
    - **Sombra a partir do pé:** o preparo dos em pé segue o laço da única chamada de forma por mais 16 passos (só dentro da silhueta) procurando a altura da coluna em pé naquele ponto do chão, e grava no A da textura de inclinação (estava livre). O mapa de alturas (`PROP_HEIGHT_FRAGMENT`) lê esse valor para os em pé, então a sombra do sol e das tochas sai do pé e não de onde a ponta aparece (era a "sombra fantasma"). Sombra de contato dos em pé só perto do chão.
    - **Veio:** `grainMode` 3 (placa, cerca, gaiola): a madeira escura dos postes corre em y.
    - **Dev:** `rpgDev.cena("lote-b")` (os 12 e os em pé girados 0/45/90/180, ao entardecer).
    - **Medido** em [desempenho/2026-12-14-b28-fase3.json](desempenho/2026-12-14-b28-fase3.json): bench igual à fase 2 (p95 17,0–17,3; zoom repetido 5× com p95 17); preparo de um em pé 2,7 ms (mediana, 192 px) contra 2,4 ms de um deitado; compila em 0,3–0,75 s cada.
    - **Fica para a fase 4:** cena com todos os objetos e medição na cena pesada, `docs/design/objetos.md` e a skill `objeto-novo` com os caminhos do app (e o *pendente no app* do LEAN, agora resolvido).
  - *Fechamento, fase 4 (2026-12-14):*
    - **Cena pesada:** `rpgDev.cena("objetos-2-18")`: os 48 tipos de antes uma vez e os 22 novos oito vezes (224 objetos), giros sorteados, barcos boiando, entardecer. Medido em [desempenho/2026-12-14-b28-fase4.json](desempenho/2026-12-14-b28-fase4.json): parado, zoom e arraste com p95 17,0–17,1 ms (60 fps), enquadrado e afastado.
    - **Montagem numa página recém-aberta:** um quadro de ~3,5 s, mas é a primeira água da página (a cena `mar`, sem objetos, dá ~3 s; já conhecido no `firstWater`). Os preparos dos objetos somaram 0,37 s de placa, espalhados por quadros. Não mexi.
    - **Gerador no repositório:** `node docs/design/objetos-2-18-gerar.cjs` refaz `propShapesNew.ts` igual ao atual (conferido com diff).
    - **Docs:** `docs/design/objetos.md` (os 22 tipos, acabamento, giro e sombra dos em pé, sem WebGL 2) e a skill `objeto-novo` (caminhos do app e checklist para levar um tipo novo).
    - **Fora do B-28:** navio grande (B-37).

### B-29 — Efeitos ao pegar, arrastar e largar o token (M) · feito, na branch feat/ajustes-2.18
- **Por quê:** "efeitos nos tokens ao serem movidos, colocados no chão etc." O principal para o dono: mover, arrastar, largar.
- **Proposta para a página de teste:** ao pegar, o token sobe um pouco (sombra maior e afastada, leve aumento); ao arrastar, um rastro curto ou poeira pelo chão de acordo com o terreno (poeira na terra e areia, respingo na água, nada no piso); ao largar, pequeno impacto (sombra volta, poeira em anel, um quique leve). Os outros jogadores veem o token deslizar até a casa nova (já existe `dragFollow.ts`) com o mesmo pouso.
- **Pronto quando:** desenho aprovado em página de teste (ADR-22) e no app, respeitando *Reduzir efeitos*; sem custo visível (medir arrastar token na cena pesada).
- **Testes:** página de teste; em tela, gravação; desempenho, cenário de arrastar token.
- **Onde mexer:** `client/src/map/Token.tsx`, `tokenPose.ts`, `dragFollow.ts`, `useEased.ts`; animações do campo do E24 (SPEC, seção 18).
- **Notas:** 2026-12-14, as 4 fases feitas: 1. página de teste aprovada pelo dono; 2. no app, para quem arrasta; 3. deslize para os outros; 4. medição.
  - Fase 4: cenários novos `tokenDrag` e `tokenSlide` no `?bench` ([bench.ts](../client/src/bench/bench.ts)); medição em [2026-12-14-b29.json](desempenho/2026-12-14-b29.json) (notebook, antes e depois no mesmo código). Arrastar e largar: p95 33 ms antes e depois. Deslize: p95 17 ms antes e depois. Os 33 ms do arraste já existiam (causa provável: o chão redesenha a sombra do token a cada passo; em `docs/pendencias.md`).
  - Decisão da fase 4: os seguidores do token (sombra pela luz, aura, tocha, efeito fixo) **não** acompanham o deslize quadro a quadro; ficam na casa antiga e passam para a nova no pouso. Quadro a quadro, o deslize caía para p95 33 ms (teste A/B).
  - Achado na fase 4: o `fitMap()` do teste procurava o botão pelo rótulo, que o botão largo "Ajustar" não tinha (ganhou `aria-label`); e sem imagem de fundo o "Ajustar" não enquadra (volta à escala 1 no canto; em `docs/pendencias.md`). O teste sempre mediu a cena pesada nesse canto.
  - Fase 3, no `Token.tsx`: o render guarda onde o token estava desenhado quando `c.pos` muda; um `useLayoutEffect` devolve ele para lá e desliza até a casa nova. Quem largou aqui não desliza (já está lá). Os seguidores (sombra pela luz, aura, tocha, efeito fixo) ficam na casa antiga e passam para a nova no pouso, pelo `dragFollow` (só quando nenhum outro token está sendo arrastado). Conferido no app: caminho do deslize, segunda ordem no meio, quem arrasta sem deslize, *Reduzir efeitos* saltando, quadros ≤ 22 ms durante o deslize (dev).
  - Não conferido com dois aparelhos de verdade (o movimento "de outro" foi simulado com `rpgDev.act` no mesmo navegador; o caminho no código é o mesmo).
  - Fase 2: [tokenMove.ts](../client/src/map/tokenMove.ts) (subida, quique, sombra, partículas, chão do pouso), `Token.tsx` (animação no corpo, só enquanto erguido ou assentando; sombra num `Shape` antes do corpo; pouso no `handleDragEnd`) e [LandingDust.tsx](../client/src/map/LandingDust.tsx) (partículas de todos os tokens numa forma só, na camada da aura). *Reduzir efeitos* desliga tudo. Conferido na tela com fotos (terra, grama, areia, água; mob e NPC).
  - Decisão da fase 2: a sombra no app tem o contorno do próprio token, desfocado uma vez e guardado, mais longe e mais forte que na página. A redonda da página ficava escondida atrás do token quadrado, da barra de vida e da placa do nome.
  - Terreno e piso vêm do store (`terrain`, `floors`), não de `state.battle` (chegam em pedaços, à parte).
  - Arquivos: [design/token-mover-teste.html](design/token-mover-teste.html) (`npm run paginas`); o desenho em [design/token-mover-fx.js](design/token-mover-fx.js), no formato do app; a descrição em [design/tokens-movimento.md](design/tokens-movimento.md).
  - Decidido com o dono: o pouso (poeira, quique) ficou. Durante o arraste fica só a sombra macia embaixo do token, solta (sem encaixar no grid). Saíram o **rastro de poeira** (ruído) e a **marca na casa de destino**: o contorno claro destoava, e no canto entre quatro casas a marca pulava de uma para outra.
  - Achado da fase 1 (resolvido na 3): os outros jogadores **não** viam o token deslizar, ele saltava. O `dragFollow.ts` só move aura e efeito fixo na tela de quem arrasta. O deslize é trabalho novo e fica só no client.
  - Armadilhas:
    - Com o painel do navegador escondido, a animação da página para (o `requestAnimationFrame` segura).
    - Partícula que nasce embaixo do token não aparece: o anel do pouso nasce na borda (1 × o raio).
    - Com zoom, a câmera não pode seguir o token durante o arraste: ele foge do ponteiro.
    - Clique simples também ergue e pousa o token. Pegar de novo no meio do pouso precisa funcionar, senão o toque duplo do mousepad falha.
    - Ao largar, a página fica ~190 ms sem quadro, com ou sem os efeitos (já existia; está em `docs/pendencias.md`). A descida usa passo de no máximo 0,05 s por quadro, para não sumir nesse buraco.
    - Testar com `import()` do `tokenMove.ts` no console: depois de editar, o app usa a versão com `?t=…` (veja na lista de recursos da página); sem ela, é outro módulo, com outras partículas.

### B-30 — Efeitos de ataque de um token no outro (G) · feito, na branch feat/ajustes-2.18
- **Por quê:** "efeitos de ataques (luz, raios, sei lá)". Decidido: ao rolar o ataque, **escolher o alvo**, e sai o efeito de um token para o outro. O dono pede pensar em todos os casos: ataque em área, errar o golpe etc.
- **Perguntas para a fase de desenho (documento `docs/design/ataques.md`):** como escolher o alvo sem atrapalhar a rolagem de hoje (clicar no token depois de *Rolar ataque*? alvo pelo menu do token?); acerto ou erro: o app não sabe a CA de forma confiável (ADR-06), então o efeito sai ao rolar e o **resultado** é marcado por quem rola ou pelo mestre ("acertou" e "errou" no log, com efeito de bloqueio/desvio), ou o efeito só mostra a trajetória sem dizer se acertou; tipos de efeito (corte, projétil, raio, fogo, gelo, cura…) escolhidos pelo tipo de dano ou por quem rola; vários alvos e área: o efeito de área já existe (E17, E19), então ataque em área sai do conjurador até o centro da área e "explode" nela; névoa de guerra: quem não vê o atacante ou o alvo não vê o efeito.
- **Pronto quando:** documento de desenho aprovado e dividido em fases; cada fase com página de teste (ADR-22).
- **Testes:** a definir no desenho (unitário do alvo e da visibilidade no servidor; página de teste; desempenho).
- **Onde mexer:** `shared/src/events.ts` (`dice:roll` com alvo), `server/src/actions/dice.ts`, `server/src/view.ts`, `client/src/components/DicePanel.tsx` e `SheetTabs.tsx` (rolagens), camada nova acima dos tokens (como `LandingDust.tsx`); [design/ataques.md](design/ataques.md), [design/efeitos.md](design/efeitos.md).
- **Notas:** 2026-12-14, fase 1 (documento [design/ataques.md](design/ataques.md)) aprovada pelo dono, com as 5 respostas propostas. Fase 2 aprovada pelo dono: [design/ataques-teste.html](design/ataques-teste.html) com o desenho em [design/ataques-fx.js](design/ataques-fx.js) (formato do app, como o `token-mover-fx.js`). Fase 3 (contrato e servidor) feita: tipos `AttackElement`/`AttackForm`/`AttackFx`/`AttackOutcome` e `isAttackElement`/`isAttackForm` em `shared/src/types.ts`; `dice:roll` com `targetIds`/`targetEffectId`/`fx`, ação `roll:outcome` e `LIMITS.attackTargets` (8) em `events.ts`; handlers e acerto automático pelo dano em `server/src/actions/dice.ts`; filtro `seenTargets` em `view.ts`; campo `element` em ataque salvo, arma e magia (`elementOf` em `actions/sheet.ts`, fora do `attackFields` para não entrar no loot do baú); arquivo de sessão e `save-guard`; testes em `server/test/attack-targets.test.ts`. Fase 4 (no app) feita: o desenho foi passado para `client/src/map/attackFx.ts` (tipos fechados, mesmo desenho da página); a camada `map/AttackFxLayer.tsx` fica acima dos tokens e da luz, toca quando chega ataque ou dano com alvo (espera os dados 3D: o DiceOverlay marca `rolling` depois de o log chegar, então cada linha espera aparecer lá e sair) e quando muda o acertou/errou (sem repetir quando foi o dano que marcou); o token avança, treme e desvia pelo corpo registrado em `map/poseBodies.ts`. Mira no store (`aimIds`, `aiming`) e em `client/src/aim.ts` (`aimFields` manda alvos e `fx`; a forma sai do primeiro alvo: encostado = golpe ou toque); palpite do elemento pelo nome em `client/src/attackElement.ts` (início da palavra; fim só para armas compostas do inglês, senão "Justice" virava gelo), com teste em `server/test/attack-element.test.ts`. Botão `components/AimButton.tsx` no painel Dados e nos ataques da ficha; alvos e Acertou/Errou na linha do log (`AttackTargets` em `RollLog.tsx`). Conferido no app (bola de fogo, relâmpago, flecha, errou, dano marcando acertou, Reduzir efeitos; console limpo). Diferença do desenho: com a mira ligada, **todo clique** num token põe ou tira da mira (sem Shift), e rolar desliga a mira. Campo *Efeito* feito: `components/ElementSelect.tsx` (vazio mostra o palpite pelo nome) no ataque novo da ficha, no item, na magia nova e em `AttacksField` (bestiário); os botões + e − do item passaram a reenviar o efeito (`itemWithQty` em `client/src/weapons.ts`, com teste: antes apagavam). Mira também na lista de magias da ficha (quando há magia com dano). Fase 5 (área) feita: com a mira ligada, clicar no chão dentro de uma área (a de cima, ligada, sem ser pintura) mira nela (`aimEffectId` no store, `toggleAimEffect` em `client/src/aim.ts`, `aimAt` no `BattleMap.tsx`); fora de área, desliga a mira. A rolagem manda `targetEffectId`; `AttackFxLayer` toca `areaAttack` na forma convertida por `client/src/map/effectFxArea.ts` (puro, com teste em `server/test/attack-area.test.ts`; o tipo `FxArea` mudou para lá para o teste do servidor não puxar o DOM) e, no dano, o estouro nos tokens na mira. Cubo = retângulo cheio (`solid`, sem o raio da linha). Área na mira desenhada com `drawAreaMark`. Conferido no app (esfera com bola de fogo, cone com relâmpago, clique fora). Ataque e dano com a mesma área tocam o clarão duas vezes (a mira fica até o turno passar): aceito, área do 5e quase sempre só rola dano. Fase 6 feita: cenário `attacks` no teste de desempenho (`client/src/bench/bench.ts`: 8 ataques com 2 alvos de uma vez e os 8 danos, dados 3D desligados), medição em `docs/desempenho/2026-12-14-b30.json` (notebook): mediana 16,7 ms, p95 283 ms; com o A/B sem alvo nem efeito, o p95 dá o mesmo (250–283 ms): o pico é cada rolagem chegando na cena pesada (110–280 ms de `DOMWebSocket.onmessage`), que já existia, e foi para `docs/pendencias.md`. Os efeitos não somam custo medível (`gl` igual ao `forestWind`). README explica a mira. Item fechado.
  - O que a página tem e como cada efeito ficou: seção *Página de teste* do documento.
  - Pedido do dono no teste (aprovado): corte, perfuração e impacto ficavam iguais (todos flecha de longe, todos arco de lâmina de perto). Agora: de longe, machadinha, flecha e pedra (girando, com sombra no chão); de perto, arco, estocada reta e pancada de cima.
  - Custo na página: ataque sozinho ~0,2 ms por quadro; 8 ataques + 8 danos juntos, 1,2–2,5 ms na maioria dos quadros, picos isolados de ~13 ms medidos num canvas fora da tela (conferir no app, no notebook, na fase 6).
  - Armadilhas: rastro emitido pelo tempo saía em bolinhas separadas e pesava; agora é pela distância. O estouro inteiro em cada pedaço da área passava do teto de partículas (700); a área usa `areaPiece`. Raio de linha longa saía da área: aspereza menor (`rough`) e galhos com teto de tamanho.
  - Conferência por foto: `await snap({ element, zoom, focus }, [[() => rollAttack(), segundos]])` no console da página monta, avança o tempo e pausa.
  - Achados do levantamento: a névoa é filtrada no servidor (`inSight` em `view.ts`): o jogador nem recebe mob coberto, então o efeito só desenha entre posições que o client conhece, e os ids de atacante e alvo precisam passar pelo mesmo filtro. Hoje a linha do log guarda só o nome de quem rolou (`as`), não o id; `dice:roll` acha o combatente por `asId` (mestre) ou `playerCharacter` (jogador).
  - Efeito de ataque fica acima dos tokens (sprites, como o pouso do B-29), não no passo dos efeitos de área da placa, que fica embaixo deles.

### B-31 — Hora do dia e clima num controle só (M) · feito, na branch feat/ajustes-2.18
- **Por quê:** hoje clima e iluminação são botões; o dono quer algo mais direto, como "uma roda dinâmica" (scroll do mouse ou outro jeito). Iluminação, para ele, é a **hora do dia**; o clima entra junto.
- **Protótipos a fazer (página de teste, o dono escolhe):** (a) mostrador de relógio: girar o ponteiro (arrastar ou scroll) passa por madrugada, amanhecer, dia, entardecer e noite, com a luz do mapa mudando ao vivo; clima em anel em volta; (b) menu radial que abre no clique (como o menu do token), com hora do dia num lado e clima no outro, scroll ajusta intensidade; (c) faixa deslizante na barra do mapa com o céu desenhado (sol/lua andando) e ícones de clima. Hoje a luz é por passos (`LightId`); passar a contínua é decisão à parte (pesa no desenho? medir).
- **Pronto quando:** protótipo escolhido; no app, mudar hora e clima com no máximo um clique e um gesto.
- **Testes:** página de teste; em tela; desempenho se a luz virar contínua.
- **Onde mexer:** `shared/src/events.ts` (`weather:set`), `server/src/weather.ts`, `client/src/map/ground/sceneLight.ts`, painel de clima; [design/clima.md](design/clima.md), [design/luz.md](design/luz.md). Ligado ao B-32.
- **Notas:**
  - Plano em 4 fases (aprovado): (1) página de teste com os 3 protótipos, o dono escolhe; (2) contrato e servidor: hora do dia no `WeatherState`/`weather:set`, faixa de luz derivada da hora para a visão, arquivo de sessão antigo aceito, testes; (3) client: luz contínua no `sceneLight` e o controle escolhido no lugar dos botões do `WeatherPanel`; (4) medição, CHANGELOG, roteiro, Notas.
  - Fase 1 feita: [design/hora-clima-teste.html](design/hora-clima-teste.html) (`npm run paginas`). Os três controles mexem na mesma cena 2D (luz aproximada: ambiente + sol, sombra pela direção do sol, tochas). Esperando a escolha do dono.
  - Luz pela hora na página: pontos `KEYS` (0 h noite, 6 h amanhecer, 8 h manhã, 12,5 h meio-dia, 15,5 h dia de hoje, 18,5 h entardecer de hoje, 20 h noite) misturados como o `blendSceneLight` (com suavização). Amanhecer, manhã e meio-dia são luzes novas (sol do outro lado de manhã, sombra curta ao meio-dia). Noite = luar ou escuro conforme a "lua" (liga/desliga no controle).
  - Decisão proposta para a visão: o servidor continua usando o `LightId` (`VISION_FEET`), derivado da hora por `bandAt` (dia 7–17,5 h; entardecer 5,5–7 h e 17,5–19,5 h; resto luar/noite pela lua). Assim a regra da névoa não muda (ADR-06).
  - Hora contínua no app só muda valores de luz passados à placa por quadro (sem passo novo); medir mesmo assim na fase 3. Arrastar a hora vai mandar muitos `weather:set`: enviar com intervalo (~100 ms) e no soltar.
  - Os 17 climas: no relógio cabem todos no anel (um clique); no radial ficam nos 4 grupos, que abrem ao passar o mouse; na faixa, lista em 4 colunas. A intensidade é pelo scroll nos três. O vento fica só no painel completo.
  - Armadilha na página: o SVG do relógio é refeito a cada mudança, então o arraste tem que ficar preso no contêiner (`dialPop`), não no mostrador.
  - 2026-12-14: o dono escolheu o **relógio (a)** e pediu polimento (visual, tamanho, lugar). Na página, *Visual: Novo* (o de antes fica em *Antes*): astrolábio na paleta do guia visual, com aro de bronze, céu da hora, estrelas na metade da noite, morros no horizonte, marcas gravadas, ponteiro com losango, sol com raios e lua crescente desenhados (sem lua = contorno tracejado), anel de climas com folga entre os grupos e o fio da cor do grupo por fora, placa do centro com a hora, o clima sob o mouse e a intensidade em 5 contas. *Tamanho*: 280/320/360 px. *Lugar*: **medalhão no canto** (56 px no canto superior direito do mapa, mostra o céu e a hora, com o selo do clima; scroll muda a hora sem abrir; um clique abre o relógio ali, clicar no mapa ou Esc fecha; em mapa estreito abre abaixo da barra) ou **na barra do mapa** (botão na barra, abre embaixo dela, centralizado). Escolha do dono: **medalhão no canto**; tamanho Médio (320 px), o recomendado (o dono não pediu outro). Fase 1 encerrada.
  - Decisão do dono (2026-12-14): com *a luz acompanha a hora* ligada, girar o relógio da cena **move a hora do jogo** (mesmo dia; voltar de 1h para 23h volta a hora no mesmo dia, não troca o dia).
  - **Fase 2 feita (contrato e servidor):** `WeatherState` ganhou `minutes` (0–1439) e `moon`; `light` agora é derivado por `lightBand(minutes, moon)` em `shared/src/daylight.ts` (dia 7–18h, entardecer 5–7h e 18–20h, resto luar/noite). `weather:set` aceita `minutes` e `moon`; `light` virou atalho para `LIGHT_PRESETS` (dia 15h30, entardecer 18h30, noite/luar 22h, que são as horas em que a luz contínua da fase 3 tem que bater com as luzes de hoje). `server/src/actions/weather.ts`: hora do jogo com `lightFollows` acompanha a cena; `clock.ts`: `syncLight` põe a hora exata na cena (o `lightFor` saiu). Arquivo de sessão antigo (sem `minutes`) ganha a hora da luz. `defaultWeather` = 15h30 sem lua. Testes: `weather.test.ts` (5 novos), `clock.test.ts` (faixas novas), `save-guard`, `relief`, `wind`. Mensagem nova "Lua desconhecida." traduzida. A dica do painel da hora do jogo mudou para as faixas novas (o dia começava às 6h).
  - **Fase 3 feita (client):** `sceneLight.ts` ganhou os pontos DAWN, MORNING e NOON e `sceneLightAt(minutes, moon)` (mistura suave entre pontos; os presets 15h30/18h30/22h dão exatamente `SCENE_LIGHT`, teste em `server/test/scene-light.test.ts`). `lightPass.ts` recebe `minutes`/`moon` e faz o fade de 0,5 s até a luz nova a cada mudança. `GroundLayer.tsx`: o sol do relevo só é refeito a cada 30 min de jogo (`RELIEF_SUN_STEP`), porque refazer custa caro. `client/src/map/SkyClock.tsx` (novo): medalhão de 52 px no canto superior direito do mapa (`.sky-clock` em `styles.css`) e o relógio de 320 px da página; arrastar no mostrador manda `weather:set` a cada 120 ms (primeiro e último sempre) com a hora local na tela; rolar o mouse: hora (±15 min, Shift ±1 h) no mostrador, intensidade (±0,05) no anel; Esc/clique fora fecha; sem lugar no canto de cima (a barra do mapa ou a trilha de iniciativa no caminho, conferido a cada desenho e quando o mapa muda de tamanho), o medalhão desce para o canto de baixo e o relógio abre para cima; botão da lua só de noite. Jogador: `div` só para olhar. `WeatherPanel`: a escolha de luz saiu (fica um texto com a hora e a luz, `weather.lightHint`). Textos `sky.*` em pt/en/es.
  - **Medição (fase 4, notebook, `docs/desempenho/2026-12-14-b31.json`):** cenário novo `dayCycle` no `?bench` (o dia inteiro em passos de 15 min, um envio a cada 120 ms). No dev dá p95 167 ms, mas é o custo de qualquer envio do estado na cena pesada no React de desenvolvimento (~150 ms; um `chat:send` custa o mesmo; sem o medalhão e sem o sol do relevo, A/B, igual). No build de produção, a mesma cena: ~30–50 ms por envio e o dia inteiro deu p95 33,5 ms (a cada 240 ms, 33,1: aumentar o intervalo não ajuda). Pendência do custo por envio atualizada em `docs/pendencias.md` (a de "cada rolagem trava").
  - **Armadilhas:** o SVG do relógio é refeito a cada mudança, então a captura do ponteiro e os ouvintes do arraste ficam no contêiner (`dialRef`), não no elemento clicado. A hora local (`draft`) só sai quando o arraste acabou e não há envio pendente (`settle`), senão a resposta atrasada do servidor faz o ponteiro voltar. Medir o `?bench` com o servidor de outro dev: o React de desenvolvimento domina o número; para decidir, medir no build (arquivo de sessão da cena pesada importado em `node dist/server.cjs --port …`).
  - Conferido na tela (dev, notebook): arraste, rolar, clima no anel, lua, Esc; mapa na largura mínima (480 px) com e sem combate (medalhão embaixo) e mapa largo com 10 combatentes na trilha (medalhão em cima). Falta só o roteiro do dono (`docs/testes/2.18.md`, B-31 fases 2 e 3). O medalhão não aparece na tela de celular do jogador (`MobileShell`, `compact`): ficou assim de propósito, não conferido em aparelho.

### B-32 — Menos botões, menos carga: redesenho dos fluxos (G) · feito, na branch feat/ajustes-2.18
- **Por quê:** "temos muitos botões, nosso design é muito quadrado, só botões que executam algo"; "o app como um todo já está bem saturado". Exemplo do que deu certo: clicar no token abre o atalho das ações dele (`map/TokenMenu.tsx`). Quer modernizar os fluxos e diminuir a carga cognitiva; aceita muitas sugestões.
- **Fases:** (1) levantamento tela a tela (mestre e jogador, computador e celular): cada botão, quantas vezes se usa numa sessão real, o que é preparação (antes do jogo) e o que é jogo (durante); (2) comparação com outras mesas virtuais e jogos (menus de contexto, menu radial, paleta de comandos com busca, ferramentas por modo "Preparar" e "Jogar"); (3) protótipos clicáveis em página de teste (ADR-22) para o dono escolher; (4) passar por partes, um painel por vez. Ideias de partida: separar modo *Preparar* (construir o mapa) de modo *Jogar*; menu de contexto também no chão e nos objetos (clicar no mapa vazio = pôr tocha, efeito, ping…); busca de comandos (Ctrl+K) para achar "moldura", "clima" etc.; esconder o raro atrás de "mais".
- **Pronto quando:** fase a fase; o critério da fase 1 é o levantamento aprovado pelo dono.
- **Testes:** fotos de antes/depois por painel; nenhum fluxo perde função (roteiro da versão).
- **Onde mexer:** `client/src/components/` (Shell, GmTabs, painéis), `map/BattleMap.tsx` (barra do mapa); skill `interface`; [design/guia-visual.md](design/guia-visual.md).
- **Notas:**
  - **Fase 4, parte 2 (2026-12-14): E (linhas limpas) feita.**
    - CSS em `styles.css`:
      - `.hover-row` marca a linha e `.row-actions` envolve os ícones.
      - Os ícones têm opacidade 0. Aparecem com o mouse em cima (`:hover`), com o foco do teclado dentro da linha (`:focus-within`) ou com a linha `.selected`.
      - Em aparelho sem mouse (`@media (hover: none)`), ficam sempre à vista.
      - O espaço dos ícones fica reservado, então a linha não pula.
    - Onde foi aplicado:
      - `InitRow` (`InitiativePanel.tsx`): rolar de novo e subir/descer;
      - `CombatantRow`: o `trailing` (ocultar e remover dos mobs e NPCs);
      - `EffectsPanel`: transformar, prender, dano e remover. O interruptor fica fora;
      - `SceneRow`: renomear e apagar. O *Abrir* fica fora;
      - `TableItem`: rolar com a outra visibilidade e editar. O dado fica fora.
    - typecheck e os 825 testes passaram. Fotos em `.dev/fotos/b32/40-*` a `43-*`.
    - **Próximo:** parte 3, D (registro único de comandos, Ctrl+K e teste de cobertura).
  - **Fase 4, parte 3a (2026-12-14): registro de comandos, busca Ctrl+K e atalhos lendo o registro.**
    - **Registro** em `client/src/palette/`, separado em dois arquivos:
      - `commandList.ts`: as fichas (id, nome, grupo, teclas, só mestre, só na ajuda, ferramenta, painel). É só dado e o teste do servidor importa.
      - `runCommand.ts`: o que cada um faz. O tipo `Record<CommandId, Runner | null>` exige uma execução para cada ficha.
    - **Mapa** (`mapBridge.ts`): a busca pede ao mapa enquadrar, zoom, deslizar até um token e abrir o menu do token. O `BattleMap` registra essas funções ao montar.
    - **Busca** (`CommandPalette.tsx`): janela Mantine própria, sem pacote. Abre com Ctrl+K e com a lupa do topo, no computador e no celular.
      - A nota do texto fica em `search.ts`: sem acento e começo do nome primeiro.
      - Preferências mostram ligado/desligado.
    - **Teclas lidas do registro:**
      - a ajuda (`Shortcuts.tsx`) e os atalhos N/Shift+N/?;
      - as teclas das ferramentas e do token no `BattleMap`;
      - o `TOOL_KEYS`, que hoje vem do registro.
    - **Para a busca abrir coisas por fora**, o que era estado local virou store:
      - Configurações: `useSettingsOpen`;
      - a Moldura do Construir: `useFrameOpen`;
      - painel recolhido: `revealPanel`/`flashPanel` em `Panel.tsx`, e todos os painéis ganharam `anchor`.
    - Encerrar e Iniciativa de novo foram para `commands.ts`, junto com a confirmação.
    - O tipo `MapTool` foi para `map/mapTool.ts`. Armadilha: importar `store.ts` no registro puxa `.tsx` e quebra o typecheck do servidor.
    - Teste: `server/test/command-palette.test.ts`.
      - Nome nos 3 idiomas.
      - Teclas repetidas só nos dois casos combinados (K = Condições/Piso, N = Próximo turno/Relevo).
      - Teclas como o navegador manda.
      - A nota da busca.
    - typecheck e os 831 testes passaram. Fotos em `.dev/fotos/b32/50-*` a `53-*`.
  - **Fase 4, parte 3b (2026-12-14): coisas do jogo na busca e teste de cobertura.**
    - `gameItems` em `runCommand.ts` acha pelo nome, e só com algo digitado:
      - combatentes: escolhe e desliza a câmera pela ponte do mapa;
      - só para o mestre: cenas (fora de combate), tabelas, efeitos sonoros, ambientes e climas.
    - As linhas viraram `PaletteItem` (nome já traduzido e grupo).
    - O que foi para `commands.ts`: o abrir cena (`switchScene`, com a confirmação de antes). O `fireSfx` do `SoundPanel` passou a ser exportado.
    - **Cobertura:**
      - cada ficha tem `covers`, com as ações do servidor que ela alcança, direto ou levando ao painel ou à ferramenta;
      - o tipo `keyof ActionPayloads` confere os nomes;
      - `GAME_ITEM_COVERS` cobre as coisas do jogo;
      - `NOT_IN_PALETTE` lista as exceções com o motivo: arrastar token, chat, Acertou/Errou do log, janela do baú, Desfazer dos avisos.
    - O teste (`command-palette.test.ts`) varre `act("…")` em `client/src`, fora de `bench/`, `dev/` e `palette/`. Ele confere:
      - que toda ação tem comando ou exceção;
      - que não sobra exceção;
      - que todo painel com `anchor` tem comando;
      - que toda ferramenta de `mapTool.ts` tem comando, menos `calibrate`.
    - Conferido que o teste falha tirando uma exceção: ele aponta a ação e o arquivo.
    - typecheck e os 836 testes passaram. Conferido na tela como mestre: "og" → Ogro escolhido e câmera nele, "chuva" → clima, "encontros" → tabela rolada. Fotos em `.dev/fotos/b32/54-*` a `56-*`.
    - **Não conferido na tela:** a busca como jogador e no celular.
  - **Fase 4, parte 4 (2026-12-14): menus do botão direito no chão e nos objetos.**
    - Duas mudanças no que foi aprovado, com o dono de acordo:
      - "Efeito aqui" saiu: um efeito pede forma e tamanho;
      - o jogador ganhou *Ping aqui* no chão.
    - **Como acha o que está embaixo:**
      - `map/mapPick.ts` (`pickMapThing`) faz a conta pura, em casas;
      - ordem: porta ou janela (pela linha, com folga), baú, tocha, objeto (o pé, mínimo 0,4 casa) e chão;
      - os objetos não passam a escutar o mouse, então o desenho não pesa mais;
      - o jogador só acha porta e baú visível;
      - `liveMapThing` relê a peça no estado novo (e fecha o menu se ela sumir);
      - teste em `server/test/map-pick.test.ts`.
    - **O menu:**
      - `map/MapMenu.tsx`, com a cara do menu do token: o `MenuItem` e o novo `useMenuFrame` (encaixe na tela e fechamento) saem de `TokenMenu.tsx`;
      - o `BattleMap` abre pelo `onContextMenu` do palco;
      - o token corta a propagação (`cancelBubble`) para o menu dele valer;
      - no celular, toque longo no palco (500 ms, cancela se mexer 8 px ou pinçar), fora de tokens (o grupo do token ganhou `name="token"`).
    - **Pôr mob aqui:**
      - o `BestiaryModal` ganhou `dropAt`;
      - o `onAdded` do Bestiário e do Catálogo passou a receber os ids (no catálogo, sem o do modelo);
      - `placeNewAt` (`commands.ts`) espera os ids chegarem no estado, porque a resposta vem antes dele, e põe cada um com `placeFor`.
    - **Dois defeitos achados e corrigidos:**
      - o Konva manda `click` para qualquer botão, e o botão direito abria a porta, abria o baú para todos e tirava a seleção; porta, baú e palco agora só aceitam o botão esquerdo;
      - o menu do token perto da borda de baixo saía da tela, porque o Portal do Mantine monta depois da medida; agora mede pelo callback ref (`attach`).
    - typecheck e os 840 testes passaram.
    - Conferido na tela como mestre:
      - os menus de chão, porta, baú, tocha e árvore;
      - Fechar porta e Apagar tocha;
      - *Pôr mob aqui* pelo catálogo: o Abutre entrou na casa clicada;
      - o encaixe na borda.
    - Fotos em `.dev/fotos/b32/60-*` a `64-*`.
    - **Não conferido na tela:**
      - a visão do jogador;
      - o toque longo no celular;
      - pôr vários mobs de uma vez.
    - **Ponto conhecido:** no celular, segurar num baú abre o menu, e soltar pode também mandar o toque do Konva, que abre o baú. Não testado.
  - **Fase 4, parte 5a (2026-12-14): modos Preparar e Jogar na coluna do mestre.**
    - A parte 5 foi dividida: 5a (seletor e coluna de cada modo) e 5b (Construir vira barra vertical colada no mapa, com o martelo no *Jogar*).
    - O dono aprovou *Na sessão* no *Jogar* (aba *Cena*). Cenas ficam só no *Preparar*; no jogo, troca-se de cena pelo Ctrl+K.
    - **Onde mora cada painel:** `components/gmLayout.ts`, dado puro:
      - `GM_MODES`, `GM_TABS`, `MODE_TABS`;
      - `PANEL_HOMES` (âncora → modo e aba; *Tabelas* mora nos dois);
      - `panelHome`, que prefere o modo aberto.
    - **`GmTabs.tsx`:**
      - store `useGmView` com o modo, a aba de cada modo e o ponto de vez nova, guardado em `rpg.gmMode` e `rpg.gmTabs` (a chave antiga `rpg.gmTab` é ignorada);
      - `openGmPanel(anchor)` substituiu `openGmTab(tab, anchor)`;
      - `setGmMode`, `currentGmMode` e `GmModeSwitch` (o seletor, na barra do topo do `Shell`, ao lado do nome do app);
      - só as abas do modo aberto ficam montadas, então trocar de modo remonta os painéis do outro.
    - **Ferramenta de construir:** fora de *Preparar › Cenas e mapa*, ela leva até lá. Saindo dessa aba, a ferramenta volta a Mover; na 5b isso muda com o martelo.
    - **Busca:**
      - os comandos de painel perderam o `tab` (o `PanelTab` saiu de `commandList.ts`); `goToPanel` usa `openGmPanel`;
      - entraram `general.modePrepare` e `general.modePlay`, que só aparecem para o modo que não está aberto.
    - **Cartão Preparar a mesa:** os passos levam pela âncora.
    - **Teste:** em `command-palette.test.ts`, todo painel do mestre tem casa, toda casa é aba do modo dela, não sobra casa sem comando, e *Tabelas* fica no modo aberto.
    - typecheck e os 843 testes passaram.
    - **Conferido na tela como mestre:**
      - as abas e os painéis dos dois modos;
      - o cartão levando ao Bestiário;
      - a tecla G no *Jogar*;
      - Ctrl+K com "bestiário" e "modo";
      - o ponto de vez nova no *Jogar*.
    - Fotos em `.dev/fotos/b32/70-*` e `71-*`; o "antes" são as fotos 01 a 04 da fase 1.
    - **Não conferido:** a coluna na largura mínima (260 px) com "Cenas e mapa".
  - **Fase 4, parte 5b (2026-12-14): Construir virou barra no mapa.**
    - **`components/BuildPanel.tsx`** (mesmo nome, outro papel):
      - `BuildDock` é a barra vertical de ícones (10 ferramentas + Moldura) em `.build-dock`, colada na borda esquerda do mapa, abaixo da barra de ferramentas e da faixa de iniciativa (`--track-h`);
      - as opções da ferramenta ficam numa placa (`.build-options`, 320 px) ao lado, com título e X; quem rola é `.build-options-body`, porque a placa tem enfeites que passam da borda e geravam barras de rolagem à toa;
      - `useBuildDockShown()`: à vista no *Preparar*, com o martelo aberto, com ferramenta de construir escolhida ou com a moldura aberta;
      - `openBuildDock`/`closeBuildDock` (recolher volta a Mover e fecha a moldura); escolher ferramenta marca a barra como aberta, para ela não sumir ao voltar a Mover.
    - **`BattleMap.tsx`:** monta o `BuildDock` (mestre, não celular, não "ver como jogador") e o `BuildHammer` na barra do mapa, só no *Jogar* (só ícone com o mapa estreito). Voltar ao *Jogar* recolhe a barra.
    - **`gmMode.ts`** (novo): o estado do modo saiu de `GmTabs.tsx` para o mapa ler sem puxar a coluna. `GmTabs` não tem mais Construir nem mexe na ferramenta ao trocar de aba.
    - **Busca:** `panel.build` virou `tool.buildBar` (grupo ferramentas, abre a barra); `tool.frame` abre a barra com a moldura. `build` saiu de `PANEL_HOMES`. O texto `build.hint` saiu; entrou `build.hammerTip`.
    - typecheck e 843 testes passaram.
    - **Conferido na tela como mestre:**
      - *Preparar* com Paredes;
      - *Jogar* recolhido, martelo abrindo e recolhendo;
      - tecla de ferramenta e Ctrl+K "construir" no *Jogar*;
      - Moldura e o X da placa;
      - trocar de modo com ferramenta escolhida;
      - 1024 × 640 com a placa de Objetos.
    - Fotos `.dev/fotos/b32/72-*` a `74-*`.
    - **Desempenho:** não medido. A barra é HTML por cima do mapa, sem mudar o desenho; as amostras de Objetos já vinham do cache.
    - **Não conferido:** jogador (não deve ver nada: o `BuildDock` só monta para o mestre).
  - **Fase 4, parte 6a (2026-12-14): um relógio só, contrato e servidor.**
    - **Decisões do dono:**
      - a hora sempre existe; *Ligar/Desligar* virou *Mostrar dia e hora para a mesa* (`GameClock.shown`);
      - cada cena pode ser **fechada** (`WeatherState.indoor`): a hora anda, mas a luz é a da noite sem lua.
    - **Contrato:**
      - `GameState.clock` e `ClientState.clock` não são mais `null`; `GameClock` = `{ day, minutes, shown }` (saiu `lightFollows`);
      - `clock:set` recebe um `GameClock`; `weather:set` ganhou `indoor`;
      - `lightBand(minutes, moon, indoor)` devolve `night` com a cena fechada.
    - **Servidor:**
      - `defaultClock()` em `actions/clock.ts`;
      - `syncLight` sempre copia a hora do jogo para `battle.weather.minutes` e recalcula `light`. Roda em `clock:set`, `clock:advance`, troca de cena, `importSession` e *Limpar campo* (`map.ts`; antes voltava a 15h30);
      - `weather:set` sempre move `clock.minutes` (mesmo dia), inclusive pelo atalho `light`;
      - `weatherFromFile` lê `indoor`.
    - **Arquivo antigo:**
      - `clock: null` → dia 1, na hora da cena ativa, `shown: false`;
      - hora ligada sem `shown` → `shown: true`, e a hora do jogo vence a da cena.
      - As cenas guardadas continuam gravando `weather.minutes`, que é sobrescrito ao abrir.
    - **Client (o mínimo para compilar):**
      - `ClockPanel` sem *Ligar/Desligar* e sem a caixa, com o interruptor *Mostrar*; ao abrir *Acertar*, os campos partem da hora atual;
      - topo (`Shell`, `MobileShell`) só com `clock.shown`;
      - comandos *Passar 1 h/8 h* da busca sempre disponíveis.
      - Textos `clock.shown`/`clock.shownHint` entraram; saíram `clock.off`, `turnOn`, `turnOff`, `lightFollows*`. `serverText`: entram "Hora do jogo inválida." e "Cena fechada inválida.", sai "Ligue a hora…".
    - **Testes:** `clock.test.ts` reescrito (hora padrão, recusas, sem desligar, cena que abre fica na hora, cena fechada, *Limpar campo*, arquivo antigo dos dois jeitos); `weather.test.ts` com relógio único, cena fechada e o arquivo. 848 passaram.
    - **Não feito (6b):**
      - o mapa ainda desenha a cena fechada pela hora; só a faixa de luz do servidor, que dá o alcance da visão na névoa, já fica escura;
      - falta o interruptor *Cena fechada* no painel *Clima* e o sinal no relógio do céu;
      - nada conferido na tela.
  - **Fase 4, parte 6b (2026-12-14): cena fechada na tela.**
    - **Luz:** `litClock(weather)` em `map/ground/sceneLight.ts` devolve a hora e a lua que acendem o mapa; cena fechada = `LIGHT_PRESETS.night` (22h, sem lua). `BattleMap` passa isso ao `LightingInput` (luz, sombras, sol do relevo) e ao `sceneLight` do clima. A hora do jogo não muda. Teste em `scene-light.test.ts`.
    - **Painel e relógio:**
      - `WeatherPanel` ganhou o `Switch` *Cena fechada (sempre escura)*;
      - no `SkyClock`, o medalhão mostra uma porta (`IconDoor`) e o relógio aberto troca o botão da lua por *Cena fechada*, que reabre a cena;
      - o resumo do medalhão ganha "· Cena fechada".
    - **Busca:** o item *Cena fechada* / *Abrir a cena* fica no grupo Clima (`runCommand.ts`, coisas do jogo).
    - Textos `weather.indoor*` e `sky.indoor*` nos 3 idiomas.
    - typecheck e 849 testes passaram.
    - **Conferido na tela como mestre:**
      - interruptor ao meio-dia (mapa escuro);
      - porta no medalhão e botão no relógio, que reabre a cena;
      - Ctrl+K "fechada".
    - Fotos `.dev/fotos/b32/80-*` a `83-*`.
    - **Desempenho:** não medido; só muda a entrada da luz (a mesma das 22h), sem passe novo.
    - **Não conferido:** a visão do jogador numa cena fechada. Ele recebe o mesmo `weather.indoor`, e a luz sai da mesma função.
    - **Fase 4 do B-32 concluída** (partes 1 a 6). **Próximo:** o dono testa a 2.18 inteira pelo roteiro `docs/testes/2.18.md` (B e C saíram por decisão do dono).
  - **Fase 4, parte 1 (2026-12-14): ajustes simples feitos.**
    - **Barra do mapa** (`map/BattleMap.tsx`, `MapToolbar`): saíram *Câmera segue a vez* e *Reduzir efeitos*. Os dois continuam em Configurações → *Este dispositivo*.
    - **Painel Dados** (`components/DicePanel.tsx`):
      - *Animar rolagens* saiu do `LogHeader`. Sem o ícone de destacar o log, a linha some.
      - A regra fora de combate virou uma linha de estado (`OutsideControl`). Só aparece quando a regra não é *Livres*, e a dica aponta Configurações → *Mesa*.
    - **Relógio** (`components/ClockPanel.tsx`): ficou com *Passar 1 h* e *Passar 8 h*. O *Descanso curto (1 h)* repetia o *1 h* e saiu.
    - **Topo** (`components/Shell.tsx`): o *Sair* foi para o menu que abre ao clicar no nome, junto com *Sobre*.
    - Textos nos 3 idiomas:
      - entraram `dice.outsideNow`, `dice.outsideWhere` e `clock.plus8Hours`;
      - saíram as dicas sem uso.
    - Feitos também: CHANGELOG, README e roteiro 2.18.
    - typecheck e os 825 testes passaram. Conferido na tela; fotos em `.dev/fotos/b32/30-*` e `31-*`.
    - **Ajuste 3 não feito, de propósito.** Era o "+ do painel Mobs abre o Bestiário da aba Mesa em vez da janela". Com os modos (A), o Bestiário vai para o *Preparar*. Durante o combate, a janela evita trocar de modo para pôr um mob, e o painel e a janela usam o mesmo componente. Ficam os dois, e o dono concordou em 2026-12-14.
    - **Próximo:** parte 2, E (linhas limpas).
  - **Fase 3 (2026-12-14): o dono viu o protótipo.**
    - Entram A (modos Preparar e Jogar), D (Ctrl+K cobrindo o sistema todo), E (linhas limpas) e o relógio único.
    - Saem B (barra flutuante no clique do token: polui ao clicar ou arrastar) e C (barra de ação).
    - Detalhes em *Depois de ver o protótipo*, em fluxos.md.
    - Menus do botão direito no chão e nos objetos: aprovados.
    - Construir fica no modo Preparar e, no modo Jogar, atrás do martelo.
    - Fase 3 encerrada; a próxima sessão começa a fase 4 pelo item 1.
    - **Fase 4, ordem atualizada (substitui a de baixo), uma parte por sessão:**
      1. Os 4 ajustes sem protótipo.
      2. E (linhas limpas).
      3. D (registro único de comandos e paleta Ctrl+K, com um teste de cobertura).
      4. Menus do chão e dos objetos, se o dono confirmar.
      5. A (modos).
      6. Um relógio só (contrato e servidor, com teste; skill `acao-nova`).
  - **Primeira versão do protótipo e da ordem (antes da avaliação acima):**
    - Página [design/fluxos-teste.html](design/fluxos-teste.html), aberta com `npm run paginas`. Tem as direções A a E clicáveis e a troca entre a tela do mestre e a da jogadora.
    - O dono já decidiu (ver *Decisões do dono* em fluxos.md):
      - A a E entram todas;
      - no modo Jogar, construir fica atrás de um botão (martelo);
      - os dois relógios viram um;
      - ataques, magias e recursos saem do painel Selecionado e ficam na barra de ação.
    - Fotos do protótipo em `.dev/fotos/b32/20-*` e `21-*`.
    - **Fase 4, ordem sugerida, uma parte por sessão:**
      1. Os 4 ajustes sem protótipo.
      2. E (linhas limpas).
      3. D (Ctrl+K).
      4. B (barra do token e menus no chão e nos objetos).
      5. C (barra de ação e Dados enxuto).
      6. A (modos).
      7. Um relógio só. Mexe em `clock`, `weather.minutes`, contrato e servidor, com teste. Carregar a skill `acao-nova`.
    - Em todas as partes, carregar a skill `interface` e fotografar antes e depois.
  - **Fase 2 (2026-12-14), aprovada.** As 4 perguntas foram respondidas.
    - Em [design/fluxos.md](design/fluxos.md), seções *Fase 2* e *Direções para os protótipos*.
    - A comparação cobre Foundry, Roll20, Owlbear Rodeo, Fantasy Grounds, TaleSpire e padrões de jogos e programas. Foi escrita de memória, sem conferir versão a versão.
    - Seis direções:
      - A: modos Preparar e Jogar;
      - B: barra flutuante no clique do token e menu no chão;
      - C: barra de ação do personagem no lugar de metade do painel Dados;
      - D: paleta Ctrl+K;
      - E: ícones das linhas só ao passar o mouse;
      - F: radial no celular, como alternativa.
    - Quatro ajustes que não precisam de protótipo, também listados lá.
    - Quatro perguntas abertas ao dono: quais direções prototipar, construir no modo Jogar, juntar os dois relógios, e a barra de ação versus os ataques da ficha.
    - Sugestão para a fase 3: uma página de teste (ADR-22) com a tela do mestre clicável juntando A, B e C, mais D e E como detalhes.
  - **Fase 1 (2026-12-14), aprovada pelo dono sem correções.**
  - O levantamento está em [design/fluxos.md](design/fluxos.md). Para cada tela e painel, ele traz:
    - o que tem;
    - se é *Preparar* ou *Jogar*;
    - o uso numa sessão (palpite: muito, às vezes, raro);
    - quantos cliques leva até a ação.
  - O documento também lista as ações repetidas em vários lugares e nove pontos de carga.
  - Nenhum código mudou.
  - Fotos de antes (10 telas) em `.dev/fotos/b32/`, fora do git. São capturas do navegador interno (~800 px), só para referência. Para comparar antes e depois de verdade na fase 4, tirar fotos em tamanho real.
  - O inventário completo de controles, arquivo a arquivo, saiu de uma varredura e não foi guardado. Refazer é ler `client/src/components/*` e `map/TokenMenu.tsx`.
  - **Falta:**
    - o dono corrigir as colunas *Uso* e *Momento* e aprovar;
    - depois, a fase 2 (comparação com outras mesas).
  - A conferir: na foto do jogador no celular, o mapa abriu sem enquadrar (ver o fim da seção *Jogador* em fluxos.md).

**Ajustes do teste do dono (2026-12-14), B-38 a B-44.** Achados do dono testando o que saiu do B-23 ao B-32. Entram na mesma branch e vêm antes do B-33. Quando o dono fala em **queda de fps**, é sair de 60 para menos de 30 fps. Os números B-38 a B-44 vêm depois do B-37 porque os números antigos não mudam (outros documentos citam B-37).

### B-38 — Cada mudança no jogo derruba o fps (M) · feito, na branch feat/ajustes-2.18
- **Por quê:** o dono viu queda de fps em ações que nada têm a ver com o desenho do mapa: rolar dados, marcar ou desmarcar um slot de magia, mudar a direção da chuva (vento) e girar a hora no relógio do céu. No relógio, "diminui todo o gráfico e dá umas leves engasgadinhas". O gráfico que diminui é o `ResolutionGovernor` (`GroundLayer.tsx`): ele baixa a resolução quando os quadros ficam lentos, então é sintoma, não escolha de desempenho. A causa comum já está em `docs/pendencias.md` ("Cada rolagem trava ~250 ms"): **cada envio do estado** custa 30–50 ms no build (~150 ms no dev) na cena pesada, qualquer que seja a ação. Girar a hora manda um `weather:set` a cada 120 ms, então engasga o tempo todo.
- **Pronto quando:** rolar dado, gastar slot, mexer no vento e girar a hora não tiram o mapa de 60 fps na placa alvo (régua: ≥ 58 fps, p95 ≤ 17 ms); a resolução não cai durante o giro da hora; a transição da luz ao girar fica suave.
- **Testes:** desempenho, medido **no build** (o dev exagera), cenários `attacks` e `dayCycle` e um novo para slot/vento (vários envios seguidos); unitário se o formato do envio mudar (servidor manda só o que mudou, por exemplo).
- **Onde mexer:** primeiro descobrir o que cada envio redesenha (profiler do React: log inteiro? painéis? o `GroundLayer`?). Caminhos prováveis: seletores mais finos no Zustand, `memo` nos painéis, separar a parte do estado que o mapa lê; se não bastar, envio por diferença (`server/src/view.ts`, `client/src/store.ts`). No relógio, a hora local já gira a luz na tela; dá para mandar ao servidor só no soltar e a cada ~500 ms. Skill `desempenho`.
- **Notas:**
  - **Plano (aprovado 2026-12-14):** (1) medir no build; (2) o mapa para de redesenhar em envio que não o toca; (3) relógio manda a hora ao servidor a cada ~500 ms e ao soltar, sem a resolução cair; (4) envio por diferença só se 2 e 3 não bastarem.
  - **Fase 1 (2026-12-14), medição.** Feito:
    - O `?bench` agora entra no build com `VITE_BENCH=1` (`client/src/main.tsx`, tipo em `client/src/env.d.ts`); como medir no build está em `docs/desempenho/README.md` e na skill `desempenho`.
    - Cenários novos `wind` (vento girando, um envio a cada 120 ms) e `chat` (12 mensagens, envio que não mexe no mapa) em `client/src/bench/bench.ts`.
    - Resultado em `docs/desempenho/2026-12-14-b38-fase1.json` (notebook, build): p95 `chat` 17,3, `wind` 17,0, `attacks` 17,3 (pior 167), `dayCycle` **66,7** (pior 300).
  - **O que custa cada envio (build, cena pesada, mediana):** 27–40 ms de script. `shareEqual` ~1 ms; o estado tem 54–64 KB. **O `BattleMap` redesenha inteiro a cada envio, até no chat: 17–25 ms**, uns dois terços do custo. O resto é a casca (`DesktopShell` também redesenha a cada envio). Motivo: `App.tsx` assina `s.state` inteiro e passa `state` por prop ao `Shell` e ao `BattleMap`, sem `memo` no mapa; o `shareEqual` só ajuda quem compara pedaços.
  - **No giro da hora** pesa mais: cada passo dá quadros de 53–67 ms (~30 ms de script e o resto desenho do chão inteiro, porque a luz muda tudo). O `setLighting` em si custa 0,1 ms.
  - **Armadilha:** no notebook, chat e vento quase não aparecem no p95 (o envio de ~27 ms cai entre quadros), mas aparecem nos quadros longos. A cena do dono e a placa do dono podem pesar mais; medir sempre o custo por envio, não só o p95.
  - Os cronômetros usados (contadores de render por componente e tempo por envio, marcados `// TEMP B-38`) foram tirados do código; o patch ficou fora do git, no scratchpad da sessão (refazer é rápido: contar renders em `BattleMap`, `DesktopShell`, `GroundLayer` e cronometrar o `state:full` em `client/src/session.ts`).
  - **Fase 2 (2026-12-14), o mapa e os painéis só redesenham o que muda.** Feito:
    - `BattleMap` em `memo` com `sameMapProps` (`client/src/map/BattleMap.tsx`): redesenha só quando muda um campo que ele ou os filhos que recebem `state` leem. Duas listas (lidos e ignorados), conferidas pelo TypeScript contra o `ClientState` inteiro: campo novo no estado não compila até ser posto numa das listas. Ignorados: `log`, `scenes`, `tables`, `clock`, `sound`, `unsaved`, `soundLibrary` e `battle.rolls`.
    - Painéis: `samePanelProps` ganhou a fábrica `panelPropsIgnoring` (`shared/src/shareState.ts`). Coluna esquerda e topo ignoram o `log`; painéis da direita e a ficha ignoram `log`, `clock` e `battle.weather` (`client/src/components/Shell.tsx`).
    - O log do painel Dados assina o próprio pedaço (`LiveRollLog` em `RollLog.tsx`), e o antispam (`rollWaiting`, `client/src/rollLock.ts`) vira um seletor no `DicePanel`: o painel não depende mais do log.
    - Teste: `server/test/share-state.test.ts` (painel que ignora log e clima).
    - Conferido no dev: chat e rolagem aparecem no log (a rolagem sai de "rolando…" para o resultado), a vida do mob escolhido atualiza no painel, hora e chuva com vento atualizam o painel *Clima* e o mapa.
  - **Medição (build, notebook; `docs/desempenho/2026-12-14-b38-fase2.json`), custo por envio (mediana):** chat 28,8 → 4,7 ms; rolagem 40,2 → 7,6 ms; vento 26,6 → 14,2 ms; passo da hora 32,6 → 19,8 ms. Pior quadro do `attacks`: 167 → 67 ms. O p95 do `dayCycle` continua 66,7: é o desenho do chão inteiro a cada passo da hora (fase 3).
  - **Achado no caminho:** o cronômetro `battleMapRender` (B-10) mede do começo do render do mapa até o efeito de layout, ou seja, o commit da árvore inteira, não só o mapa. Para separar regiões, o certo foi `<Profiler>` do React num build de profiling (alias `react-dom/client` → `react-dom/profiling` no `vite.config.ts`, temporário). O profiler de amostragem do navegador (`new Profiler`, com o cabeçalho `Document-Policy: js-profiling`) pega poucas amostras no Windows (~1 a cada 10–16 ms) e não serve para isso.
  - **O que sobra por envio:** no vento, a coluna esquerda (~6 ms; o painel *Clima* mostra o vento, então é legítimo) e o efeito do chão. No chat, o próprio `DesktopShell` (~1–2 ms de topo e divisórias).
  - **Fase 3 (2026-12-15), relógio do céu.** O que pesava no giro, achado por A/B no build (chaves temporárias, já tiradas): a **troca suave da luz** (meio segundo redesenhando o chão inteiro, religada a cada passo: ficava ligada o giro todo) e a **sombra do relevo** refeita a cada meia hora do jogo. Sem as duas, o giro antigo já dava p95 17. Feito:
    - Hora local do giro numa loja própria (`client/src/map/skyDraft.ts`, `setSkyDraft`): só o `GroundLayer` assina, e no máximo a cada 120 ms (a cada quadro o chão caía para 30 fps). O `GroundLayer` troca os minutos da luz por ela (`litLighting`), menos em cena fechada.
    - `SkyClock.tsx`: envio ao servidor a cada 500 ms (era 120) e **na hora de soltar** (`release`); a hora local sai um intervalo depois, quando a resposta já chegou (senão a mão volta).
    - Passo pequeno do relógio (até 45 min, contando a volta da meia-noite) troca a luz sem a troca suave: `smallClockStep` em `shared/src/daylight.ts`, usado em `lightPass.ts`. Salto grande (*Passar 8 h*, outra cena) continua suave. Teste em `server/test/clock.test.ts`.
    - Sombra do relevo espera soltar o relógio (`spinning` no `GroundLayer`). Espera por tempo (400 ms) foi tentada e não serve: um quadro lento no meio do giro a deixava passar e virava cascata de quadros de 300–700 ms.
    - Teste de desempenho: `dayCycle` imita o relógio novo (parte da hora da cena; hora local + envio a cada 500 ms), cenário novo `dayCycleWatch` (o jogador: só envios, saltos de ~1 h) e campo `resolutionMin` em cada cenário.
  - **Medição (build, notebook; `docs/desempenho/2026-12-15-b38-fase3.json`):** `dayCycle` p95 66,7 → **17,1** (pior 50), resolução fica em 1; `dayCycleWatch` p95 34 (jogador: a troca suave a cada envio segura uns quadros de 33 ms; antes ficava em 67).
  - **Armadilha:** na página recém-aberta, o primeiro nascer do sol tem um quadro de 300–400 ms sem script (rodada fria: p95 ~50). Já existia antes (A/B com o comportamento antigo deu 416 ms); foi para `docs/pendencias.md`. Para medir o giro, compare a segunda rodada na mesma página.
  - **Não medido aqui:** fase 4 (envio por diferença) parece desnecessária: chat ~5 ms, rolagem ~8 ms, vento ~14 ms e giro a 60 fps. O dono confere na placa dele.
  - **Fase 4 descartada (dono, 2026-12-15):** com as fases 2 e 3 o custo por envio ficou baixo; o envio por diferença não entra. Falta só o teste do dono (roteiro em `docs/testes/2.18.md`).

### B-39 — Arrastar o mapa com chuva à noite derruba o fps (M) · feito, na branch feat/ajustes-2.18
- **Por quê:** cena simples do dono: mar, areia, 3 tokens, algumas palmeiras, um barquinho, destroços e 3 tochas, com chuva e de noite. Arrastar o mapa cai abaixo de 30 fps. Aqui é desenho na placa (não envio do estado): suspeitos são chuva + luz de tochas + água animada + sombras juntos no arraste.
- **Pronto quando:** essa cena arrastada fica na régua da placa alvo.
- **Testes:** desempenho: cena nova no `?bench` igual à do dono (arrasto com chuva à noite) e A/B ligando e desligando cada camada para achar quem pesa.
- **Onde mexer:** `client/src/map/ground/GroundRenderer.ts` (passes de clima, luz, água), `GroundLayer.tsx` (`panning`, `gestureResolution`); skill `desempenho`. Ver também o B-21 (camadas paradas em textura, medido e desfeito).
- **Notas:**
  - **Plano (aprovado 2026-12-15):** (1) cena da praia no `?bench` e medição; (2) A/B por camada (chuva, luz das tochas, água, sombras, objetos), parar para o dono escolher a correção; (3) correção com antes/depois; (4) CHANGELOG, roteiro e Notas.
  - **Fase 1 (2026-12-15), cena no teste.** `fillBeachScene` em `client/src/bench/benchScene.ts` (30 × 20 casas, areia e mar, 6 palmeiras, barquinho, 2 destroços, tábuas, 3 tochas, 3 tokens, chuva à noite; `buildBenchScene` agora recebe o conteúdo). `rpgBench.beach(qualidade = "auto")` em `client/src/bench/beach.ts`: parado e arraste vai-e-volta, enquadrado e de perto (6 passos de zoom em cima das tochas), mais o tempo de cada passo do chão; usa o `measureVariant` do diagnóstico (fps de verdade, resolução, desenhos do chão).
  - **Primeira rodada, não vale (4 conexões na mesa, qualidade *Leve*, notebook, dev):** parado 60 fps nos dois zooms; arraste enquadrado **41,6 fps, p95 50, pior 717 ms**; arraste de perto 49 fps, p95 33,5, pior 100. Ou seja, reproduz até no notebook. Nos passos do chão, os maiores: `copies` 14,9 e `lightTorchMap` 10,7 ms (esperando a placa: só comparam entre si).
  - **Vaivém rápido (dono, 2026-12-15):** arrastar devagar quase não derruba; o que derruba é segurar e balançar rápido de um lado para o outro no touchpad. Entrou o `shakeStage` (idas de 500 px em ~0,1 s, por 4 s, um movimento a cada 8 ms) como `shakeFit` e `shakeClose`.
  - **Medição da fase 1 (notebook, dev, *Automática*, 1 conexão; `docs/desempenho/2026-12-15-b39-praia.json`):**

    | Medida | fps | p95 | pior |
    |---|---|---|---|
    | parado, enquadrado / de perto | 58 / 60 | 17 / 17 | 33 / 17 |
    | arraste devagar, enquadrado / de perto | 47,5 / 45,8 | 33,5 / 33,6 | 167 / 284 |
    | vaivém rápido, enquadrado / de perto | 47,4 / **43,3** | **50** / **50** | 83 / 83 |

    Parado fica em 60; qualquer arraste sai da régua até no notebook, e o vaivém rápido dá p95 50 (20 fps nos quadros ruins). O chão desenha em ~30 de cada 60 quadros no gesto, com ~1 ms de processador: o peso é na placa. Nos passos do chão (esperando a placa, só para comparar entre si), os maiores: `lightTorchMap` 24,9 ms, `copies` 18,9, `bands` 8,3, `weatherAir` 6,6.
  - **Fase 2 (2026-12-15), A/B por camada** (`docs/desempenho/2026-12-15-b39-ab.json`; vaivém rápido de perto, notebook). Chaves temporárias marcadas `// TEMP B-39`: `groundDiagnostics.skipPasses` (`GroundRenderer.render`: água, objetos, clima, luz, moldura; `lightPass.ts`: sombra das tochas) e `rpgBench.beachAB([...])` em `client/src/bench/beach.ts` (com `cssShake` e os passos do chão durante o gesto). Saem do código na fase 3.
    - **Dev engana aqui:** no dev o vaivém dá 44 fps (p95 50), com 200–370 ms de script em quadros longos; no build o script some e fica 53–56 fps (p95 33). Medir o B-39 sempre no build.
    - **Build:** só pelo CSS (o teto) 58,7 / p95 17; tudo desligado 57,8 / p95 17. Nenhuma camada sozinha devolve os 60 no fps do notebook (cada uma ganha 1–3 fps, dentro do ruído de ±2): é soma na placa.
    - **Quem pesa, por desenho do chão no gesto (ms de placa):** o **mapa de luz das tochas, 11,8 ms** com só 3 tochas, contra 3,4 ms sem a sombra delas. A marcha da sombra (16 leituras do mapa de alturas por pixel × 4 origens macias, `HEIGHT_SHADE` em `lightShader.ts`) liga porque palmeiras e tokens estão no alcance; de perto (casa de 99 px) a área da luz na tela é grande, e o custo cresce com o zoom ao quadrado. Na cena pesada as tochas ficam nos cômodos, enquadradas, e isso não aparecia. Depois vêm blocos (6,2), água (5,7) e chuva no ar (4,5).
    - **Achado:** a marcha usa o meio da tocha, não a origem macia, então era a mesma nos 4 leques (as origens só deixam macia a borda das paredes) e saía 4 vezes por pixel.
    - No gesto o chão desenha ~30 vezes por segundo (a animação continua, B-09) na visão com folga e a cada sincronia do palco (~7 por segundo no vaivém; `PAN_SYNC` 0,15 da tela): cada desenho paga a marcha inteira, mesmo com a visão parada entre sincronias.
  - **Fase 3a (2026-12-15), sombra da tocha calculada uma vez** (escolha do dono: "guardar a sombra"; a 3a é o primeiro passo). `TORCH_SHADE_FRAGMENT` (`lightShader.ts`) calcula só a sombra, no quadrado do alcance com folga em volta da tocha (`shadeBox` no `TorchMesh`), numa textura do tamanho do mapa de luz com alvo próprio (`shadeTexture`/`shadeFramebuffer` em `lightPass.ts`); o `TORCH_FRAGMENT` lê o mesmo pixel (`texelFetch`) em cada leque e não marcha mais. Visual igual (fotos `.dev/fotos/b39-sombra-antes.png` e `b39-sombra-3a.png`).
    - **Medição (build; `docs/desempenho/2026-12-15-b39-3a.json`):** por desenho, sombra + mapa das tochas ~9 ms descontada a espera das marcas (era ~11). Em 1920 × 1080, com a 3a: base 47–51 fps; sem sombra das tochas 48–51 (já não pesa); sem luz 52; sem água 53; **sem chuva 54**; tudo desligado 58,4 / p95 17.
    - **Serrilhado na sombra dos tokens** (borda em escada, de perto): já existia; A/B com o código anterior à 3a deu a mesma foto (`.dev/fotos/b39-sombra-tokens-antes.png`). É o B-44.
    - **Leitura:** com a 3a a sombra deixou de ser o gargalo; a 3b (guardar a sombra presa ao mapa) daria no máximo 1–2 fps. O peso agora é a soma de chuva, água e luz redesenhadas a cada desenho do gesto. Medir em 1920 × 1080: em 1600 × 900 tudo fica perto do teto e o ruído (±3 fps) esconde as diferenças.
  - **3b descartada (dono, 2026-12-15):** guardar a sombra presa ao mapa não entra; depois da 3a ela já não pesa. Seguiu pela chuva.
  - **Fase 3c (2026-12-15), chuva em meia resolução no gesto.** `GroundRenderer.drawWeather`: com o desenho do meio de um arraste ou zoom (`keepCanvas`, guardado em `gestureDraw`), a chuva no ar vai pelo alvo de meia resolução (`keepHalf`), como a cobertura do chão; volta nítida no desenho de soltar. Fotos parado, forçando a meia (`.dev/fotos/b39-chuva-meia.png`) contra cheia (`b39-chuva-cheia.png`): gotas um pouco mais grossas, o resto igual.
    - **Medição (build, 1920 × 1080):** pares intercalados base / sem chuva: 47,4 / 46,5 e 43,1 / 46,7. Sem a chuva já não ganha quase nada (antes da 3c ganhava ~4–6 fps): o peso dela no gesto saiu.
    - **Armadilha:** depois de muitas rodadas seguidas o notebook esquenta e a base cai sozinha (47 → 43 → 37 fps na mesma rodada). Comparar só pares intercalados, e com a máquina descansada; número solto de rodada longa não vale.
  - **Fechado (dono, 2026-12-15):** parar aqui; o dono testa na máquina dele no fim da versão (roteiro em `docs/testes/2.18.md`). As chaves `TEMP B-39` e o A/B (`beachAB`, `cssShake`, `groundDiagnostics.skipPasses`) saíram do código; ficou o `rpgBench.beach()` (praia, parado, arraste devagar e vaivém rápido, enquadrado e de perto). CHANGELOG (*Corrigido*) e nota em `docs/design/sombras.md` (*Desempenho, revisto*).
  - **Se o teste do dono ainda ficar abaixo da régua:** o que sobra no gesto está espalhado (água, luz, blocos, cópias; 1–3 fps cada no notebook). A alavanca maior é animar o chão a ~20 quadros por segundo durante o arraste em vez de 30 (`FRAME_MS` no `GroundLayer.tsx`), que corta ~⅓ de todas as camadas de uma vez; virar item novo com a medida do `beach()`. Perguntar também se a queda foi vista no `npm run dev` (lá o React de desenvolvimento soma 200–370 ms de script no vaivém) ou no executável.

### B-40 — Relógio do céu: acabamento (P) · feito, na branch feat/ajustes-2.18
- **Por quê:** quatro coisas no uso:
  - **Duplo clique seleciona o texto** do relógio ("Noite", "12h"…), principalmente no touchpad.
  - **Fecha sozinho** ao arrastar o mapa ou abrir submenus. Hoje qualquer clique fora fecha (`pointerdown` no documento, `SkyClock.tsx`). Proposta: fechar só com Esc, clicando no medalhão de novo ou com um clique simples no chão vazio; arrastar o mapa, painéis e menus não fecham.
  - **"Tempestade (relâmpagos)" e "Tempestade de areia" saem do círculo** (nome sob o mouse no centro). Encurtar o rótulo no relógio ("Tempestade", "Areia") ou quebrar em duas linhas.
  - **Tirar o "Sem clima" do anel:** clicar no clima escolhido de novo para o clima. Faz sentido (é como os botões de alternar do app) e libera um lugar no anel. Precisa de uma dica ("clique de novo para parar") porque não é óbvio.
- **Pronto quando:** os quatro conferidos no app, no touchpad do notebook.
- **Testes:** em tela (foto antes/depois do anel e do rótulo); sem teste de servidor (`weather:set` com `kind: null` já existe).
- **Onde mexer:** `client/src/map/SkyClock.tsx`, `.sky-clock` em `styles.css` (`user-select: none`), textos `sky.*`/`weather.*` nos 3 idiomas.
- **Notas:** feito em `SkyClock.tsx`, `BattleMap.tsx`, `styles.css` e textos `sky.close`, `sky.stop`, `sky.stopHint`, `sky.short*` nos 3 idiomas.
  - **Seleção:** `user-select: none` em `.sky-clock`.
  - **Fechar:** saiu o `pointerdown` no documento. Fecha com Esc, com clique no miolo (círculo `.sky-hub`, r = 44, por cima do mostrador: o medalhão some quando o relógio abre, então o miolo faz o papel dele; no centro o ângulo não diz hora, então não se perde arraste útil) e com clique simples no chão vazio: `closeSkyClock()` exportado pelo `SkyClock` e chamado no `onClick`/`onTap` do palco em `BattleMap` (mesma condição que desmarca o token: ferramenta *Mover*, sem colocar peça, sem ping). O Konva não dispara o clique depois de arrastar o palco, então arrastar o mapa não fecha.
  - **Rótulos:** medido com a fonte do app (12 px): o miolo cabe ~76 px. Estouravam *Tempestade (relâmpagos)* (122), *Tempestade de areia* (96), *Vento com folhas* (80) e, em es/en, *Calor (espejismo)* (81), *Storm (lightning)* (81), *Wind with leaves* (80). Esses quatro climas usam nome curto só no miolo (`SHORT_LABEL`); `aria-label` e dica do medalhão seguem com o nome inteiro. *Chuva de sangue* (78) cabe, conferido na tela.
  - **Sem clima:** o anel tem só os 17 climas (folga entre grupos centrada embaixo). Clicar no escolhido manda `kind: null`. Dica: sob o mouse, o escolhido troca o ícone pela nuvem riscada e o centro diz *Parar o clima*; tem também `<title>` e `aria-label` com "clique de novo para parar".
  - **Conferido:** no dev pelo navegador do app (mouse): os quatro pontos ok, foto antes/depois do miolo. **Falta:** conferir no touchpad do notebook (roteiro 2.18). Possível arestinha: no celular, segurar no chão para abrir o menu pode disparar o `tap` e fechar o relógio (o comportamento antigo também fechava).

### B-41 — Clima todo no relógio: intensidade, vento e som (M) · feito, na branch feat/ajustes-2.18
- **Por quê:** com a roda de hora e clima, a aba de clima (`WeatherPanel`) sobra. O dono quer tudo no relógio: intensidade, vento e a sugestão de som do clima.
- **Proposta (desenhar na página de teste antes, ADR-22):** a intensidade já muda pelo scroll no anel e aparece nas 5 contas; ganha também arrastar as contas. O vento entra como uma seta em volta do centro (arrastar gira a direção; o tamanho é a força) ou um semicírculo embaixo. O som aparece no centro quando o clima tem som e ele não está tocando: um botão pequeno "tocar chuva" (o mesmo `sound:play` de hoje). Com isso a aba sai; o que restar dela (texto da hora/luz) vai para a dica do medalhão.
- **Pronto quando:** página de teste aprovada; no app, a aba de clima sai sem perder função (intensidade, vento, som); jogador continua só olhando.
- **Testes:** página de teste; em tela; roteiro da versão (nenhuma função perdida). Vento: medir depois do B-38 (hoje mexer nele já derruba o fps).
- **Onde mexer:** `client/src/map/SkyClock.tsx`, `client/src/components/WeatherPanel.tsx` (sai), `GmTabs`/registro de comandos (`client/src/palette/commandList.ts`: o comando que abre o painel de clima passa a abrir o relógio); skill `interface`; [design/clima.md](design/clima.md).
- **Notas:**
  - **Fase 1 (feita):** página [design/clima-relogio-teste.html](design/clima-relogio-teste.html) com *Hoje*/*Novo* e duas formas de vento. O vento é **um ângulo só** (−60° a +60°, inclinação da chuva), não uma direção de bússola, então a "seta girando em volta do centro" da proposta não servia. Escolhido o **(A) arco por fora, embaixo** (o pêndulo (B) era mais bonito, mas o miolo já tem muita informação e ele dividia espaço com o mostrador da hora). Registrado em [design/clima.md](design/clima.md).
  - **Fase 2 (feita, falta medir):** em `SkyClock.tsx`: arco do vento (`WIND_IN`/`WIND_OUT`/`WIND_SPAN`, desenho em 360 × `BOX_HEIGHT`), contas da intensidade com alvo próprio por cima do miolo, fileira lua/porta/som (`DialPill`), dica do medalhão com vento e lista do escuro. `SkyClock` recebe `playingAmbient` e `darkNames` de `BattleMap.tsx` (a lista só para o mestre). Vento e intensidade arrastados vão ao servidor **só ao soltar** (como os controles do painel); o valor local fica `SEND_MS` para a gota não voltar. Aberto, o relógio ganha `.open` (z-index 7) para ficar por cima da dica do mapa e do fps: no mapa estreito o arco descia por baixo deles. Textos `sky.indoorClose`, `sky.windHint`, `sky.windShort`, `sky.noWind`, `sky.intensityHint` nos 3 idiomas. Conferido no dev (1024 × 680, relógio abrindo para cima): arrastar o vento, clicar nas contas (não fecha), porta liga/desliga, som toca e o botão some. **Não conferido:** a segunda linha da dica com quem está no escuro (precisa de aliado sem visão no escuro e o lembrete ligado); desempenho do arraste do vento (só manda ao soltar, então não deve pesar; medir com `desempenho` se quiser fechar).
  - **Fase 3 (feita):** `WeatherPanel.tsx` apagado; saiu do `GmTabs.tsx` e do `gmLayout.ts` (âncora `weather`). O comando `panel.weather` virou `time.skyClock` (grupo *Hora do jogo*, rótulo *Hora do dia e clima*, mesmos `covers`), que chama `openSkyClock()` (exportado pelo `SkyClock`, como o `closeSkyClock`; só o relógio do mestre se registra, o do "ver como" não). A *Cena fechada* da busca é item do jogo (`runCommand.ts`), não dependia do painel. Textos sem uso apagados nos 3 idiomas: `weather.title`, `weather.intensity`, `weather.clearSky`, `weather.lightHint`, `weather.indoorHint`, `light.*`, `weatherGroup.*`; e `lightLabel`/`weatherGroupLabel` em `labels.ts`. CHANGELOG (*Alterado*: painel saiu; *Cena fechada* agora cita a porta), README (parágrafo *Clima*) e roteiro 2.18. Conferido no dev: aba *Cena* sem *Clima*; Ctrl+K "clima" mostra *Hora do dia e clima* em primeiro e Enter abre o relógio; o medalhão existe também no modo *Preparar*. `npm run typecheck` e `npm test` (851) passando.
  - **Fica para o teste do dono (roteiro 2.18):** a segunda linha da dica com quem está no escuro; o touchpad no arco e nas contas.

### B-42 — Magias e ataques salvos: editar, rolar sem acerto e achar o efeito (M) · feito, na branch feat/ajustes-2.18
- **Por quê:** o dono criou o truque "Raio de fogo" com dano 1d10 e sem acerto. Em *Magias* no painel Dados, escolher não fez nada visível. Motivo no código: sem acerto, a escolha só preenche o campo de dano embaixo e não rola (`quickAttack` em `DicePanel.tsx`). Ele achou que o acerto era obrigatório. Não deve ser: magia de salvaguarda (Bola de Fogo) não tem acerto, só dano. Então o certo é **rolar o dano direto** quando não há acerto, e não obrigar o acerto ao salvar. Também pediu **editar** magias e ataques salvos (hoje só criar e apagar). E não achou onde **escolher o efeito do golpe** (B-30): é o campo *Efeito* ao criar o ataque ou a magia (vazio = palpite pelo nome), e o efeito só sai com a mira ligada. Sem editar, não dá para trocar depois.
- **Pronto quando:** escolher magia ou ataque sem acerto rola o dano (com o efeito na mira, se houver); com acerto, como hoje; magias, ataques da ficha e do bestiário editáveis (nome, círculo, acerto, dano, efeito, nota); o campo *Efeito* fácil de achar na edição.
- **Testes:** unitário no servidor (ação de editar magia e ataque: permissão do dono do personagem, limites, `element`); em tela (o fluxo do dono: criar "Raio de fogo" só com dano e usar pelo painel Dados; editar e trocar o efeito).
- **Onde mexer:** `client/src/components/DicePanel.tsx` (`quickAttack`), `MagicSection.tsx`, `SheetTabs.tsx`, `AttacksField.tsx`, `ElementSelect.tsx`; contrato `shared/src/events.ts` (ação de editar magia: `spell:edit`, ou `spell:add` com id) e `server/src/actions/magic.ts`/`sheet.ts`; skill `acao-nova`.
- **Notas (2026-12-15):** feito em 3 commits na `feat/ajustes-2.18`.
  - **Rolar sem acerto:** a decisão saiu para `client/src/quickRoll.ts` (`quickRollOf`: acerto → d20; só dano → dano; nada → nada), testada em `server/test/quick-roll.test.ts`. `quickAttack` (`DicePanel.tsx`) rola o dano direto com nome e mira e não mexe nos campos de ataque. Com as rolagens travadas, item só com dano também fica apagado na lista. Efeito colateral aceito: arma empunhada só com dano também rola direto.
  - **Editar magia:** sem ação nova. `spell:add` ganhou `spellId` opcional (como o `attack:upsert` com `attackId`): troca tudo, o que vem vazio some, valida antes de mexer, reordena, e o limite só barra criar. Testes em `server/test/magic.test.ts` (edição, inválida, lista cheia, permissão). Efeito inválido não testado aqui (exigiria forçar o tipo); a validação é a mesma `elementOf` dos ataques.
  - **Tela:** `SpellForm` (`MagicSection.tsx`) cria e edita, e abre no lugar da linha; todos os campos com rótulo. `AttackForm` (`SheetTabs.tsx`) recebe `attack` e edita no lugar; arma empunhada sem lápis (edita pela aba Itens). `ElementSelect` perdeu a opção `label`: o rótulo *Efeito* é sempre visível. Bestiário já editava (formulário do template), sem mudança.
  - **Falta:** conferir na tela. Não deu nesta sessão: a porta 3999 estava com o dev de outra sessão na mesma pasta. O fluxo está no roteiro `docs/testes/2.18.md` (B-42); olhar em especial o formulário de editar na ficha completa (meia largura, por círculo).

### B-43 — Construir: moldura sem caixa e águas só no pincel (P) · feito, na branch feat/ajustes-2.18
- **Por quê:**
  - **Moldura:** clicar em *Moldura* já abre as opções, então a caixa "Moldura ligada" (`FrameOptions.tsx`) sobra. Proposta: escolher um estilo liga; um botão *Sem moldura* (ou o primeiro item da lista) desliga.
  - **Terrenos:** águas (água, água escura) e mar juntos no fim da lista; o mar também só no pincel livre, como as outras águas (hoje só ele tem retângulo, `rectAllowed`).
- **Pronto quando:** conferido no app; arquivo de sessão antigo abre igual (a ordem muda só na tela, não no `TERRAINS` se ele for índice salvo: conferir antes).
- **Testes:** em tela (foto antes/depois do painel); unitário se mexer no `TERRAINS` de `shared/src/terrain.ts`.
- **Onde mexer:** `client/src/components/FrameOptions.tsx`, `client/src/map/terrain/TerrainOptions.tsx`; skill `interface`.
- **Notas:** feito em 2026-12-15.
  - **Moldura** (`FrameOptions.tsx`): a `Checkbox` saiu; o `Select` de desenho subiu para o topo, com `NO_FRAME` ("none", *Sem moldura*) como primeiro item. Escolher um desenho sem moldura chama `fitted(style)` (ajusta à imagem, ou 30×20); com moldura, só troca o `style`. Textos: `mapPanel.frameOn` virou `mapPanel.frameNone` e `mapPanel.frameStyle` saiu (pt-BR, en, es).
  - **Terrenos** (`TerrainOptions.tsx`): `TERRAINS` **não** mudou, porque a posição é o canal dos pesos e a ordem de desenho na placa de vídeo (`terrainShader.ts`, `GroundRenderer.ts`); os dados salvos usam o nome, não a posição. A ordem nova é só da tela (`PICKER_ORDER`: não-águas e depois águas, pela `isWaterTerrain`). `rectAllowed` agora é `!isWaterTerrain`, então o mar perdeu o retângulo (também em `BattleMap.tsx` e `toolCursor.ts`, que usam a mesma função). O pincel não é guardado entre aberturas e clicar num terreno de água já força `shape: "brush"`, então não sobra mar com retângulo.
  - **Conferido** no dev pelo DOM (lista da moldura; ordem dos terrenos; com Mar some *Pincel/Retângulo*, com Grama volta). Fotos de antes/depois ficaram de fora: o painel do navegador estava coberto e a captura travava. Typecheck e `npm test` (859) passando; sem teste unitário novo, porque `TERRAINS` não mudou.

### B-44 — Sombras granuladas e serrilhadas (M) · feito, na branch feat/ajustes-2.18
- **Por quê:** dúvida do dono: "faz sentido ser assim?". Em parte é escolha de desempenho: a altura que gera as sombras é desenhada em **meia resolução** (`this.heights.draw(view, ceil(width / 2) / view.width, …)` em `GroundRenderer.ts`), e o serrilhado vem dessa ampliação. Dá para melhorar sem dobrar o custo: filtrar ao ler (amostras suavizadas na borda da sombra, como PCF) ou um borrão leve só na máscara da sombra.
- **Pronto quando:** sombras de árvores, objetos e paredes com borda lisa de perto e de longe; custo medido e dentro da régua da placa alvo.
- **Testes:** foto antes/depois de perto (zoom alto) e de longe; desempenho nos cenários com sombra (`forestWind` e o da cena do B-39).
- **Onde mexer:** `client/src/map/ground/GroundRenderer.ts` (passe de alturas e de sombra), shaders do chão; [design/luz.md](design/luz.md); skill `desempenho`.
- **Notas:** depois do B-38 e do B-39 (medir a cena já sem os outros engasgos).
  - **Fase 1 (2026-12-15), diagnóstico e medição de antes.** Cena `rpgDev.cena("sombras")` (entardecer), depois `weather:set { light: "night" }` e três `maptorch:add` (pau em 4.5,1.5 e 14.5,5.5; braseiro em 3,7.5). Fotos em `.dev/fotos/b44-*-antes.png` (fora do git). Achados:
    - **Sombra do sol (objetos e árvores): lisa** de perto (zoom ~3,9) e de longe. O mapa de alturas já é lido com filtro linear (`heightPass.ts`) e a máscara passa pelo desfoque (`softenShadow`, `lightPass.ts`). Não é o problema.
    - **Sombra das tochas e das luzes de área: é o defeito.** `heightShade` (`lightShader.ts`) marcha 16 passos com início diferente em cada pixel (`stepJitter`) e **não passa por desfoque nenhum**: borda em dente de serra e pontilhado ("meio-tom") no topo do pilar e na sombra da árvore.
    - **Pontinhos quadrados no penhasco do relevo:** não são sombra; é o salpicado da arte da pedra (`reliefShader.ts`, `step(0.95, hashCell(floor(c * 52.0)))` e o de 37), que de perto vira quadrados de ~4 px. Fora do escopo do B-44 (vai para `pendencias.md` se o dono quiser).
    - **Medição de antes** (`docs/desempenho/2026-12-15-b44-antes.json`, notebook, dev, 1 conexão): `forestWind` p95 16,9; praia do B-39 igual à de fechamento do B-39 (parado e arraste p95 ~17, vaivém p95 33,3); `lightTorchShade` 6,6 e `lightTorchMap` 6,2 ms por desenho.
  - **Fase 2 (2026-12-15), sombra das tochas desfocada.** `softenTorchShade` em `client/src/map/ground/lightPass.ts`: logo depois da marcha de cada tocha, duas passadas do `SHADOW_BLUR_FRAGMENT` (programa novo `torchShadeBlur`, com `GEOMETRY_VERTEX` para desenhar só o quadrado `shadeBox`), de lado para `shadowBlurTexture` (livre: a sombra do sol já foi desfocada antes) e de cima de volta para `shadeTexture`. Largura `TORCH_SHADE_SOFT_CELLS` = 0,18 casa, teto `SHADOW_SOFT_MAX_PX` (10 px da máscara), pulado abaixo de 0,75 px, igual ao sol. O que sobra de fora do quadrado nas bordas não aparece (a luz da tocha já é zero lá). Fotos `.dev/fotos/b44-tocha-*-depois.png`: borda lisa e sem pontilhado, de perto e de longe (as de antes foram tiradas com zoom do navegador 1,0 e as de depois com 1,25; mesmo enquadramento em casas). **Medição** (`docs/desempenho/2026-12-15-b44-depois.json`): p95 igual em tudo (`forestWind` 17; praia parada e arraste ~17, vaivém 33,3); `lightTorchShade` 6,6 → 8,0–8,9 ms com 3 tochas. Ficou de fora: a luz dos efeitos de área (marcha dentro do leque, sem desfoque) e o salpicado da pedra do relevo, os dois em `docs/pendencias.md`.
  - **Fechado (dono, 2026-12-15):** fotos de antes e depois aprovadas. Falta só o teste do dono na máquina dele no fim da versão (roteiro em `docs/testes/2.18.md`).

### B-33 — Logo autoral (P) · feito, na branch feat/ajustes-2.18
- **Por quê:** viu outra mesa virtual feita com IA com "literalmente o mesmo logo" (dado com a face do 20); o dado parece ser o padrão que os modelos sugerem. Quer algo autoral, **sem pagar ninguém** por ora. "Jamal" é apelido do dono.
- **Caminhos sem custo:** (1) partir do apelido, não do RPG genérico: monograma "J" ou "JT" com elemento da mesa (vela, mapa dobrado, tinteiro, pena), ou um personagem/mascote "Jamal"; (2) o agente desenha 6–8 conceitos em SVG numa página de teste (ADR-22), no tema *Grimório sombrio*, e o dono escolhe e pede variações; o vencedor é refinado à mão no Inkscape (gratuito); (3) pedir a alguém da mesa que desenhe à mão um rascunho e vetorizar. Evitar: dado d20, espada cruzada, escudo com dragão (os genéricos de VTT).
- **Pronto quando:** logo escolhido; aplicado no app (`About.tsx`, tela de entrada), ícone do executável (`desktop/`), favicon e README.
- **Testes:** em tela; ícone do executável conferido nos três sistemas (CI).
- **Onde mexer:** `client/src/components/About.tsx`, `client/index.html`, ícones do `desktop/` e `scripts/package.mjs`; skill `publicar-versao` (ícones do pacote).
- **Notas:**
  - **Plano (2026-12-15, aprovado):** fase 1, conceitos numa página de teste; fase 2, variações do escolhido; fase 3, aplicar (favicon, entrada/`About.tsx`, ícones do executável, README, CHANGELOG, roteiro da 2.18).
  - **Fase 1 (2026-12-15):** `docs/design/logo-teste.html` (`npm run paginas`) com o atual (d20, para comparar) e 8 conceitos em SVG puro (sem fonte, para não depender de Cinzel no ícone): pena em J, selo de cera JT (sem quadrado de fundo), vela no mapa dobrado, mestre de capuz atrás do escudo, token na grade, grimório aberto, lanterna com janela em J, rosa dos ventos com J. Cada um em 160/64/32/16 px, no escuro e no claro, e numa aba de navegador falsa. Os símbolos usam o fundo comum `#plate` (o quadrado escuro com borda de bronze do ícone de hoje).
  - **Leitura em 16 px:** selo, token e vela são os mais reconhecíveis; o J da rosa dos ventos e o do grimório somem; a pena ainda lembra uma folha (precisa de ajuste se for a escolhida).
  - **Bateria 1 recusada (dono, 2026-12-15):** "parece feito no Paint/Canva". Liberou clichê (dragão, espadas, inicial estilizada), desde que não seja genérico e igual a todos; pediu pesquisa de referências e mais baterias até achar.
  - **Pesquisa (Dribbble: dragon crest, letter J dragon, sword monogram):** o que separa logo profissional de "Canva" é silhueta chapada e firme, 2–3 cores, geometria de compasso (arcos e retas, traço de largura constante) e duplo sentido (a letra é o objeto: espada que forma letra, dragão que forma chave). Gradiente e contorno preto em tudo são o que dá cara amadora.
  - **Bateria 2 (2026-12-15)**, na mesma página (a 1 saiu dela): A. cimitarra em J (cabo e guarda no topo, lâmina curva no gancho); B. dragão em J (pescoço é a haste, cauda é o gancho, ponta de lança); C. brasão vinho com J gótico e espadas cruzadas; D. JT entrelaçado (o T é uma espada, o J passa por cima da lâmina); E. selo redondo com "JAMAL'S TABLETOP" e o dragão da B (para tela de entrada/README, não para 16 px). Cada um em ícone 160/64/32/16 e sem fundo no claro.
  - **Bateria 2 (dono, 2026-12-15):** "caminho bem melhor"; gostou do **C** (brasão) e do **E** (selo com o nome); pediu para refinar e mesclar os dois.
  - **Bateria 3 (2026-12-15)**, a página agora só tem a família brasão + selo: peças reaproveitáveis (`sword`/`swords`, `shield` vinho partido com borda e filete, `jGothic`, `dragon`, `wingLeft`). Brasões: C1 refinado (J e espadas), C2 alado (asas de dragão no lugar das espadas), C3 com o dragão em J no escudo, C4 completo (asas + espadas). Selos: E1 anel escuro, E2/E3/E4 anel vinho com C1/C2/C3 no centro. Ideia de família: o brasão é o ícone e o selo é a versão grande, com o mesmo brasão dentro. O texto do selo ainda é fonte do navegador (Cinzel, se houver; senão Georgia); no final vira contorno.
  - **Bateria 3 (dono, 2026-12-15):** gostou do **escudo** e do **selo escuro com o nome (E1)**; não gostou das asas nem do dragão em J daquele jeito. Quer o dragão junto do escudo, o J estilizado (olhar fontes) e tudo **minimalista**, como o app: sem excesso de detalhe.
  - **Bateria 4 (2026-12-15):** duas cores (bronze `#c9a467` e escuro `#1b161f`), sem brilho, filete nem sombra. Estudo de 12 fontes OFL do Google Fonts para o J (seletor no topo muda todos os desenhos; a página carrega as fontes da rede só para escolher, e no final o J e o nome viram contorno). Conceitos: M1 escudo chapado com J recortado; M2 escudo-dragão (chifres e espinhos nas laterais, olhos em fenda, J como focinho); M3 cabeça de dragão de perfil recortada no escudo, sem letra; M4 escudo em contorno grosso que sobe e vira a cabeça do dragão, J dentro; M5 escudo partido bronze/vinho sem dragão. Selo escuro (E1 simplificado) com M1–M4 dentro.
  - **Bateria 4 (dono, 2026-12-15):** fonte **MedievalSharp**; gostou muito do **selo com o M4** (escudo em contorno que vira dragão) e de como o dragão se compõe no escudo; o escudo simples já está bom. Quer ver fonte para o J e para "Jamal's Tabletop".
  - **Bateria 5 (2026-12-15):** J em MedievalSharp engrossado com contorno de 5 (a fonte é fina perto do traço de 14 do escudo). Variações do dragão: D1 cabeça para fora (a do M4); D2 o escudo é o corpo inteiro (cauda com ponta de lança no topo, apontando para a cabeça); D3 cabeça virada para dentro, olhando o J. Selo escuro com cada uma; seletores de fonte do J e do nome (10 fontes OFL). Versões com o nome: ao lado (fundo escuro e claro) e embaixo do selo.
  - **Escolha (dono, 2026-12-15):** **D1** (cabeça para fora) e **MedievalSharp** no J e no nome.
  - **Onde o d20 aparece hoje:** `D20Emblem.tsx` em `JoinScreen` (grande), `About` (40), `Shell` (24, cabeçalho), `MobileShell` (22) e `LogWindow` (20); favicon em `client/index.html`; `scripts/make-icon.cjs` (`npm run icon`) desenha `assets/icon.ico`, `icon.png` e `splash.bmp` no canvas do Electron (hoje com a Cinzel do `@fontsource/cinzel`).
  - **Fase 3, plano aprovado (2026-12-15):** (1) letras em contorno; (2) `Logo.tsx`/`LogoSeal.tsx` no lugar do `D20Emblem` (selo na entrada e no Sobre, ícone no cabeçalho, celular e log) e favicon; (3) `make-icon.cjs` com o desenho novo e `npm run icon`; (4) limpeza, fotos, typecheck/testes, CHANGELOG, roteiro e README. A MedievalSharp entra **só no logo**; o resto da interface segue com a Cinzel.
  - **Etapa 1 feita:** `scripts/make-logo.mjs` (devDependencies `@fontsource/medievalsharp` e `opentype.js`) lê a MedievalSharp e gera `client/src/components/logoPaths.ts` e `assets/logo.svg`, `logo-pequeno.svg` (traço 22 e J mais grosso, sem olho, para ≤ 32 px) e `logo-selo.svg`. O nome do selo é posto letra a letra no arco (base no raio 94 em cima e 106 embaixo, corpo 23, espaço 4). Conferido lado a lado com a página de teste: igual.
  - **Etapa 2 feita:** `client/src/components/Logo.tsx` (`Logo`, que engrossa o traço e tira o olho em ≤ 32 px, e `LogoSeal`) no lugar do `D20Emblem` (apagado): selo de 132 px na `JoinScreen`; `Logo` no `About` (40; o selo fica ilegível nesse tamanho), `Shell` (24), `MobileShell` (22) e `LogWindow` (20). Texto `about.d20` virou `about.logo` nos três idiomas. O favicon é gerado pelo `make-logo.mjs` (versão grossa num quadrado escuro, embutida em `client/index.html`). Fotos `.dev/fotos/b33-entrada-*` e `b33-cabecalho-*`. Typecheck passando.
  - **Etapa 3 feita:** `scripts/make-icon.cjs` não usa mais a Cinzel nem o d20: lê os `<path>` de `assets/logo.svg` (e `logo-pequeno.svg` em ≤ 32 px) e desenha no quadrado escuro liso. `npm run icon` regerou `icon.ico` (16–256), `icon.png` (512) e `splash.bmp`. Ordem quando o logo mudar: `node scripts/make-logo.mjs` e depois `npm run icon`.
  - **Etapa 4 feita:** `npm run build` e `npm test` (859) passando; `npm run logo` no `package.json`; MedievalSharp nos créditos do *Sobre* (`about.use.logo`); CHANGELOG (*Alterado*), roteiro em `docs/testes/2.18.md`, README (selo no topo e os comandos `logo`/`icon`) e a linha *Marca* do `guia-visual.md`.
  - **Falta:** o teste do dono na máquina dele no fim da versão (inclui o ícone nos três sistemas, que só o CI e o pacote mostram).

### B-34 — Tutorial guiado para mestre e jogador (G) · feito, na branch feat/ajustes-2.18
- **Por quê:** ajudar quem chega. Para os dois papéis (o do mestre é maior). Fica num botão, mas tem que ser fácil de achar como começar; pode ser uma aba como as *Configurações*.
- **Proposta:** aba *Tutoriais* (ao lado de *Configurações*) com trilhas curtas e independentes ("Montar a primeira cena", "Conduzir um combate", "Pintar o mapa", "Salvar e continuar outro dia"; para o jogador: "Criar o personagem", "Mover e rolar"); cada trilha destaca o lugar da tela passo a passo e espera a pessoa fazer a ação; na primeira entrada, um aviso discreto oferece o tutorial uma vez. Trilhas do mestre podem montar uma cena de exemplo para mexer sem estragar a mesa (cena à parte, apagada no fim).
- **Pronto quando:** desenho aprovado (quais trilhas, onde fica o botão); depois do B-32, para não ensinar telas que vão mudar.
- **Testes:** em tela, cada trilha do começo ao fim; i18n nas três línguas.
- **Onde mexer:** `client/src/components/Settings.tsx` (modelo da aba), i18n; skill `interface`.
- **Notas:** depende do B-32 (feito, na mesma branch).
  - **Decisões do dono (2026-12-15):**
    - **Entrada:** ícone ao lado da engrenagem no topo (`Shell` e `MobileShell`), que abre a janela *Tutoriais* com a lista de trilhas. Também pela busca (Ctrl+K "tutorial") e, na primeira entrada, um aviso discreto que oferece uma vez só (guardado no `localStorage`).
    - **Avanço:** cada passo destaca o lugar da tela e avança sozinho quando a pessoa faz a ação. Sempre há *Pular passo* e *Sair*.
    - **Cena de exemplo:** as trilhas do mestre criam a cena "Tutorial" com as ações que já existem (`scene:add`/`scene:switch`/`scene:remove`), sem ação nova no servidor. No fim, ela é apagada e a cena de antes volta. Em combate, a trilha só explica, sem mexer. Os jogadores conectados veem a troca de cena.
    - **Branch:** segue na `feat/ajustes-2.18`, que já tem as telas do B-32.
  - **Fase 1 (2026-12-15): trilhas escritas em [design/tutoriais.md](design/tutoriais.md)**, esperando a aprovação do dono.
    - 6 trilhas do mestre (M1 Montar a primeira cena, M2 Conduzir um combate, M3 Construir o mapa, M4 Achar qualquer coisa, M5 Chamar os jogadores, M6 Salvar) e 3 do jogador (J1 Criar o personagem, J2 Mover, medir e rolar, J3 Na sua vez).
    - Cada passo tem o lugar destacado, o texto e a condição que faz avançar.
    - **Achado:** o conteúdo da cena (`battle`) sai com `scene:remove`, mas templates e aliados são da sessão. A trilha tem que apagar os que criou. O log também é da sessão e fica.
    - **Aprovada pelo dono (2026-12-15)**, com as respostas registradas no desenho: trilhas como estão (outras entram depois); a cena de exemplo é sempre apagada no fim e no *Sair*, sem pergunta; o cartão *Preparar a mesa* ganha o link "Fazer o tutorial" (abre a M1); a J3 fica só de leitura.
  - **Fase 2 (2026-12-15): página de teste [design/tutoriais-teste.html](design/tutoriais-teste.html)**, esperando o dono escolher o destaque (A *Recorte*, B *Farol*, C *Só contorno*) e a posição da caixa (ao lado ou canto fixo).
    - Feita sobre a cópia do protótipo do B-32 (`fluxos-teste.html`), sem a barra do token e a barra de ação recusadas.
    - M1, M2, M4 e J2 rodam do começo ao fim. Conferido: avanço sozinho, *Entendi*, *Pular passo*, *Sair*, cena "Tutorial" criada e apagada, bloqueio em combate, ✓ de trilha feita.
    - **Regras para o app**, achadas no protótipo: menus, a busca e os avisos ficam acima do escurecido; o destaque do mapa é a área visível dele; a M1 usa *Pôr mob aqui* no lugar do arraste da lista (ver o desenho).
    - Fotos em `.dev/fotos/b34/01-*` a `05-*`.
  - **Escolha do dono (2026-12-15):** destaque A, *Recorte*; caixa ao lado do lugar (padrão da página).
  - **Fase 3 (2026-12-15): motor, entradas e a trilha M1 no app.**
    - **Código** em `client/src/tour/`:
      - `trailList.ts`: trilhas como dado (lugar, texto, condição `wait`, ação `go`). O lugar é `panel:<âncora>` (o `data-panel` do `Panel`) ou um `data-tour` no elemento;
      - `runTrail.ts`: store `useTour` (trilha, passo, janela, feitas em `rpg.tourDone`, aviso visto em `rpg.tourOffered`), condições e `go` em `Record` (o tipo exige uma função para cada id), `startTrail`/`nextStep`/`finishTrail`;
      - `TourLayer.tsx`: recorte, caixa do passo, `TourButton` (topo, com a janela) e `TourOffer` (aviso da primeira vez).
    - **Cena de exemplo:** `scene:add` + `scene:switch`; no fim (ou no *Sair*), volta à cena de antes, `scene:remove` e `template:remove` dos templates criados durante a trilha. Com combate aberto na cena de exemplo, ela fica e um aviso explica. Recarregar a página no meio deixa a cena "Tutorial" como cena comum.
    - **Âncoras novas:** `data-tour="gm-mode"` (`GmTabs.tsx`), `data-tour="build-<ferramenta>"` (`BuildPanel.tsx`), `data-tour="map"` (`.map-area` no `Shell`).
    - **Entradas:** botão no `Shell` e no `MobileShell` (some se o papel não tem trilha: hoje, o jogador), aviso no canto do mapa (só no computador), link no `SetupCard`, comando `general.tutorials` na busca.
    - **Camadas (styles.css):** recorte em 190, abaixo das janelas Mantine (200), dos menus (300) e dos avisos (400); caixa em 450.
    - **Achados na tela, corrigidos:**
      - o recorte agora corta no pedaço visível (o Bestiário com o catálogo tem 16 mil px de altura);
      - num lugar grande demais (o mapa), a caixa vai para dentro dele, no canto de baixo à direita, e não cobre a barra do mapa.
    - **Teste:** `server/test/tour.test.ts`. Confere que todo lugar das trilhas existe no client (conferido que falha sem `data-tour="gm-mode"`), os textos `tour.*` nas 3 línguas e os `**` em par.
    - typecheck e os 864 testes passaram.
    - **Conferido na tela como mestre (1440 × 900):**
      - aviso e *Começar*, e o botão com a janela;
      - a M1 inteira, com cliques e arraste de verdade, passo a passo;
      - a limpeza: cena, template e a cena de antes de volta;
      - *Sair* no meio, o bloqueio em combate e Ctrl+K "tutor".
    - Fotos em `.dev/fotos/b34/10-*` a `12-*`.
    - **Não conferido:** celular (o jogador não tem trilha ainda, então o botão não aparece), inglês e espanhol na tela (só o teste dos textos) e o desempenho. O recorte é HTML por cima do mapa e mede o lugar a cada 200 ms, só com trilha aberta.
    - **Pendência anotada:** a tecla G não pega logo depois de clicar no seletor de modo (foco no rádio).
  - **Fase 4 dividida (2026-12-15), com o ok do dono:** 4a M4, M5 e M6 (sem cena); 4b M2 e M3 (com a cena de exemplo); 4c J1 a J3 e o celular. **Decisão do dono:** a M2 pode encerrar o próprio combate no *Sair* (e no fim) antes de apagar a cena, já que o combate é dela.
  - **Fase 4a (2026-12-15): M4, M5 e M6 no app.**
    - **Sinais da tela:** o que não fica no estado (copiar o link, salvar o arquivo) avisa o motor com `tourSignal()` (`runTrail.ts`); a condição confere se o sinal veio desde o começo do passo (`signals`, zerado a cada passo). Tipo `TourSignal` em `trailList.ts`.
    - **Busca:** o texto da busca saiu do `useState` do `PaletteBody` para o store `usePalette` (`{ open, query }`, abre sempre vazia), para a condição `searchTyped` ler. A palavra esperada é a chave `tour.m4.term` ("chuv", "rain", "lluv").
    - **`go: "openSearch"`:** o passo de digitar abre a busca se ela estiver fechada (quem pulou o passo da lupa). O passo 3 da M4 fica ao lado do campo, e não no meio, que cobria a lista.
    - **Âncoras novas:** `search` (lupa), `search-input` (campo), `invite-copy` (só o *Copiar* dos links de jogador: o do mestre não conta), `session-load`. O teste aceita `data-tour={cond ? "x" : undefined}`.
    - `trailsFor` devolve `TrailDef[]` (com trilhas sem `scene`, a união das constantes não tinha o campo).
    - typecheck e os 864 testes passaram.
    - **Conferido na tela (1280 × 800 e 1440 × 900):** M4 inteira com clique e digitação de verdade (clima da mesa não mudou), *Pular* do passo 1 abrindo a busca; M5 com o *Copiar* de verdade; M6 até o fim com o sinal de salvar mandado pelo módulo (o *Salvar* de verdade baixaria um arquivo: não clicado).
    - **Armadilha:** com o painel do navegador escondido, a página não desenha (`requestAnimationFrame` parado), e as janelas Mantine (a busca) não abrem. Exibir o painel antes de testar.
  - **Fase 4b (2026-12-15): M2 e M3 no app.**
    - **Cena de exemplo da M2** (`setup: "combat"` na trilha, `seedCombat` em `runTrail.ts`): 2 goblins (`mob:add` + `token:move`) e o aliado "Herói" (`ally:create`) em volta do centro da visão (`viewCenter`, como o *Colocar no mapa*; o mapa não tem tamanho fixo).
    - **Mudança no desenho:** o "Herói" é criado **sempre**, e não só quando não há personagem. Assim a trilha não mexe na iniciativa nem na posição de um personagem de verdade. A trilha guarda o id dele (`TourScene.allyIds`) e só apaga esse aliado no fim; um personagem criado por um jogador no meio fica.
    - **Fim e *Sair*:** combate aberto na cena de exemplo é encerrado (`combat:end`) antes de voltar à cena de antes. Atenção: `combat:end` zera a iniciativa de todos os combatentes da sessão, como no botão *Encerrar*.
    - **Condições novas:** iniciativa dos mobs em campo, do Herói, combate aberto ou fechado, mob ferido, a vez mudou (`markTurn`, a vez guardada no começo do passo), terreno (os pedaços ficam no store do client, fora do estado: o `TourLayer` só os conta com trilha aberta), porta, objeto, tocha. Menu do token e menu do chão (só o de `kind: "floor"`) avisam por `tourSignal`.
    - **`go` novos:** `panelInitiative`, `modePrepare`, `modePlay` (volta a Mover), `toolMove` (o botão direito com ferramenta de construir faria parte dela).
    - **Âncoras novas:** `combat-start`, `combat-next`, `combat-end` (`InitiativePanel`), `token-menu` (`TokenMenu`), `build-hammer` (os dois desenhos do martelo em `BattleMap`).
    - **Achado na tela, corrigido:** nos passos da barra de construir, a caixa ficava ao lado do ícone e cobria a placa de opções (a escolha *Porta*). Agora ela se encosta na barra inteira (`.build-rail` + `.build-options`, `anchorRect` em `TourLayer.tsx`), e o recorte e a seta continuam no ícone.
    - Textos ajustados ao que a tela tem: o Herói recebe a iniciativa no campo *Valor* (Enter), e os objetos pedem escolher no catálogo antes de clicar no mapa.
    - typecheck e os 864 testes passaram.
    - **Conferido na tela (1280 × 800):**
      - M2 inteira: cliques de verdade no campo *Valor*, no botão direito do goblin e no *Dano* do menu; botões do painel por código;
      - *Sair* da M2 com o combate rodando;
      - M3 inteira, com arrastes e cliques de verdade (terreno, porta, barril, tocha, menu do chão).
      - Tudo limpo no fim.
    - **Armadilhas:** o `.click()` por código não fecha o menu do token (ele fecha no `pointerdown` de fora), então o menu ficou por cima da confirmação do *Encerrar*; com clique de verdade isso não acontece. Depois de editar o `TourLayer.tsx` com trilha aberta, o recarregamento a quente manteve o estado antigo do medidor: recarregar a página.
  - **Fase 4c (2026-12-15): J1, J2 e J3 do jogador e o celular.** Com ela, todas as trilhas do desenho estão no app.
    - **Aba do celular:** a aba de baixo saiu do `useState` do `MobileShell` para o store `useMobileTab` (`components/mobileTab.ts`, ainda no `sessionStorage`). O passo pode ter `tab`, e o motor troca a aba ao entrar nele, **só com o layout de celular na tela** (`isMobileLayoutNow` em `layout.ts`); senão a aba gravada por uma trilha feita no computador aparecia depois no celular.
    - **Lugar e texto de celular:** `mobileTarget` e `mobileText` no passo. Se o `mobileTarget` sumiu da tela (o app trocou de aba sozinho, como no *Colocar no mapa*), vale o lugar normal (`useTargetRect` com reserva). O teste confere esses lugares e textos também.
    - **Estado no começo do passo:** `markTurn` virou `mark` (o estado inteiro), para as condições "andou" (posição do próprio personagem) e "rolou" (entrada nova com `roll` do jogador no log), além da vez.
    - **Condições novas:** tem personagem, personagem no mapa, andou, régua (sinal em `updateRuler`, só com começo e fim em casas diferentes), ping (sinal em `sendPing`), rolou. **`go` novo:** `selectOwnCharacter` (a ficha mostra quem está escolhido).
    - **Âncoras novas:** `tool-<ferramenta>` nos botões da barra do mapa (os três desenhos), `selected-more` (*Mais* da ficha), `turn-actions` e `turn-pass` (`TurnControls`).
    - **Entradas:** botão e aviso aparecem para o jogador (o botão já sumia só sem trilha); no celular, o aviso fica dentro do mapa.
    - **Achado na tela, corrigido:** no celular, o `TourLayer` estava montado duas vezes (o `Shell` já o põe nos dois layouts), e um passo cumprido avançava dois.
    - typecheck e os 864 testes passaram.
    - **Conferido na tela como jogador (pelo IP da rede), em 1280 × 800 e 375 × 812:** J1 e J2 inteiras com cliques, toques e arrastes de verdade; J1 com personagem já criado começando no passo 2; J3 fora e dentro de combate, na vez do jogador. Servidor limpo no fim.
    - **Não conferido:** inglês e espanhol na tela (só o teste dos textos); arrastar o personagem da lista para o mapa no computador (usado o *Colocar no mapa*).

### B-35 — Gerador de mapa de cena: masmorra e ao ar livre (G) · em andamento (feat/ajustes-2.18)
- **Por quê:** gerar um mapa pronto a partir de poucas escolhas, que vira um mapa normal editável depois.
- **Proposta:** escolhas: tipo (masmorra, caverna, floresta, campo com rio, costa), tamanho, densidade ("mais água", "mais árvores", "mais salas"), semente (para repetir ou *Variar*). Masmorra: salas e corredores com paredes, portas, piso e tochas; ao ar livre: terreno, relevo, água, árvores e pedras. Tudo com as ferramentas que já existem (terreno, relevo, piso, paredes, objetos), então depois se edita como um mapa pintado à mão; gerar é uma ação só (um desfazer).
- **Pronto quando:** desenho aprovado; geração no servidor ou no shared (testável no Node, mesma semente = mesmo mapa).
- **Testes:** unitário (semente repete, mapa conectado: toda sala alcançável), em tela, desempenho da cena gerada.
- **Onde mexer:** `shared/src/` (gerador novo), `server/src/actions/` (ação de gerar), `terrain.ts`, `relief.ts`, `floor.ts`, `wall*.ts`.
- **Notas:**
  - **2026-12-15, desenho aprovado:** [design/gerador.md](design/gerador.md). Mudou em relação à proposta acima: sempre **cena nova** (botão *Gerar cena* no Construir, prévia, *Variar*, *Criar cena*), sem desfazer novo (apagar a cena desfaz); 9 tipos (masmorra, caverna, floresta, clareira, campo, campo com rio, costa, mar, taverna); tamanhos 30 × 20, 45 × 30, 60 × 40; densidade em 3 níveis; semente escondida; mar = ilha principal + barcos; taverna com "lugares de mobília" (`TAVERN_FURNITURE`) para trocar quando banco, balcão e lareira existirem (item que o dono vai abrir).
  - **Fases:** 1 base + masmorra · 2 caverna e taverna · 3 floresta, clareira, campo · 4 rio, costa, mar · 5 medição e fechamento. Plano da fase 1: [superpowers/plans/2026-12-15-b35-fase1-gerador-masmorra.md](superpowers/plans/2026-12-15-b35-fase1-gerador-masmorra.md).
  - **2026-12-15, fase 1 feita (masmorra), na branch:**
    - **Gerador** em `shared/src/sceneGen/`: `random.ts` (mulberry32), `options.ts` (`SCENE_KINDS`, `SCENE_SIZES`, `KIND_LEVELS`, `GEN_CAPS` = 70% dos `LIMITS`, `parseSceneGenOptions`), `grid.ts` (`CellGrid`, alcance, maior quadrado livre, contorno em paredes), `scene.ts` (`GeneratedScene`), `dungeon.ts` (salas, corredores em L de 2 casas por árvore mínima + um laço a cada 4 salas, paredes e portas por região, rocha e laje, arandelas, enfeites), `index.ts` (`generateScene`). Cada tipo novo é um arquivo ao lado de `dungeon.ts` mais um `case` em `generateScene` e uma linha em `SCENE_KINDS`/`KIND_LEVELS`.
    - **Ação** `scene:generate` (`server/src/actions/scenes.ts`, ADR-25): o servidor gera de novo pela semente, então a prévia é a cena criada. Só mestre, limite de cenas, opções validadas antes de mexer no estado.
    - **Janela** `client/src/components/SceneGenDialog.tsx` + `ScenePreview.tsx` (canvas 2D chapado), botão de varinha no `BuildPanel`, comando `tool.generateScene` no Ctrl+K. A janela é renderizada mesmo com o painel *Construir* fechado (o Ctrl+K a abre de qualquer lugar).
    - **Enquadrar pela moldura:** `client/src/map/fitView.ts`; o `fit` do `BattleMap` usa a moldura quando não há imagem de fundo (antes ia para o canto, escala 1). Vale para toda cena assim, não só as geradas.
    - **Ajustes vistos na tela:** a luz das salas não passa as paredes, então os corredores ganharam arandelas próprias a cada 5 casas, que se espaçam (6, 7, 8, 10, 12) até caberem no teto de 40; a janela passou a duas colunas para caber em 1024 × 640.
    - **Testes:** `server/test/scene-gen.test.ts` (19: semente repete, toda sala alcançável respeitando paredes, salão livre, portas, sem buraco nem parede enterrada, tetos, toda casa de chão a ≤ 9 casas de uma luz, enfeites no chão e fora de parede/porta, ação com permissão e erros) e `fit-view.test.ts` (3).
    - **Números (semente 1234):** grande no máximo dá 173 paredes (com portas), 40 arandelas (o teto) e 133 objetos; pequeno no mínimo, 25 paredes, 7 arandelas e 9 objetos.
    - **Medição** ([desempenho/2026-12-15-b35-masmorra.json](desempenho/2026-12-15-b35-masmorra.json), notebook, integrada AMD, 1600 × 900): grande no máximo, no **build**, p95 17 ms parado, no zoom e no arraste, pior quadro 33 ms, nenhum quadro longo: as 40 arandelas cabem. No dev aparece um quadro de ~100 ms por gesto, de React em modo desenvolvimento (a cena pesada do teste dá 33–50 ms no pior na mesma sessão); some no build. Como medir de novo: gerar com `rpgDev.act("scene:generate", { kind: "dungeon", size: "large", levels: [2, 2], seed: 1234, name: "Teste: …" })`, trocar para ela, `fitMap()` e `measure` de `client/src/bench/bench.ts` com a roda do mouse e `dragStage` (no build, sem `rpgDev`: criar pela janela e medir com um laço de `requestAnimationFrame`). O notebook é a placa de referência: dentro da régua (p95 ≤ 17 ms, ≥ 58 fps).
    - **Não conferido:** o giro da tapeçaria encostada na parede (só vi de longe); o teste da busca não foi visto falhar antes do comando (entraram juntos).
    - **Revisão final (subagente), sem achado grave.** Corrigido: a janela estava montada em dois lugares do `BuildPanel` e perdia as escolhas ao recolher a barra; faltava a linha do *Enquadrar* no CHANGELOG.
    - **Prévia leve (pedido do dono, 2026-12-15):** a prévia levava ~100 ms do clique ao quadro pintado no **build** (*Variar*, grande no máximo), quase tudo no pincel de terreno ponto a ponto das ~60 manchas de pedra do `paintRock` (juntar as manchas numa passada não ajudou). Agora `generateScene(options, "preview")` (`SceneDetail` em `scene.ts`) pula a pintura do chão, que a prévia não desenha, e a pintura usa um sorteio próprio (`createRandom((seed ^ PAINT_SEED_MIX) >>> 0)` em `generateDungeon`), então paredes, luzes e enfeites da prévia são os da cena criada (teste "a prévia é a cena criada sem a pintura do chão"). Depois: 17–33 ms, sem quadro longo. As manchas de pedra de cada semente mudaram de lugar (a planta não). Tipo novo do gerador: pintar o chão só no `"full"` e com sorteio separado do da planta. Ficou para a fase 5:
      - Ao abrir, a janela gera duas vezes (semente antiga e nova): sortear a semente em `openSceneGen`.
      - `Math.hypot` pode diferir no último bit entre motores (Electron e Chrome são iguais); num mestre no Firefox ou Safari a prévia pode, raro, não bater com a cena criada. Trocar por distância ao quadrado nas comparações do gerador, ou anotar a ressalva no ADR-25.
    - **Próximo:** fase 2 (caverna e taverna), no mesmo molde. Antes de codar, ler isto:
      - **Escrever o plano da fase 2** em `docs/superpowers/plans/` (o da fase 1 serve de molde) e esperar o "segue" do dono.
      - **Ruído ainda não existe:** a fase 1 só fez o sorteio (`random.ts`). Caverna (contorno orgânico), floresta, campo e costa precisam de ruído com semente (ex.: value noise em grade, determinístico, sem `Math.random`), num arquivo próprio em `shared/src/sceneGen/` com teste de repetição.
      - **Prévia dos tipos sem paredes:** a prévia (`ScenePreview.tsx`) só desenha rocha, chão andável, paredes, portas, luzes e objetos, e o `"preview"` vem sem terreno. Para caverna dá (rocha × chão), mas floresta, campo, rio, costa e mar ficariam vazios. Caminho: o gerador devolve também um retrato barato do chão por casa (ex.: `ground: Uint8Array` com água funda, água rasa, areia, grama, terra, mato), calculado na planta, antes e sem a pintura cara; a pintura do `"full"` lê esse retrato, e a prévia o pinta em cores chapadas (cores no guia visual). Árvores já saem como objetos.
      - **Taverna:** sai com a mobília que existe, pela tabela `TAVERN_FURNITURE` do desenho (lugares `seat`, `counter`, `fireplace`…). O item dos móveis novos (banco, balcão, lareira) é do dono e ainda não está no backlog; quando chegar, troca-se só a tabela.
      - **A cada tipo novo:** linha em `SCENE_KINDS`, `KIND_LEVELS`, o rótulo `sceneGen.kind…` nas 3 línguas, o `case` em `generateScene`, pintura do chão só no `"full"` e com sorteio próprio, e atualizar a linha do CHANGELOG ("Os outros tipos … vêm nas próximas etapas") e o roteiro em `docs/testes/2.18.md`.
      - `SceneGenDialog.tsx` e `ScenePreview.tsx` ficaram com quebra em 80 colunas (passaram pelo prettier, que o projeto não usa); o resto do código é mais largo. Não reformatar à toa; só ao mexer neles.
  - **2026-12-16, plano da fase 2 aprovado:** [superpowers/plans/2026-12-16-b35-fase2-caverna-taverna.md](superpowers/plans/2026-12-16-b35-fase2-caverna-taverna.md). Tarefas: ruído; peças comuns (`ground` por casa, que a prévia pinta; colocação de objetos tirada da masmorra; testes de alcance por cruzamento de segmentos); caverna (planta com contorno sem escada; depois chão, luz e janela); taverna (planta e lugares; depois `TAVERN_FURNITURE`, luz e janela). Plano aprovado; o dono escolheu a taverna **com quintal** (faixa de terra batida andável na frente, até a moldura, com a porta da frente dando para ela). E pediu entrada nas cenas fechadas: virou a Tarefa 3 (linha *Entrada* na masmorra e na caverna: Nenhuma, Por cima com escada, Pelo lado até a moldura; a taverna sempre com a porta da frente). Agora são 7 tarefas.
    - **Tarefa 1 feita:** `shared/src/sceneGen/noise.ts` (`createNoise`, `fractalNoise`: ruído de valor por hash inteiro, só soma e produto; teste de repetição e continuidade).
    - **Tarefa 2 feita:** `ground.ts` (`GroundGrid`, `GROUND_KINDS`, `GROUND_WALKABLE`, `groundRuns`), `placement.ts` (`createPropPlacer`, `roundToCent`; distâncias ao quadrado só por produto, sem `Math.hypot` nem `**`), `largestOpenSquareAt` em `grid.ts`; `GeneratedScene.ground` (vem também no `"preview"`; o servidor não guarda). A masmorra passou a usar as peças e saiu **idêntica** (teste com impressão digital FNV de 18 casos, `DUNGEON_FINGERPRINTS`; regravar só se a receita mudar de propósito). Testes: `walkFrom` e `assertClosed` por cruzamento de segmentos (valem para parede diagonal e fracionada; ignoram as bordas na própria moldura), com teste que prova que eles acham buraco e barram diagonal. Prévia (`ScenePreview.tsx`) pinta o `ground` por trechos, com sobreposição de 0,1 casa: na tela a 125% os retângulos encostados deixavam riscos finos. `placeCluster` e `lightCoverage` ficaram para a Tarefa 5 (caverna), que é quem usa.
    - **Tarefa 3 feita (entrada):** linha *Entrada* na masmorra (`KIND_LEVELS.dungeon = ["rooms", "clutter", "entrance"]`; valores `ENTRANCE_NONE` 0, `ENTRANCE_ABOVE` 1, o padrão da janela, `ENTRANCE_SIDE` 2, em `options.ts`). `shared/src/sceneGen/entrance.ts`: `sideEntranceCells` (corredor reto de 2 casas do meio de um lado de sala até a moldura, o mais curto que não passa nem encosta em outra sala; não sorteia) e `stairsUpInCorner` (caracol de pedra, largura 2, `exit: "up"`, num canto da sala mais longe da arena, longe de parede, porta e luz). `GeneratedScene.stairs`; o `scene:generate` guarda com ids. Na masmorra, a linha da moldura nunca vira parede (o corredor sai por ela); os enfeites desviam da escada (`Obstacle` em `createPropPlacer`). *Nenhuma* dá a masmorra de antes (as impressões digitais passaram a usar entrada 0). Prévia: caracol como círculo com degraus em leque, escada de mão como linha com travessas (a caverna vai usar). Visto na tela (média, semente 4321): a escada no canto da sala, o corredor chegando na moldura. **Não medido:** o painel do navegador estava coberto e não pintava; uma escada é um desenho só, mas medir a masmorra grande *Por cima* junto com a caverna (Tarefa 5). Comando de medição da fase 1 agora leva 3 níveis: `levels: [2, 2, 0]` (sem entrada) ou `[2, 2, 1]`.
    - **Tarefa 4 feita (planta da caverna):** `shared/src/sceneGen/contour.ts` (`contourWalls`: *marching squares* pelos centros das casas, sela liga o chão, Douglas–Peucker 0,25, corte na moldura por Liang–Barsky; fora da moldura as casas copiam a da borda, então chão encostado na moldura fica aberto) e `cave.ts` (`generateCave`: salão principal raio 5,5/8/8, outros 3–4/3–6/4–7 a 0,9 × soma dos raios, árvore mínima + 1 laço a cada 4, passagens raio 1,1 ou 1,5 desviadas pelo ruído, 2 casas de rocha junto da moldura, boca raio 1,8 do salão mais perto de um lado, limpeza em 2 passadas, só o pedaço ligado ao maior quadrado aberto; poças pelo ruído com corte 0,8/0,7/0,62 por *Água*). Escada de mão (`ladder`, madeira, sobe) na casa seca mais longe da arena em passos (`stepDistances` em `grid.ts`) com 5 × 5 seco em volta. Pintura do chão: terra escura + retrato em retângulos, e depois `fitToWalls` acerta a beira pelas paredes (o dono viu o piso passando das diagonais: a casa é quadrada, a parede corta a quina). Cada ponto fino perto de parede vê de qual centro de casa (3 × 3) se alcança em linha reta sem tocar parede; repinta só o lado errado (~170 a 350 pontos por cena). Custa ~0,1 s na geração grande (0,12 → 0,23 s), só no `"full"`. Bordas macias na Tarefa 5. Números (5 sementes, nível 0/2): paredes pequena 28–44, média 41–89, grande 83–150 (teto 420); arena ≥ 8 em todos; prévia ≤ 7 ms. Já aparece no *Tipo* da janela, mas **sem luz nem enfeites** (`indoor`, fica escura: Tarefa 5). Fotos `.dev/fotos/b35-caverna-media-boca.png` e `-grande-escada.png` (tiradas com a cena clara, só para ver o contorno).
    - **Pedido do dono (2026-12-16):** a caverna parece masmorra (só parede, chão liso fora). Entra na Tarefa 5: relevo de escarpa fora das paredes, subindo com a distância (a parede vira o pé do paredão); foto de perto para aprovar antes do resto. Também a prévia recortar o chão pelo contorno.
    - **Relevo em volta feito e aprovado (2026-12-16):** `raiseRock` em `cave.ts` (distância Felzenszwalb ao chão em pontos finos; patamares de escarpa em 0,7 / 3,4 / 6,8 casas, cada um com ruído próprio, até 1,6), escrito direto nos bytes do relevo; `GeneratedScene.relief` (vazio na prévia e na masmorra), servidor grava em `stored.relief`. A 1ª tentativa (1,3 / 3,6 / 6,2, ruído igual) deixava faixa de terra entre parede e paredão e anéis paralelos. Fotos `.dev/fotos/b35-caverna-relevo-2*.png`.
    - **Pedido do dono:** água de caverna (mais escura, margem de pedra) virou a Tarefa 5a, antes da luz.
    - **Tarefa 5a feita e aprovada (2026-12-16), opção 2 do dono (sem terreno novo):** um 13º terreno pediria a 4ª textura de pesos no chão inteiro (os 12 enchem 3 RGBA). Lago e rio ganham margem de pedra onde o chão em volta é pedra, pedra clara ou relevo alto (campo `rock` em `waterField`, `shared/src/water.ts`; 4º canal da textura `river`; `rockBankAt` em `waterShader.ts`), e ficam quase pretos em cena fechada (`uIndoor` só na superfície; mar intocado). O Worker da água agora recebe o relevo sempre que há água (antes, só com mar). Testes em `server/test/water.test.ts` (margem de pedra em pedra, pedra clara e relevo; nada na grama; nada no mar). Cena `rpgDev.cena("agua-caverna")`; fotos `.dev/fotos/b35-agua-{dia,fechada}-{antes,depois}.png`. Medido no notebook (`docs/desempenho/2026-12-16-b35-agua-caverna.json`): `pan` p95 17,1–17,4 ms, `firstWater` 17,1 ms, sem piora.
    - **Defeito do B-39 achado e corrigido no caminho:** tocha sem objeto por perto não acendia (o `renderLight` em `lightPass.ts` ficava com o programa `torchShade` ativo e mandava os uniforms da tocha para ele; o console enchia de `location is not from the associated program`). A masmorra escapava porque toda arandela tem objeto perto. Uma linha (`useProgram(this.torch.program)` depois de preparar o `torchShade`). Nunca saiu em versão.
    - **Próximo:** Tarefa 5: relevo em volta (feito), fogueira e tochas de vara (`lightCoverage`), enfeites (`placeCluster`), bordas macias do chão e da água, medição (caverna grande e masmorra grande *Por cima*).
    - **Tarefa 5 dividida em 5.1 luz · 5.2 enfeites · 5.3 bordas macias e prévia recortada · 5.4 tela, medição e docs** (a janela já tinha a caverna e as linhas).
    - **5.1 feita (luz):** `lightCave` em `cave.ts`: fogueira na casa seca mais perto do meio da arena, outra no salão sorteado (*Salões* ≥ 1, o seguinte se o meio não serve), depois tochas de vara (`stick`) na casa mais longe de toda luz em passos (ou a que serve mais perto dela), até nenhuma casa ficar a mais de 9 passos. Luz sempre no centro de casa seca, fora da parede (`WALL_CLEARANCE.torch`) e a 1 casa da escada. `stepDistances` (`grid.ts`) aceita várias origens. Sorteio só no fim da planta (paredes e chão não mudaram). Números (5 sementes + 1234): pequena 3–5 luzes, média 7–14, grande 14–24 (teto 40). Teste novo: fogueira na arena, 2ª fogueira, validação, chão seco, fora da parede, ≤ 9 passos. Ainda não visto na tela.
    - **5.2 feita (enfeites):** `placeCluster` em `placement.ts` (grupo de N do mesmo tipo em volta de um centro, 3 tentativas por objeto) e `decorateCave` em `cave.ts`: grupos a cada 100 casas de chão por *Enfeites* (2/4/7), sorteados pela tabela `CAVE_CLUTTER` (cogumelos 3–6 junto da água ou da rocha; pedras; pedregulhos e entulho junto da rocha; ossos; esqueleto; fogueira apagada). Só em chão seco (o placer recebe a grade seca), com as luzes (fogueira 0,6, vara 0,3) e os dois pontos da escada como obstáculos. Números: grande no máximo 140–182 objetos (masmorra grande: 133), pequena 5–32. Teste novo: validação, só tipos de caverna, chão seco, fora da parede, longe de luz e escada, sem encavalar, nível 2 > nível 0 > 0.
    - **Prévia mais rápida:** com a luz da 5.1 a prévia grande foi a ~25 ms (aquecida), quase tudo em `stepDistances` refeito a cada tocha. Agora as distâncias até a luz se atualizam só a partir da tocha nova (`spreadLight`) e a casa que serve mais perto sai de uma busca em largura que para na primeira (`nearestFittingStep`): ~10 ms. As tochas de algumas sementes mudaram de casa (desempate pela busca, não mais pela leitura). `stepDistances` voltou a ter uma origem só.
    - **5.3 feita (bordas macias e prévia):** em vez das "manchas por pincel nas divisas" do plano (o pincel ponto a ponto é caro), `paintCaveGround` escreve os bytes do terreno ponto fino a ponto fino: terra escura fora do chão; no chão, água e pedra clara pelos **mesmos ruídos** do retrato (`waterValue`, `toneValue`, lidos no ponto, centro da casa = coordenada da casa no ruído) com uma faixa de mistura linear (`WATER_BLEND` 0,05, `TONE_BLEND` 0,04 em valor de ruído; ~19% dos pontos de chão misturados). Água ≥ metade exatamente onde o retrato diz poça (é onde o motor desenha a superfície). `fitToWalls` continua depois. A pintura usa a semente da tentativa que serviu (`planSeed`; `planNoises`). Completa grande no máximo: 181 ms no servidor. Teste novo: moldura cheia (≥ 250 em todo ponto), água ≥ 128 só nas casas de poça, pedra certa vence no seco, alguma divisa misturada. Prévia (`ScenePreview.tsx`, só `wallStyle: "rock"`): rocha em 3 tons pela distância ao chão (8 vizinhos; 1–3, 4–6, 7+ casas, como os patamares do relevo) e, do lado da rocha de cada parede, uma faixa de 0,65 casa no tom da rocha que tapa a quina cortada. Vista na tela na 5.4.
    - **5.4 feita (tela, medição e docs), 2026-12-16:** caverna nos 3 tamanhos e níveis 0/1/2, semente 1234, vista no mapa (Full HD) e na prévia, com *Variar*: luz cobre tudo, enfeites sem encavalar, divisas e poças curvas, patamares de rocha. **Defeito achado e corrigido na prévia:** as paredes ligam meios de lado de casa, então cada meio passo de diagonal corta a quina de uma casa; quando a casa cortada é de rocha, a quina do lado do chão aparecia como um dente escuro, e a sobra de 0,1 casa de cada casa de rocha (`SEAM_OVERLAP`) virava um ponto escuro no chão vizinho na diagonal. Agora `coverRockCorners` pinta essas quinas com a cor do chão vizinho (0,5 casa, depois de todas as faixas de rocha) e a casa de rocha só passa da borda para o lado que também é rocha. Sobra às vezes um losango pequeno no tom do chão vizinho onde dois tons encostam na parede (aceitável numa prévia chapada). Medição (`docs/desempenho/2026-12-16-b35-caverna.json`, notebook, dev): grande no máximo parado/zoom p95 16,9–17,0 ms, arraste 17,0–17,3 ms, resolução 1, `gl` estável; masmorra não medida de novo (código sem mudança). CHANGELOG e roteiro `docs/testes/2.18.md` atualizados. **Próximo:** Tarefas 6 e 7 (taverna); pendências já anotadas: a janela gera duas vezes ao abrir; ressalva do `Math.hypot`.

### B-36 — Gerador de mundo: mapa de continentes (G) · ideia (falta desenho)
- **Por quê:** "gerar mapa de continentes, gerar mundos, só pra galera poder situar as cenas". É viável: ruído para a altura, nível do mar decide terra e água, depois biomas (neve, floresta, deserto) por altura e umidade, rios descendo para o mar.
- **Perguntas para o desenho:** é uma cena especial (sem grid de combate, em outra escala) ou uma imagem gerada que vira o fundo de uma cena? Recomendado: cena de **mundo** com o mesmo motor do chão (terreno e água já existem) em escala grande, com nomes de lugares que o mestre escreve, e marcadores que levam para as cenas ("a batalha da ponte foi aqui"), ligando com o diário da campanha. Edição depois: pincel de terreno como hoje.
- **Pronto quando:** desenho aprovado; gerador testável no Node (semente).
- **Testes:** unitário (semente repete); em tela; desempenho num mundo grande.
- **Onde mexer:** `shared/src/` (gerador), `water.ts`, `terrain.ts`, diário ([design/diario.md](design/diario.md)); ligado ao B-35 (mesmo jeito de gerar).
- **Notas:** —

### B-37 — Navio: escuna primeiro, galeão depois (G) · ideia (sem prioridade, falta desenho)
- **Por quê:** o dono quer um navio de verdade (escuna, galeão) além dos barcos do B-28. Num navio o convés costuma ser o palco do combate (abordagem), então ele não é só um objeto grande.
- **O que pesa no desenho (levantado em 2026-12-13):**
  - **Tamanho:** escuna 6 a 8 casas, galeão 10 a 14. O objeto assado de hoje (até 600 px) fica borrado nesse tamanho, e assar maior pesa na placa integrada. Caminhos: navio em pedaços (proa, meio e popa, cada um assado) ou um assado maior só para ele. Medir.
  - **Velas:** de pé e de lado, como no barco com vela, cobririam metade do convés e esconderiam os tokens. Padrão para a mesa: velas recolhidas nas vergas (faixas finas), mastros como círculos, convés livre. Velas abertas como opção, para o navio que é só cenário.
  - **Objeto ou chão?** Um convés onde os tokens andam lembra mais o piso sobre a água (tábuas viram píer, B-25) do que um objeto. Decidir antes de codar, provavelmente com ADR.
- **Proposta:** escuna primeiro (dois mastros, convés corrido). O galeão vem depois, reaproveitando o que a escuna provar (castelos de proa e popa elevados, escadas, mais mastros e canhões). Página de teste antes, como no B-28.
- **Pronto quando:** desenho aprovado na página de teste; no app, com o desempenho medido na placa alvo.
- **Testes:** em tela (de perto e de longe, com tokens no convés), desempenho com o navio na cena, servidor se virar ação ou material novo.
- **Onde mexer:** página nova em `docs/design/`, `client/src/map/props/` ou `shared/src/floor.ts` (conforme a decisão objeto ou chão), `GroundRenderer.ts`.
- **Notas:** depois do B-28 (reaproveita o acabamento novo, as texturas de foto e o "de lado" do mastro).

### B-21 — Camadas paradas guardadas em texturas (G) · em espera (fase 1 medida e desfeita em 2026-12-02: não pagou; ver Notas)
- **Por quê:** fase 3 do plano do B-08. Hoje todo desenho completo refaz o chão inteiro na tela (terreno, relevo, pisos, paredes, objetos parados); guardando o que não muda em texturas em blocos, arrastar e dar zoom só movem e escalam essas texturas, e por quadro só se desenha o que anima. É o que deixa a animação continuar durante o gesto (B-09) e a arte mais rica do terreno sair de graça ao mover a tela (B-19).
- **Pronto quando:** desenho aprovado (ADR); arraste e zoom com água animando no notebook dentro da régua de 2026-12-02 (≥ 58 fps, p95 ≤ 17 ms na *Automática*; o PC de mesa saiu da régua, ver B-19); visual parado igual.
- **Testes:** teste de desempenho do app no notebook (arraste, zoom, parado com animação); fotos de antes/depois.
- **Onde mexer:** `client/src/map/ground/GroundRenderer.ts`, `GroundLayer.tsx`; [design/renderizador-chao.md](design/renderizador-chao.md), [design/desempenho.md](design/desempenho.md).
- **Notas:** fase 1 tentada em 2026-12-02 e **desfeita por decisão do dono** (o código não ficou; a cena `rpgDev.cena("terreno")` ficou): só o terreno em blocos presos ao mapa. `shared/src/groundTiles.ts` (degraus de √2 em pixels por casa, faixas de blocos; teste `server/test/groundTiles.test.ts`), `client/src/map/ground/terrainTiles.ts` (blocos de 256 px com borda de 1 px, teto 160, 6 blocos por desenho quando outro degrau cobre o lugar), `drawTerrain` no `GroundRenderer` montando a imagem do terreno com eles; chave `groundDiagnostics.skipTiles` (desenho antigo) e cena `rpgDev.cena("terreno")`. Visual igual (diferença média 0,37 e 0,18 em 255, sem emenda). **Medição A/B** (`docs/desempenho/2026-12-02-b21-fase1-ab.json`, notebook, cena pesada): zoom repetido, antigo p95 17 em 8 de 8; blocos p95 33 em 3 de 8. Arraste igual (p95 17 nos dois). Leitura: na cena pesada cada quadro animado já gasta quase todo o tempo da placa (água, luz, névoa, objetos, cópias), então espalhar os blocos novos depois do zoom empurra esses quadros para 33 ms; o desenho completo do terreno de hoje é um tranco só e cabe; e o arraste já era barato (gesto com menos pixels e o palco andando por CSS). Os blocos não pagam com o terreno de hoje; o gargalo por quadro é o do B-20. Se voltar: desenhar todos os blocos do degrau novo de uma vez (sem espalhar) ainda custa mais que o desenho de hoje (área com sobra e até 1,4× os pixels); só vale quando os passos por quadro (B-20) deixarem folga, ou para animar durante o gesto (B-09).

### B-03 — Instalador com atualização (G) · em espera (custo, desde 2026-11-04)
- **Por quê:** trocar o executável portátil por instalador com atualização automática ou opcional.
- **Pronto quando:** a definir quando sair da espera. Sem certificado pago o Windows mostra aviso; no Mac, sem assinatura, a atualização automática provavelmente não funciona.
- **Testes:** a definir (empacotamento: `npm run package`, checks de executáveis da CI).
- **Onde mexer:** `scripts/package.mjs`, `desktop/`; skill `publicar-versao`; [adr/ADR-18-app-do-mestre-com-electron.md](adr/ADR-18-app-do-mestre-com-electron.md).
- **Notas:** —

### B-04 — Hospedagem sob demanda, sem VPN (G) · em espera (custo)
- **Por quê:** a VPN incomoda, mas dá para jogar. Decisão já tomada: servidor ligado só durante a sessão (umas 5 horas), sem previsão de comercializar; o mestre salva o arquivo no fim e carrega na próxima, como hoje.
- **Pronto quando:** a definir. Antes: comparar máquina paga por hora, planos gratuitos com conexão em tempo real e túnel a partir do PC do mestre, sem instalar nada nos jogadores; medir envio dos mapas e estabilidade contra a VPN; pesquisar preços na hora.
- **Testes:** a definir.
- **Onde mexer:** imagem Docker e chave de mestre já existem ([adr/ADR-13-docker-como-forma-secundaria-de-rodar.md](adr/ADR-13-docker-como-forma-secundaria-de-rodar.md), [adr/ADR-12-chave-de-mestre-como-alternativa-ao.md](adr/ADR-12-chave-de-mestre-como-alternativa-ao.md)).
- **Notas:** junto com isto: permissão de mestre e jogadores escolhida ao criar a sala.

### B-05 — Assinatura dos executáveis (P) · em espera (certificados pagos)
- **Por quê:** tirar o aviso do SmartScreen no Windows e do Gatekeeper no Mac.
- **Pronto quando:** a definir quando houver certificado.
- **Testes:** release na CI com os executáveis assinados.
- **Onde mexer:** workflow de release, `scripts/package.mjs`; skill `publicar-versao`.
- **Notas:** —

## Ideias

(soltas, sem decisão; sobem para a *Fila* quando o dono decidir)

- **Sombra pela luz das tochas decidida por direção** (do B-08): hoje a marcha no mapa de alturas liga por tocha inteira quando há objeto ou token ao alcance; decidindo por intervalo de ângulo e distância visto da tocha, o pixel fora de todos os intervalos pula a marcha. No PC de mesa o mapa das tochas custa 8,3 ms na cena pesada; ganho estimado de ~4 ms nessa cena (~8% do desenho), só em cena noturna com tochas perto de objetos.
