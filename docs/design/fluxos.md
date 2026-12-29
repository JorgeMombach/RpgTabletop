# Fluxos e carga da interface (B-32)

Levantamento (fase 1) e comparação com outras mesas e jogos (fase 2) do [B-32](../backlog.md), feitos em 2026-12-14 na branch `feat/ajustes-2.18`. As direções do fim viram protótipos na fase 3, para o dono escolher. Nada mudou no app nessas duas fases.

## Por quê

Nas palavras do dono: "temos muitos botões, nosso design é muito quadrado, só botões que executam algo" e "o app como um todo já está bem saturado". O que deu certo foi o menu do token (`map/TokenMenu.tsx`): as ações aparecem perto de onde a pessoa está olhando. A meta é diminuir a carga cognitiva sem perder nenhuma função.

## Como foi feito

- Leitura da casca do app (`Shell`, `GmTabs`, `MobileShell` e barra do mapa em `BattleMap`) e um inventário de todos os controles de cada painel, com rótulo, quem vê e se fica escondido.
- Fotos de "antes" de cada tela, guardadas fora do git em `.dev/fotos/b32/`:
  - mestre: as quatro abas, o painel Selecionado e o menu do token;
  - jogador no computador;
  - jogador no celular: as abas Mapa, Dados e Ficha.
- **O uso numa sessão é palpite meu**, com três níveis:
  - **muito:** várias vezes por rodada;
  - **às vezes:** algumas vezes por sessão;
  - **raro:** uma vez por sessão ou menos, quase sempre na preparação.
- **Cliques até chegar** conta a partir da tela "normal" do mestre: aba Combate aberta e nada selecionado.

**O dono corrige as colunas *Uso* e *Momento*.** Elas decidem tudo o que vem depois.

## As quatro telas

| Tela | Como é montada |
|---|---|
| **Mestre** (computador; no celular o mestre continua neste layout) | Barra do topo · coluna esquerda com 4 abas (Combate, Mapa, Ambiente, Mesa) e 19 painéis · mapa com barra de ferramentas e o relógio do céu · coluna direita com Selecionado e Dados |
| **Jogador no computador** | Barra do topo · coluna esquerda com Iniciativa, Aliados, Efeitos no mapa e Na sessão · mapa · coluna direita com Selecionado e Dados |
| **Jogador no celular** | Topo compacto · uma aba por vez, com a barra embaixo: Mapa, Ficha (Selecionado e Aliados), Dados (com o log), Combate (Iniciativa, Efeitos, Na sessão) |
| **Mestre no celular** | Não existe: o mestre sempre usa o layout de computador (`useMobileLayout`) |

Ordem de grandeza, contando o que dá para clicar sem abrir menu nem janela (aproximado):
- **Mestre:** cerca de 60 controles na tela parada, com a aba Combate aberta. As outras três abas somam mais uns 90.
- **Jogador no computador:** uns 40.

O painel **Dados**, sozinho, tem uns 30 e fica sempre aberto para os dois.

## Mestre, área por área

### Barra do topo e barra do mapa

| Controle | Momento | Uso | Cliques | Observação |
|---|---|---|---|---|
| Mostrar para a mesa (ícone), Diário (livro), Atalhos (teclado), Configurações (engrenagem) | jogo / preparar | raro | 1 | Quatro ícones iguais, lado a lado; o de atalhos quase não se usa |
| Nome, selo "Mestre", **Sair** | — | raro | 1 | Sair fica com o mesmo peso dos botões de jogo |
| Ferramentas do mapa: Mover, Régua, Área, Ping, Desenho, Névoa | jogo | muito (Mover, Régua, Área) / às vezes | 1 | Com texto em tela larga; Névoa e Desenho do mestre são mais de preparação |
| Zoom −/+, Ajustar | jogo | às vezes | 1 | A roda do mouse já dá zoom |
| Câmera segue a vez, Reduzir efeitos | preferência | raro | 1 | São preferências do aparelho e estão também em Configurações |
| Pausar | jogo | raro | 1 | — |
| Relógio do céu (canto do mapa) | jogo | às vezes | 1–2 | Hora e clima no mesmo medalhão (B-31) |

### Aba Combate (a que fica aberta no jogo)

| Painel | Momento | Uso | Cliques | Observação |
|---|---|---|---|---|
| **Preparar a mesa** (cartão de três passos) | preparar | raro | 0 | Some sozinho quando a mesa fica pronta, ou com *Pular* |
| **Iniciativa**: Rolar mobs em campo, Uma rolagem por template, Iniciar combate | preparar → jogo | uma vez por combate | 0 | — |
| Iniciativa em combate: Próximo turno (N), anterior, Encerrar, Iniciativa de novo | jogo | **muito** (Próximo) | 0 | Próximo turno é a ação mais usada do mestre |
| Iniciativa, por linha: editar número, rolar de novo, subir/descer | jogo | raro | 0 | Quatro ícones em toda linha, sempre visíveis |
| Sem iniciativa, por pendente: valor, rolar | jogo | uma vez por combate | 0 | — |
| Ações da vez (Ação, Bônus, Movimento, Reação), Atrasar | jogo | às vezes | 0 | — |
| **Mobs**: + (abre o bestiário), por linha olho e lixeira | preparar / jogo | às vezes | 0 | Olho e lixeira repetem o menu do token |
| **NPCs**: + NPC (formulário), por linha olho e lixeira | preparar | raro | 0 | — |
| **Aliados**: Descanso (todos), Fichas em arquivo, + Aliado | entre combates | raro | 0 | — |
| **Efeitos no mapa**, por efeito: transformar, prender ao token, dano por turno, ligar, remover | jogo | às vezes | 0 | Até cinco ícones por efeito |

### Aba Mapa (quase toda de preparação)

| Painel | Momento | Uso | Cliques | Observação |
|---|---|---|---|---|
| **Cenas**: + Cena, por cena Abrir, renomear, apagar; Levar o grupo ao abrir | preparar; *Abrir* é jogo | às vezes (Abrir) / raro | 1 | Trocar de cena no meio do jogo fica entre as ferramentas de construir |
| **Construir**: 11 ladrilhos (Paredes, Tochas, Baús, Objetos, Pintar efeitos, Terreno, Relevo, Piso, Ponte, Escada, Moldura) e as opções de cada ferramenta | preparar | muito na preparação; raro no jogo | 1 + 1 | Tem atalho de teclado para quase todos |
| **Mapa**: imagem, Dungeondraft, girar, tamanho, mesa, tipo de grid, mostrar grid, cor, tamanho da casa, deslocamentos, calibrar | preparar | raro | 1 | Uns 15 controles, quase todos usados uma vez por mapa |

### Aba Ambiente (jogo, de vez em quando)

| Painel | Momento | Uso | Cliques | Observação |
|---|---|---|---|---|
| **Hora do jogo**: Ligar, Acertar, 1 h, Descanso curto (1 h), Descanso longo (8 h), Horas e Viajar, luz acompanha a hora, Desligar | jogo | às vezes | 1 | Os botões de descanso só avançam o relógio: **não** aplicam descanso nas fichas, mas têm o mesmo nome do descanso de verdade |
| **Clima**: escolher, intensidade, vento, tocar o ambiente sugerido | jogo | às vezes | 1–2 | Repete o anel do relógio do céu |
| **Som**: três canais (escolher, tocar, parar, volume), 10 efeitos, arquivo da pasta, volume dos efeitos, pasta de sons | jogo | às vezes (efeitos podem ser muito) | 1 + rolar | Uns 27 controles; os efeitos ficam embaixo e pedem rolar a coluna |

### Aba Mesa (mistura de jogo e preparação)

| Painel | Momento | Uso | Cliques | Observação |
|---|---|---|---|---|
| **Mostrar para a mesa**: título, texto, imagem, Mostrar para todos | jogo | às vezes | 1 + digitar | — |
| **Bestiário**: Meus modelos / Catálogo, filtros, por modelo editar, apagar, quantidade, + Mobs, + NPC, ocultos | preparar | raro (às vezes no jogo) | 1 | É o mesmo conteúdo do + do painel Mobs |
| **Tabelas**: + Nova, por tabela rolar, rolar com a visibilidade oposta, editar | jogo (rolar) / preparar (editar) | às vezes | 1 + rolar | Rolar no jogo fica abaixo do bestiário |
| **Diário**: nova entrada, busca, por entrada abrir e liberar | entre sessões | raro | 1 | Também abre pelo livro da barra do topo |
| **Na sessão**: por jogador, ver o mapa como ele | jogo | raro | 1 | — |
| **Sessão**: Salvar, Carregar, Limpar campo | começo e fim | raro | 1 | Salvar é o único que se faz em toda sessão |
| **Convidar**: endereços, QR, copiar, link de mestre | começo | raro | 1 | — |

### Coluna direita (fica aberta para mestre e jogador)

| Painel | Momento | Uso | Cliques | Observação |
|---|---|---|---|---|
| **Selecionado**: vida (valor, Dano, Cura, Temp., Vida cheia), atributos, condições, abas da ficha, Mais ▾, Remover, Ficha | jogo | **muito** | 1 (selecionar) | Vida e condições repetem o menu do token |
| **Dados**: Rolar como; regra fora de combate; Pedir rolagem; ataques, magias e rolagens salvas; mira; ataque, vantagem, dano, crítico; 7 dados; Qtd. e Modificador; expressão e fórmulas; rolagem oculta; animar; destacar o log; chat e log | jogo | muito (ataque, dano, d20) / raro (o resto) | 0 | Uns 30 controles sempre abertos. A regra fora de combate e o *Animar rolagens* também estão em Configurações |

### Menu do token (clique direito, toque longo, ou Enter com o token selecionado)

Tem quantidade com Dano e Cura, Levantar, Condições ▸, Altura e direção ▸, Ver no painel, tocha (T), esconder (H), Tirar do mapa e Remover (Del). É o fluxo mais curto para o que mais se faz no jogo: dano, cura e condições em 2 ou 3 gestos, sem tirar o olho do mapa.

**Ponto principal:** nada na tela diz que o menu existe. O clique comum no token só seleciona. Quem não conhece o clique direito acaba usando o painel Selecionado.

## Jogador

| Área | Momento | Uso | Observação |
|---|---|---|---|
| Barra do topo: mostrar para a mesa (quando há), diário (quando há entrada liberada), atalhos, configurações, Sair | — | raro | Mais enxuta que a do mestre |
| Barra do mapa: Mover, Régua, Área, Ping, Setas, zoom, Ajustar, segue a vez, reduzir efeitos | jogo | muito (Mover, Régua, Área) | — |
| Iniciativa e ações da vez (Ação, Bônus, Movimento, Reação, Passar a vez, Atrasar) | jogo | muito na vez dele | — |
| Aliados: Fichas em arquivo, + Criar personagem | começo | raro | Depois de criar o personagem, quase só serve para selecionar |
| Efeitos no mapa: ligar, remover, transformar, os do próprio | jogo | às vezes | — |
| Na sessão | — | raro | Lista de quem está na mesa, sem ação para o jogador |
| Selecionado (a própria ficha) e Dados | jogo | muito | É onde o jogador vive |

**No celular,** a divisão em quatro abas (Mapa, Ficha, Dados, Combate) já segue *um assunto por vez* e funciona.
- O topo tem configurações e um menu ☰ com *Layout de computador*, *Sobre* e *Sair*. O diário e o *Mostrar para a mesa* só aparecem quando há algo.
- **A conferir:** nas fotos (375 × 812), a aba Mapa abriu com o zoom perto do canto da mesa, sem enquadrar a cena. Os tokens ficaram fora da tela. Pode ser só o tamanho emulado pelo navegador de teste.

## A mesma ação em vários lugares

Algumas repetições são boas: botão mais tecla, ou o menu do token mais o painel. Outras só somam peso.

| Ação | Onde aparece | Leitura |
|---|---|---|
| Ocultar ou revelar mob | olho na linha de Mobs/NPCs, Mais ▾, menu do token, tecla H | 4 lugares |
| Remover combatente | lixeira na linha, botão Remover do Selecionado e da ficha, menu do token, Delete | 4 lugares |
| Tocha, Tirar do mapa | Mais ▾ e menu do token | 2 lugares |
| Dano, cura, Levantar, condições | painel Selecionado e menu do token | os dois servem, um ao lado do mapa e outro no painel |
| Bestiário | painel na aba Mesa e janela pelo + do painel Mobs | mesmo conteúdo em 2 lugares |
| Regra de rolagem fora de combate | painel Dados e Configurações → Mesa | 2 lugares, um sempre aberto |
| Animar rolagens, Reduzir efeitos, Câmera segue a vez | painel Dados ou barra do mapa, e Configurações | preferências que ocupam espaço no jogo |
| Clima e intensidade | painel Clima e anel do relógio do céu | 2 lugares |
| Hora | relógio do céu (luz do dia) e painel Hora do jogo (dia e hora da aventura) | são **dois relógios diferentes**, ligados por uma caixa de seleção |
| Ataque, dano, magia, rolagem salva | menus do painel Dados e botões das abas da ficha | 2 caminhos para a mesma rolagem |
| Diário | painel na aba Mesa e livro na barra do topo | 2 lugares |

## Onde a carga aparece (para a fase 2)

Isto não é proposta, só onde a carga aparece. As ideias de saída vêm na fase 2.

1. **Preparar e jogar misturados.**
   - Das quatro abas do mestre, *Mapa* é quase toda preparação, *Combate* e *Ambiente* são jogo, e *Mesa* mistura os dois.
   - No meio do jogo, o mestre ainda vê as ferramentas de construir, o bestiário, salvar e convidar.
   - Já as coisas de jogo que não são combate (mostrar para a mesa, tabelas, som, clima) ficam a uma aba e uma rolagem de distância.
2. **O painel Dados está sempre aberto, com uns 30 controles, e a maioria é rara.**
   - Raros: dados livres com Qtd. e Modificador, expressão e fórmulas, Rolar como, Pedir rolagem e a regra fora de combate.
   - No jogo, o que mais se usa é o ataque e o dano do personagem, que também estão na ficha.
3. **O melhor fluxo está escondido.** O menu do token só abre com clique direito, toque longo ou Enter. Clicar no mapa vazio ou num objeto não abre nada.
4. **Ícones repetidos em cada linha.** Iniciativa, Mobs, NPCs, Efeitos e Cenas mostram de 2 a 5 ícones em toda linha, o tempo todo, para ações raras (subir/descer, rolar de novo, renomear, apagar).
5. **Preferências do aparelho no meio do jogo.** *Reduzir efeitos*, *Câmera segue a vez* e *Animar rolagens* ocupam a barra do mapa e o painel Dados, e também estão em Configurações.
6. **Nomes iguais para ações diferentes.** "Descanso curto/longo" no relógio só passa a hora; nos aliados e na ficha, aplica o descanso.
7. **Dois relógios.** A hora do relógio do céu e a do painel *Hora do jogo* são coisas separadas, ligadas por uma caixa de seleção.
8. **Gestos sem sinal na tela:** duplo clique numa linha abre a ficha, a roda do mouse no relógio muda a hora e o clique direito no token abre o menu.
9. **A tela do jogador já é enxuta.** O ganho maior está no mestre. No jogador, sobram o painel Dados e o *Na sessão*, que quase não se usa.

O dono aprovou o levantamento em 2026-12-14, sem correções.

## Fase 2: como outras mesas e jogos resolvem

As descrições abaixo são de memória, do jeito que cada ferramenta costuma funcionar, sem conferir versão a versão. O que interessa é o padrão, não o detalhe de cada produto.

### Mesas virtuais

| Ferramenta | O que faz bem | O que pesa |
|---|---|---|
| **Foundry VTT** | Barra vertical de ferramentas por *camada*, colada no mapa: tokens, medidas, desenho, paredes, luz, som, notas. A ferramenta escolhida mostra as opções dela numa segunda coluna ao lado. O botão direito no token abre o *HUD* em volta dele: vida, condições e esconder, sem ir a painel nenhum. A barra lateral direita é um trilho de abas (chat, combate, atores, cenas…), uma aberta por vez | Muitas camadas e janelas soltas. Quem começa se perde |
| **Roll20** | Token selecionado ganha barrinhas de vida editáveis e marcadores em cima dele. *Token actions* aparecem numa faixa no alto da tela, só com o token selecionado | Menu do botão direito comprido; as camadas (mapa, tokens, GM) confundem |
| **Owlbear Rodeo** | Interface mínima, com o mapa ocupando quase tudo. Ferramentas em poucos ícones e menu de contexto curto no item clicado. O resto vem por extensões | Faz pouco sozinho, e o nosso app faz muito mais |
| **Fantasy Grounds** | **Menu radial** no botão direito: as ações em círculo em volta do cursor, com submenus | Visual antigo; o radial com muitas fatias vira labirinto |
| **TaleSpire** | Modo de construir e modo de jogar bem separados; menus radiais em volta da peça | É 3D, então só o conceito serve |

### Jogos e programas de criação

| Fonte | Padrão | Por que interessa |
|---|---|---|
| **Baldur's Gate 3, Divinity, MMOs** | **Barra de ação** na base da tela, com os ataques, magias e recursos *do personagem escolhido*. A ficha completa abre à parte | É o que o painel Dados tenta ser: o jogador quer "atacar com a espada", não montar d20 + bônus |
| **XCOM, Into the Breach** | Selecionou a unidade, a tela mostra só as ações dela, perto dela | Menos opções na tela de cada vez |
| **The Sims, Cities: Skylines** | **Modo construir** separado do **modo viver**, com ferramentas diferentes em cada um | É o *Preparar* × *Jogar* |
| **Blender** | **Menu de pizza** (radial) numa tecla, com até 8 itens, sempre na mesma posição. A mão decora o gesto | Radial funciona com poucos itens fixos |
| **Figma, Photoshop, Google Docs** | **Barra flutuante contextual** perto da seleção, com as 3 a 5 ações mais comuns e um "⋯" para o resto | O menu do token aparecendo com o clique comum |
| **VS Code, Figma, Linear, Notion** | **Paleta de comandos** (Ctrl+K): digita o que quer ("moldura", "chuva", "salvar") e executa | Acha o raro sem decorar onde ele mora |
| **Gmail, Linear, Notion** | Ações da linha só aparecem **ao passar o mouse** ou num "⋯" | É o caso dos ícones repetidos em cada linha |

## Direções para os protótipos

Cada direção ataca um ou mais dos nove pontos de carga (número entre parênteses). Elas combinam entre si: não é para escolher uma só.

### A. Modos *Preparar* e *Jogar* (pontos 1 e 5)

- Um seletor no topo, só para o mestre: **Preparar** | **Jogar**.
- **Jogar** (padrão ao abrir uma sessão com combate ou jogadores conectados):
  - a coluna esquerda fica com o que se usa durante o jogo: Iniciativa e combate, Mobs, NPCs, Aliados e Efeitos;
  - numa aba *Cena* ficam Mostrar para a mesa, Tabelas (rolar), efeitos de som, clima e hora;
  - as ferramentas de construir somem.
- **Preparar:**
  - Cenas, Construir, Mapa, Bestiário, Tabelas (editar), Diário, Sessão e Convidar;
  - as ferramentas de construir vão para uma barra vertical colada no mapa, como no Foundry. A opção da ferramenta aparece ao lado dela, não no fim da coluna.
- Trocar de modo não muda nada para os jogadores. Os atalhos de teclado continuam valendo nos dois modos.

### B. Menu do token com o clique comum, e menu também no chão (ponto 3)

- O clique no token seleciona **e** mostra uma barra flutuante curta em cima dele:
  - vida (campo com Dano e Cura);
  - Condição;
  - tocha;
  - "⋯" para o resto (altura, esconder, tirar do mapa, remover).
- O botão direito continua abrindo o menu inteiro, como hoje.
- **Clique direito no chão vazio**, só o mestre:
  - Ping aqui;
  - Pôr tocha;
  - Efeito aqui;
  - Pôr mob aqui (abre o bestiário já com a casa escolhida);
  - Levar o grupo para cá.
- **Clique direito num objeto, porta ou baú:** as ações daquela peça (abrir, trancar, girar, apagar).
- No celular, o toque longo faz o mesmo que o clique direito.

### C. Barra de ação do personagem (ponto 2)

- Com um personagem selecionado (o próprio, para o jogador), uma faixa na base do mapa mostra:
  - os ataques e as magias dele como botões ("Espada +5 · 1d8+3");
  - os recursos com o contador;
  - os slots de magia.
- Um clique rola o ataque, e o dano fica pronto ao lado, com a mira.
- O painel Dados encolhe para os dados livres e o log:
  - os 7 dados ficam numa linha;
  - Qtd., Modificador, expressão e fórmulas ficam atrás de "Mais dados";
  - *Rolar como*, *Pedir rolagem* e a regra fora de combate vão para o mestre num menu só.

### D. Paleta de comandos, Ctrl+K (pontos 1 e 8)

- Uma caixa de busca no meio da tela, que abre com Ctrl+K ou com uma lupa na barra do topo.
- Acha ações ("moldura", "chuva", "tocar trovão", "salvar sessão", "próximo turno"), combatentes ("Goblin 2" seleciona e leva a câmera até ele), cenas e tabelas.
- Cada resultado mostra o atalho de teclado, quando tem. Assim a pessoa aprende o atalho usando a paleta.
- É a direção mais barata: não muda tela nenhuma, só acrescenta um caminho.
- **Acha tudo o que existe (B-101, 2026-12-28):** também as opções de dentro das ferramentas, janelas e configurações, e os catálogos de monstros e magias. Escolher abre a ferramenta com a opção marcada; quando marcar já mudaria a cena ou a mesa de todos (moldura, mesa, grid, hora, regras), só leva ao lugar. Toda lista de opções entra na busca (`palette/toolOptions.ts`) ou nas exceções com o motivo: `server/test/palette-options.test.ts` lê as telas e o contrato e falha quando aparece uma fora.

### E. Linhas limpas (ponto 4)

- Nas listas de Iniciativa, Mobs, NPCs, Efeitos e Cenas, os ícones só aparecem ao passar o mouse ou com a linha selecionada.
- Fica sempre visível só o que muda o jogo de relance: o olho de oculto (como estado, não como botão) e o interruptor do efeito.
- No celular, que não tem mouse, os ícones vão para um "⋯" na linha.

### F. Menu radial (só se B não bastar)

- Para o toque longo no celular, um radial de até 8 fatias fixas em volta do token: Dano, Cura, Condição, Tocha, Mover, Mirar, Ficha, ⋯.
- Fica como alternativa a B: com 8 itens fixos é rápido, mas com mais que isso vira labirinto, como no Fantasy Grounds.

## Ajustes que não precisam de protótipo

São pequenos e de caminho claro. Podem entrar já, junto com a fase 4 ou antes:

1. **Preferências só em Configurações.**
   - *Reduzir efeitos* e *Câmera segue a vez* saem da barra do mapa.
   - *Animar rolagens* sai do painel Dados.
   - A regra de rolagem fora de combate fica só em Configurações → Mesa, e o painel Dados mostra só o estado dela, como etiqueta.
2. **Nomes do relógio:** "Descanso curto (1 h)" e "Descanso longo (8 h)" viram "Passar 1 h" e "Passar 8 h". Ou então aplicam o descanso de verdade, mas isso é decisão de produto, ver a pergunta 3.
3. **O + do painel Mobs** abre o mesmo painel Bestiário (na aba dele), em vez de uma segunda janela com o mesmo conteúdo.
4. **Sair** vai para o menu do nome, na barra do topo, junto com *Sobre*, como no celular.

## Decisões do dono (2026-12-14)

- **Direções A a E entram todas**, juntas numa página de teste: [fluxos-teste.html](fluxos-teste.html). F (radial) fica de fora.
- **Construir no modo Jogar: é possível que sim.**
  - No *Jogar*, a barra vertical de construir fica recolhida num botão só (martelo) na barra do mapa.
  - Um clique abre a barra inteira, sem trocar de modo. As teclas das ferramentas continuam valendo.
- **Os dois relógios viram um.**
  - A hora da aventura (dia e hora) manda sempre na luz do mapa.
  - O relógio do céu passa a ser o jeito visual de mexer nela.
  - A caixa "A luz do clima acompanha a hora" deixa de existir.
  - Isso mexe no contrato e no servidor (`clock` e `weather.minutes`), então entra na fase 4 como parte própria, com teste.
- **Ajustes sem protótipo:**
  - aprovados: 1, 2 e 4;
  - o 3 (bestiário) foi desfeito no mesmo dia. Com os modos, a janela pelo + do painel Mobs serve para pôr mob no meio do combate sem trocar de modo, então ficam a janela e o painel.

### Depois de ver o protótipo (2026-12-14)

- **Entram A, D e E, e o relógio único.**
- **B: a barra flutuante no clique do token sai.**
  - Motivo do dono: o clique comum (e o arraste) abriria opções toda vez e poluiria a tela.
  - O token continua como hoje:
    - o clique seleciona;
    - o arraste move;
    - as ações ficam no menu, que abre com o botão direito, o toque longo ou Enter.
  - Os menus do *chão* e dos *objetos* (baú, porta) entram. Eles abrem só pelo botão direito. O dono aprovou em 2026-12-14.
- **Construir mora no modo Preparar** (confirmado pelo dono). Entram aí todas as ferramentas de construir, como paredes, terreno, relevo e moldura.
  - No *Preparar*, a barra vertical fica sempre à vista, colada no mapa.
  - No *Jogar*, ela fica recolhida no martelo da barra do mapa. Serve para um ajuste rápido no meio da cena sem trocar de modo.
  - As teclas das ferramentas e a busca Ctrl+K funcionam nos dois modos.
  - O mestre troca de modo quando quiser; para os jogadores nada muda.
- **C: a barra de ação sai.**
  - O painel Dados e as abas da ficha no Selecionado continuam como hoje.
  - A decisão de tirar os ataques do Selecionado caiu junto.
  - Os ajustes de preferências do painel Dados (ajuste 1) continuam valendo.
- **D: a busca tem que cobrir o sistema todo.**
  - Toda ação que existe em botão, menu ou atalho entra na paleta: dos painéis, do mapa, do token, das configurações.
  - Se faltar algo, a busca perde a confiança e ninguém usa.
  - Na fase 4, as ações ficam num **registro único de comandos**, e a paleta e os atalhos leem esse registro.
  - Um teste confere que toda ação do inventário (levantamento da fase 1) está registrada.

