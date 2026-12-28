// Amostra para o dono revisar o tom (B-90, etapa 1). Formato em scripts/srd51/spells.mjs:
// text = [pt, es]; higher = em círculos ou níveis superiores; material = componente material.
export default {
  "fire-bolt": {
    text: [
      "Você arremessa uma centelha de fogo em uma criatura ou objeto dentro do alcance. Faça um ataque à distância com magia contra o alvo. Se acertar, o alvo sofre 1d10 de dano de fogo. Um objeto inflamável atingido pela magia pega fogo se ninguém o estiver vestindo ou carregando.",
      "Lanzas una chispa de fuego a una criatura u objeto dentro del alcance. Haz un ataque de conjuro a distancia contra el objetivo. Si impactas, el objetivo sufre 1d10 de daño de fuego. Un objeto inflamable alcanzado por el conjuro se prende si nadie lo lleva puesto o encima.",
    ],
    higher: [
      "O dano da magia aumenta em 1d10 quando você chega ao 5º nível (2d10), ao 11º (3d10) e ao 17º (4d10).",
      "El daño del conjuro aumenta en 1d10 cuando alcanzas el nivel 5 (2d10), el 11 (3d10) y el 17 (4d10).",
    ],
  },
  "cure-wounds": {
    text: [
      "Uma criatura que você tocar recupera pontos de vida iguais a 1d8 + o seu modificador de habilidade de conjuração. A magia não tem efeito em mortos-vivos nem em constructos.",
      "Una criatura que toques recupera tantos puntos de golpe como 1d8 + tu modificador por aptitud mágica. El conjuro no afecta a muertos vivientes ni a constructos.",
    ],
    higher: [
      "Quando você conjura esta magia usando um espaço de 2º círculo ou superior, a cura aumenta em 1d8 para cada círculo acima do 1º.",
      "Cuando lanzas este conjuro con un espacio de nivel 2 o superior, la curación aumenta en 1d8 por cada nivel por encima del 1.",
    ],
  },
  bless: {
    material: ["um borrifo de água benta", "unas gotas de agua bendita"],
    text: [
      "Você abençoa até três criaturas à sua escolha dentro do alcance. Sempre que um alvo fizer uma jogada de ataque ou um teste de resistência antes de a magia acabar, ele pode rolar um d4 e somar o resultado à jogada ou ao teste.",
      "Bendices hasta a tres criaturas de tu elección dentro del alcance. Cada vez que un objetivo haga una tirada de ataque o de salvación antes de que termine el conjuro, puede tirar un d4 y sumar el resultado a esa tirada.",
    ],
    higher: [
      "Quando você conjura esta magia usando um espaço de 2º círculo ou superior, pode escolher uma criatura a mais para cada círculo acima do 1º.",
      "Cuando lanzas este conjuro con un espacio de nivel 2 o superior, puedes elegir una criatura más por cada nivel por encima del 1.",
    ],
  },
  fireball: {
    material: ["uma bolinha de guano de morcego e enxofre", "una bolita de guano de murciélago y azufre"],
    text: [
      "Um risco brilhante sai do seu dedo até um ponto à sua escolha dentro do alcance e, com um rugido grave, vira uma explosão de chamas. Cada criatura em uma esfera de 20 ft de raio centrada nesse ponto deve fazer um teste de resistência de Destreza. Quem falha sofre 8d6 de dano de fogo; quem passa sofre metade. O fogo contorna cantos. Ele incendeia os objetos inflamáveis da área que ninguém esteja vestindo ou carregando.",
      "Un destello brillante sale de tu dedo hacia un punto de tu elección dentro del alcance y, con un rugido grave, estalla en llamas. Cada criatura en una esfera de 20 ft de radio centrada en ese punto debe hacer una tirada de salvación de Destreza. Si falla, sufre 8d6 de daño de fuego; si la supera, la mitad. El fuego dobla las esquinas. Prende los objetos inflamables del área que nadie lleve puestos o encima.",
    ],
    higher: [
      "Quando você conjura esta magia usando um espaço de 4º círculo ou superior, o dano aumenta em 1d6 para cada círculo acima do 3º.",
      "Cuando lanzas este conjuro con un espacio de nivel 4 o superior, el daño aumenta en 1d6 por cada nivel por encima del 3.",
    ],
  },
  "magic-missile": {
    text: [
      "Você cria três dardos brilhantes de energia mágica. Cada dardo acerta uma criatura à sua escolha que você possa ver dentro do alcance e causa 1d4 + 1 de dano de energia. Os dardos acertam todos ao mesmo tempo, e você pode mandá-los contra uma só criatura ou contra várias.",
      "Creas tres dardos brillantes de fuerza mágica. Cada dardo impacta a una criatura de tu elección que puedas ver dentro del alcance y le causa 1d4 + 1 de daño de fuerza. Los dardos impactan todos a la vez, y puedes dirigirlos contra una sola criatura o contra varias.",
    ],
    higher: [
      "Quando você conjura esta magia usando um espaço de 2º círculo ou superior, ela cria um dardo a mais para cada círculo acima do 1º.",
      "Cuando lanzas este conjuro con un espacio de nivel 2 o superior, crea un dardo más por cada nivel por encima del 1.",
    ],
  },
  shield: {
    text: [
      "Uma barreira invisível de energia mágica surge e protege você. Até o começo do seu próximo turno, você tem +5 de bônus na CA, inclusive contra o ataque que desencadeou a magia, e não sofre dano de Mísseis Mágicos.",
      "Una barrera invisible de fuerza mágica aparece y te protege. Hasta el comienzo de tu próximo turno tienes un bonificador de +5 a la CA, incluso contra el ataque que desencadenó el conjuro, y no sufres daño de Proyectil mágico.",
    ],
  },
  "lightning-bolt": {
    material: ["um tufo de pelo e um bastão de âmbar, cristal ou vidro", "un mechón de pelo y una varilla de ámbar, cristal o vidrio"],
    text: [
      "Um relâmpago em linha, com 100 ft de comprimento e 5 ft de largura, sai de você na direção que escolher. Cada criatura na linha deve fazer um teste de resistência de Destreza. Quem falha sofre 8d6 de dano elétrico; quem passa sofre metade. O relâmpago incendeia os objetos inflamáveis da área que ninguém esteja vestindo ou carregando.",
      "Un relámpago en línea, de 100 ft de largo y 5 ft de ancho, sale de ti en la dirección que elijas. Cada criatura en la línea debe hacer una tirada de salvación de Destreza. Si falla, sufre 8d6 de daño de relámpago; si la supera, la mitad. El relámpago prende los objetos inflamables del área que nadie lleve puestos o encima.",
    ],
    higher: [
      "Quando você conjura esta magia usando um espaço de 4º círculo ou superior, o dano aumenta em 1d6 para cada círculo acima do 3º.",
      "Cuando lanzas este conjuro con un espacio de nivel 4 o superior, el daño aumenta en 1d6 por cada nivel por encima del 3.",
    ],
  },
  "spirit-guardians": {
    material: ["um símbolo sagrado", "un símbolo sagrado"],
    text: [
      "Você chama espíritos para protegê-lo. Eles voam ao seu redor, a até 15 ft de distância, enquanto a magia durar. Se você é bom ou neutro, a forma espectral deles parece angelical ou feérica (você escolhe). Se é mau, parecem demoníacos.\n\nAo conjurar a magia, você pode escolher quantas criaturas quiser, entre as que consegue ver, para não serem afetadas. O deslocamento de uma criatura afetada cai pela metade na área. Quando ela entra na área pela primeira vez em um turno ou começa o turno dela ali, deve fazer um teste de resistência de Sabedoria. Se falhar, sofre 3d8 de dano radiante (se você é bom ou neutro) ou 3d8 de dano necrótico (se é mau). Se passar, sofre metade.",
      "Invocas espíritus para que te protejan. Revolotean a tu alrededor, a una distancia de hasta 15 ft, mientras dure el conjuro. Si eres bueno o neutral, su forma espectral parece angelical o feérica (tú eliges). Si eres malvado, parecen infernales.\n\nAl lanzar el conjuro puedes elegir tantas criaturas como quieras, de entre las que puedas ver, para que no se vean afectadas. La velocidad de una criatura afectada se reduce a la mitad en el área. Cuando entra en el área por primera vez en un turno o empieza su turno en ella, debe hacer una tirada de salvación de Sabiduría. Si falla, sufre 3d8 de daño radiante (si eres bueno o neutral) o 3d8 de daño necrótico (si eres malvado). Si la supera, sufre la mitad.",
    ],
    higher: [
      "Quando você conjura esta magia usando um espaço de 4º círculo ou superior, o dano aumenta em 1d8 para cada círculo acima do 3º.",
      "Cuando lanzas este conjuro con un espacio de nivel 4 o superior, el daño aumenta en 1d8 por cada nivel por encima del 3.",
    ],
  },
  counterspell: {
    text: [
      "Você tenta interromper uma criatura que está conjurando uma magia. Se a magia for de 3º círculo ou inferior, ela falha e não tem efeito. Se for de 4º círculo ou superior, faça um teste de habilidade usando a sua habilidade de conjuração. A CD é 10 + o círculo da magia. Se passar, a magia da criatura falha e não tem efeito.",
      "Intentas interrumpir a una criatura que está lanzando un conjuro. Si el conjuro es de nivel 3 o inferior, falla y no tiene efecto. Si es de nivel 4 o superior, haz una prueba de característica con tu aptitud mágica. La CD es 10 + el nivel del conjuro. Si la superas, el conjuro de la criatura falla y no tiene efecto.",
    ],
    higher: [
      "Quando você conjura esta magia usando um espaço de 4º círculo ou superior, a magia interrompida não tem efeito se o círculo dela for igual ou inferior ao do espaço que você usou.",
      "Cuando lanzas este conjuro con un espacio de nivel 4 o superior, el conjuro interrumpido no tiene efecto si su nivel es igual o inferior al del espacio que has usado.",
    ],
  },
  "misty-step": {
    text: [
      "Envolto por um instante em uma névoa prateada, você se teletransporta até 30 ft para um espaço desocupado que possa ver.",
      "Envuelto por un instante en una niebla plateada, te teletransportas hasta 30 ft a un espacio desocupado que puedas ver.",
    ],
  },
};
