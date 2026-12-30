import { APP_IDENTITY } from "@rpg/shared";

/**
 * Marca do app feito pelo CD de dev: uma linha no topo e a etiqueta com a versão, em toda tela, também nas dos
 * jogadores. Fica por cima de tudo sem receber clique. No app de produção não existe.
 */
export function DevRibbon() {
  if (!APP_IDENTITY.isDev) return null;
  return (
    <div className="dev-ribbon">
      <span>DEV {APP_IDENTITY.versionLabel}</span>
    </div>
  );
}
