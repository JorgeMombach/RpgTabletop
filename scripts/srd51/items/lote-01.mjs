// Textos dos itens comuns do SRD 5.1, lote 01: grupos, armas, armaduras, ferramentas e venenos. [português, espanhol].
// "@nome" é o texto que vários itens dividem (os grupos estão em item-source.mjs).
export default {
  "@artisan": [
    `Estas ferramentas especiais incluem os itens necessários para exercer um ofício.

A proficiência com um conjunto de ferramentas de artesão permite somar seu bônus de proficiência a qualquer teste de atributo que você faça usando as ferramentas no seu ofício. Cada tipo de ferramenta de artesão exige uma proficiência separada.`,
    `Estas herramientas especiales incluyen los objetos necesarios para ejercer un oficio.

La competencia con un juego de herramientas de artesano te permite sumar tu bonificador por competencia a cualquier prueba de característica que hagas usando las herramientas en tu oficio. Cada tipo de herramientas de artesano requiere una competencia distinta.`,
  ],
  "@instrument": [
    "Se você tem proficiência com um instrumento musical, pode somar seu bônus de proficiência a qualquer teste de atributo que faça para tocar música com ele. Um bardo pode usar um instrumento musical como foco de conjuração. Cada tipo de instrumento musical exige uma proficiência separada.",
    "Si eres competente con un instrumento musical, puedes sumar tu bonificador por competencia a cualquier prueba de característica que hagas para tocar música con él. Un bardo puede usar un instrumento musical como canalizador mágico. Cada tipo de instrumento musical requiere una competencia distinta.",
  ],
  "@gaming": [
    "Se você tem proficiência com um conjunto de jogo, pode somar seu bônus de proficiência aos testes de atributo que fizer para jogar com ele. Cada tipo de conjunto de jogo exige uma proficiência separada.",
    "Si eres competente con un juego, puedes sumar tu bonificador por competencia a las pruebas de característica que hagas para jugar con él. Cada tipo de juego requiere una competencia distinta.",
  ],
  "@holy": ["Pode ser usado como símbolo sagrado.", "Se puede usar como símbolo sagrado."],
  "@arcane": ["Pode ser usado como foco arcano.", "Se puede usar como canalizador arcano."],
  "@druidic": ["Pode ser usado como foco druídico.", "Se puede usar como canalizador druídico."],
  "@pound": ["Preço de 1 libra.", "Precio de 1 libra."],
  "@yard": ["Preço de 1 jarda quadrada.", "Precio de 1 yarda cuadrada."],
  "@drawn": ["Veículo puxado por animais.", "Vehículo tirado por animales."],
  "@rope": [
    "Uma corda, de cânhamo ou de seda, tem 2 pontos de vida e pode ser arrebentada com um teste de Força CD 17.",
    "Una cuerda, sea de cáñamo o de seda, tiene 2 puntos de golpe y se puede romper con una prueba de Fuerza CD 17.",
  ],
  "@ingested": [
    "**Ingerido.** Uma criatura precisa engolir uma dose inteira do veneno para sofrer seus efeitos. A dose pode ser dada em comida ou em um líquido. O mestre pode decidir que uma dose parcial tem efeito reduzido, como dar vantagem no teste de resistência ou causar só metade do dano em caso de falha.",
    "**Ingerido.** Una criatura debe tragar una dosis entera del veneno para sufrir sus efectos. La dosis se puede administrar en comida o en un líquido. El DJ puede decidir que una dosis parcial tenga un efecto reducido, como dar ventaja en la tirada de salvación o infligir solo la mitad del daño si se falla.",
  ],
  "@inhaled": [
    "**Inalado.** Estes venenos são pós ou gases que fazem efeito quando inalados. Soprar o pó ou liberar o gás submete ao efeito as criaturas em um cubo de 5 ft. A nuvem se dissipa logo em seguida. Prender a respiração não adianta contra venenos inalados, porque eles afetam as membranas nasais, os canais lacrimais e outras partes do corpo.",
    "**Inhalado.** Estos venenos son polvos o gases que hacen efecto al inhalarse. Soplar el polvo o liberar el gas somete a su efecto a las criaturas en un cubo de 5 ft. La nube se disipa justo después. Contener la respiración no sirve contra los venenos inhalados, porque afectan a las membranas nasales, los lagrimales y otras partes del cuerpo.",
  ],
  "@contact": [
    "**Contato.** Este tipo de veneno pode ser passado em um objeto e continua potente até ser tocado ou lavado. Uma criatura que toca o veneno com a pele exposta sofre seus efeitos.",
    "**Contacto.** Este tipo de veneno se puede untar en un objeto y conserva su potencia hasta que se toca o se lava. Una criatura que toque el veneno con la piel expuesta sufre sus efectos.",
  ],
  "@injury": [
    "**Ferimento.** Este tipo de veneno pode ser aplicado em armas, munição, partes de armadilhas e outros objetos que causam dano perfurante ou cortante, e continua potente até entrar por um ferimento ou ser lavado. Uma criatura que sofre dano perfurante ou cortante de um objeto coberto com o veneno fica exposta aos seus efeitos.",
    "**Herida.** Este tipo de veneno se puede aplicar a armas, munición, partes de trampas y otros objetos que infligen daño perforante o cortante, y conserva su potencia hasta que entra por una herida o se lava. Una criatura que sufra daño perforante o cortante de un objeto cubierto con el veneno queda expuesta a sus efectos.",
  ],

  blowgun: ["Causa 1 de dano perfurante ao acertar, sem rolar dados.", "Inflige 1 de daño perforante al impactar, sin tirar dados."],
  lance: [
    "Você tem desvantagem ao usar a lança de montaria para atacar um alvo a até 5 ft de você. Além disso, ela exige duas mãos quando você não está montado.",
    "Tienes desventaja cuando usas la lanza de caballería para atacar a un objetivo a 5 ft o menos de ti. Además, requiere las dos manos cuando no vas montado.",
  ],
  net: [
    `Uma criatura Grande ou menor atingida pela rede fica impedida até ser libertada. A rede não tem efeito em criaturas amorfas nem em criaturas Enormes ou maiores. Uma criatura pode usar a ação dela para fazer um teste de Força CD 10 e, se passar, libertar a si mesma ou outra criatura ao seu alcance. Causar 5 de dano cortante à rede (CA 10) também liberta a criatura sem feri-la, encerrando o efeito e destruindo a rede.

Quando você usa uma ação, ação bônus ou reação para atacar com a rede, só pode fazer um ataque, não importa quantos ataques possa fazer normalmente.`,
    `Una criatura Grande o más pequeña impactada por la red queda apresada hasta que se la libere. La red no tiene efecto sobre criaturas amorfas ni sobre criaturas Enormes o más grandes. Una criatura puede usar su acción para hacer una prueba de Fuerza CD 10 y, si la supera, liberarse a sí misma o a otra criatura a su alcance. Infligir 5 de daño cortante a la red (CA 10) también libera a la criatura sin herirla, lo que termina el efecto y destruye la red.

Cuando usas una acción, acción adicional o reacción para atacar con la red, solo puedes hacer un ataque, sin importar cuántos puedas hacer normalmente.`,
  ],

  breastplate: [
    "Esta armadura é uma placa de metal ajustada ao peito, usada com couro flexível. Deixa as pernas e os braços relativamente desprotegidos, mas protege bem os órgãos vitais sem estorvar muito quem a usa.",
    "Esta armadura es una pieza de metal ajustada al pecho que se lleva con cuero flexible. Deja las piernas y los brazos relativamente desprotegidos, pero protege bien los órganos vitales sin estorbar mucho a quien la lleva.",
  ],
  "chain-mail": [
    "Feita de anéis de metal entrelaçados, a cota de malha inclui uma camada de tecido acolchoado por baixo, para evitar atrito e amortecer os golpes. O conjunto inclui manoplas.",
    "Hecha de anillas de metal entrelazadas, la cota de malla incluye una capa de tela acolchada por debajo para evitar rozaduras y amortiguar los golpes. El conjunto incluye guanteletes.",
  ],
  "chain-shirt": [
    "Feito de anéis de metal entrelaçados, o camisão de malha é usado entre camadas de roupa ou couro. Oferece uma proteção modesta ao tronco, e as camadas de fora abafam o som dos anéis roçando uns nos outros.",
    "Hecha de anillas de metal entrelazadas, la camisa de malla se lleva entre capas de ropa o cuero. Ofrece una protección modesta al torso, y las capas exteriores amortiguan el sonido de las anillas al rozarse.",
  ],
  "half-plate": [
    "A meia armadura é feita de placas de metal moldadas que cobrem a maior parte do corpo. Não protege as pernas, a não ser por grevas simples presas com tiras de couro.",
    "La media armadura consiste en placas de metal moldeadas que cubren la mayor parte del cuerpo. No protege las piernas, salvo por unas grebas sencillas sujetas con correas de cuero.",
  ],
  "hide-armor": [
    "Esta armadura rústica é feita de peles e couros grossos. É comum entre tribos bárbaras, humanoides malignos e outros povos sem acesso às ferramentas e aos materiais necessários para fazer armaduras melhores.",
    "Esta armadura tosca está hecha de pieles y cueros gruesos. Suelen llevarla las tribus bárbaras, los humanoides malvados y otras gentes sin acceso a las herramientas y los materiales necesarios para hacer mejores armaduras.",
  ],
  "leather-armor": [
    "O peitoral e as ombreiras desta armadura são de couro endurecido por fervura em óleo. O resto é feito de materiais mais macios e flexíveis.",
    "El peto y las hombreras de esta armadura son de cuero endurecido al hervirlo en aceite. El resto está hecho de materiales más blandos y flexibles.",
  ],
  "padded-armor": [
    "A armadura acolchoada é feita de camadas costuradas de tecido e enchimento.",
    "La armadura acolchada está hecha de capas cosidas de tela y relleno.",
  ],
  "plate-armor": [
    "A armadura de placas é feita de placas de metal moldadas e encaixadas que cobrem o corpo inteiro. O conjunto inclui manoplas, botas de couro pesadas, um elmo com viseira e camadas grossas de enchimento por baixo. Fivelas e tiras distribuem o peso pelo corpo.",
    "La armadura de placas consiste en placas de metal moldeadas y encajadas que cubren el cuerpo entero. El conjunto incluye guanteletes, botas de cuero pesadas, un yelmo con visera y capas gruesas de relleno por debajo. Hebillas y correas reparten el peso por el cuerpo.",
  ],
  "ring-mail": [
    "Esta é uma armadura de couro com anéis pesados costurados nela. Os anéis ajudam a reforçar a armadura contra golpes de espadas e machados. É inferior à cota de malha e costuma ser usada só por quem não pode pagar por coisa melhor.",
    "Es una armadura de cuero con anillas pesadas cosidas. Las anillas ayudan a reforzarla contra los golpes de espadas y hachas. Es inferior a la cota de malla y suele llevarla solo quien no puede pagar algo mejor.",
  ],
  "scale-mail": [
    "Esta armadura é um casaco e perneiras de couro (e às vezes um saiote separado) cobertos com peças de metal sobrepostas, como as escamas de um peixe. O conjunto inclui manoplas.",
    "Esta armadura consiste en un abrigo y unas perneras de cuero (y a veces un faldón aparte) cubiertos con piezas de metal superpuestas, como las escamas de un pez. El conjunto incluye guanteletes.",
  ],
  shield: [
    "Um escudo é feito de madeira ou metal e carregado em uma mão. Empunhar um escudo aumenta sua Classe de Armadura em 2. Você só se beneficia de um escudo por vez.",
    "Un escudo está hecho de madera o metal y se lleva en una mano. Empuñar un escudo aumenta tu Clase de Armadura en 2. Solo puedes beneficiarte de un escudo a la vez.",
  ],
  "splint-armor": [
    "Esta armadura é feita de tiras verticais e estreitas de metal, rebitadas em um forro de couro usado sobre enchimento de tecido. Uma malha flexível protege as juntas.",
    "Esta armadura está hecha de tiras verticales y estrechas de metal remachadas a un forro de cuero que se lleva sobre un relleno de tela. Una malla flexible protege las articulaciones.",
  ],
  "studded-leather-armor": [
    "Feita de couro resistente e flexível, a armadura de couro batido é reforçada com rebites ou cravos bem próximos uns dos outros.",
    "Hecha de cuero resistente y flexible, la armadura de cuero tachonado está reforzada con remaches o púas muy juntos.",
  ],

  "disguise-kit": [
    "Esta bolsa de cosméticos, tinta de cabelo e pequenos acessórios permite criar disfarces que mudam sua aparência. A proficiência com este kit permite somar seu bônus de proficiência a qualquer teste de atributo que você faça para criar um disfarce visual.",
    "Esta bolsa de cosméticos, tinte para el pelo y pequeños accesorios te permite crear disfraces que cambian tu aspecto. La competencia con estos útiles te permite sumar tu bonificador por competencia a cualquier prueba de característica que hagas para crear un disfraz visual.",
  ],
  "forgery-kit": [
    `Esta caixinha contém papéis e pergaminhos variados, penas e tintas, sinetes e lacre, folhas de ouro e de prata e outros materiais necessários para criar falsificações convincentes de documentos.

A proficiência com este kit permite somar seu bônus de proficiência a qualquer teste de atributo que você faça para falsificar um documento.`,
    `Esta cajita contiene papeles y pergaminos variados, plumas y tintas, sellos y lacre, láminas de oro y de plata y otros materiales necesarios para crear falsificaciones convincentes de documentos.

La competencia con estos útiles te permite sumar tu bonificador por competencia a cualquier prueba de característica que hagas para falsificar un documento.`,
  ],
  "herbalism-kit": [
    "Este kit contém instrumentos como tesouras de poda, pilão, bolsinhas e frascos, usados por herbalistas para criar remédios e poções. A proficiência com este kit permite somar seu bônus de proficiência a qualquer teste de atributo que você faça para identificar ou aplicar ervas. Ela também é necessária para criar antitoxina e poções de cura.",
    "Estos útiles incluyen instrumentos como tijeras de podar, mortero, bolsitas y viales, usados por los herboristas para crear remedios y pociones. La competencia con estos útiles te permite sumar tu bonificador por competencia a cualquier prueba de característica que hagas para identificar o aplicar hierbas. También es necesaria para crear antitoxina y pociones de curación.",
  ],
  "navigators-tools": [
    "Este conjunto de instrumentos é usado para navegar no mar. A proficiência com ferramentas de navegador permite traçar o rumo de um navio e seguir cartas náuticas. Além disso, estas ferramentas permitem somar seu bônus de proficiência a qualquer teste de atributo que você faça para não se perder no mar.",
    "Este conjunto de instrumentos se usa para navegar por el mar. La competencia con herramientas de navegante te permite trazar el rumbo de un barco y seguir cartas náuticas. Además, estas herramientas te permiten sumar tu bonificador por competencia a cualquier prueba de característica que hagas para no perderte en el mar.",
  ],
  "poisoners-kit": [
    "O kit de envenenador inclui os frascos, as substâncias e os outros equipamentos necessários para criar venenos. A proficiência com este kit permite somar seu bônus de proficiência a qualquer teste de atributo que você faça para fabricar ou usar venenos.",
    "Los útiles de envenenador incluyen los viales, las sustancias y el resto del equipo necesario para crear venenos. La competencia con estos útiles te permite sumar tu bonificador por competencia a cualquier prueba de característica que hagas para fabricar o usar venenos.",
  ],
  "thieves-tools": [
    "Este conjunto inclui uma lima pequena, um jogo de gazuas, um espelhinho com cabo de metal, uma tesoura de lâminas estreitas e um alicate. A proficiência com estas ferramentas permite somar seu bônus de proficiência a qualquer teste de atributo que você faça para desarmar armadilhas ou abrir fechaduras.",
    "Este juego incluye una lima pequeña, un juego de ganzúas, un espejito con mango de metal, unas tijeras de hojas estrechas y unos alicates. La competencia con estas herramientas te permite sumar tu bonificador por competencia a cualquier prueba de característica que hagas para desarmar trampas o abrir cerraduras.",
  ],

  "assassins-blood": [
    "Uma criatura submetida a este veneno deve fazer um teste de resistência de Constituição CD 10. Se falhar, sofre 6 (1d12) de dano de veneno e fica envenenada por 24 horas. Se passar, sofre metade do dano e não fica envenenada.",
    "Una criatura sometida a este veneno debe hacer una tirada de salvación de Constitución CD 10. Si la falla, sufre 6 (1d12) de daño de veneno y queda envenenada durante 24 horas. Si la supera, sufre la mitad del daño y no queda envenenada.",
  ],
  "burnt-othur-fumes": [
    "Uma criatura submetida a este veneno deve passar em um teste de resistência de Constituição CD 13 ou sofrer 10 (3d6) de dano de veneno, e deve repetir o teste no começo de cada um dos turnos dela. A cada nova falha, sofre 3 (1d6) de dano de veneno. Depois de três sucessos, o veneno acaba.",
    "Una criatura sometida a este veneno debe superar una tirada de salvación de Constitución CD 13 o sufrir 10 (3d6) de daño de veneno, y debe repetir la tirada al principio de cada uno de sus turnos. Con cada nuevo fallo, sufre 3 (1d6) de daño de veneno. Tras tres éxitos, el veneno termina.",
  ],
  "crawler-mucus": [
    "Este veneno precisa ser extraído de um rastejador morto ou incapacitado. Uma criatura submetida a ele deve passar em um teste de resistência de Constituição CD 13 ou ficar envenenada por 1 minuto. A criatura envenenada fica paralisada. Ela pode repetir o teste no final de cada um dos turnos dela, encerrando o efeito em si mesma se passar.",
    "Este veneno debe extraerse de un reptador muerto o incapacitado. Una criatura sometida a él debe superar una tirada de salvación de Constitución CD 13 o quedar envenenada durante 1 minuto. La criatura envenenada está paralizada. Puede repetir la tirada al final de cada uno de sus turnos, y termina el efecto sobre sí misma si la supera.",
  ],
  "drow-poison": [
    "Este veneno costuma ser feito só pelos drow, e só em lugares bem longe da luz do sol. Uma criatura submetida a ele deve passar em um teste de resistência de Constituição CD 13 ou ficar envenenada por 1 hora. Se falhar por 5 ou mais, a criatura também fica inconsciente enquanto estiver envenenada assim. Ela acorda se sofrer dano ou se outra criatura usar uma ação para sacudi-la.",
    "Este veneno suelen hacerlo solo los drow, y solo en lugares muy alejados de la luz del sol. Una criatura sometida a él debe superar una tirada de salvación de Constitución CD 13 o quedar envenenada durante 1 hora. Si falla por 5 o más, la criatura también queda inconsciente mientras esté envenenada de este modo. Despierta si sufre daño o si otra criatura usa una acción para sacudirla.",
  ],
  "essence-of-ether": [
    "Uma criatura submetida a este veneno deve passar em um teste de resistência de Constituição CD 15 ou ficar envenenada por 8 horas. A criatura envenenada fica inconsciente. Ela acorda se sofrer dano ou se outra criatura usar uma ação para sacudi-la.",
    "Una criatura sometida a este veneno debe superar una tirada de salvación de Constitución CD 15 o quedar envenenada durante 8 horas. La criatura envenenada está inconsciente. Despierta si sufre daño o si otra criatura usa una acción para sacudirla.",
  ],
  malice: [
    "Uma criatura submetida a este veneno deve passar em um teste de resistência de Constituição CD 15 ou ficar envenenada por 1 hora. A criatura envenenada fica cega.",
    "Una criatura sometida a este veneno debe superar una tirada de salvación de Constitución CD 15 o quedar envenenada durante 1 hora. La criatura envenenada está cegada.",
  ],
  "midnight-tears": [
    "Uma criatura que ingere este veneno não sente nada até bater a meia-noite. Se o veneno não for neutralizado antes disso, a criatura deve fazer um teste de resistência de Constituição CD 17, sofrendo 31 (9d6) de dano de veneno se falhar, ou metade se passar.",
    "Una criatura que ingiera este veneno no sufre ningún efecto hasta que den las doce de la noche. Si el veneno no se ha neutralizado antes, la criatura debe hacer una tirada de salvación de Constitución CD 17, y sufre 31 (9d6) de daño de veneno si la falla o la mitad si la supera.",
  ],
  "oil-of-taggit": [
    "Uma criatura submetida a este veneno deve passar em um teste de resistência de Constituição CD 13 ou ficar envenenada por 24 horas. A criatura envenenada fica inconsciente. Ela acorda se sofrer dano.",
    "Una criatura sometida a este veneno debe superar una tirada de salvación de Constitución CD 13 o quedar envenenada durante 24 horas. La criatura envenenada está inconsciente. Despierta si sufre daño.",
  ],
  "pale-tincture": [
    "Uma criatura submetida a este veneno deve passar em um teste de resistência de Constituição CD 16 ou sofrer 3 (1d6) de dano de veneno e ficar envenenada. A criatura envenenada deve repetir o teste a cada 24 horas, sofrendo 3 (1d6) de dano de veneno se falhar. Até o veneno acabar, o dano que ele causa não pode ser curado de forma alguma. Depois de sete sucessos, o efeito acaba e a criatura pode se curar normalmente.",
    "Una criatura sometida a este veneno debe superar una tirada de salvación de Constitución CD 16 o sufrir 3 (1d6) de daño de veneno y quedar envenenada. La criatura envenenada debe repetir la tirada cada 24 horas, y sufre 3 (1d6) de daño de veneno si la falla. Hasta que el veneno termine, el daño que inflige no se puede curar de ningún modo. Tras siete éxitos, el efecto termina y la criatura puede curarse con normalidad.",
  ],
  "poison-basic": [
    "Você pode usar o veneno deste frasco para cobrir uma arma cortante ou perfurante ou até três peças de munição. Aplicar o veneno gasta uma ação. Uma criatura atingida pela arma ou munição envenenada deve fazer um teste de resistência de Constituição CD 10 ou sofrer 1d4 de dano de veneno. Depois de aplicado, o veneno continua potente por 1 minuto antes de secar.",
    "Puedes usar el veneno de este vial para cubrir un arma cortante o perforante o hasta tres piezas de munición. Aplicar el veneno requiere una acción. Una criatura impactada por el arma o la munición envenenada debe hacer una tirada de salvación de Constitución CD 10 o sufrir 1d4 de daño de veneno. Una vez aplicado, el veneno conserva su potencia durante 1 minuto antes de secarse.",
  ],
  "purple-worm-poison": [
    "Este veneno precisa ser extraído de um verme púrpura morto ou incapacitado. Uma criatura submetida a ele deve fazer um teste de resistência de Constituição CD 19, sofrendo 42 (12d6) de dano de veneno se falhar, ou metade se passar.",
    "Este veneno debe extraerse de un gusano púrpura muerto o incapacitado. Una criatura sometida a él debe hacer una tirada de salvación de Constitución CD 19, y sufre 42 (12d6) de daño de veneno si la falla o la mitad si la supera.",
  ],
  "serpent-venom": [
    "Este veneno precisa ser extraído de uma serpente venenosa gigante morta ou incapacitada. Uma criatura submetida a ele deve fazer um teste de resistência de Constituição CD 11, sofrendo 10 (3d6) de dano de veneno se falhar, ou metade se passar.",
    "Este veneno debe extraerse de una serpiente venenosa gigante muerta o incapacitada. Una criatura sometida a él debe hacer una tirada de salvación de Constitución CD 11, y sufre 10 (3d6) de daño de veneno si la falla o la mitad si la supera.",
  ],
  torpor: [
    "Uma criatura submetida a este veneno deve passar em um teste de resistência de Constituição CD 15 ou ficar envenenada por 4d6 horas. A criatura envenenada fica incapacitada.",
    "Una criatura sometida a este veneno debe superar una tirada de salvación de Constitución CD 15 o quedar envenenada durante 4d6 horas. La criatura envenenada está incapacitada.",
  ],
  "truth-serum": [
    "Uma criatura submetida a este veneno deve passar em um teste de resistência de Constituição CD 11 ou ficar envenenada por 1 hora. A criatura envenenada não consegue mentir de propósito, como se estivesse sob o efeito da magia Zona da Verdade.",
    "Una criatura sometida a este veneno debe superar una tirada de salvación de Constitución CD 11 o quedar envenenada durante 1 hora. La criatura envenenada no puede mentir a sabiendas, como si estuviera bajo el efecto del conjuro Zona de la verdad.",
  ],
  "wyvern-poison": [
    "Este veneno precisa ser extraído de uma serpe morta ou incapacitada. Uma criatura submetida a ele deve fazer um teste de resistência de Constituição CD 15, sofrendo 24 (7d6) de dano de veneno se falhar, ou metade se passar.",
    "Este veneno debe extraerse de un guiverno muerto o incapacitado. Una criatura sometida a él debe hacer una tirada de salvación de Constitución CD 15, y sufre 24 (7d6) de daño de veneno si la falla o la mitad si la supera.",
  ],
};
