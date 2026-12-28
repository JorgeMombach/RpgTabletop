// Textos das magias do SRD 5.1, lote 05. Formato em scripts/srd51/spells.mjs.
export default {
  "heat-metal": {
    material: ["um pedaço de ferro e uma chama", "un trozo de hierro y una llama"],
    text: [
      "Escolha um objeto de metal manufaturado que você possa ver dentro do alcance, como uma arma de metal ou uma armadura de metal pesada ou média. Você faz o objeto ficar em brasa. Qualquer criatura em contato físico com o objeto sofre 2d8 de dano de fogo quando você conjura a magia. Até a magia acabar, você pode usar uma ação bônus em cada um dos seus turnos seguintes para causar esse dano de novo.\n\nSe uma criatura estiver segurando ou vestindo o objeto e sofrer o dano dele, ela deve passar em um teste de resistência de Constituição ou soltar o objeto, se puder. Se não soltar o objeto, ela tem desvantagem em jogadas de ataque e testes de habilidade até o começo do seu próximo turno.",
      "Elige un objeto de metal manufacturado que puedas ver dentro del alcance, como un arma de metal o una armadura de metal pesada o media. Haces que el objeto se ponga al rojo vivo. Cualquier criatura en contacto físico con el objeto sufre 2d8 de daño de fuego cuando lanzas el conjuro. Hasta que el conjuro termine, puedes usar una acción adicional en cada uno de tus turnos siguientes para causar este daño de nuevo.\n\nSi una criatura sostiene o lleva puesto el objeto y sufre su daño, debe superar una tirada de salvación de Constitución o soltar el objeto, si puede. Si no suelta el objeto, tiene desventaja en las tiradas de ataque y las pruebas de característica hasta el comienzo de tu próximo turno.",
    ],
    higher: [
      "Quando você conjura esta magia usando um espaço de 3º círculo ou superior, o dano aumenta em 1d8 para cada círculo acima do 2º.",
      "Cuando lanzas este conjuro con un espacio de nivel 3 o superior, el daño aumenta en 1d8 por cada nivel por encima del 2.",
    ],
  },
  "hellish-rebuke": {
    text: [
      "Você aponta o dedo, e a criatura que causou dano a você é envolvida por um instante em chamas infernais. A criatura deve fazer um teste de resistência de Destreza. Se falhar, sofre 2d10 de dano de fogo; se passar, sofre metade.",
      "Señalas con el dedo, y la criatura que te ha hecho daño queda envuelta por un instante en llamas infernales. La criatura debe hacer una tirada de salvación de Destreza. Si falla, sufre 2d10 de daño de fuego; si la supera, la mitad.",
    ],
    higher: [
      "Quando você conjura esta magia usando um espaço de 2º círculo ou superior, o dano aumenta em 1d10 para cada círculo acima do 1º.",
      "Cuando lanzas este conjuro con un espacio de nivel 2 o superior, el daño aumenta en 1d10 por cada nivel por encima del 1.",
    ],
  },
  "heroes-feast": {
    material: [
      "uma tigela incrustada de gemas que valha pelo menos 1.000 PO, consumida pela magia",
      "un cuenco con gemas incrustadas que valga al menos 1.000 PO, que el conjuro consume",
    ],
    text: [
      "Você faz surgir um grande banquete, com comida e bebida magníficas. O banquete leva 1 hora para ser consumido e desaparece ao fim desse tempo, e os efeitos benéficos só começam quando essa hora termina. Até doze outras criaturas podem participar do banquete.\n\nUma criatura que participa do banquete ganha vários benefícios. Ela é curada de todas as doenças e venenos, fica imune a veneno e à condição amedrontado e faz todos os testes de resistência de Sabedoria com vantagem. Os pontos de vida máximos dela também aumentam em 2d10, e ela ganha a mesma quantidade de pontos de vida. Esses benefícios duram 24 horas.",
      "Haces aparecer un gran festín, con comida y bebida magníficas. El festín tarda 1 hora en consumirse y desaparece al final de ese tiempo, y los efectos beneficiosos no comienzan hasta que termina esa hora. Hasta otras doce criaturas pueden participar en el festín.\n\nUna criatura que participa en el festín obtiene varios beneficios. Se cura de todas las enfermedades y venenos, se vuelve inmune al veneno y a quedar asustada, y hace todas las tiradas de salvación de Sabiduría con ventaja. Sus puntos de golpe máximos también aumentan en 2d10, y gana la misma cantidad de puntos de golpe. Estos beneficios duran 24 horas.",
    ],
  },
  heroism: {
    text: [
      "Uma criatura voluntária que você tocar é tomada de bravura. Até a magia acabar, a criatura fica imune à condição amedrontado e ganha pontos de vida temporários iguais ao seu modificador de habilidade de conjuração no começo de cada turno dela. Quando a magia acaba, o alvo perde os pontos de vida temporários desta magia que ainda restarem.",
      "Una criatura voluntaria que toques se llena de valentía. Hasta que el conjuro termine, la criatura es inmune a quedar asustada y gana puntos de golpe temporales iguales a tu modificador por aptitud mágica al comienzo de cada uno de sus turnos. Cuando el conjuro termina, el objetivo pierde los puntos de golpe temporales de este conjuro que le queden.",
    ],
    higher: [
      "Quando você conjura esta magia usando um espaço de 2º círculo ou superior, pode escolher um alvo a mais para cada círculo acima do 1º.",
      "Cuando lanzas este conjuro con un espacio de nivel 2 o superior, puedes elegir un objetivo más por cada nivel por encima del 1.",
    ],
  },
  "hideous-laughter": {
    material: ["tortinhas minúsculas e uma pena agitada no ar", "tartaletas diminutas y una pluma que se agita en el aire"],
    text: [
      "Uma criatura à sua escolha que você possa ver dentro do alcance passa a achar tudo hilário e cai na gargalhada se esta magia a afetar. O alvo deve passar em um teste de resistência de Sabedoria ou cair no chão (caído), ficando incapacitado e sem conseguir se levantar enquanto a magia durar. Uma criatura com valor de Inteligência 4 ou menor não é afetada.\n\nNo final de cada turno dele, e cada vez que sofrer dano, o alvo pode fazer outro teste de resistência de Sabedoria. O alvo tem vantagem no teste se ele for provocado por dano. Se passar, a magia acaba.",
      "Una criatura de tu elección que puedas ver dentro del alcance percibe todo como algo divertidísimo y le dan ataques de risa si este conjuro la afecta. El objetivo debe superar una tirada de salvación de Sabiduría o caer derribado, quedando incapacitado y sin poder levantarse mientras dure el conjuro. Una criatura con una puntuación de Inteligencia de 4 o menos no se ve afectada.\n\nAl final de cada uno de sus turnos, y cada vez que sufra daño, el objetivo puede hacer otra tirada de salvación de Sabiduría. El objetivo tiene ventaja en la tirada si la provoca el daño. Si la supera, el conjuro termina.",
    ],
  },
  "hold-monster": {
    material: ["um pedacinho de ferro", "un pequeño trozo de hierro"],
    text: [
      "Escolha uma criatura que você possa ver dentro do alcance. O alvo deve passar em um teste de resistência de Sabedoria ou ficar paralisado enquanto a magia durar. Esta magia não tem efeito em mortos-vivos. No final de cada turno dele, o alvo pode fazer outro teste de resistência de Sabedoria. Se passar, a magia acaba para ele.",
      "Elige una criatura que puedas ver dentro del alcance. El objetivo debe superar una tirada de salvación de Sabiduría o quedar paralizado mientras dure el conjuro. Este conjuro no afecta a muertos vivientes. Al final de cada uno de sus turnos, el objetivo puede hacer otra tirada de salvación de Sabiduría. Si la supera, el conjuro termina para él.",
    ],
    higher: [
      "Quando você conjura esta magia usando um espaço de 6º círculo ou superior, pode escolher uma criatura a mais como alvo para cada círculo acima do 5º. As criaturas devem estar a até 30 ft umas das outras quando você as escolher.",
      "Cuando lanzas este conjuro con un espacio de nivel 6 o superior, puedes elegir como objetivo una criatura más por cada nivel por encima del 5. Las criaturas deben estar a 30 ft o menos unas de otras cuando las eliges.",
    ],
  },
  "hold-person": {
    material: ["um pedacinho reto de ferro", "un pequeño trozo recto de hierro"],
    text: [
      "Escolha um humanoide que você possa ver dentro do alcance. O alvo deve passar em um teste de resistência de Sabedoria ou ficar paralisado enquanto a magia durar. No final de cada turno dele, o alvo pode fazer outro teste de resistência de Sabedoria. Se passar, a magia acaba para ele.",
      "Elige un humanoide que puedas ver dentro del alcance. El objetivo debe superar una tirada de salvación de Sabiduría o quedar paralizado mientras dure el conjuro. Al final de cada uno de sus turnos, el objetivo puede hacer otra tirada de salvación de Sabiduría. Si la supera, el conjuro termina para él.",
    ],
    higher: [
      "Quando você conjura esta magia usando um espaço de 3º círculo ou superior, pode escolher um humanoide a mais como alvo para cada círculo acima do 2º. Os humanoides devem estar a até 30 ft uns dos outros quando você os escolher.",
      "Cuando lanzas este conjuro con un espacio de nivel 3 o superior, puedes elegir como objetivo un humanoide más por cada nivel por encima del 2. Los humanoides deben estar a 30 ft o menos unos de otros cuando los eliges.",
    ],
  },
  "holy-aura": {
    material: [
      "um relicário minúsculo que valha pelo menos 1.000 PO, contendo uma relíquia sagrada, como um retalho do manto de um santo ou um pedaço de pergaminho de um texto religioso",
      "un relicario diminuto que valga al menos 1.000 PO y contenga una reliquia sagrada, como un retal de la túnica de un santo o un trozo de pergamino de un texto religioso",
    ],
    text: [
      "Uma luz divina emana de você e se condensa em um brilho suave em um raio de 30 ft ao seu redor. Até a magia acabar, as criaturas à sua escolha que estiverem nesse raio quando você conjurar a magia emitem penumbra em um raio de 5 ft e têm vantagem em todos os testes de resistência, e as outras criaturas têm desvantagem nas jogadas de ataque contra elas.\n\nAlém disso, quando um corruptor ou um morto-vivo acerta uma criatura afetada com um ataque corpo a corpo, a aura lampeja com uma luz brilhante. O atacante deve passar em um teste de resistência de Constituição ou ficar cego até a magia acabar.",
      "Una luz divina emana de ti y se condensa en un suave resplandor en un radio de 30 ft a tu alrededor. Hasta que el conjuro termine, las criaturas de tu elección que estén en ese radio cuando lanzas el conjuro emiten luz tenue en un radio de 5 ft y tienen ventaja en todas las tiradas de salvación, y las demás criaturas tienen desventaja en las tiradas de ataque contra ellas.\n\nAdemás, cuando un infernal o un muerto viviente impacta a una criatura afectada con un ataque cuerpo a cuerpo, el aura destella con una luz brillante. El atacante debe superar una tirada de salvación de Constitución o quedar cegado hasta que el conjuro termine.",
    ],
  },
  "hunters-mark": {
    text: [
      "Você escolhe uma criatura que possa ver dentro do alcance e a marca misticamente como sua presa. Até a magia acabar, você causa 1d6 de dano extra ao alvo sempre que o acerta com um ataque com arma, e tem vantagem em qualquer teste de Sabedoria (Percepção) ou Sabedoria (Sobrevivência) que fizer para encontrá-lo. Se o alvo cair a 0 pontos de vida antes de a magia acabar, você pode usar uma ação bônus em um turno seu posterior para marcar uma nova criatura.",
      "Eliges una criatura que puedas ver dentro del alcance y la marcas místicamente como tu presa. Hasta que el conjuro termine, infliges 1d6 de daño adicional al objetivo cada vez que lo impactes con un ataque con arma, y tienes ventaja en cualquier prueba de Sabiduría (Percepción) o Sabiduría (Supervivencia) que hagas para encontrarlo. Si el objetivo cae a 0 puntos de golpe antes de que termine el conjuro, puedes usar una acción adicional en un turno tuyo posterior para marcar a una nueva criatura.",
    ],
    higher: [
      "Quando você conjura esta magia usando um espaço de 3º ou 4º círculo, pode manter a concentração na magia por até 8 horas. Quando usa um espaço de 5º círculo ou superior, pode manter a concentração na magia por até 24 horas.",
      "Cuando lanzas este conjuro con un espacio de nivel 3 o 4, puedes mantener la concentración en el conjuro hasta 8 horas. Cuando usas un espacio de nivel 5 o superior, puedes mantener la concentración en el conjuro hasta 24 horas.",
    ],
  },
  "hypnotic-pattern": {
    material: [
      "um bastão de incenso aceso ou um frasco de cristal cheio de material fosforescente",
      "una varilla de incienso encendida o un vial de cristal lleno de material fosforescente",
    ],
    text: [
      "Você cria um padrão retorcido de cores que serpenteia pelo ar dentro de um cubo de 30 ft, no alcance. O padrão aparece por um instante e some. Cada criatura na área que veja o padrão deve fazer um teste de resistência de Sabedoria. Se falhar, a criatura fica enfeitiçada enquanto a magia durar. Enquanto estiver enfeitiçada por esta magia, a criatura fica incapacitada e tem deslocamento 0.\n\nA magia acaba para uma criatura afetada se ela sofrer qualquer dano ou se outra pessoa usar uma ação para sacudi-la e tirá-la do transe.",
      "Creas un patrón retorcido de colores que serpentea por el aire dentro de un cubo de 30 ft, dentro del alcance. El patrón aparece un instante y se desvanece. Cada criatura en el área que vea el patrón debe hacer una tirada de salvación de Sabiduría. Si falla, la criatura queda hechizada mientras dure el conjuro. Mientras esté hechizada por este conjuro, la criatura está incapacitada y su velocidad es 0.\n\nEl conjuro termina para una criatura afectada si sufre cualquier daño o si otra persona usa una acción para sacudirla y sacarla de su estupor.",
    ],
  },
  "ice-storm": {
    material: ["uma pitada de pó e algumas gotas de água", "una pizca de polvo y unas gotas de agua"],
    text: [
      "Uma saraivada de gelo duro como pedra cai no chão em um cilindro de 20 ft de raio e 40 ft de altura, centrado em um ponto dentro do alcance. Cada criatura no cilindro deve fazer um teste de resistência de Destreza. Quem falha sofre 2d8 de dano de concussão e 4d6 de dano de frio; quem passa sofre metade. O granizo transforma a área da tempestade em terreno difícil até o final do seu próximo turno.",
      "Una granizada de hielo duro como la roca golpea el suelo en un cilindro de 20 ft de radio y 40 ft de altura, centrado en un punto dentro del alcance. Cada criatura en el cilindro debe hacer una tirada de salvación de Destreza. Si falla, sufre 2d8 de daño contundente y 4d6 de daño de frío; si la supera, la mitad. El granizo convierte el área de la tormenta en terreno difícil hasta el final de tu próximo turno.",
    ],
    higher: [
      "Quando você conjura esta magia usando um espaço de 5º círculo ou superior, o dano de concussão aumenta em 1d8 para cada círculo acima do 4º.",
      "Cuando lanzas este conjuro con un espacio de nivel 5 o superior, el daño contundente aumenta en 1d8 por cada nivel por encima del 4.",
    ],
  },
  identify: {
    material: ["uma pérola que valha pelo menos 100 PO e uma pena de coruja", "una perla que valga al menos 100 PO y una pluma de búho"],
    text: [
      "Você escolhe um objeto e precisa tocá-lo durante toda a conjuração. Se for um item mágico ou outro objeto imbuído de magia, você descobre as propriedades dele e como usá-las, se ele exige sintonização para ser usado e quantas cargas tem, se tiver. Você descobre se há magias afetando o item e quais são. Se o item foi criado por uma magia, você descobre qual magia o criou.\n\nSe, em vez disso, você tocar uma criatura durante toda a conjuração, descobre quais magias a estão afetando no momento, se houver alguma.",
      "Eliges un objeto y debes tocarlo durante todo el lanzamiento del conjuro. Si es un objeto mágico u otro objeto imbuido de magia, averiguas sus propiedades y cómo usarlas, si requiere sintonización para usarse y cuántas cargas tiene, si tiene alguna. Averiguas si hay conjuros que afecten al objeto y cuáles son. Si el objeto fue creado por un conjuro, averiguas qué conjuro lo creó.\n\nSi en cambio tocas a una criatura durante todo el lanzamiento, averiguas qué conjuros la están afectando en ese momento, si hay alguno.",
    ],
  },
  "illusory-script": {
    material: [
      "uma tinta à base de chumbo que valha pelo menos 10 PO, consumida pela magia",
      "una tinta a base de plomo que valga al menos 10 PO, que el conjuro consume",
    ],
    text: [
      "Você escreve em pergaminho, papel ou outro material próprio para escrita e o imbui com uma poderosa ilusão que dura enquanto a magia durar.\n\nPara você e para as criaturas que designar ao conjurar a magia, a escrita parece normal, com a sua letra, e transmite o sentido que você quis dar quando escreveu o texto. Para todos os outros, a escrita parece feita em um alfabeto desconhecido ou mágico, ilegível. Se preferir, você pode fazer a escrita parecer uma mensagem completamente diferente, com outra letra e em outro idioma, desde que seja um idioma que você conheça.\n\nSe a magia for dissipada, o texto original e a ilusão desaparecem. Uma criatura com visão verdadeira consegue ler a mensagem oculta.",
      "Escribes en pergamino, papel u otro material adecuado para escribir y lo imbuyes con una potente ilusión que dura mientras dure el conjuro.\n\nPara ti y para las criaturas que designes al lanzar el conjuro, la escritura parece normal, con tu letra, y transmite el significado que querías cuando escribiste el texto. Para todos los demás, la escritura parece hecha en un alfabeto desconocido o mágico, ininteligible. Como alternativa, puedes hacer que la escritura parezca un mensaje completamente distinto, con otra letra y en otro idioma, aunque debe ser un idioma que conozcas.\n\nSi se disipa el conjuro, el texto original y la ilusión desaparecen. Una criatura con visión verdadera puede leer el mensaje oculto.",
    ],
  },
  imprisonment: {
    material: [
      "uma representação em velino ou uma estatueta esculpida à semelhança do alvo, e um componente especial que varia conforme a versão da magia que você escolher, valendo pelo menos 500 PO por Dado de Vida do alvo",
      "una representación en vitela o una estatuilla tallada a semejanza del objetivo, y un componente especial que varía según la versión del conjuro que elijas, con un valor de al menos 500 PO por cada Dado de Golpe del objetivo",
    ],
    text: [
      "Você cria uma prisão mágica para deter uma criatura que possa ver dentro do alcance. O alvo deve passar em um teste de resistência de Sabedoria ou ser aprisionado pela magia; se passar, fica imune a esta magia caso você a conjure de novo. Enquanto estiver afetada pela magia, a criatura não precisa respirar, comer nem beber, e não envelhece. Magias de adivinhação não conseguem localizar nem perceber o alvo.\n\nQuando conjura a magia, você escolhe uma das seguintes formas de aprisionamento.\n\n**Sepultamento.** O alvo é sepultado muito abaixo da terra em uma esfera de energia mágica com o tamanho justo para contê-lo. Nada atravessa a esfera, e nenhuma criatura pode se teletransportar ou usar viagem planar para entrar ou sair dela. O componente especial desta versão da magia é um pequeno orbe de mithral.\n\n**Acorrentamento.** Correntes pesadas, firmemente presas ao chão, seguram o alvo no lugar. O alvo fica contido até a magia acabar, e até lá não pode se mover nem ser movido de forma nenhuma. O componente especial desta versão da magia é uma corrente fina de metal precioso.\n\n**Prisão Protegida.** A magia transporta o alvo para um semiplano minúsculo, protegido contra teletransporte e viagem planar. O semiplano pode ser um labirinto, uma jaula, uma torre ou qualquer estrutura ou área confinada parecida, à sua escolha. O componente especial desta versão da magia é uma representação em miniatura da prisão, feita de jade.\n\n**Contenção Mínima.** O alvo encolhe até 1 polegada de altura e é aprisionado dentro de uma pedra preciosa ou objeto semelhante. A luz atravessa a pedra normalmente (o alvo vê para fora, e outras criaturas veem para dentro), mas nada mais passa, nem por teletransporte ou viagem planar. A pedra não pode ser cortada nem quebrada enquanto a magia estiver em efeito. O componente especial desta versão da magia é uma pedra preciosa grande e transparente, como um coríndon, um diamante ou um rubi.\n\n**Torpor.** O alvo adormece e não pode ser acordado. O componente especial desta versão da magia consiste em ervas soporíferas raras.\n\n**Encerrar a Magia.** Durante a conjuração, em qualquer das versões, você pode especificar uma condição que fará a magia acabar e libertará o alvo. A condição pode ser tão específica ou elaborada quanto você quiser, mas o mestre precisa concordar que ela é razoável e que há chance de acontecer. As condições podem se basear no nome, na identidade ou na divindade de uma criatura, mas, fora isso, devem se basear em ações ou qualidades observáveis, e não em coisas intangíveis como nível, classe ou pontos de vida.\n\nDissipar Magia só consegue encerrar a magia se for conjurada como uma magia de 9º círculo, tendo como alvo a prisão ou o componente especial usado para criá-la.\n\nCada componente especial só pode ser usado para criar uma prisão por vez. Se você conjurar a magia de novo com o mesmo componente, o alvo da primeira conjuração é libertado imediatamente.",
      "Creas una atadura mágica para retener a una criatura que puedas ver dentro del alcance. El objetivo debe superar una tirada de salvación de Sabiduría o quedar atado por el conjuro; si la supera, es inmune a este conjuro si lo lanzas de nuevo. Mientras esté afectada por este conjuro, la criatura no necesita respirar, comer ni beber, y no envejece. Los conjuros de adivinación no pueden localizar ni percibir al objetivo.\n\nAl lanzar el conjuro, eliges una de las siguientes formas de encarcelamiento.\n\n**Entierro.** El objetivo queda sepultado a gran profundidad bajo tierra en una esfera de fuerza mágica del tamaño justo para contenerlo. Nada puede atravesar la esfera, ni ninguna criatura puede teletransportarse o usar el viaje planar para entrar o salir de ella. El componente especial de esta versión del conjuro es un pequeño orbe de mithral.\n\n**Encadenamiento.** Unas pesadas cadenas, firmemente ancladas al suelo, sujetan al objetivo en su sitio. El objetivo queda apresado hasta que el conjuro termine, y hasta entonces no puede moverse ni ser movido por ningún medio. El componente especial de esta versión del conjuro es una fina cadena de metal precioso.\n\n**Prisión protegida.** El conjuro transporta al objetivo a un semiplano diminuto protegido contra el teletransporte y el viaje planar. El semiplano puede ser un laberinto, una jaula, una torre o cualquier estructura o área cerrada similar que elijas. El componente especial de esta versión del conjuro es una representación en miniatura de la prisión hecha de jade.\n\n**Contención mínima.** El objetivo encoge hasta 1 pulgada de altura y queda preso dentro de una piedra preciosa u objeto similar. La luz atraviesa la piedra con normalidad (el objetivo puede ver hacia fuera y otras criaturas pueden ver hacia dentro), pero nada más puede pasar, ni siquiera mediante teletransporte o viaje planar. La piedra no se puede cortar ni romper mientras el conjuro siga en efecto. El componente especial de esta versión del conjuro es una piedra preciosa grande y transparente, como un corindón, un diamante o un rubí.\n\n**Sopor.** El objetivo se queda dormido y no se le puede despertar. El componente especial de esta versión del conjuro consiste en hierbas soporíferas poco comunes.\n\n**Poner fin al conjuro.** Durante el lanzamiento, en cualquiera de sus versiones, puedes especificar una condición que hará que el conjuro termine y libere al objetivo. La condición puede ser tan específica o elaborada como quieras, pero el DJ debe estar de acuerdo en que es razonable y tiene posibilidades de cumplirse. Las condiciones pueden basarse en el nombre, la identidad o la deidad de una criatura, pero por lo demás deben basarse en acciones o cualidades observables, y no en cosas intangibles como el nivel, la clase o los puntos de golpe.\n\nDisipar magia solo puede poner fin al conjuro si se lanza como un conjuro de nivel 9, teniendo como objetivo la prisión o el componente especial usado para crearla.\n\nCada componente especial solo se puede usar para crear una prisión a la vez. Si vuelves a lanzar el conjuro con el mismo componente, el objetivo del primer lanzamiento queda libre de inmediato.",
    ],
  },
  "incendiary-cloud": {
    text: [
      "Uma nuvem rodopiante de fumaça, riscada por brasas incandescentes, surge em uma esfera de 20 ft de raio centrada em um ponto dentro do alcance. A nuvem contorna cantos e é totalmente encoberta. Ela permanece enquanto a magia durar ou até que um vento moderado ou mais forte (pelo menos 10 milhas por hora) a disperse.\n\nQuando a nuvem aparece, cada criatura dentro dela deve fazer um teste de resistência de Destreza. Quem falha sofre 10d8 de dano de fogo; quem passa sofre metade. Uma criatura também deve fazer esse teste quando entra na área da magia pela primeira vez em um turno ou termina o turno dela ali.\n\nA nuvem se move 10 ft para longe de você, em linha reta, na direção que você escolher no começo de cada um dos seus turnos.",
      "Una nube arremolinada de humo, salpicada de ascuas candentes, aparece en una esfera de 20 ft de radio centrada en un punto dentro del alcance. La nube dobla las esquinas y está muy oscurecida. Permanece mientras dure el conjuro o hasta que un viento moderado o más fuerte (al menos 10 millas por hora) la disperse.\n\nCuando la nube aparece, cada criatura en ella debe hacer una tirada de salvación de Destreza. Si falla, sufre 10d8 de daño de fuego; si la supera, la mitad. Una criatura también debe hacer esta tirada cuando entra en el área del conjuro por primera vez en un turno o termina su turno en ella.\n\nLa nube se mueve 10 ft alejándose de ti en línea recta, en la dirección que elijas al comienzo de cada uno de tus turnos.",
    ],
  },
  "inflict-wounds": {
    text: [
      "Faça um ataque corpo a corpo com magia contra uma criatura que você possa alcançar. Se acertar, o alvo sofre 3d10 de dano necrótico.",
      "Haz un ataque de conjuro cuerpo a cuerpo contra una criatura a tu alcance. Si impactas, el objetivo sufre 3d10 de daño necrótico.",
    ],
    higher: [
      "Quando você conjura esta magia usando um espaço de 2º círculo ou superior, o dano aumenta em 1d10 para cada círculo acima do 1º.",
      "Cuando lanzas este conjuro con un espacio de nivel 2 o superior, el daño aumenta en 1d10 por cada nivel por encima del 1.",
    ],
  },
  "insect-plague": {
    material: ["alguns grãos de açúcar, alguns grãos de cereal e um pouco de gordura", "unos granos de azúcar, unos granos de cereal y un poco de grasa"],
    text: [
      "Um enxame de gafanhotos que mordem preenche uma esfera de 20 ft de raio centrada em um ponto que você escolher dentro do alcance. A esfera contorna cantos. Ela permanece enquanto a magia durar, e a área dela é parcialmente encoberta. A área da esfera é terreno difícil.\n\nQuando a área aparece, cada criatura nela deve fazer um teste de resistência de Constituição. Quem falha sofre 4d10 de dano perfurante; quem passa sofre metade. Uma criatura também deve fazer esse teste quando entra na área da magia pela primeira vez em um turno ou termina o turno dela ali.",
      "Un enjambre de langostas que muerden llena una esfera de 20 ft de radio centrada en un punto que elijas dentro del alcance. La esfera dobla las esquinas. Permanece mientras dure el conjuro, y su área está ligeramente oscurecida. El área de la esfera es terreno difícil.\n\nCuando aparece el área, cada criatura en ella debe hacer una tirada de salvación de Constitución. Si falla, sufre 4d10 de daño perforante; si la supera, la mitad. Una criatura también debe hacer esta tirada cuando entra en el área del conjuro por primera vez en un turno o termina su turno en ella.",
    ],
    higher: [
      "Quando você conjura esta magia usando um espaço de 6º círculo ou superior, o dano aumenta em 1d10 para cada círculo acima do 5º.",
      "Cuando lanzas este conjuro con un espacio de nivel 6 o superior, el daño aumenta en 1d10 por cada nivel por encima del 5.",
    ],
  },
  "instant-summons": {
    material: ["uma safira que valha 1.000 PO", "un zafiro que valga 1.000 PO"],
    text: [
      "Você toca um objeto que pese 10 libras ou menos e cuja maior dimensão seja de 6 ft ou menos. A magia deixa uma marca invisível na superfície dele e grava, de forma invisível, o nome do item na safira que você usa como componente material. Cada vez que conjurar esta magia, você precisa usar uma safira diferente.\n\nA qualquer momento depois disso, você pode usar a sua ação para falar o nome do item e esmagar a safira. O item aparece na hora na sua mão, não importa a distância física ou planar, e a magia acaba.\n\nSe outra criatura estiver segurando ou carregando o item, esmagar a safira não o transporta até você; em vez disso, você descobre quem é a criatura que está com o objeto e, por alto, onde ela está naquele momento.\n\nDissipar Magia ou um efeito semelhante aplicado com sucesso na safira encerra o efeito desta magia.",
      "Tocas un objeto que pese 10 libras o menos y cuya dimensión más larga sea de 6 ft o menos. El conjuro deja una marca invisible en su superficie e inscribe de forma invisible el nombre del objeto en el zafiro que usas como componente material. Cada vez que lances este conjuro, debes usar un zafiro distinto.\n\nEn cualquier momento posterior, puedes usar tu acción para pronunciar el nombre del objeto y aplastar el zafiro. El objeto aparece al instante en tu mano sin importar las distancias físicas o planares, y el conjuro termina.\n\nSi otra criatura sostiene o lleva el objeto, aplastar el zafiro no lo transporta hasta ti; en su lugar, averiguas quién es la criatura que lo posee y, aproximadamente, dónde se encuentra en ese momento.\n\nDisipar magia o un efecto similar aplicado con éxito sobre el zafiro pone fin al efecto de este conjuro.",
    ],
  },
  invisibility: {
    material: ["um cílio envolto em goma arábica", "una pestaña envuelta en goma arábiga"],
    text: [
      "Uma criatura que você tocar fica invisível até a magia acabar. Tudo o que o alvo estiver vestindo ou carregando fica invisível enquanto estiver com ele. A magia acaba para um alvo que atacar ou conjurar uma magia.",
      "Una criatura que toques se vuelve invisible hasta que el conjuro termine. Todo lo que el objetivo lleve puesto o encima es invisible mientras lo tenga consigo. El conjuro termina para un objetivo que ataque o lance un conjuro.",
    ],
    higher: [
      "Quando você conjura esta magia usando um espaço de 3º círculo ou superior, pode escolher uma criatura a mais como alvo para cada círculo acima do 2º.",
      "Cuando lanzas este conjuro con un espacio de nivel 3 o superior, puedes elegir como objetivo una criatura más por cada nivel por encima del 2.",
    ],
  },
  "irresistible-dance": {
    text: [
      "Escolha uma criatura que você possa ver dentro do alcance. O alvo começa uma dança cômica sem sair do lugar: arrasta os pés, sapateia e faz piruetas enquanto a magia durar. Criaturas que não podem ser enfeitiçadas são imunes a esta magia.\n\nUma criatura dançando precisa usar todo o deslocamento dela para dançar sem sair do espaço que ocupa e tem desvantagem em testes de resistência de Destreza e jogadas de ataque. Enquanto o alvo estiver afetado por esta magia, outras criaturas têm vantagem nas jogadas de ataque contra ele.\n\nCom uma ação, uma criatura dançando faz um teste de resistência de Sabedoria para recuperar o controle de si. Se passar, a magia acaba.",
      "Elige una criatura que puedas ver dentro del alcance. El objetivo empieza un baile cómico sin moverse del sitio: arrastra los pies, zapatea y hace cabriolas mientras dure el conjuro. Las criaturas que no pueden ser hechizadas son inmunes a este conjuro.\n\nUna criatura que baila debe usar todo su movimiento para bailar sin salir de su espacio y tiene desventaja en las tiradas de salvación de Destreza y en las tiradas de ataque. Mientras el objetivo esté afectado por este conjuro, las demás criaturas tienen ventaja en las tiradas de ataque contra él.\n\nCon una acción, una criatura que baila hace una tirada de salvación de Sabiduría para recuperar el control de sí misma. Si la supera, el conjuro termina.",
    ],
  },
  jump: {
    material: ["uma pata traseira de gafanhoto", "una pata trasera de saltamontes"],
    text: [
      "Você toca uma criatura. A distância de salto da criatura é triplicada até a magia acabar.",
      "Tocas a una criatura. La distancia de salto de la criatura se triplica hasta que el conjuro termine.",
    ],
  },
  knock: {
    text: [
      "Escolha um objeto que você possa ver dentro do alcance. O objeto pode ser uma porta, uma caixa, um baú, um par de algemas, um cadeado ou outro objeto que tenha um meio comum ou mágico de impedir o acesso.\n\nUm alvo mantido fechado por uma fechadura comum, ou que esteja emperrado ou travado com uma barra, é destrancado, desemperrado ou destravado. Se o objeto tiver várias fechaduras, só uma delas é destrancada.\n\nSe você escolher um alvo mantido fechado por Tranca Arcana, essa magia fica suprimida por 10 minutos, durante os quais o alvo pode ser aberto e fechado normalmente.\n\nQuando você conjura a magia, uma batida forte, audível a até 300 ft de distância, sai do objeto alvo.",
      "Elige un objeto que puedas ver dentro del alcance. El objeto puede ser una puerta, una caja, un cofre, unos grilletes, un candado u otro objeto que tenga un medio mundano o mágico que impida el acceso.\n\nUn objetivo que se mantenga cerrado con una cerradura mundana, o que esté atascado o atrancado, queda abierto, desatascado o desatrancado. Si el objeto tiene varias cerraduras, solo se abre una de ellas.\n\nSi eliges un objetivo que se mantiene cerrado con Cerradura arcana, ese conjuro queda suprimido durante 10 minutos, en los que el objetivo se puede abrir y cerrar con normalidad.\n\nAl lanzar el conjuro, del objeto elegido sale un fuerte golpe, audible a una distancia de hasta 300 ft.",
    ],
  },
  "legend-lore": {
    material: [
      "incenso que valha pelo menos 250 PO, consumido pela magia, e quatro tiras de marfim que valham pelo menos 50 PO cada",
      "incienso que valga al menos 250 PO, que el conjuro consume, y cuatro tiras de marfil que valgan al menos 50 PO cada una",
    ],
    text: [
      "Diga o nome de uma pessoa, um lugar ou um objeto, ou descreva-o. A magia traz à sua mente um breve resumo do conhecimento importante sobre aquilo que você nomeou. O conhecimento pode ser de histórias atuais, contos esquecidos ou até segredos que nunca foram muito conhecidos. Se aquilo que você nomeou não tiver importância lendária, você não obtém informação nenhuma. Quanto mais informação você já tiver sobre o assunto, mais precisa e detalhada é a informação que recebe.\n\nA informação que você obtém é verdadeira, mas pode vir em linguagem figurada. Por exemplo, se você tiver em mãos um misterioso machado mágico, a magia pode revelar o seguinte: “Ai do malfeitor cuja mão tocar o machado, pois até o cabo corta a mão dos maus. Somente um verdadeiro Filho da Pedra, amante e amado de Moradin, pode despertar os verdadeiros poderes do machado, e somente com a palavra sagrada Rudnogg nos lábios.”",
      "Nombra o describe a una persona, un lugar o un objeto. El conjuro trae a tu mente un breve resumen del saber relevante sobre aquello que nombraste. Ese saber puede consistir en relatos actuales, historias olvidadas o incluso secretos que nunca se han conocido ampliamente. Si lo que nombraste no tiene importancia legendaria, no obtienes ninguna información. Cuanta más información tengas ya sobre el asunto, más precisa y detallada será la que recibas.\n\nLa información que obtienes es veraz, pero puede venir expresada en lenguaje figurado. Por ejemplo, si tienes a mano una misteriosa hacha mágica, el conjuro podría revelar esto: «Ay del malhechor cuya mano toque el hacha, pues hasta el mango corta la mano de los malvados. Solo un verdadero Hijo de la Piedra, amante y amado de Moradin, puede despertar los verdaderos poderes del hacha, y solo con la palabra sagrada Rudnogg en los labios».",
    ],
  },
  "lesser-restoration": {
    text: [
      "Você toca uma criatura e pode encerrar uma doença ou uma condição que a aflige. A condição pode ser cego, surdo, paralisado ou envenenado.",
      "Tocas a una criatura y puedes poner fin a una enfermedad o a un estado que la aflige. El estado puede ser cegado, ensordecido, paralizado o envenenado.",
    ],
  },
  levitate: {
    material: [
      "uma pequena alça de couro ou um pedaço de arame de ouro dobrado em forma de taça, com uma haste longa em uma das pontas",
      "un pequeño lazo de cuero o un trozo de alambre de oro doblado en forma de copa, con un mango largo en un extremo",
    ],
    text: [
      "Uma criatura ou objeto à sua escolha que você possa ver dentro do alcance sobe na vertical, até 20 ft, e fica suspenso ali enquanto a magia durar. A magia consegue levitar um alvo que pese até 500 libras. Uma criatura não voluntária que passar em um teste de resistência de Constituição não é afetada.\n\nO alvo só consegue se mover empurrando ou puxando um objeto ou superfície fixos ao alcance dele (como uma parede ou um teto), o que permite que se mova como se estivesse escalando. Você pode mudar a altitude do alvo em até 20 ft, para cima ou para baixo, no seu turno. Se você for o alvo, pode subir ou descer como parte do seu movimento. Caso contrário, pode usar a sua ação para mover o alvo, que precisa permanecer dentro do alcance da magia.\n\nQuando a magia acaba, o alvo flutua suavemente até o chão se ainda estiver no ar.",
      "Una criatura u objeto de tu elección que puedas ver dentro del alcance se eleva en vertical, hasta 20 ft, y permanece suspendido ahí mientras dure el conjuro. El conjuro puede hacer levitar un objetivo que pese hasta 500 libras. Una criatura no voluntaria que supere una tirada de salvación de Constitución no se ve afectada.\n\nEl objetivo solo puede moverse empujando o tirando de un objeto o superficie fijos a su alcance (como una pared o un techo), lo que le permite moverse como si estuviera trepando. Puedes cambiar la altitud del objetivo hasta 20 ft, hacia arriba o hacia abajo, en tu turno. Si tú eres el objetivo, puedes subir o bajar como parte de tu movimiento. En caso contrario, puedes usar tu acción para mover al objetivo, que debe permanecer dentro del alcance del conjuro.\n\nCuando el conjuro termina, el objetivo desciende flotando suavemente hasta el suelo si sigue en el aire.",
    ],
  },
  light: {
    material: ["um vaga-lume ou musgo fosforescente", "una luciérnaga o musgo fosforescente"],
    text: [
      "Você toca um objeto que não tenha mais de 10 ft em nenhuma dimensão. Até a magia acabar, o objeto emite luz plena em um raio de 20 ft e penumbra por mais 20 ft. A luz pode ter a cor que você quiser. Cobrir o objeto por completo com algo opaco bloqueia a luz. A magia acaba se você a conjurar de novo ou a dispensar com uma ação.\n\nSe o alvo for um objeto segurado ou vestido por uma criatura hostil, ela deve passar em um teste de resistência de Destreza para evitar a magia.",
      "Tocas un objeto que no mida más de 10 ft en ninguna dimensión. Hasta que el conjuro termine, el objeto emite luz brillante en un radio de 20 ft y luz tenue 20 ft más allá. La luz puede ser del color que quieras. Cubrir por completo el objeto con algo opaco bloquea la luz. El conjuro termina si lo lanzas de nuevo o le pones fin con una acción.\n\nSi eliges un objeto que sostiene o lleva puesto una criatura hostil, esa criatura debe superar una tirada de salvación de Destreza para evitar el conjuro.",
    ],
  },
  "locate-animals-or-plants": {
    material: ["um pouco de pelo de um cão farejador", "un poco de pelo de un sabueso"],
    text: [
      "Descreva ou diga o nome de um tipo específico de fera ou planta. Concentrando-se na voz da natureza ao seu redor, você descobre a direção e a distância até a criatura ou planta mais próxima desse tipo em um raio de 5 milhas, se houver alguma.",
      "Describe o nombra un tipo concreto de bestia o planta. Concentrándote en la voz de la naturaleza que te rodea, averiguas la dirección y la distancia hasta la criatura o planta de ese tipo más cercana en un radio de 5 millas, si hay alguna.",
    ],
  },
  "locate-creature": {
    material: ["um pouco de pelo de um cão farejador", "un poco de pelo de un sabueso"],
    text: [
      "Descreva ou diga o nome de uma criatura que seja familiar para você. Você sente a direção em que ela está, desde que ela esteja a até 1.000 ft de você. Se a criatura estiver se movendo, você sabe a direção do movimento dela.\n\nA magia pode localizar uma criatura específica que você conheça ou a criatura mais próxima de um tipo específico (como um humano ou um unicórnio), desde que você já tenha visto uma criatura dessas de perto (a até 30 ft) pelo menos uma vez. Se a criatura que você descreveu ou nomeou estiver em outra forma, como sob o efeito de uma magia Metamorfose, esta magia não a localiza.\n\nEsta magia não consegue localizar uma criatura se água corrente com pelo menos 10 ft de largura bloquear o caminho direto entre você e ela.",
      "Describe o nombra una criatura que te sea familiar. Percibes la dirección en la que se encuentra, siempre que esté a 1.000 ft o menos de ti. Si la criatura se está moviendo, sabes en qué dirección se mueve.\n\nEl conjuro puede localizar a una criatura concreta que conozcas o a la criatura más cercana de un tipo concreto (como un humano o un unicornio), siempre que hayas visto de cerca (a 30 ft o menos) a una criatura así al menos una vez. Si la criatura que describiste o nombraste está bajo otra forma, por ejemplo por los efectos de un conjuro Polimorfar, este conjuro no la localiza.\n\nEste conjuro no puede localizar a una criatura si una corriente de agua de al menos 10 ft de ancho bloquea el camino directo entre tú y la criatura.",
    ],
  },
  "locate-object": {
    material: ["um graveto bifurcado", "una ramita ahorquillada"],
    text: [
      "Descreva ou diga o nome de um objeto que seja familiar para você. Você sente a direção em que ele está, desde que ele esteja a até 1.000 ft de você. Se o objeto estiver em movimento, você sabe a direção do movimento dele.\n\nA magia pode localizar um objeto específico que você conheça, desde que você já o tenha visto de perto (a até 30 ft) pelo menos uma vez. Se preferir, a magia pode localizar o objeto mais próximo de um tipo em particular, como um certo tipo de roupa, joia, móvel, ferramenta ou arma.\n\nEsta magia não consegue localizar um objeto se qualquer espessura de chumbo, mesmo uma folha fina, bloquear o caminho direto entre você e o objeto.",
      "Describe o nombra un objeto que te sea familiar. Percibes la dirección en la que se encuentra, siempre que esté a 1.000 ft o menos de ti. Si el objeto está en movimiento, sabes en qué dirección se mueve.\n\nEl conjuro puede localizar un objeto concreto que conozcas, siempre que lo hayas visto de cerca (a 30 ft o menos) al menos una vez. Como alternativa, el conjuro puede localizar el objeto más cercano de un tipo en particular, como cierto tipo de prenda, joya, mueble, herramienta o arma.\n\nEste conjuro no puede localizar un objeto si cualquier grosor de plomo, aunque sea una lámina fina, bloquea el camino directo entre tú y el objeto.",
    ],
  },
  longstrider: {
    material: ["uma pitada de terra", "una pizca de tierra"],
    text: [
      "Você toca uma criatura. O deslocamento do alvo aumenta em 10 ft até a magia acabar.",
      "Tocas a una criatura. La velocidad del objetivo aumenta en 10 ft hasta que el conjuro termine.",
    ],
    higher: [
      "Quando você conjura esta magia usando um espaço de 2º círculo ou superior, pode escolher uma criatura a mais como alvo para cada círculo acima do 1º.",
      "Cuando lanzas este conjuro con un espacio de nivel 2 o superior, puedes elegir como objetivo una criatura más por cada nivel por encima del 1.",
    ],
  },
  "mage-armor": {
    material: ["um pedaço de couro curtido", "un trozo de cuero curtido"],
    text: [
      "Você toca uma criatura voluntária que não esteja usando armadura, e uma força mágica protetora a envolve até a magia acabar. A CA base do alvo passa a ser 13 + o modificador de Destreza dele. A magia acaba se o alvo vestir uma armadura ou se você a dispensar com uma ação.",
      "Tocas a una criatura voluntaria que no lleve armadura, y una fuerza mágica protectora la envuelve hasta que el conjuro termine. La CA base del objetivo pasa a ser 13 + su modificador por Destreza. El conjuro termina si el objetivo se pone una armadura o si le pones fin con una acción.",
    ],
  },
  "mage-hand": {
    text: [
      "Uma mão espectral e flutuante aparece em um ponto que você escolher dentro do alcance. A mão permanece enquanto a magia durar ou até você dispensá-la com uma ação. A mão desaparece se ficar a mais de 30 ft de você ou se você conjurar esta magia de novo.\n\nVocê pode usar a sua ação para controlar a mão. Pode usá-la para manipular um objeto, abrir uma porta ou um recipiente destrancado, guardar ou pegar um item em um recipiente aberto, ou despejar o conteúdo de um frasco. Você pode mover a mão até 30 ft cada vez que a usar.\n\nA mão não pode atacar, ativar itens mágicos nem carregar mais de 10 libras.",
      "Una mano espectral y flotante aparece en un punto que elijas dentro del alcance. La mano permanece mientras dure el conjuro o hasta que le pongas fin con una acción. La mano se desvanece si en algún momento está a más de 30 ft de ti o si lanzas este conjuro de nuevo.\n\nPuedes usar tu acción para controlar la mano. Puedes usarla para manipular un objeto, abrir una puerta o un recipiente sin llave, guardar o sacar un objeto de un recipiente abierto, o verter el contenido de un vial. Puedes mover la mano hasta 30 ft cada vez que la uses.\n\nLa mano no puede atacar, activar objetos mágicos ni cargar más de 10 libras.",
    ],
  },
  "magic-circle": {
    material: [
      "água benta ou pó de prata e ferro que valha pelo menos 100 PO, consumidos pela magia",
      "agua bendita o polvo de plata y hierro que valga al menos 100 PO, que el conjuro consume",
    ],
    text: [
      "Você cria um cilindro de energia mágica de 10 ft de raio e 20 ft de altura, centrado em um ponto no chão que você possa ver dentro do alcance. Runas brilhantes aparecem onde o cilindro cruza o piso ou outra superfície.\n\nEscolha um ou mais dos seguintes tipos de criatura: celestiais, elementais, fadas, corruptores ou mortos-vivos. O círculo afeta uma criatura do tipo escolhido das seguintes formas:\n* A criatura não pode entrar voluntariamente no cilindro por meios não mágicos. Se tentar usar teletransporte ou viagem entre planos para isso, ela precisa primeiro passar em um teste de resistência de Carisma.\n* A criatura tem desvantagem em jogadas de ataque contra alvos dentro do cilindro.\n* Alvos dentro do cilindro não podem ser enfeitiçados, amedrontados nem possuídos pela criatura.\n\nAo conjurar esta magia, você pode fazer a magia funcionar no sentido inverso, impedindo que uma criatura do tipo especificado saia do cilindro e protegendo os alvos do lado de fora.",
      "Creas un cilindro de energía mágica de 10 ft de radio y 20 ft de altura, centrado en un punto del suelo que puedas ver dentro del alcance. Aparecen runas brillantes allí donde el cilindro corta el suelo u otra superficie.\n\nElige uno o más de los siguientes tipos de criatura: celestiales, elementales, feéricos, infernales o muertos vivientes. El círculo afecta a una criatura del tipo elegido de las siguientes maneras:\n* La criatura no puede entrar voluntariamente en el cilindro por medios no mágicos. Si intenta usar el teletransporte o el viaje entre planos para hacerlo, primero debe superar una tirada de salvación de Carisma.\n* La criatura tiene desventaja en las tiradas de ataque contra objetivos dentro del cilindro.\n* Los objetivos dentro del cilindro no pueden ser hechizados, asustados ni poseídos por la criatura.\n\nAl lanzar este conjuro, puedes hacer que su magia actúe en sentido inverso, impidiendo que una criatura del tipo especificado salga del cilindro y protegiendo a los objetivos que estén fuera.",
    ],
    higher: [
      "Quando você conjura esta magia usando um espaço de 4º círculo ou superior, a duração aumenta em 1 hora para cada círculo acima do 3º.",
      "Cuando lanzas este conjuro con un espacio de nivel 4 o superior, la duración aumenta en 1 hora por cada nivel por encima del 3.",
    ],
  },
  "magic-jar": {
    material: [
      "uma gema, cristal, relicário ou outro recipiente ornamental que valha pelo menos 500 PO",
      "una gema, cristal, relicario u otro recipiente ornamental que valga al menos 500 PO",
    ],
    text: [
      "Seu corpo cai em um estado catatônico enquanto a sua alma sai dele e entra no recipiente que você usou como componente material da magia. Enquanto a sua alma habita o recipiente, você percebe os arredores como se estivesse no espaço do recipiente. Você não pode se mover nem usar reações. A única ação que pode realizar é projetar a sua alma até 100 ft para fora do recipiente, seja para voltar ao seu corpo vivo (encerrando a magia), seja para tentar possuir o corpo de um humanoide.\n\nVocê pode tentar possuir qualquer humanoide que possa ver a até 100 ft de você (criaturas protegidas por uma magia Proteção contra o Bem e o Mal ou Círculo Mágico não podem ser possuídas). O alvo deve fazer um teste de resistência de Carisma. Se falhar, a sua alma entra no corpo do alvo, e a alma do alvo fica presa no recipiente. Se passar, o alvo resiste à sua tentativa de possuí-lo, e você não pode tentar possuí-lo de novo por 24 horas.\n\nAo possuir o corpo de uma criatura, você o controla. Suas estatísticas de jogo são substituídas pelas da criatura, mas você mantém a sua tendência e os seus valores de Inteligência, Sabedoria e Carisma. Você mantém o benefício das características da sua própria classe. Se o alvo tiver níveis de classe, você não pode usar nenhuma das características de classe dele.\n\nEnquanto isso, a alma da criatura possuída percebe tudo de dentro do recipiente com os próprios sentidos, mas não pode se mover nem realizar ações.\n\nEnquanto possui um corpo, você pode usar a sua ação para voltar do corpo hospedeiro para o recipiente, se ele estiver a até 100 ft de você, devolvendo a alma da criatura hospedeira ao corpo dela. Se o corpo hospedeiro morrer enquanto você estiver nele, a criatura morre, e você precisa fazer um teste de resistência de Carisma contra a CD de resistência das suas próprias magias. Se passar, você volta para o recipiente, se ele estiver a até 100 ft de você. Caso contrário, você morre.\n\nSe o recipiente for destruído ou a magia acabar, a sua alma volta imediatamente para o seu corpo. Se o seu corpo estiver a mais de 100 ft de você, ou se estiver morto quando você tentar voltar para ele, você morre. Se a alma de outra criatura estiver no recipiente quando ele for destruído, a alma volta para o corpo dela se o corpo estiver vivo e a até 100 ft. Caso contrário, essa criatura morre.\n\nQuando a magia acaba, o recipiente é destruído.",
      "Tu cuerpo cae en un estado catatónico mientras tu alma lo abandona y entra en el recipiente que usaste como componente material del conjuro. Mientras tu alma habita el recipiente, percibes tu entorno como si estuvieras en el espacio del recipiente. No puedes moverte ni usar reacciones. La única acción que puedes realizar es proyectar tu alma hasta 100 ft fuera del recipiente, ya sea para volver a tu cuerpo vivo (lo que pone fin al conjuro) o para intentar poseer el cuerpo de un humanoide.\n\nPuedes intentar poseer a cualquier humanoide que puedas ver a 100 ft o menos de ti (no se puede poseer a las criaturas protegidas por un conjuro Protección contra el bien y el mal o Círculo mágico). El objetivo debe hacer una tirada de salvación de Carisma. Si falla, tu alma pasa al cuerpo del objetivo, y el alma del objetivo queda atrapada en el recipiente. Si la supera, el objetivo resiste tu intento de poseerlo, y no puedes intentar poseerlo de nuevo durante 24 horas.\n\nCuando posees el cuerpo de una criatura, lo controlas. Tus estadísticas de juego se sustituyen por las de la criatura, aunque conservas tu alineamiento y tus puntuaciones de Inteligencia, Sabiduría y Carisma. Conservas el beneficio de los rasgos de tu propia clase. Si el objetivo tiene niveles de clase, no puedes usar ninguno de sus rasgos de clase.\n\nMientras tanto, el alma de la criatura poseída puede percibir desde el recipiente con sus propios sentidos, pero no puede moverse ni realizar acciones.\n\nMientras posees un cuerpo, puedes usar tu acción para volver del cuerpo anfitrión al recipiente, si está a 100 ft o menos de ti, devolviendo el alma de la criatura anfitriona a su cuerpo. Si el cuerpo anfitrión muere mientras estás en él, la criatura muere, y debes hacer una tirada de salvación de Carisma contra la CD de salvación de tus propios conjuros. Si la superas, vuelves al recipiente, si está a 100 ft o menos de ti. En caso contrario, mueres.\n\nSi el recipiente es destruido o el conjuro termina, tu alma vuelve de inmediato a tu cuerpo. Si tu cuerpo está a más de 100 ft de ti, o si está muerto cuando intentas volver a él, mueres. Si el alma de otra criatura está en el recipiente cuando este es destruido, el alma vuelve a su cuerpo si el cuerpo está vivo y a 100 ft o menos. En caso contrario, esa criatura muere.\n\nCuando el conjuro termina, el recipiente es destruido.",
    ],
  },
  "magic-mouth": {
    material: [
      "um pedacinho de favo de mel e pó de jade que valha pelo menos 10 PO, consumidos pela magia",
      "un trocito de panal y polvo de jade que valga al menos 10 PO, que el conjuro consume",
    ],
    text: [
      "Você implanta uma mensagem em um objeto dentro do alcance, mensagem que é dita quando uma condição de gatilho acontece. Escolha um objeto que você possa ver e que não esteja sendo vestido ou carregado por outra criatura. Depois, fale a mensagem, que deve ter 25 palavras ou menos, embora possa ser dita ao longo de até 10 minutos. Por fim, determine a circunstância que vai disparar a magia para entregar a sua mensagem.\n\nQuando essa circunstância acontece, uma boca mágica aparece no objeto e recita a mensagem com a sua voz e no mesmo volume em que você falou. Se o objeto escolhido tiver uma boca ou algo que pareça uma boca (por exemplo, a boca de uma estátua), a boca mágica aparece ali, de modo que as palavras parecem sair da boca do objeto. Ao conjurar esta magia, você pode fazer a magia acabar depois de entregar a mensagem, ou ela pode permanecer e repetir a mensagem sempre que o gatilho ocorrer.\n\nA circunstância de gatilho pode ser tão geral ou detalhada quanto você quiser, mas precisa se basear em condições visuais ou audíveis que aconteçam a até 30 ft do objeto. Por exemplo, você pode mandar a boca falar quando qualquer criatura se mover a até 30 ft do objeto ou quando um sino de prata tocar a até 30 ft dele.",
      "Implantas un mensaje en un objeto dentro del alcance, un mensaje que se pronuncia cuando se cumple una condición desencadenante. Elige un objeto que puedas ver y que no lleve puesto o encima otra criatura. Después, di el mensaje, que debe tener 25 palabras o menos, aunque puede pronunciarse a lo largo de hasta 10 minutos. Por último, determina la circunstancia que hará que el conjuro entregue tu mensaje.\n\nCuando se dé esa circunstancia, una boca mágica aparece en el objeto y recita el mensaje con tu voz y al mismo volumen con que hablaste. Si el objeto elegido tiene una boca o algo que parezca una boca (por ejemplo, la boca de una estatua), la boca mágica aparece ahí, de modo que las palabras parecen salir de la boca del objeto. Al lanzar este conjuro, puedes hacer que termine tras entregar su mensaje, o puede permanecer y repetirlo cada vez que ocurra el desencadenante.\n\nLa circunstancia desencadenante puede ser tan general o tan detallada como quieras, pero debe basarse en condiciones visuales o audibles que ocurran a 30 ft o menos del objeto. Por ejemplo, podrías indicar a la boca que hable cuando cualquier criatura se mueva a 30 ft o menos del objeto o cuando suene una campana de plata a 30 ft o menos de él.",
    ],
  },
  "magic-weapon": {
    text: [
      "Você toca uma arma não mágica. Até a magia acabar, essa arma se torna uma arma mágica com +1 de bônus nas jogadas de ataque e nas jogadas de dano.",
      "Tocas un arma no mágica. Hasta que el conjuro termine, esa arma se convierte en un arma mágica con un bonificador de +1 a las tiradas de ataque y de daño.",
    ],
    higher: [
      "Quando você conjura esta magia usando um espaço de 4º círculo ou superior, o bônus aumenta para +2. Quando usa um espaço de 6º círculo ou superior, o bônus aumenta para +3.",
      "Cuando lanzas este conjuro con un espacio de nivel 4 o superior, el bonificador aumenta a +2. Cuando usas un espacio de nivel 6 o superior, el bonificador aumenta a +3.",
    ],
  },
  "magnificent-mansion": {
    material: [
      "um portal em miniatura esculpido em marfim, um pedacinho de mármore polido e uma colherzinha de prata, cada item valendo pelo menos 5 PO",
      "un portal en miniatura tallado en marfil, un trocito de mármol pulido y una cucharilla de plata, cada objeto con un valor de al menos 5 PO",
    ],
    text: [
      "Você conjura, dentro do alcance, uma morada extradimensional que permanece enquanto a magia durar. Você escolhe onde fica a única entrada dela. A entrada cintila de leve e tem 5 ft de largura e 10 ft de altura. Você e qualquer criatura que designar ao conjurar a magia podem entrar na morada extradimensional enquanto o portal continuar aberto. Você pode abrir ou fechar o portal se estiver a até 30 ft dele. Enquanto está fechado, o portal é invisível.\n\nDepois do portal há um saguão magnífico, com várias câmaras além dele. A atmosfera é limpa, fresca e aconchegante. Você pode criar a planta que quiser, mas o espaço não pode passar de 50 cubos, cada um com 10 ft de lado. O lugar é mobiliado e decorado como você escolher. Há comida suficiente para servir um banquete de nove pratos para até 100 pessoas.\n\nUma equipe de 100 criados quase transparentes atende todos os que entram. Você decide a aparência e as roupas desses criados. Eles obedecem completamente às suas ordens. Cada criado pode fazer qualquer tarefa que um criado humano normal faria, mas não pode atacar nem realizar nenhuma ação que prejudique diretamente outra criatura. Assim, os criados podem buscar coisas, limpar, consertar, dobrar roupas, acender o fogo, servir comida, servir vinho e assim por diante. Os criados podem ir a qualquer lugar da mansão, mas não podem sair dela.\n\nMóveis e outros objetos criados por esta magia se dissipam em fumaça se forem retirados da mansão. Quando a magia acaba, todas as criaturas dentro do espaço extradimensional são expulsas para os espaços livres mais próximos da entrada.",
      "Conjuras dentro del alcance una morada extradimensional que permanece mientras dure el conjuro. Tú eliges dónde está su única entrada. La entrada centellea débilmente y mide 5 ft de ancho y 10 ft de alto. Mientras el portal siga abierto, puedes entrar en la morada extradimensional, igual que cualquier criatura que designes al lanzar el conjuro. Puedes abrir o cerrar el portal si estás a 30 ft o menos de él. Mientras está cerrado, el portal es invisible.\n\nTras el portal hay un magnífico vestíbulo con numerosas estancias más allá. El ambiente es limpio, fresco y cálido. Puedes crear la distribución que quieras, pero el espacio no puede superar los 50 cubos, cada uno de 10 ft de lado. El lugar está amueblado y decorado como tú elijas. Contiene comida suficiente para servir un banquete de nueve platos a un máximo de 100 personas.\n\nUn servicio de 100 sirvientes casi transparentes atiende a todos los que entran. Tú decides el aspecto y la vestimenta de estos sirvientes. Obedecen tus órdenes por completo. Cada sirviente puede realizar cualquier tarea que haría un sirviente humano normal, pero no pueden atacar ni realizar ninguna acción que dañe directamente a otra criatura. Así, los sirvientes pueden traer cosas, limpiar, remendar, doblar ropa, encender fuegos, servir comida, escanciar vino, etcétera. Los sirvientes pueden ir a cualquier parte de la mansión, pero no salir de ella.\n\nLos muebles y demás objetos creados por este conjuro se disipan en humo si se sacan de la mansión. Cuando el conjuro termina, las criaturas que estén dentro del espacio extradimensional son expulsadas a los espacios libres más cercanos a la entrada.",
    ],
  },
  "major-image": {
    material: ["um pouco de lã de ovelha", "un poco de vellón"],
    text: [
      "Você cria a imagem de um objeto, uma criatura ou algum outro fenômeno visível que não seja maior que um cubo de 20 ft. A imagem aparece em um ponto que você possa ver dentro do alcance e permanece enquanto a magia durar. Ela parece completamente real, com sons, cheiros e temperatura próprios da coisa representada. Você não consegue criar calor ou frio suficiente para causar dano, um som alto o bastante para causar dano de trovão ou ensurdecer uma criatura, nem um cheiro que possa deixar uma criatura enjoada (como o fedor de um troglodita).\n\nEnquanto estiver dentro do alcance da ilusão, você pode usar a sua ação para mover a imagem para qualquer outro ponto dentro do alcance. Conforme a imagem muda de lugar, você pode alterar a aparência dela para que os movimentos pareçam naturais. Por exemplo, se criar a imagem de uma criatura e movê-la, você pode alterar a imagem para que ela pareça estar andando. Da mesma forma, pode fazer a ilusão emitir sons diferentes em momentos diferentes, até fazê-la manter uma conversa, por exemplo.\n\nA interação física com a imagem revela que é uma ilusão, porque as coisas passam através dela. Uma criatura que usar a ação dela para examinar a imagem pode descobrir que é uma ilusão com um teste bem-sucedido de Inteligência (Investigação) contra a CD de resistência das suas magias. Se uma criatura percebe o que a ilusão é, ela consegue ver através da imagem, e as outras qualidades sensoriais dela ficam fracas para essa criatura.",
      "Creas la imagen de un objeto, una criatura o algún otro fenómeno visible que no sea mayor que un cubo de 20 ft. La imagen aparece en un punto que puedas ver dentro del alcance y permanece mientras dure el conjuro. Parece completamente real, con sonidos, olores y temperatura propios de lo que representa. No puedes crear calor o frío suficiente para causar daño, un sonido lo bastante fuerte para causar daño de trueno o ensordecer a una criatura, ni un olor que pueda provocar náuseas a una criatura (como el hedor de un troglodita).\n\nMientras estés dentro del alcance de la ilusión, puedes usar tu acción para hacer que la imagen se mueva a cualquier otro punto dentro del alcance. Cuando la imagen cambia de lugar, puedes alterar su aspecto para que sus movimientos parezcan naturales. Por ejemplo, si creas la imagen de una criatura y la mueves, puedes alterar la imagen para que parezca que camina. Del mismo modo, puedes hacer que la ilusión emita sonidos distintos en momentos distintos, incluso que mantenga una conversación, por ejemplo.\n\nLa interacción física con la imagen revela que es una ilusión, porque las cosas pueden atravesarla. Una criatura que use su acción para examinar la imagen puede determinar que es una ilusión si supera una prueba de Inteligencia (Investigación) contra la CD de salvación de tus conjuros. Si una criatura reconoce la ilusión como lo que es, puede ver a través de la imagen, y sus demás cualidades sensoriales se vuelven tenues para ella.",
    ],
    higher: [
      "Quando você conjura esta magia usando um espaço de 6º círculo ou superior, a magia dura até ser dissipada, sem exigir a sua concentração.",
      "Cuando lanzas este conjuro con un espacio de nivel 6 o superior, el conjuro dura hasta que se disipe, sin requerir tu concentración.",
    ],
  },
  "mass-cure-wounds": {
    text: [
      "Uma onda de energia curativa se espalha a partir de um ponto à sua escolha dentro do alcance. Escolha até seis criaturas em uma esfera de 30 ft de raio centrada nesse ponto. Cada alvo recupera pontos de vida iguais a 3d8 + o seu modificador de habilidade de conjuração. Esta magia não tem efeito em mortos-vivos nem em constructos.",
      "Una oleada de energía curativa se extiende desde un punto de tu elección dentro del alcance. Elige hasta seis criaturas en una esfera de 30 ft de radio centrada en ese punto. Cada objetivo recupera tantos puntos de golpe como 3d8 + tu modificador por aptitud mágica. Este conjuro no afecta a muertos vivientes ni a constructos.",
    ],
    higher: [
      "Quando você conjura esta magia usando um espaço de 6º círculo ou superior, a cura aumenta em 1d8 para cada círculo acima do 5º.",
      "Cuando lanzas este conjuro con un espacio de nivel 6 o superior, la curación aumenta en 1d8 por cada nivel por encima del 5.",
    ],
  },
  "mass-heal": {
    text: [
      "Uma torrente de energia curativa flui de você para as criaturas feridas ao redor. Você restaura até 700 pontos de vida, divididos como quiser entre qualquer número de criaturas que possa ver dentro do alcance. As criaturas curadas por esta magia também são curadas de todas as doenças e de qualquer efeito que as deixe cegas ou surdas. Esta magia não tem efeito em mortos-vivos nem em constructos.",
      "Un torrente de energía curativa fluye desde ti hacia las criaturas heridas que te rodean. Restauras hasta 700 puntos de golpe, repartidos como quieras entre cualquier número de criaturas que puedas ver dentro del alcance. Las criaturas curadas por este conjuro también se curan de todas las enfermedades y de cualquier efecto que las deje cegadas o ensordecidas. Este conjuro no afecta a muertos vivientes ni a constructos.",
    ],
  },
  "mass-healing-word": {
    text: [
      "Enquanto você profere palavras de restauração, até seis criaturas à sua escolha que você possa ver dentro do alcance recuperam pontos de vida iguais a 1d4 + o seu modificador de habilidade de conjuração. Esta magia não tem efeito em mortos-vivos nem em constructos.",
      "Mientras pronuncias palabras de restauración, hasta seis criaturas de tu elección que puedas ver dentro del alcance recuperan tantos puntos de golpe como 1d4 + tu modificador por aptitud mágica. Este conjuro no afecta a muertos vivientes ni a constructos.",
    ],
    higher: [
      "Quando você conjura esta magia usando um espaço de 4º círculo ou superior, a cura aumenta em 1d4 para cada círculo acima do 3º.",
      "Cuando lanzas este conjuro con un espacio de nivel 4 o superior, la curación aumenta en 1d4 por cada nivel por encima del 3.",
    ],
  },
  "mass-suggestion": {
    material: [
      "uma língua de cobra e um pedacinho de favo de mel ou uma gota de óleo doce",
      "una lengua de serpiente y un trocito de panal o una gota de aceite dulce",
    ],
    text: [
      "Você sugere um curso de ação (limitado a uma ou duas frases) e influencia magicamente até doze criaturas à sua escolha que você possa ver dentro do alcance e que consigam ouvir e entender você. Criaturas que não podem ser enfeitiçadas são imunes a este efeito. A sugestão precisa ser formulada de modo que o curso de ação pareça razoável. Pedir que a criatura se esfaqueie, se jogue sobre uma lança, ponha fogo em si mesma ou faça qualquer outro ato obviamente prejudicial anula automaticamente o efeito da magia.\n\nCada alvo deve fazer um teste de resistência de Sabedoria. Se falhar, ele segue o curso de ação que você descreveu da melhor forma que puder. O curso de ação sugerido pode continuar por toda a duração. Se a atividade sugerida puder ser concluída em menos tempo, a magia acaba quando o alvo terminar o que lhe foi pedido.\n\nVocê também pode especificar condições que vão disparar uma atividade especial durante a duração. Por exemplo, você pode sugerir que um grupo de soldados dê todo o dinheiro que tem ao primeiro mendigo que encontrar. Se a condição não for cumprida antes de a magia acabar, a atividade não é realizada.\n\nSe você ou qualquer um dos seus companheiros causar dano a uma criatura afetada por esta magia, a magia acaba para essa criatura.",
      "Sugieres una línea de actuación (limitada a una o dos frases) e influyes mágicamente en hasta doce criaturas de tu elección que puedas ver dentro del alcance y que puedan oírte y entenderte. Las criaturas que no pueden ser hechizadas son inmunes a este efecto. La sugestión debe formularse de modo que la actuación suene razonable. Pedirle a la criatura que se apuñale, se arroje sobre una lanza, se prenda fuego o haga cualquier otro acto evidentemente dañino anula automáticamente el efecto del conjuro.\n\nCada objetivo debe hacer una tirada de salvación de Sabiduría. Si falla, sigue la línea de actuación que describiste lo mejor que pueda. La actuación sugerida puede continuar durante toda la duración. Si la actividad sugerida se puede completar en menos tiempo, el conjuro termina cuando el objetivo acaba lo que se le pidió.\n\nTambién puedes especificar condiciones que desencadenen una actividad especial durante la duración. Por ejemplo, podrías sugerir que un grupo de soldados entregue todo su dinero al primer mendigo que encuentre. Si la condición no se cumple antes de que el conjuro termine, la actividad no se realiza.\n\nSi causas daño a una criatura afectada por este conjuro, o lo hace cualquiera de tus compañeros, el conjuro termina para esa criatura.",
    ],
    higher: [
      "Quando você conjura esta magia usando um espaço de 7º círculo, a duração é de 10 dias. Quando usa um espaço de 8º círculo, a duração é de 30 dias. Quando usa um espaço de 9º círculo, a duração é de um ano e um dia.",
      "Cuando lanzas este conjuro con un espacio de nivel 7, la duración es de 10 días. Cuando usas un espacio de nivel 8, la duración es de 30 días. Cuando usas un espacio de nivel 9, la duración es de un año y un día.",
    ],
  },
  maze: {
    text: [
      "Você bane uma criatura que possa ver dentro do alcance para um semiplano em forma de labirinto. O alvo permanece lá enquanto a magia durar ou até escapar do labirinto.\n\nO alvo pode usar a ação dele para tentar escapar. Quando faz isso, ele faz um teste de Inteligência CD 20. Se passar, ele escapa, e a magia acaba (um minotauro ou um demônio goristro passa automaticamente).\n\nQuando a magia acaba, o alvo reaparece no espaço que deixou ou, se esse espaço estiver ocupado, no espaço desocupado mais próximo.",
      "Destierras a una criatura que puedas ver dentro del alcance a un semiplano laberíntico. El objetivo permanece allí mientras dure el conjuro o hasta que escape del laberinto.\n\nEl objetivo puede usar su acción para intentar escapar. Cuando lo hace, realiza una prueba de Inteligencia CD 20. Si la supera, escapa, y el conjuro termina (un minotauro o un demonio goristro la superan automáticamente).\n\nCuando el conjuro termina, el objetivo reaparece en el espacio que dejó o, si ese espacio está ocupado, en el espacio desocupado más cercano.",
    ],
  },
  "meld-into-stone": {
    text: [
      "Você entra em um objeto ou superfície de pedra grande o bastante para conter todo o seu corpo, fundindo-se com a pedra, junto com todo o equipamento que carrega, enquanto a magia durar. Usando o seu movimento, você entra na pedra por um ponto que possa tocar. Nada da sua presença fica visível ou detectável por sentidos não mágicos.\n\nEnquanto estiver fundido à pedra, você não vê o que acontece fora dela, e qualquer teste de Sabedoria (Percepção) que fizer para ouvir sons de fora é feito com desvantagem. Você continua ciente da passagem do tempo e pode conjurar magias em si mesmo enquanto estiver fundido à pedra. Você pode usar o seu movimento para sair da pedra por onde entrou, o que encerra a magia. Fora isso, você não pode se mover.\n\nDanos físicos pequenos à pedra não ferem você, mas a destruição parcial dela ou uma mudança no formato (a ponto de você não caber mais dentro dela) expulsa você e causa 6d6 de dano de concussão em você. A destruição completa da pedra (ou a transmutação dela em outra substância) expulsa você e causa 50 de dano de concussão em você. Se for expulso, você cai no chão (caído) em um espaço desocupado o mais perto possível de onde entrou.",
      "Te introduces en un objeto o superficie de piedra lo bastante grande para contener todo tu cuerpo y te fundes con la piedra, junto con todo el equipo que llevas, mientras dure el conjuro. Usando tu movimiento, entras en la piedra por un punto que puedas tocar. Nada de tu presencia queda visible o detectable por sentidos no mágicos.\n\nMientras estés fundido con la piedra, no puedes ver lo que ocurre fuera, y cualquier prueba de Sabiduría (Percepción) que hagas para oír sonidos del exterior se hace con desventaja. Sigues consciente del paso del tiempo y puedes lanzar conjuros sobre ti mientras estés fundido con la piedra. Puedes usar tu movimiento para salir de la piedra por donde entraste, lo que pone fin al conjuro. Aparte de eso, no puedes moverte.\n\nUn daño físico menor a la piedra no te perjudica, pero su destrucción parcial o un cambio en su forma (hasta el punto de que ya no quepas dentro) te expulsa y te causa 6d6 de daño contundente. La destrucción completa de la piedra (o su transmutación en otra sustancia) te expulsa y te causa 50 de daño contundente. Si eres expulsado, caes derribado en un espacio desocupado lo más cerca posible de donde entraste.",
    ],
  },
  mending: {
    material: ["duas magnetitas", "dos piedras imán"],
    text: [
      "Esta magia conserta uma única quebra ou rasgo em um objeto que você tocar, como uma chave quebrada, um manto rasgado ou um odre vazando. Desde que a quebra ou o rasgo não tenha mais de 1 ft em nenhuma dimensão, você o conserta sem deixar vestígio do dano anterior. Esta magia pode reparar fisicamente um item mágico ou um constructo, mas não consegue devolver a magia a um objeto desses.",
      "Este conjuro repara una única rotura o desgarro en un objeto que toques, como una llave rota, una capa rasgada o un odre que pierde. Siempre que la rotura o el desgarro no mida más de 1 ft en ninguna dimensión, lo reparas sin dejar rastro del daño anterior. Este conjuro puede reparar físicamente un objeto mágico o un constructo, pero no puede devolver la magia a un objeto así.",
    ],
  },
  message: {
    material: ["um pedaço curto de arame de cobre", "un trozo corto de alambre de cobre"],
    text: [
      "Você aponta o dedo para uma criatura dentro do alcance e sussurra uma mensagem. O alvo (e somente o alvo) ouve a mensagem e pode responder em um sussurro que só você consegue ouvir.\n\nVocê pode conjurar esta magia através de objetos sólidos se conhecer o alvo e souber que ele está além da barreira. Silêncio mágico, 1 ft de pedra, 1 polegada de metal comum, uma folha fina de chumbo ou 3 ft de madeira bloqueiam a magia. A magia não precisa seguir uma linha reta e pode contornar cantos ou passar por aberturas livremente.",
      "Señalas con el dedo a una criatura dentro del alcance y susurras un mensaje. El objetivo (y solo el objetivo) oye el mensaje y puede responder con un susurro que solo tú puedes oír.\n\nPuedes lanzar este conjuro a través de objetos sólidos si conoces al objetivo y sabes que está al otro lado de la barrera. El silencio mágico, 1 ft de piedra, 1 pulgada de metal común, una lámina fina de plomo o 3 ft de madera bloquean el conjuro. El conjuro no necesita seguir una línea recta y puede doblar esquinas o pasar por aberturas libremente.",
    ],
  },
};
