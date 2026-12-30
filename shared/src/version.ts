// Versão única do app: vem do package.json raiz (o bundler embute só este campo).
import { version } from "../../package.json";

export interface AppIdentity {
  /** Feito pelo CD de dev, para testar: `2.28.0-dev.57.g1a2b3c4` (número da execução e commit). */
  isDev: boolean;
  /** Também dá nome às pastas do app do mestre: o DEV não divide dados com o de produção. */
  name: string;
  /** Versão para a pessoa ler: `2.28.0-dev.57 (1a2b3c4)`. */
  versionLabel: string;
}

/** A versão do CD de dev é gravada por `scripts/versao.ts`; tudo que muda no app DEV sai dela, sem outra marca no build. */
export function identityOf(appVersion: string): AppIdentity {
  const devBuild = /^(.+-dev\.\d+)\.g([0-9a-f]+)$/.exec(appVersion);
  if (!devBuild) return { isDev: false, name: "Jamal's Tabletop", versionLabel: appVersion };
  return { isDev: true, name: "Jamal's Tabletop DEV", versionLabel: `${devBuild[1]} (${devBuild[2]})` };
}

export const APP_VERSION: string = version;
export const APP_IDENTITY: AppIdentity = identityOf(APP_VERSION);
