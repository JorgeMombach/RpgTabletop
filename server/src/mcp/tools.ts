import { FRAME_STYLES, KIND_LEVELS, LIMITS, SCENE_KINDS, SCENE_SEED_MAX, SCENE_SIZE_IDS, TERRAINS, type Scene } from "@rpg/shared";
import { McpServer, type CallToolResult } from "@modelcontextprotocol/server";
import * as z from "zod";
import type { Store } from "../store";
import { entryStorey } from "../storey";
import { ActionError } from "../validate";
import { sceneArea, type CellArea } from "./ground";
import { GUIDE_TOPICS, guideText, INSTRUCTIONS } from "./guide";
import { drawPlan } from "./plan";
import { registerEditTools } from "./editTools";
import { listPieces } from "./remove";
import { PHOTO_LIGHTS, type FindCamera, type PhotoStudio } from "./photo";
import { PREVIEW_APP, previewAppPage, type Previews } from "./preview";
import { refuse } from "./refuse";
import { blankAiScene, contentOf, copyAiScene, generateAiScene, LEVEL_NAMES, requireAiScene } from "./scenes";
import { summarize } from "./summary";

/** O que as ferramentas usam do servidor do mestre. */
export interface McpTable {
  store: Store;
  /** Manda o estado novo a quem está na mesa. */
  broadcast: () => void;
  /** Página do mestre que fotografa a cena; sem ela, só a planta. */
  findCamera?: FindCamera;
}

/** Os links de prévia e as fotos, de quem está escutando (`listener.ts`). */
export interface PreviewLinks {
  previews: Previews;
  photos: PhotoStudio;
  previewUrl: (path: string) => string;
}

const LEVEL_KEYS = [...new Set(SCENE_KINDS.flatMap((kind) => KIND_LEVELS[kind]))];
const frameSide = z.number().int().min(LIMITS.frameCells.min).max(LIMITS.frameCells.max);
const imageFlag = z.boolean().default(true).describe("false = só o texto, sem a planta");

const text = (content: string): CallToolResult => ({ content: [{ type: "text", text: content }] });

/** Recusa vira erro da ferramenta, com a mensagem do app, para a IA corrigir; o resto fica no console do servidor. */
async function answer(name: string, run: () => CallToolResult | Promise<CallToolResult>): Promise<CallToolResult> {
  try {
    return await run();
  } catch (err) {
    if (err instanceof ActionError) return { ...text(err.message), isError: true };
    console.error(`[mcp ${name}]`, err);
    return { ...text("Erro inesperado no app. Tente de outro jeito."), isError: true };
  }
}

/** A parte da área pedida que cai dentro da cena, em casas inteiras. */
function clipArea(whole: CellArea, wanted: CellArea | undefined): CellArea {
  if (!wanted) return whole;
  const col = Math.max(whole.col, wanted.col);
  const row = Math.max(whole.row, wanted.row);
  const cols = Math.min(whole.col + whole.cols, wanted.col + wanted.cols) - col;
  const rows = Math.min(whole.row + whole.rows, wanted.row + wanted.rows) - row;
  if (cols < 1 || rows < 1) refuse("Essa área fica fora da cena.");
  return { col, row, cols, rows };
}

/** Resumo e planta da cena. */
function showScene({ store }: McpTable, scene: Scene, options: { note?: string; image: boolean; area?: CellArea }): CallToolResult {
  const content = contentOf(store, scene);
  const area = clipArea(sceneArea(content), options.area);
  const lines = [summarize(scene, content, scene.id === store.game.sceneId)];
  if (options.note) lines.unshift(options.note);
  if (options.area) lines.push(listPieces(content, area));
  const result = text(lines.join("\n"));
  if (options.image) {
    const { png } = drawPlan(content, area);
    result.content.push({ type: "image", data: png.toString("base64"), mimeType: "image/png" });
  }
  return result;
}

/** O servidor MCP com as ferramentas (docs/design/mcp.md). Um por pedido: o protocolo não guarda sessão. */
export function createMcpServer(table: McpTable, version: string, { previews, previewUrl, photos }: PreviewLinks): McpServer {
  const { store, broadcast } = table;
  const server = new McpServer({ name: "jamals-tabletop", title: "Jamal's Tabletop", version }, { instructions: INSTRUCTIONS });

  const previewLine = (scene: Scene) => `Prévia no navegador do mestre (atualiza sozinha): ${previewUrl(previews.pathOf(scene))}`;

  server.registerResource("previa", PREVIEW_APP.uri, { title: "Prévia da cena", mimeType: PREVIEW_APP.mimeType }, () => ({
    contents: [{ uri: PREVIEW_APP.uri, mimeType: PREVIEW_APP.mimeType, text: previewAppPage(version) }],
  }));

  server.registerTool(
    "guide",
    {
      title: "Guia",
      description:
        "Como montar cenas e o que existe no app. Comece por interview (roteiro da conversa). generator: tipos de cena do gerador e níveis; props: objetos, luzes e casas; ground: terrenos, pisos, efeitos e climas; building: cômodos, paredes, pontes, escadas, navios e baús.",
      inputSchema: z.object({ topic: z.enum(GUIDE_TOPICS) }),
      annotations: { readOnlyHint: true, openWorldHint: false },
    },
    ({ topic }) => text(guideText(topic)),
  );

  server.registerTool(
    "list_scenes",
    {
      title: "Listar cenas",
      description: "Cenas da mesa: id, nome, tamanho, qual está aberta e em quais você pode mexer.",
      inputSchema: z.object({}),
      annotations: { readOnlyHint: true, openWorldHint: false },
    },
    () =>
      answer("list_scenes", () => {
        const lines = store.game.scenes.map((scene) => {
          const { map } = entryStorey(scene.stored ?? store.game.battle);
          const size = map.frame ? `${map.frame.cols} × ${map.frame.rows} casas` : "sem moldura";
          const owner = scene.ai ? "sua: pode ver e mudar" : "do mestre: só copiar";
          return `- ${scene.id} "${scene.name}", ${size}, ${owner}${scene.id === store.game.sceneId ? ", ABERTA NA MESA" : ""}`;
        });
        return text([`${lines.length} de ${LIMITS.scenes} cenas:`, ...lines].join("\n"));
      }),
  );

  server.registerTool(
    "create_scene",
    {
      title: "Criar cena",
      description:
        "Cria uma cena nova, sem abrir na mesa. Informe exatamente um começo: generator (cena pronta sorteada), blank (moldura vazia com um terreno) ou copyOf (cópia do mapa de outra cena, sem criaturas nem baús). Devolve o id, o resumo e a planta.",
      inputSchema: z.object({
        name: z.string().min(1).max(LIMITS.sceneName).describe("Nome da cena, no idioma do mestre"),
        generator: z
          .object({
            kind: z.enum(SCENE_KINDS),
            size: z.enum(SCENE_SIZE_IDS),
            levels: z.partialRecord(z.enum(LEVEL_KEYS), z.enum(LEVEL_NAMES)).optional().describe("Só os níveis do tipo; veja guide generator"),
            seed: z.number().int().min(0).max(SCENE_SEED_MAX).optional().describe("Para repetir uma cena; sem ela, sorteia"),
          })
          .optional(),
        blank: z
          .object({
            cols: frameSide.describe("Largura em casas"),
            rows: frameSide.describe("Altura em casas"),
            ground: z.enum(TERRAINS).optional().describe("Terreno que cobre tudo"),
            frame: z.enum(FRAME_STYLES).optional(),
          })
          .optional(),
        copyOf: z.string().optional().describe("Id da cena a copiar"),
        image: imageFlag,
      }),
      annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: false },
    },
    ({ name, generator, blank, copyOf, image }) =>
      answer("create_scene", () => {
        const starts = [generator, blank, copyOf].filter((start) => start !== undefined);
        if (starts.length !== 1) refuse("Informe exatamente um começo: generator, blank ou copyOf.");
        const create = (): { scene: Scene; note: string } => {
          if (generator) {
            const { scene, seed } = generateAiScene(store, name, generator);
            return { scene, note: `Cena criada pelo gerador, semente ${seed}.` };
          }
          if (blank) return { scene: blankAiScene(store, name, blank), note: "Cena em branco criada." };
          return { scene: copyAiScene(store, name, copyOf ?? ""), note: "Cópia criada; a original não mudou." };
        };
        const { scene, note } = create();
        broadcast();
        return showScene(table, scene, { note: `${note} ${previewLine(scene)}`, image });
      }),
  );

  server.registerTool(
    "view_scene",
    {
      title: "Ver cena",
      description:
        "Resumo em texto, foto do mapa como ele fica na mesa e planta com as casas numeradas de uma cena sua; é por ela que o mestre vê a prévia na conversa. A foto precisa da mesa do mestre aberta e leva alguns segundos. Com area, as imagens mostram só aquele pedaço, maior, e o texto lista as peças dele com os ids.",
      inputSchema: z.object({
        scene: z.string().describe("Id da cena"),
        area: z
          .object({ col: z.number().int(), row: z.number().int(), cols: z.number().int().min(1), rows: z.number().int().min(1) })
          .optional()
          .describe("Canto de cima à esquerda e tamanho, em casas"),
        image: z.boolean().default(true).describe("false = só o texto, sem imagens"),
        photo: z.boolean().default(true).describe("false = sem a foto, só a planta (mais rápido, para conferir posições)"),
        light: z
          .enum(PHOTO_LIGHTS)
          .optional()
          .describe(
            "Luz da foto. Sem ela: dia ao ar livre; cena fechada, escura como no jogo. day clareia a fechada; night mostra a noite com as luzes acesas",
          ),
      }),
      annotations: { readOnlyHint: true, openWorldHint: false },
      // só esta ferramenta desenha na conversa: com todas, cada ajuste no meio do caminho viraria uma prévia
      _meta: { ui: { resourceUri: PREVIEW_APP.uri } },
    },
    ({ scene: sceneId, area, image, photo, light }) =>
      answer("view_scene", async () => {
        const scene = requireAiScene(store, sceneId);
        const clipped = area && clipArea(sceneArea(contentOf(store, scene)), area);
        const version = previews.versionOf(scene);
        const taken = image && photo ? await photos.take(scene, { area: clipped, light }) : null;
        if (taken && "jpeg" in taken && !area) previews.keepPhoto(scene, version, taken.jpeg, store.revision);
        // a planta e o texto saem depois da foto: se a cena mudou na espera, mostram como ela está
        const shown = showScene(table, scene, { note: previewLine(scene), image, area });
        if (!taken) return shown;
        if ("reason" in taken) {
          shown.content.push({ type: "text", text: `Sem foto, só a planta: ${taken.reason}` });
          return shown;
        }
        // a foto vem antes da planta: a prévia na conversa mostra a primeira imagem
        const [summary, ...plan] = shown.content;
        const drawing = { type: "image" as const, data: taken.jpeg.toString("base64"), mimeType: "image/jpeg" };
        const order = { type: "text" as const, text: "Primeira imagem: foto do mapa, como fica na mesa. Segunda: planta com as casas numeradas." };
        return { ...shown, content: [summary, order, drawing, ...plan] };
      }),
  );

  registerEditTools(server, store, {
    answer,
    broadcast,
    show: (scene, note, image) => {
      previews.changed(scene);
      return showScene(table, scene, { note, image });
    },
  });
  return server;
}
