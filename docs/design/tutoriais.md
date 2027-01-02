# Tutoriais guiados (B-34)

Este é o desenho das trilhas para o dono aprovar: o que cada uma ensina, passo a passo, e como o app sabe que a pessoa fez a ação. O visual (destaque e caixa do passo) fica para a página de teste da fase 2.

## Decisões já tomadas (2026-12-15)

- **Entrada:** um ícone ao lado da engrenagem no topo, no computador e no celular, que abre a janela *Tutoriais*. Também abre pela busca (Ctrl+K, "tutorial"). Na primeira entrada aparece um aviso discreto, uma vez só.
- **Avanço:** cada passo destaca um lugar da tela e espera a pessoa fazer a ação. Sempre há *Pular passo* e *Sair*.
- **Cena de exemplo:** as trilhas do mestre trabalham numa cena à parte, "Tutorial", apagada no fim, com volta à cena de antes. Em combate, a trilha só explica, sem mexer.
- **Ensina as telas do B-32:** modos *Preparar* e *Jogar*, a barra de construir, o menu do botão direito e a busca Ctrl+K.

## Como uma trilha funciona

- **Janela *Tutoriais*:** lista as trilhas do papel de quem abriu (mestre ou jogador), cada uma com o nome, o tempo aproximado e um ✓ se já foi feita. As feitas ficam guardadas no navegador (`localStorage`).
- **O passo:** um contorno de luz em volta do lugar (painel, botão, ferramenta ou região do mapa), com o resto da tela levemente escurecido, e uma caixa pequena ao lado com:
  - o texto (uma ou duas frases);
  - "Passo 2 de 6";
  - *Pular passo* e *Sair*.
  - O escurecido não bloqueia: a pessoa clica no lugar destacado e também em qualquer outro lugar.
- **Avançar sozinho:** cada passo tem uma condição sobre o estado (do jogo ou da tela, como "o modo Preparar está aberto" ou "há um mob no mapa"). Quando ela vira verdadeira, o passo seguinte aparece. Passo só de leitura tem *Entendi*.
- **Lugar escondido:** se o painel do passo está em outro modo ou aba, ou recolhido, o passo leva até ele (como a busca já faz, com `openGmPanel` e `revealPanel`) antes de destacar. Se o lugar não existe (por exemplo, um botão que só aparece em combate), o passo mostra só a caixa, no centro.
- **Sair no meio:** a trilha para onde está. Na trilha com cena de exemplo, sair apaga a cena "Tutorial" e volta à cena de antes.
- **Aviso da primeira vez:** um cartão pequeno no canto, "Primeira vez por aqui? Tem um tutorial de 3 minutos.", com *Começar* e *Agora não*. Sai pra sempre com qualquer das duas. Para o mestre, ele começa a trilha 1. Para o jogador, a trilha J1.

## Trilhas do mestre

As trilhas M1 a M3 usam a cena de exemplo. As outras ensinam lugares e não mexem na mesa.

### M1. Montar a primeira cena (≈ 4 min)

Abre a cena "Tutorial" em branco e volta para a cena de antes no fim.

| # | Destaque | Texto (resumo) | Avança quando |
|---|---|---|---|
| 1 | Seletor *Preparar / Jogar* no topo | O mestre tem dois modos. *Preparar* é para montar a mesa antes do jogo; *Jogar*, para conduzir. Os jogadores não veem a diferença. Clique em *Preparar*. | modo = Preparar |
| 2 | Aba *Cenas e mapa*, painel *Cenas* | Cada cena é um mapa com os seus monstros. Criamos a cena "Tutorial" para você mexer à vontade. | *Entendi* |
| 3 | Painel *Mapa* | Aqui você sobe a imagem do mapa (ou usa só o grid). No tutorial, vamos desenhar no lugar dele. | *Entendi* |
| 4 | Barra de construir, ferramenta *Paredes* | A barra colada no mapa desenha o mapa. Escolha *Paredes*. | ferramenta = Paredes |
| 5 | Mapa | Clique e arraste para fazer uma parede. | a cena tem 1 parede ou mais |
| 6 | Painel *Bestiário* | O bestiário guarda os monstros prontos: o *+ Mobs* põe vários de uma vez, fora do mapa. | *Entendi* |
| 7 | Mapa | O jeito rápido: clique com o botão direito no chão e use *Pôr mob aqui*. | 1 mob com posição no mapa |
| 8 | Seletor de modo | Pronto para jogar: clique em *Jogar*. | modo = Jogar |

Fim: "Cena montada. A cena Tutorial foi apagada e a sua voltou."

### M2. Conduzir um combate (≈ 4 min)

A cena "Tutorial" já começa com 2 mobs no mapa e um aliado de exemplo, "Herói". Na fase 4b ele passou a ser criado sempre (antes: só sem nenhum personagem), para a trilha não mexer num personagem de verdade; ele sai no fim, e um combate aberto na cena de exemplo é encerrado no fim e no *Sair*.

| # | Destaque | Texto (resumo) | Avança quando |
|---|---|---|---|
| 1 | Aba *Combate*, painel *Iniciativa* | Tudo do combate fica aqui. Role a iniciativa dos mobs em campo. | todos os mobs com iniciativa |
| 2 | Linha do Herói na *Iniciativa* | Os jogadores rolam a deles. Aqui, clique no valor e digite um. | Herói com iniciativa |
| 3 | *Iniciar combate* | Comece o combate. | combate iniciado |
| 4 | Um mob no mapa | Clique com o **botão direito** no mob: é o menu dele, com dano, cura e condições. | menu do token aberto |
| 5 | Menu do token | Dê 5 de dano. O app só registra: quem decide o dano é você. | o mob perdeu vida |
| 6 | *Próximo turno* | Passe a vez. Ela anda pela ordem da iniciativa. | a vez mudou |
| 7 | *Encerrar* | Ao fim da luta, encerre. Os combatentes ficam no mapa. | combate encerrado |

Fim: "Combate feito. A cena Tutorial foi apagada e a sua voltou."

### M3. Construir o mapa (≈ 4 min)

Na cena "Tutorial". Ensina a barra de construir mais a fundo.

| # | Destaque | Texto (resumo) | Avança quando |
|---|---|---|---|
| 1 | Barra de construir, *Terreno* | Pinte o chão: grama, terra, areia, água. | a cena tem terreno |
| 2 | *Paredes* e o tipo *Porta* | Faça uma porta: é uma parede que abre e fecha. | a cena tem 1 porta |
| 3 | *Objetos* | Ponha um objeto (árvore, mesa, barril…). | a cena tem 1 objeto |
| 4 | *Luz* / *Tocha* | Ponha uma tocha. A luz anda com a hora do dia. | a cena tem 1 tocha |
| 5 | Botão direito no chão | O chão também tem menu: tocha, ping, pôr mob. | menu do chão aberto |
| 6 | Botão *Andares*, no canto do mapa (B-88) | Porão, sótão e outros andares ficam na mesma cena. | *Entendi* |
| 7 | Martelo da barra do mapa (modo *Jogar*) | No *Jogar*, a barra fica recolhida no martelo, para ajustes rápidos no meio da cena. | *Entendi* |

### M4. Achar qualquer coisa (≈ 1 min)

Não mexe na mesa.

| # | Destaque | Texto (resumo) | Avança quando |
|---|---|---|---|
| 1 | Lupa do topo | Ctrl+K (ou a lupa) acha qualquer comando, painel ou coisa da mesa pelo nome. Abra. | busca aberta |
| 2 | Campo da busca | Digite "chuva". | texto com "chuv" |
| 3 | — (caixa no centro) | Enter faz. O botão direito no token, no chão, nas portas e nos baús também abre menus. A tecla ? mostra os atalhos. | *Entendi* |

### M5. Chamar os jogadores (≈ 1 min)

| # | Destaque | Texto (resumo) | Avança quando |
|---|---|---|---|
| 1 | Menu do jogo, tela *Convidar jogadores* | Os jogadores entram pelo navegador, com este link ou o QR. Nada de instalar. | *Entendi* |
| 2 | *Copiar* | Copie e mande no grupo da mesa. | link copiado |
| 3 | Aba *Cena*, painel *Na sessão* (modo *Jogar*) | Quem entrou aparece aqui. | *Entendi* |

### M6. Salvar e continuar outro dia (≈ 1 min)

| # | Destaque | Texto (resumo) | Avança quando |
|---|---|---|---|
| 1 | Menu do jogo, *Salvar* | Este é o menu do jogo (Esc ou o seu nome). Salve a sessão num arquivo ao fim do jogo. | arquivo salvo |
| 2 | Menu do jogo, *Carregar* | Na próxima vez, carregue o arquivo. Os jogadores reencontram os personagens entrando com o mesmo nome. | *Entendi* |

## Trilhas do jogador

Nada mexe na mesa além do que o próprio jogador faria. No celular, o destaque aponta para a aba de baixo certa (Mapa, Ficha, Dados, Combate) antes do lugar.

### J1. Criar o personagem (≈ 2 min)

| # | Destaque | Texto (resumo) | Avança quando |
|---|---|---|---|
| 1 | *+ Criar personagem* (painel *Aliados*; no celular, aba *Ficha*) | Crie seu personagem, ou abra uma ficha em arquivo. | o jogador tem 1 personagem |
| 2 | Painel *Selecionado* | Esta é a sua ficha: vida, atributos, ataques e magias. | *Entendi* |
| 3 | Mapa (no celular, *Colocar no mapa*) | Arraste seu personagem para o mapa. | o personagem tem posição |

Se o jogador já tem personagem, a trilha começa no passo 2.

### J2. Mover, medir e rolar (≈ 2 min)

| # | Destaque | Texto (resumo) | Avança quando |
|---|---|---|---|
| 1 | Seu token | Arraste seu token para andar. O movimento é livre: quem conta os pés é a mesa. | o token mudou de casa |
| 2 | *Régua* | Meça uma distância (no computador, também Shift + arrastar). | régua usada |
| 3 | *Ping* | Mostre um ponto para todos. | ping enviado |
| 4 | Painel *Dados* (no celular, aba *Dados*) | Role um ataque da sua ficha, ou um d20. | uma rolagem do jogador no log |

### J3. Na sua vez (≈ 1 min, só leitura)

Os passos são lidos fora de combate também.

| # | Destaque | Texto (resumo) | Avança quando |
|---|---|---|---|
| 1 | Painel *Iniciativa* | Quando o mestre pedir, role a sua iniciativa aqui. | *Entendi* |
| 2 | Ações da vez | Na sua vez, marque Ação, Bônus, Movimento e Reação para não se perder. | *Entendi* |
| 3 | *Passar a vez* | Terminou? Passe a vez. | *Entendi* |

## A cena de exemplo

- **Criar:** `scene:add` ("Tutorial") e `scene:switch`. Nenhuma ação nova no servidor.
- **O que some com ela:** o conteúdo da cena (mapa, mobs, NPCs, paredes, objetos, efeitos) mora em `battle` e sai junto com `scene:remove`.
- **O que não some sozinho, e a trilha limpa:**
  - os templates que ela criou (pelo bestiário): `template:remove`;
  - o aliado "Herói", se foi criado: `ally:remove`.
- **O que fica:** as rolagens e mensagens no log, que é da sessão. Aceitável, porque são poucas e marcadas como do tutorial? A decidir na fase 3.
- **Os jogadores conectados** veem a troca de cena. A caixa do passo 1 avisa: "Os jogadores conectados vão ver a cena de exemplo."
- **Em combate:** as trilhas M1 a M3 não começam e mostram "Termine o combate para fazer esta trilha". As outras funcionam.
- **Reabrir com o app fechado no meio:** a cena "Tutorial" fica como uma cena comum, e o mestre apaga quando quiser.
- **M3 também apaga** a cena no fim, como a M1 e a M2.

## Fora do escopo

- Ensinar cada ferramenta do construir e cada painel: a M3 mostra o caminho; o resto se acha pela busca.
- O mestre no celular: ele usa o layout de computador.
- Trilha de regras de RPG: o app é um registro, não ensina o sistema (ADR-06).

## Decisões do dono sobre as trilhas (2026-12-15)

1. **Trilhas aprovadas** como estão: 6 do mestre e 3 do jogador. Outras entram depois, conforme a necessidade.
2. **A cena de exemplo é sempre apagada** no fim, com volta à cena de antes, sem pergunta. Isso vale para o *Sair* no meio da trilha também. O "Fim" da M1 e da M2 passa a ser só uma mensagem: "Cena montada. A cena Tutorial foi apagada e a sua voltou."
3. **O cartão *Preparar a mesa* ganha um link "Fazer o tutorial"**, que abre a M1.
4. **A J3 fica só de leitura.**

## Página de teste (fase 2, 2026-12-15)

[tutoriais-teste.html](tutoriais-teste.html) (`npm run paginas`) é o protótipo do B-32 com a camada do tutorial por cima. Saíram dele a barra do token e a barra de ação, que o dono recusou no B-32.

- **O que tem:** o ícone de capelo ao lado da engrenagem, a janela *Tutoriais*, o aviso *Primeira vez?* no canto do mapa e o link *Fazer o tutorial* no cartão *Preparar a mesa*.
- **Trilhas que rodam de verdade:** M1, M2, M4 e J2. As outras mostram os passos com *Entendi*. M1 a M3 abrem e apagam a cena "Tutorial", e ficam bloqueadas com *Em combate* ligado.
- **Para o dono escolher, na faixa de cima:**
  - **destaque:** A *Recorte* (escurece tudo menos o lugar), B *Farol* (escurece menos e pulsa) ou C *Só contorno* (sem escurecer, pulsa);
  - **caixa:** ao lado do lugar, com setinha, ou num canto fixo.
- **Regras achadas no protótipo,** que valem para o app:
  - menus, a busca e os avisos abertos pela pessoa ficam **acima** do escurecido, e a caixa do passo acima de tudo;
  - o destaque do mapa usa a área visível do mapa, não a mesa inteira (que passa por baixo das colunas);
  - a M1 trocou o "arraste da lista" por *Pôr mob aqui*: no modo *Preparar* a lista de mobs não está à vista, e o menu do chão já ensina o botão direito.
- Fotos em `.dev/fotos/b34/01-*` a `05-*`.
- **No app (fase 3), mais duas regras:** o recorte corta no pedaço visível do lugar (painel comprido dentro da coluna que rola); lugar grande demais para a caixa caber ao lado (o mapa) recebe a caixa dentro dele, no canto de baixo à direita.
- **Escolha do dono (2026-12-15): destaque A, *Recorte*.** A caixa fica **ao lado do lugar**, com a setinha, que é o padrão da página; o dono não pediu o canto fixo.
