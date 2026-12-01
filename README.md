# Jamal's Tabletop

Simulador de combates de RPG de mesa (base D&D 5e). Quem hospeda é o **mestre**: abre o app (uma janela própria, com o servidor da sessão dentro) e os jogadores entram pelo navegador, sem instalar nada. O app é um registro compartilhado (vida, iniciativa, slots de magia, mapa e tokens): todo cálculo de dano, movimento e alcance fica com a mesa e as fichas. Nada é salvo: fechou a sessão, tudo some.

**⬇️ Baixar:** [última versão](https://github.com/JorgeMombach/RpgTabletop/releases/latest) (Windows, Linux e macOS) · [Changelog](CHANGELOG.md) · [Especificação e decisões](SPEC.md)

## Para quem vai mestrar

Não precisa instalar nada além do app (os jogadores nem isso: só o navegador).

1. Na [página da última versão](https://github.com/JorgeMombach/RpgTabletop/releases/latest), em **Assets**, baixe o arquivo do seu sistema:

   | Sistema | Arquivo |
   |---|---|
   | Windows | `jamals-tabletop-<versão>-win-x64.exe` (portátil: não instala) |
   | Linux | `jamals-tabletop-<versão>-linux-x64.AppImage` |
   | macOS (Apple Silicon) | `jamals-tabletop-<versão>-macos-arm64.dmg` |

2. **Dois cliques** no arquivo. Abre a janela do Jamal's Tabletop: o servidor sobe sozinho e a mesa aparece já como mestre (no Windows, o `.exe` leva alguns segundos para preparar o app a cada abertura: aparece um dado na tela enquanto isso; não precisa clicar de novo).
   - **Windows — "O Windows protegeu o computador"** (SmartScreen): o app não tem assinatura digital paga. Clique em **Mais informações → Executar assim mesmo**. Só na primeira vez.
   - **Windows — "Permitir acesso à rede?"** (Firewall): marque **Redes privadas** e clique em **Permitir**. Sem isso os jogadores não conseguem entrar. Atenção: a rede do **Tailscale** é sempre *Privada*, mesmo que a rede da sua casa apareça como *Pública* — se o Windows sugerir só "Redes públicas", marque também **Redes privadas**.
   - **macOS:** abra o `.dmg` e arraste o **Jamal's Tabletop** para *Aplicativos*. O app não tem assinatura da Apple, então o macOS bloqueia a primeira abertura ("não foi possível verificar" ou "está danificado"). Para liberar, rode no Terminal `xattr -cr "/Applications/Jamal's Tabletop.app"` e abra de novo; ou, depois da primeira tentativa, vá em *Ajustes do Sistema → Privacidade e Segurança* e clique em **Abrir Mesmo Assim** (o antigo "botão direito → Abrir" não funciona mais nas versões recentes do macOS).
   - **Linux:** `chmod +x jamals-tabletop-*-linux-x64.AppImage` e execute.
3. Passe para os jogadores o endereço do painel **Convidar jogadores** (botão *Copiar*, ou o **QR code** para eles apontarem a câmera do celular). Jogando pela internet, todos precisam estar no mesmo Tailscale (veja abaixo).
4. **Deixe o app aberto** durante o jogo. Fechar encerra a sessão para todos; se houver alterações não salvas, o app pergunta antes: **Salvar e sair** (grava o arquivo da sessão, por padrão em *Documentos/Jamal's Tabletop*), **Sair sem salvar** ou **Cancelar**.

**Link de mestre:** o painel *Convidar jogadores* tem, em *Abrir como mestre em outro dispositivo*, um link `…/?gm=<chave>`. Quem abre esse link entra como mestre de qualquer dispositivo (ex.: mestrar pelo tablet enquanto o app roda no PC da sala). **Não compartilhe com os jogadores.** A chave muda a cada execução, a menos que você fixe uma com `--gm-key` (veja *Opções*). Sem o link, o mestre é quem abre `http://localhost:3000` na própria máquina — pelo IP da rede, mesmo na própria máquina, entra como jogador.

## Jogadores: conectando

Só precisa de um navegador.

- **Mesma rede (LAN):** abra o endereço `http://192.168.x.x:3000` que o mestre passar.
- **Pela internet:** usem uma VPN mesh. Recomendado: [Tailscale](https://tailscale.com/download) (alternativas: ZeroTier, Radmin VPN).
  1. Todos (mestre e jogadores) instalam o Tailscale. O mestre convida cada jogador pelo painel do Tailscale (**Users → Invite external users**).
  2. O jogador aceita o convite e **troca para a rede do mestre** no aplicativo do Tailscale (ícone perto do relógio → conta → escolher a rede do mestre). Aceitar o convite não basta: se o aplicativo continuar na rede pessoal do jogador, o endereço do mestre não abre.
  3. Para conferir: o computador do jogador aparece em **Machines** no painel do mestre.
  4. O mestre passa o endereço `http://100.x.x.x:3000` (aparece como "Tailscale" na janela e no app).

Recarregar a página ou cair a conexão devolve o jogador com a mesma identidade e o mesmo personagem.

**Pelo celular ou tablet:** é só abrir o mesmo endereço. Em tela pequena (celular, tablet em pé) o jogador vê uma tela própria, com abas embaixo: **Mapa** (dois dedos para aproximar/afastar, um dedo arrasta a visão ou o seu token), **Ficha** (seu personagem: vida, condições, magias, *Colocar no mapa*: o app troca para o Mapa, você toca onde ele entra e toca de novo para confirmar; invocados com *Escolher no mapa* também), **Dados** (ataque, dano, dados livres e o log) e **Combate** (iniciativa, efeitos e quem está na sessão). Na sua vez aparece **Sua vez!** no topo e uma marca na aba Dados. Com o celular deitado, as abas vão para a lateral. No menu (☰) dá para trocar para a tela de computador (e voltar). O mestre usa sempre a tela de computador.

## Roteiro de uma sessão

1. **Jogadores** criam o próprio personagem em *Aliados* (nome, vida máx., mod. DES, cor, avatar).
2. **Mestre** monta o campo:
   - *Mapa*: envia a imagem e clica em *Calibrar pelo mapa* — arrasta um retângulo sobre um ou mais quadrados do desenho e informa quantos cabem na largura. Sliders fazem o ajuste fino. 1 quadrado = 5 ft.
   - *Bestiário*: cria templates (ex.: Goblin), com **ataques prontos** se quiser (Martelo de pedra +4, 1d6+2), e adiciona N mobs de uma vez, cada um já com os ataques na ficha ("Goblin 1"…"Goblin N"), ou um mob avulso. *+ NPC* no template (ou no painel *NPCs*) cria um personagem neutro: token em hexágono, vida só para o mestre.
   - **Animais:** marque *Animal* no template, no mob, no NPC ou no personagem: aparece uma pata no token e na lista (o formato continua dizendo o lado: lobo hostil é mob, cavalo neutro é NPC).
   - **Invocados** (familiar, esqueletos, animais invocados…): selecione quem invoca e clique **Invocar** no painel *Selecionado* (quantidade, e o mestre pode partir de um template). Ficam do lado de quem invocou e aparecem **ao lado dele** ou **onde você clicar** (*Escolher no mapa*: a régua mostra a distância em pés até quem invocou; o alcance da magia é com a mesa), menores e com uma varinha; e quem controla o invocador controla os invocados: o jogador move o sapo do personagem dele; o mestre, os esqueletos do necromante. Têm iniciativa própria e **duração opcional em rodadas** (conta no turno de quem invocou; ao zerar, somem). Removeu o invocador, eles saem junto (o *Desfazer* traz todos); marcados *Depende de concentração*, somem quando o invocador perde a Concentração. *Limpar campo* tira todos os invocados.
   - **Ocultos** (furtividade, sala escura): marque *Já entra oculto* (ou *Adicionar ocultos* no template), ou clique no olho da linha do mob/NPC. Só o mestre vê o token (translúcido, contorno tracejado); os jogadores não recebem nada dele. Fica fora da iniciativa até o mestre **revelar**; revelado com a iniciativa em andamento, ele rola e entra na ordem.
   - Arrasta mobs e aliados da lista para o mapa (ou *Colocar no mapa* no painel *Selecionado*).
3. **Iniciativa**: o mestre clica *Rolar mobs em campo* (só os mobs **no mapa e visíveis**; opção de uma rolagem por template). NPCs entram quando o mestre rolar a de cada um, em *Sem iniciativa*; cada jogador rola a sua ou digita o valor do dado físico, uma vez só (depois, só o mestre muda). *Iniciar combate* → *Próximo turno*. O token e a linha de quem está na vez ficam destacados; o jogador vê "Sua vez!". Mobs do mesmo template com a mesma iniciativa viram uma linha só ("Goblin 1–6") e agem na mesma vez.
4. **Combate**: a vida só soma/subtrai o que for digitado (− Dano / + Cura; Enter = dano, Shift+Enter = cura). O mestre controla a vida dos mobs (jogadores não a veem); cada jogador controla a própria. Mob com 0 de vida fica caído (com caveira, para todos verem); personagem caído tem o botão **Levantar** (volta com 1 de vida), e curar também levanta e sai quando o mestre remove (com *Desfazer*). **Condições** (atordoado, concentração…) ficam em *Selecionado → + Condição*, com duração opcional em rodadas: desconta no início do turno de quem tem e, ao acabar, todos recebem um aviso.
   - **Dados em combate:** blocos *Ataque* (d20 + bônus, com vantagem/desvantagem) e *Dano* (20 natural marca *Crítico*, que dobra os dados). O jogador só rola **na própria vez**; fora dela, só quando o mestre clica *Pedir rolagem* (ex.: "Resistência DES", uma rolagem por jogador) ou usando a **Reação** (1 por rodada, libera até o turno mudar). O mestre rola sempre, **oculto por padrão**, e a rolagem sai com o nome do combatente **selecionado** no mapa ou, sem seleção, do combatente da vez (dá para trocar em *Rolar como*). O log mostra sempre **personagem (jogador)**: "Thorin (Jorge)", "Goblin 2 (Mestre)". Na sua vez, o painel *Iniciativa* mostra **Ação, Ação bônus, Movimento e Reação** para marcar o que já gastou, **Passar a vez** e **Atrasar** (agir depois de alguém que ainda vai agir nesta rodada). O log agrupa por turno.
   - **Dados à vista:** cada rolagem rola em 3D no centro do mapa, para todos que podem vê-la (rolagem oculta do mestre só na tela dele), e termina no resultado sorteado pelo servidor, com o total por cima. Os dados saem na cor do token de quem rolou (o mestre sem *Rolar como*, em bronze). O log mostra "Rolando…" e só revela o resultado quando os dados param (a iniciativa também: o número aparece no painel e na trilha só quando o dado para); com várias rolagens juntas, elas entram na fila (as mais antigas pulam a animação). Enquanto os seus dados caem, o botão de rolar espera. *Animar rolagens* (no fim do painel *Dados*) desliga só no seu navegador. O botão ao lado **abre o log numa janela própria** (do navegador ou do app), ao lado da mesa, para levar a outro monitor; enquanto ela está aberta, o log sai da mesa (um lugar só), e fechá-la traz o log de volta ao painel. Se o navegador bloquear pop-ups, o log abre flutuando dentro da mesa; arrastar essa janela para fora tenta abrir de novo. Em tablet e celular não há janela própria: o botão deixa o log flutuando sobre a mesa.
   - *Iniciativa de novo* zera tudo, rola os mobs em campo e os NPCs que já lutavam e pausa até os jogadores rolarem.
5. **Magias**: no painel *Selecionado*, cada jogador ajusta quantos slots tem por nível, clica nas bolinhas para gastar/recuperar e anota magias para referência. *Recuperar slots* e *Restaurar tudo* (vida cheia + slots) ficam a critério do jogador.
6. **Fim da luta**: *Encerrar* (no painel Iniciativa) zera rodadas e iniciativas. **Mostrar para a mesa** (mestre, aba *Mesa*): título, texto e/ou imagem que abre na tela de todos; cada um fecha o seu e reabre pelo topo enquanto o mestre estiver mostrando. **Configurações** (engrenagem no topo): em *Este dispositivo*, cada um escolhe idioma, volume, animação dos dados, efeitos reduzidos, câmera seguindo a vez e *Mostrar fps* (no canto do mapa: quadros por segundo, o quadro mais demorado e quanto leva o desenho do chão, para achar o que deixa o mapa lento). Em computador que não aguenta, o mapa baixa sozinho a resolução enquanto anima (até 60%) e volta quando alivia; o medidor mostra quando está reduzida; em *Mesa* (só o mestre) ficam as **regras da mesa**: *Movimento só na sua vez*, *Invocar só na sua vez* e *Efeitos só na sua vez* travam os jogadores em combate fora da vez deles (desligadas, tudo é livre); *Esconder dano e cura dos inimigos* tira dos jogadores os números que sobem dos mobs e NPCs; *Lembrete de escuridão* avisa, com a luz em Noite ou Luar, quem não marcou *Visão no escuro* no personagem. **Cenas** (mestre): no painel *Cenas*, prepare outros mapas (*+ Cena*) e troque com *Abrir*, fora de combate (com *Levar o grupo ao abrir*, um clique no mapa traz todos os personagens juntos); cada cena guarda mapa, grid, mobs, NPCs, efeitos, desenhos, paredes, clima e onde os aliados estavam. **🧹 Limpar campo** (aba *Mesa*, painel *Sessão*) tira da cena atual o mapa, mobs, NPCs, iniciativa e posições para montar a próxima batalha — jogadores continuam conectados e personagens mantêm vida, slots e magias. . **Salvar para a próxima sessão**: nada fica salvo sozinho. No painel *Sessão*, **💾 Salvar** baixa um arquivo `.json` com tudo (cenas e mapas, personagens, bestiário, combate, condições, efeitos e log). Na próxima vez, **📂 Carregar** esse arquivo; os jogadores entram com o **mesmo nome** de antes e reencontram os personagens. O arquivo não leva senhas nem a chave de mestre. O painel avisa "Não salvo" quando algo mudou desde o último salvamento, e fechar a aba nesse estado pede confirmação. **Fichas em arquivo:** cada um baixa a **ficha** do seu personagem (botão de baixar na ficha, ou o menu de arquivo do painel *Aliados*) e importa em outra sessão ou campanha; o mestre baixa a de todos, um mob ou NPC, e o **bestiário** inteiro (menu do painel *Bestiário*), e importa galerias de monstros. A ficha não leva vida atual, posição nem condições. Se o mesmo personagem ou monstro já estiver na mesa com outra versão, uma janela mostra campo a campo o que muda e pergunta: *Substituir*, *Importar como cópia* ou *Pular*. Quando um jogador substitui a ficha, o mestre recebe um aviso com **Desfazer**.

**Ficha**: cada combatente tem vida e **bônus de iniciativa** e, se quiser, a **CA** (opcional: há sistemas sem ela) e os seis atributos (FOR, DES, CON, INT, SAB, CAR), com o modificador calculado. Com DES preenchida, a iniciativa acompanha o modificador dela. No computador, o painel *Selecionado* mostra um **cartão de combate** (vida, CA e atributos, condições, espaços de magia e recursos) e a **ficha completa** abre numa janela grande com **dois cliques** no boneco (no mapa, na lista ou na iniciativa) ou no botão *Ficha*: o jogador abre a dos próprios personagens, o mestre a de qualquer um. No painel *Selecionado*, clicar num atributo rola o teste (d20 + modificador); na ficha de um personagem, o mestre escolhe rolar à vista ou **em segredo** (só ele vê, marcado "Secreto"). Jogadores não veem a CA nem os atributos dos inimigos e NPCs. Cada um (e cada template do bestiário) tem uma **descrição** que todos veem ao clicar nele e, para o mestre, **notas do mestre** que só ele vê. Quem está com *Concentração* e toma dano recebe o aviso do teste, com a CD. Para **chefes**, o mestre pode dar **fases** (no formulário do mob, NPC ou template, *+ Fase*): várias barras de vida em sequência; quando a vida de uma zera, a próxima começa cheia (o dano que sobrou não passa), com nome e CA novos se quiser, e o log avisa ("Avanthir passou para a fase 2: agora é Avanthir Enfurecido."). Os jogadores veem só o número da fase. Os recursos podem voltar no começo da vez (ações lendárias) ou com recarga no d6 ("Sopro de fogo, recarga 5–6": o app rola o d6 oculto no começo da vez do chefe). A ficha tem abas: **Magia** (slots e magias), **Recursos** (usos como Fúria e Ki, com *Descanso curto* e *Descanso longo*, que pedem confirmação, só fora de combate, e aparecem no log; o mestre tem *Descanso* no painel *Aliados* para todos de uma vez), **Ataques** salvos (um clique rola ataque, dano ou crítico; o nome da arma aparece no log) e **Itens** (inventário e moedas; item com bônus ou dano é uma **arma**, que se *Empunha* para aparecer nos ataques). Só o dono e o mestre veem. Magias e recursos podem guardar o **dano** (Bola de fogo 8d6, Sopro 6d6), com um botão que rola; a magia também guarda o **acerto** (bônus de ataque mágico, +7). No painel *Dados*, os campos *Ataques de…* e *Magias de…* (com busca) rolam o d20 com o bônus e deixam o dano pronto; depois de rolar o dano, o campo volta vazio. A **vida temporária** (botão *Temp.*) fica à parte e o dano tira dela primeiro. Personagem com 0 de vida mostra os **testes contra a morte**: três sucessos e três falhas para marcar e um botão que rola o d20. O **tamanho** (Miúdo a Imenso) define quantas casas o token ocupa: Grande 2×2, Enorme 3×3, Imenso 4×4; o Miúdo divide a casa com outro.

**Dados**: botões d4–d100 com quantidade e modificador, expressão livre (`2d6+1d4+3`), vantagem/desvantagem e fórmulas de outros sistemas: `4d6kh3` / `2d20kl1` (fica com os maiores ou menores; Ordem Paranormal: `3d20kh1`), `3d6!` (dado que explode) e `4dF` (Fate); o **?** no campo mostra exemplos; **rolagens salvas** na ficha (aba *Ataques*, seção *Rolagens salvas*: "Furtividade · 1d20+7") rolam com um clique e aparecem também como escolha rápida no painel *Dados*; o log é compartilhado e o mestre pode rolar oculto. O jogador pode rolar **em segredo**, às cegas: só o mestre vê o resultado (bom para Intuição ou procurar armadilhas). **Chat**: em cima do log, a barra de mensagem escreve para todos ou **sussurra**: o jogador só para o mestre; o mestre para qualquer jogador. Sussurro aparece só para os dois, com uma faixa azul, e quem recebe ganha um aviso. **Fora de combate** o mestre escolhe, no painel *Dados*, se as rolagens dos jogadores são **Livres**, **Só com pedido** (cada um rola uma vez quando ele clica *Pedir rolagem*, ex.: "Percepção") ou **Travadas**.

**Atalhos e menu do token:** botão direito num token (no celular, tocar e segurar) abre o menu com vida rápida, condições e as ações do *Selecionado*. No computador, a tecla **?** (ou o botão de teclado na barra do topo) lista os atalhos: letras para as ferramentas do mapa (V, R, Q, P, B; G, L, J, O, E, M e F do mestre), **W, A, S, D** para andar com o mapa em qualquer ferramenta, X/C/K no token selecionado, setas para andar uma casa, N para o próximo turno (mestre).

**Mapa**: roda do mouse = zoom; arrastar o fundo = mover a visão; *Ajustar* enquadra o mapa; *Régua* (ou **Shift** + arrastar) mede em pés, visível para todos. **Desenho** (mestre): traço livre, seta ou círculo em cores, visível para todos até ele apagar; com *Só eu vejo*, vira anotação só dele. Os jogadores têm a ferramenta *Setas*: desenham setas para a mesa ver e apagam as próprias (o mestre apaga as de todos). A **borracha** (no desenho e nas paredes) apaga só por onde passa, arrastando: corta traços e paredes; seta, círculo e porta tocados somem inteiros. **Desfazer** (botão de cada ferramenta ou **Ctrl+Z**) volta o último desenho, parede ou tocha colocado, arrastado ou apagado com a borracha; com outra ferramenta, o Ctrl+Z desfaz o último que você fez no mapa. Com o mapa estreito, a barra mostra só os ícones das ferramentas. **Névoa de guerra** (mestre): a ferramenta *Névoa* liga a névoa da cena (o mapa começa coberto para os jogadores) e revela ou cobre com pincel, retângulo ou *Cômodo* (um clique dentro da sala revela até as paredes e portas fechadas); *Revelar o mapa* e *Cobrir tudo* fazem de uma vez. Com *Visão dos personagens*, cada aliado revela em volta dele (paredes e portas fechadas bloqueiam; o alcance vem da luz do clima: dia 120 ft, entardecer 60, luar 30, noite 20, ou 60 com *Visão no escuro*; em mapa grande e aberto, o mestre fixa ao lado um alcance da cena, 30, 60 ou 120 ft, igual para todos), e o que já foi visto fica escurecido, sem os inimigos de agora; um mob que sai da vista deixa um **?** vermelho onde foi visto por último; um NPC já encontrado continua à vista com o token, até o mestre cobrir o lugar ou ocultá-lo. Para conferir, o mestre pode **ver como um jogador**: o olho ao lado do nome no painel *Na sessão* (aba *Mesa*) mostra o mapa exatamente como aquele jogador recebe (névoa, visão, sem o que está oculto), só para olhar; a faixa no lugar da barra troca de jogador ou sai. O mestre vê através; os jogadores não recebem inimigos, efeitos, desenhos nem paredes que estejam na parte coberta. **Paredes, portas e janelas** (mestre): traçadas nas linhas do grid ou livres (no traço livre, a ponta gruda numa parede perto; Ctrl solta onde quiser); paredes que se encostam viram uma peça só. Porta ou janela traçada por cima de uma parede abre o vão nela. Qualquer um abre e fecha uma porta clicando nela, menos as trancadas; porta secreta só o mestre vê. A janela deixa ver e passar a luz; o mestre fecha a persiana com um clique. Dentro de um cômodo fechado não cai sombra de sol (o telhado fica invisível) e de dia a luz é um pouco mais baixa; pela janela aberta entra o sol. É só visual: ninguém fica bloqueado. Cada parede tem um **desenho** (pedra, rocha, madeira, tijolo, paliçada, muralha, cerca de madeira, grade de ferro, arame farpado, sebe, muro baixo): escolha em *Desenho* no painel da ferramenta antes de traçar, ou use *Trocar desenho* e arraste por cima das que já existem (*Todas* muda a cena inteira). Cerca, grade, arame, sebe e muro baixo **deixam ver** através (inclusive com o portão fechado); porta neles vira portão. **Baús** (mestre): a ferramenta *Baús* (J) põe um baú numa casa, em três desenhos; clique nele para dar nome, trancar, deixar invisível e pôr o loot (moedas, itens e armas). Os jogadores não veem o conteúdo até alguém abrir: clicar no baú (com *Mover*) abre ele para todos, com uma contagem para cada um marcar *Quero* (configurável em *Configurações*); quem quiser a mesma coisa rola d20, automático. Depois, *Pegar*; o mestre pode *Dar para…* a qualquer momento. **Objetos** (mestre): a ferramenta *Objetos* (O) põe árvores, arbustos, pedras, troncos, entulho, barris, caixotes, tábuas, mesas, pilares, estátuas, ossos, altar, barraca, carroça, poço, estante, cama, sacos, cogumelos, flores, pinheiro, palmeira e grama alta, cada um um pouco diferente (*Variar* sorteia outro); clique para pôr (Shift: no centro da casa), arraste para mover, alças para tamanho e giro, Delete apaga, Ctrl+C / Ctrl+V copia e cola. O modo *Espalhar* pinta uma área com um conjunto (*Floresta*, *Bosque ralo*, *Pedregal*, *Entulho*, *Campo*), no tamanho de pincel e na densidade escolhidos, sem encavalar; *Apagar* tira os objetos que o pincel tocar (até 800 por cena). Árvores, arbustos, flores, pinheiros, palmeiras e grama alta balançam com o vento (mais forte com clima de vento; param com *Reduzir efeitos* e enquanto a ferramenta *Objetos* está aberta). A copa da árvore fica por cima dos tokens (transparente com alguém embaixo); árvore, pedregulho, pilar, pilha de caixotes, estátua, barraca e estante atrapalham a visão dos personagens (dá para desligar em cada um). **Pintar efeitos** (mestre): a ferramenta *Pintar efeitos* (E) pinta qualquer efeito casa a casa (pincel 1, 3×3 ou 5×5), com *Apagar* e *Desfazer*; o mesmo tipo vira um efeito só no painel *Efeitos no mapa* ("Fogo (pintado)"), que liga, transforma e remove, e fica até o mestre tirar. **Terreno** (mestre): a ferramenta *Terreno* (M) pinta o chão do mapa com pincel livre (tamanho e força à escolha) ou em *Retângulo* (arraste de canto a canto; os cantos encaixam nas casas, com Shift na meia casa) em grama, grama seca, terra, terra escura, pedra, pedra clara, areia, água, água funda, terra batida, neve e mar, desenhados em aquarela; passar de novo carrega a cor, e terrenos vizinhos se misturam na borda. **Relevo** (mestre): a ferramenta *Relevo* (N) pinta níveis de −2 a +3; entre um nível e outro aparece um penhasco de rocha (*Escarpa*) ou uma encosta suave (*Suave*), com luz e sombra que seguem a luz da cena; no modo *Dunas*, o pincel faz a areia ondular em dunas (altura 1 a 3) sem mudar o nível (com clima de vento, a areia das dunas corre no sentido do vento). É só visual. Tem *Borracha*, *Desfazer* e *Apagar tudo*. A água pintada vira água animada com profundidade (barranco descendo da borda pintada, fundo aparecendo no raso); com *Correnteza*, o mestre marca no sentido em que a água corre (clique a clique, com duplo clique ou Enter para terminar, ou arrastando; começar na ponta de uma linha a continua) e ali ela vira rio (a água longe das linhas é lago, parada, com ondinhas). As linhas só aparecem para o mestre com o *Terreno* aberto. O **mar** tem ondas e espuma; junto à areia vira praia, junto à pedra ou a um morro do *Relevo* vira costa de pedra, e onde a pintura acaba sem nada do lado ele continua e some aos poucos (não precisa pintar até a borda). Com *Reduzir efeitos*, a água fica parada. O terreno fica por baixo do grid e dos tokens, acompanha o grid (quadrado ou hex), é de cada cena e vai no arquivo de sessão; *Limpar campo* apaga. **Ponte** (mestre): a ferramenta *Ponte* (U) põe pontes de tábuas, pedra ou corda (largura 1 a 3): arraste de uma margem à outra; clique numa ponte para escolher, arraste as alças para esticar, Delete apaga. A ponte pousa nas margens e faz sombra sobre a água ou o cânion do *Relevo*. **Escada** (mestre): a ferramenta *Escada* (Y) põe escadas de pedra ou madeira, com curvas (clique no pé, em cada virada e duas vezes no topo), em caracol ou de mão (arraste). No *Relevo* ela segue o chão; solta, sobe até um corte ou desce até um alçapão (*Sobe / Desce*). Clique numa escada para escolher: alças nos pontos, clique num trecho acrescenta um ponto, botão direito na alça tira, Delete apaga. Piso de tábuas sobre a água vira píer (estacas e espuma); laje, ladrilho e mosaico ganham borda de cais. **Piso** (mestre): a ferramenta *Piso* (K) pinta o chão de dentro em tábua corrida, tábua larga gasta (na horizontal ou na vertical), laje de pedra, ladrilho, mosaico ou tapete. *Cômodo* enche com um clique o lugar fechado por paredes, *Retângulo* encaixa nas casas (com Shift, na meia casa), *Pincel* pinta à mão e *Borracha* apaga; um material encosta no outro sem emenda e o tapete fica por cima. É só visual, de cada cena, vai no arquivo de sessão; *Limpar campo* e a troca de grid apagam. **Tochas** (mestre): a ferramenta *Tochas* põe fontes de luz em qualquer ponto do mapa: tocha fincada, tocha de ferro, braseiro, fogueira, lanterna, castiçal com velas, candelabro de pé, lamparina a óleo, orbe mágico e arandela. Clique no mapa ou arraste o desenho até lá; arrastar muda o lugar. A **arandela** gruda na parede mais perto do clique, virada para o seu lado, e só ilumina esse lado; se a parede for apagada, ela sai junto. Abaixo dos desenhos, a **cor da luz**: chama, azul, verde, roxa ou branca. A luz tremula e para nas paredes e portas fechadas; cada fonte ilumina até onde faz sentido (vela perto, fogueira longe). É só visual. **Ping:** botão *Ping* na barra do mapa e um toque ou clique no ponto (no computador, também Alt+clique ou botão do meio do mouse) para todos verem ali umas ondas com o seu nome. Na ferramenta *Ping*, o mestre pode ligar **Levar a visão de todos até o ping** ("olhem aqui"): o mapa de cada um desliza até lá. **Pausa** (mestre): o botão de pausa no fim da barra do mapa pausa o jogo para todos, com um aviso opcional ("Pausa de 10 min"); os jogadores veem o mapa escurecido com a placa *Jogo pausado* e não movem tokens até ele retomar (chat e dados continuam). A pausa não vai no arquivo de sessão. *✦ Área* mostra a área de uma magia para todos (cone, esfera, cilindro, linha ou cubo, tamanho em pés): clique na origem e arraste para apontar; Esc apaga. **Catálogo de monstros** (mestre): o painel *Bestiário* tem as abas *Meus modelos* e *Catálogo*, com monstros prontos do SRD 5.1 (busca, filtro por nível de desafio e tipo). *Adicionar ao bestiário* copia o monstro como modelo seu, editável; *Pôr no mapa* também cria os mobs. Editar não muda o catálogo, e o botão de restaurar no modelo volta os números originais. **Tabelas aleatórias** (mestre): o painel *Tabelas* (aba *Mesa*) guarda tabelas de texto (encontros, nomes, clima) e de loot; cada linha tem um peso, e a janela mostra o dado e a faixa de cada uma. Um clique rola e escreve no log, só para o mestre ou para todos (o olho alterna). No texto, `2d4 goblins` rola o dado e `[Nome de PNJ]` sorteia em outra tabela. Na janela do baú, *Rolar tabela de loot* põe o resultado de uma tabela de loot na lista do baú. *Adicionar exemplos* cria cinco tabelas para começar. **Hora do jogo** (mestre): o painel *Hora do jogo* (aba *Ambiente*) liga um relógio da aventura ("Dia 3 · 14:00", no topo para todos) que avança com descanso curto (1 h), longo (8 h) ou viagem; a luz do clima pode acompanhar a hora. **Diário da campanha** (mestre): o painel *Diário* (aba *Mesa*) e o livro no topo abrem o caderno da campanha, com entradas de sessão, missão, NPC, lugar ou outra; cada uma tem o texto, uma **nota secreta** que só o mestre vê e o dia do jogo (já vem o da *Hora do jogo*). O olho libera ou recolhe a entrada para os jogadores; missão pode ser marcada como concluída. Os jogadores leem as entradas liberadas pelo livro no topo (no celular também), sem a nota, e recebem um aviso quando o mestre libera ou muda alguma. O diário vai no arquivo de sessão. **Mapa do Dungeondraft** (mestre): no painel *Mapa*, *Importar do Dungeondraft* lê um arquivo Universal VTT (`.dd2vtt`, `.uvtt`, `.df2vtt`, exportado com a imagem) e monta a cena de uma vez: imagem, grid, paredes e portas (abertas ou fechadas, como no arquivo); as luzes podem virar tochas (desligado por padrão, porque muitas são só enfeite). Curvas com muitos pontos são simplificadas para caber no limite de 600 paredes da cena. No painel *Mapa*, o mestre escolhe o **grid** da cena: *Quadrado*, *Hex ↕* (pontas para cima) ou *Hex ↔* (lado reto em cima). No hex, os tokens encaixam no hex, criaturas grandes ocupam 3, 7 ou 19 hexes, a régua conta hexes e a calibração mede hexes; trocar o grid apaga paredes, névoa e pinturas (tokens e baús ficam nas mesmas casas). Áreas de magia encaixam no centro ou num vértice do hex; o pincel de efeitos pinta 1, 7 ou 19 hexes e o pincel dos objetos espalha e apaga em hexes. Paredes e portas encaixam nos vértices e nos meios dos lados do hex, e a névoa e a visão dos personagens funcionam em hexes, como no quadrado. No mesmo painel, o mestre pode ligar a **moldura da cena** (madeira entalhada, bronze dourado, ferro com rebites ou pedra; largura e altura em casas ou *Ajustar à imagem*): a cena fica dentro dela, fora é a mesa, e nada é posto nem pintado fora. Também escolhe a mesa em volta do mapa (couro, o padrão; madeira ou ardósia) e a **cor do grid** da cena, gira a imagem em 90° e muda o tamanho dela (para casar os quadrados do desenho com o grid) sem mexer nos tokens. Dois tokens não ficam na mesma casa. **Altura e direção** (menu do token, botão direito): altura em pés ("↑ 30 ft" voando, com sombra no chão; "↓ 10 ft" escavando) e uma setinha para onde o token olha, em 8 direções; com o token selecionado, **PgUp**/**PgDn** sobem e descem 5 ft e **,**/**.** giram 45°. Só visual: não muda régua nem alcance. A *Tocha* (menu *Mais* do painel *Selecionado*) acende uma tocha no combatente: chama no token, brilho quente de 20 ft (mais 20 de meia-luz) que ilumina a noite e, com a visão dos personagens da névoa, aumenta a visão no escuro e deixa a luz ser vista de longe. O *Alcance* (menu *Mais* do painel *Selecionado*) desenha um círculo em volta do token (alcance de arma, aura), na cor do token ou em outra que você escolher, visível para todos. Com uma área desenhada, *📌 Fixar como efeito* deixa ela no mapa, animada e com a borda esfumaçada (Fogo, Água, Solo molhado, Eletrificado, Vapor, Lama, Chão chamuscado, Gás tóxico, Ácido, Graxa, Teia, Plantas, Raízes, Névoa, Gelo, Escuridão, Luz sagrada ou uma cor), com quem conjurou, duração em rodadas (desconta no turno de quem conjurou) e concentração (some quando o conjurador perde a *Concentração*); com *Anda junto com quem conjurou*, a área acompanha o token dele quando ele anda (aura, *Espíritos Guardiões*). O nome do efeito não fica escrito no mapa: aparece ao passar o mouse (no celular, tocando nele), no idioma de quem vê. O painel *Efeitos no mapa* liga, desliga, prende ou solta do token e remove (cada um os próprios efeitos, o mestre todos) e **transforma**: a mesma área muda de estado (graxa pega fogo, água fica eletrificada, gelo derrete…), com as transformações comuns sugeridas primeiro. Qualquer um transforma um efeito que está vendo (é a magia dele) e passa a controlá-lo; com *Quando acabar, volta a ser…*, o estado novo dura o tempo dado e depois a área volta ao que era. O nome de um token aparece ao passar o mouse, por cima dos vizinhos. O mestre tem a coluna da esquerda em abas: **Combate**, **Mapa** (cenas, **Construir** e mapa: Paredes, Tochas, Baús, Objetos, Pintar efeitos, Terreno, Relevo e Piso ficam no painel *Construir*, com as opções logo abaixo; os atalhos abrem a aba sozinhos), **Ambiente** (clima e som) e **Mesa** (bestiário, jogadores, sessão, convite); se a vez mudar com outra aba aberta, *Combate* ganha um ponto. Painéis laterais recolhem clicando no título e mudam de largura arrastando a borda entre a coluna e o mapa (duplo clique volta ao padrão); a seta no meio da borda (ou arrastar até o fim) **recolhe a coluna inteira** e dá o espaço ao mapa. A tela do app tem no mínimo 1024 × 640 px: numa janela menor aparece barra de rolagem.

**Som**: o mestre comanda, no painel *Som*, o que **toda a mesa ouve**, no navegador de cada um:
- **Música**, **Ambiente** e **Segundo ambiente** tocam em loop, juntos (ex.: chuva lá fora e fogueira, com música de taverna por cima), com troca suave. Quem entra no meio ouve no mesmo ponto.
- **Efeitos** tocam uma vez para todos (trovão, explosão, golpe de espada, sino, gongo, tambores, flecha, magia, raio elétrico, moedas).
- O app já traz **sons gerados por ele mesmo**, sem arquivo: chuva, tempestade, vento, fogueira, caverna, mar, riacho, noite (grilos), masmorra e batimento cardíaco, além dos efeitos acima.
- **Seus arquivos** (MP3, OGG, WAV, M4A, FLAC…) ficam na **pasta de sons**: no app do mestre, *Documentos/Jamal's Tabletop/Sons* (botão *Adicionar* no painel, ou copie para a pasta e clique em atualizar). Os jogadores não baixam nada: recebem o arquivo da sua máquina.
- O mestre ajusta o volume de cada canal para a mesa; **cada pessoa** ajusta o próprio volume geral (e o mudo) em **Configurações** (engrenagem no topo), que vale só no computador dela. Navegadores só liberam áudio depois de um clique: se aparecer **Ativar som da mesa**, é só clicar.

**Clima**: no painel *Clima*, o mestre põe um clima sobre o mapa inteiro, igual para todos: chuva, chuva forte, **tempestade com relâmpagos** (clarão e trovão chegam juntos para todos), granizo, neve, nevasca, névoa, vento com folhas, tempestade de areia, cinzas caindo, brasas subindo, calor (miragem), vagalumes, luzes mágicas, esporos, pétalas e chuva de sangue, com **intensidade** e **vento**. A **luz** (dia, entardecer, noite, luar) é separada e combina com qualquer clima: de dia e no entardecer o sol faz as paredes projetarem sombra (no luar, a lua), a noite fica escura e as tochas iluminam em volta, paradas pelas paredes. O mestre sempre enxerga com um brilho mínimo, como no luar; *Ver como jogador* mostra o escuro de verdade. O painel sugere o ambiente sonoro que combina (*Tocar ambiente: Chuva*), sem ligar sozinho. Limpar o campo volta para sem clima, de dia. Em computador mais fraco, o botão de **reduzir o clima** na barra do mapa alivia (vale só naquele navegador).

**Idioma**: o app fala português, inglês e espanhol. Começa no idioma do navegador e cada um troca em **Configurações** (engrenagem no topo; na tela de entrada, no botão de idioma); vale só para quem trocou, então cada pessoa da mesa pode jogar no seu. Avisos e erros do servidor também são traduzidos; o que a mesa digita (nomes, notas) fica como foi escrito.

**Sobre**: clicar na versão ao lado do nome, no topo (no celular, *Sobre* no menu ☰), mostra versão, autor e os créditos e licenças das bibliotecas, fontes e ícones usados.

## Opções

Para quem quer ajustar algo. Passe como argumento ao app (ex.: `jamals-tabletop-2.0.0-win-x64.exe --port 4000`) ou como variável de ambiente; o argumento vence. `--help` lista tudo.

| Argumento | Variável | Padrão | Uso |
|---|---|---|---|
| `--port` | `PORT` | `3000` | Porta inicial (se ocupada, usa a próxima livre e avisa) |
| `--max-players` | `MAX_PLAYERS` | `6` | Limite de jogadores conectados (além do mestre) |
| `--no-open` | `OPEN_BROWSER=0` | abre | Não abre o navegador ao iniciar |
| `--gm-key` | `GM_KEY` | gerada | Chave de mestre fixa (mín. 8 caracteres) |
| `--no-gm-loopback` | `GM_LOOPBACK=0` | ligado | localhost deixa de ser mestre; só a chave vale (Docker) |
| `--public-urls` | `PUBLIC_URLS` | detectados | Endereços de convite, separados por vírgula |
| `--no-detect-addresses` | `DETECT_ADDRESSES=0` | ligado | Não lista os IPs da máquina como convite (Docker) |
| `--sounds-dir` | `SOUNDS_DIR` | app do mestre: *Documentos/Jamal's Tabletop/Sons*; servidor: nenhuma | Pasta com as músicas e sons do mestre. Sem ela, só os sons gerados pelo app |

`GET /healthz` responde `{"ok":true,"version":…}` (usado no healthcheck do Docker).

## Alternativa: Docker

Para quem já usa Docker ou tem um servidor em casa. A imagem oficial é publicada a cada versão em `ghcr.io/jorgemombach/rpgtabletop` (tags `latest`, `X.Y` e `X.Y.Z`).

No container o mestre **não** é reconhecido por `localhost` (as conexões chegam pela rede interna do Docker): ele entra pelo **link com a chave**, mostrado nos logs. Os endereços de convite também não são detectados lá dentro: informe-os em `PUBLIC_URLS`.

```bash
docker run -d --name simulador -p 3000:3000 -e GM_KEY=uma-chave-sua -e PUBLIC_URLS=http://192.168.0.10:3000 ghcr.io/jorgemombach/rpgtabletop:latest
```

```bash
docker logs simulador
```

O log mostra o *Link de mestre* e os endereços dos jogadores. Para encerrar: `docker stop simulador`.

Com o [`docker-compose.yml`](docker-compose.yml) do repositório (edite `GM_KEY` e `PUBLIC_URLS` antes): `docker compose up -d`, `docker compose logs`, `docker compose down`.

- `GM_KEY`: fixe uma chave (mín. 8 caracteres) para o link do mestre não mudar a cada reinício; sem ela, uma nova é gerada a cada início.
- `PUBLIC_URLS`: o(s) endereço(s) pelos quais os jogadores chegam nesta máquina (IP da LAN e/ou do Tailscale). Se publicar em outra porta (`-p 8080:3000`), use essa porta nos endereços.
- `SOUNDS_DIR`: pasta de músicas e sons do mestre dentro do container; monte uma pasta sua nela (ex.: `-v ./sons:/sons -e SOUNDS_DIR=/sons`). Sem ela, só os sons gerados pelo app.
- A imagem roda como usuário sem privilégios, tem healthcheck em `/healthz` e encerra limpo com `docker stop`.

## Problemas comuns

| Sintoma | O que fazer |
|---|---|
| "O Windows protegeu o computador" | Normal para app sem assinatura paga: **Mais informações → Executar assim mesmo**. |
| A mesa não abre ("Não foi possível iniciar a mesa") | A janela mostra o motivo e um botão **Tentar de novo**. Opção inválida (ex.: `--port`) também aparece ali. |
| App subiu em outra porta (3001…) | A 3000 estava ocupada (outra sessão aberta?). Use o endereço do painel *Convidar jogadores*, ou feche a outra sessão. |
| Página do jogador **fica carregando para sempre** (Tailscale) | Duas causas comuns: (1) o jogador não está na rede do mestre — no painel do Tailscale do mestre, o computador dele precisa aparecer em **Machines** (veja *Jogadores: conectando*, passo 2); (2) o Firewall do Windows do mestre liberou o app só em *Redes públicas*, mas o Tailscale é *Privada*. Para (2), no PowerShell como administrador: `New-NetFirewallRule -DisplayName "Jamal's Tabletop (Tailscale)" -Direction Inbound -Protocol TCP -LocalPort 3000-3010 -Profile Private -Action Allow` |
| Jogador não conecta pela LAN | Confira se estão na mesma rede e se o Firewall do Windows permitiu o app no tipo da sua rede (Privada ou Pública). Se negou sem querer, libere a porta (PowerShell como administrador): `New-NetFirewallRule -DisplayName "Jamal's Tabletop" -Direction Inbound -Protocol TCP -LocalPort 3000-3010 -Action Allow` |
| Mestre entrou como "Jogador" | Use o app na máquina do mestre (ou `http://localhost:3000`), ou o link de mestre (`?gm=`) do painel *Convidar jogadores*. |
| A janela do app **fechou ou ficou branca** | Se só a janela cair, ela volta sozinha e o jogo continua. O app anota cada falha em `falhas.log`, na pasta dele (no Windows: `%APPDATA%\Jamal's Tabletop`). Mande esse arquivo junto com o aviso do problema. Ele só tem data, versão, motivo e memória, nada da partida. |
| "Sala cheia" | Limite de 6 jogadores; aumente com `--max-players`. |

## Desenvolvimento

Para quem mexe no código. Requer **Node.js 20.12 ou mais novo** (testado no 24 LTS); no Windows: `winget install OpenJS.NodeJS.LTS`.

```bash
npm install
```

| Comando | O que faz |
|---|---|
| `npm run dev` | Servidor (3999, para não brigar com o app do mestre aberto na 3000) + Vite (5173) com hot reload. Mestre em `http://localhost:5173`, jogadores em `http://<ip>:5173` |
| `npm run typecheck` | `tsc` em shared, server, client e desktop |
| `npm test` | Testes de integração do servidor |
| `npm run build` | Gera `dist/server.cjs` (servidor num arquivo, via esbuild) e `dist/public/` (client) |
| `npm start` | Roda `node dist/server.cjs` (precisa do `build` antes). A pasta `dist/` roda em qualquer máquina com Node, sem `npm install` |
| `npm run app` | Compila e abre o app do mestre (Electron) sem empacotar — para testar a janela, o aviso ao fechar etc. |
| `npm run package` | Gera o app do **sistema atual** em `release/` (electron-builder, ADR-18): `.exe` portátil, `.dmg` ou `.AppImage` |
| `npm run icon` | Regera `assets/icon.ico`, `assets/icon.png` e `assets/splash.bmp` (desenha no Electron, com a fonte Cinzel) |

Regras do projeto (fluxo, testes, changelog, release e **padrões de interface**) estão no [CLAUDE.md](CLAUDE.md).

**Arte da tela de entrada:** coloque uma imagem em `client/src/assets/login-bg.jpg` (ou `.png`/`.webp`) e ela vira o fundo da tela de entrada no próximo build. Sem o arquivo, o fundo é o padrão (o tapete de couro da mesa à luz de vela).

### Fluxo de trabalho e CI

- A `master` é protegida: toda mudança vai numa branch (`feat/…`, `fix/…`, `docs/…`) e entra por Pull Request com os checks verdes.
- Checks de todo PR (aba **Checks**):
  - **Testes** no Linux e no Windows: typecheck, testes e build.
  - **Executáveis**: o app do mestre (Electron) de Windows, Linux e macOS, com teste de fumaça. Ficam 7 dias em **Artifacts** na página da execução — bom para testar antes do merge.
  - **Build e teste de fumaça** da imagem Docker.

### Publicar uma versão

O `CHANGELOG.md` e a versão **não são atualizados sozinhos**: a CI só confere.

1. Numa branch: atualize `version` no `package.json` (SemVer: correção → `1.1.1`, novidade → `1.2.0`), rode `npm install --package-lock-only` e mova as notas de *Não lançado* para `## [X.Y.Z] - AAAA-MM-DD` no [CHANGELOG.md](CHANGELOG.md) (e os links do rodapé). PR e merge.
2. Na `master` atualizada, crie e envie a tag:

   ```bash
   git tag v1.2.0
   ```

   ```bash
   git push origin v1.2.0
   ```

3. O workflow **Release** confere se a tag bate com o `package.json` e se o CHANGELOG tem a seção, gera o app dos 3 sistemas, publica a imagem no GHCR e cria a GitHub Release com as notas, os pacotes (`.exe`, `.dmg`, `.AppImage`) e o `SHA256SUMS.txt`.

Se a tag não bater com a versão, a release falha antes de publicar qualquer coisa: apague a tag (`git push --delete origin vX.Y.Z` e `git tag -d vX.Y.Z`), corrija e crie de novo.

### Estrutura

```
shared/   tipos do estado, contrato dos eventos Socket.IO, limites, regra de distância e versão
server/   Express + Socket.IO; estado em memória, ações (src/actions), permissões e filtro por papel
client/   Vite + React + Zustand; mapa com react-konva (src/map)
desktop/  app do mestre (Electron): janela, tela de abertura e aviso ao fechar; usa o startServer do server
scripts/  build (dist/), pacote do app (release/), ícone e notas de release
assets/   ícones do app
docs/     guia visual (identidade, paleta, componentes)
.github/  CI (testes, app dos 3 sistemas, Docker) e release
```

A versão do app é o campo `version` do `package.json` raiz: aparece na interface, no console e no `/healthz`.

## Status

| Entregável | Status |
|---|---|
| E1–E7 — Simulador jogável (sessão, combatentes, dados, mapa, iniciativa, magias, ciclo da batalha) | ✅ v1.0.0 |
| E8 — Preparação para distribuição | ✅ v1.1.0 |
| E9 — Imagem Docker | ✅ v1.1.0 |
| E10 — Executável (Node SEA; substituído pelo app Electron na 2.0) | ✅ v1.1.0 |
| E11 — CI/CD e releases | ✅ v1.1.0 |
| E13 — Correções e identidade (Jamal's Tabletop) | ✅ v2.0.0 |
| E14 — Base de UX (Mantine) | ✅ v2.0.0 |
| E15 — NPCs neutros e condições | ✅ v2.0.0 |
| E16 — Dados no combate | ✅ v2.0.0 |
| E17 — Mapa: rotação, escala e áreas de magia | ✅ v2.0.0 |
| E19 — Efeitos persistentes no mapa | ✅ v2.0.0 |
| E20 — Identidade visual "Grimório sombrio" | ✅ v2.0.0 |
| E18 — Salvar e carregar sessão | ✅ v2.0.0 |
| E12 — App do mestre com janela própria (Electron) | ✅ v2.0.0 |
| Correções do app no macOS e no Windows | ✅ v2.0.1 |
| E21 — Quem está na luta (iniciativa em campo, ocultos, animais, conjurados) | ✅ v2.1.0 |
| E22 — Dados à vista (log destacável, rolagem animada) | ✅ v2.2.0 |
| E24 — Animações do campo e mudança de estado dos efeitos | ✅ v2.3.0 |
| E25 — Som (música, ambiente e efeitos para todos) e efeito Ácido | ✅ v2.4.0 |
| E26 — Melhorias da mesa (nomes, rolagens, log sincronizado) e clima no mapa | ✅ v2.5.0 |
| E23 — Celular e tablet (jogadores) | ✅ v2.6.0 |
| Som mais realista e barulho dos dados | ✅ v2.7.0 |
| Melhorias da mesa: ficha, combate, mapa (cenas, desenho, paredes e portas), base de tradução | ✅ v2.8.0 |
| Névoa de guerra (pintada, cômodo e visão dos personagens), tochas, regras da mesa, chefe com fases, abas do mestre, inglês e espanhol completos | ✅ v2.9.0 |
| Cara de jogo (tokens, paredes, mesa, efeitos, trilha de iniciativa, atalhos), setas dos jogadores, borracha, Luz sagrada e correções da mesa | ✅ v2.10.0 |
| Tochas fixas no mapa, andar com o mapa por W, A, S, D, correções de desempenho e dos dados | ✅ v2.11.0 |
| Configurações, baús com loot, armas no inventário, ficha completa em janela, ataques e magias com busca, pincel de efeitos, CA opcional | ✅ v2.12.0 |
| Cenário (objetos, paredes novas, painel Construir), fichas em arquivo, chat e sussurro, rolagens secretas e salvas, pausa, Dungeondraft, altura e direção, ver como jogador, catálogo SRD 5.1, tabelas aleatórias, hora do jogo | ✅ v2.13.0 |
| Diário da campanha, grid hexagonal e criação de mapa (terreno, água animada, vento, relevo, luz e sombras, paredes e janelas em alta definição, pisos, pontes, píer e escadas) | ✅ v2.14.0 |
| Troca do motor do mapa (objetos, sombras, névoa, efeitos e clima na placa de vídeo), moldura da cena, mar, terrenos novos, fontes de luz novas e desempenho (zoom, água, visão) | ✅ v2.15.0 |
