# Pendências pequenas

Defeitos e acabamentos achados nas revisões de cada entrega e deixados para depois (nenhum quebra o uso). Cada um tem a área e onde mexer. Ao corrigir, apague a linha (ou marque `[x]`) no mesmo PR. Trabalho maior vai para o [backlog](backlog.md).

Os roteiros de teste do dono, por versão, ficam em [testes/](testes/): [2.17](testes/2.17.md), [2.16](testes/2.16.md), [2.14 e 2.15](testes/2.14-2.15.md). Versão nova: `docs/testes/<versão>.md` e cada entrega acrescenta lá o que testar.

### Desempenho e estabilidade ([docs/design/desempenho.md](design/desempenho.md))
- [ ] **Primeiro zoom depois de abrir a cena:** agora um quadro de ~130–150 ms (era 350–450), só na primeira vez. Medido com os quadros longos do navegador: cai uns 400 ms depois da última rodinha (o desenho completo na escala nova) e não tem script nenhum acima de 5 ms; é o navegador compondo as telas. Sobra para um perfil do navegador no app instalado.
- [ ] **Zoom mais leve (feito):** no gesto, aproximar mexe só no palco do Konva (a visão vai ao React 120 ms depois da última rodinha); afastar vai ao React a cada 2 passos (cabe na folga de 1,4× que o chão pinta). Repetido na cena pesada: piores 5% em 17–33 ms (antes 50 na mesma sessão). Conferir: aproximar e afastar rápido e devagar, com a rodinha e com os botões, sem pedaço preto nas bordas; WASD e arrastar logo depois do zoom sem pulo.
- [ ] **Pintar água várias vezes seguidas (melhorado):** a causa era outra: riscar ou desfazer a correnteza redesenhava todos os painéis laterais (as correntezas não estavam na lista do que é só do mapa). Agora os 50 traços dão piores 5% em 50 ms (eram 117). O que sobra é o redesenho do mapa no React, que em desenvolvimento roda duas vezes; conferir no app instalado.
- [ ] **Tempo da névoa errado no diagnóstico (achado no B-63):** com `groundDiagnostics.passTimes` ligado, o desenho só da névoa (`GroundRenderer.renderFog`, a fumaça andando sem refazer o chão) termina sem `pass(null)`: o passo `fogTint` fica aberto e soma o tempo até o próximo desenho (deu ~24 ms por quadro; medido com a placa sincronizada, o véu leva ~2 ms). Fechar o passo no fim do `renderFog` (e do `renderEffects`/`renderWeather`, se tiverem o mesmo jeito).
- [ ] **Zoom de perto na cena pesada com mar abaixo da régua (achado no B-37, 2026-12-23):** 48 a 54 fps no notebook, na *Automática*, com ou sem navio (`docs/desempenho/2026-12-23-b37-navios-automatica.json`). Na mesma medição, com a página recém-aberta, a cena pesada travou uma vez por 5,4 s; o suspeito, não confirmado, é o primeiro desenho do relevo (item em *Pontes e píer*).
- [ ] **Arrastar aliado com névoa perde quadros de vez em quando (achado no B-77, 2026-12-23):** na cidade grande, de dia, de 2 a 26 quadros acima de 25 ms por ida e volta, variando de uma rodada para outra na mesma cena. Já era assim antes do B-77 (`docs/desempenho/2026-12-23-b77-telhado.json`). Causa não procurada; na maioria não há script longo no quadro.
- [ ] **Pausa com um token na mão o deixa fora da casa (achado no B-86, 2026-12-27):** o `dragend` se perde quando `draggable` desliga no meio do arraste. O grupo já volta para o lugar; falta valer para um só: no efeito de `[draggable]` de `client/src/map/Token.tsx`, sair só se `dragStart.current` for nulo.
- [ ] **Movimento recusado volta para a casa antiga (achado no B-86, 2026-12-27):** se outra pessoa moveu o token durante o arraste, a recusa o desenha na casa de onde saiu, não na atual. Em `handleDragEnd` (`Token.tsx`), usar a posição do estado (`statePoint`), como o grupo já faz.
- [ ] **Teste de desempenho:** editar arquivos de `client/src/bench/` ou de `shared/` no meio de uma medição recarrega a página ou reinicia o servidor de dev e a cena de teste fica para trás (apagar no painel de cenas).
- [ ] **Enquadrar pelo teste não acha o botão em tela larga (achado no B-09):** `fitMap()` (`client/src/bench/bench.ts`) e `rpgDev.ajustar()` (`client/src/dev/devTools.ts`) procuram `button[aria-label="Enquadrar o mapa inteiro"]`, mas a 1600 px a barra do mapa mostra o botão com o texto *Ajustar* (`map.fitShort`), sem esse rótulo: nada acontece e a cena fica no zoom anterior (no `diagnose`, a parte do pincel de relevo "com o mapa enquadrado" roda no zoom alto do rio). Pôr o mesmo `aria-label` nas duas formas do botão (`BattleMap.tsx`, ~2800).
- [ ] **Mudar a moldura dá um quadro de 170–220 ms (achado no B-26):** ligar, desligar ou trocar o desenho da moldura (`battle:grid`) para o mapa um instante no notebook, em dev; o script do quadro é a mensagem do socket (o estado novo redesenha o mapa no mesmo quadro). Não é a placa (nenhuma chamada WebGL acima de 2 ms). Medir no app instalado (o React de dev desenha duas vezes) antes de mexer.
- [ ] **Comentário velho (achado na revisão de documentação de 2026-12-09):** o de `panning` em `client/src/map/ground/groundOutputs.ts` ainda diz que a água para no arraste, como no zoom; desde o B-09 (2.17) as animações continuam no gesto. Só o texto do comentário.

### Sombras de tochas, tokens e objetos ([docs/design/sombras.md](design/sombras.md))
- [ ] Token voando faz sombra como se estivesse no chão (o mapa de alturas guarda só o topo).
- [ ] A luz dos efeitos de área (fogo, eletricidade) ainda faz a sombra de objetos e tokens sem desfoque: borda serrilhada e pontilhada como era a das tochas antes do B-44. Ela marcha dentro do leque (`AREA_LIGHT_FRAGMENT`, `heightShade`); passar para o mesmo caminho das tochas (sombra num quadrado, desfocada, lida pelo pixel) resolve (achado no B-44).
- [ ] Relevo no mapa de alturas (feito): objeto ou token em cima do patamar faz sombra a partir do alto dele (de dia, a sombra da árvore na borda desce o penhasco); no mesmo patamar, a sombra continua do mesmo tamanho. Tochas e efeitos sobem do chão onde estão. Conferir dia, entardecer e noite com tocha embaixo e em cima do patamar, e encostas suaves (sem manchas).
- [ ] Bem de perto, a faixa do mapa de alturas é cortada em 3/4 da tela por lado: a sombra de algo muito longe da tela não entra (`heightPass.ts`).
- [ ] Moldura de chefe mantém a sombra própria das peças de ouro (só a do anel comum saiu; `tokenArt.ts`).
- [ ] A copa começa a 1,7 casa (`CANOPY_BOTTOM`, × o tamanho da árvore se maior que 1): a tocha de token grande (2,3) entra na copa e escurece em volta dela; a copa fica sem sombra própria da tocha baixa (ilumina como o chão embaixo); token embaixo da copa vira coluna da altura da copa para as tochas.

### Névoa de guerra na placa ([docs/design/nevoa.md](design/nevoa.md))
- [ ] Borda da visão lisa atrás da ponta de pilares e paredes (a casa vista em parte agora conta como vista: decisão do dono). Um mob numa casa da qual só um canto aparece passa a ser visto. A visão também ficou bem mais rápida de calcular (arrastar token com a visão dos personagens ligada).
- [ ] Chão aceso por um mob com tocha fora da vista: o servidor manda as casas, mas o cliente não sabe da tocha; fica na névoa até o mob aparecer.
- [ ] Parede que o jogador ainda não viu não chega a ele: ali, quem corta a visão são as casas do servidor.
- [ ] Arrastar um objeto que bloqueia refaz os triângulos da névoa (pode pesar num mapa enorme).

### Efeitos de área na placa ([docs/design/efeitos.md](design/efeitos.md))
- [ ] A sombra da luz de um efeito sai do meio da área (objeto ou token dentro da própria área não faz sombra dela).
- [ ] Fogo e luz sagrada não têm camada à parte acima da luz: à noite, é a luz que eles mesmos acendem que clareia a área.
- [ ] Efeito aceso pede o desenho inteiro do chão a cada quadro (a luz tremula com ele), como as tochas.
- [ ] **Ligar um efeito grande dá um quadro de ~170–215 ms** (achado na conferência do B-59, 2026-12-22, dev, PC de casa): cubo de fogo de 25 pés com 8 tokens dentro, `effect:toggle` desligado → ligado. Igual com e sem *Dano por turno*, então não é a marca do B-59; o resto do tempo fica em p95 17 ms. Não sei se já era assim antes do B-60. Medir no notebook e ver o que o efeito refaz ao ligar (`EffectShape.tsx`, `effects/effectPass.ts`).
- [ ] **Aura com dano que chega em alguém não avisa:** quando o dono da aura anda, os efeitos presos a ele vão junto (`moveFollowers`), mas só ele é conferido (`warnOnEnter`). Quem passa a ficar dentro da aura só recebe o aviso no começo da própria vez; arrastar o efeito pela alça avisa (`warnOnEffectMove`). Visto no código em 2026-12-26 (B-85), não testado.

### Clima vivendo no mapa ([docs/design/clima.md](design/clima.md))
- [ ] A cobertura do chão não é guardada: trocar de clima (ou recarregar depois de muito tempo) recomeça do zero do início do clima.
- [ ] O clarão do relâmpago é um véu claro igual em toda a tela (não ilumina as paredes de um jeito diferente).
- [ ] Jogador sem as paredes de um cômodo vê chover dentro dele.

### Objetos na placa de vídeo ([docs/design/objetos.md](design/objetos.md))
- [ ] Atlas fixo de ~96 MB na placa (3 camadas de 2048² × 2 texturas), mesmo sem objetos na cena; se pesar no celular, criar só quando houver objeto (`propPass.ts`).
- [ ] Barril embaixo de árvore, no entardecer: a sombra do barril não escurece a copa (a sombra usa a altura de quem recebe desde as sombras por objeto; conferido no código, não no app).
- [ ] Árvore na beira do patamar: a sombra lá embaixo agora conta a altura do patamar (ver o item do relevo no mapa de alturas, acima).
- [ ] Cordas, cajado e outras peças finas a muitas casas de altura podem mostrar a sombra em degraus de perto (28 amostras; `PROP_SHADOW_FRAGMENT`).
- [ ] Ícone do painel feito com `readPixels` (síncrono): 28 ícones na primeira abertura do painel; se travar, fazer aos poucos (`iconOf`).
- [ ] Com vento, planta em qualquer lugar da cena faz o chão pedir quadros (30 por segundo), mesmo fora da tela; dá para olhar só as da tela, como a água (`PropPass.swaying`).
- [ ] Ao trocar a resolução do atlas (muitos objetos na tela, depois poucos), as formas são refeitas 6 por quadro: numa floresta grande os objetos reaparecem aos poucos por ~1 a 2 s (`PropAtlas.tierFor`).

### Pontes e píer ([docs/design/pontes.md](design/pontes.md))
- [ ] Nível das pontas lido do ponto fino mais perto (processador) e o chão interpolado (placa): no relevo suave pode sobrar um fio de sombra na ponta em terra (`bridgePass.ts` `setBridges`).
- [ ] Na sombra da ponte, o chão é lido no pixel e não no ponto da ponte que tapa o sol: em chão irregular, o comprimento da sombra erra um pouco (`bridgeShader.ts`, laço da sombra).
- [ ] A ponte de pedra compila em ~3 s na placa integrada (o calçamento aparece no tabuleiro e na cabeceira: duas cópias do voronoi). **Atualização (B-45):** a compilação é em paralelo e não para a tela; o tranco de ~4 s era o primeiro desenho em duas saídas, resolvido. Falta só encurtar a espera da ponte aparecer (~4 s no notebook).

- [ ] O relevo também desenha em duas saídas (`reliefShader.ts`, `outA`/`outB`; `reliefPass.ts`): pela causa achada no B-45, o primeiro desenho dele deve parar a tela pelo tempo de uma compilação. Medir no build (página recém-aberta, primeiro morro) e, se passar de ~0,5 s, separar em dois programas como no B-45. Achado no B-45 (2026-12-22). **Reforço (2026-12-23):** a mesma causa nos objetos foi resolvida com um programa só, de uma saída, desenhado duas vezes (`uOutput` em `propShader.ts`): não dobra a compilação, e serve de modelo aqui.

### Pisos ([docs/design/pisos.md](design/pisos.md))
- [ ] Piso pintado atrás de porta secreta mostra o formato da sala sem névoa (vai inteiro para os jogadores, como terreno e relevo).
- [ ] Sem WebGL (`FloorLayer`), o piso passa 1/8 de casa da linha da parede (quadradinhos de ±1/8).
- [ ] Barra do tapete pelo ponto mais perto: em tapete com borda diagonal sai em degraus.

### Chão, água, areia e dunas ([docs/design/relevo.md](design/relevo.md))
- [ ] Sem compilação em paralelo, até 3 programas compilam no mesmo quadro (terreno, paredes, poeira: um por cache).
- [ ] O relógio da poeira volta a zero a cada 30 min: o desenho dos fiapos pula uma vez nesse instante.
- [ ] A superfície da água ainda usa o relógio sem voltar a zero (sessões muito longas podem perder detalhe fino).
- [ ] Amostras de água, água funda e mar no painel *Terreno* (B-13) mostram a aquarela da passada do pincel, não a água animada (que depende dos campos do Worker): a cor bate, o brilho e a espuma não.

### Paredes na placa de vídeo ([docs/design/relevo.md](design/relevo.md))
- [ ] Grade de ferro na espessura padrão (0,18) fica fina de longe (barras com menos de 1 px a 40 px por casa).
- [ ] Tinta do lado do chão às vezes com 0 a 1 px (vem das derivadas em grupos de 2 × 2 pixels); a borda de dentro da parede é que garante o contorno.
- [ ] Casa com mais de 8 paredes por perto: ficam as 8 mais próximas do centro; uma nona pode sumir num canto da casa.
- [ ] Densidade da tela acima de 2 (alguns celulares, 3): chão, água e paredes saem a 2 × (`MAX_PIXEL_RATIO`); no telefone, as camadas do Konva também (B-62, de propósito: menos calor).
- [ ] Porta secreta vista pelo mestre aparece como uma lasca fina de pedra (a espessura da folha, não a da parede).
- [ ] Sem compilação em paralelo no navegador, a tela trava um instante (1–2 s) a cada desenho de parede novo que aparece.

### Relevo ([docs/design/relevo.md](design/relevo.md))
- [ ] Margem do relevo passou a 12 casas (sombra do entardecer inteira): cada pincelada de relevo dá ~4× mais conta no Worker (pedaço ~1,4× e 5 × 5 pedaços em vez de 3 × 3). Conferir num mapa grande se o relevo novo demora a aparecer.
- [ ] Altura de um pedaço leva ~10 a ~50 ms com a margem de 12 casas (no Worker); o alvo era 5 ms (`relief.ts`).
- [ ] Calibrar o comprimento da sombra (um nível = 1,6 × a sombra de uma parede) e a força da luz das encostas à noite.
- [ ] Trocar a luz de novo no meio da mistura da sombra pula para a anterior; pedaço pintado durante a troca mostra a sombra antiga até todos ficarem prontos (`reliefPass.ts`).
- [ ] A sombra do relevo é cara de calcular (256² × 80 passos); numa troca de luz grande em placa integrada, os quadros lentos podem ligar o detector de aparelho lento e parar água e plantas.
- [ ] Memória das alturas no processador: ~109 KB por pedaço (até ~50 MB no limite de pedaços).
- [ ] De perto (zoom ~3×), o salpicado da pedra do penhasco vira quadradinhos de ~4 px, com cara de grão serrilhado (`reliefShader.ts`, `step(0.95, hashCell(floor(c * 52.0)))` e o de 37: pontos sem borda macia). Não é sombra (achado no B-44).

### Luz ([docs/design/luz.md](design/luz.md))
- [ ] O corpo da tocha fixa é desenhado por cima da chama nova (a camada das chamas fica embaixo de `MapTorchLayer`): conferir de olho, principalmente a bacia do braseiro (`BattleMap.tsx`).
- [ ] O texto do desenho diz que com névoa "nada aparece" depois de uma porta secreta, mas a camada da luz fica acima da névoa: a poça de luz aparece sobre a névoa (`docs/design/luz.md`; ajustar o texto).
- [ ] A luz das tochas conta a altura do chão (de quem recebe e da própria tocha), mas o penhasco em si ainda não bloqueia a luz da tocha: a tocha embaixo ilumina o alto do patamar além da borda.
- [ ] No primeiro instante com o chão em WebGL, a película e o brilho antigos já saíram e o mapa de luz ainda não chegou: um piscar claro à noite ao abrir o mapa (`BattleMap.tsx`, `groundLit`).
- [ ] Se só o shader da luz falhar, o chão inteiro volta para o desenho antigo (terreno junto).

### Água animada ([docs/design/agua.md](design/agua.md))
- [ ] **Margem do rio com corte reto perto do mar (achado no B-79, 2026-12-23):** rio que chega ao mar em cima de um penhasco ganha uma faixa de pedra solta, com a borda reta, ao lado da margem. Visto na página da cachoeira (cena *Mar e água funda*, desenho *Hoje*), que usa as contas do app; falta ver no app. Suspeita, sem confirmar: a escolha do tipo de margem em `waterField` (`shared/src/water.ts`).
- [ ] Longe da origem do mapa (a partir de ~50–100 casas), as oitavas finas do ruído do shader perdem precisão (`waterShader.ts`, `hash`).
- [ ] `dFdx`/`dFdy` depois de `return` antecipado e dentro de `if` no shader da água: possíveis pixels soltos na margem (`waterShader.ts`).

### Renderizador do chão ([docs/design/renderizador-chao.md](design/renderizador-chao.md))
- [ ] `terrainShader.ts` usa 8 e 16 fixos em vez de `TERRAIN_CHUNK_CELLS` e `DETAIL_PERIOD`.
- [ ] `dispose` do chão não apaga programas, buffers e framebuffers (o `loseContext` libera tudo; só registro).
- [ ] Conferir de olho: detalhe com zoom bem longe pode sair um pouco mais escuro (mipmap de textura com alfa não pré-multiplicado; não reproduzido na medição).

### Vento nas plantas ([docs/design/vento.md](design/vento.md))
- [ ] Grama alta com vento põe todas as pontas sobre todas as bases; parada, elas se alternam folha a folha (`plantArt.ts`).
- [ ] Sombra borrada da palmeira (`ctx.filter`) não funciona no Safari: sai nítida (`plantArt.ts`).

### Terreno pintado ([docs/design/terreno.md](design/terreno.md))
- [ ] Pedaço sem dados próprios não é desenhado: depois da *Borracha*, a faixa de 1/4 de casa até o vizinho da direita/de baixo fica cortada reta (`renderChunk.ts` / `TerrainLayer.tsx`).

### Grid hexagonal ([docs/design/grid-hex.md](design/grid-hex.md))
- [ ] O canvas da máscara da névoa pode passar do limite do iOS numa área revelada enorme (já era assim no quadrado).

### Diário da campanha ([docs/design/diario.md](design/diario.md))

### Tokens
- [ ] **Sombrinha da arte não desliga:** em `metalRing` (`client/src/map/tokenArt.ts`), o `shadowColor = "transparent"` de quando `groundShadow` é falso é sobrescrito na linha seguinte, então a sombra fixa sai sempre, mesmo com a sombra pela luz da cena (achado no B-29).
- [x] **Arrastar token na cena pesada a 30 quadros por segundo** (22 com tocha no token)**:** causa confirmada em 2026-12-26 (build, notebook, resolução 100%). O chão inteiro é desenhado por dois caminhos ao mesmo tempo: cada passo do mouse chama `setVersion` em `GroundLayer.tsx` (efeito do `setTokenCasters` e, com tocha, o do `setLighting`; ~56 a 62 desenhos por segundo) e a animação da água, das tochas e do clima continua (17 a 21 por segundo). A placa não dá conta da soma; o processador gasta só ~2 ms por desenho. Teste A/B na mesma cena, duas vezes cada, em quadros por segundo no arraste (p95): hoje 32 (50 a 67 ms), com tocha 22 (83 ms); sombra parada 60 (17 ms); **sombra e luz andando só nos desenhos da animação 60 (17 ms), também com tocha**; só tirar os desenhos da animação 60 (17 ms), mas com tocha 38 a 40 (34 ms). **Feito em 2026-12-26** (`client/src/map/ground/followDraw.ts`, cenário novo `torchTokenDrag`; p95 de 50 para 17 ms, `docs/desempenho/2026-12-26-arraste-de-token.json`): no arraste, guardar a posição e deixar o próximo desenho da animação levar a sombra e a luz (30 por segundo; o token continua a 60); sem nada animando, pedir o desenho no mesmo ritmo, no máximo a cada 33 ms, e sempre um último ao soltar. Conferido também na tocha do mapa, com *Reduzir efeitos* e com a cena parada (~30 desenhos por segundo no arraste, zero depois de soltar).
- [x] **Chão redesenhando sem parar com a cena parada:** causa confirmada em 2026-12-26 (dev, notebook). As amostras do painel *Construir* (`GroundRenderer.swatch`), que o app do mestre prepara sozinho ao entrar, usam os mesmos `ProgramCache` do mapa. Pedir uma que ainda não compilou liga o `pending` do cache fora do desenho da cena, e só o `beginDraw` do próximo desenho do terreno o desliga. Com o mapa parado ele não vem, o `busy` fica ligado e o chão inteiro é redesenhado (23 a 29 vezes por segundo; 52 a 60 com *Reduzir efeitos*). Reproduzido numa cena de dia só com grama, sem abrir o painel: ainda redesenhava 12 s depois. Pelo código, mexer na visão ou pintar o terreno resolve, até outra amostra pedir programa. Teste A/B: apagar só a marca zerou os desenhos; devolver a marca ao que era depois de cada amostra, com a página recém-aberta, deu 0 desenhos aos 9 e aos 18 s. **Feito em 2026-12-26:** a amostra é desenhada dentro de `drawPanelSample` (`glKit.ts`) e o que falta só para ela não liga o aviso (`PendingPrograms`, `compileQueue.ts`, com teste). O preparo da visão seguinte (`prepareView`), que também roda fora do desenho da cena, continua ligando. No dev: 0 desenhos na cena de grama e numa com terreno, piso, ponte e escada, com e sem o painel aberto, e as amostras de terreno completas. No build, zoom e arraste do mapa seguem com p95 de 17 ms (`docs/desempenho/2026-12-26-mapa-parado.json`).
- [ ] **Arraste rápido com o mapa cheio de paredes fica abaixo da meta:** com 584 paredes (o limite é 600), névoa e 20 tochas, o `fastPan` dá p95 de 33 ms no notebook, igual antes e depois do B-84 (meta: 17). O arraste comum e o zoom ficam em 17. Medição em `docs/desempenho/2026-12-26-b84.json`.
- [x] **Cada rolagem trava ~250 ms na cena pesada (resolvido no B-38, fase 2: o mapa e os painéis deixaram de redesenhar a cada envio; no build, o chat caiu de ~29 para ~5 ms por envio e a rolagem de ~40 para ~8 ms; o giro da hora foi resolvido na fase 3):** no cenário `attacks` do teste de desempenho, cada mensagem do servidor com uma rolagem nova ocupa 110–280 ms de script (`DOMWebSocket.onmessage`), e o p95 vai a ~280 ms; igual sem alvo nem efeito, então não é do B-30 (medido no dev, notebook, 2026-12-14). Ver o que o estado novo redesenha (o log inteiro? os painéis?) e medir no build antes de mexer. **Atualização (B-31):** é qualquer envio do estado, não só rolagem: um `chat:send` ou um `weather:set` custam o mesmo (~150 ms no dev). No build de produção a mesma cena dá ~30–50 ms por envio, então o número do dev exagera bem.
- [ ] **Mapa para ~190 ms ao largar um token:** depois do `mouseup`, o primeiro quadro só vem 184–198 ms depois, igual com *Reduzir efeitos* ligado e desligado (medido no dev, cena "Teste: terreno", 2026-12-14; achado no B-29). Ver o que o largar dispara de uma vez (fim do `dragFollow`, `token:move`, a volta do estado) e medir no build e no notebook antes de mexer.
- [ ] **Primeiro dia da sessão engasga uma vez (~300–400 ms):** com a página recém-aberta numa cena de noite, a primeira vez que a hora passa pelo nascer do sol (e pelo entardecer) dá um quadro de 300–400 ms sem script nenhum (desenho/placa: provavelmente a primeira compilação de algum programa de luz do dia no ANGLE). Na segunda vez, na mesma página, não aparece. Já existia antes do B-38 (medido com a troca suave e a sombra do relevo como antes: 416 ms). Ver qual programa é e aquecê-lo ao abrir (`GroundRenderer.warm`), medindo no build (cenário `dayCycle`, página recém-aberta). Achado no B-38, fase 3 (2026-12-15).
- [x] **Primeira água da sessão trava a tela 3,5–8 s (resolvido no B-45: era o primeiro desenho em duas saídas, não o tamanho do shader; no build, rio largo com ponte de pedra caiu de 4,4 + 4,3 s para 0,56 + 0,14 s):** com a página recém-aberta, a primeira água que aparece (abrir uma cena com rio ou mar, ou pintar água à mão numa floresta) dá um quadro único de 3,5–8 s; a segunda água, na mesma página, não (pior quadro 67 ms). Já existia antes do gerador: pintar água à mão deu 3,6 s. O `firstWater` do teste de desempenho não pega, porque a cena pesada já tem rio. Provavelmente a compilação dos programas da água no ANGLE, como a ponte de pedra; ver qual é e aquecê-lo ao abrir (`GroundRenderer.warm`), medindo no build com página recém-aberta. Achado no B-35, fase 4 (2026-12-16).
  - **Virou o item B-45 do backlog.** **Investigado no B-35, fase 5 (2026-12-16), sem solução ainda:** no build, página recém-aberta numa floresta e a mesa trocada para costa/rio. **Aquecer não resolve:** com `bake` e `water` compilados em paralelo logo ao abrir o mapa, eles chegam prontos (`COMPLETION_STATUS` verdadeiro), e mesmo assim o **primeiro desenho** deles para a placa 1,4 s e depois 3,9 s. Com `gl.finish()` depois de cada chamada WebGL nenhuma chamada passa de 0,2 s; o tempo some no processo da placa, sem script (quadro longo sem script). Única leitura que cabe: o ANGLE (Direct3D 11) monta o executável final do shader na hora do primeiro desenho, na linha principal do processo da placa. As chamadas que esperam a placa nessa hora (`getUniformLocation` de 3,6–4,4 s no programa da ponte ou do piso, que têm `uWaterA`; `texImage2D` do campo da água, 2,5 s) só pagam a espera. Costa: um tranco (~3,8 s); rio largo com ponte de pedra: dois (~4 s cada; o segundo é a ponte de pedra, já anotada acima). Caminhos: (a) desenhar os programas da água uma vez num alvo de 1 × 1 ao abrir (move o tranco para a abertura, para todos, mesmo sem água); (b) shaders da água e da ponte de pedra menores (o tempo do Direct3D cresce com o tamanho; laços desenrolados), que é o conserto de verdade. Como medir de novo: servidor do build (`VITE_BENCH=1 npm run build`, `node dist/server.cjs --port 3998 --no-open`), cenas criadas e trocadas por um cliente socket.io no Node que entra como mestre (o build não tem `rpgDev`), observador de `long-animation-frame` e laço de `requestAnimationFrame` na página; no dev, `ProgramCache.prototype.get` envolvido mostra quando cada programa começa e fica pronto.

### Interface
- [ ] **Aviso de cura fica na tela depois de aplicada pelo log:** *Falta aplicar* (`client/src/healNotice.ts`) só some pelo tempo ou no X; clicar nele depois responde "já recebeu essa rolagem". Aparece mais com *Aplicar em todos* (B-87).
- [x] **Efeito de quem já saiu da batalha não acaba sozinho** **Resolvido no B-84.** (visto no código, não testado): a duração conta na vez do conjurador (`tickCasterEffects`) e, sem ele, ninguém desconta; `tickRoundEffects` (`server/src/actions/effects.ts`) só conta os sem conjurador. Ao salvar e abrir, volta a contar.
- [x] **Esc numa confirmação sobre o mapa do mundo pode fechar a janela de baixo também** **Resolvido no B-84.** (não testado; corrigido na ficha e no diário, B-84): `WorldMapWindow.tsx` olha `useModals().modals.length`. Usar `useQuestionOpen()`.
- [ ] **Outros seletores também seguram as teclas do mapa:** os demais `SegmentedControl` do app têm o defeito corrigido no *Preparar/Jogar* (o clique deixa o foco no rádio, e `typingOrDialog`, em `Shortcuts.tsx`, ignora as teclas). O conserto de lá é o `releaseMouseFocus` de `GmTabs.tsx`; ver se cabe um só para todos. Achado em 2026-12-24.
- [ ] **Janela do log tem só de 3 a 6 s para responder:** a mesa confere a cada 3 s se a janela de fora ainda está lá (`client/src/logWindow.ts`), e o relógio não recomeça ao abrir. Num PC lento (ou no dev), a janela nova pode não responder a tempo: o log volta ao painel com ela aberta e depois some de novo quando ela responde. Recomeçar a conferência ao abrir e dar mais folga na primeira; e, ao desistir, fechar a janela de fora. Achado no B-55 (2026-12-22).
