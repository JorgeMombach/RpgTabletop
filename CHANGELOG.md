# Changelog

Mudanças de cada versão do Jamal's Tabletop (antes chamado Simulador de Encontros). Formato baseado em [Keep a Changelog](https://keepachangelog.com/pt-BR/1.1.0/); versões seguem [SemVer](https://semver.org/lang/pt-BR/).

A seção da versão vira o texto da GitHub Release. Antes de criar a tag `vX.Y.Z`, mova o que estiver em *Não lançado* para `## [X.Y.Z] - AAAA-MM-DD` e atualize `version` no `package.json`.

## [Não lançado]

### Adicionado

- **Qual placa de vídeo desenha o mapa:** o medidor de fps mostra o nome da placa (passe o mouse para o nome completo). Num PC com placa dedicada, se aparecer a integrada do processador, o README explica como trocar no Windows.
- **Teste de desempenho do mapa:** em *Configurações → Este dispositivo*, o mestre roda um teste de cerca de dois minutos (água animando e arrastar o mapa em zoom alto, numa cena de teste que some no fim) e copia o relatório para mandar a quem desenvolve. Ajuda a achar o que deixa o mapa lento em cada computador.

### Alterado

- **Arrastar e dar zoom mais lisos em placa de vídeo fraca:** na qualidade *Automática* (e na *Leve*), enquanto o mapa é arrastado ou o zoom anda, o chão é redesenhado com menos pixels e fica nítido ao soltar. Antes, cada redesenho no meio do gesto travava a placa integrada por até um terço de segundo. Na *Nítida* nada muda. O desenho leve do gesto usa um canto da imagem do mapa em vez de mudar o tamanho dela, o que deixava o começo e o fim de cada zoom mais lentos.
- **Névoa e chuva mais leves para a placa de vídeo:** a fumaça da névoa de guerra e o molhado/neve no chão são desenhados com metade dos pixels e ampliados (são macios; a diferença não aparece). Na placa integrada, a névoa era a parte mais cara do mapa. O mesmo vale para a névoa por cima das copas das árvores (o que some no nunca visto e escurece no explorado).
- **Luz das tochas mais leve para a placa de vídeo:** a sombra de objetos e tokens pela luz de uma tocha (ou de um efeito que acende luz) só é calculada quando há algum objeto ou token ao alcance dela; antes era calculada em toda a área iluminada, mesmo vazia. A imagem não muda.
- **App do mestre usa a placa de vídeo dedicada:** num PC com duas placas (a integrada do processador e uma dedicada), o app pede a dedicada; antes o mapa podia ser desenhado na integrada, bem mais lenta.
- **Pintar relevo sem derrubar o fps:** arrastar o pincel de relevo redesenhava a tela inteira do mapa a cada passo do mouse, e cada pedaço de relevo pronto refazia o terreno todo. Agora só a camada do relevo (e as pontes e escadas, que assentam nele) é refeita. No notebook de teste, o fps enquanto se pinta foi de ~30 (com trancos de até um quarto de segundo) para 60.
- **Teste de desempenho:** mede também pintar relevo arrastando o mouse.
- **Andar com o mapa pelo W A S D mais leve:** segurar W, A, S ou D anda com o mapa como o arraste (só a imagem anda, o mapa é redesenhado com folga e fica nítido ao soltar a tecla). Antes o mapa inteiro era redesenhado a cada quadro e o fps caía bem mais que arrastando com o mouse (na placa integrada, de ~25 para ~56 quadros por segundo).
- **Ponteiro do mouse por ferramenta:** com *Mover*, o ponteiro é a mãozinha (fechada enquanto se arrasta o mapa); pincéis, régua, área, ponte, escada e paredes usam a mira em cruz. Três ponteiros próprios, no estilo do app: retângulo (terreno, piso e névoa no modo retângulo, com um quadradinho), pôr no mapa (objetos, baús, tochas e token sendo posto, com um +) e ping (com uma exclamação). Ao tirar o mouse de cima de um token ou objeto, ou ao trocar de ferramenta com ele em cima, volta o ponteiro da ferramenta. Objetos, baús e tochas em construção mostram a mãozinha de arrastar.
- **Prévia de verdade ao pôr ponte e escada:** enquanto se arrasta uma ponte ou se desenha uma escada, ela aparece como vai ficar (tábuas, pedra, madeira, sombra), meio transparente, com o contorno tracejado por cima. Antes era só um retângulo de cor chapada. Sem a placa de vídeo, continua o retângulo.
- **Mirar a área antes de pôr:** com a ferramenta *Área*, a forma escolhida segue o mouse no tamanho escolhido, clara e tracejada, e só quem mira vê. Com um token escolhido, cone, linha e cubo saem da borda dele e apontam para o mouse: dá para ver se a magia pega alguém sem mostrar à mesa. Sem token, **Q** e **E** (ou **Shift** + roda do mouse) giram de 15 em 15°; com a *Área* aberta, Q e E deixam de trocar de ferramenta (V ou Esc saem). O clique põe a área como a prévia mostrava, e o resto continua igual (arrastar gira, *Fixar* vira efeito).
- **Ver onde o objeto, o baú e a tocha vão cair:** com *Objetos* (modo pôr), *Baús* ou *Tochas*, a peça escolhida segue o mouse meio transparente, no lugar onde o clique vai pô-la (o baú na casa; com Shift, o objeto no centro da casa). O objeto da prévia é exatamente o que o clique põe (a mesma variação); o próximo vem com outra.
- **Amostras do painel *Construir* iguais ao mapa:** em *Terreno*, *Piso*, *Ponte* e *Escada*, cada amostra é um pedaço do desenho de verdade (grama com folhas, pedra em lajes, areia, neve, tábuas, mosaico, o tapete com barra e medalhão, a ponte sobre a água, a escada com degraus). Antes, o terreno usava uma aquarela antiga que às vezes nem lembrava o que se pintava (a areia saía escura) e piso, ponte e escada eram uma cor chapada. Água e mar mostram a cor da água, sem o brilho animado. Sem a placa de vídeo, ficam as amostras de antes.
- **Objetos pequenos entram menores:** cogumelos, flores, ossos, pedrinhas e capim alto já entram no mapa num tamanho mais natural (os cogumelos em 60%), ao pôr um a um e com o pincel *Espalhar*. A prévia que segue o mouse mostra o tamanho certo. Os objetos já postos não mudam, e o tamanho continua ajustável pelas alças ou pela barra.

### Corrigido

- **Sombra do relevo em faixas por cima de pontes e escadas:** a sombra que o morro ou a cratera fazem no chão caía também na ponte e na escada que passam acima dele (no entardecer, uma faixa escura atravessando as tábuas). Agora a sombra do relevo é calculada na altura do tabuleiro e do degrau: só escurece onde o relevo tapa o sol deles de verdade.
- **Ícones de *Objetos* sem "recarregar":** ao abrir o painel pela primeira vez, os ícones apareciam no desenho antigo e trocavam pelo novo um instante depois. Agora o mestre prepara o desenho dos objetos logo que o mapa abre, e um ícone que ainda não ficou pronto aparece vazio por um instante, sem o desenho antigo. Sem a placa de vídeo, continuam os ícones de antes.

## [2.16.0] - 2026-12-01

### Adicionado

- **Medidor de fps:** em *Configurações → Mostrar fps*, cada um vê no canto do mapa quantos quadros por segundo a tela desenha, o quadro mais demorado e quanto leva o desenho do chão.
- **Resolução automática do mapa:** em computador que não aguenta (placa de vídeo integrada), o mapa passa a desenhar com menos pixels enquanto anima (até 60%), um degrau por vez, e volta sozinho à resolução cheia quando alivia. Em computador bom não muda nada; o medidor de fps mostra quando está reduzida.
- **Qualidade do mapa:** em *Configurações → Este dispositivo*, cada um escolhe *Automática* (o padrão, com a resolução automática), *Nítida* (sempre na resolução da tela) ou *Leve* (sempre com menos pixels, para computador ou celular fraco).

### Alterado

- **Arrastar o mapa mais leve:** durante o arraste só a imagem anda; o mapa é redesenhado com uma folga em volta a cada pedaço do caminho e fica nítido ao soltar (a água para enquanto arrasta, como no zoom). Ajuda em computador com placa de vídeo integrada.
- **Ponte por cima dos objetos:** pedras, troncos, barris e outros objetos embaixo de uma ponte ficam escondidos pelo tabuleiro (antes apareciam por cima dele). Os marcados *Acima dos tokens*, como as árvores, continuam por cima.
- **Sombras mais suaves:** a sombra do sol de paredes, relevo, objetos e tokens tem a borda macia.
- **Objetos redesenhados:** flores (flores de cinco pétalas bem visíveis), grama alta (touceiras tombando, com espigas), cogumelos (maiores, em três tipos), ossos (crânio reconhecível, volume e textura de osso velho) e tronco caído (madeira morta com sulcos, nós e ponta quebrada).
- **Pintar relevo sem engasgar:** a resposta do cálculo do relevo segurava a tela por 70 a 150 ms a cada traço (mais em computador fraco); agora leva poucos milissegundos.
- **Construir:** a ferramenta *Pincel* agora se chama *Pintar efeitos* (é ela que pinta fogo, gelo, teia… casa a casa).

### Removido

- **Ponte de tábuas dos objetos:** saiu do painel *Objetos*; a ferramenta *Ponte* faz pontes de tábuas, pedra e corda.

### Corrigido

- **Mar junto à moldura:** o mar vai direto até a moldura, sem a faixa de praia ou de terra que aparecia quando havia terreno pintado do lado de fora.
- **Sombra e luz fora da moldura:** a sombra do relevo e a poça de luz das tochas não passam mais para a mesa; fora da moldura fica só a luz geral da cena.
- **Mar aberto:** a água rasa, a espuma e as ondas aparecem só junto à terra pintada (areia, grama, neve…); onde não há nada pintado em volta, o mar continua fundo e some aos poucos, como na borda do mapa.
- **Clima sobre a água:** neve, granizo, poças de chuva e folhas não se acumulam mais em cima do mar, de lagos e de rios (píer, cais e pontes continuam cobertos).
- **Aviso de não salvo:** fechar o app (ou a aba) agora pergunta se quer salvar depois de qualquer alteração, inclusive só pintar terreno, relevo ou piso, ou pôr objetos, paredes e luzes num mapa sem imagem. Antes, sem personagens nem imagem de mapa, fechava direto e perdia tudo.

## [2.15.0] - 2026-11-25

### Adicionado

- **Moldura da cena:** no painel *Mapa*, o mestre pode ligar uma moldura (madeira entalhada, bronze dourado, ferro com rebites ou pedra) do tamanho que quiser, em casas, ou ajustada à imagem do mapa. A cena acontece dentro dela: fora fica a mesa, e nada pode ser posto ou pintado lá (tokens, objetos, tochas, baús, paredes, pontes, escadas, efeitos, desenhos e pincéis). O que já estava fora não é apagado: fica escondido sob a mesa.
- **Terrenos novos:** terra batida (o barro claro da margem da água) e neve.
- **Mar:** terreno novo, com ondas que vêm de várias direções ao largo e quebram perto da costa, raso turquesa que escurece até o azul fundo, carneirinhos e espuma rendada. A costa depende do que está do lado: na areia ou terra batida vira praia (a onda sobe e desce na areia molhada), na pedra ou junto a relevo mais alto vira costa de pedra (a onda bate na base e arrebenta), no resto, margem rasa. Onde a pintura do mar acaba sem nada do lado, o mar continua e some aos poucos (borda aberta), sem margem em volta. Píer (piso de tábuas) e pontes sobre o mar funcionam como na água. Com *Reduzir efeitos*, fica parado.
- **Fontes de luz novas:** além das tochas, a ferramenta *Tochas* põe fogueira, lanterna, castiçal com velas, candelabro de pé, lamparina a óleo, orbe mágico e a **arandela**, que gruda na parede mais perto e só ilumina o lado de dentro (some junto se a parede for apagada). Cada uma ilumina até onde faz sentido (a vela, perto; a fogueira, longe) e treme do seu jeito. A luz pode ser chama, azul (fogo mágico), verde (fogo-fátuo), roxa ou branca fria, e a cor tinge a chama e o chão.

### Alterado
- **Sombras sobre o relevo:** objetos e tokens em cima de um patamar fazem sombra a partir do alto dele (de dia, a sombra da árvore na beira desce o penhasco), e a luz das tochas e dos efeitos conta a altura do chão onde estão.
- **Visão dos personagens mais lisa e mais rápida:** com a névoa e a visão ligadas, a casa que aparece só em parte atrás da ponta de uma parede ou pilar agora conta como vista (a borda da visão sai lisa, sem degrau; quem estiver nela aparece). A conta da visão ficou muito mais rápida: arrastar um token com a visão ligada pesa bem menos num mapa cheio de paredes.
- **Zoom e água mais leves:** aproximar com a rodinha não refaz mais o mapa inteiro a cada passo (só quando a rodinha para), e afastar refaz a cada dois passos; riscar ou desfazer a correnteza da água não redesenha mais os painéis laterais. Na cena pesada de teste, o zoom e pintar água várias vezes seguidas ficaram bem mais lisos.
- **Tochas redesenhadas:** a fincada, a de ferro e o braseiro agora são desenhados pela placa de vídeo, como os objetos: madeira, ferro e brasa ponto a ponto, luz de um lado, contorno fino e chama animada, nítidos em qualquer zoom. Sem WebGL 2, fica o desenho de antes.
- **Objetos redesenhados, nítidos e com luz:** os 28 objetos do cenário (árvores, pinheiros, palmeiras, arbustos, flores, grama alta, pedras, troncos, barris, caixotes, mesas, estantes, camas, carroça, poço, pilar, estátua, altar, barraca, sacos, ossos e o resto) agora são desenhados pela placa de vídeo, no estilo do chão: folhas e pedra em aquarela, madeira com veio, ferro, tecido e osso desenhados ponto a ponto, contorno fino e nítidos em qualquer zoom. Cada parte pega o sol (ou a lua) de um lado e fica na sombra do outro; a tocha ilumina o lado virado para ela. Fazem sombra pela luz da cena (a dos objetos maciços sai do pé; a da árvore liga pelo tronco), e o token que entra na sombra escurece. Árvores, arbustos, pinheiros, palmeiras, grama alta e flores balançam com o vento. Duas árvores continuam nunca saindo iguais, e os mapas salvos abrem com os mesmos objetos. Os ícones do painel *Objetos* também mudaram. Sem WebGL 2, fica o desenho de antes.
- **Sombras de tochas, tokens e objetos:** a luz das tochas (fixas e dos tokens) não atravessa mais árvores, pedras, móveis e tokens: cada um faz sombra para longe da tocha, longa quando a tocha é baixa (braseiro) e curta quando ela passa por cima (tocha de ferro sobre um caixote), girando e esticando quando o token anda ou é arrastado. Quem carrega a tocha não faz sombra dela mesma. Os tokens também fazem sombra do sol e da lua (longa no entardecer), e a sombra respeita a altura de quem recebe: uma copa alta não escurece com a sombra de um barril embaixo dela. De dia, a tocha quase não pesa e não faz leque de sombra. Com isso, os tokens perderam a sombrinha fixa da arte. Sem WebGL 2, fica como antes.
- **Névoa de guerra desenhada pela placa de vídeo:** rente às paredes a borda da visão fica firme e reta (segue a linha de visão, e a fumaça não vaza parede adentro nem sai de um pilar fechado); onde a visão acaba no campo aberto, ela se desfaz em fiapos que avançam e recuam. A fumaça tem volume e anda devagar, sem o ladrilho repetido; o explorado mostra o mapa escurecido e sem cor sob um véu de fumaça; copas de árvore no que ninguém viu ficam escondidas. Nunca mostra mais do que o servidor manda. O revelado pelo pincel do mestre tem a mesma borda. Sem WebGL 2, fica a névoa de antes.
- **Efeitos de área desenhados pela placa de vídeo:** mais nítidos e bem mais leves (muitas áreas na tela sem pesar), com as partículas calculadas na placa. Fogo com labaredas subindo, água com reflexos, gelo liso com rachaduras, teia de desenho, luz sagrada com as luzes girando em volta, e os demais refeitos no mesmo padrão. À noite, fogo, luz sagrada e eletricidade iluminam o entorno (barrados pelas paredes, com sombra de objetos e tokens), gás tóxico e ácido brilham fraco, e a escuridão apaga a luz, até a de tochas. A cor trocada pelo mestre tinge o desenho. Sem WebGL 2, fica como antes.
- **Clima vivendo no mapa:** o clima passou a andar com o mapa e a conhecer o cenário. A chuva respinga e forma poças, a neve vai cobrindo o chão, folhas, pétalas, cinzas e granizo pousam, a areia deixa um véu no sentido do vento; tudo acumula aos poucos desde o início do clima (igual para todos) e recomeça quando o mestre troca. Dentro de cômodos fechados não chove nem neva. O vento é o mesmo que balança as plantas; brasas, vagalumes, luzes mágicas e esporos brilham sozinhos à noite; a tempestade continua com o clarão e o trovão nos mesmos instantes. Mais leve que antes. Sem WebGL 2, fica como antes.
- **Sombra do entardecer mais curta:** no entardecer, paredes, relevo, pontes, pisos e escadas fazem sombra de ~2 casas por altura de parede (antes ~3), menos espichada pelo mapa.
- **Tochas menores:** a tocha e o suporte de ferro ocupam meia casa, e o braseiro 0,7 casa.
- **A água apaga as plantas:** pintar água ou água profunda por cima de uma floresta tira as árvores, arbustos, tocos, flores e afins que ficaram dentro da água; pedras e objetos ficam. Desfazer traz a água e as plantas de volta.
- **Nada em cima de parede:** tocha, baú e objeto não podem ser postos nem arrastados para cima de uma parede (portas e janelas não contam). O pincel de espalhar pula esses pontos. Tokens continuam livres.
- **Ponte de pedra:** o final ganhou um pilar quadrado de cada lado, com as muretas retas até a ponta (antes elas abriam em "V" e o caminho de pedra clara parecia uma mancha).
- **Escadas no relevo mais fáceis de ler:** degraus marcados (espelho escuro, nariz claro), mais claros conforme sobem, e um contorno separando a escada do chão.
- **Margem dos rios e lagos mais suave:** barranco mais raso e com menos contraste; nos rios finos ele fica estreito.

### Corrigido

- **Pincel do terreno:** o círculo do pincel não aparece mais no modo retângulo e some quando o mouse sai do mapa (também no Relevo e no Piso).
- **Água sem retângulo:** com água ou água profunda, só o pincel.
- **Aba Construir:** ícone e texto dos botões centralizados.
- **Zoom bem mais leve:** com muitos objetos no mapa, cada passo da rodinha travava (até meio segundo); agora o zoom anda a 60 quadros por segundo. Durante o gesto o mapa só estica, e o desenho nítido vem ao parar.
- **Animações que paravam e não voltavam:** depois de uma queda de quadros (zoom, arrasto, relevo calculando), a água, o vento e as tochas paravam até recarregar a página. Agora trabalho pontual não conta, e se o aparelho estiver mesmo lento a animação tenta de novo sozinha depois de alguns segundos.
- **Relevo perto de objetos:** pintar relevo ou dunas perto de uma floresta travava o mapa por um quarto de segundo a cada traço.
- **App do mestre que fecha sozinho:** se a janela cair, ela volta sozinha e o jogo continua; o app anota a falha em `falhas.log` (na pasta dele) para diagnóstico.
- **Rio fino:** pintado com o pincel mínimo (0,5 casa), o rio tinha mais margem de terra que água; agora a água aparece.

## [2.14.0] - 2026-11-21

### Adicionado
- **Escadas (mestre):** a ferramenta *Escada* (Y), no painel *Construir*, põe escadas de **pedra** ou **madeira** em três formatos: **escada** com curvas (clique no pé, em cada virada e duas vezes no topo, ou Enter; Backspace tira o último ponto, Esc cancela), **caracol** (arraste do centro para o lado do primeiro degrau; diâmetro de 1 a 3) e **de mão** (arraste do pé ao topo, de 1 a 4 casas). Os pontos encaixam na meia casa; com Shift, livres. No *Relevo*, a escada segue o chão: sobe e desce com ele, com degraus e patamares, cavada onde o chão é mais alto e construída onde é mais baixo, e a de mão fica encostada no penhasco, com os ganchos na borda. Solta, sobe até um corte (o andar de cima é outra cena) ou desce até um alçapão (*Sobe / Desce*). Clique numa escada para escolhê-la: alças nos pontos, clique num trecho acrescenta um ponto, botão direito na alça tira, o painel troca formato, material, largura e sentido, Delete apaga; tem *Desfazer*. Faz sombra pela luz da cena. Só visual; cada cena com as suas, no arquivo de sessão; *Limpar campo* apaga; trocar o grid mantém. Sem WebGL 2, a escada aparece chapada.
- **Pontes e píer (mestre):** a ferramenta *Ponte* (U), no painel *Construir*, põe pontes de **tábuas**, **pedra** ou **corda**, com largura de 1 a 3 casas: arraste de uma margem à outra (as pontas encaixam na meia casa; com Shift, livres). Clique numa ponte para escolhê-la: as alças nas pontas a esticam, o painel troca o tipo e a largura, Delete apaga; tem *Desfazer*. A ponte pousa nas margens (cabeceiras, caminho gasto, contato no chão) e só sobe sobre a água ou o vão do *Relevo*: a sombra cai na água ou lá no fundo do cânion, seguindo a luz da cena. O piso de tábuas pintado sobre a água vira **píer**, com estacas nas bordas, espuma e água escura embaixo (também nos mapas já salvos); laje, ladrilho e mosaico sobre a água ganham borda de cais. Só visual; cada cena com as suas, no arquivo de sessão; *Limpar campo* apaga; trocar o grid mantém. Sem WebGL 2, a ponte aparece chapada.
- **Terreno em retângulo (mestre):** o *Terreno* ganhou *Pincel / Retângulo*. No retângulo, arraste de um canto ao outro (os cantos encaixam nas casas; com Shift, na meia casa) para cobrir um quadrado ou retângulo de grama, areia, pedra ou qualquer outro terreno, com borda reta; a força do pincel vale (força cheia cobre por inteiro) e a *Borracha* também apaga em retângulo. A prévia aparece enquanto arrasta; *Desfazer* volta.
- **Diário da campanha:** caderno do mestre no painel *Diário* (aba *Mesa*) e no livro do topo. Cada entrada tem título, etiqueta (sessão, missão, NPC, lugar ou outra), dia do jogo (já preenchido com o da *Hora do jogo*), texto e uma **nota secreta** que nunca vai para os jogadores; missão pode ser marcada como concluída. A janela tem busca, filtro por etiqueta e a lista agrupada. O mestre libera ou recolhe cada entrada pelo olho; os jogadores leem as liberadas pelo livro no topo (no celular, em tela cheia), com uma bolinha e um aviso quando algo novo chega. O diário vai no arquivo de sessão e marca o *Não salvo*; *Limpar campo* não mexe nele.
- **Grid hexagonal:** no painel *Mapa*, o grid de cada cena pode ser *Quadrado*, *Hex ↕* (pontas para cima) ou *Hex ↔* (lado reto em cima), com confirmação quando a troca apaga paredes, névoa ou pinturas (elas só valem no grid em que foram feitas; tokens e baús ficam nas mesmas casas, e um efeito que andava com o token fica parado). No hex, os tokens encaixam no hex mais perto, criaturas grandes ocupam formas de hex (Grande 3, Enorme 7, Imenso 19, realçadas com o token escolhido), a régua conta hexes ("20 ft · 4 hex(es)") e a calibração mede hexes. Áreas de magia encaixam no centro ou num vértice do hex, e dá para fixá-las como efeito e prendê-las a um token; o pincel de efeitos pinta 1, 7 ou 19 hexes, e o pincel dos objetos (*Espalhar* e *Apagar*) trabalha em hexes. Paredes e portas encaixam nos vértices e nos meios dos lados do hex; a névoa pinta, cobre e revela em hexes (pincel de 1, 7 ou 19, retângulo, *Cômodo*, *Revelar o mapa*), com a borda esfumaçada desenhada em hexágonos; e a visão dos personagens enxerga do meio da forma de cada um, com explorado, "visto por último" e NPC encontrado como no quadrado. Importar do Dungeondraft volta a cena para quadrado. O grid vai no arquivo de sessão.
- **Terreno pintado (mestre):** a ferramenta *Terreno* (M), no painel *Construir*, pinta o chão do mapa com pincel livre em oito terrenos desenhados em aquarela (grama, grama seca, terra, terra escura, pedra, pedra clara, água e água funda), com folhinhas, pedrinhas, lajes e reflexos por cima. Passar de novo carrega a cor, e terrenos vizinhos se misturam numa borda irregular, como pintura à mão. Tem tamanho e força do pincel, *Borracha*, *Desfazer* (Ctrl+Z) e *Apagar tudo*. O terreno fica acima da imagem do mapa (ou do couro, sem imagem) e abaixo do grid, dos tokens e da névoa; funciona no quadrado e no hex, acompanha o grid e não some ao trocar o grid. Cada cena tem o seu, vai no arquivo de sessão, e *Limpar campo* apaga. Aquarelas do pacote *Hand-Painted Watercolor Terrain Textures* (CC0), com crédito na tela *Sobre*.
- **Plantas balançando com o vento:** árvores, arbustos e flores do mapa balançam numa brisa leve, a copa de cima indo mais longe que a de baixo e algumas folhas piscando na luz; a rajada atravessa o mapa, então vizinhas balançam quase juntas. Com clima de vento (vento com folhas, nevasca, tempestade de areia, tempestade), o balanço fica mais forte e vai para o lado do vento do clima. Ficam paradas com a ferramenta *Objetos* aberta, com *Reduzir efeitos* e, sozinhas, no aparelho que não der conta da animação. As árvores que já estavam nos mapas continuam com o mesmo desenho.
- **Água animada com profundidade:** a água pintada com o *Terreno* (água e água funda) virou água de verdade, desenhada pela placa de vídeo: fica numa baixada, com barranco de terra que desce da borda pintada (iluminado de um lado, na sombra do outro), o fundo raso aparecendo por baixo e a água escurecendo até turquesa funda no meio. Rio corre e lago ondula: com a ferramenta **Correnteza** (no painel do *Terreno*) o mestre risca linhas no sentido em que a água corre, e a água perto delas corre seguindo as curvas, mais rápida no meio, com espuma nas margens e esteira atrás de *Pedras* e *Pedregulhos* postos no rio; água sem linha por perto é lago, com ondinhas que nascem na margem. As linhas só aparecem para o mestre com o *Terreno* aberto (*Apagar linha*, *Desfazer*); vão em cada cena e no arquivo de sessão. Fica parada com *Reduzir efeitos* e no aparelho que não dá conta da animação; sem WebGL 2, a água continua a aquarela de antes.
- **Pinheiro, palmeira e grama alta (mestre):** três objetos novos que também balançam; o pinheiro e a palmeira ficam por cima dos tokens (o pinheiro atrapalha a visão). O pincel *Espalhar* ganhou o conjunto *Campo* (grama alta, flores, um ou outro arbusto e pedra), e a *Floresta* agora tem pinheiros.
- **Janelas (mestre):** modo *Janela* na ferramenta *Paredes*: arraste por cima de uma parede para abrir uma janela nela. Aberta, deixa ver e deixa passar a luz das tochas; com a **persiana fechada** (clique na janela com *Mover*, ou escolha-a em *Paredes › Janela*), não. De dia, o sol entra pela janela aberta e desenha um retângulo de luz no chão do cômodo. Vai no arquivo de sessão.
- **Areia (mestre):** nono terreno do *Terreno*, com grãos soltos e ondinhas de vento, para deserto e praia.
- **Dunas (mestre):** a ferramenta *Relevo* ganhou *Pintar: Nível / Dunas*. No modo *Dunas*, o pincel pinta a altura das dunas (1 a 3; 0 apaga) sem mudar o nível: a areia ondula em cristas e vales que pegam a luz e a sombra da cena. Com clima de vento, fiapos de areia correm por todo o campo de dunas no sentido do vento (sutis no vento comum, fortes na tempestade de areia), com mais areia saindo das cristas; param com *Reduzir efeitos*.
- **Relevo (mestre):** a ferramenta *Relevo* (N), no painel *Construir*, pinta níveis de −2 a +3 com pincel: patamares, morros, baixadas. Entre um nível e outro aparece sozinho um penhasco de rocha (*Escarpa*: rocha em camadas com borda clara, blocos e contorno fino) ou uma encosta que sobe suave, sem rocha (*Suave*: morro, monte). A face pega o sol de um lado e fica na sombra do outro, e o patamar alto joga sombra no baixo (comprida no entardecer). Funciona sobre o terreno pintado e sobre a imagem do mapa; a face cobre a água. Só visual: não muda régua, visão nem névoa. Tem *Desfazer* e *Aplainar tudo*; vai em cada cena e no arquivo de sessão. Sem WebGL 2, o chão fica plano.
- **Pisos (mestre):** a ferramenta *Piso* (K), no painel *Construir*, pinta o chão de dentro em seis materiais: tábua corrida e tábua larga gasta (na horizontal ou na vertical), laje de pedra, ladrilho, mosaico e tapete com barra. *Cômodo* enche com um clique o lugar fechado por paredes (cerca, paliçada e muralha também fecham; um cômodo dentro de outro fica de fora), *Retângulo* encaixa nas casas (com Shift, na meia casa), *Pincel* pinta à mão e *Borracha* apaga; tem *Desfazer* e *Apagar tudo*. Um material encosta no outro sem emenda, o tapete fica por cima, a borda do piso junta sujeira, a luz da cena pega o piso e o penhasco do relevo o cobre. Só visual; vai em cada cena e no arquivo de sessão, *Limpar campo* apaga e trocar o grid apaga o piso (como as paredes). Sem WebGL 2, o piso aparece em cores chapadas.

### Alterado
- **Pincel do terreno refeito:** o pincel agora pinta do tamanho do círculo do cursor (força cheia até 3/4 do raio, caindo só na beirada) e cada passada deposita a força escolhida uma vez: com força 1 (o novo padrão), uma passada cobre por inteiro; com menos força, passar de novo carrega mais. A borda entre terrenos ficou mais fina (continua irregular, como pintura à mão), sem a faixa larga e borrada de antes; vale também para o terreno que já estava pintado.
- **Correnteza clique a clique (mestre):** na ferramenta *Correnteza* do *Terreno*, cada clique põe um ponto da linha (duplo clique ou Enter termina, Esc cancela), com a linha seguindo o ponteiro até o próximo clique; arrastar continua riscando à mão. Começar o traço na ponta de uma linha que já existe continua essa linha (pelo fim, rio abaixo; pelo começo, rio acima), em vez de criar outra; *Desfazer* volta a linha como era.
- **Chão e água em alta definição:** com o chão em WebGL, o terreno pintado ganhou detalhe desenhado na hora, nítido em qualquer zoom: folhas de grama em tufos, palha na grama seca, grão, pedrinhas e rachaduras na terra, torrões e musgo na terra escura, lajes com musgo nas juntas, calçamento na pedra clara; o relevo fino pega a luz da cena. Na água, o barranco e o fundo ficaram nítidos de perto (grão, pedrinhas, faixa de terra molhada) e a superfície ganhou ondinhas finas, brilhos do sol, espuma em bolhas e a linha clara onde a água encosta. Em telas de alta densidade (Retina, celular), o chão, a água e as paredes ficam mais nítidos.
- **Paredes, portas e janelas em alta definição:** com o chão em WebGL, os 11 desenhos de parede são desenhados pela placa de vídeo, com volume e luz (a face pega o sol de um lado), blocos, tábuas, tijolos e contorno nítidos em qualquer zoom. As portas ficaram finas como porta de verdade, com tábuas, dobradiças e puxador; o portão da cerca e da grade, com travessas; a janela tem peitoril de pedra, moldura com vidraças e persiana de tábuas. Para o mestre, a porta trancada tem contorno vermelho com cadeado, e a secreta, violeta tracejado. Sem WebGL 2, fica o desenho de antes.
- **Paredes emendadas:** paredes que se encostam (quina, T, cruzamento, traço sobreposto) são desenhadas como uma peça só, com a quina em ângulo e contorno escuro, em vez de ficarem encavaladas; vale também para os mapas que já existem. Paredes de desenho ou espessura diferentes só se encostam. Os modos da ferramenta *Paredes* viraram ícones (com o nome na dica).
- **Telhado invisível:** dentro de um cômodo fechado (paredes, portas e janelas; cerca, muralha e paliçada não fecham: pátio murado é ao ar livre) não cai sombra de sol nem de lua, e de dia a luz fica um pouco mais baixa.
- **Luz do mapa com sombras:** a luz do clima (dia, entardecer, noite, luar) agora ilumina o mapa por pixel em vez de um véu de cor: de dia e no entardecer o sol projeta a sombra das paredes (comprida e alaranjada no entardecer), no luar a lua faz o mesmo, e a noite fica escura de verdade. A luz das tochas (fixas e dos tokens) para nas paredes e portas fechadas, passa pelas janelas e portas abertas, tremula e muda de cor entre laranja e amarelo, e acompanha a peça enquanto ela é arrastada. A chama das tochas foi redesenhada, em camadas com uma segunda língua e faíscas (também no selo da tocha do token). O mestre sempre enxerga com um brilho mínimo, como no luar; *Ver como jogador* mostra o escuro de verdade. Chuva e outros climas escurecem junto com a luz. Sem WebGL 2, fica a luz de antes.
- **Terreno pintado desenhado pela placa de vídeo:** o chão (terreno e água) agora sai de um desenho só, por pixel, com a mesma aparência de antes, mas nítido em qualquer zoom (não fica borrado de perto nem é refeito ao dar zoom). O pincel mostra a passada em resolução cheia enquanto arrasta, e um mapa grande aparece de uma vez, sem ir surgindo aos poucos. O detalhe do chão (folhinhas, pedrinhas, lajes) passa a se repetir a cada 16 casas. Sem WebGL 2, o terreno continua sendo desenhado como antes.
- **Ficha editada para um tamanho maior:** se o token passaria a encostar em alguém no mapa, ele vai para a casa livre mais próxima (como já fazia a ficha importada); ninguém é empurrado. Antes ficava encavalado e a mesa ajeitava na mão.
- **Efeitos de fogo, raízes e eletrificado redesenhados:** o fogo tremula no lugar em línguas de chama, com brasas por baixo (antes deslizava para o topo da tela); as raízes são desenhadas para a área, ramificando e afinando, e só as pontas rastejam (antes o chão inteiro "respirava"); o eletrificado tem arcos curvos com galhos que piscam e deixam rastro, e o brilho do chão tremula sem pular.

### Corrigido
- **Atalhos do mestre:** com um token escolhido, **K** abre as *Condições* (antes trocava para a ferramenta *Piso*); em combate, **N** só passa o turno (antes também trocava para o *Relevo*). Com a ferramenta *Objetos*, *Ponte* ou *Escada* e uma peça escolhida, **Delete** apaga só a peça, não o token escolhido junto. A ajuda de atalhos (?) lista também *Relevo* (N), *Piso* (K), *Ponte* (U) e *Escada* (Y).
- **Paredes livres que não fechavam o cômodo (mestre):** no traço *Livre*, as pontas quase nunca caíam exatamente uma na outra, então as paredes não emendavam e o *Cômodo* do piso não fechava (ou pegava um lugar maior em volta). Agora a ponta gruda na ponta ou no corpo de uma parede perto (até 1/5 de casa), inclusive no meio de uma parede inclinada; segure Ctrl (Cmd no Mac) para soltar onde quiser.
- **Mapa travando ao abrir e na primeira água, parede, piso ou terreno (Windows):** na placa de vídeo integrada pelo Direct3D, cada desenho do chão levava de 1 a 13 s para ser preparado na primeira vez (a água, 13 s, já ao abrir o mapa), com a tela parada e sem pico no monitor do sistema. Os desenhos foram enxugados sem mudar a aparência (água ~1 s, paredes ~0,3 s, terrenos ~0,5 s, pisos ~1 s), a água só é preparada quando a cena tem água (até lá, aparece em aquarela) e o desenho de parede, o material de piso e o terreno escolhidos na ferramenta são preparados na hora da escolha, não no meio do traço.
- **Tela travando ao pôr objetos, paredes e portas (mestre):** cada mudança no mapa redesenhava toda a tela (as plantas todas, o painel de dados, as abas do mestre, o cabeçalho e janelas fechadas), e o mapa redesenhava também a cada mudança de qualquer coisa (régua, pings, prévia do pincel). Agora só redesenha o que mudou: com 125 plantas no mapa, pôr mais uma passou de ~350 ms de tela presa (crescendo com a quantidade) para ~60 ms no modo de desenvolvimento, e no app compilado não chega a travar um quadro.
- **Manchas pretas na água:** o brilho que dança no fundo da água podia virar uma conta inválida e manchar a água de preto.
- **Porta traçada por cima de uma parede:** a parede de baixo continuava lá e bloqueava a visão com a porta aberta. Agora porta e janela traçadas por cima cortam a parede no vão (*Desfazer* volta tudo).
- **Engasgo ao mover token (mestre):** mover um token, rolar um dado ou qualquer outro envio redesenhava as quatro abas do mestre (inclusive as escondidas: o catálogo de monstros inteiro, o diário, clima e som) e todas as rolagens do log. Agora só redesenha o que mudou: numa mesa com 10 mobs, 200 objetos e névoa, o mestre passou de ~11.500 para ~950 componentes redesenhados por movimento, e o tranco ao soltar o token caiu de ~105 para ~78 ms (o resto é o mapa e a névoa).
- **"Não salvo" esquecia parte da mesa:** criar ou mudar tabelas aleatórias, a hora do jogo, as regras da mesa, o tempo do loot ou as cenas não acendia o aviso *Não salvo* (nem o pedido de confirmação ao fechar o app do mestre). Agora acende, e uma mesa só com tabelas já conta como algo a salvar.

## [2.13.0] - 2026-11-05

### Adicionado
- **Hora do jogo (mestre):** painel *Hora do jogo* na aba *Ambiente*. Ligado, guarda o dia e a hora da aventura ("Dia 3 · 14:00", no topo da tela de todos fora de combate) e avança com *1 h*, *Descanso curto (1 h)*, *Descanso longo (8 h)* ou *Viajar* N horas; cada avanço aparece no log. Com *A luz do clima acompanha a hora*, a luz do mapa segue o relógio (dia das 6h às 18h, entardecer no amanhecer e no fim da tarde, noite no resto), também ao trocar de cena. Vai no arquivo de sessão.
- **Tabelas aleatórias (mestre):** painel *Tabelas* na aba *Mesa*. O mestre monta tabelas de texto (encontros, nomes, clima) ou de loot, com um peso por linha (a janela mostra o dado e a faixa de cada linha, como "d8 · 1–3"), e rola com um clique; o resultado vai para o log, por padrão só para o mestre (o olho alterna para todos, e a tabela lembra a escolha), com um botão para rolar de novo. No texto, `2d4 goblins` rola o dado e `[Nome de PNJ]` sorteia em outra tabela. Na janela do baú, *Rolar tabela de loot* sorteia uma tabela de loot de 1 a 10 vezes e acrescenta o resultado à lista (moedas somadas, itens iguais juntos); o baú só muda ao salvar. Com o painel vazio, *Adicionar exemplos* cria cinco tabelas no idioma do mestre. As tabelas vão no arquivo de sessão.
- **Catálogo de monstros (mestre):** o painel *Bestiário* ganhou as abas *Meus modelos* e *Catálogo* (abre no catálogo enquanto o bestiário estiver vazio). O catálogo traz monstros do SRD 5.1 (CC BY 4.0, crédito na tela *Sobre*), com busca, filtro por nível de desafio e por tipo, e o resumo de cada um (vida, CA, atributos, ataques). *Adicionar ao bestiário* copia como modelo seu, no seu idioma e editável; *Pôr no mapa* também cria os mobs (se o monstro já está no seu bestiário, usa o seu modelo, com as suas edições). O modelo copiado tem a etiqueta *SRD* e um botão para restaurar os números originais. São os 323 monstros do SRD 5.1, com nome e ataques traduzidos para português e espanhol; bônus e dano vêm do texto do SRD (o dano que depende de teste de resistência e as alternativas, como "com as duas mãos", ficam de fora). *Ver habilidades* (no catálogo) e a seção *Habilidades (SRD)* na ficha do mob ou NPC mostram, só para o mestre, deslocamento, testes de resistência, perícias, resistências, sentidos, idiomas e o texto dos traços e ações (inclusive reações e ações lendárias) do SRD, traduzido; o texto não vai no estado do jogo nem no arquivo de sessão.
- **Ver como jogador (mestre):** o olho ao lado de cada jogador no painel *Na sessão* (aba *Mesa*) mostra o mapa exatamente como esse jogador recebe (névoa, visão dos personagens, sem mobs ocultos ou fora da vista), atualizando ao vivo, sem abrir outra aba. É só para olhar: a barra do mapa vira uma faixa com o jogador (dá para trocar), enquadrar e *Sair*; os painéis continuam os do mestre.
- **Altura e direção do token:** no menu do token, *Altura e direção* põe a altura em pés (plaquinha "↑ 30 ft" e sombra no chão para quem voa; "↓ 10 ft" para quem escava) e uma setinha na borda para onde ele olha (8 direções). Atalhos com o token selecionado: **PgUp**/**PgDn** (±5 ft) e **,**/**.** (giram 45°). Só visual; quem move o token, muda. Vai no arquivo de sessão.
- **Importar mapa do Dungeondraft (mestre):** no painel *Mapa*, *Importar do Dungeondraft* lê arquivos Universal VTT (`.dd2vtt`, `.uvtt`, `.df2vtt`) e monta a cena de uma vez: imagem, grid alinhado, paredes e portas (fechadas ou abertas, como no arquivo). As luzes podem virar tochas (opção desligada por padrão). Curvas com muitos pontos são simplificadas sem diferença visível, para caber no limite de paredes da cena. Substitui imagem, grid, paredes e portas; tokens, efeitos e desenhos ficam.
- **Rolagens salvas:** na ficha, aba *Ataques*, a seção *Rolagens salvas* guarda nome e fórmula ("Furtividade · 1d20+7", "Ataque furtivo · 3d6", qualquer fórmula da rolagem livre) e rola com um clique, com o nome no log. Também aparecem no painel *Dados* como escolha rápida (*Rolagens de …*). Até 30 por ficha; *Editar* troca nome e fórmula ou apaga. Ficha pessoal: só o dono e o mestre veem. Vão no arquivo de sessão e na ficha em arquivo.
- **Pausar o jogo (mestre):** botão de pausa no fim da barra do mapa, com aviso opcional para a mesa. Os jogadores veem o mapa escurecido com a placa *Jogo pausado* e não movem tokens (o servidor recusa); chat e dados continuam. O mestre vê o mapa normal com uma faixa e o botão *Retomar*.
- **"Olhem aqui" (mestre):** na ferramenta *Ping*, a opção *Levar a visão de todos até o ping* faz o mapa de cada um deslizar até o ponto, no zoom de cada um.
- **Chat e sussurro:** a barra em cima do log (painel *Dados*, log flutuante e janela do log) manda mensagem para todos ou um **sussurro**: o jogador sussurra para o mestre, o mestre para qualquer jogador. Só os dois veem (o servidor nem manda para os outros); o sussurro tem faixa azul e chega com um aviso. Vai no arquivo de sessão.
- **Rolagem secreta do jogador:** no painel *Dados*, *Rolagem secreta* rola às cegas: só o mestre vê os dados e o total; quem rolou vê a expressão com um **?**, e os outros jogadores nem veem que houve rolagem.
- **Dados de outros sistemas:** a expressão livre aceita `kh`/`kl` (fica com os maiores ou menores: `4d6kh3`, `2d20kl1`, `3d20kh1` da Ordem Paranormal), dado que explode (`3d6!`, rola de novo no máximo) e dados Fate (`4dF`, −1, 0 ou +1), inclusive combinados (`5d6!kh3`). No log, os descartados aparecem riscados e o que explodiu ganha um **!**; o d20 que ficou ainda acende o crítico e a falha. O **?** no campo da rolagem mostra exemplos prontos.
- **Fichas em arquivo:** baixe em JSON a ficha de um personagem (o jogador, a dele; o mestre, a de todos), de um mob ou NPC e o bestiário inteiro, e importe em outra sessão ou campanha. Só vai a ficha: vida atual, posição, condições e gastos ficam de fora; quem entra novo chega com vida cheia e fora do mapa. A comparação é pelo id: igual não muda nada; diferente abre uma janela com o que muda campo a campo (mesa × arquivo) e as opções *Substituir*, *Importar como cópia* ou *Pular* (com "Todos" quando são vários). Substituir troca só a ficha: quem está no mapa continua onde está (se a ficha nova for maior e encostar em alguém, ele vai para a casa livre mais próxima). O jogador nunca substitui o personagem de outro e continua com um personagem só; as invocações e pets entram ligados ao personagem dele. Quando um jogador substitui a ficha, o log registra e o mestre recebe um aviso com **Desfazer**.
- **Pincel de espalhar (mestre):** na ferramenta *Objetos*, o modo *Espalhar* pinta uma área e o app distribui um conjunto nela, sem encavalar nos objetos que já estão lá: *Floresta*, *Bosque ralo*, *Pedregal* ou *Entulho*, com pincel 3×3, 5×5 ou 9×9 e **densidade** (de rala a fechada). Cada objeto sai com tamanho, giro e variação sorteados e continua editável um por um. O modo *Apagar* tira os objetos que o pincel tocar. Cada pincelada vai de uma vez só e o Ctrl+Z desfaz a pincelada inteira. Até 800 objetos por cena.
- **Objetos no mapa (mestre):** a ferramenta *Objetos* (tecla O) põe 25 objetos: árvores, arbustos, pedregulhos, pedras, troncos caídos, tocos, entulho, barris, caixotes (e pilhas), tábuas, mesas, pilares, estátuas (cavaleiro, figura de manto ou anjo), ossos, altar, barraca, carroça, poço, estante, cama, sacos, cogumelos, flores e ponte de tábuas, desenhados no estilo do mapa. Cada um sai um pouco diferente (*Variar* sorteia outra versão). Clique para pôr (Shift: no centro da casa); escolhido, arraste para mover e use as alças para tamanho e giro; Delete apaga, Ctrl+C / Ctrl+V copia e cola onde está o mouse, Ctrl+Z desfaz. A copa da árvore fica **por cima** dos tokens (meio transparente quando tem alguém embaixo); árvores, pedregulhos, pilares, pilhas de caixotes, estátuas, barracas e estantes **atrapalham a visão** dos personagens (o mestre liga e desliga em cada um). Coberto pela névoa, o jogador não vê. Fica em cada cena e vai no arquivo de sessão.
- **Paredes novas e desenho por parede:** além de pedra, rocha e madeira, agora tem tijolo, paliçada e muralha (bloqueiam a visão) e cerca de madeira, grade de ferro, arame farpado, sebe e muro baixo de pedra, que **deixam ver** através (a visão dos personagens, a luz das tochas e o *Cômodo* da névoa passam por eles). Cada parede tem o seu desenho: no painel da ferramenta *Paredes*, *Desenho* escolhe o das próximas (com amostra); o modo *Trocar desenho* muda o das paredes que você arrastar por cima, e *Todas* muda todas da cena (Ctrl+Z desfaz). Porta numa cerca, sebe, arame ou muro baixo vira **portão de cerca**; numa grade ou muralha, **portão de ferro**. Paredes de sessões antigas continuam com o desenho da cena. Vai no arquivo de sessão.

### Alterado
- **Dado explosivo na animação:** em `3d6!`, os dados 3D rolam primeiro os 3; os que tiraram o máximo ficam à vista um instante e só então rolam os extras (e os extras dos extras), em vez de cair tudo de uma vez.
- **Excluir aliado:** a confirmação agora diz com todas as letras que a exclusão é permanente (ficha, magias, itens) e que não precisa excluir quem só saiu da mesa; o botão virou *Excluir para sempre*.
- **Painel Construir (mestre):** Paredes, Tochas, Baús, Objetos e Pincel de efeitos saíram da barra do mapa e foram para o painel *Construir*, na aba *Mapa* (entre *Cenas* e *Mapa*). As opções de cada ferramenta aparecem dentro do painel, em vez de cobrir o mapa. A barra fica com o que se usa jogando (Mover, Régua, Área, Ping, Desenho e Névoa). Os atalhos (G, L, J, O, E) continuam e trazem a aba *Mapa* sozinhos; trocar de aba volta para *Mover*.

### Corrigido
- **Cancelar ao pôr um baú:** fechar a janela de um baú recém-posto sem salvar (Cancelar, X ou Esc) tira o baú do mapa.

## [2.12.0] - 2026-11-03

### Adicionado
- **Regra da mesa *Efeitos só na sua vez*:** ligada pelo mestre, em combate o jogador só fixa ou transforma efeitos de mapa na vez dele. Desligada, continua livre, como as outras regras.
- **Cor do grid por cena:** no painel *Mapa*, abaixo de *Mostrar grid*, o mestre escolhe a cor das linhas (preto, branco, pergaminho, bronze… ou qualquer outra). Ajuda em mapa muito escuro ou muito claro. Vai no arquivo de sessão.
- **Desfazer (Ctrl+Z) em desenhos e tochas:** além das paredes, agora desfaz desenho livre, setas e círculos (inclusive uma passada da borracha) e as tochas fixas (pôr, arrastar e apagar). Cada ferramenta tem o seu botão *Desfazer* e o Ctrl+Z desfaz o último dela; com outra ferramenta, o último que você fez no mapa. Jogadores também desfazem as próprias setas.
- **Ataques no template:** no bestiário, o mestre dá ataques prontos ao template (Martelo de pedra +4, 1d6+2); os mobs e NPCs criados com ele já vêm com os ataques na ficha e no painel *Dados*, para rolar o de cada um. Mob e NPC novos também aceitam ataques no formulário.
- **Dano em magias e habilidades:** magias (ao lado da nota) e recursos (Sopro 6d6) guardam o dano, com um botão que rola na ficha.
- **Nome no log:** rolagens de ataque, magia e habilidade mostram o que rolou ("Martelo de pedra · Dano").
- **Configurações:** a engrenagem no topo junta as opções. *Mesa* (só o mestre): regras da mesa, rolagens fora de combate e o que os jogadores veem. *Este dispositivo* (todos): idioma, volume, animação dos dados, efeitos reduzidos e câmera seguindo a vez. As regras da mesa saíram da aba *Mesa* e foram para lá.
- **Regra da mesa *Esconder dano e cura dos inimigos*:** ligada, os jogadores param de ver os números de dano e cura que sobem dos mobs e NPCs; os dos aliados continuam, e o mestre vê tudo.
- **Dois ambientes ao mesmo tempo:** o painel *Som* ganhou o *Segundo ambiente* (chuva lá fora e taverna, por exemplo), com volume próprio e a música por cima.
- **Levar o grupo ao abrir uma cena:** marcando a opção no painel *Cenas*, depois de abrir a cena o mestre clica no mapa e todos os personagens (e invocados) chegam juntos em volta do ponto.
- **Armas no inventário:** na aba *Itens*, um item com bônus de ataque e/ou dano é uma arma ("Machado de batalha +5 · 1d8+3"), com o botão *Empunhar*: empunhada, aparece em *Ataques* e nos ataques rápidos do painel *Dados*; guardada, continua só no inventário. Os itens agora também se editam (lápis).
- **Baús no mapa:** a ferramenta *Baús* (tecla J, só do mestre) põe baús nas casas, em três desenhos (arca de madeira, baú de ferro, arca ornamentada). Cada baú tem nome, pode ficar *Trancado* (cadeado à vista) ou *Invisível* (só o mestre vê) e guarda o loot: moedas, itens e armas. Arrastar muda de casa; clicar abre o editor; Ctrl+Z desfaz. Os jogadores não veem o que tem dentro, nem o baú coberto pela névoa. Vai no arquivo de sessão e fica em cada cena.
- **Pincel de efeitos (mestre):** a ferramenta *Pincel* (tecla E) pinta qualquer efeito pelo mapa, casa a casa (fogo, graxa, gelo, teia, uma cor…), com pincel de 1, 3×3 ou 5×5, *Apagar* e *Desfazer* (Ctrl+Z). A borda sai esfumaçada e animada, como nos outros efeitos. O mesmo tipo vira um efeito só em *Efeitos no mapa* ("Fogo (pintado)"), onde se liga, desliga, transforma (a graxa pintada pega fogo inteira) e remove. Fica até o mestre tirar; a névoa esconde dos jogadores a parte coberta. Vai no arquivo de sessão e fica em cada cena.
- **Abrir baús e dividir o loot:** clicar num baú (com *Mover*) abre ele na tela de todos ao mesmo tempo. Começa uma contagem (o mestre escolhe os segundos em *Configurações → Mesa*; 0 = sem contagem) em que ninguém leva nada: cada um marca *Quero* no que quer. No fim, quem quis sozinho leva; quando mais de um quer a mesma coisa, o sistema rola d20 de cada um e mostra o resultado (pilhas são distribuídas uma a uma pela ordem do d20; moedas divididas igual, a sobra para o maior). O que ninguém quis fica com *Pegar*. O mestre pode *Dar para…* qualquer coisa a qualquer momento e *Encerrar contagem*. Tudo vai para a ficha (moedas, aba Itens; armas chegam como itens que se empunham) e para o log. Baú trancado só o mestre abre.

### Alterado
- **Ícone novo do app:** o dadinho virou o d20 de bronze da tela de entrada numa placa de couro com cantoneiras, no executável, na barra do Windows, na tela de abertura e na aba do navegador.
- **Dicas em pergaminho:** os tooltips de todo o app viraram um pergaminho com tinta escura e filete de bronze. Nas ferramentas do mapa, a dica traz o nome e a tecla de atalho em cima e a explicação embaixo.
- **Tochas fixas menores:** os desenhos da tocha fincada e da tocha de ferro ficaram com metade do tamanho (antes, do tamanho de um token) e o braseiro, de uma casa. A luz continua a mesma.
- **Ficha completa em janela própria (computador):** dois cliques no seu boneco (no mapa, na lista de aliados ou na iniciativa) ou o botão *Ficha* abrem a ficha inteira numa janela grande, com espaço: vida, atributos, condições e descrição de um lado; magias (agrupadas por círculo), recursos, ataques e itens do outro; *Editar* e *Mais* também ficam lá. O painel *Selecionado* virou um cartão de combate enxuto, com o que se usa a cada rodada: vida, CA e atributos, condições, espaços de magia e os contadores dos recursos. O jogador abre a ficha dos próprios personagens, invocados e pets; o mestre, a de qualquer um, inclusive mobs e NPCs. No celular nada muda.
- **Ataques e magias no painel *Dados* com busca:** os botões de ataque viraram um campo *Ataques de…* em que se escolhe (ou digita parte do nome e Enter); embaixo, o campo novo *Magias de…*, com as magias que têm o que rolar. Escolher rola o d20 com o bônus e deixa o dano pronto. A magia ganhou o campo **Acerto** (bônus de ataque mágico, +7): com ele, rola como um ataque; sem ele (Bola de fogo, que é resistência do alvo), escolher só põe o dano no campo. Sem ataques ou magias com dano, o campo não aparece. Vai no arquivo de sessão.
- **CA opcional:** personagem, mob, NPC e template podem ser criados sem CA (há sistemas que não usam). Sem CA, a ficha simplesmente não mostra a caixinha.
- **Campo de dano limpo depois de rolar:** no painel *Dados*, rolado o dano, o campo volta vazio (com o exemplo), em vez de guardar o último dano para o próximo ataque.
- **Efeitos no mapa sem texto escrito, no idioma de quem vê:** o nome do efeito saiu do mapa e aparece ao passar o mouse (no celular, tocando nele), num rótulo de pergaminho com duração, concentração e quem conjurou. Efeito sem nome próprio mostra o tipo no idioma de cada um ("Eletrificado (pintado)" vira "Electrified (painted)" em inglês), inclusive no painel *Efeitos no mapa* e nos avisos do log; nome digitado continua como foi escrito.
- **Topo mais limpo:** os botões de idioma e de volume saíram do topo; os dois estão em *Configurações* (a engrenagem). Na tela de entrada, o idioma continua.
- **Mesa de couro por padrão:** em volta do mapa, jogo novo começa com o tapete de couro da tela de entrada (antes, madeira). Sessões salvas abrem como estavam, e a madeira continua no painel *Mapa*.

### Corrigido
- **Botões de rolar da ficha ignoravam a trava:** os ataques salvos (acerto, dano e crítico), os testes de atributo e o teste contra a morte pareciam liberados fora da vez ou com as rolagens travadas pelo mestre. O servidor já recusava a rolagem; agora os botões ficam apagados como no painel *Dados*, e a dica diz o porquê.

## [2.11.0] - 2026-10-30

### Adicionado
- **Andar com o mapa pelo teclado:** segurando **W, A, S, D**, o mapa anda em qualquer ferramenta, sem precisar voltar ao *Mover* (dá para ir traçando parede e andando).
- **Tochas fixas no mapa:** a ferramenta *Tochas* (tecla L, só do mestre) deixa pôr tochas em qualquer ponto do mapa, sem encaixar no grid, em três desenhos à escolha: tocha fincada, tocha de ferro e braseiro. É só escolher o desenho e clicar no mapa, ou arrastar o desenho até lá; depois, arrastar a tocha muda o lugar, e a borracha ou *Apagar todas* tiram. A luz é a mesma da tocha dos tokens (20 ft fortes e mais 20 de meia-luz, tremulando): clareia a noite e, com a visão dos personagens, é vista de longe. Coberta pela névoa, os jogadores não a recebem. É de cada cena e vai no arquivo de sessão.

### Alterado
- **Atalhos que mudaram de tecla**, para liberar W, A, S, D: *Área* agora é **Q**, *Paredes* é **G** e o dano no token selecionado é **X**.

### Corrigido
- **Coluna da esquerda empurrava o mapa:** ao arrastar, recolher ou abrir a coluna da esquerda, o mapa andava junto. Agora ele fica parado na tela e a coluna passa por cima, como já acontecia na da direita.
- **NPC já encontrado:** com a visão dos personagens, o NPC que o grupo já viu continua à vista com o próprio token, sem virar "?", mesmo sem ninguém por perto. Ele some para os jogadores quando o mestre cobre o lugar (ou *Cobrir tudo*) ou o oculta. O "?" fica só para os mobs.
- **Travadinhas ao abrir portas:** mesmo sem névoa, cada mudança no mapa redesenhava todos os painéis e a imagem do mapa, o que engasgava a tela nos aparelhos mais fracos. Agora mudar porta, parede, desenho ou névoa só redesenha o que mudou no mapa.
- **Travadinhas com a névoa ligada:** a tela congelava por um instante nos outros aparelhos quando a névoa liberava parte do mapa, quando uma porta abria e a cada mudança na mesa, porque a máscara da névoa era refeita inteira a cada envio. Agora ela só é refeita quando o que se vê muda, e essa conta ficou bem mais leve.
- **Dados 3D que não apareciam:** se um dos sons dos dados não terminasse de carregar (celular em economia de bateria ou de dados, arquivo que empacava), nenhum dado aparecia nem soava até recarregar a página. Agora os dados rolam mesmo sem o som, e o que faltou tenta carregar de novo no próximo toque na tela.

## [2.10.0] - 2026-10-29

### Adicionado
- **Efeito Luz sagrada:** efeito de mapa novo (em *Fixar como efeito*), no espírito dos *Espíritos Guardiões*: brilho dourado no meio da área, riscos de luz girando no chão, fagulhas subindo e seis luzinhas cor de chama rondando perto da borda, com rastro, o que ajuda a ver até onde a área vai. Com *Anda junto com quem conjurou*, acompanha o token.
- **Setas dos jogadores:** a ferramenta *Setas* (tecla B) deixa o jogador desenhar setas no mapa para a mesa ver ("vou por aqui"), na cor que escolher. Cada um apaga as próprias (borracha, *Desfazer* ou *Apagar minhas setas*) e o mestre apaga as de todos; com mais de 10, a mais antiga do jogador some. Vão no arquivo de sessão.
- **Botão Levantar:** personagem caído ganha o botão *Levantar* ao lado do "Caído" no painel *Selecionado* e no menu do token: volta com 1 de vida e zera os testes contra a morte. Curar continua levantando com o valor da cura.
- **Alcance da visão por cena:** com a névoa e a *Visão dos personagens* ligadas, o mestre escolhe ao lado até onde os personagens enxergam nesta cena: 30, 60 ou 120 ft (igual para todos), ou *Pela luz do clima*, como antes (dia 120 ft, noite 20, com tocha e visão no escuro). Em mapa grande e aberto, o alcance fixo evita que o grupo veja o mapa inteiro. Vai no arquivo de sessão.
- **Números de dano e cura no mapa:** quando a vida de um token muda, sobe dele um número, "−12" em vermelho ou "+8" em verde, e no dano o token treme e pisca vermelho. Vale para todo mundo, inclusive nos mobs: o jogador vê quanto o goblin levou, nunca a vida dele. Mob oculto ou coberto pela névoa não mostra nada para os jogadores. Troca de fase do chefe não vira "cura".
- **Ataques salvos na aba Dados:** os ataques salvos na ficha (Selecionado → Ataques) aparecem no painel *Dados* como botões "Ataques de Thorin": um clique rola o ataque (com a vantagem ou desvantagem escolhida e as travas de turno) e deixa o dano pronto no campo de baixo, com o crítico marcado se sair 20. Para o mestre, valem os ataques de quem está em *Rolar como*.
- **Cartão Preparar a mesa:** numa sessão nova, o mestre vê no topo da aba *Combate* os três passos para montar a mesa (Mapa, Monstros, Convidar jogadores), com progresso. Clicar num passo abre a aba e o painel certos (que piscam); os passos se marcam sozinhos e o cartão some quando a mesa está pronta, ou com *Pular*. *Usar só o grid* dispensa a imagem do mapa.
- **Atalhos de teclado:** a tecla **?** (ou o botão de teclado na barra do topo) abre a lista. Ferramentas do mapa por letra (V mover, R régua, A área, P ping, B desenho ou setas; o mestre também W paredes e F névoa), +/− e 0 para o zoom e enquadrar; no token selecionado, D e C abrem o menu já no dano ou na cura, K nas condições, Enter abre o menu, setas andam uma casa, T tocha, H esconde (mestre), Del remove e Esc tira a seleção; N e Shift+N passam o turno (mestre). Os tooltips das ferramentas e o menu do token mostram as letras. Nada dispara com o foco num campo de texto.
- **Menu de contexto no token:** botão direito num token (no celular, tocar e segurar) abre um menu com a vida rápida (digite o valor: Enter aplica dano, Shift+Enter cura), as condições em medalhões (clicar liga e desliga; embaixo, outra condição com rodadas), ver no painel, tocha, esconder dos jogadores (mestre), tirar do mapa e remover. O jogador vê as ações só nos próprios personagens.
- **Tela de entrada nova:** o fundo é o tapete de couro da mesa à luz de uma vela (luz quente que oscila, bordas no escuro e fagulhas subindo). O cartão virou uma placa de couro com cantoneiras nos quatro cantos, o d20 flutua com um halo, o título ganhou um degradê de ouro e o papel (Mestre ou Jogador) aparece numa fita. A arte própria de fundo (`login-bg`) continua valendo. Com *Reduzir efeitos*, nada anima.
- **Avisos no estilo do jogo:** os avisos rápidos viraram uma placa de couro com cantoneiras e um medalhão com ícone na cor do tipo: bronze (aviso), verde-cobre (confirmação, novo: sessão salva ou carregada, mapa enviado, som adicionado) e sangue (erro, que treme ao chegar). Entram subindo e têm um fio que mostra o tempo até sumir, parado enquanto o mouse está em cima. O "Desfazer" ganhou ícone.
- **Estados vazios:** painéis e listas sem conteúdo mostram um medalhão com o ícone do assunto, um título curto (ex.: "Nada selecionado", "Sem combate") e a orientação de sempre, numa área tracejada; nas listas pequenas (mobs, NPCs, log, ataques, itens, sons) numa linha só.
- **Painéis com cara de couro:** os painéis ganharam textura de couro (grão fino e manchas de uso), moldura dupla com um filete de bronze por dentro, rebites nos cantos e um filete duplo depois do título; as colunas, o mesmo grão mais fraco. As divisórias com nome viraram uma linha de bronze com o nome em Cinzel entre losangos.
- **Microanimações na interface:** botões afundam ao clicar e o principal tem relevo e um reflexo ao passar o mouse; nas listas, um filete de bronze aparece à esquerda no hover, quem entra desliza e a vez nova pisca de leve; o número da vida pula e pisca em vermelho (dano) ou verde (cura); o selo da rodada gira quando muda. *Reduzir efeitos* (e a opção do sistema de reduzir movimento) desliga todas.
- **Trilha de iniciativa no mapa:** durante o combate, uma faixa no topo do mapa mostra a ordem com os tokens do próprio mapa. A vez vem primeiro, maior, com halo dourado e o nome numa placa de ouro; depois quem vem em seguida e, passado o marcador da próxima rodada, apagados, os que já agiram. Grupo de mobs iguais aparece empilhado com "×3"; quem atrasou a vez ganha uma ampulheta; cada um tem a barrinha de vida (o jogador não vê a dos mobs). Clicar num token da trilha seleciona e leva a câmera até ele. A faixa tem largura máxima: com muita gente, o fim mostra "+N", que abre (passando o mouse ou tocando) a ordem inteira numa lista simples a partir da vez, com os seus personagens destacados e "Sua vez daqui a N". Mob oculto não aparece.
- **Partículas das condições:** além do medalhão, quatro condições ganharam uma animação leve em volta do token: bolhas verdes que sobem e estouram (*Envenenado*), estrelinhas girando em cima da cabeça (*Atordoado*), corações subindo (*Enfeitiçado*) e "Z" saindo do token (*Inconsciente*). Com *Reduzir efeitos*, nada aparece.
- **Crítico e falha no d20:** no 20 natural o resultado no mapa fica dourado, com um brilho que pulsa, o número salta com um reflexo e solta faíscas; no 1 natural a placa treme, pisca em vermelho e racha, e o número "cai". No log, a linha ganha um filete dourado ou vermelho e o d20 pintado; o crítico recém-rolado tem um reflexo que passa uma vez. O 20 natural passou do verde-cobre para o dourado. Com *Reduzir efeitos*, ficam só as cores.
- **Começo da vez:** quando a vez passa, o token de quem joga solta uma onda dourada. A opção **Câmera segue a vez** (na barra do mapa, de cada um e desligada por padrão) faz o mapa deslizar até quem está jogando a cada troca de turno.
- **Tokens com moldura de metal:** todo token no mapa ganhou uma moldura forjada com rebites e relevo: bronze nos aliados, ferro nos mobs e prata nos NPCs (o formato continua dizendo o lado), e a cor do token aparece numa faixa fina por dentro. Na vez, o token ganha um halo quente e um contorno aceso com luzes girando; selecionado, um tracejado que anda em volta; caído, o retrato fica cinza com uma caveira. Com *Reduzir efeitos*, nada anima.
- **Placas de nome no mapa:** ao passar o mouse, selecionar ou arrastar um token, o nome aparece numa plaquinha de metal embaixo dele (bronze nos aliados, ferro nos mobs, prata nos NPCs, menor nos pets e invocados); assim tokens lado a lado não ficam com os nomes um por cima do outro. O chefe mostra o nome sempre, numa fita de pergaminho com filetes de ouro e rubis. Mobs repetidos (Goblin 1, 2, 3…) mostram sempre o número num escudinho dentro do token, no canto de cima à esquerda, e o nome inteiro na placa ao passar o mouse. O texto flutuante do hover agora mostra só "(oculto)" e a distância ao arrastar.
- **Condições com ícone no token:** cada condição aparece num medalhão com ícone (frasco de veneno, estrelinhas de atordoado, algemas, olhos vendados…) em arco pelo lado direito do token, no lugar do selo com o número. Concentração tem o aro azul; condição digitada à mão ganha um brilho. Se não couber, o último medalhão mostra "+2". Nomes e rodadas ficam no painel *Selecionado* (o texto das condições saiu de cima do token).
- **Barra de vida com cara de jogo:** no mapa, nas listas e no painel, a barra virou uma pílula de calha funda com fio de bronze, marcas a cada 25% e losangos nas pontas. Ao tomar dano, a vida desce rápido e o pedaço perdido fica claro por um instante antes de sumir devagar (dano fantasma); a cura dá um brilho verde; a vida temporária aparece como um escudo azul listrado. O chefe tem barra própria: placa de ferro escuro com pontas em chanfro, filete de ouro, vida em carmesim e rubis. Com *Reduzir efeitos*, nada anima.
- **Mesa em volta do mapa:** o que fica fora da imagem do mapa virou uma mesa, e o mapa fica "pousado" nela com sombra projetada e a borda levemente escurecida, como papel na mesa. Três mesas por cena, no painel *Mapa*: **madeira escura** (padrão), **tapete de couro** (com costura em volta do mapa) e **ardósia**. O grid continua sobre a mesa, para os tokens fora da imagem. A área do mapa ganhou uma **vinheta** (bordas escurecidas, luz de cena no centro). Vinheta e borda do mapa somem com *Reduzir efeitos*. Vai no arquivo de sessão.
- **Paredes e portas com textura:** as paredes ganharam desenho de verdade, em três estilos escolhidos por cena nas opções da ferramenta *Paredes*: **pedra lavrada** (blocos em duas fiadas, para masmorra e castelo), **rocha bruta** (contorno irregular com rachaduras, para caverna e ruína) e **madeira** (tábuas com veios e esteios pregados, para casa e paliçada). As portas são de madeira vista de cima, com cintas de ferro, rebites e argola, entre batentes que acompanham o estilo da parede; aberta, a folha gira na dobradiça e um arco pontilhado mostra o caminho. O mestre vê a trancada com um cadeado vermelho e a secreta translúcida com contorno violeta. A espessura é proporcional ao tamanho do quadrado. Vai no arquivo de sessão.
- **Espessura das paredes:** nas opções da ferramenta *Paredes*, o controle *Espessura* define a grossura das próximas paredes e portas, de 0,1 até 1 quadrado (muralha grossa por fora, paredes finas por dentro). Cada parede guarda a sua, inclusive no *Desfazer* e no arquivo de sessão. A névoa e a visão continuam bloqueando pela linha do meio da parede.
- **Portas duplas:** duas portas em linha que se encostam numa ponta viram uma porta dupla: as dobradiças ficam nas pontas de fora e as duas folhas abrem para o mesmo lado, cada uma para a sua ponta.
- **Paredes em traço livre:** na ferramenta *Paredes*, a opção *Livre* deixa as pontas da parede (ou porta) em qualquer ponto do mapa, não só nos cantos do grid; *Nos cantos* continua como antes. A névoa, o cômodo e a visão dos personagens respeitam as paredes livres do mesmo jeito.
- **Desfazer nas paredes:** o botão *Desfazer* (ou Ctrl+Z com a ferramenta *Paredes*) volta a última parede ou porta colocada, ou traz de volta a última apagada com a borracha (com o estado da porta). Guarda até 50 passos neste navegador; *Apagar todas* não entra.
- **Chefe:** no formulário de mob, NPC e template, a marca *Chefe* dá ao token uma moldura de carta de jogo: ferro escuro com um arco gótico no alto, um filete de ouro que corre a borda e se enrola em volutas nas quinas, rubis lapidados e uma caveira de ouro embaixo. Todos veem a moldura (as fases continuam só com o mestre). Vai no arquivo de sessão.
- **Pôr mobs sem sair do combate:** o botão **+** no painel *Mobs* (aba Combate) abre o bestiário numa janela, com as mesmas opções da aba Mesa (quantidade, *+ Mobs*, *+ NPC*, ocultos, avulso e template). Ao adicionar, a janela fecha e os mobs novos aparecem na lista, prontos para arrastar ao mapa.
- **Faixa para quem chega com o combate andando:** o jogador cujo personagem está sem iniciativa ou fora do mapa vê no topo da ficha "O combate já começou", com os botões que faltam (*Rolar iniciativa*, *Colocar no mapa*). A faixa some quando os dois estiverem feitos.

### Alterado
- **Limpar campo mudou de lugar:** saiu da barra do topo (onde ficava ao lado dos controles do dia a dia) e foi para a aba *Mesa*, no painel *Sessão*, junto de Salvar e Carregar. Continua pedindo confirmação.
- **Painel Selecionado mais enxuto:** as ações de menos uso (tirar ou colocar no mapa, invocar, tocha, alcance e ocultar) ficaram num menu **Mais**; o **Remover** ficou sozinho do outro lado, longe do clique distraído. O alcance abre a mesma janelinha de antes.
- O botão *Reduzir o clima* virou **Reduzir efeitos** e fica sempre na barra do mapa: além do clima, ele para as animações do mapa (números, onda da vez, brilhos, fumaça da névoa, partículas).
- **Tokens um pouco menores** (76% da casa em vez de 86%): com a moldura, a barra de vida e os selos, cada token cabe na própria casa e tokens vizinhos não se encostam mais. O tamanho no grid não muda: uma criatura média continua ocupando uma casa. Tudo em volta do token (barra de vida, medalhões de condição, selos, placa de nome, textos) acompanha o tamanho do quadrado do grid, sem tamanho mínimo: com o quadrado pequeno, use o zoom para ver de perto.
- O painel *Mobs na batalha* passou a se chamar só *Mobs*, como *NPCs* e *Aliados*.
- **Borracha de verdade:** no desenho e nas paredes, a borracha apaga só por onde passa, arrastando (um círculo mostra o tamanho dela). O traço livre e a parede são cortados; seta, círculo e porta tocados somem inteiros. No desenho, o tamanho da borracha é escolhido no lugar da espessura (pequena, média, grande). Nas paredes, *Desfazer* volta a passada inteira.
- Em português, **"round" virou "rodada"** em toda a interface (iniciativa, trilha, condições e efeitos com duração, barra do topo). Rodada é a volta inteira da iniciativa; turno continua sendo a vez de cada um.
- **Casa do grid até 1000 px** (antes 400), para mapas muito grandes; o controle do tamanho ficou em escala que dá precisão nas casas pequenas e alcance nas enormes.
- **Tablet e celular:** *Destacar o log* deixa o log flutuando sobre a mesa em vez de abrir outra aba do navegador.
- Enquanto os dados 3D de uma iniciativa rolam, o número dela fica escondido (um dado girando no lugar) no painel *Iniciativa* e na trilha: o mestre não vê o resultado antes da animação.

### Corrigido
- **Cobrir tudo** na névoa escondia os inimigos mas deixava um "?" no lugar de cada um (só sumiam no segundo clique). Agora some tudo de uma vez; cobrir com o pincel ou o cômodo também não deixa mais "?".
- **Mob ou NPC caído:** só o mestre via a caveira; agora todos veem que caiu (sem receber a vida).
- Depois de trocar de cena (ou com a conexão caindo no meio do envio), um jogador podia ficar sem a imagem do mapa até recarregar a página. Agora o app percebe que a imagem ficou para trás e pede de novo; imagem que o tablet não consegue abrir é tentada outra vez.
- Efeito fixo num token e o alcance (aura) só acompanhavam depois de soltar o token; agora andam junto enquanto ele é arrastado.
- Janelas (como o *Sobre*): o título e o X desciam junto com o texto ao rolar; agora ficam presos no topo.

## [2.9.0] - 2026-10-28

### Adicionado
- **Sobre:** clicar na versão, ao lado do nome no topo (no celular, *Sobre* no menu ☰), abre a janela com versão, autor, o que o app é, os créditos e licenças das bibliotecas, fontes e ícones usados, e a nota de que o projeto é independente, sem ligação com editoras de RPG.
- **Visto por último aqui:** com a *Visão dos personagens* da névoa ligada, um inimigo que sai da vista do grupo (porta que fecha, ele que anda para o escuro, o aliado que se afasta) deixa um **?** vermelho pulsando, com o nome dele, no último lugar em que foi visto. A marca fica legível até à noite. Ela some quando alguém volta a ver aquele lugar (esteja o inimigo lá ou não), quando ele reaparece, sai da batalha ou é ocultado pelo mestre. O mestre vê a marca mais apagada. *Cobrir tudo* limpa as marcas, e elas vão no arquivo de sessão.
- **Tochas:** aliados, NPCs e mobs podem acender uma tocha pelo botão *Tocha* no painel *Selecionado*. O jogador acende a do próprio personagem e o mestre, a de qualquer um. O token ganha um selo com uma chama tremulando, a lista mostra um ícone de chama e o mapa ganha um brilho quente e tremulante: 20 ft de luz forte e mais 20 de meia-luz. À noite (e no luar ou no entardecer) a tocha **ilumina de verdade**, porque o escurecimento do clima se abre em volta dela. Com a *Visão dos personagens* da névoa ligada, quem segura a tocha enxerga 40 ft no escuro, e a área iluminada por qualquer tocha, até a de um inimigo, aparece de longe para quem tem linha de visão até ela: um goblin com tocha no fim do corredor escuro é visto. Mob oculto não ilumina, para não se entregar. Vai no arquivo de sessão.
- **Visual da névoa de guerra:** a névoa é fumaça de verdade, em duas camadas que derivam devagar em direções diferentes. Para os jogadores é uma escuridão densa com reflexos violeta; para o mestre, uma bruma cinza translúcida. A borda entre o que se vê e o que está coberto ficou esfumaçada e irregular, com fiapos que avançam um pouco além das casas, em vez de quadrados. O formato não treme ao pintar nem ao andar. A área explorada é a mesma fumaça, mais rala. Com *Reduzir o clima* a fumaça fica parada.
- **Névoa de guerra (parte 3, visão dos personagens):** na ferramenta *Névoa*, a opção *Visão dos personagens* faz cada aliado no mapa revelar em volta dele. Paredes e portas fechadas bloqueiam a linha de visão: abriu a porta, enxerga para dentro pelo vão. O raio vem da luz do clima: dia 120 ft, entardecer 60, luar 30 e noite 20 (a tocha); com *Visão no escuro*, 60 ft no escuro. O que algum aliado já viu fica **explorado**: o mapa, as paredes e os efeitos continuam à mostra, escurecidos, mas sem os inimigos de agora, que só aparecem enquanto alguém está vendo. A visão é da mesa toda (o que um vê, todos veem). O que o mestre revela à mão continua sempre visível, e *Cobrir* e *Cobrir tudo* apagam também o explorado. Vai no arquivo de sessão.
- **Névoa de guerra (parte 2, revelar o cômodo):** na ferramenta *Névoa*, o modo *Cômodo* revela (ou cobre) com um clique tudo o que está dentro da sala, até as paredes e as portas fechadas. Vale também para paredes diagonais. Porta aberta deixa passar para o outro lado. Se a área não fecha, o app avisa em vez de revelar o mapa inteiro.
- **Névoa de guerra (parte 1, pintada pelo mestre):** ferramenta *Névoa* na barra do mapa. Com *Névoa nesta cena* ligada, o mapa começa todo coberto para os jogadores, e o mestre revela ou cobre arrastando com o pincel (1×1, 3×3 ou 5×5 casas) ou com um retângulo. *Revelar o mapa* abre todas as casas da imagem e *Cobrir tudo* fecha de novo. O mestre vê através da névoa, como uma bruma cinza. Os jogadores veem escuro, e mobs, NPCs, efeitos, desenhos e paredes que estão inteiros na parte coberta nem chegam a eles. Os aliados sempre aparecem. Cada cena tem a sua névoa, que vai no arquivo de sessão; *Limpar campo* desliga.
- **Chefe com fases:** no formulário de mob, NPC ou template do bestiário, o mestre acrescenta fases (*+ Fase*, até 5 além da primeira), cada uma com a vida e, se quiser, nome e CA novos. Quando a vida da fase atual zera, a próxima começa com vida cheia (o dano que sobrou não passa) e o log avisa: "Avanthir passou para a fase 2: agora é Avanthir Enfurecido." O mestre vê "Fase 2 de 3" e as barras que ainda vêm no painel *Selecionado*; os jogadores veem só "fase 2" na lista, nunca a vida das fases. Vai no arquivo de sessão.
- **Efeitos que andam com o token:** ao fixar uma área como efeito, marque *Anda junto com quem conjurou* e a área acompanha o token dele quando ele anda, mantendo a mesma posição em relação a ele (aura do paladino, *Espíritos Guardiões*, um cone saindo dele). No painel *Efeitos no mapa*, o botão de corrente prende ou solta um efeito já fixado. Tirar o token do mapa e pôr de volta não leva o efeito junto. Vai no arquivo de sessão.
- **Regras da mesa:** painel novo na aba *Mesa* do mestre, com opções desligadas por padrão. **Movimento só na sua vez**: em combate, cada jogador só move (e coloca ou tira do mapa) os próprios tokens na vez dele, ou na vez de um invocado dele; fora de combate continua livre. **Invocar só na sua vez**: em combate, o jogador só invoca na vez dele. **Lembrete de escuridão**: com a luz em *Noite* ou *Luar*, o jogador cujo personagem não tem a marca nova **Visão no escuro** (no formulário do personagem) vê um aviso no mapa, que pode fechar até a luz mudar; o mestre vê quem está sem no painel *Clima*. Só informa. O mestre nunca é travado, a trava é conferida no servidor e o log avisa quando uma regra é ligada ou desligada. Vão no arquivo de sessão.
- **Mostrar para a mesa:** na aba *Mesa*, o mestre escreve um título e um texto e/ou escolhe uma imagem (carta, retrato, mapa do tesouro) e clica *Mostrar para todos*: abre por cima da mesa na tela de cada um (e no celular). Cada um fecha o seu e pode reabrir pelo botão *Ver o que o mestre mostrou* no topo; *Parar de mostrar* fecha para todos. Quem entra no meio também vê. O log avisa "O mestre mostrou: Carta do barão."
- **Rolagem secreta por um jogador:** na ficha de um personagem, o mestre clica num atributo e escolhe *Rolar à vista* ou *Rolar em segredo*. Em segredo, o teste (d20 + modificador do personagem) vai para o log só do mestre, marcado "Secreto" (ex.: Percepção sem o jogador saber que algo está escondido).
- **Descrição e notas do mestre:** todo combatente e todo template do bestiário têm uma **descrição** que todos veem ao clicar nele ("Avanthir, o Sábio: dragão ancião de neve…"), e o mestre tem **notas do mestre** (segredos, táticas), que os jogadores nunca recebem, nem o dono do personagem. Criar do bestiário leva a descrição e as notas do template para o mob ou NPC. As notas que o bestiário já tinha viraram as notas do mestre. Vão no arquivo de sessão.
- **Log de rolagens fora da mesa:** o botão do log no painel *Dados* abre o log direto numa janela própria, ao lado da mesa, para arrastar a outro monitor. O log fica num lugar só: com ele fora, a mesa mostra só *Trazer de volta*. Fechar a janela de fora (ou *Voltar para a mesa* nela) traz o log de volta ao painel. Se o navegador bloquear pop-ups, o log abre flutuando dentro da mesa, e arrastar essa janela para fora tenta de novo. Ela entra sozinha com o mesmo nome, atualiza ao vivo e não toca som nem repete avisos. Funciona no navegador e no app do mestre (fechar a mesa fecha a janela do log junto).
- **Recolher as colunas laterais:** botão com seta no meio da borda de cada coluna esconde a coluna inteira e dá o espaço ao mapa (o mesmo botão abre de volta). Arrastar a borda até o fim também recolhe: passando do limite, a coluna fica apagada na largura mínima e recolhe ao soltar (sem ficar abrindo e fechando durante o arrasto). Puxar a borda de uma coluna recolhida abre. Fica guardado no navegador; nada do que estava nos painéis se perde.
- **Cor do alcance/aura:** no popover do *Alcance*, escolha a cor do círculo (a do token, que é o padrão, ou bronze, vermelho, azul, verde e pergaminho). Com o círculo já no mapa, a cor muda na hora. Vai no arquivo de sessão.

### Alterado
- **Inglês e espanhol, parte 4 (log):** os avisos automáticos do log e dos avisos rápidos ("Regra da mesa ligada…", "Orc passou para a fase 2", "Thorin fez um descanso longo", condições e efeitos que acabam, invocados que somem, reação, transformações…) e os rótulos das rolagens automáticas (*Iniciativa*, *Reação*, *Ataque*, *Secreto*, recarga) aparecem no idioma de quem lê, e o autor "Mesa" e "Mestre" também. Cada um lê no próprio idioma, ao mesmo tempo. Logs de arquivos salvos antes disso continuam em português.
- **Inglês e espanhol, parte 3 (recusas do servidor):** as mensagens de erro que vêm do servidor ("Essa casa já está ocupada por Orc.", "Não é a sua vez.", "Arquivo inválido: mapa."…) aparecem no idioma de quem joga, com os nomes e números no lugar. São cerca de 180 mensagens e 140 rótulos traduzidos.
- **Inglês e espanhol, parte 2 (mapa, ambiente e mesa):** a barra e as ferramentas do mapa (régua, área, ping), os painéis *Mapa*, *Clima*, *Som*, *Efeitos no mapa*, *Sessão* e *Convidar jogadores*, as janelas de fixar e transformar efeito, *Limpar campo*, o volume, o aviso ao fechar o app, o log flutuante e os avisos de imagem e arquivo aparecem no idioma escolhido. Os nomes das listas também: tipos de efeito (Fogo, Teia…), climas, luzes e sons gerados. Um efeito novo sem nome ganha o nome do tipo no idioma de quem o fixou.
- **Inglês e espanhol, parte 1 (combate):** Iniciativa, Dados (inclusive pedidos de rolagem, reação e rolagens fora de combate), Selecionado, Condições, Magia, Invocar, Mobs, NPCs, Aliados, Bestiário, *Na sessão* e o log de rolagens aparecem no idioma escolhido. Os nomes das condições da lista também: quem escolhe *Prone* grava *Caído*, e cada um vê no próprio idioma. O que a mesa digita (nomes, notas, condições livres) continua como foi escrito.
- **Coluna do mestre em abas:** a coluna da esquerda do mestre virou quatro abas: *Combate* (iniciativa, mobs, NPCs, aliados, efeitos), *Mapa* (cenas e mapa), *Ambiente* (clima e som) e *Mesa* (bestiário, jogadores, sessão e convite). A aba não troca sozinha: se a vez mudar com outra aba aberta, *Combate* ganha um ponto. A aba escolhida fica guardada no navegador. Para os jogadores nada muda.
- **Descanso curto e longo:** pedem confirmação, ficam bloqueados para os jogadores durante o combate e aparecem no log ("Thorin (Ana) fez um descanso longo."). O mestre ganhou *Descanso* no painel *Aliados*, para dar o descanso curto ou longo a todos os aliados de uma vez.
- **"Conjurar" virou "Invocar":** o botão do painel *Selecionado* e os textos sobre criaturas chamadas (familiar, esqueletos…) passam a falar em *invocar*, *invocado* e *invocador*. "Quem conjurou" continua nos efeitos de magia no mapa (lá é lançar a magia).
- **Ping:** ganhou um botão próprio na barra do mapa (toque ou clique no ponto e a ferramenta volta para *Mover*); no computador, também Alt+clique ou o botão do meio do mouse. Segurar parado não pinga mais, nem no mouse nem no dedo: brigava com arrastar a visão e os tokens.

### Corrigido
- **Iniciativa rolada uma vez só:** o jogador podia rolar a própria iniciativa de novo quantas vezes quisesse, até no meio do combate, e mudar a ordem. Agora rola (ou digita o dado físico) uma vez; depois, mudar ou rolar de novo é com o mestre, ou com *Iniciativa de novo*, que zera todas e libera uma nova rolagem para cada um.
- **Nomes repetidos de mobs:** o bestiário e o *Invocar* numeravam cada um por conta própria e criavam dois "Zumbi 1". Agora o número continua do maior em uso na mesa (em qualquer cena): com Zumbi 1 a 3 invocados, o bestiário cria Zumbi 4 e 5.

## [2.8.1] - 2026-10-26

### Corrigido
- **iPhone e iPad:** música, ambiente e efeitos da mesa não tocavam com a chave de silencioso ligada (só o barulho dos dados soava). Agora o som da mesa toca como mídia, igual a um player de música (iOS 17 ou mais novo).

## [2.8.0] - 2026-10-26

Melhorias da mesa: ficha mais completa, combate mais fluido, mapa com cenas, desenho, paredes e portas, e o começo da tradução para inglês e espanhol. Arquivos de sessão salvos nesta versão só abrem na 2.8 ou mais nova.

### Adicionado
**Ficha**
- **CA e atributos** em aliados, mobs, NPCs, conjurados e no bestiário. Vida, CA e bônus de iniciativa são obrigatórios; FOR, DES, CON, INT, SAB e CAR são opcionais, com o modificador calculado (10 = +0, 12 = +1, 20 = +5). Com DES preenchida, o bônus de iniciativa acompanha o modificador dela (dá para mudar à mão). Jogadores não veem a CA nem os atributos de inimigos e NPCs.
- **Tamanho das criaturas:** Miúdo, Pequeno, Médio, Grande (2×2), Enorme (3×3) e Imenso (4×4), no formulário e no bestiário. O token cobre as casas, ninguém entra no espaço de uma criatura grande e ela não pousa em cima de ninguém; o miúdo divide a casa (fica no canto dela). Ao posicionar um conjurado, a régua mede da borda de quem conjurou.
- **Ficha em abas** no painel *Selecionado*: Magia, Recursos, Ataques e Itens (mob e NPC: Recursos e Ataques, só para o mestre). É pessoal: outros jogadores não veem.
  - **Recursos com usos** ("Fúria 3/3", "Ki 5/5"), que voltam no descanso curto, no longo ou só à mão, com os botões *Descanso curto* e *Descanso longo* (vida cheia, slots e recursos de volta, sem vida temporária). O *Restaurar tudo* virou *Descanso longo*.
  - **Ataques salvos** ("Machado grande +5 / 1d12+3"): um clique rola o ataque, o dano ou o dano de crítico.
  - **Inventário** com quantidade e nota, e **moedas** (PL, PO, PE, PP, PC).
- **Vida temporária:** botão *Temp.* na vida (o valor substitui o anterior, não soma). O dano tira dela primeiro; aparece como "+5 temp." e num trecho claro da barra de vida. Jogadores não veem a dos inimigos.
- **Testes contra a morte:** personagem com 0 de vida ganha três marcas de sucesso e três de falha (quem joga marca) e o botão *Rolar teste contra a morte*. Voltar a ter vida zera as marcas.
- **Teste de atributo pela ficha:** clicar num atributo rola d20 + modificador no log ("Thorin (Ana) · Teste de SAB").

**Combate**
- **A vez de cada um** (painel *Iniciativa*, para quem está na vez e para o mestre):
  - **Passar a vez:** o jogador encerra a própria vez e o turno avança ("Thorin (Ana) passou a vez" no log).
  - **Atrasar:** agir mais tarde no mesmo round, depois de alguém que ainda vai agir; o começo do turno (condições, efeitos) não desconta duas vezes.
  - **Ações do turno:** Ação, Ação bônus, Movimento e Reação para marcar o que já gastou; zeram no começo da vez seguinte.
- **Grupos de mobs na iniciativa:** mobs do mesmo template com a mesma iniciativa (como na *rolagem por template*) viram uma linha só, "Goblin 1–6", e **agem na mesma vez**: o *Próximo turno* passa pelo grupo inteiro, o começo da vez vale para cada um e *Atrasar* leva todos juntos. A linha abre para ver e editar cada um.
- **Lembrete de Concentração:** quem está com *Concentração* e toma dano gera o aviso "Teste de Concentração para Lia: CD 13" (metade do dano, mínimo 10), no log e na tela. De mob ou NPC, só o mestre vê. Só lembra: quem joga rola e decide.
- **Chefes:** recursos que voltam **no começo da vez** (ações lendárias) e com **recarga no d6** ("Sopro de fogo, recarga 5–6": no começo da vez do chefe, se estiver gasto, o app rola o d6 oculto e devolve o uso com 5 ou 6). Resistência lendária usa a volta no descanso longo.
- **Alcance / aura:** botão *Alcance* no painel *Selecionado* (5, 10, 15, 30 ft ou outro valor) desenha um círculo leve em volta do token, a partir da borda dele, visível para todos. Enquanto o token é arrastado, o círculo fica onde ele estava. Só visual: o app não confere quem está dentro.

**Mapa**
- **Vários mapas (cenas):** painel *Cenas* (só o mestre) para preparar outros mapas e trocar com um clique. Cada cena guarda imagem e grid, mobs, NPCs, efeitos, desenhos, paredes, clima e onde os aliados estavam; trocar guarda a atual como está e carrega a outra (só fora de combate; a iniciativa zera). Cena nova começa vazia com o mesmo grid. As cenas vão no arquivo de sessão; arquivos antigos abrem como uma cena só. O formato do arquivo passa a ser o 2: a 2.7 recusa abrir um arquivo da 2.8 (pede para atualizar) em vez de perder as outras cenas.
- **Desenho do mestre no mapa:** ferramenta *Desenho* (só o mestre) com traço livre, seta e círculo, cinco cores e três espessuras. Fica no mapa para todos até ser apagado (*Borracha* num desenho, *Desfazer* o último ou *Apagar tudo*), vai no arquivo de sessão e sai com *Limpar campo*. Com *Só eu vejo*, o desenho fica tracejado e os jogadores não recebem (anotação de armadilha, porta secreta).
- **Paredes e portas:** ferramenta *Paredes* (só o mestre) traça paredes e portas nas linhas do grid, de canto a canto. Qualquer um abre e fecha uma porta com um clique (ferramenta *Mover*); o mestre pode **trancar** (só ele abre) ou deixar **secreta** (os jogadores não veem até ele revelar). Só visual: não bloqueia movimento. Vão no arquivo de sessão e saem com *Limpar campo*.
- **Ping no mapa:** segure o clique ou o dedo parado num ponto (ou use Alt+clique) e ondas pulsam ali por uns segundos para todos, com o nome de quem marcou. O seu aparece em bronze; o dos outros, em azul.
- **Colocar no mapa pelo celular:** *Colocar no mapa* na Ficha troca para a aba Mapa; o primeiro toque marca a casa e o segundo confirma (*Cancelar* no aviso). Conjurados com *Escolher no mapa* também vão direto para o Mapa, com a régua até quem conjurou.

**Idioma**
- **Idioma da interface:** português, inglês ou espanhol, escolhido no ícone de idioma (tela de entrada, barra do topo e menu do celular); começa no idioma do navegador e vale só para quem escolheu. A tradução está começando: a tela de entrada, a barra do topo, o celular e as telas novas desta versão; o resto segue em português por enquanto.

### Alterado
- Com o mapa estreito (colunas laterais largas), a barra de ferramentas do mapa mostra só os ícones, para caber inteira.

### Corrigido
- Ao carregar uma sessão salva, um efeito transformado com *Quando acabar, volta a ser…* perdia o dono ao voltar ao estado anterior (o jogador deixava de controlá-lo).

## [2.7.0] - 2026-10-26

### Adicionado
- **Barulho dos dados:** ao rolar, os dados batem na mesa e uns nos outros, no ritmo da animação. Segue o volume de efeitos da mesa e o seu volume geral (mudo = sem barulho).

### Alterado
- Efeitos sonoros mais realistas: **trovão** (estalo que rasga e ronco que rola), **explosão**, **golpe de espada** (lâmina cortando o ar e o aço tinindo), **flecha** (o voo passando e o baque na madeira), **magia**, **raio elétrico** e **moedas**. Cada toque sai um pouco diferente.
- Ambiente **Tempestade**: trovões mais espaçados, uns perto e outros longe (mais baixos e abafados).

### Corrigido
- Tocar o ambiente sugerido pelo painel *Clima* não atualizava o seletor de *Ambiente* no painel *Som*.

## [2.6.0] - 2026-10-26

### Adicionado
- **Tela de celular e tablet para jogadores:** abas embaixo (Mapa, Ficha, Dados, Combate), topo compacto com "Sua vez!", abas na lateral com o celular deitado e opção de trocar para a tela de computador. O mestre continua na tela de computador. (E23)
- **Mapa no toque:** dois dedos aproximam e afastam (também no tablet deitado); régua e área funcionam com o dedo. (E23)

### Corrigido
- No iPhone, tocar na tela agora também libera o som da mesa. (E23)

## [2.5.0] - 2026-10-25

### Adicionado
- **Clima no mapa:** painel *Clima* do mestre com chuva, chuva forte, tempestade com relâmpagos (clarão e trovão juntos para todos), granizo, neve, nevasca, névoa, vento com folhas, tempestade de areia, cinzas, brasas, calor, vagalumes, luzes mágicas, esporos, pétalas e chuva de sangue, com intensidade e vento; luz da cena (dia, entardecer, noite, luar); sugestão do ambiente sonoro que combina. Botão para reduzir o clima em computadores mais fracos. (E26)
- **Rolagens fora de combate:** o mestre escolhe se os jogadores rolam livres, só quando ele pedir (o *Pedir rolagem* agora funciona fora de combate, ex.: "Percepção") ou se as rolagens ficam travadas. (E26)
- **Antispam de dados:** o jogador espera os próprios dados pararem antes de rolar de novo. (E26)

### Alterado
- O log mostra quem rolou sempre como **personagem (jogador)**: "Thorin (Jorge)", "Goblin 2 (Mestre)"; o mesmo nos dados 3D, na iniciativa e nos avisos. (E26)
- *Rolar como* do mestre já vem com o combatente **selecionado** no mapa (senão, o da vez; senão, Mestre). (E26)
- O log espera os dados 3D pararem para mostrar o resultado ("Rolando…" até lá). (E26)

### Corrigido
- O nome de um token no mapa ficava escondido atrás do token vizinho ao passar o mouse. (E26)

## [2.4.0] - 2026-10-25

### Adicionado
- **Som da mesa:** no painel *Som*, o mestre toca **música** e **ambiente** em loop (juntos, com troca suave) e **efeitos** de uma vez, e todo mundo ouve no próprio navegador, no mesmo ponto. (E25)
- **Sons gerados pelo app**, sem arquivo nenhum: chuva, tempestade, vento, fogueira, caverna, mar, riacho, noite (grilos), masmorra e batimento cardíaco; efeitos de trovão, explosão, golpe de espada, sino, gongo, tambores, flecha, magia, raio elétrico e moedas. (E25)
- **Pasta de sons do mestre:** músicas e efeitos próprios (MP3, OGG, WAV, M4A, FLAC…) em *Documentos/Jamal's Tabletop/Sons*, adicionados pelo painel ou copiados direto para a pasta. Opção `--sounds-dir` / `SOUNDS_DIR` para o servidor e o Docker. (E25)
- **Volume de cada um:** alto-falante na barra do topo com volume geral e mudo, só no seu computador (o mestre controla o volume de cada som para a mesa). (E25)
- Efeito no mapa **Ácido**: poça borbulhando que corrói o chão; sugestões de transformação para gás tóxico e solo molhado. (E25)

## [2.3.0] - 2026-10-25

### Adicionado
- **Transformar efeitos (mudança de estado):** no painel *Efeitos no mapa*, a mesma área muda de tipo: graxa ou teia pegam fogo, água ou solo molhado ficam eletrificados, gelo derrete, fogo apagado vira vapor… As transformações comuns aparecem primeiro, mas qualquer uma vale. Qualquer jogador transforma um efeito que está vendo (é a magia dele) e passa a controlá-lo; o log registra. Com *Quando acabar, volta a ser…*, o estado novo dura o tempo dado e depois a área volta ao que era (ex.: água eletrificada por 1 round). (E24)
- Efeitos novos: **Solo molhado** (piso encharcado com poças e pingos), **Eletrificado** (raios estalando), **Vapor**, **Lama** (com bolhas), **Chão chamuscado** (fuligem e brasas fracas; bom para depois do fogo) e **Gás tóxico** (névoa verde). (E24)

### Alterado
- **Efeitos do mapa animados e mais realistas:** fogo com chamas, fagulhas e fumaça; água com ondas e reflexos; névoa e vapor em camadas que se movem; brilho de óleo na graxa, orvalho na teia, folhas ao vento, cintilação no gelo, escuridão girando. A borda agora se esfuma em vez de cortar seco, com uma linha bem fraca marcando o limite exato da área. (E24)
- Ordem dos próximos entregáveis: Som (E25) vem antes de Celular e tablet (E23).

## [2.2.0] - 2026-10-25

### Adicionado
- **Dados rolando no centro do mapa:** cada rolagem rola em 3D, para todos que podem vê-la, e para no resultado sorteado pelo servidor, com o total em destaque por cima (20 e 1 naturais marcados). Os dados saem **na cor do token de quem rolou** (o personagem do jogador, o combatente do *Rolar como*; o mestre, em bronze). Rolagem oculta do mestre só anima na tela dele. *Animar rolagens*, no painel *Dados*, desliga só no seu navegador. (E22)
- **Log de rolagens destacável:** o botão ao lado de *Animar rolagens* abre o log numa janela que dá para arrastar e redimensionar; minimizar devolve o log ao painel *Dados*. A posição fica lembrada no navegador. (E22)

## [2.1.0] - 2026-10-25

### Adicionado
- **Mobs e NPCs ocultos** (furtividade, sala escura): só o mestre vê o token (translúcido, contorno tracejado); os jogadores não recebem nada dele. Ficam fora da iniciativa até o mestre revelar (olho na lista ou *Revelar* no painel *Selecionado*); revelados com a iniciativa em andamento, rolam e entram na ordem sem mudar a vez. Dá para criar já oculto (*Já entra oculto*, *Adicionar ocultos* no template). (E21)
- **Animais:** marca *Animal* no template, mob, NPC ou personagem mostra uma pata no token e na lista. Animal hostil continua mob (quadrado) e neutro continua NPC (hexágono). (E21)

- **Conjurados** (familiar, esqueletos, animais conjurados…): *Conjurar* no painel *Selecionado* cria um ou vários do lado de quem conjurou, ao lado dele ou onde você clicar no mapa (com a distância em pés até o conjurador), menores e com uma varinha. **Duração opcional** em rounds, contada no turno de quem conjurou: ao zerar, o conjurado some. Quem controla o conjurador controla os conjurados (o jogador move o familiar do personagem dele). Têm iniciativa própria, saem junto quando o conjurador é removido (o *Desfazer* traz todos) e, se marcados *Depende de concentração*, somem quando ele perde a Concentração. (E21)

### Alterado
- **Iniciativa só de quem está em campo:** *Rolar mobs e NPCs* virou *Rolar mobs em campo* e rola só os mobs no mapa e visíveis. NPCs (aliados ou neutros) entram quando o mestre rolar a de cada um. *Iniciativa de novo* rola os mobs em campo e os NPCs que já lutavam. (E21)

## [2.0.1] - 2026-10-25

### Corrigido
- **macOS:** o app aparecia como `jamals-tabletop.app` em vez de **Jamal's Tabletop**, e o comando de liberar a primeira abertura (`xattr`) do README não achava o app. O disco do `.dmg` também passa a se chamar "Jamal's Tabletop". Instruções de primeira abertura atualizadas para o macOS recente (o "botão direito → Abrir" não libera mais).
- **Windows:** abrir o `.exe` de novo com o app já aberto (ou ainda abrindo) apagava arquivos da mesa em uso; a imagem do mapa, entre outras coisas, parava de funcionar até fechar tudo. Agora um dado aparece na tela enquanto o `.exe` prepara o app (sem ele, parecia que o clique não tinha funcionado) e abrir de novo avisa que o app já está aberto, sem estragar a mesa.

### Alterado
- O app guarda as preferências (largura das colunas, painéis recolhidos, último nome usado…) numa pasta chamada *Jamal's Tabletop* (antes *@rpg/desktop*): na primeira abertura da 2.0.1 elas voltam ao padrão.

## [2.0.0] - 2026-10-24

A Fase 3 inteira: **app do mestre com janela própria**, **visual novo** ("Grimório sombrio"), NPCs e condições, dados no combate com trava por turno, áreas e efeitos de magia no mapa e **salvar/carregar sessão**.

**Por que 2.0:** o executável de console foi substituído por um app com janela, com arquivos de nomes e formatos novos (`.exe` portátil, `.dmg`, `.AppImage`), e a interface mudou por completo. A atualização não perde nada: até aqui nenhuma sessão era salva. Quem usa Docker só troca a tag da imagem.

### Alterado
- **O executável virou um app com janela própria** (Electron): dois cliques abrem o Jamal's Tabletop já na mesa, sem console nem navegador. Windows `.exe` portátil, macOS `.dmg`, Linux `.AppImage`. O executável antigo (Node SEA) foi descontinuado; Docker continua igual. (E12)
- **Visual novo, "Grimório sombrio":** paleta de tinta, couro e bronze com verde-cobre e sangue; painéis como placas com cantoneiras de bronze; títulos em Cinzel e texto em Alegreya Sans; ícones desenhados (Tabler) no lugar dos emoji. A tela de entrada e a marca do topo continuam, agora em bronze. Guia em `docs/design/guia-visual.md`. (E20)
- Tokens ganharam um contorno escuro fino, para se destacarem sobre efeitos (fogo, graxa…) e mapas de qualquer cor; o anel de seleção/turno ficou um pouco mais afastado. (E19)
- Rolagens do mestre agora são **ocultas por padrão** (desmarque "Rolagem oculta" para mostrar). (E16)
- Colunas laterais com no mínimo 260 px (antes 220): abaixo disso a iniciativa só mostrava a inicial do nome. Barra de rolagem das colunas mais fina. (E15)
- Botão do mestre no painel Aliados passa a "+ Aliado" (NPCs neutros têm seção própria); no bestiário, "+ Adicionar" virou "+ Mobs", ao lado de "+ NPC". (E15)
- O app agora se chama **Jamal's Tabletop**; os executáveis passam a `jamals-tabletop-<versão>-<sistema>-<arch>`, com "Jorge Mombach" como fabricante nas propriedades do `.exe` no Windows. (E13)
- Cada jogador cria **um personagem só**; para mudar nome, vida máxima ou mod. DES, use **✎ Editar**, agora no topo do painel *Selecionado*. O mestre continua criando quantos aliados quiser. (E13)
- Abreviações (DES, ft, Qtd., níveis de slot…) mostram explicação ao passar o mouse. (E13)
- Confirmações (remover personagem, encerrar combate, excluir template…) agora abrem uma janela do próprio app em vez do aviso do navegador. (E14)

### Adicionado
- **QR code** no painel *Convidar jogadores*: o jogador aponta a câmera do celular e entra. (E12)
- **Fechar o app com alterações não salvas** pergunta antes: *Salvar e sair* (grava o arquivo da sessão, por padrão em *Documentos/Jamal's Tabletop*), *Sair sem salvar* ou *Cancelar*. (E12)
- **Salvar e carregar sessão** (painel *Sessão*, mestre): baixa um arquivo `.json` com mapa, personagens, bestiário, mobs/NPCs, combate, condições, efeitos e log; carregar mostra um resumo e pede confirmação. Jogadores reencontram os personagens entrando com o mesmo nome. Arquivo inválido ou de versão mais nova é recusado com mensagem clara. (E18)
- Lembrete de salvar: o painel *Sessão* mostra "Não salvo" quando algo mudou desde o último salvamento, e fechar a aba do mestre nesse estado pede confirmação. (E18)
- **Efeitos persistentes no mapa:** *📌 Fixar como efeito* na ferramenta Área, com texturas próprias (Fogo, Água e Névoa animados; Graxa, Teia, Plantas, Raízes, Gelo, Escuridão) ou uma cor; ficam abaixo dos tokens. Duração em rounds contada no turno de quem conjurou, aviso ao acabar, vínculo com a *Concentração* do conjurador e painel *Efeitos no mapa* para ligar, desligar e remover. (E19)
- **Áreas de magia no mapa** (ferramenta *✦ Área*): cone, esfera, cilindro, linha e cubo com tamanho em pés, visíveis para todos como a régua. (E17)
- **Girar a imagem do mapa** em passos de 90° e **mudar o tamanho dela** (10%–400%) sem mexer no grid nem nos tokens. (E17)
- **Dados no combate:** blocos de *Ataque* (d20 + bônus, vantagem/desvantagem) e *Dano*; 20 natural no ataque aparece como "Crítico!" e marca *Crítico* no dano, que dobra os dados. O log agrupa as rolagens por turno ("Round 2 · Goblin 2"). (E16)
- **Trava por turno:** em combate, o jogador só rola na própria vez. Fora dela, rola quando o mestre faz um **pedido de rolagem** (ex.: "Resistência DES", uma vez por jogador, para todos ou alguns) ou ao usar a **Reação** (1 por round, até o turno mudar). O servidor recusa o resto com o motivo. (E16)
- **Rolar como:** a rolagem do mestre sai com o nome do mob/NPC da vez ("Goblin 2"); dá para trocar para outro combatente ou "Mestre". (E16)
- **Iniciativa de novo** (mestre): zera as iniciativas, rola mobs e NPCs e pausa o combate no mesmo round até os jogadores rolarem; *Retomar* continua o round. (E16)
- **NPCs neutros** (mestre): seção própria, criados avulsos ou pelo bestiário (botão *+ NPC* no template); token em hexágono; entram na iniciativa (o *Rolar mobs e NPCs* rola para eles também); jogadores os veem no mapa e na iniciativa, mas não a vida. (E15)
- **Condições** em qualquer combatente (lista do 5e + texto livre), com duração opcional em rounds que desconta no início do turno de quem tem; ao acabar, aviso para todos e registro no log. Aparecem no *Selecionado*, na iniciativa e como selo no token. O jogador põe e tira as do próprio personagem. (E15)
- **Visual novo e padronizado** (biblioteca Mantine): botões, campos, avisos e confirmações com o mesmo estilo em todo o app; fontes embutidas (funcionam sem internet). (E14)
- **Painéis laterais com largura ajustável:** arraste a borda entre a coluna e o mapa (duplo clique volta ao padrão; a largura fica salva no navegador). O mapa nunca fica com menos de 480 px. (E14)
- **Tamanho mínimo da tela (1024 × 640 px):** em janelas menores a página ganha barra de rolagem em vez de espremer os painéis. (E14)
- **Tela de entrada com arte:** emblema de d20 e fundo temático. (E14)
- Botão **Sair** na barra do topo: sai da sessão ou troca de nome sem perder o personagem, e o navegador para de entrar sozinho. (E13)
- README: como o jogador troca para a rede do mestre no Tailscale e o que fazer quando a página fica carregando para sempre. (E13)

### Removido
- Executável de console (Node SEA) e a janela preta com os endereços: o app com janela substitui os dois; os endereços e o link de mestre ficam no painel *Convidar jogadores*. (E12)

### Corrigido
- Dois tokens podiam ficar na mesma casa; agora o servidor recusa ("Essa casa já está ocupada por …") e, ao soltar da lista numa casa ocupada, o token vai para a livre mais perto. (E17)
- Contorno de seleção/turno deslocado nos tokens de inimigo. (E13)
- Painéis laterais cortando botões e textos (ex.: linhas da iniciativa, "Iniciar combate"). (E13)
- Slider de deslocamento do grid que, no final, fazia o grid voltar ao início. (E13)
- Mobs de template com nome longo perdiam o número ("Goblin 1" e "Goblin 2" ficavam iguais): agora o nome é encurtado antes do número. (E13)

## [1.1.0] - 2026-10-23

Primeira versão distribuída: quem vai mestrar só baixa e abre.

### Adicionado
- **Executável** para Windows, Linux e macOS (Node SEA): dois cliques sobem a sessão e abrem o navegador do mestre; nada para instalar. Ícone e versão nas propriedades do arquivo no Windows. (E10)
- **Imagem Docker** no GitHub Container Registry, com healthcheck e usuário sem privilégios. (E9)
- **Link de mestre** (`/?gm=<chave>`): entrar como mestre de outro dispositivo ou no Docker. Chave fixa com `GM_KEY`. (E8)
- Opções por variável de ambiente ou argumento: `--port`, `--max-players`, `--no-open`, `--gm-key`, `--no-gm-loopback`, `--public-urls`, `--no-detect-addresses`, `--help`. (E8)
- Endpoint `/healthz` e versão do app visível na interface e no console. (E8)
- Releases automáticas: uma tag gera os executáveis, a imagem e as notas. (E11)

### Alterado
- Porta ocupada não derruba mais o servidor: ele usa a próxima livre e avisa. (E8)
- `npm start` roda o servidor empacotado (`dist/server.cjs`); requer `npm run build` antes. (E8)
- No Docker, os endereços de convite vêm de `PUBLIC_URLS` em vez dos IPs internos do container. (E9)

### Corrigido
- O link "abrir como mestre em outro dispositivo" (console e painel) usava `localhost`, que não abre em outro aparelho. (E9/E10)

## [1.0.0] - 2026-10-23

Primeira versão jogável (E1–E7), rodando pelo código-fonte com Node.

### Adicionado
- Sessão local com o mestre como host; jogadores entram pelo navegador (LAN ou VPN), até 6 por padrão, com reconexão.
- Combatentes: bestiário com templates, N mobs de uma vez, aliados dos jogadores; vida controlada à mão (mestre nos mobs, cada jogador no seu personagem); remoção de mob com desfazer.
- Dados d4–d100 com quantidade, modificador, expressão livre, vantagem/desvantagem e log compartilhado (rolagem oculta do mestre).
- Mapa com upload, grid calibrável (1 quadrado = 5 ft), tokens com avatar, movimento livre e régua compartilhada.
- Iniciativa (d20 + DES) com desempate, turnos e rounds, entrada no meio do combate.
- Slots de magia e lista de magias de referência, com "recuperar slots" e "restaurar tudo".
- Limpar o campo de batalha mantendo jogadores e personagens.

[Não lançado]: https://github.com/JorgeMombach/RpgTabletop/compare/v2.16.0...HEAD
[2.16.0]: https://github.com/JorgeMombach/RpgTabletop/compare/v2.15.0...v2.16.0
[2.15.0]: https://github.com/JorgeMombach/RpgTabletop/compare/v2.14.0...v2.15.0
[2.14.0]: https://github.com/JorgeMombach/RpgTabletop/compare/v2.13.0...v2.14.0
[2.13.0]: https://github.com/JorgeMombach/RpgTabletop/compare/v2.12.0...v2.13.0
[2.12.0]: https://github.com/JorgeMombach/RpgTabletop/compare/v2.11.0...v2.12.0
[2.11.0]: https://github.com/JorgeMombach/RpgTabletop/compare/v2.10.0...v2.11.0
[2.10.0]: https://github.com/JorgeMombach/RpgTabletop/compare/v2.9.0...v2.10.0
[2.9.0]: https://github.com/JorgeMombach/RpgTabletop/compare/v2.8.1...v2.9.0
[2.8.1]: https://github.com/JorgeMombach/RpgTabletop/compare/v2.8.0...v2.8.1
[2.8.0]: https://github.com/JorgeMombach/RpgTabletop/compare/v2.7.0...v2.8.0
[2.7.0]: https://github.com/JorgeMombach/RpgTabletop/compare/v2.6.0...v2.7.0
[2.6.0]: https://github.com/JorgeMombach/RpgTabletop/compare/v2.5.0...v2.6.0
[2.5.0]: https://github.com/JorgeMombach/RpgTabletop/compare/v2.4.0...v2.5.0
[2.4.0]: https://github.com/JorgeMombach/RpgTabletop/compare/v2.3.0...v2.4.0
[2.3.0]: https://github.com/JorgeMombach/RpgTabletop/compare/v2.2.0...v2.3.0
[2.2.0]: https://github.com/JorgeMombach/RpgTabletop/compare/v2.1.0...v2.2.0
[2.1.0]: https://github.com/JorgeMombach/RpgTabletop/compare/v2.0.1...v2.1.0
[2.0.1]: https://github.com/JorgeMombach/RpgTabletop/compare/v2.0.0...v2.0.1
[2.0.0]: https://github.com/JorgeMombach/RpgTabletop/compare/v1.1.0...v2.0.0
[1.1.0]: https://github.com/JorgeMombach/RpgTabletop/compare/v1.0.0...v1.1.0
[1.0.0]: https://github.com/JorgeMombach/RpgTabletop/releases/tag/v1.0.0
