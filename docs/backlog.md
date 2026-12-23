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
### B-NN — Título curto (P | M | G | GG) · status
- **Por quê:** o que o dono quer e para quê (palavras dele quando der).
- **Pronto quando:** o que dá para conferir no fim.
- **Testes:** unitário (qual arquivo/caso), em tela (cena e o que comparar), desempenho (quais cenários), ou "não se aplica" com o motivo.
- **Onde mexer:** caminhos prováveis e documentos/ADRs de referência.
- **Notas:** (a sessão escreve ao parar) feito, falta, decisões.
```

Tamanho: P = uma sessão curta; M = uma sessão; G = dividir em fases (cada fase cabe numa sessão); GG = muito maior que um G comum (muitas fases, vários dias; ex.: o B-35, com nove tipos de cena). Na dúvida entre G e GG, contar as fases: mais de quatro é GG. Status: `ideia` → `pronto para fazer` → `em andamento (branch)` → `feito (vX.Y.Z)` ou `em espera (motivo)`.

## Fila

**Próxima versão: 2.20**, numa branch nova a partir da `master` depois do lançamento da 2.19.0. A 2.19.0 saiu em 2026-12-22 (itens em [historico/backlog-2.19.md](historico/backlog-2.19.md)): correções da sessão de jogo, desempenho, cura e taverna. **Na 2.20 (dono, 2026-12-22):** certos: B-68 (geradores novos), B-36 (mapa de continentes), B-37 (navio) e B-69 (MCP), cada um começando pelo desenho; possível: B-62 (celular). O dono ainda vai testar a 2.19: as correções que saírem desse teste também entram aqui. Pedidos novos do mesmo dia, também para a 2.20: B-71 (experiência de uso) e B-72 (busca); o B-73 (salvamento automático) espera o instalador (B-03). **A ordem no arquivo é a prioridade**, não o número.

### B-62 — Investigar: desempenho no celular (M) · possível na 2.20 (a confirmar com o dono)
- **Por quê:** no celular a performance é bem ruim e o aparelho esquentou bastante, mesmo sendo bom (iPhone 15 Pro). Correção menor, mas precisa entender.
- **Pronto quando:** medido no celular (fps, o que pesa: chão, clima, animação parada, tamanho da tela em pixels reais) e com um plano; correções baratas já feitas (ex.: limitar a resolução pela densidade da tela, parar animação sem mudança, nitidez *Automática* mais baixa no celular).
- **Testes:** desempenho (`?bench` no celular ou na emulação, antes e depois).
- **Onde mexer:** `client/src/components/MobileShell.tsx`, `GroundRenderer.ts`, ajuste de nitidez; skill `desempenho`, [design/desempenho.md](design/desempenho.md).
- **Notas:** adiado pelo dono em 2026-12-22: o celular só foi testado por curiosidade; ninguém usa agora, e a homologação das outras funções vem antes. No mesmo dia, ao fechar o escopo da 2.20, voltou como *possível*: confirmar com o dono antes de começar.

### B-68 — Gerador: cidade, portões da cidade, fazenda e deserto (GG) · em andamento (deserto e fazenda feitos, na `feat/ajustes-2.20`; faltam portões e cidade)
- **Por quê:** novos cenários para escolher na geração procedural: cidade, portões da cidade (muralha etc.), fazendas (campo com fazenda) e deserto.
- **Pronto quando:** cada cenário desenhado com o dono e no gerador, testável no Node pela semente; um cenário por fase.
- **Testes:** unitário do gerador (semente repete; caminhos alcançáveis); em tela; desempenho em cada cenário (cidade pode ter muitos objetos).
- **Onde mexer:** gerador do B-35, [design/gerador.md](design/gerador.md); objetos novos com a skill `objeto-novo` (casas, muralha, portão, cerca, plantação, dunas já existem em parte).
- **Notas:** depois do B-50 (trava tirada). Deserto deve ser o mais barato (terreno e dunas existem).
  - **Deserto (2026-12-22):** feito, já na `feat/ajustes-2.20`. Gerador em `shared/src/sceneGen/desert.ts`; cacto, arbusto seco e ossada grande entraram junto (decisão do dono), em `propShapesDesert.ts` (gerado por `docs/design/objetos-deserto-gerar.cjs`); janela, prévia e textos nos três idiomas; testes em `scene-gen-desert.test.ts`. Receita, decisões e o que mudou nas fotos em [design/gerador.md](design/gerador.md). `outdoor.ts` agora aceita manchas próprias do tipo (`land`); os outros nove tipos saíram idênticos (comparados por hash, 8 sementes em cada tamanho e nível).
  - **Medido e aprovado (2026-12-22):** fotos aprovadas pelo dono; o grande com tudo no *Muitas* fica de 59 a 60 fps, p95 de até 17 ms, com e sem tempestade de areia (`docs/desempenho/2026-12-22-b68-deserto.json`). Medir só com o painel do navegador visível: escondido, ele segura os quadros em ~10 por segundo.
  - **Armadilhas:** a crista das dunas (`duneWave`) depende da posição, não da semente; depois de recarregar a página, os objetos novos demoram alguns segundos na fila de compilação (foto cedo demais sai sem eles).
  - **Fazenda, fase 1 (2026-12-22):** desenho em [design/gerador.md](design/gerador.md) (*Fazenda*), com planta de exemplo, e página de teste dos sete objetos que faltam (trigo, milho, horta, monte de feno, fardos, cocho e espantalho): `docs/design/objetos-fazenda-teste.html` + `objetos-fazenda-glsl.js`. **Aprovado pelo dono em 2026-12-22**, com as quatro recomendações (objetos juntos, sem animais, milho não tapa a visão, sem fazenda atacada).
  - **Fazenda, fase 2 (2026-12-23):** feita. Gerador em `shared/src/sceneGen/farm.ts`; `cottage.ts` (casinha, celeiro e barracão) e `building.ts` (paredes, janelas, mobília e luz, tirado da taverna) servem para os portões e a cidade. Objetos em `propShapesFarm.ts`, gerado por `docs/design/objetos-fazenda-gerar.cjs`; janela, prévia e textos nos três idiomas; testes em `scene-gen-farm.test.ts`. As cenas dos outros tipos saíram idênticas (351 comparadas por hash). O que mudou em relação ao desenho está no começo da seção *Fazenda* de [design/gerador.md](design/gerador.md).
  - **Fazenda, medida (2026-12-23):** no build, o grande com tudo no *Muitas* fica de 58,4 a 60 fps, p95 de até 16,9 ms (`docs/desempenho/2026-12-23-b68-fazenda.json`). No dev o arraste cai para 56 a 58 por causa do React: medir arraste no build.
  - **Abertura da página, resolvida (2026-12-23):** o preparo dos objetos (`propBakeFragment`) escrevia em duas saídas, e o Direct3D montava o programa de novo no primeiro desenho de cada tipo, com a tela parada (a causa do B-45). Agora é uma saída só, desenhada duas vezes (`uOutput`), com o mesmo desenho ponto a ponto. Abrir a página já na fazenda caiu de 11,5 a 15,4 s de engasgos para 3,7 a 9,0 s, e na taverna de 12,6 a 15,6 s para 1,9 a 3,4 s; na floresta não mudou. Arraste igual (`docs/desempenho/2026-12-23-objetos-uma-saida.json`).
  - **Armadilha de medição:** os painéis do navegador de sessões diferentes dividem o mesmo processo da placa. Outra sessão medindo ao mesmo tempo estraga as duas medidas.
  - **Vento no trigo e no milho:** balançavam só quando havia outra planta na cena (faltavam em `SWAYING_KINDS`). A lista agora sai da mesma tabela do balanço (`propShader.ts`).
  - **Fazenda, armadilhas:** objeto em pé encostado na parede do alto da tela a cobre (`TOP_WALL_INSET` em `cottage.ts`); cerca com abertura precisa de uma casa livre na frente dela (o teste de alcance pega).
  - Portões e cidade continuam sem desenho.

### B-36 — Gerador de mundo: mapa de continentes (G) · feito, na branch `claude/b36-continentes-4f26be` (falta juntar na `feat/ajustes-2.20`)
- **Por quê:** "gerar mapa de continentes, gerar mundos, só pra galera poder situar as cenas". É viável: ruído para a altura, nível do mar decide terra e água, depois biomas (neve, floresta, deserto) por altura e umidade, rios descendo para o mar.
- **Perguntas para o desenho:** é uma cena especial (sem grid de combate, em outra escala) ou uma imagem gerada que vira o fundo de uma cena? Recomendado: cena de **mundo** com o mesmo motor do chão (terreno e água já existem) em escala grande, com nomes de lugares que o mestre escreve, e marcadores que levam para as cenas ("a batalha da ponte foi aqui"), ligando com o diário da campanha. Edição depois: pincel de terreno como hoje.
- **Pronto quando:** desenho aprovado; gerador testável no Node (semente).
- **Testes:** unitário (semente repete); em tela; desempenho num mundo grande.
- **Onde mexer:** `shared/src/` (gerador), `water.ts`, `terrain.ts`, diário ([design/diario.md](design/diario.md)); ligado ao B-35 (mesmo jeito de gerar).
- **Notas:**
  - **Fase de desenho (2026-12-23):** comparação dos caminhos, medições, janela, fases, escolhas do dono e rascunho de ADR (proposta, ADR-27) em [design/mundo.md](design/mundo.md). Página em [design/mundo-teste.html](design/mundo-teste.html), com o gerador em `docs/design/mundo-gerar.js` e o desenho em `docs/design/mundo-desenho.js`. Nada no código do app.
  - **Recomendação, diferente da de cima:** continua sendo uma cena, mas com o mundo guardado em dados e um desenho próprio no lugar da imagem de fundo, e não o motor do chão. Testado com o `GroundRenderer` de verdade: a serra vira calçamento, o rio vira valeta, e cada mudança de visão custa 244 ms no notebook ([comparação](design/previas/mundo-comparacao.webp)).
  - **Decidido (dono, 2026-12-23):** mundo em dados com desenho próprio; estilos *Ilustrado* e *Pergaminho*; nomes inventados, mas tudo editável (arrastar, renomear e criar cidades, nomes e marcadores); o mestre escolhe se o marcador é secreto; pincel de terra e serra em item separado.
  - **Segunda rodada da página (2026-12-23):** montanhas, cidades e vilas refeitas (`docs/design/mundo-simbolos.js`), dez lugares, 22 ícones de marcador (`docs/design/mundo-icones.js`) ou imagem do mestre, e a edição com *Desfazer* (aprovada).
  - **Terceira rodada (2026-12-23):** os dez lugares refeitos como gravura de mapa antigo, porque ainda pareciam desenho animado. Cada um é desenhado uma vez e guardado em imagem por semente, estilo e tamanho.
  - **Aprovado (dono, 2026-12-23):** o desenho em gravura; botão *Mapa do mundo* do jogador; gerar a batalha a partir do ponto; marcador *O grupo está aqui*; importar o mapa do mestre logo depois da edição. O estilo *Relevo* sai.
  - **Fase 1 feita (2026-12-23):** gerador em `shared/src/worldGen/` (portado de `mundo-gerar.js`, com nomes em pt-BR, en e es), tipos em `shared/src/world.ts`, ação `world:generate` e leitura do arquivo em `server/src/actions/world.ts`, evento `world` com a terra, filtro do jogador em `view.ts`. ADR-27. Testes em `server/test/world.test.ts`. Ainda não há tela: nenhum botão cria um mundo.
  - **Medido (pacote do esbuild, notebook):** gerar, uns 0,43 s (era de 0,8 a 1,5); 0,6 MB por mundo no arquivo e no envio. 60 mundos variados: todos passam na leitura do arquivo, nenhuma cidade na água, no máximo 30 nomes, 13 cidades e 88 rios.
  - **Fase 2 feita (2026-12-23):** desenho em `client/src/map/world/` (chão na placa, traço no Worker, duas imagens no Konva), janela *Gerar mundo* (`WorldGenDialog.tsx`) na barra de construir e na busca, janela *Mapa do mundo* (`WorldMapWindow.tsx`) para mestre, jogador e celular, ações `world:share` e `world:style`, pedido `world:ground`. Medido no notebook com `rpgBench.world()`: p95 de 17 ms parado, no zoom e no arraste, nos dois estilos (`docs/desempenho/2026-12-23-b36-mundo-*.json`, detalhes em `mundo.md`).
  - **Fase 3 feita (2026-12-23):** edição na janela *Mapa do mundo* (`WorldEditor.tsx`, `WorldItemCard.tsx`, `useWorldEdit.ts`): criar, arrastar, renomear, liberar, apagar e *Desfazer*; marcadores com ícone, imagem, cena e diário; *O grupo*; *Gerar cena* pelo ponto; *Marcar no mundo* na lista de cenas. Ações `world:put` e `world:remove`; filtro do jogador em `view.ts`. Testes em `world.test.ts` e `world-items.test.ts`.
  - **Fase 4 feita (2026-12-23):** *Usar meu mapa* na janela *Gerar mundo* (`WorldGenDialog.tsx`), ação `world:import`, mundo no formato da imagem (`pictureWorldSize`, em `shared/src/world.ts`). Medição: `rpgBench.world(estilo, marcadores, true)`.
  - **Aprovado pelo dono em 2026-12-23** (fases 3 e 4). **Falta:** juntar na `feat/ajustes-2.20`. O pincel do mundo (fase 5) é o B-75; trocar a imagem do mapa do mestre, o B-74. Vários mundos por sessão: pode ter mais de um, e o mestre escolhe qual os jogadores abrem (explicado ao dono, sem objeção).
  - **Conferir com aparelho de verdade:** toque de jogador só foi testado no Chrome simulando celular. CHANGELOG, roteiro da 2.20 e SPEC ficam para a junção.
  - **Cuidado:** `world.test.ts` tem a soma de um mundo de referência; mudar a receita de propósito pede trocar o valor. As sementes da página não dão o mesmo mundo no app (contas refeitas para ficarem rápidas).
  - **Armadilhas da fase 2:** muitas formas pequenas em Canvas 2D custam na placa, não no JavaScript: o cronômetro não mostra, só os quadros perdidos. Terreno pintado por ação numa cena de mundo é guardado, mas não apareceu no Chrome com WebGL 2 (sem ele, aparece); a barra já não oferece, e a causa não foi investigada.
  - **Armadilhas:** o desenho do mundo leva de 26 a 75 ms, então no app tem que ficar guardado em imagem durante o arraste. Guardar só a semente não serve: as receitas mudam entre versões (ADR-25). Página que confere o gerador precisa de `<meta charset="utf-8">`, senão os acentos dos nomes parecem diferença entre Node e navegador.

### B-37 — Navio: escuna primeiro, galeão depois (G) · em andamento (escuna feita, na `feat/ajustes-2.20`; falta o galeão, que começa pelo desenho)
- **Por quê:** o dono quer um navio de verdade (escuna, galeão) além dos barcos do B-28. Num navio o convés costuma ser o palco do combate (abordagem), então ele não é só um objeto grande.
- **O que pesa no desenho (levantado em 2026-12-13):**
  - **Tamanho:** escuna 6 a 8 casas, galeão 10 a 14. O objeto assado de hoje (até 600 px) fica borrado nesse tamanho, e assar maior pesa na placa integrada. Caminhos: navio em pedaços (proa, meio e popa, cada um assado) ou um assado maior só para ele. Medir.
  - **Velas:** de pé e de lado, como no barco com vela, cobririam metade do convés e esconderiam os tokens. Padrão para a mesa: velas recolhidas nas vergas (faixas finas), mastros como círculos, convés livre. Velas abertas como opção, para o navio que é só cenário.
  - **Objeto ou chão?** Um convés onde os tokens andam lembra mais o piso sobre a água (tábuas viram píer, B-25) do que um objeto. Decidir antes de codar, provavelmente com ADR.
- **Proposta:** escuna primeiro (dois mastros, convés corrido). O galeão vem depois, reaproveitando o que a escuna provar (castelos de proa e popa elevados, escadas, mais mastros e canhões). Página de teste antes, como no B-28.
- **Pronto quando:** desenho aprovado na página de teste; no app, com o desempenho medido na placa alvo.
- **Testes:** em tela (de perto e de longe, com tokens no convés), desempenho com o navio na cena, servidor se virar ação ou material novo.
- **Onde mexer:** página nova em `docs/design/`, `client/src/map/props/` ou `shared/src/floor.ts` (conforme a decisão objeto ou chão), `GroundRenderer.ts`.
- **Notas:** depois do B-28 (reaproveita o acabamento novo e as texturas de foto; os mastros ficaram vistos de cima, sem o "de lado").
  - **Fase de desenho (2026-12-22):** comparação dos caminhos, escolhas do dono, medidas e rascunho de ADR em [design/navio.md](design/navio.md); página em [design/navio-teste.html](design/navio-teste.html), com a forma em `docs/design/navio-glsl.js`. Nada no código do app.
  - **Recomendação:** nem objeto nem piso, e sim peça do mapa com lista própria (`ships`), como as pontes: o casco no chão, embaixo do grid, e a mastreação à parte. Cada peça numa textura retangular de 128 pontos por casa (19,4 MB na escuna de 14 casas, 9,2 na de 8).
  - **Tamanho (dono, 2026-12-22):** gostou do desenho, mas 8 casas ficou pequeno ("um caiaque tunado") e a de 3 fileiras, gorda. Refeita com **14 casas por 3 fileiras**; a de 8 por 2 ficou como versão pequena, na mesma forma (`uHalf`, `bySize`). Proposta: o galeão passa a 20 a 24 casas (o "10 a 14" acima ficou velho).
  - **Aprovado (dono, 2026-12-22):** a escuna de 14 casas e as escolhas de `navio.md`, todas como recomendado (a pequena entra junto; mastreação embaixo dos tokens, com opção de esconder; mover o navio não leva os tokens).
  - **Fase 1 feita (2026-12-22):** `shared/src/ship.ts` (`Ship`, `SHIP_HULLS`, `shipEnds`), `server/src/actions/ships.ts` (`ship:add/update/remove`), arquivo de sessão, envio para todos como as pontes, traduções e [ADR-26](adr/ADR-26-navio-como-peca-do-mapa.md). Com moldura, proa e popa ficam dentro; navio que já ficou fora ainda esconde as velas e varia. Nada aparece na tela ainda, e não há como pôr navio pela interface. Desfazer (`mapHistory.ts`) entra com a ferramenta, na fase 3.
  - **Fase 2 feita (2026-12-22), aprovada pelo dono:** `client/src/map/ship/` (`shipPass.ts`, `shipShader.ts`, `shipLayout.ts`, `shipShapes.ts` gerado por `node docs/design/navio-gerar.cjs`, e `ShipLayer.tsx`, o desenho chapado sem WebGL 2). O casco sai na camada das pontes, antes delas; a mastreação, depois dos objetos de baixo; a espuma, a cada quadro; as alturas entram no mapa da luz (convés a 0,42 casa). Token, objeto e tocha no convés sobem com ele (`PropPass.groundHeight`), barco no convés não boia, token que pousa ali não respinga (`landingGround.ts`) e a neve pousa só nas tábuas. Testes: `ship-deck.test.ts` e `ship-layout.test.ts`. Para ver: `rpgDev.cena("navio")`.
  - **Medições da fase 2 (notebook, placa integrada, com outras sessões ocupando o PC):** compilação do desenho de 5,5 para ~0,55 s; as formas, 1,3 a 4,4 s cada, em segundo plano (o primeiro navio da sessão demora alguns segundos a aparecer). Preparo em faixas de ~4 ms por quadro (pior 10,5; três navios em 59 quadros). Desenho do chão com 3 navios numa cena de mar em 1618 × 1060: 39,5 ms com e 37,2 sem numa rodada, 40,7 e 47,6 na outra; o custo do navio ficou dentro do ruído. **Isso é tempo de desenho forçado, não fps:** o painel estava escondido, então a régua (≥ 58 fps, p95 ≤ 17) **não foi conferida** e fica para a fase 4.
  - **Fase 3 feita (2026-12-23), aprovada pelo dono:** ferramenta *Navio* (tecla I) em *Construir*: `client/src/map/ship/shipTool.ts` (estado próprio, fora do React do mapa), `ShipEditLayer.tsx` e `ShipOptions.tsx`; `snapShip`, `refitShip` e `snapShipTurn` em `shared/src/ship.ts` (teste `ship-tool.test.ts`); desfazer em `mapHistory.ts`. A prévia é uma imagem lida da placa uma vez por variação (`ShipPass.pictureOf`) e movida pelo Konva; como a forma dela fica guardada, o navio posto aparece na hora. Conferido no app com o mouse: pôr, mover, girar, trocar o tamanho, esconder os mastros, variar, apagar e desfazer tudo em cadeia.
  - **Fase 4 feita (2026-12-23):** cenário `rpgBench.ships()` (`client/src/bench/ships.ts`) e os relatórios `docs/desempenho/2026-12-23-b37-navios-*.json`; tabela em [design/navio.md](design/navio.md). Na Automática, quatro escunas na cena pesada não mudam o fps; com a resolução presa em 100% custam ~3 ms por desenho, de perto. A ferramenta aberta fica em 59–60 fps. O limite de 4 fica. O zoom de perto da cena pesada com mar fica abaixo da régua (48–54 fps) também sem navio: é da cena, não deste item.
  - **Falta:** o toque num aparelho de verdade e o galeão. As quatro fases da escuna já estão na `feat/ajustes-2.20`, com CHANGELOG e roteiro. Pequeno: a sombra de uma ponte apoiada no convés cai como se ele fosse a água (larga demais ao entardecer).
  - **Armadilhas:** a distância guardada tem que ser a do casco inteiro, não a de cada faixa (senão a cinta aparece também no convés); calcular a cor completa duas vezes por ponto, para suavizar emendas, levou a compilação de 4 para 11 s; sombra de peça suspensa por varredura de altura saiu listrada, e por planos ficou limpa e mais barata (no app a sombra vem do mapa de alturas e saiu limpa). Erro num programa do navio derruba o chão inteiro para o desenho sem WebGL 2, sem nada no console: envolver `GroundRenderer.prototype.render` com `try/catch` mostra a mensagem. O `deckMask` leva casco no R, tábuas no G e só as pontes no alfa (o alfa apaga objetos).

### B-69 — MCP e plugins: criar cenas conversando com a IA (GG) · ideia (bem para o fim, falta desenho)
- **Por quê (dono, 2026-12-19):** quem tem uma IA à disposição (Claude, Codex ou outro) cria a cena do jeito que quer conversando em linguagem natural ("quero um mapa grande com uma cachoeira, duas casinhas e floresta"), pagando o próprio uso (tokens). A IA, guiada pelo nosso MCP e pelos plugins, faz as perguntas certas (tamanho da moldura, quantidade de objetos, clima, hora...) e monta a cena. O gerador procedural continua sendo o caminho instantâneo para quem não tem IA; o MCP é o caminho sob medida para quem tem.
- **Ideia de forma:**
  - **Servidor MCP** (aberto a qualquer cliente MCP, não só Claude) com ferramentas para montar cena: criar cena e moldura, pintar terreno, água e relevo, pôr paredes, pisos, portas e janelas, espalhar objetos, luz, clima e hora; e para **ver** o resultado (resumo do que tem na cena e, se der, uma foto do mapa) para a IA conferir e corrigir.
  - **Plugins** (skills/instruções) com o roteiro de perguntas e o catálogo do que existe (objetos, terrenos, tipos de cena do gerador), para a IA não inventar o que o app não tem.
  - Reaproveitar o gerador (B-35, B-68) como ponto de partida: a IA escolhe o tipo e a semente e depois ajusta à mão.
- **Perguntas para o desenho:** onde o MCP roda (junto do servidor do mestre ou à parte, falando com ele pela chave de mestre, ADR-12); o que ele pode mexer (só montar cenas, ou também a sessão em jogo); como a cena chega ao app (direto na sessão aberta ou como arquivo de cena); permissões validadas no servidor como qualquer ação.
- **Pronto quando:** desenho aprovado (ADR); primeira fase com um conjunto pequeno de ferramentas (cena, terreno, objetos, ver o resultado) montando uma cena simples a partir de uma conversa.
- **Testes:** unitário das ferramentas (cada uma vira ações validadas no servidor); de ponta a ponta com um cliente MCP montando uma cena.
- **Onde mexer:** ações em `server/src/actions/*.ts` e contrato em `shared/src/events.ts` (o MCP deve passar pelas mesmas ações, não por um caminho paralelo); gerador do B-35; `server/src/start.ts` se rodar junto do servidor.
- **Notas:** —

### B-71 — Experiência de uso: menus mais simples (G) · ideia (falta desenho)
- **Por quê (dono, 2026-12-22):** "nossa UI tá muito legal, mas a UX nem tanto: os menus seguem confusos e muito complexos". O visual fica; o que muda é achar e entender as coisas.
- **De onde parte:** o B-32 (2.18) já levantou os fluxos e fez os modos *Preparar* e *Jogar*, a busca Ctrl+K, as linhas limpas e o relógio único ([design/fluxos.md](design/fluxos.md)). O dono recusou a barra flutuante no clique do token e a barra de ação do personagem: não propor de novo sem motivo novo.
- **Perguntas para o desenho:** quais menus confundem mais (o dono aponta 3 a 5 casos reais, de preferência do teste da 2.19); se o problema é de mestre, de jogador ou dos dois; o que pode ficar escondido atrás de um *Mais*.
- **Pronto quando:** casos apontados pelo dono listados com o caminho de hoje (cliques e telas) e o proposto; protótipo aprovado em página de teste (ADR-22); no app, os mesmos casos com caminho mais curto ou mais claro.
- **Testes:** em tela (mestre, jogador, celular e tamanho mínimo, antes e depois); `server/test/command-palette.test.ts` se mudar comando; tutoriais (B-34) conferidos, porque apontam para botões da tela.
- **Onde mexer:** `client/src/components/` (`GmTabs.tsx`, `gmLayout.ts`, `BuildPanel.tsx`, `SelectedPanel.tsx`, `DicePanel.tsx`, `Settings.tsx`), menus do mapa em `client/src/map/`; skill `interface`.
- **Notas:** —

### B-72 — Busca (Ctrl+K): achar também objetos, efeitos e itens pelo nome (M) · feito, na branch `feat/ajustes-2.20`
- **Por quê (dono, 2026-12-22):** a busca deve achar também o nome de itens, objetos, efeitos etc., não só os painéis de uso.
- **Como está hoje:** acha comandos e painéis e, com algo digitado, combatentes, cenas, tabelas, sons e climas (`gameItems`). Não acha objetos do mapa, efeitos, terrenos, pisos, criaturas do bestiário, entradas do diário nem itens e magias das fichas.
- **Proposta do que cada resultado faz:** objeto, terreno ou piso do catálogo: abre a ferramenta com ele escolhido, pronto para colocar; efeito já na cena: leva a câmera até ele; criatura do bestiário: abre o bestiário nela; entrada do diário: abre a entrada; item ou magia: abre a ficha de quem tem.
- **Pronto quando:** digitar "barril", "bola de fogo" ou o nome de um item de ficha acha o resultado, com o grupo à direita, e escolher faz o que está acima; o jogador só acha o que já pode ver e usar; comandos não somem no meio dos nomes (a lista corta em 60).
- **Testes:** unitário em `server/test/command-palette.test.ts` (nota da busca e ordem entre comandos e nomes; jogador não recebe resultado de mestre); em tela (mestre e jogador).
- **Onde mexer:** `client/src/palette/runCommand.ts` (`gameItems`), `search.ts`, `commandList.ts` (`GAME_ITEM_COVERS`), `CommandPalette.tsx`; catálogo de objetos em `client/src/map/props/`; skill `interface` e, para os textos, `acao-nova`.
- **Notas:** a busca só lê o estado que o servidor já filtrou por papel (`server/src/view.ts`); nada de pedir dado novo para ela.
  - **Feito (2026-12-22):** os nomes saem de `client/src/palette/gameNames.ts` (só dado, testado no Node com `viewFor`/`journalFor` de verdade) e `goToName` em `runCommand.ts` diz o que cada um faz. O dono do item, da magia ou do efeito aparece ao lado do nome e também casa com a busca.
  - **Ordem e corte:** `rankResults` (`search.ts`): na mesma nota, comando antes de nome; das 60 linhas, os nomes só têm 20 garantidas, o resto é dos comandos.
  - **Efeito:** `effectCenter` (`shared/src/effectArea.ts`) dá o meio da forma; na pintura, a casa pintada mais perto do meio. No celular, a busca troca para a aba *Mapa* ou *Ficha*.
  - **Diário:** `openJournal` pergunta antes de trocar de entrada com rascunho não salvo (a busca abre por cima da janela).
  - **Armadilhas:** o `Collapse` do Mantine usa `Activity`: painel recolhido não atualiza o conteúdo até abrir, e o tempo de abrir muda com a altura; por isso `flashRow` (`Panel.tsx`) espera a linha caber no painel. O typecheck do servidor não tem DOM: o que `gameNames.ts` importa tem que ser só dado (`propLabels.ts`, `terrainLabels.ts`, `i18n/pt-BR`, nunca `i18n`).
  - **Ficou de fora:** tochas, baús, pontes, escadas e estilos de parede (outras ferramentas, não pedidas no item) e o catálogo SRD (vem do servidor à parte; a busca só acha o que está no bestiário do mestre).

### B-74 — Mapa do mundo: trocar a imagem sem perder os marcadores (P) · pronto para fazer (depois de juntar o B-36)
- **Por quê (dono, 2026-12-23):** quem usa o próprio mapa como mundo (*Usar meu mapa*, B-36) e atualiza o desenho hoje precisa criar outro mundo e refazer nomes, lugares e marcadores.
- **Proposta:** botão *Trocar imagem* na janela *Mapa do mundo*, só para o mestre e só em mundo feito de imagem. Fica a mesma cena, com nomes, lugares, marcadores, ligações, estilo e o que os jogadores podem abrir.
- **A decidir no começo:** imagem de outro formato muda o tamanho do mundo. Sugestão: cada item fica na mesma posição proporcional (o que estava no meio continua no meio), com aviso antes; decidir também o que acontece com névoa e tokens da cena.
- **Pronto quando:** trocar por uma imagem do mesmo formato não move nada; de outro formato, nenhum item fica fora do mapa; quem está com o mundo aberto (mestre e jogador) vê a imagem nova sem recarregar.
- **Testes:** servidor (só o mestre; mundo gerado e imagem inválida são recusados sem mudar nada; itens e ligações mantidos; outro formato) em `server/test/world.test.ts`; em tela, na janela, na cena e como jogador.
- **Onde mexer:** `server/src/actions/world.ts` (junto do `world:import`), `shared/src/events.ts`, `client/src/components/WorldMapWindow.tsx`, `client/src/worldLands.ts` (guarda a terra de cada cena: precisa buscar de novo), a leitura da imagem em `WorldGenDialog.tsx`; skills `acao-nova` e `interface`.
- **Notas:** —

### B-75 — Pincel do mundo: mudar as terras do mapa gerado (G) · ideia (falta desenho)
- **Por quê (dono, 2026-12-23):** fase 5 do desenho do B-36 ([design/mundo.md](design/mundo.md)), separada dele. Hoje o mestre edita nomes, lugares e marcadores, mas a terra sai do gerador e só muda gerando outro mundo.
- **O que faz:** levantar terra, abrir mar, erguer serra e mudar o clima com um pincel; os rios se refazem.
- **Perguntas para o desenho:** onde fica (na janela *Mapa do mundo*?); tamanhos e força do pincel; se os rios se refazem ao soltar ou num botão; o que fazer com cidade que ficou no mar; como o *Desfazer* guarda a terra, que é pesada. Mundo feito de imagem fica de fora: não tem terra para mudar.
- **Pronto quando:** página de teste aprovada (ADR-22); no app, o mestre muda a costa, uma serra e o clima, os rios continuam descendo até o mar, *Desfazer* volta tudo e o arquivo de sessão guarda o resultado.
- **Testes:** unitário (rio até o mar depois de editar; mesma edição dá o mesmo mundo; só o mestre); em tela nos dois estilos; desempenho ao pintar e ao refazer os rios (skill `desempenho`).
- **Onde mexer:** `shared/src/worldGen/` (`rivers.ts`, `climate.ts`, `ground.ts`), `server/src/actions/world.ts`, `client/src/map/world/` (`prepareWorld.ts`, `worldWorker.ts`, `useWorldEdit.ts`), `client/src/components/WorldEditor.tsx`.
- **Notas:** gerar o mundo inteiro leva uns 0,43 s no servidor; refazer tudo a cada pincelada não cabe.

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

### B-73 — Salvamento automático a cada 5 minutos (e talvez login simples) (M) · em espera (depende do B-03)
- **Por quê (dono, 2026-12-22):** "quando houver instalador, seguir com autosave (a cada 5 min). Talvez login (simplificado por ora?)".
- **Perguntas para o desenho:**
  - **Salvamento:** precisa mesmo esperar o instalador? O app do mestre já grava o arquivo de sessão em disco quando o mestre salva, então a parte técnica não depende dele. Quantas cópias guardar, onde, e como oferecer a última ao abrir. No navegador e no Docker: fica de fora?
  - **Login:** para quê (recuperar o personagem em outro aparelho, guardar sessões por pessoa, impedir que alguém entre com o nome de outro)? Hoje a entrada é só pelo nome (ADR-09) e login está fora do escopo na SPEC. Se for adiante, vira item próprio.
- **Pronto quando:** com alteração não salva, o app do mestre grava uma cópia a cada 5 minutos sem travar o jogo e sem sobrescrever o arquivo que o mestre salvou; depois de uma queda, dá para abrir a última cópia.
- **Testes:** unitário (só grava se houve alteração; guarda o número certo de cópias; a cópia não conta como sessão salva pelo mestre); no app do mestre, fechar à força e recuperar; desempenho de exportar numa cena pesada.
- **Onde mexer:** `desktop/src/main.ts` e `preload.ts`, `client/src/sessionFile.ts`, contagem de alterações ([ADR-20](adr/ADR-20-alteracoes-nao-salvas-contadas-no-servidor.md)). Muda o [ADR-04](adr/ADR-04-estado-em-memoria-sem-persistencia.md) e o [ADR-17](adr/ADR-17-salvar-carregar-por-arquivo.md) (hoje nada é gravado sozinho): ADR novo e SPEC no mesmo PR.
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
