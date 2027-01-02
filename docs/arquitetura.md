# Arquitetura (para agentes)

Mapa denso do código para achar onde mexer sem ler tudo. Regras e definição de pronto: `CLAUDE.md`. Passo a passo de cada assunto: `.claude/skills/`. Decisões: [adr/](adr/README.md). Desenho de cada assunto: `docs/design/<assunto>.md`.

## Fluxo de uma ação

| Etapa | Onde |
|---|---|
| Contrato (nome, payload, limites) | `shared/src/events.ts` (`ActionPayloads`, `LIMITS`, eventos servidor↔cliente) |
| Tipos do jogo | `shared/src/types.ts` (`GameState`, `ClientState`, combatentes, mapa, clima…) |
| Chamada no client | `act(nome, payload)` em `client/src/actions.ts` (ack com `ActionResult`) |
| Despacho no servidor | `runAction` em `server/src/app.ts` confere quem é e chama `applyAction` (`actions/apply.ts`, o mesmo do MCP): acha o handler, roda, conta a alteração (`revision`, ADR-20); o envio do estado sai junto com a rajada (`broadcastQueue.soon`, B-70) e a resposta da ação depois dele |
| Handler | `server/src/actions/<assunto>.ts`, registrado em `actions/index.ts`; validação em `server/src/validate.ts`; recusa com `fail()` |
| Estado | `server/src/store.ts` (`Store`: jogo, jogadores, som, contadores) |
| Envio filtrado por papel | `viewFor` em `server/src/view.ts` → `state:full` (ADR-05); terreno, relevo e piso vão em eventos próprios (`terrain`, `relief`, `floors`) só com os pedaços que mudaram, para quem vê o andar (`storeyCast.ts`) |
| Estado no client | `client/src/store.ts` (Zustand `useApp`; `shareEqual` em `shared/src/shareState.ts` mantém o que não mudou) |
| Arquivo de sessão | `server/src/session-file.ts` (exportar/importar; guarda em `server/test/save-guard.test.ts`) |

## Servidor (`server/src/`)

| Arquivo | Papel |
|---|---|
| `index.ts` → `start.ts` | Linha de comando; `startServer()` é o único jeito de subir (CLI, Docker, Electron) |
| `config.ts` | Opções (`--dev`, porta, `GM_KEY`, `PUBLIC_URLS`…) e `HELP` |
| `app.ts` | Express + Socket.IO: entrada na sessão, ações, salvar/carregar, régua, ping, sons, rota de foto do dev |
| `net.ts` | Quem é mestre (loopback ou chave, ADR-09/12) e endereços de convite |
| `sessionRoute.ts` | Carregar a sessão por HTTP (`POST /sessao`), só o mestre, e o limite do arquivo ao salvar |
| `origin.ts` | De que endereço veio a página: recusa a de outro site e diz se a mesa foi aberta por `localhost` (ADR-09) |
| `actions/groups.ts` | Ações em lote (B-86): conferem todos e só então aplicam; reaproveitam as funções das ações de um só |
| `view.ts` | Filtro por papel (jogador não recebe vida de mob, magias alheias, `host`, nem o `secret` do item não identificado) |
| `sight.ts` | Visão dos personagens (casas vistas, explorado, visto por último) |
| `storey.ts`, `actions/storeys.ts` | Os andares da cena (B-88): único caminho do servidor até o mapa, as peças e a névoa. `storeyOf` dá o andar que a pessoa vê, `pieceStorey` o de uma peça, `homeOf` o de um combatente; `putAt` põe alguém numa casa. As ações montam os andares e escolhem qual ver |
| `actions/storeyMoves.ts` | Troca alguém de andar, com os efeitos que andam com ele: usada pelo *Levar* (`group:storey`) e pela escada (`stair:use`) |
| `screenStorey.ts` | O andar que os telões mostram: o de quem está na vez, ou o que tem mais personagens. Roda antes de cada envio |
| `storeyCast.ts` | O que sai por fora do estado e é de um andar: imagem, terreno, relevo, piso, régua, área e ping. Guarda o que cada conexão tem na tela |
| `turnClock.ts` | Relógio da vez dos jogadores (B-96): acertado antes de cada envio do estado |
| `dice.ts`, `combat.ts`, `loot.ts`, `tables.ts`, `weather.ts`, `hits.ts` | Regras de registro de cada assunto (rolagem no servidor, ADR-07) |
| `moments.ts` | Momentos da sessão (combate, queda, 20 e 1 naturais, tesouro, descanso) para o resumo no diário (B-95, `docs/design/resumo-da-sessao.md`); o texto é montado em `client/src/recap.ts` |
| `actions/sceneFiles.ts`, `actions/kits.ts` | Biblioteca de cenas (B-89, `docs/design/biblioteca-de-cenas.md`): a cópia limpa de uma cena (duplicar, baixar, abrir) e os conjuntos; as regras das peças estão em `shared/src/sceneKit.ts` |
| `mcp/` | MCP para montar cenas com a IA do mestre (ADR-29, `docs/design/mcp.md`): `control.ts` (liga, desliga e troca a chave), `memory.ts` (a chave na pasta do app), `plugin.ts` (plugin do Claude Code, gravado na mesma pasta), `listener.ts` (porta local e quem entra), `preview.ts` (prévia na conversa e link), `photo.ts` (foto do mapa, pedida à página do mestre), `tools.ts` (ferramentas), `scenes.ts` (criar cena), `editTools.ts` (ferramentas que mudam a cena), `edit.ts` (levar a mudança à cena e desfazer), `shapes.ts`, `paint.ts`, `building.ts`, `pieces.ts` e `remove.ts` (formas, pintura, construções, pôr e tirar peças), `draft.ts` (ações numa cópia da cena), `guide.ts` (roteiro e catálogo), `summary.ts` e `plan.ts` (o que a IA vê) |
| `mcpb/` | Extensão do Claude Desktop: `bridge.ts` (ponte entre ele e a porta local) e `pack.ts` (gera o `.mcpb` no build) |

## Client (`client/src/`)

| Onde | Papel |
|---|---|
| `main.tsx`, `App.tsx` | Entrada; `?bench` liga `window.rpgBench`; em dev, `window.rpgDev` (`dev/devTools.ts`) |
| `components/open/`, `open.css`, `screenLayout.ts` | *Mapa aberto* (ADR-32): `OpenShell` (a tela), `OpenDrawer` (gaveta e abas do topo), `Pennants` (estandartes), `ActionBar` (barra de quem age), `LastLines`, `openView.ts` (o que está aberto) |
| `components/shellParts.tsx` | O que as duas disposições dividem: barra do topo, janelas e painéis memorizados |
| `components/Shell.tsx`, `MobileShell.tsx`, `GmTabs.tsx`, `gmLayout.ts`, `gmMode.ts` | Layout do mestre (colunas, modos Preparar e Jogar, abas) e do jogador no celular; `gmLayout.ts` diz o modo e a aba de cada painel; `gmMode.ts` guarda o modo e leva até um painel (`openGmPanel`) |
| `tour/` | Tutorial guiado (B-34): `trailList.ts` (trilhas como dado: lugar, texto, condição; o teste `tour.test.ts` importa), `runTrail.ts` (store, condições, cena de exemplo e limpeza), `TourLayer.tsx` (recorte, caixa do passo, botão do topo, janela e aviso da primeira vez). Lugar destacado = `data-panel` do `Panel` ou `data-tour` no elemento |
| `components/BuildPanel.tsx` | Barra *Construir* na borda esquerda do mapa (`BuildDock`) e a placa de opções; o martelo do *Jogar* fica em `BattleMap` (`BuildHammer`) |
| `components/*Panel.tsx`, `Settings.tsx` | Painéis laterais (sempre `Panel`) e configurações (`DeviceSettings` = preferências do aparelho em `store.ts`) |
| `i18n/` | `pt-BR.ts` (fonte), `en.ts`, `es.ts`, `serverText.ts` (tradução dos textos do servidor) |
| `map/BattleMap.tsx` | Palco Konva: visão (zoom e arraste no palco, ADR-21), ferramentas, tokens, camadas de saída do chão, sobreposições |
| `map/storeys/` | Andares na tela do mestre (B-88): `StoreyPicker.tsx` (a lista no canto), `storeyList.ts` (o que ela mostra e o clima do andar fechado, sem tela), `storeyActions.ts`, `usePickerHeight.ts` (abre espaço para a lista, também nos avisos do rodapé), `StoreySubmenu.tsx` (*Levar ao andar…*), `StoreySwitch.tsx` (a lista curta do jogador com aliados em dois andares); no telão, o nome do andar e o véu da troca são `bigscreen/ScreenStorey.tsx`; o destino da escada fica em `map/stair/` (`StairDestination.tsx`, `stairArrival.ts`), com o botão de subir e descer do jogador (`StairCard.tsx`); o andar de quem está em outro, nas listas, é `components/StoreyTag.tsx`; o contorno do andar de baixo é `StoreyGhost.tsx`, pintado aos poucos por `ghostSheets.ts` |
| `map/heldSteps.ts`, `map/arrowSteps.ts`, `map/useTokenWalk.ts` | Andar com as setas (B-82, B-85): decide os passos (um por vez, no ritmo do deslize; duas setas juntas, na diagonal), a casa de cada seta e a ligação com o mapa |
| `map/groupSelection.ts`, `map/lasso.ts` | Seleção múltipla (B-86): regras sem tela (quem entra, principal, quem o laço toca) e o gesto do laço, desenhado direto no Konva; o grupo é `groupIds` no `store.ts` |
| `map/groupDrag.ts`, `map/tokenHandles.ts` | Arraste do grupo (B-86): quem anda junto, casas previstas e o fio em linha reta, sem tela; os companheiros são movidos direto nos nós do Konva, sem redesenhar o React por quadro (`followers` em `map/dragFollow.ts`) |
| `map/groupActions.ts`, `map/GroupMenu.tsx`, `components/GroupActions.tsx` | Agir no grupo (B-86): regras sem tela (quem pode, ocultar ou revelar, condições), o menu do botão direito e as ações do painel; o que chama o servidor fica em `commands.ts`, para painel, menu, teclas e Ctrl+K |
| `map/kits/`, `components/KitsPanel.tsx`, `sceneFiles.ts`, `kitFiles.ts` | Conjuntos no mapa (B-89): passos (`kitTool.ts`), lista (`KitCard.tsx`, `kitRows.ts`), silhueta (`KitOnMap.tsx`, `kitPicture.ts`), painel e arquivos |
| `components/SpellCatalogWindow.tsx`, `spellSearch.ts` | Catálogo de magias (B-90, `docs/design/catalogo-magias.md`): a janela e a busca, sem tela; `spellActions.ts` abre a ferramenta Área e põe a concentração. No servidor, `catalog/srd51.ts` tem os dados e `actions/magic.ts`, a cópia para a ficha. O arquivo de dados serve também aos itens |
| `components/ItemCatalogWindow.tsx`, `components/CatalogWindow.tsx`, `itemSearch.ts`, `itemFacts.ts` | Catálogo de itens (B-100, `docs/design/catalogo-itens.md`): a janela, a moldura comum com o de magias, a busca e os textos curtos (peso, preço, CA), sem tela. `catalogs.ts` pede as listas uma vez por página, para as janelas e para o Ctrl+K. No servidor, a cópia para a ficha está em `actions/sheet.ts` (`item:addFromCatalog`). Nos baús: `components/ChestCatalog.tsx` abre a parte comum (`ItemCatalog`) por cima do editor, e `lootRows.ts` lê, junta e grava as linhas dele, sem tela. Mágicos: `shared/src/itemVersions.ts` monta a versão escolhida, no servidor e na janela; dados e textos saem de `scripts/srd51/items.mjs` (nomes em `magic-names.mjs`, correções da fonte em `magic-source.mjs`, textos em `items/magic-NN.mjs`), que para se faltar tradução |
| `map/zones/` | Zonas com gatilho (B-93, `docs/design/zonas-com-gatilho.md`): o modo e o gesto (`zoneTool.ts`), as contas das casas (`zoneCells.ts`), o desenho e a etiqueta (`ZonesOnMap.tsx`), o cartão de editar (`ZoneCard.tsx`) e o de quem entrou (`ZoneAlerts.tsx`). No servidor, `zones.ts` percebe a entrada e `actions/zones.ts` tem as ações |
| `bigscreen/` | Modo telão (B-94, `docs/design/telao.md`): a tela (`BigScreen.tsx`, `BigScreenCard.tsx`), a câmera sozinha (`camera.ts`, contas; `useAutoCamera.ts`, movimento), a abertura pela mesa (`openBigScreen.ts`) e o endereço (`bigScreenMode.ts`). No servidor, `screen:join` (`app.ts`) e `store.screens` |
| `map/TokenTrail.tsx`, `map/trailArt.ts` | Rastro do arraste e plaquinha do contador (B-85); o cálculo do caminho está em `shared/src/moveTrail.ts` |
| `map/ground/GroundLayer.tsx` | Liga o React ao renderizador: Workers, laço de animação (~30 fps), resolução dinâmica, quando redesenhar |
| `map/ground/GroundRenderer.ts` | Renderizador WebGL2 do chão (ADR-19), num `OffscreenCanvas`: todos os passes, cada saída numa textura |
| `photo/`, `map/stagePhoto.ts` | Foto de uma cena para a IA (B-69): `photographer.ts` atende o pedido do servidor e abre o app num quadro invisível (`?janela=foto`), que desenha em `PhotoWindow.tsx`; `keepDrawing.ts` mantém os quadros com a janela coberta. `stagePhoto.ts` junta as telas do mapa numa imagem (também do `rpgDev.foto`) |
| `map/ground/groundBands.ts` | Saídas em 7 blocos montados na placa e apresentados sem cópia em telas `bitmaprenderer` entre as camadas Konva (ADR-24, `docs/design/saidas.md`) |
| `map/ground/groundOutputs.ts` | Store do chão que o resto do mapa lê (`drawnView`, `panning`, `resolution`, ícones e amostras feitos pela placa) |
| `map/iconWarmup.ts`, `map/iconCache.ts` | Imagens da barra Construir (amostras e ícones de objetos e tochas): preparadas em segundo plano ao entrar (`idleQueue.ts`) e guardadas no `IndexedDB` por versão do app (B-23), com as miniaturas das casas (`house/houseThumb.ts`). Enquanto o painel aberto espera imagens, só as dele andam: a placa não entrega imagem enquanto compila. A ordem dos programas é a de `ground/compileQueue.ts` |
| `map/ground/compileQueue.ts`, `map/SceneLoading.tsx` | Ordem em que os programas da placa compilam (B-81): a cena na tela, depois as amostras do painel aberto (as duas em paralelo, até 6), por último o preparo, um por vez. `SceneLoading` avisa no mapa enquanto falta algo da cena (`sceneLoading` em `groundOutputs.ts`) |
| `map/world/` | Mapa do mundo (B-36, ADR-27), só na janela *Mapa do mundo* (`components/WorldMapWindow.tsx`), fora das cenas: `WorldImages.tsx` (as duas imagens no Konva), `worldSheet.ts` (desenha uma folha em passos curtos), `worldGround.ts` (terra em WebGL2), `worldInk.ts` (montanhas, mata e lugares, no `worldWorker.ts`), `worldLabels.ts` (nomes); edição: `useWorldEdit.ts` (mudanças, envio e *Desfazer*), `worldItems.ts` (regras sem tela), `itemPicture.ts` (o que está sendo arrastado), `WorldPins.tsx` (marcadores). O mapa do mestre entra em `worldClient.ts` (abre a imagem) e `worldSheet.ts`. A tela fica em `components/WorldEditor.tsx` e `WorldItemCard.tsx` |
| `map/ground/gpuName.ts` | Pede a placa forte (`powerPreference`) e guarda o nome da placa que desenha |
| `map/props/` | Objetos: formas (`propShapes.ts`), material e luz (`propShader.ts`), atlas e desenho (`propPass.ts`) |
| `map/ship/` | Navios (ADR-26, `docs/design/navio.md`): medidas e faixas do preparo (`shipLayout.ts`), formas geradas das páginas aprovadas (`shipShapes.ts`, `galleonShapes.ts`), material (`shipShader.ts`), desenho (`shipPass.ts`), a versão sem WebGL 2 (`ShipLayer.tsx`) e a ferramenta (`shipTool.ts`, `ShipEditLayer.tsx`, `ShipOptions.tsx`) |
| `map/house/` | Casas de telhado (ADR-28, `docs/design/gerador.md`): medidas, memória e chaves do preparo (`houseLayout.ts`), formas geradas da página aprovada (`houseShapes.ts`, por `docs/design/telhados-gerar.cjs`), programas (`houseShader.ts`), desenho (`housePass.ts`), a versão sem WebGL 2 (`HouseLayer.tsx`) e a ferramenta (`houseTool.ts`, `HouseEditLayer.tsx`, `HouseOptions.tsx`) |
| `map/weather/`, `map/effects/` | Clima e efeitos de área na placa |
| `bench/`, `components/PerformanceTest.tsx` | Teste de desempenho (`?bench`, e no app do mestre em *Configurações → Este dispositivo*); medições em `docs/desempenho/` |

## Ordem do desenho do chão (`GroundRenderer.render`)

1. Se mudou a visão ou algo do chão: terreno → pisos → relevo → casco dos navios, casas de telhado, pontes e escadas (com a máscara do tabuleiro e do casco) em texturas do tamanho da tela.
2. Água: `bakeView` (barranco e fundo, só quando a visão ou a água mudam).
3. Composição: terreno → água animada → pisos → relevo → espuma dos navios → navios/pontes/escadas → poeira das dunas → `groundImage`.
4. Saídas separadas, cada uma numa textura: paredes, objetos (de baixo e de cima, os de baixo apagados sob o tabuleiro), efeitos, clima (chão, ar, brilho), luz (sombra do sol desfocada, tochas, alturas; multiplica), névoa, moldura.
5. Blocos (`groundBands.ts`, ADR-24): as saídas em sequência no palco se juntam em 7 blocos (chão com grid e efeitos; paredes, objetos de baixo e tochas; véu da névoa; fumaça; copas, clima no ar e moldura; luz; brilho), apresentados por `transferToImageBitmap`. Entre os blocos ficam as camadas Konva (desenhos, baús, tokens). Sem WebGL 2, o caminho antigo.

Workers: `waterWorker.ts` (campo da água: distância, costa, mar aberto; `shared/src/water.ts`; e as cachoeiras, `waterfall.ts`) e `reliefWorker.ts` (altura do relevo por pedaço, já empacotada; `shared/src/relief.ts`).

## Shared (`shared/src/`)

Código usado pelos dois lados e testável no Node: `water.ts` (campo da água), `waterfall.ts` (onde a água cai de um penhasco: mapa e MCP), `terrain.ts`, `relief.ts`, `floor.ts`, `bridge.ts`, `ship.ts`, `house.ts`, `stair.ts`, `fog.ts`, `sightVolume.ts` (casas de telhado e objetos que tapam a visão), `light.ts` (sombras e polígonos de luz), `wall*.ts` (paredes, encaixe e emendas), `grid*.ts` (quadrado e hex), `frame.ts` (moldura), `wind.ts` (vento e vigia de aparelho lento), `resolution.ts` (resolução dinâmica e qualidade), `uvtt.ts` (importar Dungeondraft), `sheetFile.ts` (fichas), `sceneGen/` (gerador de cena), `worldGen/` e `world.ts` (gerador e dados do mundo, ADR-27).

## Onde medir e conferir

| O quê | Como |
|---|---|
| Regra do servidor ou do shared | `server/test/*.test.ts` (`useServer()`, `act`, `stateWhere`; `client("10.x.x.x")` = jogador) |
| Tela | `rpgDev.cena(...)` + `rpgDev.foto(...)` (skill `teste-visual`) |
| Desenho novo | página de teste em `docs/design/*-teste.html`, `npm run paginas` (ADR-22) |
| Desempenho | `rpgBench.run([cenários])`, metas e leitura na skill `desempenho`; histórico em `docs/desempenho/` |
| Roteiro do dono antes de lançar | `docs/testes/<versão>.md` |
