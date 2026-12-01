# Backlog — melhorias da mesa

Branch contínua (a 2.8.0 saiu de `feat/melhorias-da-mesa` com os blocos A–D, a 2.9.0 de `feat/melhorias-da-mesa-2` com E–K; a 2.10.0 de `feat/melhorias-visuais` com L–M; a 2.11.0 de `fix/dados-e-nevoa` com N): melhorias, adições e correções que entram aos poucos, sem PR nem versão até haver um escopo bom para subir. Cada item pronto ganha `[x]` aqui e uma linha em `## [Não lançado]` no CHANGELOG; decisões que mudam a SPEC vão para lá no mesmo commit.

Regras que valem para tudo: o app registra, não aplica regras (ADR-06); permissões no servidor; dado novo sensível passa pelo filtro de `view.ts` com teste; tudo novo entra no arquivo de sessão (e no teste de proteção do save); textos novos já nascem traduzíveis (depois da base de i18n).

Ordem sugerida: a base primeiro (protege o resto), depois por assunto. Dá para trocar a ordem a qualquer momento.

## A. Base
- [x] **Teste de proteção do save:** preenche todos os campos de combatente, template, efeito, clima etc., salva, carrega e compara. Campo novo esquecido no arquivo de sessão faz o teste falhar. (`server/test/save-guard.test.ts`; já achou um bug: dono do estado de antes de Transformar não era religado ao carregar.)
- [x] **Base de i18n:** `client/src/i18n/` (catálogo pt-BR como fonte, en e es por cima, `t()`/`useT()`, idioma do navegador por padrão, menu de idioma na entrada, no topo e no menu do celular). Já traduzidos: tela de entrada, barra do topo, menu e abas do celular, botões das confirmações. O resto migra aos poucos (ver F).

## B. Ficha
- [x] **CA e atributos** em aliados, mobs, NPCs, conjurados e templates. Obrigatórios: vida, CA e bônus de iniciativa; opcionais: FOR, DES, CON, INT, SAB, CAR (modificador = ⌊(valor − 10) ÷ 2⌋, sem teto). Com DES preenchida, a iniciativa vem dela (sobrescrevível). CA e atributos de mob/NPC **escondidos dos jogadores** (filtro + teste). Arquivo antigo: CA vazia, mostrada "—".
- [x] **Testes de atributo pela ficha:** clicar em "SAB +3" rola d20 + 3 ("Thorin (Jorge) · Teste de SAB").
- [x] **Tamanho das criaturas:** Miúdo (divide a casa), Pequeno/Médio 1×1, Grande 2×2, Enorme 3×3, Imenso 4×4. Token cobre as casas; o servidor confere todas as casas ocupadas; régua conta da borda. Padrão Médio (arquivo antigo também).
- [x] **Vida temporária:** campo à parte; o dano consome primeiro.
- [x] **Testes contra a morte:** aliado a 0 de vida ganha 3 sucessos / 3 falhas e botão de rolar o d20 (só marca; a mesa decide).
- [x] **Recursos por descanso:** contadores livres ("Fúria 3/3", "Ki 5/5") com descanso curto/longo enchendo.
- [x] **Rolagens salvas:** "Espada longa: +5 / 1d8+3" guardado no personagem e rolado com um clique.
- [x] **Inventário e moedas** simples (PO, PP, PC), só registro.

## C. Combate
- [x] **Jogador passa a vez:** botão para quem está na vez (dono do personagem ou do conjurado); o servidor avança como o *Próximo turno*; log "Thorin (Jorge) passou a vez".
- [x] **Atrasar a vez:** "agir depois de…" e reentrar na ordem.
- [x] **Ações do turno:** Ação, Ação bônus, Movimento e Reação marcáveis, zerando na vez de cada um.
- [x] **Lembrete de Concentração:** quem concentra e toma dano recebe o aviso "Teste de Concentração: CD X" (metade do dano, mínimo 10). Só lembra.
- [x] **Grupos de mobs na iniciativa:** "Goblin 1–6" numa linha só.
- [x] **Chefes:** ações lendárias, resistências lendárias e habilidades de Recarga (d6 no começo do turno), só para o mestre.
- [x] **Alcance / aura visível:** círculo leve em volta do token (ex.: 10 ft, aura de 30 ft).

## D. Mapa
- [x] **Colocar no mapa pelo celular:** *Colocar no mapa* na Ficha troca para a aba Mapa e espera o toque onde entra (modo de posicionar dos conjurados, com régua). Serve para personagem e invocações.
- [x] **Ping:** segurar o clique/dedo num ponto faz um círculo pulsar para todos, com o nome de quem marcou.
- [x] **Desenho livre** do mestre (setas, círculos, marcações).
- [x] **Portas e paredes simples** (linhas que bloqueiam visualmente; prepara a névoa de guerra).
- [x] **Vários mapas na sessão:** o mestre prepara e troca com um clique, cada mapa com os seus tokens.

## E. Mestre
- [x] **Mostrar para a mesa:** imagem ou texto (carta, retrato, mapa do tesouro) que abre na tela de todos.
- ~~**Encontros prontos:**~~ coberto pelas cenas (bloco D): cada cena já guarda mapa, mobs, posições e clima. Não precisa de outra coisa.
- [x] **Notas privadas do mestre** por mob/NPC (e aliados).
- [x] **Descrição pública** de mob/NPC (e no template), que todos veem: "Avanthir, o Sábio — dragão ancião de neve…".
- [x] **Rolagem secreta por um jogador:** o mestre rola (ex.: Percepção) com o modificador do personagem sem o jogador ver.

## F. Produto
- [x] **Sobre / Créditos:** versão, licenças de terceiros (biblioteca e sons dos dados, MIT; fontes, OFL; ícones Tabler, MIT…) e crédito do SRD 5.1 (CC-BY 4.0) se usarmos texto dele (hoje não usamos). Nada de "D&D" e outras marcas da Wizards no app.
- [x] **i18n completo: inglês e espanhol.** Em partes: 1. combate; 2. mapa, ambiente e mesa; 3. erros do servidor; 4. mensagens automáticas do log. O que a mesa digita (nomes, notas, pedidos de rolagem) fica como foi escrito. Migrar os textos do client para o catálogo; mensagens de erro do servidor viram códigos traduzidos no client; escolha do idioma (padrão: o do navegador).

## G. Névoa de guerra
Em três partes (cada uma um commit), decididas com o mestre: visão da mesa **compartilhada** (o que um vê, todos veem); área já explorada fica **escurecida e sem os inimigos atuais**.
- [x] **1. Névoa pintada pelo mestre:** o mapa começa coberto para os jogadores; ferramenta *Névoa* com pincel (1, 3 ou 5 casas) e retângulo para revelar ou cobrir, *Revelar o mapa* e *Cobrir tudo*. O mestre vê através (bruma translúcida). Mobs, NPCs, efeitos, desenhos e paredes cobertos não vão para os jogadores. Uma névoa por cena, no arquivo de sessão.
- [x] **2. Revelar o cômodo:** com a ferramenta *Névoa*, um clique dentro de uma sala revela tudo até as paredes e portas fechadas (usa as paredes do bloco D).
- [x] **3. Visão dos personagens:** cada aliado no mapa revela em volta dele (raio pela luz do clima e *Visão no escuro*), com paredes e portas fechadas bloqueando a linha de visão; o que já foi visto fica explorado (escurecido, sem os inimigos de agora).

## H. Ajustes do que já existe (vindos do jogo)
- [x] **Ping sem atrapalhar o arrasto:** hoje segurar para arrastar a visão ou um token também dispara ping. Arrastar cancela o ping; no computador o ping passa a ser Alt+clique (ou botão do meio), e segurar parado fica só para o toque.
- [x] **Numeração dos mobs pelos nomes em uso:** template e *Invocar* (antes *Conjurar*) numeram cada um por conta própria e repetem nomes ("Zumbi 1" duas vezes). O número novo continua do maior "Zumbi N" que já existe.
- [x] **Iniciativa rolada uma vez só:** o jogador rola a própria iniciativa uma vez por combate; rolar de novo ou mudar o valor fica com o mestre.
- [x] **Cor do alcance/aura** escolhível (hoje é a cor do token).
- [x] **"Conjurar" vira "Invocar"** em toda a interface (botões, avisos, log, README).
- [x] **Descanso curto/longo: quem faz:** cada jogador no próprio personagem (com confirmação, só fora de combate, no log) e o mestre *Descanso para todos*.

## I. Regras da mesa (opções que o mestre liga)
- [x] **Movimento por turno:** em combate, cada um só move o próprio token na sua vez; fora de combate, livre; o mestre sempre. Validado no servidor. Muda o "movimento livre" do ADR-06 para uma opção da mesa.
- [x] **Invocar só na sua vez** quando estiver em combate.
- [x] **Lembrete de escuridão:** com a luz do clima em *Noite* ou *Luar*, aviso para quem não tem visão no escuro (marca "Visão no escuro" na ficha). Só informa.

## J. Interface
- [x] **Painel do mestre em abas:** a coluna da esquerda está poluída; separar em abas (ex.: Combate, Mapa e cenas, Ambiente (clima e som), Mesa (bestiário, jogadores, sessão, convite)).
- [x] **Recolher as colunas por completo:** botão na borda (e arrastar até o fim) para esconder a coluna e dar o espaço ao mapa; bom no iPad.
- [x] **Log de dados em outra janela:** abrir o log numa janela própria para arrastar para outro monitor (no navegador e no app do mestre).

## K. Combate avançado
- [x] **Chefe com fases:** várias barras de vida em sequência (fase 1, 2, 3…); zerou uma, começa a próxima com aviso no log (e, se quiser, nome e CA novos).
- [x] **Efeitos que andam com o token:** um efeito de área preso a um combatente (ex.: espírito protetor do clérigo) acompanha o token quando ele anda.

## L. Cara de jogo (2.10.0)
Release de interface e fluxo: o produto com cara de jogo de tabuleiro, sobre a base do guia visual (tema, fontes, cores e componentes ficam). Arte gerada no código só entra se ficar caprichada: cada peça passa por protótipo visual aprovado antes de ir para o app. Tudo animado desliga com *Reduzir o clima*.
- [x] **1. Revisão de usabilidade:** mestre (sessão vazia e combate) e jogadora nova no celular, mais a tela mínima. Bom: dano em 2 ações, condição em 3, abas do celular claras. Os achados viraram os itens abaixo (marcados *revisão*).
- [x] **Ganhos rápidos** (*revisão*, antes do kit visual):
  - [x] **+ Mobs no painel Mobs na batalha** (agora só *Mobs*, botão **+**): abre o bestiário ali mesmo (hoje fica na aba Mesa, no fim, e o painel só diz "adicione pelo bestiário").
  - [x] **Faixa na ficha de quem chega no meio do combate:** "Role sua iniciativa" e "Colocar no mapa" enquanto faltar (hoje só aparece "Sem iniciativa" na aba Combate).
- [x] **2. Kit visual:** geradores de textura e moldura (metal, pedra, madeira, pergaminho) num lugar só, reaproveitados por tokens, paredes e painéis. Ícones de jogo do game-icons.net (CC BY 3.0, crédito no *Sobre*; exceção registrada na SPEC ao "só Tabler").
- *Decidido nos protótipos (HTML fora do repositório):* moldura **A, bronze forjado** (bronze no aliado, ferro no mob, prata no NPC, rebites, cor do token numa faixa por dentro) para aliados, mobs, NPCs e pets; estados na vez (halo e arcos de luz girando), selecionado (tracejado andando) e caído (cinza com caveira). **Chefe** (marca própria, pública): moldura de carta (inspirada nas cartas de jogo, sem copiar): ferro escuro com arco gótico e rubi no alto, filete de ouro com volutas nas quinas, rubis lapidados nos lados, caveira de ouro acima da barra de vida; sempre quadrada. Fita e barra de vida do chefe com a mesma estética (a definir no item 4 e nas placas). **Placas:** plaquinha de metal (bronze; prata no NPC; menor no pet) só no hover/seleção, **fita de pergaminho** sempre no chefe, **só o número** (sempre, num escudinho no canto de cima à esquerda do token) em mobs repetidos. **Barra de vida H2**, pílula forjada leve: formato da barra de hoje, fio de bronze, calha funda, marcas a cada 25%, losangos nas pontas, cores do tema, dano fantasma.
- [x] **3. Tokens:** moldura por tipo (aliado, mob, NPC, invocado), estados (na vez, selecionado, escondido, caído), placa do nome, condições como ícones em volta do token. *Revisão:* mobs de mesmo nome ganham selo com o número ("Goblin 2" hoje só aparece no hover; no celular nem isso); o rótulo não pode cobrir os vizinhos.
- [x] **4. Barra de vida com cara de jogo:** moldura, marcas, vida temporária como escudo, dano fantasma, fases do chefe; o mesmo estilo no painel.
- [x] **5a. Paredes livres e desfazer:** pontas da parede em qualquer ponto (centésimos de casa) ou nos cantos; *Desfazer* e Ctrl+Z para a última parede/porta colocada ou apagada.
- [x] **5b. Texturas de paredes e portas:** pedra lavrada, rocha bruta e madeira (por cena), porta de madeira com ferragem, porta aberta girada com arco, marcas de trancada e secreta para o mestre, portas duplas abrindo cada folha para a sua ponta; espessura escolhida por parede (0,1 a 1 casa).
- [x] **5c. Mesa e vinheta:** madeira escura (padrão), couro com costura ou ardósia por cena; mapa pousado com sombra e borda escurecida; vinheta na área do mapa (some com *Reduzir o clima*).
- [x] **6. Efeitos:** *(feito: números de dano/cura para todos via `fx:hp`, tremida, onda da vez, câmera segue a vez, brilho no crítico e rachadura na falha (placa no mapa e log), partículas em Envenenado, Atordoado, Enfeitiçado e Inconsciente)* números de dano/cura subindo do token, tremida ao tomar dano, destaque no início da vez (*revisão:* hoje a vez quase não aparece no mapa, só o anel muda), brilho no crítico/falha do d20, partículas leves em algumas condições.
- [x] **7. Interface geral:** *(feito: trilha de iniciativa no topo do mapa, textura nos painéis, divisórias, microanimações, avisos e estados vazios, tela de entrada)* trilha de iniciativa no topo do mapa, textura sutil nos painéis, divisórias, microanimações, avisos e estados vazios no estilo do jogo, tela de entrada.
- [x] **8. Fluxo:**
  - [x] Menu de contexto no token (dano, cura, condição, esconder, remover) e atalhos de teclado com ajuda (`?`); hoje não há nenhum dos dois. *(feito: menu de contexto e atalhos com ajuda no `?`)*
  - [x] *Revisão:* cartão **Preparar a mesa** na sessão vazia (Mapa → Monstros → Convidar jogadores, cada passo leva ao lugar; some quando a mesa estiver montada).
  - [x] *Revisão:* painel **Selecionado** com as ações raras (Tirar do mapa, Invocar, Tocha, Alcance, Ocultar) num menu *Mais* e *Remover* isolado.
  - [x] *Revisão:* **Limpar campo** sai da barra do topo (aba Mesa → Sessão ou menu).
  - [x] *Revisão:* ataques salvos do personagem como botões rápidos na aba **Dados** do jogador.

## M. Correções antes de lançar a 2.10.0 (anotadas no jogo)
Bugs:
- [x] **Cobrir tudo** some com mobs, NPCs e o "?" logo no primeiro clique (hoje precisa de dois). Cobrir (pincel, cômodo ou tudo) não deixa mais marca de "visto por último".
- [x] NPC já encontrado fica sempre à vista, com o token e sem "?" (corrigido na 2.11.0: a 2.10.0 tinha lido o pedido ao contrário). Some ao cobrir o lugar, com *Cobrir tudo* ou ao ser ocultado.
- [x] Mob caído (0 de vida): só o mestre vê a caveira; os jogadores também devem ver (sem receber a vida).
- [x] Trocar de cena e mexer no mapa às vezes deixa os jogadores sem a imagem do mapa (resolvia com recarregar). O cliente confere a versão da imagem em cada estado e pede de novo se ficou para trás; imagem que não abre tenta mais duas vezes.
- [x] O mestre vê os valores da iniciativa dos mobs antes de os dados terminarem de rolar na tela.
- [x] Efeito preso ao token só acompanha depois de soltar o token; deve ir junto enquanto arrasta.
- [x] Janela *Sobre*: o título e o X rolam junto com o texto.
- [x] Tamanho máximo da casa do grid (400 px) pequeno para mapas muito grandes. Agora até 1000 px, com o controle em escala logarítmica.
- [x] iPad: *Destacar o log* abre outra aba; em tela de toque, ele deve flutuar na própria mesa.
- [x] Tradução: duração das condições aparece como "Rounds" em português. Agora "rodada" em toda a interface em português.
Decisões e novidades:
- [x] Visão dos personagens em mapa aberto revela demais (de dia são 120 ft). Decisão: alcance por cena (30, 60, 120 ft ou pela luz do clima).
- [x] Desenho para os jogadores (setas?), com o mestre podendo apagar os de todos. Decisão: só setas; cada um apaga as suas, o mestre apaga todas.
- [x] Borracha de verdade no desenho e nas paredes/portas: apaga só por onde passa, arrastando.
- [x] Efeito de mapa novo: **Luz sagrada**. Escolhida a versão "Guardiões com redemoinho": brilho no meio, riscos girando e luzinhas rondando a borda.
- [x] Levantar personagem caído: botão próprio (1 de vida ou o valor da cura) além de levantar ao receber cura. Decisão: botão *Levantar* (1 de vida) no Selecionado e no menu do token; a cura continua levantando.

## N. 2.11.0 (anotado no jogo depois da 2.10.0)
- [x] Tochas fixas no mapa, em três desenhos à escolha, em qualquer ponto, com a luz da tocha dos tokens.
- [x] Andar com o mapa por W, A, S, D, em qualquer ferramenta (Área, Paredes e Dano mudam para Q, G e X).
- [x] Engasgos nos outros aparelhos ao liberar névoa e abrir portas.
- [x] Dados 3D presos à espera dos sons.
- [x] Coluna da esquerda empurrando o mapa.
- [x] Engasgo ao mover token: os painéis ainda redesenham. *(feito em 2026-11-11, branch `feat/campanha`: medido com 10 mobs, 200 objetos e névoa; as abas escondidas do mestre e o log redesenhavam a cada envio; com `memo` nos painéis das abas e em cada entrada do log, de ~11.500 para ~950 componentes por movimento)*

## Plano depois da 2.11.0 (aprovado em 2026-11-02, revisto em 2026-11-03; fases 0, 2, 3, 5 e 6 saíram na 2.12.0)
Fases na ordem combinada, todas num **pacotão só** (a próxima versão), na branch `fix/correcoes-rolagem-efeitos`, como foi com a 2.10 e a 2.11. Primeiro o que mexe na jogatina; ordem por importância (2026-11-03): 0, 2, 3, 5, 6 e depois a 4; **hospedagem e instalador ficam por último**, talvez numa subida à parte. A ordem pode mudar. Dúvidas abertas ficam junto da fase e são respondidas quando ela começar.

### Fase 0. Correções
- [x] Rolagens de armas não respeitam a trava do mestre. Reproduzido: o servidor já recusava (aviso "O mestre travou as rolagens"), mas os botões da ficha (ataques, testes de atributo, teste contra a morte) pareciam liberados. Agora usam a mesma trava do painel Dados (`client/src/rollLock.ts`), apagados e com a dica do porquê.
- [x] Jogador consegue pôr efeito de mapa fora da vez. Virou a regra da mesa *Efeitos só na sua vez* (fixar e transformar; desligar e remover continuam livres, para acabar concentração fora da vez).

### Fase 2. Acabamento
- [x] Ícone novo do executável (barra do Windows e abertura do app), com protótipo. Escolhido o C, placa de couro com o d20, sem o nome (gerado por `npm run icon`, agora no Electron).
- [x] Couro como padrão do fundo da mesa em volta do mapa, o mesmo da tela de login. Sessões salvas antigas não mudam sozinhas.
- [x] Cor do grid, por cena (painel Mapa, abaixo de *Mostrar grid*; preto fica sem campo).
- [x] Tooltips mais bonitos, com protótipo. Escolhido o 5, pergaminho com título (`TipTitle` nas ferramentas do mapa).
- [x] Ctrl+Z em desenho livre, setas, círculos e tochas (hoje só paredes). Histórico único em `client/src/map/mapHistory.ts` (era `wallHistory.ts`); cada ferramenta desfaz o dela; ação nova `maptorch:remove`.
- [x] Engasgo ao mover token (pendente da 2.11.0, no bloco N). *(feito em 2026-11-11, branch `feat/campanha`: medido com 10 mobs, 200 objetos e névoa; as abas escondidas do mestre e o log redesenhavam a cada envio; com `memo` nos painéis das abas e em cada entrada do log, de ~11.500 para ~950 componentes por movimento)*

### Fase 3. Dano na ficha
- [x] Armas no template, com dano ("Martelo de pedra" 1d6+2): o mob criado já vem com elas e o mestre escolhe qual usar ao rolar (ficha ou ataques rápidos do painel Dados).
- [x] Magias e habilidades guardam o dano: campo aberto mais dano, genérico (magias e recursos; o nome do que rolou vai para o log).

### Fase 5. Mesa e mapa
- [x] Dois sons ambientes ao mesmo tempo (chuva e taverna), com a música por cima. Canal novo `ambient2` (*Segundo ambiente* no painel Som).
- [x] Aba de configurações, juntando as opções espalhadas. Decisão (2026-11-03): engrenagem no topo, para todos, com *Mesa* (só o mestre: regras da mesa, rolagens fora de combate, o que os jogadores veem) e *Este dispositivo* (idioma, volume, animação dos dados, efeitos reduzidos, câmera segue a vez). O painel *Regras da mesa* da aba Mesa saiu (foi para lá).
- [x] Pedido do mestre da mesa: regra *Esconder dano e cura dos inimigos* (os jogadores param de ver os números que sobem dos mobs e NPCs; os dos aliados continuam).
- [x] Mestre insere jogadores nas cenas. Decisão: levar o grupo ao abrir (*Levar o grupo ao abrir* no painel Cenas; depois de abrir, um clique no mapa e todos chegam juntos em volta do ponto; ação `allies:gather`).

### Fase 6. Mapa vivo
- [x] Ficha completa em modal (pedido em 2026-11-03, antes do pincel): no computador, dois cliques no boneco (mapa, lista, iniciativa) ou o botão *Ficha* abrem a ficha inteira numa janela grande; o painel *Selecionado* vira um cartão de combate (vida, CA e atributos, condições, espaços de magia, recursos). Jogador: só os próprios; mestre: qualquer um. Celular igual. Protótipo aprovado.
- [x] Painel Dados: ataques e magias em campos com busca (no lugar dos botões); magia com *Acerto* (bônus de ataque mágico) rola o d20 como ataque; sem acerto, só o dano.
- [x] CA opcional em tudo (personagem, mob, NPC, template); campo de dano do painel Dados limpo depois de rolar o dano (pedidos de 2026-11-03, depois do teste da semana).
- [x] Pincel de efeitos, só do mestre (ferramenta *Pincel*, E): pinta casa a casa (1, 3×3, 5×5), apagar e desfazer; o mesmo tipo vira um efeito só (`MapEffect.cells`), que liga, transforma e remove. Protótipo aprovado em 2026-11-03.
- [x] Baús no mapa, podem ser invisíveis e ter loot que o mestre adiciona, com protótipo. Desenho aprovado em 2026-11-03: [docs/design/baus.md](../design/baus.md) (abre para todos, contagem para escolher, d20 automático na disputa, mestre dá a qualquer momento, armas viram itens que se empunham).

## Cenário (2.13.0, branch `feat/cenario`, combinado em 2026-11-03)
Antes das fases 4 e 7. Desenho em [docs/design/cenario.md](../design/cenario.md): tudo desenhado por código, com protótipo de cada peça.

### Passo 1. Paredes novas
- [x] Desenho por parede (`Wall.style`; sem ele vale o da cena). Escolha no painel da ferramenta Paredes (*Desenho*, com amostra); o modo *Trocar desenho* muda as paredes arrastadas por cima e *Todas* muda a cena (em vez de "clicar numa parede": clicar já traça outra).
- [x] Desenhos novos: tijolo, paliçada, muralha (bloqueiam a visão); cerca de madeira, grade de ferro, arame farpado, sebe, muro baixo de pedra (deixam ver). Protótipo aprovado em 2026-11-03.
- [x] Portões: porta numa cerca (ou sebe) vira portão de cerca; numa grade ou muralha, portão de ferro. Portão de desenho que deixa ver continua deixando ver fechado.
- [x] Visão, luz das tochas e *Cômodo* da névoa ignoram as paredes que deixam ver.

### Passo 2. Objetos (ferramenta Objetos, tecla O)
- [x] Objeto no mapa (`MapProp`): tipo, posição livre, tamanho, giro, semente (variação), acima ou abaixo dos tokens, bloqueia a visão.
- [x] Primeira leva: árvore, arbusto, pedregulho, pedras, tronco caído, toco, entulho, barril, caixote (e pilha), tábuas, mesa, pilar. Protótipo aprovado em 2026-11-03 (árvore e arbusto refeitos no estilo da referência da Deepnight).
- [x] Editar: arrastar, alças de tamanho e giro, *Variar*, camada, bloqueia a visão, Ctrl+Z, Ctrl+C/V, Delete; Shift encaixa no grid.
- [x] Objeto que bloqueia entra na visão dos personagens; coberto pela névoa não vai para os jogadores; copa fica meio transparente com token embaixo.

### Passo 3. Pincel de espalhar
- [x] Modo *Espalhar* na ferramenta Objetos: conjuntos *Floresta*, *Bosque ralo*, *Pedregal*, *Entulho*; tamanho do pincel e densidade; apagar com o pincel. Protótipo aprovado em 2026-11-03 (espalha do maior para o menor: árvores primeiro, arbustos nos vãos).
- [x] Desempenho: até 800 objetos por cena. Medido com 500: o WASD custa o mesmo que com o mapa vazio (a camada dos objetos só redesenha quando eles mudam) e o canvas redesenha em ~2 ms. O estado vai inteiro a cada ação: 500 objetos pesam ~62 KB (id curto e semente curta; a compressão do Socket.IO foi testada e descartada, porque muda a ordem entre o estado e a resposta da ação, e o app depende dela).

### Depois (segunda leva de objetos)
- [x] Estátua (cavaleiro, manto ou anjo, com a sombra comprida), ossos, altar, barraca, carroça, poço, estante, cama, sacos, cogumelos, flores, ponte de tábuas. Estátua, barraca e estante atrapalham a visão. Cogumelos e flores entram como miudeza na *Floresta* e no *Bosque ralo*. Protótipo aprovado em 2026-11-03 (a estátua refeita duas vezes).
- [ ] Portão de troncos para a paliçada, se pedirem.

### Passo 4. Ferramentas de construção na aba Mapa (aprovado em 2026-11-03, feito em 2026-11-04)
- [x] Barra do mapa só com as ferramentas de jogo: Mover, Régua, Área, Ping, Desenho/Setas e **Névoa** (fica na barra: é usada durante o jogo), mais zoom e enquadrar.
- [x] Painel **Construir** na aba *Mapa* do mestre (ordem: Cenas, Construir, Mapa), com Paredes, Tochas, Baús, Objetos e Pincel de efeitos (ícone e nome). As opções da ferramenta escolhida aparecem dentro do painel, não mais flutuando em cima do mapa.
- [x] Atalhos G, L, J, O, E continuam; com outra aba aberta, a coluna troca sozinha para *Mapa*. Clicar de novo na ferramenta escolhida volta para Mover.
- [x] Conferir tudo na coluna com a largura mínima (260 px). Protótipo aprovado.

### Fase 4. Salvar e importar (depois da 6, pedido em 2026-11-03, feito em 2026-11-04)
- [x] Exportar em JSON: mobs e NPCs (mestre), personagens (o jogador baixa o dele; o mestre, todos), invocações e pets (jogador e mestre).
- [x] Importar esses JSON, com a mesma validação do arquivo de sessão. Mobs vão para o bestiário. Decisão: o importado fica com quem importou; mobs são do mestre.
- [x] Só a ficha vai no arquivo, sem estado de batalha (vida atual, posição, condições, gastos). Desenho em [docs/design/salvar-importar.md](../design/salvar-importar.md).
- [x] Versões diferentes (adendo de 2026-11-04): comparação pelo id; igual não muda nada; diferente abre a janela de diferenças (campo a campo, mesa × arquivo) com Substituir, Importar como cópia ou Cancelar. Vários conflitos numa lista só, com "aplicar a todos". Id de personagem de outro jogador entra como cópia.
- [x] Jogador substituindo a ficha: linha no log e aviso ao mestre com Desfazer (ficha anterior só em memória).
- [x] Protótipo da janela de diferenças aprovado antes de codar.

## Mesa completa (brainstorm aprovado em 2026-11-04; passos 1 a 13 e 15 saíram na 2.13.0, o 14 e o 16 ficam para a próxima)
Tudo entra na 2.13, um passo por vez, com teste do Jorge entre eles. Ordem: o que dá mais retorno pelo esforço primeiro; o grid hexagonal por último. Peça visual nova passa por protótipo antes. Continua valendo o ADR-06: o app registra, não aplica regra.

### Passo 5. Dados de outros sistemas (P–M, feito em 2026-11-04)
- [x] Fórmulas novas: `kh`/`kl` (fica com os maiores/menores: `2d20kh1`, `4d6kh3`), dado que explode (`d6!`) e dados Fate (`4dF`). Log mostra os dados descartados riscados.
- [x] Abre o app para Ordem Paranormal (vários d20, fica com o maior) e Tormenta20, além de outros sistemas.

### Passo 6. Chat e sussurro (M, feito em 2026-11-04: sussurro só mestre ↔ jogador; rolagem secreta às cegas)
- [x] Mensagem de texto no log, junto com as rolagens.
- [x] Sussurro: mestre ↔ jogador, só os dois veem (validado no servidor e filtrado em `view.ts`).
- [x] Rolagem secreta do jogador para o mestre (só o mestre vê o resultado; o jogador vê que rolou).

### Passo 7. "Olhem aqui" e pausa (P, feito em 2026-11-04)
- [x] Mestre leva a câmera de todos até um ponto (o ping completo).
- [x] Pausar o jogo: aviso na tela de todos (com texto opcional, "Pausa: 10 min") e tokens travados até voltar.

### Passo 8. Rolagens salvas do jogador (P, feito em 2026-11-04: seção na aba Ataques e escolha rápida no painel Dados)
- [x] Botões pessoais na ficha ("Furtividade +7", "Ataque furtivo 3d6"), com nome e fórmula; vão no arquivo de sessão e na ficha em arquivo.

### Passo 9. Importar mapa do Dungeondraft e similares (M, feito em 2026-11-04; luzes viram tochas só se o mestre marcar)
- [x] Formato Universal VTT (`.dd2vtt`, `.uvtt`): imagem, grid, paredes, portas e luzes viram mapa, paredes, portas e tochas do app de uma vez.

### Passo 10. Altura e direção do token (P, feito em 2026-11-04)
- [x] Altura/voo: número no token ("30 ft") e sombra embaixo. Só visual.
- [x] Direção: setinha para onde o token olha.

### Passo 11. Ver como jogador (P–M, feito em 2026-11-04)
- [x] O mestre escolhe "ver como {jogador}" e enxerga o mapa como ele (névoa, visão, o que está oculto), sem abrir outra aba.

### Passo 12. Catálogo de monstros SRD 5.1 (M–G, feito em 2026-11-04; desenho em [docs/design/catalogo-srd.md](../design/catalogo-srd.md))
Decidido em 2026-11-04: catálogo embutido e separado do bestiário (não importar arquivo); "Adicionar ao bestiário" copia como modelo editável; traduzido em pt-BR/en/es; SRD 5.1 (2014). O 5.2 (2024) fica para depois, como outra coleção.
- [x] Fase A (feita em 2026-11-04). Estrutura: abas *Meus modelos* / *Catálogo* no Bestiário, busca e filtros (ND, tipo, tamanho), resumo, *Adicionar ao bestiário* e *Pôr no mapa*, origem (`srd:…`) com etiqueta e *Restaurar original*, cor do token por tipo, crédito CC BY 4.0 na tela *Sobre*. Com poucos monstros de teste. Protótipo aprovado antes.
- [x] Fase B (feita em 2026-11-04: 323 monstros, fonte Open5e, gerados por `scripts/srd51/build.mjs`; nomes revisados em 2026-11-04). Dados essenciais do SRD 5.1 traduzidos (nome, tipo, tamanho, ND, vida, CA, iniciativa, atributos, ataques). Conferir a licença da fonte do JSON. Revisão de amostra dos nomes antes do lote.
- [x] Fase C (feita em 2026-11-04: 323 monstros em 10 lotes; seção *Habilidades (SRD)* só para o mestre, fora das notas; gerado por `scripts/srd51/details.mjs` a partir de `scripts/srd51/texts/`, e os dragões por `scripts/srd51/dragons.mjs`, que encaixa os textos em modelos). Textos das habilidades (traços, ações especiais e lendárias, resistências, sentidos), traduzidos em pt-BR/es.

### Passo 13. Tabelas aleatórias (M, feito em 2026-11-05; desenho em [docs/design/tabelas.md](../design/tabelas.md))
- [x] O mestre cria tabelas (encontros, nomes, loot) e rola com um clique; resultado no log (só para ele, se quiser). Peso por linha, dados e outra tabela dentro do texto, cinco exemplos nos três idiomas.
- [x] Rolar loot direto para dentro de um baú (entra na janela de edição; o baú muda ao salvar).

### Passo 14. Diário da campanha (M; desenho em [docs/design/diario.md](../design/diario.md), aprovado em 2026-11-11, branch `feat/campanha`)
- [x] Notas por sessão, missões em aberto e NPCs encontrados; o mestre escolhe o que os jogadores leem. Vai no arquivo de sessão. *(feito em 2026-11-11: entradas livres com etiqueta, nota secreta só do mestre, liberar uma a uma; o diário viaja em evento próprio, fora do estado)*

### Passo 15. Calendário e hora do jogo (P, feito em 2026-11-05)
- [x] "Dia 3, 14h", avançando por descanso ou viagem; opcional: a luz do clima acompanha a hora. Painel *Hora do jogo* (aba *Ambiente*), hora no topo para todos, aviso no log.

### Passo 16. Grid hexagonal (G, por último; desenho em [docs/design/grid-hex.md](../design/grid-hex.md), aprovado em 2026-11-12, em três fases)
- [x] Grid de hexágonos (vertical e horizontal). Mexe em régua, áreas, paredes, névoa e tamanho dos tokens: planejar à parte antes de começar. *(feito em 2026-11-16, nas três fases abaixo)*
  - [x] Fase 1: dá para jogar combate em hex (grid, tokens e formas, régua, baús; o resto apagado no hex). *(feito em 2026-11-13)*
  - [x] Fase 2: áreas, fixar efeito, pincel de efeitos e pincel dos objetos em hex. *(feito em 2026-11-13)*
  - [x] Fase 3: paredes, névoa e visão em hex. *(feito em 2026-11-16)*

### Criação de mapa (combinada em 2026-11-16, branch `feat/campanha`, em três entregas)
Trazer para dentro do app o que hoje se faz no Dungeondraft: o mestre monta o chão e o cenário do mapa. Arte desenhada (não foto), bonita a ponto de ser "o que o jogador vê"; peso do app não importa.
- [x] Entrega 1: terreno pintado com pincel livre (grama, terra, pedra e água, misturados na borda). *(feito em 2026-11-16; desenho em [docs/design/terreno.md](../design/terreno.md))*
- [x] Entrega 2: objetos com mais qualidade. *(feito em 2026-11-21, branch `feat/objetos`: os 28 tipos na placa de vídeo, etapa 1 da troca de motor; desenho em [docs/design/objetos.md](../design/objetos.md))*
- [x] Entrega 3: mapa vivo (água e árvores animadas). *(saiu na 2.14.0: [vento](../design/vento.md) e [água animada](../design/agua.md))*

### Fase 7. Instalador e hospedagem (em espera desde 2026-11-04: envolve custo; fica para depois da 2.13)
- [ ] Instalador no lugar do executável portátil, com atualização automática ou opcional. Sem certificado pago, o Windows mostra aviso; no Mac, sem assinatura, a atualização automática provavelmente não funciona.
- [ ] Hospedagem (era a Fase 1; adiada em 2026-11-03: a VPN incomoda, mas dá para jogar). Decisão: servidor sob demanda, ligado só durante a sessão (umas 5 horas), sem previsão de comercializar. O mestre salva o arquivo no fim e carrega na próxima, como hoje; a imagem Docker e a chave de mestre já existem. Comparar e testar: máquina paga por hora, planos gratuitos com conexão em tempo real e túnel a partir do PC do mestre, sem instalar nada nos jogadores. Medir envio dos mapas e estabilidade contra a VPN. Pesquisar preços na hora.
- [ ] Permissão de mestre e jogadores, escolhida ao criar a sala (junto com a hospedagem).

## Depois (pago ou entregável próprio)
- Hospedagem ou túnel para jogar sem VPN (tem custo de servidor).
- Assinatura do executável no Windows e no Mac (certificados pagos).

## Ideias novas
(entram aqui conforme surgirem e sobem para a seção certa quando decididas)
- [x] Editar a ficha (botão *Editar*) para um tamanho maior também levar o token para a casa livre mais próxima, como já faz a ficha importada. *(feito em 2026-11-11, branch `feat/campanha`: a regra virou `moveOutIfGrown`, usada pela edição e pela importação)*
