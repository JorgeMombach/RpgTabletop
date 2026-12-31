# Backlog

A fila do que fazer. Uma sessão de agente (ou uma pessoa) pega **o primeiro item "pronto para fazer"** de cima para baixo, faz numa branch própria, a partir da `develop` ([git-flow.md](git-flow.md)), e, ao parar, atualiza o item. Itens feitos saem daqui no fechamento da versão (o histórico até a 2.16 está em [historico/backlog-ate-2.16.md](historico/backlog-ate-2.16.md); os da 2.17, em [historico/backlog-2.17.md](historico/backlog-2.17.md)); o que o usuário percebe vai para o CHANGELOG.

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

**Próxima versão: 2.28**, com itens a escolher pelo dono, depois da 2.27.0, fechada em 2026-12-29 (itens em [historico/backlog-2.27.md](historico/backlog-2.27.md)). Entram nela as correções que saírem do teste do dono na 2.27, na 2.26, na 2.25, na 2.24, na 2.23 e na 2.22 ([testes/2.27.md](testes/2.27.md), [testes/2.26.md](testes/2.26.md), [testes/2.25.md](testes/2.25.md), [testes/2.24.md](testes/2.24.md), [testes/2.23.md](testes/2.23.md), [testes/2.22.md](testes/2.22.md)), com o celular no iPhone entre elas, e os casos da B-71 (menus mais simples) que ele for trazendo. A B-73 (salvamento automático) espera o instalador (B-03). **A ordem no arquivo é a prioridade**, não o número.

### B-71 — Experiência de uso: menus mais simples (G) · em andamento, contínuo (caso a caso, conforme o dono encontra; não fecha com uma versão)
- **Por quê (dono, 2026-12-22):** "nossa UI tá muito legal, mas a UX nem tanto: os menus seguem confusos e muito complexos". O visual fica; o que muda é achar e entender as coisas.
- **De onde parte:** o B-32 (2.18) já levantou os fluxos e fez os modos *Preparar* e *Jogar*, a busca Ctrl+K, as linhas limpas e o relógio único ([design/fluxos.md](design/fluxos.md)). O dono recusou a barra flutuante no clique do token e a barra de ação do personagem: não propor de novo sem motivo novo.
- **Como anda (dono, 2026-12-27):** feito aos poucos, ao longo do tempo, conforme aparece um fluxo para arrumar. Cada caso é um ajuste próprio: ver o caminho de hoje na tela, propor (o pequeno vai direto; o maior, com opções para o dono escolher), fazer e anotar na lista de *Casos*. Quem procura o próximo item da fila pula este, a não ser que haja caso aberto aqui.
- **Pronto quando (cada caso):** caminho mais curto ou mais claro no app, com antes e depois aprovados pelo dono. O item só fecha quando ele disser.
- **Testes:** em tela (mestre, jogador, celular e tamanho mínimo, antes e depois); `server/test/command-palette.test.ts` se mudar comando; tutoriais (B-34) conferidos, porque apontam para botões da tela.
- **Onde mexer:** `client/src/components/` (`GmTabs.tsx`, `gmLayout.ts`, `BuildPanel.tsx`, `SelectedPanel.tsx`, `DicePanel.tsx`, `Settings.tsx`), menus do mapa em `client/src/map/`; skill `interface`.
- **Notas:** 2026-12-26: o dono não lembra dos casos ("são muitos fluxos, esqueci de anotar"); um amigo também achou complexo, sem dizer onde, e os tutoriais ajudaram só um pouco. Não esperar uma lista dele: levantar os casos observando alguém usar.
- **Casos resolvidos na 2.23.0:**
  - *Mapa do mundo* sem mapa abria uma janela enorme e vazia: agora abre pequena.
  - Pedras de rua no *Piso*, que abre em *Cômodo* e pede parede: foram para o *Terreno*, com pincel ([design/pisos.md](design/pisos.md)).
  - *Moldura* escondida entre as peças e sem explicação: aparece no mapa vazio, no *+ Cena* e no topo do *Construir* ([design/moldura.md](design/moldura.md)).
- **Feitos para a 2.28** (`feat/personagem-no-mapa`, proposta e visual aprovados pelo dono em 2026-12-31; falta entrar na `develop`): os casos 1 a 15 abaixo e o convite, que diz para quem serve cada endereço (`inviteReach.ts`).
- **Casos do [piloto de UX](testes/ux/2026-12-30-primeiro-combate.md)** (escolhidos pelo dono em 2026-12-30; revistos na tela nova em 2026-12-31: 1 ficou menor, 4 e 5 seguem iguais). Os cinco estão feitos e aprovados:
  1. **Do ataque ao dano (feito):** nada mostrava o próximo passo. Agora um aviso traz o total, *Rolar dano* e *Errou* (só com alvo), sem dizer se acertou (ADR-06). Vale para o ataque da ficha e o digitado com dano no campo (`offerDamage` em `pendingNotice.ts`; quando some, `damageOffer.ts`, com teste). Fica de fora: rolagem secreta do jogador, rolagem pedida pelo mestre e o ataque rolado dentro da ficha, onde o dano é o botão vizinho.
  2. **Achar onde criar personagem (feito):** estava em *Jogar*, no fim da coluna, e quem monta a mesa procura em *Preparar*. *Ou crie você um personagem* em *Preparar a mesa* e em *Convidar* abre o cadastro (`newAlly.ts`); o texto de *Aliados* vazio diz que o mestre também cria.
  3. **Pôr o aliado no mapa (feito):** nascia fora, com *Colocar no mapa* dentro de *Mais*. Agora está no aviso de criado e à vista em *Selecionado* e na ficha (`PlaceButton.tsx`, regra em `placeOffer.ts`, com teste), sempre com o "clique onde aparece". O jogador no computador também escolhe a casa: antes entrava sozinho perto do grupo (B-84).
  4. **Pintar sem o painel na frente (feito):** o painel de *Construir* cobria parte do mapa, e fechá-lo largava a ferramenta. A seta recolhe sem largar; trocar de ferramenta abre de novo. No *Mapa aberto*, as opções passaram para a frente dos estandartes.
  5. **Dizer como mirar (feito):** a mira era só um ícone. O botão diz *Mirar* e depois o nome do alvo, ao lado dos ataques da ficha, e o mapa diz o que fazer enquanto ela está ligada.
- **Casos da [avaliação do jogador no celular](testes/ux/2026-12-31-jogador-novo.md)** (escolhidos pelo dono em 2026-12-31). Feitos na `feat/personagem-no-mapa` e aprovados por ele no mesmo dia; falta entrar na `develop`:
  6. **Chamar para a iniciativa (feito):** a faixa só existia na *Ficha* e com a luta andando. Agora fica no topo de qualquer aba, desde que alguém já tenha iniciativa (`playerNeed.ts`, com teste; `MobileNext.tsx`).
  7. **Agir pelo mapa na sua vez (feito):** *Atacar* e *Passar a vez* no pé do mapa, só no celular e só na vez. O toque no token não mudou, e não é a barra de ação recusada em 2026-12-14.
  8. ***Rolar ataque* com o bônus certo (feito):** ficava em +0 ao lado de um ataque +4. Vem com o primeiro ataque com acerto e diz o nome (`attackPick.ts`, com teste). Vale também no computador e para o mestre. O dano não vem preenchido: aparece depois do ataque.
  9. **Lembrar quem está fora do mapa (feito):** a mesma faixa, na aba *Mapa*; a *Ficha* abre no começo depois de criar.
  10. **Botões de luta do tamanho do dedo (feito):** ataques e iniciativa com 44 px, ações gastas com 36 px.
- **Casos da [avaliação do mestre preparando a sessão](testes/ux/2026-12-31-preparar-sessao.md)** (escolhidos pelo dono em 2026-12-31). Feitos na `feat/personagem-no-mapa` e aprovados por ele no mesmo dia; falta entrar na `develop`:
  11. **Conferir a visão dos jogadores sozinho (feito):** *Ver como jogador* só aparecia com alguém na mesa. `ANY_PLAYER` é quem entra sem personagem: só existe no servidor enquanto o mestre olha, com os mesmos filtros (`view-as.test.ts`). Está em *Convidar*, na *Névoa* e na busca.
  12. **Ocultos no lembrete (feito):** *Colocar no mapa* conta os ocultos e diz quantos são (`unplacedMobs`, com teste).
  13. **Claro ao posicionar (feito):** o brilho do *Construir* no escuro vale também enquanto o mestre põe alguém no mapa.
  14. **Relógio que sai da frente (feito):** um X, e fecha ao pegar ferramenta ou pôr alguém no mapa. Clicar fora continua não fechando (B-40).
  15. **Floresta até a borda (feito):** `scatter` descarta só o que cairia fora da moldura (`props.test.ts`).

### B-108 — Avaliação de UX por um agente (M) · em andamento (`feat/personagem-no-mapa`): duas rodadas como mestre e uma como jogador; os casos das três foram para a B-71
- **Por quê (dono, 2026-12-30):** ele olha o app com cabeça de desenvolvedor (o botão funciona e não tem bug, está ótimo) e sabe onde tudo está; o usuário final, não. O agente levanta os casos da B-71 usando o app como quem nunca o viu.
- **Pronto quando:** o piloto (mestre novo no app, primeiro combate, duas rodadas) rodou, o relatório saiu com até cinco casos sugeridos para a B-71 e o dono decidiu se segue.
- **Testes:** não se aplica ao app, que não muda; a prova é o próprio piloto (critério em [design/ux.md](design/ux.md)).
- **Onde mexer:** [design/ux.md](design/ux.md) (desenho e lista das peças); base: skill `testar-app` e agente `qa-jogador`.
- **Notas:** 2026-12-30: caminho, medidas e piloto aprovados na conversa. QA e UX **só rodam com o sim do dono**, pelo gasto de tokens; a regra já está na skill `testar-app`. Desenho revisado e aprovado; agente `ux-usuario`, skill `avaliar-ux`, circuito e medidor criados, e a preparação conferida no app. Primeira rodada do piloto feita, a pedido do dono ([relatório](testes/ux/2026-12-30-primeiro-combate.md)): cinco objetivos concluídos, 7 problemas confirmados (um em parte), 5 casos sugeridos para a B-71, 140 mil tokens do agente. O dono pôs os cinco casos na B-71. 2026-12-31: o dono decidiu seguir e pediu a visão do jogador. Uma rodada no celular ([relatório](testes/ux/2026-12-31-jogador-novo.md), circuito `jogador-novo`, com o mestre automático `mestre-de-teste.mjs`): cinco objetivos concluídos, 5 problemas confirmados, 90 mil tokens. O dono pôs os casos 6 a 10 na B-71. No mesmo dia, a pedido dele, a segunda rodada como mestre ([relatório](testes/ux/2026-12-31-preparar-sessao.md), circuito `preparar-sessao`): cinco dos seis objetivos concluídos, 8 problemas (2 confirmados em parte), 160 mil tokens. O dono escolheu os cinco casos sugeridos (11 a 15 da B-71), feitos no mesmo dia.

### B-99 — Catálogos dizem de que sistema são (P) · parte 1 feita (v2.25.0); parte 2 em espera (segundo sistema)
- **Por quê (dono, 2026-12-28):** o catálogo de magias é todo de D&D (classes, níveis, escolas), mas a tela não diz isso, nem que usar é opcional. O app não é só para D&D: um dia pode ter magias e inimigos de outros sistemas, e eles não devem ficar misturados.
- **De qual D&D:** 5e de 2014. Os dois catálogos (monstros e magias) vêm do SRD 5.1; o 5.5e (2024) é o SRD 5.2, que o app não tem.
- **Parte 1 (agora):**
  - a janela *Catálogo de magias* e a aba *Catálogo* do bestiário dizem o sistema e a edição (D&D 5e, SRD 5.1), à vista e não só numa dica;
  - um texto curto diz que é opcional: serve de atalho, e dá para escrever a própria magia ou o próprio monstro, de qualquer sistema.
- **Parte 2 (só quando houver um segundo sistema):** cada catálogo fica separado por sistema, com escolha ou filtro; classes, níveis e escolas são do sistema escolhido, não gerais.
- **Pronto quando (parte 1):** quem abre qualquer um dos dois catálogos sabe de que sistema e edição ele é e que não precisa usá-lo, em pt-BR, en e es, também no celular.
- **Testes:** em tela, mestre e jogador, computador e celular (375 px), nos três idiomas, com antes e depois. A parte 2 ganha testes quando for desenhada.
- **Onde mexer:** `client/src/components/SpellCatalogWindow.tsx` e `CatalogTab.tsx`, textos em `client/src/i18n/`; [design/catalogo-magias.md](design/catalogo-magias.md) e [design/catalogo-srd.md](design/catalogo-srd.md). Parte 2: `shared/src/catalog.ts` e `server/src/catalog/`.
- **Notas:** os monstros já vêm em coleções com nome (`CatalogCollection`), que hoje só aparece ao lado da contagem; as magias são uma lista única (`catalog:spells`), sem coleção. O id já traz a origem (`srd:fireball`).
  - 2026-12-28, parte 1: o texto do SRD 5.1 só autoriza "compatible with fifth edition" ou "5E compatible", então a tela diz *Compatível com 5E · SRD 5.1 (2014)*, sem "D&D" ([design/catalogo-srd.md](design/catalogo-srd.md), parte 6). O sistema fica no cabeçalho da janela de magias e no topo da aba *Catálogo*; o "opcional" aponta para *+ Magia* e *Meus modelos*. O nome da coleção saiu do lado da contagem, porque repetia.
  - Para a parte 2: `catalog.system` é um texto fixo, igual para os dois catálogos; com um segundo sistema, ele passa a vir da coleção.

### B-106 — Menus mais claros e temas (G) · em andamento (feito e aprovado pelo dono em 2026-12-31; medido no notebook; falta entrar na `develop`)
- **Por quê:** a auditoria ([design/lapidacao.md](design/lapidacao.md)) achou tudo com o mesmo peso na tela, até quatro botões dourados juntos e texto pequeno. Pedido de jpprestes1: menus melhores e temas mais marcados.
- **Pronto quando:** menus novos nos quatro temas (Forja, Astrolábio, Biombo do mestre e Grimório), escolha em *Configurações*, conferidos no computador e no celular.
- **Testes:** `npm test`; em tela, os quatro temas, os tutoriais e o celular. Roteiro em [testes/2.28.md](testes/2.28.md).
- **Onde mexer:** `client/src/themes/`, `client/src/components/` (`Shell`, `InitiativePanel`, `HpControl`, `DicePanel`, `RightTabs`), [ADR-33](adr/ADR-33-temas-por-variaveis-de-css.md); mapa aberto em `client/src/components/open/` e `client/src/open.css`, [ADR-32](adr/ADR-32-disposicao-da-tela.md).
- **QA de 2026-12-30** ([relatório](testes/qa/2026-12-30-aparencia.md), circuito `aparencia`): 7 bugs confirmados, nenhum trava, **todos corrigidos no mesmo dia**, com o clique no dano em *Colunas*: o jogador não é avisado da iniciativa no *Mapa aberto*; a magia fica cortada na barra; trocar de disposição apaga o texto do chat e tira o mestre da aba; botão dourado sem efeito com o *Combate* aberto; Esc num menu solta a seleção (também em *Colunas*); aviso sobre o painel. Os outros fluxos confusos e as melhorias do relatório foram **corrigidos em 2026-12-31**, a pedido do dono (roteiro em `docs/testes/2.28.md`), e aprovados por ele no mesmo dia.
- **Notas:** feito na branch `feat/temas-e-menus` em 2026-12-29 e 30. **Aprovado pelo dono em 2026-12-31:** a Forja como tema padrão (o Grimório fica como opção), as duas abas da coluna da direita, o *Mapa aberto* como opção e os ADRs 32 e 33. As escolhas abaixo foram de jpprestes1, pelas fotos e pelos protótipos. O chat e o log saíram do painel *Dados* e viraram aba, o que troca a decisão do dono de 2026-12-14 de não mexer nele: ele gostou da divisão, que alivia a coluna, e o log ainda pode ir para outra janela. A compressão dos arquivos pelo servidor vai em branch própria (`feat/compressao-gzip`). Revisão geral no mesmo dia (campos, janelas, ferramentas, avisos, fontes e celular, nos quatro temas, com medida de contraste, letra e alvo): contorno dos campos a 3:1, nada de texto abaixo de 12 px (menos as iniciais do retrato no Grimório, 11), alvos de 24 px no computador e 36 a 44 no celular. Não conferido: iPhone de verdade, janelas do mestre em tela de toque e leitor de tela. Segunda rodada de desenho em 2026-12-29 (faltava acabamento): dado com a forma de cada um (`DieIcon`), fonte de título por tema, botões desenhados por tema, log, ficha, vida e iniciativa refeitos. Em 2026-12-30, abas redesenhadas e, como a tela ainda parecia a antiga, protótipo do mapa aberto, levado ao app como opção. Feito nos quatro temas, para o mestre e o jogador no computador, com um turno jogado por roteiro e medida de corte e sobreposição em 1024, 1280 e 1440 px nos três idiomas. Desempenho medido só numa RTX 4070, em 1600 × 900: arrastar e dar zoom iguais nas duas disposições (p95 de 6 ms). Revisão de código em 2026-12-30: corrigidos, no mapa aberto, a magia com acerto sem o dano à mão, a quantidade e o modificador sem aviso, a fórmula pronta que fechava a janelinha e *Iniciativa de novo* sem o agrupamento. No mesmo dia, junção com a `master` (2.27.0 e Git Flow): os estandartes miram e levam a outro andar como a faixa, e o *Dano* | *Cura* está em *Mais formas de rolar*. O PR agora vai para a `develop`. **Medido no notebook em 2026-12-31** (build, cena pesada, `docs/desempenho/2026-12-31-b106-disposicoes.json`): em 1600 × 900 a 125% (2000 × 1125 pixels reais, acima de Full HD), p95 de 16,8 ms nas duas disposições, com o mapa em 100% de resolução: na meta. Em 2400 × 1350 pixels reais, o *Mapa aberto* fica em 33 ms no zoom e no arraste rápido e *Colunas* em 17. **Corrigido no mesmo dia:** a causa era o tamanho do mapa, não a disposição (*Colunas* com os lados recolhidos dava o mesmo); agora 17 ms nas duas (`docs/desempenho/2026-12-31-b106-gesto.json`; como, em `docs/design/desempenho.md`). O dono aprovou a troca: arraste um pouco menos nítido e água parada no zoom, só com a placa no limite.

### B-107 — Entrar e abrir mais rápido (P) · em andamento (`feat/compressao-gzip`; feito, falta entrar na `develop`)
- **Por quê:** a primeira entrada baixava 4,1 MB sem compressão; em 10 Mbps, 3,8 s na tela de entrada. E o app do mestre no Windows levava uns 19 s para abrir (dono, 2026-12-31).
- **Pronto quando:** a primeira entrada baixa até 1,3 MB; quem não aceita gzip recebe o arquivo normal; nada é comprimido durante o jogo. O `.exe` abre em cerca de 10 s, e abrir de novo não estraga a mesa.
- **Testes:** `server/test/static-gzip.test.ts`; em tela, roteiro em [testes/2.28.md](testes/2.28.md).
- **Onde mexer:** `scripts/build.mjs`, `server/src/static.ts`; abertura em `scripts/package.mjs` e `desktop/portatil.nsh`.
- **Notas:** o build grava um `.gz` ao lado de cada JS, CSS, HTML e SVG, e o servidor manda o pronto; o teste de fumaça da CI (Docker e executáveis) confere. Só gzip, porque o navegador não aceita brotli em `http://`. Medido: 1,3 MB na entrada; 1,4 s em 10 Mbps e 40 ms.
  - **Abertura (2026-12-31):** a demora era do lançador portátil, que extrai ~380 MB a cada vez, e não da compressão (com e sem ela, ~20 s; já extraído, ~2 s). Em zip: média de 9,5 s contra 18,8 s da 2.27.0, quatro vezes cada, no notebook. Sem compressão nenhuma não compensou (13 s e 403 MB). Só um instalador tira o resto (B-03).
  - O zip trocava o aviso de "já está aberto" por um erro em inglês; por isso o `portatil.nsh`. Conferido: mesa aberta, dois cliques seguidos, logo depois de fechar e lançador encerrado à força.

### B-75 — Pincel do mundo: mudar as terras do mapa gerado (G) · em espera (dono, 2026-12-29: grande para o valor que entrega)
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

- **Sombra pela luz das tochas decidida por direção** (do B-08): hoje a marcha no mapa de alturas liga por tocha inteira quando há objeto ou token ao alcance; decidindo por intervalo de ângulo e distância visto da tocha, o pixel fora de todos os intervalos pula a marcha. No PC de mesa o mapa das tochas custa 8,3 ms na cena pesada; ganho estimado de ~4 ms nessa cena (~8% do desenho), só em cena noturna com tochas perto de objetos. **Conferido em 2026-12-29:** no notebook, a cena pesada (20 tochas, noite, chuva) arrasta e dá zoom com p95 de 16,8 ms em resolução cheia, dentro da meta de 17 ([medição](desempenho/2026-12-29-b88-fase1.json)). O dono só prioriza se pesar; por ora, não pesa.
