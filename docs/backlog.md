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

### B-28 — Objetos novos: barcos, corpos, armas caídas e restos de batalha (M) · em andamento (feat/ajustes-2.18)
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

### B-29 — Efeitos ao pegar, arrastar e largar o token (M) · ideia (falta desenho)
- **Por quê:** "efeitos nos tokens ao serem movidos, colocados no chão etc." O principal para o dono: mover, arrastar, largar.
- **Proposta para a página de teste:** ao pegar, o token sobe um pouco (sombra maior e afastada, leve aumento); ao arrastar, um rastro curto ou poeira pelo chão de acordo com o terreno (poeira na terra e areia, respingo na água, nada no piso); ao largar, pequeno impacto (sombra volta, poeira em anel, um quique leve). Os outros jogadores veem o token deslizar até a casa nova (já existe `dragFollow.ts`) com o mesmo pouso.
- **Pronto quando:** desenho aprovado em página de teste (ADR-22) e no app, respeitando *Reduzir efeitos*; sem custo visível (medir arrastar token na cena pesada).
- **Testes:** página de teste; em tela, gravação; desempenho, cenário de arrastar token.
- **Onde mexer:** `client/src/map/Token.tsx`, `tokenPose.ts`, `dragFollow.ts`, `useEased.ts`; animações do campo do E24 (SPEC, seção 18).
- **Notas:** —

### B-30 — Efeitos de ataque de um token no outro (G) · ideia (falta desenho)
- **Por quê:** "efeitos de ataques (luz, raios, sei lá)". Decidido: ao rolar o ataque, **escolher o alvo**, e sai o efeito de um token para o outro. O dono pede pensar em todos os casos: ataque em área, errar o golpe etc.
- **Perguntas para a fase de desenho (documento `docs/design/ataques.md`):** como escolher o alvo sem atrapalhar a rolagem de hoje (clicar no token depois de *Rolar ataque*? alvo pelo menu do token?); acerto ou erro: o app não sabe a CA de forma confiável (ADR-06), então o efeito sai ao rolar e o **resultado** é marcado por quem rola ou pelo mestre ("acertou" e "errou" no log, com efeito de bloqueio/desvio), ou o efeito só mostra a trajetória sem dizer se acertou; tipos de efeito (corte, projétil, raio, fogo, gelo, cura…) escolhidos pelo tipo de dano ou por quem rola; vários alvos e área: o efeito de área já existe (E17, E19), então ataque em área sai do conjurador até o centro da área e "explode" nela; névoa de guerra: quem não vê o atacante ou o alvo não vê o efeito.
- **Pronto quando:** documento de desenho aprovado e dividido em fases; cada fase com página de teste (ADR-22).
- **Testes:** a definir no desenho (unitário do alvo e da visibilidade no servidor; página de teste; desempenho).
- **Onde mexer:** `shared/src/events.ts` (`dice:roll` com alvo), `server/src/dice.ts`, `server/src/view.ts`, `client/src/map/effects/`, `map/hits.ts`; [design/efeitos.md](design/efeitos.md).
- **Notas:** —

### B-31 — Hora do dia e clima num controle só (M) · ideia (falta protótipo)
- **Por quê:** hoje clima e iluminação são botões; o dono quer algo mais direto, como "uma roda dinâmica" (scroll do mouse ou outro jeito). Iluminação, para ele, é a **hora do dia**; o clima entra junto.
- **Protótipos a fazer (página de teste, o dono escolhe):** (a) mostrador de relógio: girar o ponteiro (arrastar ou scroll) passa por madrugada, amanhecer, dia, entardecer e noite, com a luz do mapa mudando ao vivo; clima em anel em volta; (b) menu radial que abre no clique (como o menu do token), com hora do dia num lado e clima no outro, scroll ajusta intensidade; (c) faixa deslizante na barra do mapa com o céu desenhado (sol/lua andando) e ícones de clima. Hoje a luz é por passos (`LightId`); passar a contínua é decisão à parte (pesa no desenho? medir).
- **Pronto quando:** protótipo escolhido; no app, mudar hora e clima com no máximo um clique e um gesto.
- **Testes:** página de teste; em tela; desempenho se a luz virar contínua.
- **Onde mexer:** `shared/src/events.ts` (`weather:set`), `server/src/weather.ts`, `client/src/map/ground/sceneLight.ts`, painel de clima; [design/clima.md](design/clima.md), [design/luz.md](design/luz.md). Ligado ao B-32.
- **Notas:** —

### B-32 — Menos botões, menos carga: redesenho dos fluxos (G) · ideia (falta levantamento e protótipos)
- **Por quê:** "temos muitos botões, nosso design é muito quadrado, só botões que executam algo"; "o app como um todo já está bem saturado". Exemplo do que deu certo: clicar no token abre o atalho das ações dele (`map/TokenMenu.tsx`). Quer modernizar os fluxos e diminuir a carga cognitiva; aceita muitas sugestões.
- **Fases:** (1) levantamento tela a tela (mestre e jogador, computador e celular): cada botão, quantas vezes se usa numa sessão real, o que é preparação (antes do jogo) e o que é jogo (durante); (2) comparação com outras mesas virtuais e jogos (menus de contexto, menu radial, paleta de comandos com busca, ferramentas por modo "Preparar" e "Jogar"); (3) protótipos clicáveis em página de teste (ADR-22) para o dono escolher; (4) passar por partes, um painel por vez. Ideias de partida: separar modo *Preparar* (construir o mapa) de modo *Jogar*; menu de contexto também no chão e nos objetos (clicar no mapa vazio = pôr tocha, efeito, ping…); busca de comandos (Ctrl+K) para achar "moldura", "clima" etc.; esconder o raro atrás de "mais".
- **Pronto quando:** fase a fase; o critério da fase 1 é o levantamento aprovado pelo dono.
- **Testes:** fotos de antes/depois por painel; nenhum fluxo perde função (roteiro da versão).
- **Onde mexer:** `client/src/components/` (Shell, GmTabs, painéis), `map/BattleMap.tsx` (barra do mapa); skill `interface`; [design/guia-visual.md](design/guia-visual.md).
- **Notas:** —

### B-33 — Logo autoral (P) · ideia (sem orçamento)
- **Por quê:** viu outra mesa virtual feita com IA com "literalmente o mesmo logo" (dado com a face do 20); o dado parece ser o padrão que os modelos sugerem. Quer algo autoral, **sem pagar ninguém** por ora. "Jamal" é apelido do dono.
- **Caminhos sem custo:** (1) partir do apelido, não do RPG genérico: monograma "J" ou "JT" com elemento da mesa (vela, mapa dobrado, tinteiro, pena), ou um personagem/mascote "Jamal"; (2) o agente desenha 6–8 conceitos em SVG numa página de teste (ADR-22), no tema *Grimório sombrio*, e o dono escolhe e pede variações; o vencedor é refinado à mão no Inkscape (gratuito); (3) pedir a alguém da mesa que desenhe à mão um rascunho e vetorizar. Evitar: dado d20, espada cruzada, escudo com dragão (os genéricos de VTT).
- **Pronto quando:** logo escolhido; aplicado no app (`About.tsx`, tela de entrada), ícone do executável (`desktop/`), favicon e README.
- **Testes:** em tela; ícone do executável conferido nos três sistemas (CI).
- **Onde mexer:** `client/src/components/About.tsx`, `client/index.html`, ícones do `desktop/` e `scripts/package.mjs`; skill `publicar-versao` (ícones do pacote).
- **Notas:** —

### B-34 — Tutorial guiado para mestre e jogador (G) · ideia (falta desenho)
- **Por quê:** ajudar quem chega. Para os dois papéis (o do mestre é maior). Fica num botão, mas tem que ser fácil de achar como começar; pode ser uma aba como as *Configurações*.
- **Proposta:** aba *Tutoriais* (ao lado de *Configurações*) com trilhas curtas e independentes ("Montar a primeira cena", "Conduzir um combate", "Pintar o mapa", "Salvar e continuar outro dia"; para o jogador: "Criar o personagem", "Mover e rolar"); cada trilha destaca o lugar da tela passo a passo e espera a pessoa fazer a ação; na primeira entrada, um aviso discreto oferece o tutorial uma vez. Trilhas do mestre podem montar uma cena de exemplo para mexer sem estragar a mesa (cena à parte, apagada no fim).
- **Pronto quando:** desenho aprovado (quais trilhas, onde fica o botão); depois do B-32, para não ensinar telas que vão mudar.
- **Testes:** em tela, cada trilha do começo ao fim; i18n nas três línguas.
- **Onde mexer:** `client/src/components/Settings.tsx` (modelo da aba), i18n; skill `interface`.
- **Notas:** depende do B-32 (fazer depois).

### B-35 — Gerador de mapa de cena: masmorra e ao ar livre (G) · ideia (falta desenho)
- **Por quê:** gerar um mapa pronto a partir de poucas escolhas, que vira um mapa normal editável depois.
- **Proposta:** escolhas: tipo (masmorra, caverna, floresta, campo com rio, costa), tamanho, densidade ("mais água", "mais árvores", "mais salas"), semente (para repetir ou *Variar*). Masmorra: salas e corredores com paredes, portas, piso e tochas; ao ar livre: terreno, relevo, água, árvores e pedras. Tudo com as ferramentas que já existem (terreno, relevo, piso, paredes, objetos), então depois se edita como um mapa pintado à mão; gerar é uma ação só (um desfazer).
- **Pronto quando:** desenho aprovado; geração no servidor ou no shared (testável no Node, mesma semente = mesmo mapa).
- **Testes:** unitário (semente repete, mapa conectado: toda sala alcançável), em tela, desempenho da cena gerada.
- **Onde mexer:** `shared/src/` (gerador novo), `server/src/actions/` (ação de gerar), `terrain.ts`, `relief.ts`, `floor.ts`, `wall*.ts`.
- **Notas:** —

### B-36 — Gerador de mundo: mapa de continentes (G) · ideia (falta desenho)
- **Por quê:** "gerar mapa de continentes, gerar mundos, só pra galera poder situar as cenas". É viável: ruído para a altura, nível do mar decide terra e água, depois biomas (neve, floresta, deserto) por altura e umidade, rios descendo para o mar.
- **Perguntas para o desenho:** é uma cena especial (sem grid de combate, em outra escala) ou uma imagem gerada que vira o fundo de uma cena? Recomendado: cena de **mundo** com o mesmo motor do chão (terreno e água já existem) em escala grande, com nomes de lugares que o mestre escreve, e marcadores que levam para as cenas ("a batalha da ponte foi aqui"), ligando com o diário da campanha. Edição depois: pincel de terreno como hoje.
- **Pronto quando:** desenho aprovado; gerador testável no Node (semente).
- **Testes:** unitário (semente repete); em tela; desempenho num mundo grande.
- **Onde mexer:** `shared/src/` (gerador), `water.ts`, `terrain.ts`, diário ([design/diario.md](design/diario.md)); ligado ao B-35 (mesmo jeito de gerar).
- **Notas:** —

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
