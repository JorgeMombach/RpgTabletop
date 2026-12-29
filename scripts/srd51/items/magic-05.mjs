// Textos dos itens mágicos do SRD 5.1, lote 05: de Restorative Ointment a Rod of Lordly Might. [português, espanhol].
// Mesmos parágrafos, listas, negritos e números do inglês (o texto em inglês sai de magic-source.mjs).
export default {
  "restorative-ointment": [
    `Este pote de vidro, de 3 polegadas de diâmetro, contém 1d4 + 1 doses de uma mistura espessa com leve cheiro de aloe. O pote e o conteúdo pesam 1/2 lb.

Com uma ação, uma dose do unguento pode ser engolida ou aplicada na pele. A criatura que a recebe recupera 2d8 + 2 pontos de vida, deixa de estar envenenada e é curada de qualquer doença.`,
    `Este tarro de vidrio, de 3 pulgadas de diámetro, contiene 1d4 + 1 dosis de una mezcla espesa con un leve olor a aloe. El tarro y su contenido pesan 1/2 lb.

Como una acción, una dosis del ungüento puede tragarse o aplicarse sobre la piel. La criatura que la recibe recupera 2d8 + 2 puntos de golpe, deja de estar envenenada y se cura de cualquier enfermedad.`,
  ],
  "ring-of-animal-influence": [
    `Este anel tem 3 cargas e recupera 1d3 cargas gastas por dia, ao amanhecer. Enquanto usa o anel, você pode usar uma ação para gastar 1 das cargas e conjurar uma das magias a seguir:

* Amizade Animal (CD de resistência 13)
* Medo (CD de resistência 13), tendo como alvo só feras com Inteligência 3 ou menor
* Falar com Animais`,
    `Este anillo tiene 3 cargas y recupera 1d3 cargas gastadas cada día al amanecer. Mientras llevas el anillo, puedes usar una acción para gastar 1 de sus cargas y lanzar uno de los siguientes conjuros:

* Amistad animal (CD de salvación 13)
* Miedo (CD de salvación 13), con solo bestias de Inteligencia 3 o inferior como objetivo
* Hablar con los animales`,
  ],
  "ring-of-djinni-summoning": [
    `Enquanto usa este anel, você pode dizer a palavra de comando dele com uma ação para convocar um djinni específico do Plano Elemental do Ar. O djinni aparece em um espaço desocupado à sua escolha a até 120 ft de você. Ele permanece enquanto você se concentrar (como se estivesse se concentrando em uma magia), até o máximo de 1 hora, ou até cair a 0 pontos de vida. Depois, ele volta para o plano de origem.

Enquanto está convocado, o djinni é amigável a você e aos seus companheiros. Ele obedece a qualquer comando que você der, não importa o idioma que você use. Se você não der nenhum comando, o djinni se defende de quem o atacar, mas não faz outras ações.

Depois que o djinni vai embora, ele não pode ser convocado de novo por 24 horas, e o anel perde a magia se o djinni morrer.`,
    `Mientras llevas este anillo, puedes pronunciar su palabra de mando como una acción para invocar a un djinni concreto del Plano Elemental del Aire. El djinni aparece en un espacio desocupado de tu elección a 120 ft o menos de ti. Permanece mientras te concentres (como si te concentraras en un conjuro), hasta un máximo de 1 hora, o hasta que sus puntos de golpe se reduzcan a 0. Después regresa a su plano de origen.

Mientras está invocado, el djinni es amistoso contigo y con tus compañeros. Obedece cualquier orden que le des, sea cual sea el idioma que uses. Si no le das ninguna orden, el djinni se defiende de sus atacantes, pero no realiza otras acciones.

Después de que el djinni se marche, no puede volver a ser invocado durante 24 horas, y el anillo deja de ser mágico si el djinni muere.`,
  ],
  "ring-of-elemental-command": [
    `Este anel está ligado a um dos quatro Planos Elementais. O mestre escolhe o plano ligado ou o determina ao acaso.

Enquanto usa este anel, você tem vantagem em jogadas de ataque contra elementais do plano ligado, e eles têm desvantagem em jogadas de ataque contra você. Além disso, você tem acesso a propriedades que dependem do plano ligado.

O anel tem 5 cargas. Ele recupera 1d4 + 1 cargas gastas por dia, ao amanhecer. As magias conjuradas com o anel têm CD de resistência 17.

**Anel de Comando Elemental do Ar.** Você pode gastar 2 das cargas do anel para conjurar Dominar Monstro em um elemental do ar. Além disso, quando cai, você desce 60 ft por rodada e não sofre dano de queda. Você também fala e entende auran.

Se você ajudar a matar um elemental do ar enquanto está sintonizado com o anel, ganha acesso às seguintes propriedades adicionais:

* Você tem resistência a dano elétrico.
* Você tem deslocamento de voo igual ao seu deslocamento de caminhada e pode pairar.
* Você pode conjurar com o anel as magias a seguir, gastando o número de cargas necessário: Corrente de Relâmpagos (3 cargas), Lufada de Vento (2 cargas) ou Muralha de Vento (1 carga).

**Anel de Comando Elemental da Terra.** Você pode gastar 2 das cargas do anel para conjurar Dominar Monstro em um elemental da terra. Além disso, você pode se mover em terreno difícil composto de entulho, pedras ou terra como se fosse terreno normal. Você também fala e entende terran.

Se você ajudar a matar um elemental da terra enquanto está sintonizado com o anel, ganha acesso às seguintes propriedades adicionais:

* Você tem resistência a dano de ácido.
* Você pode se mover através de terra ou rocha sólida como se fosse terreno difícil. Se terminar o seu turno ali, você é empurrado para o espaço desocupado mais próximo entre os últimos que ocupou.
* Você pode conjurar com o anel as magias a seguir, gastando o número de cargas necessário: Moldar Rochas (2 cargas), Pele de Pedra (3 cargas) ou Muralha de Pedra (3 cargas).

**Anel de Comando Elemental do Fogo.** Você pode gastar 2 das cargas do anel para conjurar Dominar Monstro em um elemental do fogo. Além disso, você tem resistência a dano de fogo. Você também fala e entende ignan.

Se você ajudar a matar um elemental do fogo enquanto está sintonizado com o anel, ganha acesso às seguintes propriedades adicionais:

* Você é imune a dano de fogo.
* Você pode conjurar com o anel as magias a seguir, gastando o número de cargas necessário: Mãos Flamejantes (1 carga), Bola de Fogo (2 cargas) e Muralha de Fogo (3 cargas).

**Anel de Comando Elemental da Água.** Você pode gastar 2 das cargas do anel para conjurar Dominar Monstro em um elemental da água. Além disso, você pode ficar de pé e andar sobre superfícies líquidas como se fossem chão firme. Você também fala e entende aquan.

Se você ajudar a matar um elemental da água enquanto está sintonizado com o anel, ganha acesso às seguintes propriedades adicionais:

* Você respira debaixo d'água e tem deslocamento de nado igual ao seu deslocamento de caminhada.
* Você pode conjurar com o anel as magias a seguir, gastando o número de cargas necessário: Criar ou Destruir Água (1 carga), Controlar Água (3 cargas), Tempestade de Gelo (2 cargas) ou Muralha de Gelo (3 cargas).`,
    `Este anillo está vinculado a uno de los cuatro Planos Elementales. El DJ elige el plano vinculado o lo determina al azar.

Mientras llevas este anillo, tienes ventaja en las tiradas de ataque contra los elementales del plano vinculado, y ellos tienen desventaja en las tiradas de ataque contra ti. Además, tienes acceso a propiedades que dependen del plano vinculado.

El anillo tiene 5 cargas. Recupera 1d4 + 1 cargas gastadas cada día al amanecer. Los conjuros lanzados con el anillo tienen una CD de salvación de 17.

**Anillo de control elemental de aire.** Puedes gastar 2 de las cargas del anillo para lanzar Dominar monstruo sobre un elemental de aire. Además, cuando caes, desciendes 60 ft por asalto y no sufres daño por la caída. También puedes hablar y entender aurano.

Si ayudas a matar a un elemental de aire mientras estás sintonizado con el anillo, obtienes acceso a las siguientes propiedades adicionales:

* Tienes resistencia al daño de relámpago.
* Tienes una velocidad de vuelo igual a tu velocidad de caminar y puedes flotar.
* Puedes lanzar con el anillo los siguientes conjuros, gastando el número de cargas necesario: Cadena de relámpagos (3 cargas), Ráfaga de viento (2 cargas) o Muro de viento (1 carga).

**Anillo de control elemental de tierra.** Puedes gastar 2 de las cargas del anillo para lanzar Dominar monstruo sobre un elemental de tierra. Además, puedes moverte por terreno difícil compuesto de escombros, rocas o tierra como si fuera terreno normal. También puedes hablar y entender terrano.

Si ayudas a matar a un elemental de tierra mientras estás sintonizado con el anillo, obtienes acceso a las siguientes propiedades adicionales:

* Tienes resistencia al daño de ácido.
* Puedes moverte a través de tierra o roca sólidas como si fueran terreno difícil. Si terminas allí tu turno, eres expulsado al espacio desocupado más cercano de los últimos que ocupaste.
* Puedes lanzar con el anillo los siguientes conjuros, gastando el número de cargas necesario: Moldear la piedra (2 cargas), Piel pétrea (3 cargas) o Muro de piedra (3 cargas).

**Anillo de control elemental de fuego.** Puedes gastar 2 de las cargas del anillo para lanzar Dominar monstruo sobre un elemental de fuego. Además, tienes resistencia al daño de fuego. También puedes hablar y entender ígneo.

Si ayudas a matar a un elemental de fuego mientras estás sintonizado con el anillo, obtienes acceso a las siguientes propiedades adicionales:

* Eres inmune al daño de fuego.
* Puedes lanzar con el anillo los siguientes conjuros, gastando el número de cargas necesario: Manos ardientes (1 carga), Bola de fuego (2 cargas) y Muro de fuego (3 cargas).

**Anillo de control elemental de agua.** Puedes gastar 2 de las cargas del anillo para lanzar Dominar monstruo sobre un elemental de agua. Además, puedes permanecer de pie y caminar sobre superficies líquidas como si fueran suelo firme. También puedes hablar y entender acuano.

Si ayudas a matar a un elemental de agua mientras estás sintonizado con el anillo, obtienes acceso a las siguientes propiedades adicionales:

* Puedes respirar bajo el agua y tienes una velocidad de nado igual a tu velocidad de caminar.
* Puedes lanzar con el anillo los siguientes conjuros, gastando el número de cargas necesario: Crear o destruir agua (1 carga), Controlar agua (3 cargas), Tormenta de hielo (2 cargas) o Muro de hielo (3 cargas).`,
  ],
  "ring-of-evasion": [
    `Este anel tem 3 cargas e recupera 1d3 cargas gastas por dia, ao amanhecer. Quando falha em um teste de resistência de Destreza enquanto usa o anel, você pode usar a sua reação para gastar 1 das cargas e passar no teste.`,
    `Este anillo tiene 3 cargas y recupera 1d3 cargas gastadas cada día al amanecer. Cuando fallas una tirada de salvación de Destreza mientras lo llevas, puedes usar tu reacción para gastar 1 de sus cargas y superar esa tirada.`,
  ],
  "ring-of-feather-falling": [
    `Quando cai enquanto usa este anel, você desce 60 ft por rodada e não sofre dano de queda.`,
    `Cuando caes mientras llevas este anillo, desciendes 60 ft por asalto y no sufres daño por la caída.`,
  ],
  "ring-of-free-action": [
    `Enquanto você usa este anel, terreno difícil não custa movimento extra. Além disso, a magia não pode reduzir o seu deslocamento nem fazer você ficar paralisado ou contido.`,
    `Mientras llevas este anillo, el terreno difícil no te cuesta movimiento adicional. Además, la magia no puede reducir tu velocidad ni hacer que quedes paralizado o apresado.`,
  ],
  "ring-of-invisibility": [
    `Enquanto usa este anel, você pode ficar invisível com uma ação. Tudo o que você está vestindo ou carregando fica invisível com você. Você continua invisível até tirar o anel, atacar ou conjurar uma magia, ou até usar uma ação bônus para voltar a ficar visível.`,
    `Mientras llevas este anillo, puedes volverte invisible como una acción. Todo lo que lleves puesto o transportes es invisible contigo. Sigues siendo invisible hasta que te quites el anillo, hasta que ataques o lances un conjuro, o hasta que uses una acción adicional para volver a ser visible.`,
  ],
  "ring-of-jumping": [
    `Enquanto usa este anel, você pode conjurar com ele a magia Salto à vontade, com uma ação bônus, mas só pode ter você como alvo.`,
    `Mientras llevas este anillo, puedes lanzar con él el conjuro Salto a voluntad como acción adicional, pero solo puedes elegirte a ti como objetivo.`,
  ],
  "ring-of-mind-shielding": [
    `Enquanto usa este anel, você é imune a magia que permita a outras criaturas ler os seus pensamentos, determinar se você está mentindo, saber a sua tendência ou saber o seu tipo de criatura. As criaturas só podem se comunicar com você por telepatia se você permitir.

Você pode usar uma ação para fazer o anel ficar invisível até você usar outra ação para torná-lo visível, até tirar o anel ou até morrer.

Se você morrer enquanto usa o anel, a sua alma entra nele, a menos que ele já abrigue uma alma. Você pode continuar no anel ou partir para o além. Enquanto a sua alma estiver no anel, você pode se comunicar por telepatia com qualquer criatura que o use. Quem usa o anel não pode impedir essa comunicação telepática.`,
    `Mientras llevas este anillo, eres inmune a la magia que permita a otras criaturas leer tus pensamientos, determinar si mientes, conocer tu alineamiento o conocer tu tipo de criatura. Las criaturas solo pueden comunicarse contigo por telepatía si tú lo permites.

Puedes usar una acción para hacer que el anillo se vuelva invisible hasta que uses otra acción para hacerlo visible, hasta que te lo quites o hasta que mueras.

Si mueres mientras llevas el anillo, tu alma entra en él, a menos que ya albergue un alma. Puedes permanecer en el anillo o partir hacia el más allá. Mientras tu alma esté en el anillo, puedes comunicarte por telepatía con cualquier criatura que lo lleve. Quien lo lleva no puede impedir esta comunicación telepática.`,
  ],
  "ring-of-regeneration": [
    `Enquanto usa este anel, você recupera 1d6 pontos de vida a cada 10 minutos, desde que tenha pelo menos 1 ponto de vida. Se você perder uma parte do corpo, o anel faz a parte perdida crescer de novo e voltar a funcionar por completo depois de 1d6 + 1 dias, se você tiver pelo menos 1 ponto de vida durante todo esse tempo.`,
    `Mientras llevas este anillo, recuperas 1d6 puntos de golpe cada 10 minutos, siempre que tengas al menos 1 punto de golpe. Si pierdes una parte del cuerpo, el anillo hace que la parte perdida vuelva a crecer y recupere toda su funcionalidad después de 1d6 + 1 días, si tienes al menos 1 punto de golpe durante todo ese tiempo.`,
  ],
  "ring-of-resistance": [
    `Você tem resistência a um tipo de dano enquanto usa este anel. A gema do anel indica o tipo, que o mestre escolhe ou determina ao acaso.

* **1:** Tipo de dano: Ácido; Gema: Pérola
* **2:** Tipo de dano: Frio; Gema: Turmalina
* **3:** Tipo de dano: Fogo; Gema: Granada
* **4:** Tipo de dano: Energia; Gema: Safira
* **5:** Tipo de dano: Elétrico; Gema: Citrino
* **6:** Tipo de dano: Necrótico; Gema: Azeviche
* **7:** Tipo de dano: Veneno; Gema: Ametista
* **8:** Tipo de dano: Psíquico; Gema: Jade
* **9:** Tipo de dano: Radiante; Gema: Topázio
* **10:** Tipo de dano: Trovejante; Gema: Espinélio`,
    `Tienes resistencia a un tipo de daño mientras llevas este anillo. La gema del anillo indica el tipo, que el DJ elige o determina al azar.

* **1:** Tipo de daño: Ácido; Gema: Perla
* **2:** Tipo de daño: Frío; Gema: Turmalina
* **3:** Tipo de daño: Fuego; Gema: Granate
* **4:** Tipo de daño: Fuerza; Gema: Zafiro
* **5:** Tipo de daño: Relámpago; Gema: Citrino
* **6:** Tipo de daño: Necrótico; Gema: Azabache
* **7:** Tipo de daño: Veneno; Gema: Amatista
* **8:** Tipo de daño: Psíquico; Gema: Jade
* **9:** Tipo de daño: Radiante; Gema: Topacio
* **10:** Tipo de daño: Trueno; Gema: Espinela`,
  ],
  "ring-of-shooting-stars": [
    `Enquanto usa este anel na penumbra ou na escuridão, você pode conjurar com ele Globos de Luz e Luz à vontade. Conjurar qualquer uma dessas magias com o anel exige uma ação.

O anel tem 6 cargas para as outras propriedades, descritas a seguir. Ele recupera 1d6 cargas gastas por dia, ao amanhecer.

**Fogo das Fadas.** Você pode gastar 1 carga com uma ação para conjurar com o anel Fogo das Fadas.

**Relâmpago Globular.** Você pode gastar 2 cargas com uma ação para criar de uma a quatro esferas de relâmpago de 3 ft de diâmetro. Quanto mais esferas você cria, menos poderosa é cada uma delas.

Cada esfera aparece em um espaço desocupado que você possa ver a até 120 ft de você. As esferas duram enquanto você se concentrar (como se estivesse se concentrando em uma magia), até 1 minuto. Cada esfera emite penumbra em um raio de 30 ft.

Com uma ação bônus, você pode mover cada esfera até 30 ft, mas não para mais de 120 ft de você. Quando uma criatura que não seja você chega a até 5 ft de uma esfera, a esfera descarrega um relâmpago nessa criatura e desaparece. A criatura deve fazer um teste de resistência de Destreza CD 15. Se falhar, ela sofre dano elétrico de acordo com o número de esferas que você criou.

* **4:** 2d4
* **3:** 2d6
* **2:** 5d4
* **1:** 4d12

**Estrelas Cadentes.** Você pode gastar de 1 a 3 cargas com uma ação. Para cada carga gasta, você lança do anel uma centelha de luz brilhante em um ponto que você possa ver a até 60 ft de você. Cada criatura em um cubo de 15 ft que se origina nesse ponto é coberta por uma chuva de faíscas e deve fazer um teste de resistência de Destreza CD 15, sofrendo 5d4 de dano de fogo se falhar, ou metade desse dano se passar.`,
    `Mientras llevas este anillo en luz tenue u oscuridad, puedes lanzar con él Luces danzantes y Luz a voluntad. Lanzar cualquiera de estos conjuros con el anillo requiere una acción.

El anillo tiene 6 cargas para las demás propiedades, descritas a continuación. Recupera 1d6 cargas gastadas cada día al amanecer.

**Fuego feérico.** Puedes gastar 1 carga como una acción para lanzar con el anillo Fuego feérico.

**Relámpago esférico.** Puedes gastar 2 cargas como una acción para crear de una a cuatro esferas de relámpago de 3 ft de diámetro. Cuantas más esferas crees, menos poderosa es cada una de ellas.

Cada esfera aparece en un espacio desocupado que puedas ver a 120 ft o menos de ti. Las esferas duran mientras te concentres (como si te concentraras en un conjuro), hasta 1 minuto. Cada esfera emite luz tenue en un radio de 30 ft.

Como acción adicional, puedes mover cada esfera hasta 30 ft, pero no a más de 120 ft de ti. Cuando una criatura que no seas tú llega a 5 ft o menos de una esfera, la esfera descarga un relámpago sobre esa criatura y desaparece. La criatura debe hacer una tirada de salvación de Destreza CD 15. Si la falla, sufre daño de relámpago según el número de esferas que hayas creado.

* **4:** 2d4
* **3:** 2d6
* **2:** 5d4
* **1:** 4d12

**Estrellas fugaces.** Puedes gastar de 1 a 3 cargas como una acción. Por cada carga que gastes, lanzas desde el anillo una mota de luz resplandeciente a un punto que puedas ver a 60 ft o menos de ti. Cada criatura en un cubo de 15 ft que se origina en ese punto recibe una lluvia de chispas y debe hacer una tirada de salvación de Destreza CD 15; sufre 5d4 de daño de fuego si la falla, o la mitad de ese daño si la supera.`,
  ],
  "ring-of-spell-storing": [
    `Este anel armazena magias conjuradas nele e as guarda até que quem está sintonizado com ele as use. O anel pode armazenar até 5 círculos de magias por vez. Quando é encontrado, ele contém 1d6 - 1 círculos de magias armazenadas, escolhidas pelo mestre.

Qualquer criatura pode conjurar uma magia de 1º a 5º círculo no anel, tocando nele enquanto a conjura. A magia não tem efeito, além de ficar armazenada no anel. Se o anel não puder guardar a magia, ela é gasta sem efeito. O círculo do espaço usado para conjurar a magia determina quanto espaço ela ocupa.

Enquanto usa este anel, você pode conjurar qualquer magia armazenada nele. A magia usa o círculo do espaço, a CD de resistência de magia, o bônus de ataque com magia e a habilidade de conjuração de quem a conjurou originalmente, mas no resto é tratada como se você a tivesse conjurado. A magia conjurada com o anel deixa de estar armazenada nele, o que libera espaço.`,
    `Este anillo almacena conjuros lanzados en él y los guarda hasta que los use quien lo lleva y está sintonizado con él. El anillo puede almacenar hasta 5 niveles de conjuros a la vez. Cuando se encuentra, contiene 1d6 - 1 niveles de conjuros almacenados, elegidos por el DJ.

Cualquier criatura puede lanzar un conjuro de nivel 1 a 5 en el anillo tocándolo mientras lo lanza. El conjuro no tiene efecto, salvo quedar almacenado en el anillo. Si el anillo no puede guardar el conjuro, este se gasta sin efecto. El nivel del espacio usado para lanzar el conjuro determina cuánto espacio ocupa.

Mientras llevas este anillo, puedes lanzar cualquier conjuro almacenado en él. El conjuro usa el nivel del espacio, la CD de salvación de conjuros, el bonificador de ataque de conjuro y la aptitud mágica del lanzador original, pero por lo demás se trata como si lo hubieras lanzado tú. El conjuro lanzado con el anillo deja de estar almacenado en él, lo que libera espacio.`,
  ],
  "ring-of-spell-turning": [
    `Enquanto usa este anel, você tem vantagem em testes de resistência contra qualquer magia que tenha só você como alvo (não em uma área de efeito). Além disso, se você tirar 20 no teste e a magia for de 7º círculo ou inferior, ela não tem efeito em você e passa a ter como alvo o conjurador, usando o círculo do espaço, a CD de resistência de magia, o bônus de ataque e a habilidade de conjuração dele.`,
    `Mientras llevas este anillo, tienes ventaja en las tiradas de salvación contra cualquier conjuro que solo te tenga a ti como objetivo (no en un área de efecto). Además, si sacas un 20 en la tirada y el conjuro es de nivel 7 o inferior, el conjuro no tiene efecto en ti y pasa a tener como objetivo al lanzador, usando el nivel del espacio, la CD de salvación de conjuros, el bonificador de ataque y la aptitud mágica de este.`,
  ],
  "ring-of-swimming": [`Você tem deslocamento de nado de 40 ft enquanto usa este anel.`, `Tienes una velocidad de nado de 40 ft mientras llevas este anillo.`],
  "ring-of-telekinesis": [
    `Enquanto usa este anel, você pode conjurar a magia Telecinese à vontade, mas só pode ter como alvo objetos que não estejam sendo vestidos ou carregados.`,
    `Mientras llevas este anillo, puedes lanzar el conjuro Telequinesis a voluntad, pero solo puedes elegir como objetivo objetos que nadie lleve puestos o transporte.`,
  ],
  "ring-of-three-wishes": [
    `Enquanto usa este anel, você pode usar uma ação para gastar 1 das 3 cargas dele e conjurar com ele a magia Desejo. O anel perde a magia quando você usa a última carga.`,
    `Mientras llevas este anillo, puedes usar una acción para gastar 1 de sus 3 cargas y lanzar con él el conjuro Deseo. El anillo deja de ser mágico cuando usas la última carga.`,
  ],
  "ring-of-warmth": [
    `Enquanto usa este anel, você tem resistência a dano de frio. Além disso, você e tudo o que você veste e carrega não sofrem mal nenhum com temperaturas de até -50 graus Fahrenheit.`,
    `Mientras llevas este anillo, tienes resistencia al daño de frío. Además, tú y todo lo que lleves puesto y transportes no sufrís ningún daño por temperaturas de hasta -50 grados Fahrenheit.`,
  ],
  "ring-of-water-walking": [
    `Enquanto usa este anel, você pode ficar de pé e se mover sobre qualquer superfície líquida como se fosse chão firme.`,
    `Mientras llevas este anillo, puedes permanecer de pie y moverte sobre cualquier superficie líquida como si fuera suelo firme.`,
  ],
  "ring-of-x-ray-vision": [
    `Enquanto usa este anel, você pode usar uma ação para dizer a palavra de comando dele. Ao fazer isso, você enxerga dentro e através de matéria sólida por 1 minuto. Essa visão tem raio de 30 ft. Para você, os objetos sólidos dentro desse raio parecem transparentes e não impedem a passagem da luz. A visão atravessa 1 ft de pedra, 1 polegada de metal comum ou até 3 ft de madeira ou terra. Materiais mais grossos bloqueiam a visão, assim como uma folha fina de chumbo.

Sempre que usar o anel de novo antes de fazer um descanso longo, você deve passar em um teste de resistência de Constituição CD 15 ou ganhar um nível de exaustão.`,
    `Mientras llevas este anillo, puedes usar una acción para pronunciar su palabra de mando. Cuando lo haces, puedes ver dentro y a través de la materia sólida durante 1 minuto. Esta visión tiene un radio de 30 ft. Para ti, los objetos sólidos dentro de ese radio parecen transparentes y no impiden que la luz pase a través de ellos. La visión puede atravesar 1 ft de piedra, 1 pulgada de metal corriente o hasta 3 ft de madera o tierra. Los materiales más gruesos bloquean la visión, al igual que una lámina fina de plomo.

Siempre que vuelvas a usar el anillo antes de hacer un descanso largo, debes superar una tirada de salvación de Constitución CD 15 o sufrir un nivel de agotamiento.`,
  ],
  "ring-of-the-ram": [
    `Este anel tem 3 cargas e recupera 1d3 cargas gastas por dia, ao amanhecer. Enquanto usa o anel, você pode usar uma ação para gastar de 1 a 3 das cargas e atacar uma criatura que você possa ver a até 60 ft de você. O anel produz uma cabeça de carneiro espectral e faz a jogada de ataque com +7 de bônus. Se acertar, para cada carga que você gastar, o alvo sofre 2d10 de dano de energia e é empurrado 5 ft para longe de você.

Outra opção é gastar de 1 a 3 das cargas do anel com uma ação para tentar quebrar um objeto que você possa ver a até 60 ft de você e que não esteja sendo vestido ou carregado. O anel faz um teste de Força com +5 de bônus para cada carga que você gastar.`,
    `Este anillo tiene 3 cargas y recupera 1d3 cargas gastadas cada día al amanecer. Mientras llevas el anillo, puedes usar una acción para gastar de 1 a 3 de sus cargas y atacar a una criatura que puedas ver a 60 ft o menos de ti. El anillo produce una cabeza de carnero espectral y hace su tirada de ataque con un bonificador de +7. Si impacta, por cada carga que gastes, el objetivo sufre 2d10 de daño de fuerza y es empujado 5 ft lejos de ti.

Como alternativa, puedes gastar de 1 a 3 de las cargas del anillo como una acción para intentar romper un objeto que puedas ver a 60 ft o menos de ti y que nadie lleve puesto o transporte. El anillo hace una prueba de Fuerza con un bonificador de +5 por cada carga que gastes.`,
  ],
  "robe-of-eyes": [
    `Este robe é adornado com desenhos parecidos com olhos. Enquanto veste o robe, você ganha os seguintes benefícios:

* O robe permite que você veja em todas as direções, e você tem vantagem em testes de Sabedoria (Percepção) que dependam da visão.
* Você tem visão no escuro com alcance de 120 ft.
* Você pode ver criaturas e objetos invisíveis, além de enxergar o Plano Etéreo, com alcance de 120 ft.

Os olhos do robe não podem ser fechados nem desviados. Embora você possa fechar ou desviar os seus próprios olhos, nunca se considera que você esteja fazendo isso enquanto veste este robe.

A magia Luz conjurada no robe ou a magia Luz do Dia conjurada a até 5 ft dele faz você ficar cego por 1 minuto. No fim de cada turno seu, você pode fazer um teste de resistência de Constituição (CD 11 para Luz ou CD 15 para Luz do Dia), encerrando a cegueira se passar.`,
    `Esta túnica está adornada con dibujos que parecen ojos. Mientras llevas la túnica, obtienes los siguientes beneficios:

* La túnica te permite ver en todas direcciones, y tienes ventaja en las pruebas de Sabiduría (Percepción) que dependan de la vista.
* Tienes visión en la oscuridad con un alcance de 120 ft.
* Puedes ver criaturas y objetos invisibles, así como ver el Plano Etéreo, con un alcance de 120 ft.

Los ojos de la túnica no pueden cerrarse ni apartarse. Aunque puedas cerrar o apartar tus propios ojos, nunca se considera que lo estés haciendo mientras llevas esta túnica.

Un conjuro Luz lanzado sobre la túnica o un conjuro Luz del día lanzado a 5 ft o menos de ella hace que quedes cegado durante 1 minuto. Al final de cada uno de tus turnos, puedes hacer una tirada de salvación de Constitución (CD 11 para Luz o CD 15 para Luz del día), y pones fin a la ceguera si la superas.`,
  ],
  "robe-of-scintillating-colors": [
    `Este robe tem 3 cargas e recupera 1d3 cargas gastas por dia, ao amanhecer. Enquanto o veste, você pode usar uma ação e gastar 1 carga para fazer a roupa exibir um padrão mutável de tons deslumbrantes até o fim do seu próximo turno. Durante esse tempo, o robe emite luz plena em um raio de 30 ft e penumbra por mais 30 ft. As criaturas que podem ver você têm desvantagem em jogadas de ataque contra você. Além disso, qualquer criatura na luz plena que possa ver você quando o poder do robe é ativado deve passar em um teste de resistência de Sabedoria CD 15 ou ficar atordoada até o efeito acabar.`,
    `Esta túnica tiene 3 cargas y recupera 1d3 cargas gastadas cada día al amanecer. Mientras la llevas, puedes usar una acción y gastar 1 carga para hacer que la prenda muestre un diseño cambiante de tonos deslumbrantes hasta el final de tu próximo turno. Durante ese tiempo, la túnica emite luz brillante en un radio de 30 ft y luz tenue 30 ft más allá. Las criaturas que pueden verte tienen desventaja en las tiradas de ataque contra ti. Además, cualquier criatura en la luz brillante que pueda verte cuando se activa el poder de la túnica debe superar una tirada de salvación de Sabiduría CD 15 o quedar aturdida hasta que termine el efecto.`,
  ],
  "robe-of-stars": [
    `Este robe preto ou azul-escuro é bordado com pequenas estrelas brancas ou prateadas. Você tem +1 de bônus nos testes de resistência enquanto o veste.

Seis estrelas, na parte superior da frente do robe, são especialmente grandes. Enquanto veste este robe, você pode usar uma ação para arrancar uma das estrelas e usá-la para conjurar Mísseis Mágicos como uma magia de 5º círculo. Todo dia, ao anoitecer, 1d6 das estrelas retiradas reaparecem no robe.

Enquanto veste o robe, você pode usar uma ação para entrar no Plano Astral com tudo o que está vestindo e carregando. Você permanece lá até usar uma ação para voltar ao plano em que estava. Você reaparece no último espaço que ocupou ou, se esse espaço estiver ocupado, no espaço desocupado mais próximo.`,
    `Esta túnica negra o azul oscuro está bordada con pequeñas estrellas blancas o plateadas. Obtienes un bonificador de +1 a las tiradas de salvación mientras la llevas.

Seis estrellas, situadas en la parte superior delantera de la túnica, son especialmente grandes. Mientras llevas esta túnica, puedes usar una acción para arrancar una de las estrellas y usarla para lanzar Proyectil mágico como un conjuro de nivel 5. Cada día al anochecer, reaparecen en la túnica 1d6 de las estrellas retiradas.

Mientras llevas la túnica, puedes usar una acción para entrar en el Plano Astral junto con todo lo que lleves puesto y transportes. Permaneces allí hasta que uses una acción para regresar al plano en el que estabas. Reapareces en el último espacio que ocupaste o, si ese espacio está ocupado, en el espacio desocupado más cercano.`,
  ],
  "robe-of-useful-items": [
    `Este robe é coberto de remendos de tecido de várias formas e cores. Enquanto veste o robe, você pode usar uma ação para soltar um dos remendos e fazê-lo se tornar o objeto ou a criatura que ele representa. Quando o último remendo é retirado, o robe se torna uma roupa comum.

O robe tem dois de cada um dos remendos a seguir:

* Adaga
* Lanterna direcional (cheia e acesa)
* Espelho de aço
* Vara de 10 ft
* Corda de cânhamo (50 ft, enrolada)
* Saco

Além disso, o robe tem mais 4d4 remendos. O mestre escolhe os remendos ou os determina ao acaso.

* **01–08:** Bolsa com 100 PO
* **09–15:** Cofre de prata (1 ft de comprimento, 6 polegadas de largura e de profundidade) no valor de 500 PO
* **16–22:** Porta de ferro (até 10 ft de largura e 10 ft de altura, com tranca em um lado à sua escolha), que você pode colocar em uma abertura ao seu alcance; ela se ajusta à abertura, prendendo-se e criando as próprias dobradiças
* **23–30:** 10 gemas no valor de 100 PO cada
* **31–44:** Escada de mão de madeira (24 ft de comprimento)
* **45–51:** Um cavalo de montaria com alforjes
* **52–59:** Fosso (um cubo de 10 ft de lado), que você pode colocar no chão a até 10 ft de você
* **60–68:** 4 poções de cura
* **69–75:** Bote a remo (12 ft de comprimento)
* **76–83:** Pergaminho de magia com uma magia de 1º a 3º círculo
* **84–90:** 2 mastins
* **91–96:** Janela (2 ft por 4 ft, com até 2 ft de profundidade), que você pode colocar em uma superfície vertical ao seu alcance
* **97–100:** Aríete portátil`,
    `Esta túnica está cubierta de parches de tela de diversas formas y colores. Mientras llevas la túnica, puedes usar una acción para desprender uno de los parches y hacer que se convierta en el objeto o la criatura que representa. Cuando se quita el último parche, la túnica se convierte en una prenda corriente.

La túnica tiene dos de cada uno de los siguientes parches:

* Daga
* Linterna de ojo de buey (llena y encendida)
* Espejo de acero
* Pértiga de 10 ft
* Cuerda de cáñamo (50 ft, enrollada)
* Saco

Además, la túnica tiene otros 4d4 parches. El DJ elige los parches o los determina al azar.

* **01–08:** Bolsa con 100 PO
* **09–15:** Cofre de plata (1 ft de largo, 6 pulgadas de ancho y de profundidad) con un valor de 500 PO
* **16–22:** Puerta de hierro (de hasta 10 ft de ancho y 10 ft de alto, atrancada por el lado que elijas), que puedes colocar en una abertura que tengas al alcance; se adapta a la abertura, y se fija y crea sus propias bisagras
* **23–30:** 10 gemas con un valor de 100 PO cada una
* **31–44:** Escalera de mano de madera (24 ft de largo)
* **45–51:** Un caballo de monta con alforjas
* **52–59:** Foso (un cubo de 10 ft de lado), que puedes colocar en el suelo a 10 ft o menos de ti
* **60–68:** 4 pociones de curación
* **69–75:** Bote de remos (12 ft de largo)
* **76–83:** Pergamino de conjuro con un conjuro de nivel 1 a 3
* **84–90:** 2 mastines
* **91–96:** Ventana (2 ft por 4 ft, de hasta 2 ft de profundidad), que puedes colocar en una superficie vertical que tengas al alcance
* **97–100:** Ariete portátil`,
  ],
  "robe-of-the-archmagi": [
    `Esta roupa elegante é feita de um tecido requintado branco, cinza ou preto e adornada com runas prateadas. A cor do robe corresponde à tendência para a qual o item foi criado. O robe branco foi feito para os bons, o cinza para os neutros e o preto para os maus. Você não pode se sintonizar com um robe do arquimago que não corresponda à sua tendência.

Você ganha estes benefícios enquanto veste o robe:

* Se você não estiver vestindo armadura, a sua Classe de Armadura base é 15 + o seu modificador de Destreza.
* Você tem vantagem em testes de resistência contra magias e outros efeitos mágicos.
* A sua CD de resistência de magia e o seu bônus de ataque com magia aumentam em 2 cada.`,
    `Esta elegante prenda está hecha de una tela exquisita blanca, gris o negra y adornada con runas plateadas. El color de la túnica corresponde al alineamiento para el que se creó el objeto. La túnica blanca se hizo para los buenos, la gris para los neutrales y la negra para los malignos. No puedes sintonizarte con una túnica del archimago que no corresponda a tu alineamiento.

Obtienes estos beneficios mientras llevas la túnica:

* Si no llevas armadura, tu Clase de Armadura base es 15 + tu modificador de Destreza.
* Tienes ventaja en las tiradas de salvación contra conjuros y otros efectos mágicos.
* Tu CD de salvación de conjuros y tu bonificador de ataque de conjuro aumentan en 2 cada uno.`,
  ],
  "rod-of-absorption": [
    `Enquanto segura este bastão, você pode usar a sua reação para absorver uma magia que tenha só você como alvo e que não seja uma área de efeito. O efeito da magia absorvida é cancelado, e a energia da magia (não a magia em si) fica armazenada no bastão. A energia tem o mesmo círculo que a magia tinha quando foi conjurada. O bastão pode absorver e armazenar até 50 círculos de energia ao longo da existência dele. Depois de absorver 50 círculos de energia, ele não pode absorver mais. Se você for alvo de uma magia que o bastão não possa armazenar, ele não tem efeito sobre ela.

Quando se sintoniza com o bastão, você sabe quantos círculos de energia ele absorveu ao longo da existência e quantos círculos de energia de magia ele tem armazenados no momento.

Se você for um conjurador e estiver segurando o bastão, pode converter a energia armazenada nele em espaços de magia para conjurar magias que preparou ou conhece. Você só pode criar espaços de magia de círculo igual ou inferior ao dos seus próprios espaços, até o máximo de 5º círculo. Você usa os círculos armazenados no lugar dos seus espaços, mas no resto conjura a magia normalmente. Por exemplo, você pode usar 3 círculos armazenados no bastão como um espaço de magia de 3º círculo.

Um bastão recém-encontrado já tem 1d10 círculos de energia de magia armazenados. Um bastão que não possa mais absorver energia de magia e não tenha energia restante perde a magia.`,
    `Mientras sostienes esta vara, puedes usar tu reacción para absorber un conjuro que solo te tenga a ti como objetivo y que no sea un área de efecto. El efecto del conjuro absorbido se cancela, y la energía del conjuro (no el conjuro en sí) se almacena en la vara. La energía tiene el mismo nivel que tenía el conjuro cuando se lanzó. La vara puede absorber y almacenar hasta 50 niveles de energía a lo largo de su existencia. Una vez que absorbe 50 niveles de energía, no puede absorber más. Si eres el objetivo de un conjuro que la vara no puede almacenar, la vara no tiene efecto sobre ese conjuro.

Cuando te sintonizas con la vara, sabes cuántos niveles de energía ha absorbido a lo largo de su existencia y cuántos niveles de energía de conjuros tiene almacenados en ese momento.

Si eres un lanzador de conjuros y sostienes la vara, puedes convertir la energía almacenada en ella en espacios de conjuro para lanzar conjuros que hayas preparado o conozcas. Solo puedes crear espacios de conjuro de un nivel igual o inferior al de tus propios espacios, hasta un máximo de nivel 5. Usas los niveles almacenados en lugar de tus espacios, pero por lo demás lanzas el conjuro con normalidad. Por ejemplo, puedes usar 3 niveles almacenados en la vara como un espacio de conjuro de nivel 3.

Una vara recién encontrada ya tiene almacenados 1d10 niveles de energía de conjuros. Una vara que ya no puede absorber energía de conjuros y a la que no le queda energía deja de ser mágica.`,
  ],
  "rod-of-alertness": [
    `Este bastão tem uma cabeça com flanges e as propriedades a seguir.

**Prontidão.** Enquanto segura o bastão, você tem vantagem em testes de Sabedoria (Percepção) e em jogadas de iniciativa.

**Magias.** Enquanto segura o bastão, você pode usar uma ação para conjurar com ele uma das magias a seguir: Detectar o Bem e o Mal, Detectar Magia, Detectar Veneno e Doença ou Ver o Invisível.

**Aura Protetora.** Com uma ação, você pode fincar a ponta do cabo do bastão no chão, e então a cabeça dele emite luz plena em um raio de 60 ft e penumbra por mais 60 ft. Enquanto estiverem nessa luz plena, você e qualquer criatura amigável a você têm +1 de bônus na CA e nos testes de resistência e podem sentir onde está qualquer criatura hostil invisível que também esteja na luz plena.

A cabeça do bastão para de brilhar e o efeito acaba depois de 10 minutos ou quando uma criatura usa uma ação para arrancar o bastão do chão. Essa propriedade não pode ser usada de novo até o próximo amanhecer.`,
    `Esta vara tiene una cabeza con rebordes y las siguientes propiedades.

**Alerta.** Mientras sostienes la vara, tienes ventaja en las pruebas de Sabiduría (Percepción) y en las tiradas de iniciativa.

**Conjuros.** Mientras sostienes la vara, puedes usar una acción para lanzar con ella uno de los siguientes conjuros: Detectar el bien y el mal, Detectar magia, Detectar venenos y enfermedades o Ver invisibilidad.

**Aura protectora.** Como una acción, puedes clavar en el suelo el extremo del mango de la vara, tras lo cual su cabeza emite luz brillante en un radio de 60 ft y luz tenue 60 ft más allá. Mientras estéis en esa luz brillante, tú y cualquier criatura amistosa contigo tenéis un bonificador de +1 a la CA y a las tiradas de salvación y podéis percibir la ubicación de cualquier criatura hostil invisible que también esté en la luz brillante.

La cabeza de la vara deja de brillar y el efecto termina después de 10 minutos, o cuando una criatura usa una acción para arrancar la vara del suelo. Esta propiedad no puede volver a usarse hasta el próximo amanecer.`,
  ],
  "rod-of-lordly-might": [
    `Este bastão tem uma cabeça com flanges e funciona como uma maça mágica que concede +3 de bônus nas jogadas de ataque e de dano feitas com ela. O bastão tem propriedades associadas a seis botões diferentes, dispostos em fila ao longo do cabo. Ele também tem outras três propriedades, descritas abaixo.

**Seis Botões.** Você pode apertar um dos seis botões do bastão com uma ação bônus. O efeito de um botão dura até você apertar outro botão ou apertar o mesmo de novo, o que faz o bastão voltar à forma normal.

Se você apertar o **botão 1**, o bastão se torna uma língua de fogo, e uma lâmina em chamas brota da ponta oposta à cabeça com flanges.

Se você apertar o **botão 2**, a cabeça com flanges se dobra para baixo e duas lâminas em forma de lua crescente saltam para fora, transformando o bastão em um machado de batalha mágico que concede +3 de bônus nas jogadas de ataque e de dano feitas com ele.

Se você apertar o **botão 3**, a cabeça com flanges se dobra para baixo, uma ponta de lança salta da extremidade do bastão e o cabo se alonga até 6 ft, transformando o bastão em uma lança mágica que concede +3 de bônus nas jogadas de ataque e de dano feitas com ela.

Se você apertar o **botão 4**, o bastão se transforma em um mastro de escalada de até 50 ft de comprimento, como você especificar. Em superfícies duras como granito, um cravo na base e três ganchos no topo prendem o mastro. Barras horizontais de 3 polegadas de comprimento se desdobram dos lados, a cada 1 ft, formando uma escada. O mastro aguenta até 4.000 lb. Um peso maior ou a falta de uma fixação firme faz o bastão voltar à forma normal.

Se você apertar o **botão 5**, o bastão se transforma em um aríete de mão e concede a quem o usa +10 de bônus em testes de Força feitos para arrombar portas, barricadas e outras barreiras.

Se você apertar o **botão 6**, o bastão assume a forma normal ou continua nela e indica o norte magnético. (Nada acontece se essa função do bastão for usada em um lugar que não tenha norte magnético.) O bastão também informa a você a sua profundidade aproximada abaixo do solo ou a sua altura acima dele.

**Drenar Vida.** Quando acerta uma criatura com um ataque corpo a corpo usando o bastão, você pode obrigar o alvo a fazer um teste de resistência de Constituição CD 17. Se falhar, o alvo sofre 4d6 de dano necrótico a mais, e você recupera pontos de vida iguais à metade desse dano necrótico. Essa propriedade não pode ser usada de novo até o próximo amanhecer.

**Paralisar.** Quando acerta uma criatura com um ataque corpo a corpo usando o bastão, você pode obrigar o alvo a fazer um teste de resistência de Força CD 17. Se falhar, o alvo fica paralisado por 1 minuto. O alvo pode repetir o teste de resistência no fim de cada turno dele, encerrando o efeito se passar. Essa propriedade não pode ser usada de novo até o próximo amanhecer.

**Aterrorizar.** Enquanto segura o bastão, você pode usar uma ação para obrigar cada criatura que você possa ver a até 30 ft de você a fazer um teste de resistência de Sabedoria CD 17. Se falhar, o alvo fica amedrontado por você por 1 minuto. Um alvo amedrontado pode repetir o teste de resistência no fim de cada turno dele, encerrando o efeito sobre si se passar. Essa propriedade não pode ser usada de novo até o próximo amanhecer.`,
    `Esta vara tiene una cabeza con rebordes y funciona como una maza mágica que otorga un bonificador de +3 a las tiradas de ataque y de daño que se hagan con ella. La vara tiene propiedades asociadas a seis botones distintos, dispuestos en fila a lo largo del mango. También tiene otras tres propiedades, descritas más abajo.

**Seis botones.** Puedes pulsar uno de los seis botones de la vara como acción adicional. El efecto de un botón dura hasta que pulses otro botón o hasta que vuelvas a pulsar el mismo, lo que hace que la vara recupere su forma normal.

Si pulsas el **botón 1**, la vara se convierte en una lengua de fuego, y una hoja llameante brota del extremo opuesto a la cabeza con rebordes.

Si pulsas el **botón 2**, la cabeza con rebordes se pliega y salen dos hojas en forma de media luna, lo que transforma la vara en un hacha de batalla mágica que otorga un bonificador de +3 a las tiradas de ataque y de daño que se hagan con ella.

Si pulsas el **botón 3**, la cabeza con rebordes se pliega, una punta de lanza sale del extremo de la vara y el mango se alarga hasta 6 ft, lo que transforma la vara en una lanza mágica que otorga un bonificador de +3 a las tiradas de ataque y de daño que se hagan con ella.

Si pulsas el **botón 4**, la vara se transforma en una pértiga para trepar de hasta 50 ft de largo, según especifiques. En superficies tan duras como el granito, una púa en la base y tres ganchos en lo alto sujetan la pértiga. De los lados se despliegan barras horizontales de 3 pulgadas de largo, separadas 1 ft entre sí, que forman una escalera. La pértiga puede soportar hasta 4.000 lb. Un peso mayor o la falta de una sujeción firme hace que la vara recupere su forma normal.

Si pulsas el **botón 5**, la vara se transforma en un ariete de mano y otorga a quien la usa un bonificador de +10 a las pruebas de Fuerza que haga para derribar puertas, barricadas y otras barreras.

Si pulsas el **botón 6**, la vara adopta su forma normal o permanece en ella e indica el norte magnético. (No ocurre nada si esta función de la vara se usa en un lugar que no tenga norte magnético.) La vara también te hace saber tu profundidad aproximada bajo el suelo o tu altura sobre él.

**Drenar vida.** Cuando impactas a una criatura con un ataque cuerpo a cuerpo usando la vara, puedes obligar al objetivo a hacer una tirada de salvación de Constitución CD 17. Si la falla, el objetivo sufre 4d6 de daño necrótico adicional, y tú recuperas una cantidad de puntos de golpe igual a la mitad de ese daño necrótico. Esta propiedad no puede volver a usarse hasta el próximo amanecer.

**Paralizar.** Cuando impactas a una criatura con un ataque cuerpo a cuerpo usando la vara, puedes obligar al objetivo a hacer una tirada de salvación de Fuerza CD 17. Si la falla, el objetivo queda paralizado durante 1 minuto. El objetivo puede repetir la tirada de salvación al final de cada uno de sus turnos, y pone fin al efecto si la supera. Esta propiedad no puede volver a usarse hasta el próximo amanecer.

**Aterrorizar.** Mientras sostienes la vara, puedes usar una acción para obligar a cada criatura que puedas ver a 30 ft o menos de ti a hacer una tirada de salvación de Sabiduría CD 17. Si la falla, el objetivo queda asustado de ti durante 1 minuto. Un objetivo asustado puede repetir la tirada de salvación al final de cada uno de sus turnos, y pone fin al efecto sobre sí mismo si la supera. Esta propiedad no puede volver a usarse hasta el próximo amanecer.`,
  ],
};
