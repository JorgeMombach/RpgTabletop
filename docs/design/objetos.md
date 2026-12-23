# Objetos na placa de vídeo

Combinado em 2026-11-21, com o dono do projeto, na branch `feat/objetos`. É a **etapa 1 de 4** da troca de motor do mapa (1. **objetos e plantas**; 2. sombra por objeto; 3. névoa de guerra; 4. efeitos e clima), que sai inteira numa versão só. É também a Entrega 2 da *Criação de mapa* ("objetos com mais qualidade"). Teste aprovado em [objetos-teste.html](objetos-teste.html).

## Por quê

O chão, a água, o relevo, a luz, as paredes, os pisos, as pontes e as escadas já são desenhados pela placa de vídeo, nítidos em qualquer zoom. Os objetos ficaram para trás: são desenhados à mão no canvas 2D (`propArt.ts`, `propArtMore.ts`, `plantArt.ts`), com formas, degradê e granulado, e viram uma imagem guardada. Ao lado do chão novo, parecem de outro jogo: chapados, borrados de perto e sem conversar com a luz. O dono quer o mapa inteiro no mesmo padrão de nitidez ("literalmente tudo"), mirando algo vendável (referências: Nimblehold, 2-Minute Tabletop).

O dono apontou "um pouco dos dois" como problema: o traço e a nitidez/integração. Daí a receita escolhida.

## O que é

Os **28 tipos de objeto** passam a ser desenhados pela placa de vídeo, com a receita aprovada no teste:

- **Forma calculada pela semente**, como hoje: duas árvores nunca saem iguais, e a mesma árvore sai igual para todos.
- **Superfície pintada:** folhas e pedra usam as aquarelas CC0 do chão (as mesmas do terreno); madeira, ferro, tecido e afins são calculados por pixel, como nos pisos.
- **Luz por pixel:** cada parte pega o sol (ou a lua) de um lado e fica escura do outro; a tocha ilumina o lado virado para ela.
- **Contorno fino** de largura fixa em pixels, por fora e onde uma parte encosta na outra (bola de folha sobre bola de folha, tábua com tábua).
- **Vento** calculado na placa de vídeo: a copa inclina para o lado do vento e oscila, cada bola de folha balança um pouco diferente e uma ou outra clareia quando o vento vira a folha.
- **Sombra simples** pelo sol ou pela lua (a silhueta empurrada para longe da luz, ligada ao pé pelo tronco nas árvores).
- **Assenta no relevo:** o objeto fica na altura do chão onde está; a sombra parte de lá.

### Metas

- Os 28 tipos redesenhados (lista abaixo), cada um com o nível do teste aprovado.
- Nítido em qualquer zoom (do *Normal* ao *Bem de perto* do teste), na densidade da tela.
- Tudo o que se faz hoje com objetos continua igual: pôr, escolher, arrastar (Shift encaixa), alças de tamanho e giro, *Variar*, *Acima/Abaixo dos tokens*, *Bloqueia a visão*, Delete, Ctrl+C / Ctrl+V, *Desfazer*, pincel de espalhar com os conjuntos, copa meio transparente com token embaixo.
- Vento do jeito de hoje: mais forte e para o lado do vento com clima de vento; parado com a ferramenta *Objetos* aberta, com *Reduzir efeitos* e no aparelho que não dá conta.
- Mapa com 500 objetos andando no WASD sem engasgar (como hoje), e pôr um objeto sem travar.
- Sombra do entardecer já curta (~2,1 casas por altura de parede; feito junto com o teste).

### Não metas

- **Sombra pela tocha, sombra dos tokens e sombra de um objeto em cima do outro:** etapa 2.
- **Névoa, efeitos e clima:** etapas 3 e 4.
- Objetos novos no catálogo (a "segunda leva" de antes já entrou; outros ficam para depois).
- Não muda os dados: `MapProp` continua igual (tipo, posição, tamanho, giro, semente, camada, bloqueia), então mapas salvos abrem iguais e o arquivo de sessão não muda.
- Não muda régua, visão nem névoa (ADR-06). O pé que bloqueia a visão continua o de hoje.

### Anti-metas (seria um fracasso mesmo funcionando)

- Objetos com cara de "Paint" ou de 480p perto do chão.
- Floresta grande travando o WASD ou o pincel de espalhar.
- Objeto piscando, sumindo ou trocando de desenho ao dar zoom, ao recarregar ou para jogadores diferentes.
- Editar ficar pior que hoje (alças, arrastar, escolher).

## Caminhos considerados

- **A. Arte pintada como base** (imagens CC0 de cada objeto) com luz e vento por cima. Descartado: não há pacote CC0 coerente que cubra os 28 tipos (os bons não são livres; os livres têm estilos que não combinam, e um é feito com IA), e a variação ficaria presa às imagens existentes.
- **B. Forma por código, superfície pintada** (a mesma receita do relevo: aquarela CC0 + camadas calculadas + tinta). **Escolhido pelo dono.**
- **C. Tudo por código, sem textura nenhuma.** Descartado: é o caminho reprovado como "de Paint".

## Como fica

### Desenho (placa de vídeo)

- **Um passo novo no renderizador do chão** (`client/src/map/ground/propPass.ts` + `propShader.ts`), no mesmo contexto WebGL 2, como pontes e escadas. Não conhece Konva nem React.
- **Forma guardada, detalhe na hora** *(chamada minha, para caber 800 objetos por cena)*: o caro é a forma (as 30 bolas de folha, os andares do pinheiro, as facetas da pedra). Ela é calculada **uma vez por tipo e semente** numa textura pequena, num atlas, como o relevo guarda os pedaços:
  - distância até a borda de fora (o contorno fica nítido em qualquer zoom, sem depender da resolução guardada);
  - altura (dá a luz por pixel);
  - distância até a borda de dentro (o contorno entre partes);
  - tom e material (qual bola de folha, qual tábua, madeira ou ferro).
  - Resolução da forma guardada em torno de 48–64 pontos por casa; o detalhe fino (folhinhas, veio da madeira, agulhas, trama do saco, grão da pedra) é calculado na hora por pixel, a partir da posição no mapa, e é o que deixa nítido de perto.
  - O atlas tem teto de memória; forma que sai da tela há tempo sai do atlas e é refeita quando volta. Algumas por quadro, como os pedaços do relevo (o objeto novo aparece logo; uma floresta inteira vai aparecendo em poucos quadros).
- **A cada quadro**, cada objeto na tela é um retângulo que lê a forma guardada, aplica o vento (desloca a leitura pela altura: o topo da copa anda mais que a borda), calcula a luz e o detalhe e pinta.
- **Luz relativa**, como paredes e relevo: o passo calcula só o quanto cada ponto está virado para o sol (claro de um lado, escuro do outro); a cor e a força da luz da cena vêm da camada de luz por cima de tudo (`lightImage`). A tocha entra pela mesma camada.
- **Sombra simples no mapa de luz:** a silhueta de cada objeto, empurrada para longe do sol pela altura do tipo (a mesma conta do teste), entra na máscara de sombra da camada de luz, junto da sombra das paredes. Assim o token que entra na sombra da árvore também escurece. As copas fazem a sombra pela forma guardada.
- **Duas saídas novas**, copiadas do canvas WebGL como as de hoje: **objetos de baixo** (onde hoje fica a camada `below`, acima das paredes e abaixo das tochas, baús e névoa) e **objetos de cima** (as copas, acima dos tokens e abaixo da luz). Só são refeitas quando algo muda (objetos, visão, luz) ou quando há planta balançando na tela.
- **Copa com token embaixo** fica meio transparente e parada, como hoje.
- **Ordem:** dentro de cada saída, a ordem da lista de objetos da cena (o último posto fica por cima), como hoje.
- **Névoa e jogadores:** nada muda; o servidor já não manda ao jogador o objeto coberto pela névoa, então o passo só desenha o que recebeu. *Ver como jogador* idem.
- **Sem luz de cena** (camada de luz desligada): os objetos saem com a luz relativa e sem sombra, como as paredes nesse caso.
- **Relevo:** a altura do chão no centro do objeto (`reliefSampler`, a mesma das escadas) é a base do objeto: a sombra parte dela e cai no chão mais baixo do lado. Objeto em cima do patamar não "afunda" na face do penhasco.

### Os 28 tipos

Agrupados pelo jeito de desenhar (cada grupo reaproveita a receita do teste):

| Grupo | Tipos | Receita |
|---|---|---|
| Copas | árvore, arbusto, flores, palmeira | bolas de folha sobrepostas, aquarela de grama, vento; flores com pontinhos de cor; palmeira com folhas longas em leque |
| Coníferas e capim | pinheiro, grama alta | andares em estrela com agulhas (pinheiro); tufos de folhas finas (grama alta), vento |
| Pedras | pedregulho, pedras, entulho | contorno irregular, facetas, rachaduras e musgo, aquarela de pedra |
| Madeira bruta | tronco caído, toco, cogumelos | casca e anéis, musgo; cogumelos com chapéu e pintas |
| Madeira trabalhada | barril, caixote, pilha de caixotes, pilha de tábuas, mesa, estante, cama, carroça, ponte (objeto), poço | tábuas com veio e frestas, aros e pregos de ferro; poço com pedra em volta e água escura |
| Pedra trabalhada | pilar, estátua, altar | blocos lavrados, aquarela de pedra clara, facetas |
| Tecido e outros | barraca, sacos, ossos | lona/juta com trama; ossos claros |

O desenho de cada tipo segue o que ele é hoje (as mesmas partes, a mesma escala e o mesmo `PROP_EXTENT`), só que na receita nova. Os 6 do teste já estão aprovados; os outros 22 passam por **uma página de teste de catálogo** antes de entrar no app *(chamada minha: o *Cenário* combinou "protótipo de cada peça antes", e o dono não precisa olhar peça por peça, só o catálogo de uma vez)*.

### Edição

- Os objetos continuam com um nó Konva cada, **invisível**, só para clique, arrasto e alças (a área de clique de hoje: o miolo do desenho). O desenho visível vem da placa de vídeo.
- Enquanto arrasta ou mexe nas alças, o passo desenha o objeto na posição, no tamanho e no giro do arrasto *(chamada minha: o construtor decide se é o nó que manda a posição ao passo a cada movimento, ou outra forma, desde que o objeto acompanhe o mouse sem atraso visível)*.
- O painel *Objetos* (ícones da lista) mostra os tipos no desenho novo quando há WebGL 2 *(chamada minha: ícone feito uma vez pela placa de vídeo e guardado como imagem)*.

### Sem WebGL 2 *(chamada minha)*

Fica o desenho de hoje (`propArt.ts` e companhia, no canvas 2D, com o vento de `PlantWind.tsx`), como já acontece com chão, paredes e pisos. Também com o chão em WebGL falhando (`groundFailed`).

Os 22 objetos da 2.18 não têm desenho 2D: sem WebGL 2 aparecem como uma marca redonda na cor do material *(chamada minha: refazer 22 desenhos no canvas para um caso raro não compensa)*.

### Os objetos da 2.18 (B-28, 2026-12-14)

Entraram 22 tipos, em dois lotes aprovados na [página de teste](objetos-2-18-teste.html):

- **Na água e restos de batalha:** barco a remo, barco com vela, destroços, esqueleto, espada, machado, lança, escudo, flechas cravadas e mancha de sangue.
- **Acampamento e masmorra:** fogueira apagada, carroça tombada, barril quebrado, caixote quebrado, cerca, placa de caminho, saco de dormir, correntes, gaiola, pilha de moedas, jarros e tapeçaria rasgada.

O desenho veio da página sem ser reescrito. A única adaptação foi para o giro dos objetos em pé (seção abaixo). Barcos e destroços com o centro na água balançam devagar e fazem espuma em volta, no lugar da sombra de contato; em terra ficam parados. Enquanto algum objeto balança, os objetos são redesenhados a cada quadro, como acontece com o vento.

Junto entrou o acabamento novo para todos os objetos, os de antes também: sombra nos cantos e encaixes, arestas chanfradas que pegam luz, sombra de contato com o chão e fotos de textura (madeira, ferro, barro, palha, pedra) aplicadas de perto. Tudo isso é calculado uma vez, quando a forma é pré-desenhada; a cada quadro só se lê o resultado. Medido no notebook de placa integrada, um mapa com 224 objetos (os 22 novos oito vezes cada, em giros sorteados, e barcos balançando) continuou a 60 quadros por segundo parado, no zoom e no arraste.

### Troca de nitidez sem piscar (B-46, 2026-12-17)

A forma pré-desenhada tem três nitidezes (96, 48 e 24 pontos por casa) e o atlas guarda a mais nítida que cabe para os objetos na tela: até 72 grandes a 96, até 288 a 48. Numa floresta, dar zoom ou arrastar fazia essa quantidade passar do limite; o atlas então se esvaziava e as formas voltavam algumas por quadro, e as árvores (com as sombras) sumiam e voltavam.

Desde a 2.18.1 o atlas não se esvazia: as formas da nitidez anterior ficam onde estão e continuam sendo desenhadas até a nova de cada objeto ficar pronta. Para isso o lugar de cada nitidez é exatamente um quarto do da anterior (dá para saber quais formas antigas um lugar novo apagaria), e o lugar novo é escolhido para não apagar a forma antiga de outro objeto que está na tela. Na ida para menos nitidez, cada objeto começa pelo próprio canto; na volta, sempre sobra um lugar livre, porque a volta só acontece com folga de um quarto. A sombra da faixa em volta da tela também usa as formas antigas, mas não as protege (contando essas, não sobraria lugar). Medido numa floresta grande, com seis trocas de nitidez seguidas: nenhum objeto que estava na tela sumiu (antes, 114 vezes) e o zoom e o arraste continuaram a 60 quadros por segundo.

### Mobília de taverna (B-49, 2026-12-22)

Entraram 11 tipos para a taverna, escolhidos com o dono e aprovados na [página de teste](objetos-taverna-teste.html): balcão, banco, banqueta, mesa comprida, mesa redonda, prateleira de garrafas, barril de chope, lareira de pedra, fogão, bancada de cozinha e louça. O balcão sai em peças de uma casa que se emendam (o gerador fecha as pontas); balcão, banqueta e louça têm arranjos diferentes pela semente.

A louça começou desenhada dentro das mesas e do balcão, e isso fez a compilação da mesa comprida passar de 9 segundos no notebook de placa integrada: o programa de cada tipo leva a forma inteira, e a placa compila forma grande muito mais devagar que a soma das partes. Ela virou um objeto à parte, com três arranjos (mesa redonda, mesa comprida, balcão) na altura do tampo de cada um; o gerador põe a louça logo depois do móvel na lista, no mesmo lugar, giro e tamanho, e por ser desenhada depois fica por cima. Com isso os tipos da taverna somam ~13,6 s de compilação (antes ~24 s), nenhum acima de 3 s.

Junto mudou o aquecimento dos desenhos ao abrir o mapa: antes, o mestre pedia todos os programas de uma vez e, mesmo com a compilação em paralelo, a placa do notebook parava de desenhar até terminar todos (o mapa ficava parado ~30 s na primeira abertura). Agora a fila compila um programa por vez em cada contexto, e os quadros saem entre um e outro. As medições estão em `docs/desempenho/2026-12-22-b49.json`.

### Deserto: cacto, arbusto seco e ossada (B-68, 2026-12-22)

Entraram três tipos junto com o deserto do gerador, desenhados na [página de teste](objetos-deserto-teste.html) ao lado dos objetos do app: **cacto** (alto com um a três braços, ou touceira de bolas; às vezes com flor), **arbusto seco** (galhos claros, visto de cima) e **ossada grande** (costelas, espinha e caveira com chifres, umas 3 casas). O cacto e a ossada são desenhados um pouco de lado, como a cerca. Nenhum tapa a visão. O cacto e o arbusto somem se a água for pintada em cima deles, como as outras plantas. Compilação no notebook de placa integrada: 423, 334 e 559 ms (a mesa comprida, 1.205 ms).

### Fazenda: plantações, feno, cocho e espantalho (B-68, 2026-12-23)

Entraram sete tipos junto com a fazenda do gerador, desenhados na [página de teste](objetos-fazenda-teste.html) ao lado dos objetos do app: **trigo** e **milho** (faixas de 2 × 1 casas que se encostam e formam o campo), **horta** (faixa de repolhos ou de abóboras), **monte de feno**, **fardos de feno**, **cocho** (água ou ração) e **espantalho**. Todos menos a horta são desenhados um pouco de lado. Nenhum tapa a visão: o mestre liga isso no objeto, se quiser. As plantações somem se a água for pintada em cima delas, e o trigo e o milho balançam com o vento. No app as formas ficam em `propShapesFarm.ts`, gerado por `node docs/design/objetos-fazenda-gerar.cjs` (não editar à mão).

O traço escuro do trigo e do milho entra aos poucos ao aproximar: de longe as hastes têm 1 a 2 pixels, e o traço, de largura fixa na tela, pintava o campo inteiro de preto.

### Portões da cidade: barraca, estandarte, cavalete, balista e tronco (B-68, 2026-12-23)

Entraram cinco tipos junto com os portões da cidade do gerador, desenhados na [página de teste](objetos-portoes-teste.html) ao lado dos objetos do app: **barraca de feira** (o toldo e as mercadorias variam), **estandarte** (cor e brasão variam), **cavalete de armas**, **balista** e **tronco da praça**. Nenhum tapa a visão: o mestre liga isso no objeto, se quiser. No app as formas ficam em `propShapesGates.ts`, gerado por `node docs/design/objetos-portoes-gerar.cjs` (não editar à mão).

### Cidade: chafariz e varal (B-68, 2026-12-23)

Entraram dois tipos para a cidade do gerador, desenhados na [página de teste](objetos-cidade-teste.html) ao lado dos objetos do app: **chafariz** (quase 3 casas; o enfeite do alto, os fios de água, as moedas e o musgo variam) e **varal** (as peças e as cores variam; às vezes tem um cesto embaixo). Nenhum tapa a visão. A água do chafariz é clara e parada: a espuma e os anéis fazem parte do desenho. Com a corda em pé na tela, as roupas torcem para continuar à vista. No app as formas ficam em `propShapesCity.ts`, gerado por `node docs/design/objetos-cidade-gerar.cjs` (não editar à mão).

### Grid hexagonal

Nada muda: os objetos têm posição livre em casas, e o passo usa a mesma conversão de casas para a tela que pontes e escadas.

## Página de teste

[objetos-teste.html](objetos-teste.html): árvore, pinheiro, arbusto, pedregulho, barril e carroça sobre o chão em aquarela, com dia, entardecer e luar com tocha, três zooms, vento parado, brisa e forte, *Variar* e *Hoje* (o desenho atual no mesmo lugar). Aprovado em 2026-11-21 ("super aprovado"; texturas "perfeitas"). Ajuste pedido: a sombra do entardecer estava comprida demais; ficou ~1/3 mais curta, no teste e no app (`sceneLight.ts`).

[objetos-2-16-teste.html](objetos-2-16-teste.html) (ajustes da 2.16): flores, grama alta, cogumelos, ossos e tronco caído redesenhados, com *Hoje* e *Novo*. Aprovado em 2026-12-01. Flores: tufos de folhas e flores de cinco pétalas com miolo. Grama alta: touceiras tombando para um lado, com espigas. Cogumelos: chapéus maiores de borda ondulada (vermelho com pintas, pardo ou amarelo afunilado) e botõezinhos. Ossos: seção redonda pela altura, crânio com órbitas fundas, costela às vezes, e material de osso com poros, manchas e rachaduras. Tronco caído: madeira morta (a casca acinzenta com tom acima de 0,9, só nele), sulcos em relevo, nós, tocos, ponta cortada e ponta quebrada em farpas.

## Padrão de desenho (a régua)

Escrito em 2026-12-13, depois do B-28. No primeiro lote dos objetos da 2.18, o dono reprovou 9 de 12 peças: estavam "totalmente 2D", pareciam "feitas no Paint" e não dava para entender o que eram sem o nome embaixo. Cada peça, olhada sozinha, parecia razoável. O problema é que ninguém a comparou com o que o jogo já tinha. A régua existe para isso não se repetir. O jogo é um produto para vender, e todo objeto novo tem que ficar no nível dos melhores que já existem.

### A régua

A régua é uma linha com objetos do próprio app desenhada na página de teste, embaixo dos objetos novos e com o mesmo acabamento: barril, caixotes, carroça, poço, tenda, estátua, tronco caído, toco e pedregulho. As formas vêm direto do código do app, por um script que as copia. Assim a comparação é sempre com o que o jogador vê de verdade.

Um objeto novo só vai para o dono depois de comparado lado a lado com essa linha, de longe e de perto, nas três luzes (dia, entardecer e luar). Ele precisa passar em todos os pontos:

- **Volume em toda peça.** Nada tem altura fixa. Tábua tem curvatura, aro tem quina, saco tem barriga, pano tem dobra. Uma parte chapada é o que faz o objeto parecer recortado em papel.
- **Brilho nas quinas.** As arestas pegam luz, como uma peça de madeira de verdade.
- **Sombra onde as peças se encostam.** Escurece nos cantos e embaixo do que toca o chão. Sem isso, o objeto parece flutuar.
- **Textura de verdade.** Madeira, ferro, barro e palha usam fotos de material (CC0), não só cor lisa com ruído. A madeira segue o veio da peça.
- **Forma que se entende sem o nome.** Tape o rótulo: dá para saber o que é? Se não dá, o desenho está errado, não o rótulo. Vista de cima, muita coisa vira mancha. O que resolve é mostrar o detalhe que identifica o objeto (a proa partida nos destroços, as letras na placa, as barras na gaiola).
- **Mesmo nível dos vizinhos.** Ao lado do barril e da carroça, não pode parecer de outro jogo, nem mais simples nem mais brilhante.

Se a peça não passa, ela é refeita antes de ser mostrada. Mostrar e esperar a reprovação custa mais caro do que refazer.

### Objetos em pé, um pouco de lado

O mapa é visto de cima, e de cima uma placa, uma cerca ou um mastro viram um risco. Para essas peças, o desenho mostra o objeto um pouco de lado: quanto mais alto o ponto, mais para cima ele aparece na tela. Assim se vê a face da placa, as tábuas da cerca, as barras da gaiola e a vela do barco. A sombra continua saindo do pé do objeto, então ele parece plantado no chão.

Vale para o que é alto e fino: placa, cerca, gaiola, vasos, pilhas de moedas e o mastro e a vela do barco. Não vale para o que é baixo e chato no chão (armas caídas, sangue, tapeçaria, saco de dormir), nem para o casco dos barcos, que continua visto de cima. Quando uma peça fica em cima de outra (o mastro sobre o convés), o "de lado" começa na altura de onde ela sai, não no chão. Senão o pé fica fora do lugar.

O "de lado" não gira com o objeto: a câmera é a mesma, então quem gira uma placa vê a placa apontar para outro lado, mas ainda em pé, subindo na tela. No app, cada giro de um objeto em pé é pré-desenhado à parte (uma forma guardada por grau inteiro). Enquanto a pessoa gira pela alça, o desenho do giro antigo acompanha o mouse; ao soltar, o novo é feito em um quadro. As tábuas da placa ficam sempre de frente para quem olha, porque de quina elas sumiam; o giro escolhe para que lado a seta aponta.

A sombra precisa sair do pé, não de onde a ponta aparece na tela, senão surge uma mancha solta perto do topo (a "sombra fantasma"). Por isso, ao pré-desenhar a forma, o app também guarda, para cada ponto do chão, a altura da coluna que está em pé naquele ponto. É dessa altura que saem a sombra do sol e a das tochas. A sombra de contato (o escurecido onde o objeto encosta no chão) só aparece na parte de baixo.

### O fluxo

1. **Página de teste primeiro**, com os botões *Hoje* e *Novo*, as três luzes, o zoom, *Variar* (três sementes de cada tipo) e a linha do app embaixo.
2. **Desenhar e comparar com a régua** antes de mostrar. Olhar de perto e de longe, e com *Variar*, porque a forma precisa funcionar em todas as sementes.
3. **Mostrar ao dono** só o que passou, por lote pequeno.
4. **Levar para o app** sem reescrever: o desenho fica num arquivo próprio, igual ao que entra no jogo.
5. **Medir o desempenho** na placa alvo (notebook com placa integrada). O acabamento caro (sombra de cantos, textura) é calculado uma vez quando o objeto é criado, não a cada quadro.

A página da 2.18 ([objetos-2-18-teste.html](objetos-2-18-teste.html)) é o modelo a copiar para o próximo lote.

## Fica para o construtor

- Formato exato do atlas (tamanho das páginas, canais, quantos pontos por casa) e o teto de memória, medidos num mapa com 500–800 objetos.
- Quantas formas por quadro e a ordem (as da tela primeiro).
- Como o objeto arrastado chega ao passo.
- O desenho dos 22 tipos que faltam, dentro da receita e aprovado na página de catálogo.
- Medir antes de lançar: WASD com 500 objetos, pincel de espalhar uma floresta, abrir uma cena com floresta, primeira vez (compilação dos programas, como a água).
