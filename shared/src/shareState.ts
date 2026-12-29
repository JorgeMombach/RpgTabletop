import type { ClientState } from "./types";

/**
 * Devolve `next` reaproveitando os pedaços de `prev` que não mudaram: o que é igual continua sendo o mesmo
 * objeto. O estado chega inteiro e novo a cada envio do servidor; assim dá para saber o que mudou de verdade
 * comparando só a referência. Se nada mudou, volta o próprio `prev`.
 */
export function shareEqual<T>(prev: T, next: T): T {
  if (Object.is(prev, next)) return prev;
  if (typeof prev !== "object" || typeof next !== "object" || prev === null || next === null) return next;
  if (Array.isArray(prev) !== Array.isArray(next)) return next;
  const a = prev as Record<string, unknown>;
  const b = next as Record<string, unknown>;
  const keys = Object.keys(b);
  let same = keys.length === Object.keys(a).length;
  const out: Record<string, unknown> | unknown[] = Array.isArray(next) ? [] : {};
  for (const k of keys) {
    const v = k in a ? shareEqual(a[k], b[k]) : b[k];
    (out as Record<string, unknown>)[k] = v;
    if (!(k in a) || v !== a[k]) same = false;
  }
  return same ? prev : (out as T);
}

/**
 * Só o mapa desenha estes: mudar uma porta, a névoa ou um objeto não precisa redesenhar os painéis. (O painel
 * Construir lê o objeto escolhido pelo próprio seletor da loja, não pelo `state` que recebe.)
 */
const MAP_ONLY = new Set<string>([
  "under",
  "walls",
  "torches",
  "markers",
  "zones",
  "drawings",
  "fog",
  "sight",
  "props",
  "bridges",
  "ships",
  "houses",
  "stairs",
  "currents",
] satisfies (keyof ClientState["battle"])[]);

/**
 * Comparação de `React.memo` para os painéis laterais, depois de `shareEqual`: a interface só redesenha se
 * mudou um prop ou algo do estado além do que é só do mapa. Painel novo que ler `under`, `walls`, `torches`, `markers`, `zones`, `drawings`, `fog`,
 * `sight`, `props`, `bridges`, `ships`, `houses`, `stairs` ou `currents` pelo `state` não pode usar esta comparação.
 */
export function samePanelProps<P extends { state: ClientState }>(a: Readonly<P>, b: Readonly<P>): boolean {
  return samePanel(a, b, NOTHING, MAP_ONLY);
}

const NOTHING = new Set<string>();

/**
 * Como `samePanelProps`, ignorando também os campos dados (B-38): cada chat e cada rolagem é uma linha nova no log, e
 * girar a hora ou o vento muda o clima; os painéis que não mostram isso redesenhavam a cada envio. Só passe aqui
 * campos que o painel (e tudo o que ele desenha com o `state` recebido) não lê.
 */
export function panelPropsIgnoring(ignored: { state?: readonly (keyof ClientState)[]; battle?: readonly (keyof ClientState["battle"])[] }) {
  const top = new Set<string>(ignored.state ?? []);
  const battle = new Set<string>([...MAP_ONLY, ...(ignored.battle ?? [])]);
  return <P extends { state: ClientState }>(a: Readonly<P>, b: Readonly<P>): boolean => samePanel(a, b, top, battle);
}

function samePanel<P extends { state: ClientState }>(
  a: Readonly<P>,
  b: Readonly<P>,
  ignoredTop: ReadonlySet<string>,
  ignoredBattle: ReadonlySet<string>,
): boolean {
  const keys = Object.keys(b) as (keyof P)[];
  if (keys.length !== Object.keys(a).length) return false;
  if (keys.some((k) => k !== "state" && a[k] !== b[k])) return false;
  const s = a.state;
  const n = b.state;
  if (s === n) return true;
  const top = Object.keys(n) as (keyof ClientState)[];
  if (top.length !== Object.keys(s).length || top.some((k) => k !== "battle" && !ignoredTop.has(k) && s[k] !== n[k])) return false;
  const battle = Object.keys(n.battle) as (keyof ClientState["battle"])[];
  return battle.length === Object.keys(s.battle).length && battle.every((k) => ignoredBattle.has(k) || s.battle[k] === n.battle[k]);
}
