# Lapidação da interface: auditoria e plano

Auditoria de UX/UI e de desempenho da 2.26.0, feita em 2026-12-29, e o plano para deixar o app com acabamento profissional. **Escolhidos por jpprestes1 e feitos em 2026-12-29 (B-106), à espera da aprovação do dono:** Forja (padrão), Astrolábio e Biombo do mestre, com o Grimório de hoje como quarta opção, e os menus novos em todos. Feltro, Cartógrafo e Cripta ficaram de fora. O desenho está em [lapidacao-teste.html](lapidacao-teste.html): seis temas e o app de hoje, com protótipo que responde a turno, seleção e dados.

**Pedido:** manter a essência e o conceito (Grimório sombrio), podendo redesenhar; manter todas as funções; seguir boas práticas de UX/UI; procurar ganho de desempenho.

## Conclusão

O conceito é bom e fica. Dois problemas tiram o ar profissional. O primeiro: **tudo na tela tem o mesmo peso**. Todo painel tem moldura completa, há até quatro botões dourados ao mesmo tempo e muito texto pequeno. O segundo: **o grimório é só moldura**. Por baixo dela há um painel escuro comum, com cartões empilhados, e todo combatente sem retrato vira duas letras num quadrado.

No desempenho, o mapa já foi muito trabalhado. O maior ganho fácil está fora dele: **o servidor manda os arquivos sem compressão**. Com gzip, a tela de entrada caiu de 3,8 s para 1,4 s no teste.

## Como foi feito

- App rodando com um mestre, um jogador no computador e um no celular, em combate; 19 fotos em 1440 × 900, 1920 × 1080, 1024 × 640 e 375 × 812.
- Medida automática de cada tela: tamanho dos alvos de clique, tamanho das letras e contraste. Texto sobre degradê ou textura não entra na conta do contraste.
- Leitura do código, do [guia visual](guia-visual.md), dos [fluxos](fluxos.md) e dos relatórios de QA.
- Referências na internet (no fim).

**Não avaliado:** leitor de tela, uso só com o teclado, iPhone de verdade e pessoas usando. O teste de desempenho do mapa rodou numa RTX 4070, que **não é a placa de referência** do projeto (integrada).

## O que já está bom (não mexer)

- Cinzel nos títulos, tokens, medalhão do céu, crítico e falha no dado.
- Contraste do texto comum: quase tudo passa de 4,5:1.
- Modos *Preparar* e *Jogar*, busca Ctrl+K com tudo, menu do botão direito no token.
- Celular do jogador em quatro abas, com a barra embaixo.
- Quase todos os botões só com ícone têm nome para leitor de tela.

## Achados

Gravidade: **alta** = atrapalha toda sessão; **média** = atrapalha às vezes ou passa má impressão; **baixa** = acabamento.

### Hierarquia

| # | Achado | Gravidade |
|---|---|---|
| H1 | **Quatro dourados ao mesmo tempo** no combate: *Mover*, *Próximo turno*, *Ficha* e *Rolar ataque*. O mesmo estilo diz "ferramenta ligada" e "ação principal". No *Bestiário*, há um por criatura. O guia pede um por painel. | alta |
| H2 | **Toda placa tem moldura completa:** cantoneiras, rebites, borda dupla, losango e filete. Com 5 a 8 painéis na tela, o enfeite compete com o conteúdo. | alta |
| H3 | **A vez aparece em quatro lugares:** topo, trilha, painel *Iniciativa* e brilho do token. A trilha ocupa 104 px de altura do mapa. | média |
| H4 | **"Sua vez!" parece um botão**, maior que *Passar a vez*, e não faz nada. O contraste é 3,4:1. | média |
| H5 | *Preparar/Jogar* muda metade da tela, mas é pequeno e o lado ativo quase não se destaca. | média |

### Espaço e organização

| # | Achado | Gravidade |
|---|---|---|
| E1 | **"Preparar a mesa" fica acima da iniciativa durante o combate.** Quem joga só com o grid, sem clicar em *Usar só o grid*, perde uns 400 px da coluna. | alta |
| E2 | **O painel *Dados* não cabe na tela.** Os ataques da ficha ficam dentro de uma lista fechada, e o log, que todos olham, fica depois de tudo. | alta |
| E3 | **Em 1024 × 640 o mapa fica com 480 px (47% da largura)**, e a trilha cobre parte dele. | média |
| E4 | Painel vazio ocupa o mesmo que cheio: *Nada selecionado* e *Sem combate* gastam uns 180 px cada. | média |
| E5 | Topo com sete ícones sem texto. Cinco têm borda e dois não (*Busca* e *Atalhos*), sem motivo. | média |

### Legibilidade e toque

| # | Achado | Gravidade |
|---|---|---|
| L1 | **Texto de 9 a 11 px**, como as explicações das *Configurações* (10 px). O guia diz que o mínimo é 12. | alta |
| L2 | **Alvos pequenos:** subir e descer na iniciativa têm 16 × 16 px; tirar condição, 18 × 18; vários ícones, 22 × 22. O mínimo da WCAG 2.2 é 24 × 24, com exceção para alvo bem espaçado. | alta |
| L3 | **No celular, a maioria dos alvos tem menos de 44 px:** 31 de 35 em *Dados*, 24 de 34 em *Ficha*. | alta |
| L4 | **Iniciais nos retratos com pouco contraste:** 2,2:1 no verde e 2,7:1 no azul. | média |
| L5 | **Ferramenta ativa cinza** quando a barra só tem ícones (janela estreita e celular); com texto, ela é bronze. Causa em *Defeitos*. | média |

### Celular

| # | Achado | Gravidade |
|---|---|---|
| C1 | **Fora da vez, a aba *Dados* é uma tela inteira de botões travados**, com o log fora da vista. | alta |
| C2 | Num mapa grande, o jogador abre com a cena inteira na tela e o próprio token vira um ponto. | média |
| C3 | O dado 3D e o cartão do resultado cobrem a ficha e a trilha. | baixa |

### Consistência

| # | Achado | Gravidade |
|---|---|---|
| X1 | `styles.css` tem 85 cores fixas diferentes, fora do tema. | média |
| X2 | 50 de 98 espaçamentos em `styles.css` fogem da escala de 4 px do guia. | baixa |

### Defeitos encontrados no caminho

1. **Ferramenta ativa cinza (L5):** o tema dá `color: "gray"` como padrão do `ActionIcon`, e `color={undefined}` cai nesse padrão. Em `MapToolbar` e `BuildHammer` (`client/src/map/BattleMap.tsx`), passar `"bronze"`.
2. **"Sua vez!" com letra clara no bronze (H4):** o `Alert` cheio de `InitiativePanel.tsx` não segue o contraste automático dos botões.
3. ***Usar só o grid* é um link dentro de um botão** (`SetupCard.tsx`): pelo teclado não dá para chegar nele.

## Desempenho

| Medida | Hoje | Com a mudança |
|---|---|---|
| Baixado na primeira entrada | 4,0 MB | 1,2 MB (gzip, medido) |
| Tela de entrada, 10 Mbps e 40 ms | 3,8 s | 1,4 s (medido) |
| O mesmo, com processador 4× mais lento | 4,9 s | 2,9 s (medido) |
| Seis jogadores entrando juntos, mestre com 10 Mbps de envio | ~19 s | ~6 s (calculado) |
| Uma mensagem de chat numa cidade grande, por pessoa | 54 KB | 17 KB (gzip, medido fora do socket) |

**Por que importa:** os arquivos saem da internet de casa do mestre. Quem abre no próprio computador do mestre não sente diferença.

- **Um arquivo só, de 2,8 MB**, tem tudo para todos. Dentro dele: textos dos três idiomas (468 KB; ~270 KB são dos dois que a pessoa não usa), gerador de cenas (171 KB, só do mestre) e navio, mundo e casas (~170 KB).
- **O estado inteiro vai a cada ação**, sem compressão, e os retratos vão junto. O ADR-05 descartou enviar só as diferenças; dá para melhorar sem mexer nisso.
- **O mapa usa 21 telas (canvas) empilhadas**, ~24 milhões de pixels em 1600 × 900. A documentação do Konva recomenda de 3 a 5 camadas. Aqui várias existem por causa da luz e da névoa, então é investigação, não promessa.
- **Mapa na RTX 4070:** zoom, arraste, token, ataques e chat com p95 de 6 ms. Sobram travadas únicas de ~150 ms no zoom e nos ataques. Sem vazamento: os programas da placa estabilizam em 159.

## Temas (falta escolher)

Recusados por jpprestes1 em 2026-12-29: a primeira proposta (genérica, só limpava os painéis) e o *Códice púrpura* (não gostou do tema). Na mesma conversa surgiu a ideia de **vários temas**. A página tem seis:

| Tema | Material | Marca própria | Cuidado |
|---|---|---|---|
| **Forja** | Ferro escuro, bronze gravado, brasa | Medalhão esmaltado com aro de metal | O mais próximo de hoje; a moldura não pode voltar para cada painel |
| **Mesa de feltro** | Feltro verde, nogueira, latão | Fichas de aposta | Verde perto de mapa de floresta |
| **Astrolábio** | Carta celeste, azul da noite, latão fino | Constelação sorteada pelo nome | É o que tem menos cara de masmorra |
| **Cartógrafo** | Papel de mapa, nanquim, vermelhão | Curvas de nível e letra riscada | Tema claro: cansa no escuro, bom de dia e na TV |
| **Cripta** | Pedra lavrada, luz de tocha | Letra entalhada na pedra | Cinza pode pesar em sessão longa |
| **Biombo do mestre** | Couro costurado, cartões de papel | Letra iluminada | Também é claro; pede o mapa aberto |

**O que é igual em todos:** os botões, o lugar deles e o significado das formas (círculo é aliado, quadrado é mob, hexágono é NPC, como hoje). Azul é aliado e vermelho é mob. Quem tem retrato continua com o retrato. As iniciais novas resolvem o contraste ruim de hoje (L4).

**Disposição é outra escolha:** *Com colunas* (como hoje) ou *Mapa aberto* (iniciativa em cartões no topo, ferramentas na lateral). Funciona em qualquer tema, mas é mais uma tela para manter e testar. Recomendação: lançar com colunas e tratar o mapa aberto como item separado.

### Mapa aberto (2026-12-30, no app como opção)

Com os temas prontos, o app ainda parecia a versão anterior: o esqueleto da tela não mudou. O protótipo [mapa-aberto-teste.html](mapa-aberto-teste.html) (um arquivo só, abre com dois cliques) mostra a outra disposição na Forja, com a lista única:

- **Em cima, a ordem:** estandartes na cor do token, com vida e condições; quem está na vez tem o maior.
- **Embaixo, quem age:** ataques, dados, o que já gastou e *Próximo turno*. Selecionar um alvo não troca quem rola.
- **À direita, quem sofre a ação:** a ficha só abre com alguém selecionado.
- **À esquerda:** ferramentas, zoom e andares numa régua só. As abas do topo abrem uma gaveta; *Combate* é a lista única, com quem está fora da luta no fim.

Mapa livre no protótipo, medido por amostra de pontos: 71% da área do app sem ficha e 60% com ela em 1440 × 900; 58% e 39% em 1024 × 640. O botão *Onde foi parar* tem a tabela das funções.

**No app (2026-12-30):** entrou como opção em *Configurações*, com as colunas como padrão; falta o dono aprovar ([ADR-32](../adr/ADR-32-disposicao-da-tela.md)). O que mudou em relação ao protótipo: os andares ficaram no botão do canto; *Combate* do mestre tem *Luta* e *Elenco*; as três últimas linhas do log aparecem em cima da barra; cada tema corta o estandarte de um jeito (ponta na Forja, redondo no Astrolábio, rabo de andorinha no Biombo, losango no Grimório). O celular continua com a tela dele. Fotos: [antes e depois](previas/lapidacao/mapa-aberto-antes-depois.png) e [os quatro temas, a gaveta, o Preparar e o jogador](previas/lapidacao/mapa-aberto-app.png).

### Como os vários temas funcionariam

- **Preferência de cada aparelho**, em *Configurações*, ao lado das outras de `DicePrefs`. Não passa pelo servidor.
- **Um tema é um conjunto de valores**, não uma tela: cores, letra dos títulos, raio, textura, moldura e a função que desenha o medalhão. Nenhum componente pergunta qual é o tema.
- **Pré-requisito:** tirar as 85 cores fixas de `styles.css` (X1) e o `forceColorScheme="dark"` de `main.tsx`, que impede temas claros.
- **O mapa não muda com o tema:** chão, luz, objetos e tokens são da cena e iguais para a mesa toda.
- **Custo por tema novo:** contraste conferido, fotos das telas principais no computador e no celular. Por isso começar com **dois**, um escuro padrão e um claro, e somar os outros depois.
- Decisão de produto nova: vira ADR.

**Lista única (em todos):** quem está em combate aparece uma vez só, com vida e condição na linha da iniciativa. *Mobs* e *Aliados* deixam de repetir os mesmos nomes; quem está fora da luta fica numa linha própria. As ações desses painéis (criar, pôr em campo, limpar) precisam de lugar no desenho final antes do código.

**De onde vieram os critérios:** [Frontend Design](https://github.com/anthropics/skills/tree/main/skills/frontend-design) (partir do mundo do assunto, uma marca forte e o resto quieto), [Impeccable](https://github.com/pbakaus/impeccable) (sem cartão dentro de cartão, sem rótulo em caixa alta, sem barra lateral colorida), [Web Interface Guidelines](https://github.com/vercel-labs/web-interface-guidelines) (foco visível, números alinhados, resultado anunciado ao leitor de tela). Do [UI/UX Pro Max](https://github.com/nextlevelbuilder/ui-ux-pro-max-skill) só entrou a lista de conferência: ele escolhe estilo num catálogo por categoria, o que puxa para o genérico.

## O que muda no desenho

1. **Uma ação principal cheia por área.** Estado ligado (ferramenta, modo) usa outro sinal, com cor própria em cada tema.
2. **Sem moldura por painel.** A coluna inteira é uma folha; título, pauta e espaço separam os assuntos.
3. **Uma informação, um lugar.** A vez aparece no medalhão grande da coluna e no brilho do token.
4. **O que se usa fica à vista; o raro fica a um clique**, sempre no mesmo lugar (⋯ ou *Mais opções*).
5. **Mínimos:** texto de 12 px; alvo de 24 px no mouse e 44 px no toque.
6. **Vazio é uma linha**, com o botão do próximo passo.

### Nenhuma função some

| Função | Hoje | Proposta |
|---|---|---|
| Voltar turno, *Encerrar*, *Iniciativa de novo*, *Atrasar* | botões na *Iniciativa* | ⋯ ao lado de *Próximo turno* |
| Rolar de novo, subir, descer | três ícones na linha | ⋯ da linha |
| Vida temporária, desfazer, vida cheia | três botões | ⋯ ao lado de *Cura* |
| Tocha, esconder, tirar do mapa, remover | *Mais* e *Remover* | o mesmo ⋯ e o menu do token |
| *Rolar como*, *Pedir rolagem* | topo de *Dados* | *Rolar como* no título; *Pedir rolagem* em *Mais opções* |
| Quantidade, modificador, fórmula, crítico, rolagem oculta | sempre abertos | *Mais opções*, que lembra se ficou aberta; a oculta mostra o estado |
| Magias e rolagens salvas | listas fechadas | junto dos ataques; muitas viram lista com busca |
| Log em outra janela | ícone em *Dados* | aba *Log e chat* |
| Atalhos, tutoriais, *Sobre* | ícones no topo | menu do nome e Ctrl+K |
| Zoom e *Ajustar* | barra do mapa | canto do mapa, com andares e céu |

**Já recusado e fora daqui** ([fluxos.md](fluxos.md)): barra flutuante no clique do token, barra de ação do personagem e menu radial. As duas abas no *Dados* mexem num painel que a decisão de 2026-12-14 mandou deixar como estava; por isso precisam de aprovação.

## Plano

Cada fase é um PR, com fotos de antes e depois. Tamanhos: P = sessão curta, M = uma sessão, G = dividir.

### Fase 1 — Entrada rápida (P)
- Gerar `.br` e `.gz` no build e servir conforme o navegador aceita.
- **Onde:** `scripts/build.mjs`, `server/src/static.ts`; conferir `scripts/package.mjs` e o Docker.
- **Pronto quando:** a primeira entrada baixa até 1,3 MB; teste confere `Content-Encoding`, `Vary` e o arquivo sem compressão para quem não aceita.

### Fase 2 — Base visual (M)
- Os três defeitos acima; H1, H2, H4, H5, L1, L2, L4, X1 e X2.
- **Antes do código:** desenhar na página de teste, no tema escolhido, *Preparar*, *Bestiário*, ficha, janelas e 1024 × 640.
- Temas como conjunto de valores, com o padrão e um claro; medalhão do tema em `CombatantAvatar`; `Panel` perde a moldura; entram o estilo "ligado" e os tamanhos mínimos.
- Cores e espaçamentos de `styles.css` passam a vir do tema.
- **Onde:** `client/src/theme.ts`, `styles.css`, `components/Panel.tsx`, `CombatantAvatar.tsx`, [guia-visual.md](guia-visual.md).
- **Pronto quando:** nenhum texto abaixo de 12 px nem alvo abaixo de 24 px nas telas da auditoria; uma ação principal cheia por área; textura das folhas sem custo no teste de desempenho; todas as telas fotografadas.

### Fase 3 — Tela do mestre (M)
- Topo com busca à vista e nomes nos botões; a vez no medalhão da coluna, no lugar da trilha; zoom no canto (H3, E5).
- *Preparar a mesa* some com o combate ativo (E1); vazios em uma linha (E4).
- **Modo foco:** uma tecla recolhe e devolve as duas colunas (E3). Recolher cada uma já existe.
- **Onde:** `Shell.tsx`, `SetupCard.tsx`, `EmptyState.tsx`, `map/InitiativeTrack.tsx`, `MapToolbar` em `BattleMap.tsx`, `palette/commandList.ts`, `tour/trailList.ts`.
- **Pronto quando:** em 1024 × 640, o modo foco deixa mais de 90% da largura para o mapa; tutoriais e Ctrl+K continuam achando tudo.

### Fase 4 — Painéis de jogo (G)
- 4a: *Dados* em duas abas, com os ataques à vista (E2). Enter no campo de valor continua rolando dano, e *Cura* vira botão com nome (queixa do QA).
- 4b: *Selecionado* e *Iniciativa* mais compactos, com ⋯.
- **Onde:** `DicePanel.tsx`, `RollLog.tsx`, `SelectedPanel.tsx`, `HpControl.tsx`, `InitiativePanel.tsx`.
- **Pronto quando:** em 1440 × 900, vida, ataques, dano e dados livres cabem sem rolar; cada linha da tabela de funções foi conferida; o cenário `chat` não piora.

### Fase 5 — Celular (M)
- Fora da vez, *Dados* mostra a reação e o log (C1); topo diz quantos faltam para a vez.
- Alvos de 44 px (L3); o mapa abre no próprio personagem (C2); resultado do dado sem cobrir a ficha (C3).
- **Onde:** `MobileShell.tsx`, `DicePanel.tsx`, `map/BattleMap.tsx`, `DiceOverlay.tsx`.
- **Pronto quando:** nenhum alvo abaixo de 44 px nas quatro abas em 375 px; conferido num iPhone e num Android.

### Fase 6 — Acesso e avisos (M)
- Tamanho da interface por aparelho: 100, 115 e 130%.
- Leitor de tela avisa a mudança de vez; percurso só com o teclado; alternativa ao arraste onde faltar.
- Avisos que o QA pediu: personagem caído e masmorra no escuro sem visão ligada (B-102).
- **Pronto quando:** um combate inteiro feito só pelo teclado, com o foco sempre visível.

### Fase 7 — Desempenho a fundo (G)
Uma medição por passo, na placa de referência. O que não pagar sai.
- 7a: carregar só o idioma em uso, e as janelas e ferramentas do mestre só para ele. Meta: arquivo principal do jogador 30% menor.
- 7b: comprimir as mensagens grandes do socket e mandar cada retrato uma vez só. Medir o processador do mestre com seis jogadores.
- 7c: ver quais camadas do Konva podem se juntar sem mudar o visual; achar a travada do primeiro zoom.

Com vários temas, a fase 2 vira G: 2a, valores no lugar das cores fixas, sem mudar o visual; 2b, tema padrão; 2c, segundo tema e a escolha em *Configurações*.

**Ordem:** 1 e 2 primeiro; a 1 não depende do tema escolhido. A 3, a 4 e a 5 dependem da 2; a 6 vem depois delas. A 7 pode andar em paralelo, menos onde toca os mesmos arquivos.

## Riscos

- **Quem já usa vai procurar botão que mudou de lugar.** Ctrl+K acha tudo, e o CHANGELOG traz a lista "onde foi parar".
- **Tutoriais apontam para botões da tela:** conferir em toda fase a partir da 3.
- **Textos maiores em inglês e espanhol:** fotografar nos três idiomas com a coluna na largura mínima.
- **Compressão no socket gasta processador do mestre:** por isso é medida à parte (7b).

## Referências

Sobre mesas virtuais só há notas de versão e relatos de usuários, não estudos formais.

- **[Foundry 13](https://foundryvtt.com/releases/13.332):** barra lateral recolhida por padrão, para o olho ir ao mapa; campo de chat visível em qualquer aba. Base do modo foco e da aba de log. Existe um [módulo que traz de volta o visual antigo](https://foundryvtt.com/packages/classic-ui): mudar tudo de lugar tem custo.
- **[Owlbear Rodeo 2.1](https://blog.owlbear.rodeo/owlbear-rodeo-2-1-release-notes/):** só as ações comuns à vista, o resto num menu. Base do ⋯. Na [2.2](https://blog.owlbear.rodeo/owlbear-rodeo-2-2-release-notes/), a barra do celular começa pequena.
- **[Relatos no EN World](https://www.enworld.org/goto/post?id=9728249):** as queixas que se repetem são tela cheia demais e ícones pequenos.
- **Nielsen Norman Group:** [mostrar primeiro o essencial](https://www.nngroup.com/articles/progressive-disclosure/) e [ícone precisa de texto](https://www.nngroup.com/articles/icon-usability/).
- **WCAG 2.2:** [tamanho mínimo do alvo](https://www.w3.org/WAI/WCAG22/Understanding/target-size-minimum.html), [contraste de peças da tela](https://www.w3.org/WAI/WCAG21/Understanding/non-text-contrast.html) e [arraste com alternativa](https://www.w3.org/TR/WCAG22/).
- **[Konva](https://konvajs.org/docs/performance/Layer_Management.html):** número de camadas.
