import { APP_VERSION } from "@rpg/shared";
import { create } from "zustand";

/**
 * Imagens do painel Construir guardadas entre aberturas do app (B-23): amostras de terreno, piso, ponte e escada,
 * miniaturas das casas e ícones dos objetos e das tochas. Fazer cada uma pela placa de vídeo custa compilar programas (segundos na placa
 * integrada) e esperar a placa: guardadas no `IndexedDB` do navegador (no app do mestre, na pasta de dados dele), só a
 * primeira abertura depois de instalar ou atualizar paga essa conta. Chaveadas pela versão do app: versão nova (desenho
 * novo) descarta as de antes. Em desenvolvimento a versão não muda quando o desenho muda: fica desligado, a não ser com
 * `localStorage.rpgIconCache = "1"` (para testar o próprio cache).
 */

const DATABASE = "rpg-icones";
const STORE = "imagens";
const PREFIX = `${APP_VERSION}|`;

/** Uma imagem do painel: a feita pela placa nesta abertura ou a lida do banco. */
export type IconImage = HTMLCanvasElement | ImageBitmap;

/** As imagens já à mão (as lidas do banco e as feitas nesta abertura), por chave sem a versão. */
const images = new Map<string, IconImage>();
let opening: Promise<IDBDatabase | null> | null = null;

/** O banco já foi lido (com ou sem imagens): quem desenha tenta de novo quando isso muda. */
export const useIconCache = create<{ loaded: boolean }>(() => ({ loaded: false }));

function enabled(): boolean {
  if (typeof indexedDB === "undefined") return false;
  if (!import.meta.env.DEV) return true;
  try {
    return localStorage.getItem("rpgIconCache") === "1";
  } catch {
    return false;
  }
}

/**
 * Abre o banco. Banco sem a tabela (criado por outra coisa, ou apagado no meio de uma abertura) ficaria sem cache para
 * sempre: é apagado e criado de novo, uma vez.
 */
async function openDatabase(): Promise<IDBDatabase | null> {
  const database = await openOnce();
  if (!database || database.objectStoreNames.contains(STORE)) return database;
  database.close();
  await new Promise<void>((resolve) => {
    const request = indexedDB.deleteDatabase(DATABASE);
    request.onsuccess = request.onerror = request.onblocked = () => resolve();
  });
  const fresh = await openOnce();
  return fresh && fresh.objectStoreNames.contains(STORE) ? fresh : null;
}

function openOnce(): Promise<IDBDatabase | null> {
  return new Promise((resolve) => {
    try {
      const request = indexedDB.open(DATABASE, 1);
      request.onupgradeneeded = () => request.result.createObjectStore(STORE);
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => resolve(null);
      request.onblocked = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

/** Lê as imagens desta versão para a memória e apaga as de versões antigas. Uma vez por página. */
export function loadIconCache(): void {
  if (opening) return;
  if (!enabled()) {
    opening = Promise.resolve(null);
    useIconCache.setState({ loaded: true });
    return;
  }
  opening = openDatabase();
  void opening.then(async (database) => {
    if (database) {
      const found = await readAll(database);
      await Promise.all(
        found.map(async ([key, blob]) => {
          try {
            if (!images.has(key)) images.set(key, await createImageBitmap(blob));
          } catch {
            // imagem estragada: fica de fora (será feita de novo e regravada)
          }
        }),
      );
    }
    useIconCache.setState({ loaded: true });
  });
}

/** As imagens desta versão; as de outras versões são apagadas no caminho. */
function readAll(database: IDBDatabase): Promise<[string, Blob][]> {
  return new Promise((resolve) => {
    const found: [string, Blob][] = [];
    try {
      const request = database.transaction(STORE, "readwrite").objectStore(STORE).openCursor();
      request.onsuccess = () => {
        const cursor = request.result;
        if (!cursor) return resolve(found);
        const key = String(cursor.key);
        if (!key.startsWith(PREFIX)) cursor.delete();
        else if (cursor.value instanceof Blob) found.push([key.slice(PREFIX.length), cursor.value]);
        cursor.continue();
      };
      request.onerror = () => resolve(found);
    } catch {
      resolve(found);
    }
  });
}

/** A imagem guardada (`undefined` = ainda não há). */
export function cachedIcon(key: string): IconImage | undefined {
  return images.get(key);
}

/** Guarda uma imagem recém-feita: na memória na hora; no banco, quando a compressão (fora do desenho) terminar. */
export function rememberIcon(key: string, canvas: HTMLCanvasElement): void {
  images.set(key, canvas);
  if (!opening) return;
  void opening.then((database) => {
    if (!database) return;
    canvas.toBlob((blob) => {
      if (!blob) return;
      try {
        database
          .transaction(STORE, "readwrite")
          .objectStore(STORE)
          .put(blob, PREFIX + key);
      } catch {
        // banco cheio ou fechado: a imagem continua na memória desta abertura
      }
    }, "image/png");
  });
}

/** A imagem guardada ou, sem ela, a feita agora por `make` (e guardada); `null` = ainda não dá para fazer. */
export function cachedOrMake(key: string, make: (() => HTMLCanvasElement | null) | null): IconImage | null {
  const known = images.get(key);
  if (known) return known;
  const made = make?.() ?? null;
  if (made) rememberIcon(key, made);
  return made;
}
