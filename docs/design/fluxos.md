# Fluxos e carga da interface (B-32)

Levantamento da fase 1 do [B-32](../backlog.md), feito em 2026-12-14 na branch `feat/ajustes-2.18`, para o dono aprovar antes da comparação com outras mesas (fase 2) e dos protótipos (fase 3). Nada mudou no app nesta fase.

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

## Pendente nesta fase

- O dono corrige *Uso* e *Momento* (e o que mais estranhar).
- Com o levantamento aprovado, a fase 2 compara com outras mesas virtuais e jogos: menu de contexto no chão e nos objetos, menu radial, busca de comandos (Ctrl+K), modos *Preparar* e *Jogar*, o raro atrás de "mais".
