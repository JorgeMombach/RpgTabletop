// Aviso de versão nova (B-03, fase 4): pergunta ao repositório dos downloads (ADR-35) qual é a última. Só lê o que é
// público; nada da mesa nem do mestre vai no pedido.

const DOWNLOADS = "JorgeMombach/jamals-tabletop";
const LATEST_RELEASE = `https://api.github.com/repos/${DOWNLOADS}/releases/latest`;
export const RELEASE_PAGES = `https://github.com/${DOWNLOADS}/releases/`;
const TIMEOUT_MS = 10_000;

export interface NewVersion {
  version: string;
  /** A página da versão, com o que mudou. */
  notesUrl: string;
  /** O arquivo deste sistema; sem ele, a página da versão. */
  downloadUrl: string;
  /** App instalado (updater.ts): ele mesmo baixa e instala ao fechar. */
  installsOnClose?: boolean;
}

/** Como termina o arquivo de cada sistema (scripts/package.mjs). */
const FILE_ENDING: Partial<Record<NodeJS.Platform, string>> = { win32: ".exe", darwin: ".dmg", linux: ".AppImage" };

function versionParts(version: string): number[] | null {
  const match = /^v?(\d+)\.(\d+)\.(\d+)$/.exec(version);
  return match ? match.slice(1).map(Number) : null;
}

function isNewer(candidate: number[], current: number[]): boolean {
  const changed = candidate.findIndex((part, index) => part !== current[index]);
  return changed >= 0 && candidate[changed] > current[changed];
}

/** Só endereço do repositório dos downloads: é o que o botão vai abrir no navegador. */
function releaseUrl(value: unknown): string | null {
  return typeof value === "string" && value.startsWith(RELEASE_PAGES) ? value : null;
}

/** Lê a resposta do GitHub; `null` = nada a avisar. A versão de teste (`-dev`) nunca avisa. */
export function newVersionIn(release: unknown, currentVersion: string, platform: NodeJS.Platform): NewVersion | null {
  if (typeof release !== "object" || release === null || !("tag_name" in release) || !("html_url" in release)) return null;
  const { tag_name: tag, html_url: page } = release;
  const notesUrl = releaseUrl(page);
  const candidate = typeof tag === "string" ? versionParts(tag) : null;
  const current = versionParts(currentVersion);
  if (!notesUrl || !candidate || !current || !isNewer(candidate, current)) return null;

  const version = candidate.join(".");
  const ending = FILE_ENDING[platform];
  const assets: unknown[] = "assets" in release && Array.isArray(release.assets) ? release.assets : [];
  // Com o nome inteiro: a mesma página vai ter também o instalador do Windows, que é outro `.exe` (fase 6).
  const file = assets.find(
    (asset): asset is { name: string; browser_download_url: unknown } =>
      typeof asset === "object" && asset !== null && "name" in asset && "browser_download_url" in asset && asset.name === `jamals-tabletop-${version}${ending}`,
  );
  return { version, notesUrl, downloadUrl: releaseUrl(file?.browser_download_url) ?? notesUrl };
}

/** Sem internet, GitHub fora do ar ou resposta estranha: segue calado. */
export async function findNewVersion(currentVersion: string, platform: NodeJS.Platform): Promise<NewVersion | null> {
  try {
    const response = await fetch(LATEST_RELEASE, {
      headers: { accept: "application/vnd.github+json", "user-agent": "jamals-tabletop" },
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    return response.ok ? newVersionIn(await response.json(), currentVersion, platform) : null;
  } catch {
    return null;
  }
}
