import express from "express";
import { randomBytes } from "node:crypto";
import { mkdirSync, writeFileSync } from "node:fs";
import { createServer, type IncomingMessage } from "node:http";
import { join as joinPath } from "node:path";
import { Server, type Socket } from "socket.io";
import {
  type Handout,
  LIMITS,
  type ActionName,
  type ActionResult,
  type ClientToServerEvents,
  type GridPos,
  type JoinPayload,
  type JoinResult,
  type ScreenJoinPayload,
  type ScreenJoinResult,
  type SessionFile,
  type MapPoint,
  type Ruler,
  type ServerToClientEvents,
  APP_VERSION,
  ANY_PLAYER,
} from "@rpg/shared";
import { handlers } from "./actions";
import { createMcpControl, type McpSettings } from "./mcp/control";
import { PHOTO_WAIT_MS, type AskPhoto } from "./mcp/photo";
import { applyAction, failure } from "./actions/apply";
import { hostInfo, isLoopback, roleOf, type RoleRules } from "./net";
import { isTableOrigin, usesLocalAddress } from "./origin";
import { exportSession, importSession } from "./session-file";
import { requireSavable, serveSessionRoute } from "./sessionRoute";
import { exportKit } from "./actions/kits";
import { exportScene } from "./actions/sceneFiles";
import { checkSheets } from "./actions/sheetFiles";
import { rollLootFor } from "./actions/tables";
import { worldOf } from "./actions/world";
import { CATALOG, catalogDetails, catalogItemDetails, catalogSpellDetails, ITEM_CATALOG, SPELL_CATALOG } from "./catalog/srd51";
import { Store, toPublic, type ServerPlayer } from "./store";
import { areaSpellOf, validArea } from "./validate";
import { ActionError, cleanName } from "./validate";

import { serveClient } from "./static";
import { refreshLibrary, soundSource } from "./actions/sound";
import { playerCharacter, whoIs } from "./actions/dice";
import { handoutFor } from "./actions/handout";
import { audioType, saveSound, soundPath } from "./sounds";
import { journalFor, viewFor } from "./view";
import { trackLastSeen, updateSight } from "./sight";
import { collectHits, type HpMemory } from "./hits";
import { createBroadcastQueue } from "./broadcastQueue";
import { syncTurnClock } from "./turnClock";
import { settleScreens } from "./screenStorey";
import { createStoreyCast } from "./storeyCast";

interface SocketData {
  playerId?: string;
  /** Telão (B-94); nunca junto com `playerId`. */
  screenId?: string;
  /** Página do mestre que sabe fotografar a cena para a IA: quando se ofereceu (vale a última). */
  photoSince?: number;
  /** Hora do último ping (limite de frequência). */
  lastPing?: number;
}

export type AppServer = Server<ClientToServerEvents, ServerToClientEvents, object, SocketData>;
export type AppSocket = Socket<ClientToServerEvents, ServerToClientEvents, object, SocketData>;

export interface AppOptions {
  port: number;
  maxPlayers: number;
  /** Pasta com o build do client; se não existir, só o socket fica disponível. */
  clientDist?: string;
  /** Chave de mestre (ADR-12); sem ela, uma aleatória é gerada. */
  gmKey?: string;
  /** localhost vira mestre (padrão: sim). */
  gmLoopback?: boolean;
  /** Endereços de convite fixos (ex.: Docker). */
  publicUrls?: string[];
  /** Listar os IPs desta máquina como convite (padrão: sim; no Docker, não). */
  detectAddresses?: boolean;
  /** Pasta de sons do mestre (E25); sem ela, só os sons gerados pelo app. */
  soundsDir?: string | null;
  /** Só no desenvolvimento: pasta onde a foto do mapa (`rpgDev.foto`) é gravada; sem ela, as rotas `/__dev` não existem. */
  devPhotos?: string;
  /** Conexão com a IA do mestre (ADR-29); sem ela, a porta padrão e desligada. */
  mcp?: McpSettings;
}

/** A mesa no ar, para quem a hospeda guardar cópias dela (B-73, `desktop/src/tableCopies.ts`). */
export interface RunningTable {
  /** Conta as alterações do que vai no arquivo; 0 = mesa em que ninguém mexeu. */
  revision(): number;
  /** Quantas sessões já foram carregadas: outro número, outra mesa. */
  loads(): number;
  exportSession(): SessionFile;
  /** A mesa até essa alteração está guardada. */
  markSaved(revision: number): void;
  /** Troca a mesa pela do arquivo, com o mestre que está nela. */
  restore(file: unknown): ActionResult;
}

/** Nome de foto aceito: letras, números, hífen e sublinhado (nada de caminho). */
const DEV_PHOTO_NAME = /^[\w-]{1,80}$/;
const PNG_PREFIX = "data:image/png;base64,";

function validRuler(raw: unknown): Ruler | null {
  const r = raw as Ruler | null;
  const ok = (p: GridPos | undefined) =>
    !!p && Number.isInteger(p.col) && Number.isInteger(p.row) && Math.abs(p.col) <= LIMITS.gridCoord && Math.abs(p.row) <= LIMITS.gridCoord;
  return r && ok(r.from) && ok(r.to) ? { from: { col: r.from.col, row: r.from.row }, to: { col: r.to.col, row: r.to.row } } : null;
}

function validPoint(raw: unknown): MapPoint | null {
  const p = raw as MapPoint | null;
  const ok = (n: unknown) => typeof n === "number" && Number.isFinite(n) && Math.abs(n) <= LIMITS.gridCoord;
  return p && ok(p.col) && ok(p.row) ? { col: p.col, row: p.row } : null;
}

/** Intervalo mínimo entre dois pings da mesma conexão (evita enxurrada). */
const PING_GAP_MS = 400;

export function createApp(opts: AppOptions) {
  const app = express();
  const httpServer = createServer(app);
  const io: AppServer = new Server(httpServer, {
    // Imagens de mapa, sons e arquivos de cena viajam pelo socket. Vale também para os jogadores: a sessão inteira, que
    // passa disto, carrega por HTTP (`sessionRoute.ts`).
    maxHttpBufferSize: 50e6,
    // O client do Socket.IO já vai no bundle do front; não servimos o arquivo avulso.
    serveClient: false,
  });
  // Só a página da própria mesa conversa com o servidor. Aqui, e não no `allowRequest` do Socket.IO, porque ele só
  // confere o primeiro pedido da conexão; os seguintes (polling e troca para WebSocket) passariam sem conferência.
  const refusedOrigins = new Set<string>();
  io.engine.use((req: IncomingMessage, _res: unknown, next: (err?: Error) => void) => {
    if (isTableOrigin(req.headers, opts.publicUrls)) return next();
    const origin = req.headers.origin ?? "";
    // um aviso por origem, com teto: a página recusada tenta de novo sem parar
    if (!refusedOrigins.has(origin) && refusedOrigins.size < 20) {
      refusedOrigins.add(origin);
      console.warn(`Conexão recusada: a página veio de ${origin}, que não é um endereço da mesa. Se for, inclua em PUBLIC_URLS.`);
    }
    next(new Error("Origem recusada."));
  });
  const store = new Store(opts.maxPlayers);
  const rules: RoleRules = {
    gmKey: opts.gmKey ?? randomBytes(12).toString("base64url"),
    gmLoopback: opts.gmLoopback ?? true,
  };
  const detect = opts.detectAddresses ?? true;
  let host = hostInfo(opts.port, rules.gmKey, opts.publicUrls, detect);
  const startedAt = Date.now();
  // Contagem do loot: quando o tempo acaba, resolve e manda o estado novo a todos.
  store.schedule = (ms, fn) => {
    setTimeout(() => {
      fn();
      broadcast();
    }, ms).unref?.();
  };
  store.soundsDir = opts.soundsDir ?? null;
  refreshLibrary(store);

  // Healthcheck (Docker) e diagnóstico rápido.
  app.get("/healthz", (_req, res) => {
    res.json({
      ok: true,
      version: APP_VERSION,
      uptimeSec: Math.round((Date.now() - startedAt) / 1000),
      players: store.connectedPlayerCount(),
    });
  });

  // Foto do mapa no desenvolvimento (skill teste-visual): o client manda o PNG e ele vai para a pasta, para o agente
  // ler a imagem inteira. Só com a pasta configurada (o `--dev` configura) e só do próprio computador.
  const devPhotos = opts.devPhotos;
  if (devPhotos) {
    // Pelo proxy do Vite toda conexão vem desta máquina; o endereço usado separa quem abriu por `localhost`.
    const fromThisComputer = (request: express.Request) => isLoopback(request.socket.remoteAddress) && usesLocalAddress(request.headers);
    app.post("/__dev/foto", express.json({ limit: "60mb" }), (req, res) => {
      if (!fromThisComputer(req)) return void res.status(403).end();
      const body: unknown = req.body;
      const name = typeof body === "object" && body !== null && "name" in body ? body.name : null;
      const dataUrl = typeof body === "object" && body !== null && "dataUrl" in body ? body.dataUrl : null;
      if (typeof name !== "string" || !DEV_PHOTO_NAME.test(name) || typeof dataUrl !== "string" || !dataUrl.startsWith(PNG_PREFIX)) {
        return void res.status(400).json({ error: "Nome (letras, números, - e _) e PNG em data URL." });
      }
      mkdirSync(devPhotos, { recursive: true });
      const file = joinPath(devPhotos, `${name}.png`);
      writeFileSync(file, Buffer.from(dataUrl.slice(PNG_PREFIX.length), "base64"));
      res.json({ path: file });
    });
    // Quantas conexões entraram na mesa (B-01): o teste de desempenho avisa quando há outra aba do app aberta, que
    // redesenha a cena pesada junto e piora a medição (o `npm run dev` abre uma sozinho).
    app.get("/__dev/conexoes", (req, res) => {
      if (!fromThisComputer(req)) return void res.status(403).end();
      res.json({ connections: io.sockets.adapter.rooms.get(SESSION_ROOM)?.size ?? 0 });
    });
  }

  // Arquivos da pasta de sons (E25): só para quem está na sessão (token de quem entrou).
  app.get("/sons/:name", (req, res) => {
    const token = typeof req.query.t === "string" ? req.query.t : "";
    if (!store.soundsDir || !(store.findByToken(token) ?? store.findScreen(token))) return void res.status(403).end();
    const file = soundPath(store.soundsDir, req.params.name);
    if (!file || !store.soundLibrary?.includes(req.params.name)) return void res.status(404).end();
    res.type(audioType(file) ?? "application/octet-stream");
    res.sendFile(file, { maxAge: 0 }, (err) => {
      if (err && !res.headersSent) res.status(404).end();
    });
  });

  serveSessionRoute(app, { store, rules, publicUrls: opts.publicUrls, load: loadSession });
  serveClient(app, opts.clientDist);

  /** Sala com todos os sockets que já entraram na sessão. */
  const SESSION_ROOM = "session";
  let sentHandoutVersion = 0;
  /** O último cartão enviado: quem o via recebe o fechamento; quem não via não recebe nada (B-92). */
  let sentHandout: Handout | null = null;
  let sentJournalVersion = 0;
  const hpMemory: HpMemory = new Map();

  /** Mestre vendo como um jogador (Passo 11): conexão do mestre → id do jogador. */
  const viewAs = new Map<string, string>();
  /** Quem entra sem personagem: só existe para o mestre conferir a visão com a mesa vazia. Nunca entra em `store.players`. */
  const anyPlayer: ServerPlayer = { id: ANY_PLAYER, name: "", role: "player", token: "", sockets: new Set() };

  /** O jogador que esta conexão do mestre escolheu ver; quem saiu da mesa, ou virou mestre, não conta. */
  function viewedBy(socketId: string): ServerPlayer | undefined {
    const id = viewAs.get(socketId);
    const target = id === ANY_PLAYER ? anyPlayer : store.players.get(id ?? "");
    return target?.role === "player" ? target : undefined;
  }

  const cast = createStoreyCast({
    store,
    io,
    eyesOf: (socketId, viewer) => viewedBy(socketId) ?? viewer,
  });

  /** O estado que o jogador recebe, para a conexão do mestre que pediu (ou `null`, se ele saiu). */
  function sendPreview(sid: string) {
    const target = viewedBy(sid);
    if (!target) {
      viewAs.delete(sid);
      io.to(sid).emit("view:preview", null);
      return;
    }
    io.to(sid).emit("view:preview", viewFor(store, target, host));
  }

  /** A página do mestre que tira a foto da cena para a IA (ADR-29); conferida a cada pedido, porque o papel pode mudar. */
  function findCamera(): AskPhoto | null {
    const pages = [...io.sockets.sockets.values()].filter(
      (socket) => socket.data.photoSince !== undefined && store.players.get(socket.data.playerId ?? "")?.role === "gm",
    );
    const page = pages.sort((a, b) => (b.data.photoSince ?? 0) - (a.data.photoSince ?? 0))[0];
    return page ? (request) => page.timeout(PHOTO_WAIT_MS).emitWithAck("photo:take", request) : null;
  }

  // As ações juntam os envios de uma rajada num só (B-70); o resto (entrar, carregar, sair...) envia na hora.
  const broadcastQueue = createBroadcastQueue(sendState);
  const mcp = createMcpControl({ store, broadcast: () => broadcastQueue.soon(), findCamera }, opts.mcp ?? { port: 3939, host: "127.0.0.1", key: null });
  function broadcast() {
    broadcastQueue.now();
  }

  /** Todos os que recebem a mesa: o mestre, os jogadores e os telões. */
  const viewers = () => [...store.players.values(), ...store.screens.values()];

  function sendState() {
    // Visão dos personagens (névoa): recalcula se alguém andou ou uma porta mexeu, e guarda o explorado.
    for (const storey of store.game.battle.storeys) {
      updateSight(store, storey);
      trackLastSeen(store, storey);
    }
    settleScreens(store);
    syncTurnClock(store);
    // O que o mestre mostra para a mesa também vai à parte (pode ter imagem) e só quando muda.
    if (store.handoutVersion !== sentHandoutVersion) {
      sentHandoutVersion = store.handoutVersion;
      for (const player of viewers()) {
        const card = handoutFor(store.handout, player);
        if (card || handoutFor(sentHandout, player)) for (const sid of player.sockets) io.to(sid).emit("handout", card);
      }
      sentHandout = store.handout;
    }
    cast.sendGround();
    // Diário da campanha (Passo 14): fora do estado, só quando muda; cada um recebe o que pode ler.
    const journalChanged = store.journalVersion !== sentJournalVersion;
    sentJournalVersion = store.journalVersion;
    // Golpes e curas (L6): cada um recebe só os dos tokens que enxerga (oculto e coberto pela névoa ficam de fora).
    // Com a regra "Esconder dano e cura dos inimigos", o jogador recebe só os dos aliados.
    const hits = collectHits(store, hpMemory);
    const hideFoes = store.game.rules.hideFoeHits;
    for (const player of viewers()) {
      if (player.sockets.size === 0) continue;
      const view = viewFor(store, player, host);
      const foes = hideFoes && player.role !== "gm" ? [] : [...view.battle.mobs, ...view.battle.npcs];
      // Quem está em outro andar não tem onde mostrar o número (B-88).
      const seen = new Set([...view.allies, ...foes].filter((c) => !c.storeyId).map((c) => c.id));
      const mine = hits.filter((h) => seen.has(h.id));
      for (const sid of player.sockets) {
        io.to(sid).emit("state:full", view);
        if (journalChanged && !store.screens.has(player.id)) io.to(sid).emit("journal", journalFor(store, player));
        if (mine.length) io.to(sid).emit("fx:hp", mine);
        if (viewAs.has(sid)) sendPreview(sid);
      }
    }
    cast.announceTaken();
  }

  function detach(socket: AppSocket) {
    const { playerId, screenId } = socket.data;
    if (!playerId && !screenId) return;
    if (playerId) store.players.get(playerId)?.sockets.delete(socket.id);
    // O telão vale enquanto a página estiver aberta.
    if (screenId && store.screens.get(screenId)?.sockets.has(socket.id)) store.screens.delete(screenId);
    socket.data.playerId = undefined;
    socket.data.screenId = undefined;
    cast.forget(socket.id);
    void socket.leave(SESSION_ROOM);
  }

  /** O que vai à parte do estado, para quem acabou de entrar. A imagem e o chão vão com o primeiro estado. */
  function sendTable(socket: AppSocket, viewer: ServerPlayer) {
    void socket.join(SESSION_ROOM);
    const card = handoutFor(store.handout, viewer);
    if (card) socket.emit("handout", card);
  }

  /** Telão (B-94): sem conferir endereço nem chave, porque recebe menos que um jogador, até no computador do mestre. */
  function joinScreen(socket: AppSocket, payload: ScreenJoinPayload): ScreenJoinResult {
    detach(socket);
    // A página que voltou de uma queda toma o lugar da conexão que ficou para trás, em vez de contar duas vezes.
    const old = typeof payload?.screenToken === "string" ? store.findScreen(payload.screenToken) : undefined;
    if (!old && store.screens.size >= LIMITS.screens) return { ok: false, error: "Todos os telões já estão abertos: feche um deles." };
    if (old) {
      for (const sid of old.sockets) {
        const left = io.sockets.sockets.get(sid);
        if (!left) continue;
        left.emit("screen:moved");
        detach(left);
      }
      store.screens.delete(old.id);
    }
    const screen = store.createScreen();
    screen.sockets.add(socket.id);
    socket.data.screenId = screen.id;
    sendTable(socket, screen);
    return { ok: true, screenToken: screen.token };
  }

  function join(socket: AppSocket, payload: JoinPayload): JoinResult {
    const name = cleanName(payload?.name);
    if (!name) return { ok: false, error: "invalid_name" };

    const role = roleOf(socket.handshake, rules, payload?.gmKey);
    detach(socket);

    let player: ServerPlayer | undefined;
    if (role === "gm") {
      // Só existe um mestre: toda conexão local assume essa identidade.
      player = store.findGm() ?? store.createPlayer(name, "gm");
    } else {
      const known = payload.sessionToken ? store.findByToken(payload.sessionToken) : undefined;
      if (known?.role === "player") player = known;
      const alreadyOnline = player !== undefined && player.sockets.size > 0;
      if (!alreadyOnline && store.connectedPlayerCount() >= store.maxPlayers) {
        return { ok: false, error: "room_full" };
      }
      // Sessão carregada de arquivo: entrar com o nome do personagem salvo reassume ele (E18).
      player ??= store.findClaimable(name) ?? store.createPlayer(name, "player");
      player.claimByName = undefined;
    }

    player.name = name;
    player.sockets.add(socket.id);
    socket.data.playerId = player.id;
    sendTable(socket, player);
    socket.emit("journal", journalFor(store, player));
    return { ok: true, self: toPublic(player), sessionToken: player.token };
  }

  /** Executa uma ação de quem está na sessão; quem chama pede o envio do novo estado (junto com a rajada, B-70). */
  function runAction(socket: AppSocket, name: ActionName, payload: unknown): ActionResult {
    const player = socket.data.playerId ? store.players.get(socket.data.playerId) : undefined;
    if (!player) return { ok: false, error: socket.data.screenId ? "O telão só mostra a mesa." : "Entre na sessão primeiro." };
    return applyAction(store, player, name, payload);
  }

  function markSaved(revision: number) {
    // só sobe: um aviso atrasado de um arquivo mais velho não apaga alterações feitas depois dele
    if (!Number.isInteger(revision) || revision > store.revision || revision <= store.savedRevision) return;
    store.savedRevision = revision;
    broadcast();
  }

  let loads = 0;

  /** Troca a mesa pela do arquivo e avisa a todos. Devolve os ids das cenas. */
  function loadSession(gm: ServerPlayer, file: unknown): ActionResult {
    try {
      importSession(store, gm, file);
    } catch (err) {
      if (err instanceof ActionError) return failure(err);
      console.error("[session:import]", err);
      return { ok: false, error: "Arquivo inválido." };
    }
    // a mesa agora é a do arquivo: nada a salvar
    store.revision++;
    store.savedRevision = store.revision;
    loads++;
    broadcast();
    return { ok: true, ids: store.game.scenes.map((scene) => scene.id) };
  }

  io.on("connection", (socket: AppSocket) => {
    socket.on("session:probe", (payload, ack) => {
      if (typeof ack === "function") ack({ role: roleOf(socket.handshake, rules, payload?.gmKey) });
    });

    socket.on("session:join", (payload, ack) => {
      if (typeof ack !== "function") return;
      const result = join(socket, payload);
      ack(result);
      if (result.ok) broadcast();
    });

    socket.on("screen:join", (payload, ack) => {
      if (typeof ack !== "function") return;
      ack(joinScreen(socket, payload));
      // Também recusado: a conexão pode ter deixado de ser um jogador.
      broadcast();
    });

    // Só para quem já entrou: a imagem é da sessão.
    socket.on("map:imageRequest", () => {
      if (socket.data.playerId || socket.data.screenId) cast.sendImage(socket.id);
    });

    for (const name of Object.keys(handlers) as ActionName[]) {
      // O tipo do evento varia por ação; o handler valida o payload.
      (socket.on as (ev: string, fn: (payload: unknown, ack?: unknown) => void) => void)(name, (payload, ack) => {
        const result = runAction(socket, name, payload);
        // A resposta sai depois do estado que a ação mudou, como antes de juntar os envios.
        const answer = typeof ack === "function" ? () => ack(result) : undefined;
        if (result.ok) broadcastQueue.soon(answer);
        else broadcastQueue.reply(answer ?? (() => socket.emit("toast", { kind: "error", text: result.error })));
      });
    }

    // Régua: efêmera, só repassada para os outros do mesmo andar (não entra no estado).
    socket.on("ruler:update", (ruler) => {
      const player = socket.data.playerId ? store.players.get(socket.data.playerId) : undefined;
      if (!player) return;
      cast.ruler(socket.id, { playerId: player.id, name: whoIs(store, player), ruler: validRuler(ruler) });
    });

    // Ping: efêmero, para todos do mesmo andar (quem pingou também vê o próprio).
    socket.on("map:ping", (raw) => {
      const player = socket.data.playerId ? store.players.get(socket.data.playerId) : undefined;
      const at = validPoint(raw);
      const now = Date.now();
      if (!player || !at || now - (socket.data.lastPing ?? 0) < PING_GAP_MS) return;
      socket.data.lastPing = now;
      // "Olhem aqui": só o mestre leva a visão de todos os que estão no andar.
      const look = player.role === "gm" && (raw as { look?: unknown } | null)?.look === true;
      // Jogador com personagem: o ping sai na cor do token dele (B-61), o mesmo personagem do nome; o mestre não manda cor.
      const color = player.role === "gm" ? undefined : playerCharacter(store, player)?.color;
      const near = cast.alongside(socket.id);
      const ping = { playerId: player.id, name: whoIs(store, player), at, ...(look && { look }), ...(color && { color }) };
      const away = look ? cast.playersAway(near).map((missing) => whoIs(store, missing)) : [];
      if (near.length > 0) socket.emit("ping", { ...ping, ...(away.length > 0 && { away }) });
      const others = near.filter((socketId) => socketId !== socket.id);
      if (others.length > 0) io.to(others).emit("ping", ping);
    });

    socket.on("area:update", (area, spell) => {
      const player = socket.data.playerId ? store.players.get(socket.data.playerId) : undefined;
      if (!player) return;
      const valid = validArea(area);
      // O nome da magia do mestre não sai dele: o inimigo que mira não a entrega antes da hora (B-98).
      const spellName = valid && player.role !== "gm" ? areaSpellOf(spell) : undefined;
      cast.area(socket.id, { playerId: player.id, name: whoIs(store, player), area: valid, ...(spellName && { spell: spellName }) });
    });

    // Salvar e carregar sessão (E18): só o mestre.
    socket.on("session:export", (ack) => {
      if (typeof ack !== "function") return;
      const player = socket.data.playerId ? store.players.get(socket.data.playerId) : undefined;
      if (player?.role !== "gm") return ack({ ok: false, error: "Só o mestre salva a sessão." });
      const file = exportSession(store);
      try {
        requireSavable(file);
      } catch (err) {
        if (err instanceof ActionError) return ack(failure(err));
        throw err;
      }
      ack({ ok: true, file, revision: store.revision });
    });

    socket.on("session:saved", (revision, ack) => {
      if (typeof ack !== "function") return;
      const player = socket.data.playerId ? store.players.get(socket.data.playerId) : undefined;
      if (player?.role !== "gm") return ack({ ok: false, error: "Só o mestre salva a sessão." });
      markSaved(revision);
      ack({ ok: true });
    });

    socket.on("session:import", (file, ack) => {
      if (typeof ack !== "function") return;
      const player = socket.data.playerId ? store.players.get(socket.data.playerId) : undefined;
      if (player?.role !== "gm") return ack({ ok: false, error: "Só o mestre carrega uma sessão." });
      ack(loadSession(player, file));
    });

    // A terra de um mundo, para a janela *Mapa do mundo* (é pesada: só vai a quem abre). O jogador só recebe a do mundo
    // liberado.
    socket.on("world:ground", (worldId, ack) => {
      if (typeof ack !== "function") return;
      const player = socket.data.playerId ? store.players.get(socket.data.playerId) : undefined;
      const allowed = player?.role === "gm" || (player && worldId === store.game.sharedWorldId);
      const world = allowed ? worldOf(store, worldId) : undefined;
      ack(world ? { ok: true, ground: world.ground } : { ok: false, error: "Este mapa do mundo não existe mais." });
    });

    // Conexão com a IA do mestre (ADR-29): só ele liga, desliga e vê a chave.
    socket.on("mcp:status", (ack) => {
      if (typeof ack !== "function") return;
      const player = socket.data.playerId ? store.players.get(socket.data.playerId) : undefined;
      if (player?.role !== "gm") return ack({ ok: false, error: "Sem permissão para essa ação." });
      ack({ ok: true, mcp: mcp.status() });
    });

    socket.on("photo:offer", () => {
      socket.data.photoSince = Date.now();
    });

    socket.on("mcp:set", (change: unknown, ack) => {
      if (typeof ack !== "function") return;
      const player = socket.data.playerId ? store.players.get(socket.data.playerId) : undefined;
      if (player?.role !== "gm") return ack({ ok: false, error: "Sem permissão para essa ação." });
      const asked = typeof change === "object" && change !== null ? change : {};
      const done = "newKey" in asked && asked.newKey === true ? mcp.newKey() : "on" in asked && typeof asked.on === "boolean" ? mcp.setOn(asked.on) : null;
      if (!done) return ack({ ok: false, error: "Ação desconhecida." });
      done
        .then((status) => ack({ ok: true, mcp: status }))
        .catch((err: unknown) => {
          if (err instanceof ActionError) return ack(failure(err));
          console.error("[mcp:set]", err);
          ack({ ok: false, error: "Ação inválida." });
        });
    });

    // Catálogo de monstros (Passo 12): só o mestre; o cliente pede ao abrir a aba.
    socket.on("catalog:list", (ack) => {
      if (typeof ack !== "function") return;
      const player = socket.data.playerId ? store.players.get(socket.data.playerId) : undefined;
      if (player?.role !== "gm") return ack({ ok: false, error: "Sem permissão para essa ação." });
      ack({ ok: true, collections: CATALOG });
    });

    socket.on("catalog:details", (id, ack) => {
      if (typeof ack !== "function") return;
      const player = socket.data.playerId ? store.players.get(socket.data.playerId) : undefined;
      if (player?.role !== "gm") return ack({ ok: false, error: "Sem permissão para essa ação." });
      ack({ ok: true, details: typeof id === "string" ? catalogDetails(id) : null });
    });

    // Catálogo de magias (B-90): os jogadores também leem; basta estar na mesa.
    const joined = () => !!socket.data.playerId && store.players.has(socket.data.playerId);
    socket.on("catalog:spells", (ack) => {
      if (typeof ack !== "function") return;
      ack(joined() ? { ok: true, spells: SPELL_CATALOG } : { ok: false, error: "Sem permissão para essa ação." });
    });

    socket.on("catalog:spell", (id, ack) => {
      if (typeof ack !== "function") return;
      if (!joined()) return ack({ ok: false, error: "Sem permissão para essa ação." });
      ack({ ok: true, details: typeof id === "string" ? catalogSpellDetails(id) : null });
    });

    // Catálogo de itens (B-100): o mesmo das magias.
    socket.on("catalog:items", (ack) => {
      if (typeof ack !== "function") return;
      ack(joined() ? { ok: true, items: ITEM_CATALOG } : { ok: false, error: "Sem permissão para essa ação." });
    });

    socket.on("catalog:item", (id, ack) => {
      if (typeof ack !== "function") return;
      if (!joined()) return ack({ ok: false, error: "Sem permissão para essa ação." });
      ack({ ok: true, details: typeof id === "string" ? catalogItemDetails(id) : null });
    });

    // Resumo da sessão (B-95): os momentos têm o que os jogadores não viram; só o mestre recebe.
    socket.on("journal:recap", (ack) => {
      if (typeof ack !== "function") return;
      const player = socket.data.playerId ? store.players.get(socket.data.playerId) : undefined;
      if (player?.role !== "gm") return ack({ ok: false, error: "Sem permissão para essa ação." });
      ack({ ok: true, moments: store.game.moments });
    });

    socket.on("scene:export", (sceneId, ack) => {
      if (typeof ack !== "function") return;
      const player = socket.data.playerId ? store.players.get(socket.data.playerId) : undefined;
      if (player?.role !== "gm") return ack({ ok: false, error: "Sem permissão para essa ação." });
      try {
        ack({ ok: true, file: exportScene(store, player.id, sceneId) });
      } catch (err) {
        if (err instanceof ActionError) return ack(failure(err));
        throw err;
      }
    });

    socket.on("kit:export", (kitId, ack) => {
      if (typeof ack !== "function") return;
      const player = socket.data.playerId ? store.players.get(socket.data.playerId) : undefined;
      if (player?.role !== "gm") return ack({ ok: false, error: "Sem permissão para essa ação." });
      try {
        ack({ ok: true, file: exportKit(store, kitId) });
      } catch (err) {
        if (err instanceof ActionError) return ack(failure(err));
        throw err;
      }
    });

    // Loot de uma tabela para o baú que o mestre está editando (Passo 13): devolve o loot; o log muda.
    socket.on("table:rollLoot", (req, ack) => {
      if (typeof ack !== "function") return;
      const player = socket.data.playerId ? store.players.get(socket.data.playerId) : undefined;
      if (!player) return ack({ ok: false, error: "Sem permissão para essa ação." });
      try {
        const loot = rollLootFor(store, player, req);
        broadcast();
        ack({ ok: true, loot });
      } catch (err) {
        if (err instanceof ActionError) return ack(failure(err));
        console.error("[table:rollLoot]", err);
        ack({ ok: false, error: "Não deu para rolar a tabela." });
      }
    });

    // Ver como jogador (Passo 11): só o mestre; null volta à visão dele.
    socket.on("view:as", (playerId) => {
      const player = socket.data.playerId ? store.players.get(socket.data.playerId) : undefined;
      if (player?.role !== "gm") return;
      if (typeof playerId !== "string") {
        viewAs.delete(socket.id);
        cast.sendGround();
        socket.emit("view:preview", null);
        return;
      }
      viewAs.set(socket.id, playerId);
      cast.sendGround();
      sendPreview(socket.id);
    });
    socket.on("disconnect", () => viewAs.delete(socket.id));

    // Fichas em arquivo (Fase 4): confere o arquivo antes de importar (a importação é a ação `sheets:import`).
    socket.on("sheets:check", (file, ack) => {
      if (typeof ack !== "function") return;
      const player = socket.data.playerId ? store.players.get(socket.data.playerId) : undefined;
      if (!player) return ack({ ok: false, error: "Entre na sessão primeiro." });
      try {
        ack({ ok: true, ...checkSheets(store, player, file) });
      } catch (err) {
        if (err instanceof ActionError) return ack(failure(err));
        console.error("[sheets:check]", err);
        ack({ ok: false, error: "Arquivo inválido." });
      }
    });

    // Som (E25): efeito de uma vez para todos e upload de arquivo para a pasta. Só o mestre.
    socket.on("sound:sfx", (source, ack) => {
      if (typeof ack !== "function") return;
      const player = socket.data.playerId ? store.players.get(socket.data.playerId) : undefined;
      if (player?.role !== "gm") return ack({ ok: false, error: "Só o mestre toca sons." });
      try {
        io.to(SESSION_ROOM).emit("sound:sfx", soundSource(store, source, false));
      } catch (err) {
        if (err instanceof ActionError) return ack(failure(err));
        throw err;
      }
      ack({ ok: true });
    });

    socket.on("sound:upload", (file, ack) => {
      if (typeof ack !== "function") return;
      const player = socket.data.playerId ? store.players.get(socket.data.playerId) : undefined;
      if (player?.role !== "gm") return ack({ ok: false, error: "Só o mestre adiciona sons." });
      if (!store.soundsDir) return ack({ ok: false, error: "A pasta de sons não está configurada (opção --sounds-dir)." });
      try {
        saveSound(store.soundsDir, file?.name, file?.data);
      } catch (err) {
        if (err instanceof ActionError) return ack(failure(err));
        console.error("[sound:upload]", err);
        return ack({ ok: false, error: "Não consegui gravar o arquivo na pasta de sons." });
      }
      refreshLibrary(store);
      broadcast();
      ack({ ok: true });
    });

    socket.on("session:leave", () => {
      const { playerId, screenId } = socket.data;
      detach(socket);
      // O mestre vê quantos telões há.
      if (screenId) broadcast();
      if (!playerId) return;
      cast.erase(playerId);
      broadcast();
    });

    socket.on("disconnect", () => {
      const { playerId, screenId } = socket.data;
      detach(socket);
      if (screenId) broadcast();
      if (!playerId) return;
      // A mesma pessoa pode ter outra conexão (mesa e janela do log): o desenho dela só some com a última.
      if (!store.players.get(playerId)?.sockets.size) {
        cast.erase(playerId);
      }
      broadcast();
    });
  });

  const table: RunningTable = {
    revision: () => store.revision,
    loads: () => loads,
    exportSession: () => exportSession(store),
    markSaved,
    restore(file) {
      const gm = [...store.players.values()].find((player) => player.role === "gm" && player.sockets.size > 0);
      return gm ? loadSession(gm, file) : { ok: false, error: "Só o mestre carrega uma sessão." };
    },
  };

  return {
    table,
    app,
    httpServer,
    io,
    store,
    rules,
    get host() {
      return host;
    },
    /** Atualiza a porta real (após o fallback de porta ocupada) nos endereços de convite. */
    setPort(port: number) {
      host = hostInfo(port, rules.gmKey, opts.publicUrls, detect);
    },
    broadcast,
    /** Como `broadcast`, mas junto com a rajada de ações (B-70). */
    broadcastSoon: () => broadcastQueue.soon(),
    mcp,
    close: async () => {
      await mcp.close();
      await new Promise<void>((resolve) => io.close(() => resolve()));
    },
  };
}
