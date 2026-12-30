import type { AreaBroadcast, RulerBroadcast, Storey } from "@rpg/shared";
import type { AppServer } from "./app";
import type { ServerPlayer, Store } from "./store";
import { storeyOf } from "./storey";

/**
 * O que sai por fora do estado e é de um andar (B-88): a imagem do mapa, o chão, a régua, a área e o ping. Nada disso
 * passa por `view.ts`, então quem recebe é decidido aqui: só as conexões que têm aquele andar na tela.
 */

interface CastOptions {
  store: Store;
  io: AppServer;
  /** Com que olhos a conexão vê a mesa: a própria pessoa ou, no "ver como jogador", quem o mestre escolheu. */
  eyesOf: (socketId: string, viewer: ServerPlayer) => ServerPlayer;
}

/** O pedaço inteiro ou só o que mudou desde o último envio (`null` = apagado). */
function chunksToSend<Chunk>(
  chunks: Record<string, Chunk> = {},
  marked: ReadonlySet<string> | "all",
): { reset: boolean; chunks: Record<string, Chunk | null> } {
  if (marked === "all") return { reset: true, chunks: { ...chunks } };
  return { reset: false, chunks: Object.fromEntries([...marked].map((key) => [key, chunks[key] ?? null])) };
}

export function createStoreyCast({ store, io, eyesOf }: CastOptions) {
  /** Só estas conexões. Sem nenhuma, nada: com a lista vazia, o `to` do Socket.IO mandaria para todos. */
  const to = (socketIds: string[]) => (socketIds.length > 0 ? io.to(socketIds) : undefined);

  /** O andar e a versão da imagem que cada conexão tem na tela. */
  const onScreen = new Map<string, { storeyId: string; imageVersion: number }>();
  /** Quem está vendo a régua e a área de cada pessoa, pelo id dela. */
  const holders = { ruler: new Map<string, Set<string>>(), area: new Map<string, Set<string>>() };

  /** Todas as conexões na mesa e o andar que cada uma vê. */
  const seats = () =>
    [...store.players.values(), ...store.screens.values()].flatMap((viewer) =>
      [...viewer.sockets].map((socketId) => ({ socketId, personId: viewer.id, storey: storeyOf(store, eyesOf(socketId, viewer)) })),
    );

  /** As conexões que veem o mesmo andar que esta, ela inclusive. */
  function alongside(socketId: string): string[] {
    const all = seats();
    const storey = all.find((seat) => seat.socketId === socketId)?.storey;
    return storey ? all.filter((seat) => seat.storey === storey).map((seat) => seat.socketId) : [];
  }

  /** Os jogadores ligados à mesa que não têm nenhuma destas conexões (o telão não conta). */
  function playersAway(near: string[]): ServerPlayer[] {
    return [...store.players.values()].filter(({ role, sockets }) => role === "player" && sockets.size > 0 && !near.some((socketId) => sockets.has(socketId)));
  }

  /**
   * Conta a cada jogador quem o mestre levou a outro andar (B-103). Vai depois do estado, que já traz o andar novo. Quem não
   * está ligado à mesa fica sem o aviso: ao voltar, vê onde está.
   */
  function announceTaken() {
    for (const player of store.players.values()) {
      if (player.role !== "player") continue;
      for (const storey of store.game.battle.storeys) {
        const own = store.game.allies.filter(
          ({ id, ownerId, storeyId }) => ownerId === player.id && storeyId === storey.id && store.taken.get(id) === storey.id,
        );
        if (own.length > 0) to([...player.sockets])?.emit("storey:taken", { names: own.map(({ name }) => name), storey: storey.name });
      }
    }
    store.taken.clear();
  }

  /** Apaga a régua e a área desta pessoa na tela de quem as vê: de todos, ou só destas conexões. */
  function erase(personId: string, only?: ReadonlySet<string>) {
    for (const [kind, seenBy] of Object.entries(holders)) {
      const holding = seenBy.get(personId);
      const gone = [...(holding ?? [])].filter((socketId) => !only || only.has(socketId));
      for (const socketId of gone) holding?.delete(socketId);
      if (holding?.size === 0) seenBy.delete(personId);
      if (kind === "ruler") to(gone)?.emit("ruler", { playerId: personId, name: "", ruler: null });
      else to(gone)?.emit("area", { playerId: personId, name: "", area: null });
    }
  }

  /** Quem recebe este desenho: os outros do mesmo andar e, quando ele acaba, também quem ainda o tinha na tela. */
  function audience(seenBy: Map<string, Set<string>>, socketId: string, personId: string, drawn: boolean): string[] {
    const others = alongside(socketId).filter((other) => other !== socketId);
    const holding = new Set([...(seenBy.get(personId) ?? []), ...others]);
    if (drawn) seenBy.set(personId, holding);
    else seenBy.delete(personId);
    return drawn ? others : [...holding];
  }

  /** Imagem, terreno, relevo e piso de um andar para quem o tem na tela: inteiros a quem chegou, só o que mudou aos outros. */
  function sendGroundOf(storey: Storey, here: string[]) {
    const { image, imageVersion } = storey.map;
    const arrived = here.filter((socketId) => onScreen.get(socketId)?.storeyId !== storey.id);
    const stayed = here.filter((socketId) => !arrived.includes(socketId));
    const outdated = stayed.filter((socketId) => onScreen.get(socketId)?.imageVersion !== imageVersion);
    // Quem acabou de entrar não tem imagem nenhuma na tela: andar sem imagem não precisa de aviso.
    const newcomers = arrived.filter((socketId) => !onScreen.has(socketId));
    const withPicture = image === null ? arrived.filter((socketId) => !newcomers.includes(socketId)) : arrived;
    // A imagem é pesada: vai à parte e só quando muda (ADR-05).
    to([...withPicture, ...outdated])?.emit("map:image", { version: imageVersion, image });
    const { terrain, relief, floors } = storey;
    to(arrived)?.emit("terrain", chunksToSend(terrain, "all"));
    to(arrived)?.emit("relief", chunksToSend(relief, "all"));
    to(arrived)?.emit("floors", chunksToSend(floors, "all"));
    const marks = { terrain: store.terrainDirty.get(storey.id), relief: store.reliefDirty.get(storey.id), floors: store.floorsDirty.get(storey.id) };
    if (marks.terrain) to(stayed)?.emit("terrain", chunksToSend(terrain, marks.terrain));
    if (marks.relief) to(stayed)?.emit("relief", chunksToSend(relief, marks.relief));
    if (marks.floors) to(stayed)?.emit("floors", chunksToSend(floors, marks.floors));
    for (const socketId of here) onScreen.set(socketId, { storeyId: storey.id, imageVersion });
  }

  return {
    /** O chão que falta em cada tela. Vai antes do estado, que é quem o põe no mapa (B-84). */
    sendGround() {
      const all = seats();
      const moved = all.filter(({ socketId, storey }) => (onScreen.get(socketId)?.storeyId ?? storey.id) !== storey.id);
      // Trocou de andar: o desenho dela some para os outros, e o dos outros some para ela.
      const movedSockets = new Set(moved.map(({ socketId }) => socketId));
      for (const { personId } of moved) erase(personId);
      for (const personId of new Set([...holders.ruler.keys(), ...holders.area.keys()])) erase(personId, movedSockets);
      for (const storey of store.game.battle.storeys)
        sendGroundOf(
          storey,
          all.filter((seat) => seat.storey === storey).map(({ socketId }) => socketId),
        );
      store.terrainDirty.clear();
      store.reliefDirty.clear();
      store.floorsDirty.clear();
    },

    /** A imagem de novo, para a conexão que a perdeu. */
    sendImage(socketId: string) {
      const seat = seats().find((one) => one.socketId === socketId);
      if (seat) to([socketId])?.emit("map:image", { version: seat.storey.map.imageVersion, image: seat.storey.map.image });
    },

    ruler(socketId: string, broadcast: RulerBroadcast) {
      to(audience(holders.ruler, socketId, broadcast.playerId, broadcast.ruler !== null))?.emit("ruler", broadcast);
    },

    area(socketId: string, broadcast: AreaBroadcast) {
      to(audience(holders.area, socketId, broadcast.playerId, broadcast.area !== null))?.emit("area", broadcast);
    },

    alongside,
    playersAway,
    announceTaken,
    erase,

    /** A conexão saiu da mesa: se voltar, recebe tudo de novo. */
    forget(socketId: string) {
      onScreen.delete(socketId);
    },
  };
}
