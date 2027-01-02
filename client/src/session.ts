import { shareEqual, type ClientState } from "@rpg/shared";
import { socket } from "./socket";
import { act } from "./actions";
import { rollRequested } from "./combatants";
import { rollerName } from "./format";
import { listNames, logText, t } from "./i18n";
import { pushHits } from "./map/hits";
import { noticePending } from "./pendingNotice";
import { noticeDark } from "./darkNotice";
import { noticeDowned } from "./downedNotice";
import { toast } from "./notify";
import { goToDice, goToLog, logInSight } from "./logSight";
import { keepSelection, restoreSelection } from "./keepSelection";
import { IS_LOG_WINDOW } from "./logWindow";
import { PING_MS, useApp, type AppStore } from "./store";
import { createHeldChanges } from "./heldChanges";
import { receiveJournal } from "./journal";
import { offerJournalDraft } from "./components/JournalWindow";
import { restoreSavedAt } from "./sessionFile";
import { offerPhotos } from "./photo/photographer";
import { IS_BIG_SCREEN, keepScreenToken, screenToken, useBigScreen } from "./bigscreen/bigScreenMode";

const TOKEN_KEY = "rpg.sessionToken";
const NAME_KEY = "rpg.name";
const GM_KEY = "rpg.gmKey";

function read(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function write(key: string, value: string) {
  try {
    localStorage.setItem(key, value);
  } catch {
    // Sem storage só perdemos a reconexão automática.
  }
}

/**
 * Link de mestre (`/?gm=<chave>`, ADR-12): guarda a chave para reconectar
 * e tira da barra de endereço para não ir junto num print ou link copiado.
 */
function captureGmKey() {
  const params = new URLSearchParams(location.search);
  const key = params.get("gm");
  if (!key) return;
  write(GM_KEY, key);
  params.delete("gm");
  const query = params.toString();
  history.replaceState(null, "", location.pathname + (query ? `?${query}` : "") + location.hash);
}

captureGmKey();

/** Chave de mestre guardada neste navegador (ADR-12). */
export function gmKey(): string | undefined {
  return read(GM_KEY) ?? undefined;
}

/** Token desta pessoa na sessão: também libera os arquivos da pasta de sons (E25). */
export function sessionToken(): string {
  if (IS_BIG_SCREEN) return screenToken();
  return read(TOKEN_KEY) ?? "";
}

export function savedName(): string {
  return read(NAME_KEY) ?? useApp.getState().lastName;
}

/**
 * Sai da sessão para trocar de nome (ou deixar a mesa). Esquece o nome salvo, para o
 * navegador não entrar sozinho de novo, mas mantém o token: voltando, a pessoa
 * reencontra o mesmo personagem.
 */
export function leave() {
  const lastName = useApp.getState().state?.self.name ?? "";
  socket.emit("session:leave");
  try {
    localStorage.removeItem(NAME_KEY);
  } catch {
    // ignora
  }
  useApp.setState({ state: null, selectedId: null, joinError: null, lastName, rulers: {}, areas: {} });
}

export async function join(name: string) {
  useApp.setState({ joining: true, joinError: null });
  try {
    const res = await socket.timeout(5000).emitWithAck("session:join", { name, sessionToken: read(TOKEN_KEY) ?? undefined, gmKey: gmKey() });
    if (res.ok) {
      write(TOKEN_KEY, res.sessionToken);
      write(NAME_KEY, res.self.name);
      if (res.self.role === "gm") offerPhotos();
    } else {
      useApp.setState({ joinError: res.error });
    }
  } catch {
    // Timeout: o socket vai reconectar e tentar de novo.
  } finally {
    useApp.setState({ joining: false });
  }
}

/** Entra como telão (B-94). Nunca com o nome, o token ou a chave guardados: neste navegador pode estar o mestre. */
export async function joinBigScreen() {
  try {
    const joined = await socket.timeout(5000).emitWithAck("screen:join", { screenToken: screenToken() || undefined });
    if (joined.ok) keepScreenToken(joined.screenToken);
    useBigScreen.setState({ problem: joined.ok ? null : { kind: "refused", failure: joined } });
  } catch {
    // Sem resposta: a conexão caiu, e a volta dela tenta de novo.
  }
}

socket.on("screen:moved", () => useBigScreen.setState({ problem: { kind: "moved" } }));

socket.on("connect", async () => {
  useApp.setState({ connected: true });
  if (IS_BIG_SCREEN) {
    // Quem perdeu o lugar para outra janela não o toma de volta sozinho: as duas ficariam brigando.
    if (useBigScreen.getState().problem?.kind !== "moved") void joinBigScreen();
    return;
  }
  const { role } = await socket.emitWithAck("session:probe", { gmKey: gmKey() });
  useApp.setState({ probedRole: role });

  // Recarregou a página ou a conexão caiu: volta com a mesma identidade.
  const name = useApp.getState().state?.self.name ?? read(NAME_KEY);
  if (name) void join(name);
});

socket.on("disconnect", () => {
  // O diário que chegar ao reconectar é uma primeira chegada: o que mudou enquanto estava fora fica só na bolinha.
  useApp.setState({ connected: false, journalLoaded: false });
});

/** Tira da tela o aviso de "O mestre pediu…". */
let hideRequest: (() => void) | null = null;

/** Último pedido de reenvio da imagem do mapa: um por versão, e no máximo a cada 3 s. */
let imageAsked = { version: -1, at: 0 };

/**
 * A imagem do mapa vai à parte (`map:image`) e só quando muda. Se a deste cliente ficou para trás (evento
 * perdido numa troca de cena, conexão que caiu no meio), o estado denuncia pela versão: pede de novo.
 */
export function askMapImage(version: number) {
  const now = Date.now();
  if (imageAsked.version === version && now - imageAsked.at < 3000) return;
  imageAsked = { version, at: now };
  socket.emit("map:imageRequest");
}

function requireMapImage({ battle: { map } }: ClientState) {
  if (map.hasImage && useApp.getState().mapImage.version !== map.imageVersion) askMapImage(map.imageVersion);
}

/** Aviso do log quando um jogador substitui a ficha pelo arquivo (modelo do servidor, `sheetFiles.ts`). */
const SHEET_REPLACED = "{who} substituiu {name} pela ficha do arquivo.";

const heldChanges = createHeldChanges<AppStore>();

/**
 * Aplica uma mudança do chão. O chão inteiro de outra cena (`wholeScene`) espera o estado dela, para entrar já com a
 * névoa; o que chega enquanto ele espera entra na fila atrás. O servidor sempre manda o estado logo depois.
 */
function changeGround(wholeScene: boolean, change: (app: AppStore) => Partial<AppStore>) {
  if (useApp.getState().state && (wholeScene || heldChanges.waiting())) heldChanges.hold(change);
  else useApp.setState(change);
}

socket.on("state:full", (incoming) => {
  const previous = useApp.getState().state;
  // O que não mudou continua o mesmo objeto: a interface só redesenha o que mudou de verdade.
  const state = previous ? shareEqual(previous, incoming) : incoming;
  useApp.setState({ ...heldChanges.release(useApp.getState()), state, joinError: null });
  // Outro andar na tela (B-88): os pings de antes eram do que ficou para trás.
  if (previous && previous.storeys?.seen !== state.storeys?.seen) useApp.setState({ pings: [] });
  // Vendo como um jogador, a imagem é a do mapa dele: `view:preview` confere.
  if (!useApp.getState().preview) requireMapImage(state);
  // Avisos da mesa (ex.: condição que acabou) viram toast, mas só os novos: ao entrar, o log antigo não se repete.
  // Na janela do log, não: a janela principal já avisa. No telão também não: é a mesa olhando.
  if (IS_LOG_WINDOW || IS_BIG_SCREEN) return;
  if (!previous) {
    restoreSelection(state);
    restoreSavedAt(state);
    offerJournalDraft(state);
    const twin = state.players.some((player) => player.id !== state.self.id && player.connected && player.name === state.self.name);
    if (twin) toast({ kind: "info", text: t("players.sameName", { name: state.self.name }) }, 12_000);
    return;
  }
  // Pedido de rolagem que acabou de chegar (B-84): com a coluna rolada até o log, o quadro no painel não se via.
  const { request } = state.battle.rolls;
  if (request && !previous.battle.rolls.request && rollRequested(state))
    hideRequest = toast(
      {
        kind: "info",
        text: t("dice.requested", { label: request.label }),
        action: { label: t("dice.requestedGo"), onward: true, run: goToDice },
      },
      20_000,
    );
  // Já rolou, ou o mestre cancelou: o aviso sai junto (B-106).
  if (!rollRequested(state)) {
    hideRequest?.();
    hideRequest = null;
  }
  noticeDowned(previous, state);
  noticeDark(previous, state);
  const seen = new Set(previous.log.map((e) => e.id));
  const gm = state.self.role === "gm";
  for (const e of state.log) {
    if (seen.has(e.id)) continue;
    // Sussurro que chegou (Passo 6): avisa, o log pode estar fechado. O entre jogadores que o mestre só acompanha
    // (B-66) fica no log, sem aviso: não é para ele.
    if (e.whisper) {
      const forMe = e.whisper.to === state.self.id || (gm && e.whisper.to === "gm");
      if (forMe && e.authorId !== state.self.id) toast({ kind: "info", text: t("chat.whisperToast", { name: rollerName(e), text: e.text }) }, 10_000);
      continue;
    }
    // Mensagem para todos com o log fora da vista (B-84): sem isto ela chegava em silêncio.
    if (e.text && !e.system && !e.roll && e.authorId !== state.self.id && !logInSight())
      toast(
        { kind: "info", text: t("chat.toast", { name: rollerName(e), text: e.text }), action: { label: t("chat.see"), onward: true, run: goToLog } },
        10_000,
      );
    if (e.kind === "heal" || e.kind === "damage") noticePending(state, e);
    if (!e.system) continue;
    // Jogador substituiu a ficha pelo arquivo (Fase 4): o mestre pode voltar a anterior.
    const id = e.textParams?.id;
    if (gm && e.textKey === SHEET_REPLACED && typeof id === "string") {
      toast({ kind: "info", text: logText(e), action: { label: t("common.undo"), run: () => void act("sheet:undo", { id }) } }, 20_000);
    } else toast({ kind: "info", text: logText(e) });
  }
});

if (!IS_LOG_WINDOW && !IS_BIG_SCREEN) keepSelection();

socket.on("toast", (t) => toast(t));

// O mestre levou alguém seu a outro andar (B-103): a tela já mudou, e isto diz por quê.
socket.on("storey:taken", ({ names, storey }) =>
  toast({ kind: "info", text: t("storeys.takenByGm", { names: listNames(names), storey }), mark: "storey-taken" }),
);

// Ver como jogador (Passo 11): o estado que ele recebe, mantendo os objetos que não mudaram (como o state:full).
socket.on("view:preview", (incoming) => {
  // O jogador pode estar em outro andar (B-88): o chão dele chega logo antes e entra junto.
  useApp.setState((s) => {
    const ground = heldChanges.release(s);
    if (!incoming || !s.viewAsId) return { ...ground, preview: null, viewAsId: null };
    return { ...ground, preview: s.preview ? shareEqual(s.preview, incoming) : incoming };
  });
  const shown = useApp.getState().preview ?? useApp.getState().state;
  if (shown) requireMapImage(shown);
});
// Reconectou: o servidor esqueceu o pedido (conexão nova). Volta à visão do mestre.
socket.on("connect", () => useApp.setState({ preview: null, viewAsId: null }));

// Golpes e curas (L6): viram o número que sobe do token (com "Reduzir efeitos", nada).
socket.on("fx:hp", (hits) => {
  if (!useApp.getState().reduceFx) pushHits(hits);
});

socket.on("map:image", (payload) => {
  // Reenvio da imagem que falta (`askMapImage`) entra na hora; a de outra cena espera o estado dela.
  const { preview, state } = useApp.getState();
  changeGround(payload.version !== (preview ?? state)?.battle.map.imageVersion, () => ({ mapImage: payload }));
});

socket.on("ruler", ({ playerId, name, ruler }) => {
  useApp.setState((s) => {
    const rulers = { ...s.rulers };
    if (ruler) rulers[playerId] = { name, ruler };
    else delete rulers[playerId];
    return { rulers };
  });
});

let pingSeq = 0;
// O que o mestre mostra para a mesa: abre de novo para todos quando é algo novo.
socket.on("handout", (handout) => useApp.setState({ handout }));
// Diário da campanha (Passo 14): fora do estado, só quando muda e ao entrar.
socket.on("journal", receiveJournal);

// Piso: como o relevo, o inteiro ao entrar ou trocar de cena; depois, só os pedaços que mudaram.
socket.on("floors", ({ reset, chunks }) => {
  changeGround(reset, (s) => {
    const floors = reset ? {} : { ...s.floors };
    for (const [key, chunk] of Object.entries(chunks)) {
      if (chunk) floors[key] = chunk;
      else delete floors[key];
    }
    // Outra cena (ou entrou agora): a prévia de uma passada pela metade era da cena anterior.
    return reset ? { floors, floorEpoch: s.floorEpoch + 1, floorPreview: null } : { floors };
  });
});

// Relevo: como o terreno, o inteiro ao entrar ou trocar de cena; depois, só os pedaços que mudaram.
socket.on("relief", ({ reset, chunks }) => {
  changeGround(reset, (s) => {
    const relief = reset ? {} : { ...s.relief };
    for (const [key, chunk] of Object.entries(chunks)) {
      if (chunk) relief[key] = chunk;
      else delete relief[key];
    }
    return reset ? { relief, reliefEpoch: s.reliefEpoch + 1, reliefPreview: null } : { relief };
  });
});

// Mundo (B-36): a terra ao entrar, ao trocar de cena e quando muda; os nomes e os lugares vêm no estado.

// Terreno pintado: o inteiro ao entrar ou trocar de cena; depois, só os pedaços que mudaram (`null` = apagado).
socket.on("terrain", ({ reset, chunks }) => {
  changeGround(reset, (s) => {
    const terrain = reset ? {} : { ...s.terrain };
    for (const [key, chunk] of Object.entries(chunks)) {
      if (chunk) terrain[key] = chunk;
      else delete terrain[key];
    }
    // Terreno inteiro novo (outra cena, Limpar campo): a prévia de uma passada pela metade era do terreno anterior.
    return reset ? { terrain, terrainEpoch: s.terrainEpoch + 1, terrainPreview: null } : { terrain };
  });
});

socket.on("ping", ({ playerId, name, at, look, away, color }) => {
  const id = ++pingSeq;
  // "Olhem aqui" do mestre: o mapa de cada um desliza até o ping (o do mestre já está lá).
  if (look && playerId !== useApp.getState().state?.self.id) useApp.setState({ lookAt: { at, seq: id } });
  if (away) toast({ kind: "info", text: t(away.length === 1 ? "lookHere.awayOne" : "lookHere.away", { names: listNames(away) }), mark: "look-away" });
  useApp.setState((s) => ({ pings: [...s.pings, { id, playerId, name, at, ...(color && { color }) }].slice(-12) }));
  setTimeout(() => useApp.setState((s) => ({ pings: s.pings.filter((p) => p.id !== id) })), PING_MS);
});

socket.on("area", ({ playerId, name, area, spell }) => {
  useApp.setState((s) => {
    const areas = { ...s.areas };
    if (area) areas[playerId] = { name, area, ...(spell && { spell }) };
    else delete areas[playerId];
    return { areas };
  });
});
