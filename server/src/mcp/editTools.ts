import {
  BRIDGE_KINDS,
  CHEST_STYLES,
  FLOOR_MATERIALS,
  HOUSE_COVERS,
  HOUSE_MODELS,
  LIMITS,
  MAP_TORCH_COLORS,
  MAP_TORCH_STYLES,
  PROP_KINDS,
  RELIEF_LEVELS,
  SHIP_KINDS,
  SHIP_SIZES,
  STAIR_EXITS,
  STAIR_MATERIALS,
  STAIR_SHAPES,
  TERRAINS,
  WALL_STYLES,
  WALL_THICKNESS,
  WEATHERS,
  type Scene,
  type WeatherId,
} from "@rpg/shared";
import type { CallToolResult, McpServer } from "@modelcontextprotocol/server";
import * as z from "zod";
import { build, OPENING_WIDTH, ROOM_SIDES } from "./building";
import type { SceneDraft } from "./draft";
import { editScene, UNDO_STEPS, undoScene } from "./edit";
import { PAINT_LAYERS, PAINT_MATERIALS, paint } from "./paint";
import { place, scatter, SCATTER_MAX } from "./pieces";
import { remove, REMOVE_GROUPS } from "./remove";
import { SHAPE_LIMITS } from "./shapes";

/** Ferramentas que mudam uma cena da IA (B-69, fase 2). */

export interface EditTable {
  answer: (name: string, run: () => CallToolResult) => Promise<CallToolResult>;
  show: (scene: Scene, note: string, image: boolean) => CallToolResult;
  broadcast: () => void;
}

const WEATHER_IDS = Object.keys(WEATHERS).filter((id): id is WeatherId => id in WEATHERS);

const position = z.number().min(-LIMITS.gridCoord).max(LIMITS.gridCoord);
// par simples: há programa de IA que não entende tupla no esquema
const point = z.array(position).length(2);
const { min: minWidth, max: maxWidth } = SHAPE_LIMITS.width;
const shape = z.object({
  path: z.array(point).min(2).max(SHAPE_LIMITS.points).optional(),
  width: z.number().min(minWidth).max(maxWidth).optional().describe(`Largura do path; sem ela, ${SHAPE_LIMITS.defaultWidth}`),
  rect: z.object({ from: point, to: point }).optional(),
  ellipse: z.object({ center: point, radii: z.array(z.number().min(0.5).max(LIMITS.frameCells.max)).length(2) }).optional(),
  polygon: z.array(point).min(3).max(SHAPE_LIMITS.points).optional(),
  smooth: z.boolean().optional().describe("Curva pelos pontos de path e polygon; false = cantos retos. Padrão true"),
});
const SHAPE_NOTE = "Só um de path, rect, ellipse ou polygon. Pontos [coluna, linha] em casas; pode passar da moldura";
const sceneId = z.string().describe("Id da cena (só as suas)");
const image = z.boolean().default(true).describe("false = só o texto, sem a planta");
const piecePlace = { col: position, row: position };
const rotation = z.number().min(-360).max(360).optional().describe("Graus, sentido do relógio");
const propSize = z.number().min(LIMITS.propSize.min).max(LIMITS.propSize.max).optional().describe("Escala; sem ela, a normal do objeto");
const propKind = z.enum(PROP_KINDS);
const wallLook = {
  style: z.enum(WALL_STYLES).optional().describe("Desenho da parede; sem ele, o da cena"),
  thickness: z.number().min(WALL_THICKNESS.min).max(WALL_THICKNESS.max).optional(),
};
const openingWidth = z.number().min(OPENING_WIDTH.min).max(OPENING_WIDTH.max).optional().describe("Casas; padrão 1");
const doorState = { open: z.boolean().optional(), locked: z.boolean().optional(), secret: z.boolean().optional().describe("Só o mestre vê") };
const windowState = { closed: z.boolean().optional().describe("Persiana fechada") };
const onSide = {
  side: z.enum(ROOM_SIDES).describe("north é em cima"),
  at: position.optional().describe("Meio do vão: coluna em north e south, linha em east e west; sem ele, o meio do lado"),
  width: openingWidth,
};
const atWall = { at: point.describe("Meio do vão, em cima de uma parede"), width: openingWidth };
const stripWidth = z.number().int().min(1).max(3).optional().describe("Casas; padrão 2");
const annotations = { readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: false };

export function registerEditTools(server: McpServer, store: Parameters<typeof editScene>[0], table: EditTable) {
  const { answer, show, broadcast } = table;
  /** Muda a cena, avisa a mesa e responde com o que mudou, o resumo e a planta. */
  const change = (name: string, id: string, withImage: boolean, edit: (draft: SceneDraft) => string) =>
    answer(name, () => {
      let note = "";
      const { scene, changed } = editScene(store, id, (draft) => {
        note = edit(draft);
      });
      if (changed) broadcast();
      return show(scene, changed ? note : `${note} A cena ficou igual.`, withImage);
    });

  server.registerTool(
    "paint",
    {
      title: "Pintar o chão",
      description:
        "Pinta terreno, piso, relevo, dunas ou efeitos (fogo, gelo, teia...), em passadas aplicadas na ordem. Rio: terrain, water, path com flows. Píer: floor, plank, sobre a água. Monte ou montanha: relief com level e slope. Detalhes em guide ground.",
      inputSchema: z.object({
        scene: sceneId,
        strokes: z
          .array(
            z.object({
              layer: z.enum(PAINT_LAYERS),
              shape: shape.describe(SHAPE_NOTE),
              material: z.enum(PAINT_MATERIALS).optional().describe("terrain, floor e effect; erase apaga. Os de cada um estão em guide ground"),
              level: z
                .number()
                .int()
                .min(RELIEF_LEVELS.min)
                .max(RELIEF_LEVELS.max)
                .optional()
                .describe("relief: -2 (fundo) a 3 (alto), 0 aplaina; dunes: altura 0 a 3"),
              soft: z.boolean().optional().describe("relief: true = encosta suave (padrão), false = penhasco"),
              slope: z
                .number()
                .min(0)
                .max(10)
                .optional()
                .describe("relief: casas entre um degrau e o seguinte, subindo da borda para o meio; 0 = tudo no mesmo nível"),
              vertical: z.boolean().optional().describe("floor: tábuas na vertical"),
              flows: z.boolean().optional().describe("path de água: a água corre do primeiro ponto ao último"),
              clearProps: z.boolean().optional().describe("Tira os objetos que estão na forma"),
            }),
          )
          .min(1)
          .max(20),
        image,
      }),
      annotations,
    },
    ({ scene, strokes, image: withImage }) => change("paint", scene, withImage, (draft) => paint(draft, strokes)),
  );

  server.registerTool(
    "build",
    {
      title: "Construir",
      description:
        "Ergue cômodos (paredes, piso, portas e janelas de uma vez) e paredes soltas, abre portas, janelas e vãos em paredes que já existem, e muda as que há (change, pelo id). Cômodos vizinhos dividem a parede sozinhos. Tudo ou nada. Só interiores e muros: casa vista por cima é place com houses.",
      inputSchema: z.object({
        scene: sceneId,
        rooms: z
          .array(
            z.object({
              from: point.describe("Um canto"),
              to: point.describe("O canto oposto; use casas inteiras"),
              ...wallLook,
              floor: z.enum(FLOOR_MATERIALS).optional(),
              vertical: z.boolean().optional().describe("Tábuas na vertical"),
              clearProps: z.boolean().optional().describe("Tira os objetos que estão dentro"),
              doors: z
                .array(z.object({ ...onSide, ...doorState }))
                .max(20)
                .optional(),
              windows: z
                .array(z.object({ ...onSide, ...windowState }))
                .max(20)
                .optional(),
            }),
          )
          .max(40)
          .optional(),
        walls: z
          .array(
            z.object({
              points: z.array(point).min(2).max(SHAPE_LIMITS.points).describe("Cantos, ligados por paredes retas"),
              closed: z.boolean().optional().describe("Liga o último ao primeiro"),
              ...wallLook,
            }),
          )
          .max(40)
          .optional(),
        doors: z
          .array(z.object({ ...atWall, ...doorState }))
          .max(60)
          .optional(),
        windows: z
          .array(z.object({ ...atWall, ...windowState }))
          .max(60)
          .optional(),
        gaps: z.array(z.object(atWall)).max(60).optional().describe("Passagens sem porta"),
        change: z
          .array(
            z.object({
              ids: z.array(z.string()).min(1).max(LIMITS.walls),
              style: z
                .enum([...WALL_STYLES, "scene"])
                .optional()
                .describe("scene = o desenho da cena"),
              ...doorState,
              ...windowState,
              fill: z.boolean().optional().describe("Porta ou janela vira parede"),
            }),
          )
          .max(40)
          .optional(),
        image,
      }),
      annotations,
    },
    ({ scene, image: withImage, ...input }) => change("build", scene, withImage, (draft) => build(draft, input)),
  );

  server.registerTool(
    "place",
    {
      title: "Colocar e mover peças",
      description:
        "Põe objetos, casas de telhado, luzes, pontes, escadas, navios e baús vazios em lugares exatos, e move, gira ou redimensiona peças que já existem (move, pelo id; view_scene com area lista os ids). O que não couber volta com o motivo; o resto vale.",
      inputSchema: z.object({
        scene: sceneId,
        props: z
          .array(z.object({ kind: propKind, ...piecePlace, size: propSize, rotation }))
          .max(100)
          .optional(),
        houses: z
          .array(z.object({ model: z.enum(HOUSE_MODELS), cover: z.enum(HOUSE_COVERS).optional(), ...piecePlace, rotation }))
          .max(30)
          .optional()
          .describe("Lugar do centro; encaixa no grid"),
        lights: z
          .array(z.object({ style: z.enum(MAP_TORCH_STYLES), color: z.enum(MAP_TORCH_COLORS).optional(), ...piecePlace }))
          .max(LIMITS.mapTorches)
          .optional()
          .describe("sconce só junto de uma parede; as outras, fora dela"),
        bridges: z
          .array(z.object({ kind: z.enum(BRIDGE_KINDS).optional(), from: point, to: point, width: stripWidth }))
          .max(LIMITS.bridges)
          .optional()
          .describe("De margem a margem, com as pontas em terra"),
        stairs: z
          .array(
            z.object({
              shape: z.enum(STAIR_SHAPES).optional().describe("path (padrão), spiral ou ladder"),
              points: z
                .array(point)
                .min(2)
                .max(LIMITS.stairPoints)
                .describe("Do pé ao topo; spiral: centro e um ponto da borda; ladder: só pé e topo, de 1 a 4 casas"),
              width: stripWidth,
              material: z.enum(STAIR_MATERIALS).optional(),
              exit: z
                .enum(STAIR_EXITS)
                .optional()
                .describe("Em chão plano: some para cima (up), para baixo (down), ou chega a um piso alto (landing). No relevo ela segue o chão"),
            }),
          )
          .max(LIMITS.stairs)
          .optional(),
        ships: z
          .array(
            z.object({
              kind: z.enum(SHIP_KINDS),
              size: z.enum(SHIP_SIZES).optional().describe("galleon só tem large"),
              ...piecePlace,
              rotation,
              rigging: z.boolean().optional().describe("false = sem mastros e velas"),
            }),
          )
          .max(LIMITS.ships)
          .optional()
          .describe("Lugar do meio do casco; giro 0 = proa para a direita"),
        chests: z
          .array(
            z.object({
              style: z.enum(CHEST_STYLES),
              ...piecePlace,
              name: z.string().min(1).max(LIMITS.chestName).optional(),
              locked: z.boolean().optional(),
              hidden: z.boolean().optional().describe("Só o mestre vê"),
            }),
          )
          .max(LIMITS.chests)
          .optional()
          .describe("A casa do baú. Vai vazio: o que tem dentro é o mestre que põe"),
        move: z
          .array(
            z.object({
              id: z.string(),
              col: position.optional(),
              row: position.optional(),
              by: point.optional().describe("Quantas casas andar: [colunas, linhas]"),
              rotation,
              size: propSize,
            }),
          )
          .max(100)
          .optional(),
        clearProps: z.boolean().optional().describe("Tira os objetos que ficarem debaixo das casas novas"),
        image,
      }),
      annotations,
    },
    ({ scene, image: withImage, ...input }) => change("place", scene, withImage, (draft) => place(draft, input)),
  );

  server.registerTool(
    "scatter",
    {
      title: "Espalhar objetos",
      description:
        "Espalha objetos ao acaso numa área (mata, pedras, flores), desviando de água, paredes, casas, pisos, pontes e outros objetos. Melhor que place para muitos.",
      inputSchema: z.object({
        scene: sceneId,
        area: shape.optional().describe(`Sem ela, a cena toda. ${SHAPE_NOTE}`),
        kinds: z
          .array(z.object({ kind: propKind, weight: z.number().min(0.1).max(100).optional().describe("Peso no sorteio; padrão 1") }))
          .min(1)
          .max(12),
        count: z.number().int().min(1).max(SCATTER_MAX),
        gap: z.number().min(0).max(20).optional().describe("Folga entre objetos, em casas; padrão 0,3"),
        on: z.array(z.enum(TERRAINS)).min(1).optional().describe("Só nestes terrenos; para a água, liste a água"),
        avoid: z.array(z.enum(TERRAINS)).optional().describe("Terrenos a evitar, como o da trilha"),
        onFloor: z.boolean().optional().describe("true = pode cair em cima de piso"),
        seed: z.number().int().min(0).optional(),
        image,
      }),
      annotations,
    },
    ({ scene, image: withImage, ...input }) => change("scatter", scene, withImage, (draft) => scatter(draft, input)),
  );

  server.registerTool(
    "remove",
    {
      title: "Tirar peças",
      description:
        "Tira peças pelos ids, ou por tipo (kinds), na cena toda ou só numa area. walls leva as portas e janelas junto. Chão se apaga com paint e material erase.",
      inputSchema: z.object({
        scene: sceneId,
        ids: z.array(z.string()).min(1).max(LIMITS.props).optional(),
        kinds: z
          .array(z.enum([...REMOVE_GROUPS, ...PROP_KINDS]))
          .min(1)
          .optional()
          .describe("props = todos os objetos"),
        area: shape.optional().describe(`Limita kinds a um pedaço. ${SHAPE_NOTE}`),
        image,
      }),
      annotations: { ...annotations, destructiveHint: true },
    },
    ({ scene, image: withImage, ...input }) => change("remove", scene, withImage, (draft) => remove(draft, input)),
  );

  server.registerTool(
    "set_weather",
    {
      title: "Clima",
      description: "Clima da cena; muda só o que vier. A hora do dia é da mesa: quem acerta é o mestre, no app.",
      inputSchema: z.object({
        scene: sceneId,
        weather: z.enum(["none", ...WEATHER_IDS]).optional(),
        intensity: z.number().min(LIMITS.weatherIntensity.min).max(LIMITS.weatherIntensity.max).optional(),
        wind: z
          .number()
          .min(LIMITS.weatherWind.min)
          .max(LIMITS.weatherWind.max)
          .optional()
          .describe("Graus: negativo para a esquerda, positivo para a direita"),
        moon: z.boolean().optional().describe("Noite com luar"),
        indoor: z.boolean().optional().describe("Lugar fechado: sem luz do dia"),
      }),
      annotations: { ...annotations, idempotentHint: true },
    },
    ({ scene, weather, ...rest }) =>
      change("set_weather", scene, false, (draft) => {
        draft.act("weather:set", { ...rest, ...(weather !== undefined && { kind: weather === "none" ? null : weather }) });
        const { kind, intensity, wind, moon, indoor } = draft.battle.weather;
        return `Clima: ${kind ?? "nenhum"}, intensidade ${intensity}, vento ${wind}, luar ${moon ? "sim" : "não"}, lugar fechado ${indoor ? "sim" : "não"}.`;
      }),
  );

  server.registerTool(
    "undo",
    {
      title: "Desfazer",
      description: `Desfaz os seus últimos passos nesta cena (até ${UNDO_STEPS}; cada chamada que mudou a cena é um). Recusa se o mestre mexeu depois.`,
      inputSchema: z.object({ scene: sceneId, steps: z.number().int().min(1).max(UNDO_STEPS).default(1), image }),
      annotations: { ...annotations, destructiveHint: true },
    },
    ({ scene: id, steps, image: withImage }) =>
      answer("undo", () => {
        const { scene, undone, left, blocked } = undoScene(store, id, steps);
        broadcast();
        const stopped = blocked ? " Parei aí: o mestre mexeu na cena antes disso." : "";
        return show(scene, `Desfeito(s) ${undone} passo(s); dá para desfazer mais ${left}.${stopped}`, withImage);
      }),
  );
}
