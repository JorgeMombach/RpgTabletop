import {
  BRIDGE_KINDS,
  CHEST_STYLES,
  FLOOR_MATERIALS,
  HOUSE_COVERS,
  HOUSE_MODELS,
  HOUSE_SIZE,
  KIND_LEVELS,
  MAP_TORCH_STYLES,
  PROP_CATEGORIES,
  PROP_CATEGORY,
  PROP_DEFAULTS,
  PROP_KINDS,
  SCENE_KINDS,
  SCENE_SIZE_IDS,
  SCENE_SIZES,
  SEE_THROUGH_WALLS,
  SHIP_KINDS,
  shipHull,
  shipSizes,
  TERRAINS,
  WALL_STYLES,
  WEATHERS,
  type LevelKey,
  type SceneKind,
} from "@rpg/shared";
import { PAINT_EFFECTS } from "./paint";

/**
 * Guia da IA do mestre (B-69): o roteiro da conversa e o catálogo, pedidos por assunto para não gastar a conversa à
 * toa. As listas saem das constantes de `shared/`: objeto novo aparece aqui sozinho.
 */

export const GUIDE_TOPICS = ["interview", "generator", "props", "ground", "building"] as const;
export type GuideTopic = (typeof GUIDE_TOPICS)[number];

/** Vai para a IA ao conectar. O começo tem que bastar sozinho: há programa que só lê os primeiros 512 caracteres. */
export const INSTRUCTIONS = `Monta mapas de batalha para RPG de mesa no Jamal's Tabletop, conversando com o mestre. Antes de criar, leia guide (topic "interview") e faça ao mestre as poucas perguntas que ele pede. Use só o que está nas listas; se o mestre pedir algo que não existe, diga e proponha o mais parecido. Você só mexe em cenas criadas por você. Quem abre a cena na mesa é o mestre, no app. Responda no idioma dele.`;

const INTERVIEW = `# Roteiro para montar uma cena

1. Perguntar pouco. Numa mensagem só, no máximo três perguntas, cada uma com uma sugestão sua: tamanho (small 30×20, medium 45×30, large 60×40 casas; cada casa costuma valer 1,5 m), clima ou ambiente, onde deve ser a luta. Se o pedido já responde, não pergunte.
2. Escolher o começo (create_scene): generator quando há tipo parecido (veja topic "generator"); blank para começar do zero; copyOf para partir de uma cena do mestre (list_scenes mostra quais).
3. Conferir. As ferramentas devolvem a planta: um esquema visto de cima, com as casas numeradas nas bordas (coluna, linha), (0, 0) no canto de cima à esquerda. Cores: telhado em vermelho-tijolo, copas em verde-escuro, porta laranja, janela azul-clara, luz amarela, ponte bege, escada clara com um ponto escuro no topo, cerca e outras paredes baixas em marrom, baú é um quadradinho dourado, contorno escuro no chão = degrau do relevo; a bolinha na ponta de uma linha clara na água é para onde ela corre, e a faixa branca é cachoeira. Compare com o pedido e com os avisos do resumo.
4. Mostrar ao mestre. Ao fim de cada rodada, chame view_scene sem area: é ela que mostra a prévia na conversa. Com a mesa do mestre aberta, vem também a foto do mapa como ele fica no jogo (com luz de dia; para ver a noite, light night, e para enxergar uma cena fechada, light day): use a foto para julgar a aparência e a planta para as posições. A primeira foto pode levar meio minuto. Sem foto, o texto diz o motivo; conte ao mestre se for a mesa fechada. Dê também o link "Prévia no navegador" na primeira vez (a página se atualiza sozinha); em programa de terminal ele é o único jeito de o mestre ver. Descreva a cena em poucas linhas, citando lugares pela numeração, e pergunte o que mudar.
5. Encerrar. Diga o nome da cena: ela já está na lista de cenas do app, e é ele quem abre.

Foto ou desenho de inspiração: se o mestre anexar uma imagem, tire dela as formas grandes (água, relevo, caminhos, construções) e a proporção. Para seguir o desenho da imagem, comece por blank com a mesma proporção (o lado maior com 45 ou 60 casas) e converta: posição na imagem ÷ largura da imagem × colunas. Se o que importa é só o clima do lugar, use o gerador mais próximo. Confira a planta com a imagem antes de mostrar. Avise que o resultado é inspirado, não uma cópia.

Ajustar: a cada pedido, mude só o que foi pedido e mostre de novo.
- "Um pouco mais para cá": view_scene com area para achar o id, depois place com move e by.
- "Uma casinha no meio": place com houses e clearProps.
- "Uma montanha ali": paint, relief, level 3, polygon com slope 1 ou 2 e soft false.
- "Um rio": paint, terrain water, path de lado a lado com flows e clearProps; se quiser o meio fundo, outro path igual, mais estreito, com waterDark.
- "Uma cachoeira": paint, um penhasco (relief, soft false) e um rio que o cruza; a queda aparece sozinha (veja topic "ground").
- "Uma taverna por dentro", "uma sala": build com rooms (veja topic "building"). "A porta mais para a direita": place com move e by no id da porta.
- "Uma ponte": place com bridges, com as pontas em terra. "Um baú aqui": place com chests; diga que ele vai vazio e que o mestre põe o tesouro.
- "Lava", "teia", "chão congelado": paint, layer effect.
- "Mais árvores": scatter. "Uma pilha de ouro": place com o objeto coins.
- "Não gostei": undo.
Cada passada cobre as anteriores: pinte trilha antes do rio que a corta.
Ordem que dá certo: terreno e água, relevo, pisos e píer, cômodos e paredes, pontes, escadas e navios, casas, objetos com lugar certo, espalhar o resto, luzes, clima. A cena da mesa em combate não muda.

O que não existe no app: prédios de vários andares (uma cena por andar, ligadas pela mesma escada), lava como terreno (o mais perto é o efeito fire), criaturas e o tesouro dos baús (são do mestre), e hora do dia por cena (o relógio é da mesa: quem acerta é o mestre).`;

/** O que cada linha do gerador controla, com os três valores. */
const LEVEL_NOTES: Record<LevelKey, string> = {
  rooms: "salas",
  clutter: "decorações",
  entrance: "entrada: low nenhuma, normal escada por cima, high corredor pelo lado",
  halls: "salões",
  water: "água",
  chambers: "cômodos",
  furniture: "mobília",
  mess: "bagunça",
  trees: "árvores",
  glade: "tamanho da clareira",
  stones: "pedras",
  riverWidth: "largura do rio",
  seaShare: "quanto da cena é mar",
  rocks: "rochas",
  islands: "ilhas",
  boats: "barcos e destroços",
  dunes: "dunas",
  oasis: "oásis: low nenhum, normal pequeno, high grande",
  crops: "plantações",
  buildings: "construções: low casa, normal casa e celeiro, high sítio completo",
  ramparts: "muralha: low simples, normal com passarela, high fortificada",
  moat: "fosso: low nenhum, normal seco, high com água",
  houses: "casas",
  landmark: "marco: low nenhum, normal canal, high muralha",
  interiors: "casas com interior mobiliado",
};

const KIND_NOTES: Record<SceneKind, string> = {
  dungeon: "masmorra de salas e corredores",
  cave: "caverna",
  tavern: "taverna por dentro",
  forest: "floresta",
  clearing: "clareira na mata",
  field: "campo aberto",
  farm: "fazenda",
  gates: "portões e muralha de uma cidade",
  city: "ruas e casas de cidade",
  river: "campo cortado por um rio",
  desert: "deserto",
  coast: "praia e mar",
  sea: "mar aberto",
};

function generatorGuide(): string {
  const sizes = SCENE_SIZE_IDS.map((size) => `${size} ${SCENE_SIZES[size].cols}×${SCENE_SIZES[size].rows}`).join(", ");
  const kinds = SCENE_KINDS.map((kind) => `- ${kind} (${KIND_NOTES[kind]}): ${KIND_LEVELS[kind].join(", ")}`);
  const used = [...new Set(SCENE_KINDS.flatMap((kind) => KIND_LEVELS[kind]))].map((key) => `- ${key}: ${LEVEL_NOTES[key]}`);
  return [
    "# Gerador de cenas",
    `Tamanhos: ${sizes}.`,
    "Tipos e os níveis (levels) que cada um aceita; cada nível é low, normal ou high, e o que faltar fica normal:",
    ...kinds,
    "O que cada nível controla:",
    ...used,
    "A mesma semente (seed) com as mesmas opções repete a cena; outra semente dá uma variação.",
  ].join("\n");
}

function propsGuide(): string {
  const describe = (category: string) =>
    PROP_KINDS.filter((kind) => PROP_CATEGORY[kind] === category)
      .map((kind) => {
        const { above, blocks, foot, size } = PROP_DEFAULTS[kind];
        const marks = `${above ? "^" : ""}${blocks ? "#" : ""}`;
        return `${kind}${marks} ${Math.round(foot * size * 20) / 10}`;
      })
      .join(", ");
  return [
    "# Objetos",
    "O número é a largura do pé, em casas. ^ fica por cima dos personagens (copa); # tapa a visão.",
    ...PROP_CATEGORIES.map((category) => `- ${category}: ${describe(category)}`),
    `Luzes: ${MAP_TORCH_STYLES.join(", ")}.`,
    `Casas de telhado, vistas só por cima (formato colunas×linhas): ${HOUSE_MODELS.map((model) => `${model} ${HOUSE_SIZE[model].cols}×${HOUSE_SIZE[model].rows}`).join(", ")}; coberturas: ${HOUSE_COVERS.join(", ")}.`,
  ].join("\n");
}

function groundGuide(): string {
  return [
    "# Chão, efeitos e clima",
    `Terrenos: ${TERRAINS.join(", ")}. water é rasa, waterDark é funda, sea é mar.`,
    `Pisos: ${FLOOR_MATERIALS.join(", ")}. plank e plankWide sobre a água viram píer; flagstone vira cais; os outros não vão na água. Peça em cima de píer pode.`,
    "Relevo: level -2 a 3, 1 é uma encosta baixa e 3 uma montanha. soft true = morro; false = penhasco de pedra. slope faz os degraus sozinho: level 3 com slope 2 sobe de 2 em 2 casas até o alto. level -1 ou -2 faz vala ou cratera.",
    "Cachoeira: não é peça nem material. Aparece sozinha onde a água cruza a beira de um penhasco (soft false), com pelo menos 1 casa de água em cima e 2 embaixo; em morro (soft true) não há queda. Vários degraus com slope dão uma queda em cada. Um poço no pé (ellipse de water) combina. O resumo diz onde cada queda ficou; sem a linha Cachoeiras, a água não cruzou o penhasco.",
    "Dunas: layer dunes, level 1 a 3, sobre areia.",
    "Caminho de terra: terrain packedEarth, path com width 1.5 a 2.5. Praia: sand na beira do mar, um path mais largo pintado antes da água.",
    `Efeitos (layer effect), em casas inteiras, por cima do chão: ${PAINT_EFFECTS.join(", ")}. São só desenho: não dão dano. erase tira os da forma.`,
    `Climas: ${Object.keys(WEATHERS).join(", ")}.`,
  ].join("\n");
}

function buildingGuide(): string {
  const hulls = SHIP_KINDS.flatMap((kind) =>
    shipSizes(kind).map((size) => {
      const { length, beam } = shipHull({ kind, size });
      return `${kind} ${size} ${length}×${Math.round(beam * 20) / 10}`;
    }),
  );
  return [
    "# Construções",
    "Coordenadas de parede são cantos do grid: um cômodo de [10, 5] a [18, 11] tem 8×6 casas por dentro.",
    "Cômodo: build com rooms. Lados: north em cima, south embaixo, west à esquerda, east à direita. Em doors e windows, at é a coluna (north, south) ou a linha (west, east) do meio do vão; sem at, o meio do lado.",
    "Vários cômodos: encoste um no outro (a parede comum é uma só) e abra a porta entre eles num dos dois. Comece pelo contorno da casa e divida por dentro.",
    "Formas livres (torre, caverna, muralha): build com walls, points e closed; o piso vai com paint, layer floor, polygon e smooth false.",
    `Desenhos de parede: ${WALL_STYLES.join(", ")}. Deixam ver através: ${SEE_THROUGH_WALLS.join(", ")}. Muralha: rampart com thickness 1. Paliçada: palisade. Casa: wood ou brick. Masmorra: stone. Caverna: rock.`,
    "Mover ou redimensionar um cômodo: remove com kinds walls e area do tamanho dele, depois build de novo. Porta e janela se movem com place, move e by.",
    "Mobília: place com props, um pouco para dentro da parede (a peça encostada fica a uns 0.6 do canto). Luz de parede: lights com sconce.",
    `Pontes: ${BRIDGE_KINDS.join(", ")}; de 1 a 40 casas, largura 1 a 3.`,
    "Escadas: path (reta ou com viradas), spiral (caracol) e ladder (de mão); points vai do pé ao topo. No relevo, cruze o degrau: o pé embaixo e o topo em cima, com umas 2 casas por nível. Em chão plano, exit up ou down leva a outro andar.",
    `Navios (comprimento×largura em casas): ${hulls.join(", ")}. Ponha em água funda (sea ou waterDark); no convés cabem objetos e baús. No máximo 4 por cena.`,
    `Baús: ${CHEST_STYLES.join(", ")}; um por casa, sempre vazios.`,
  ].join("\n");
}

export function guideText(topic: GuideTopic): string {
  switch (topic) {
    case "interview":
      return INTERVIEW;
    case "generator":
      return generatorGuide();
    case "props":
      return propsGuide();
    case "ground":
      return groundGuide();
    case "building":
      return buildingGuide();
  }
}
