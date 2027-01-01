import { Button } from "@mantine/core";
import type { ClientState } from "@rpg/shared";
import { memo, useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from "react";
import { allCombatants, trackShown } from "../../format";
import { useT } from "../../i18n";
import { BattleMap } from "../../map/BattleMap";
import { useApp } from "../../store";
import { LAYOUT } from "../ColumnResizer";
import { DieIcon } from "../DieIcon";
import { useGmMode, useGmView } from "../gmMode";
import { Chrome, IGNORING_LOG, IGNORING_LOG_AND_SKY, Memo, ShellWindows, TopBar } from "../shellParts";
import { ActionBar } from "./ActionBar";
import { LastLines } from "./LastLines";
import { OpenDrawer, OpenNav } from "./OpenDrawer";
import { Pennants } from "./Pennants";
import { setDrawer, useOpenView } from "./openView";

/** Larguras das placas (px): a barra de ferramentas com a folga, a gaveta e a ficha. O CSS usa as mesmas, por variável. */
const RAIL = 92;
const DRAWER = 330;
const SHEET = 324;
const GAP = 10;

// Como nas colunas (`Memo`): nada aqui redesenha quando só o mapa muda.
const Open = {
  ActionBar: memo(ActionBar, IGNORING_LOG_AND_SKY),
  OpenDrawer: memo(OpenDrawer, IGNORING_LOG),
  OpenNav: memo(OpenNav),
  Pennants: memo(Pennants, IGNORING_LOG_AND_SKY),
  LastLines: memo(LastLines),
};

/** O mapa na tela toda, com os painéis por cima só quando fazem falta (ADR-32). */
export function OpenShell({ state }: { state: ClientState }) {
  const t = useT();
  const gm = state.self.role === "gm";
  // Ver como jogador (Passo 11): o mapa e a iniciativa mostram o estado dele; os painéis continuam os do mestre.
  const preview = useApp((s) => (s.state?.self.role === "gm" ? s.preview : null));
  const preparing = useGmMode() === "prepare" && gm;
  const drawer = useOpenView((view) => view.drawer);
  // A gaveta que já mostra a ordem: na tela estreita, os estandartes saem.
  const orderInDrawer = useOpenView((view) => view.drawer === "combat" && (!gm || view.combatView === "fight"));
  const diceOpen = useOpenView((view) => view.dice);
  const selectedId = useApp((s) => s.selectedId);
  const grouped = useApp((s) => s.groupIds.length > 0);
  const sheet = grouped || (selectedId !== null && allCombatants(state).some((c) => c.id === selectedId));
  const seen = preview ?? state;
  const bar = !preparing || diceOpen;
  const pennants = trackShown(seen) && !preparing;

  // Ao entrar: preparando, ou sem luta e com algo por fazer, a gaveta certa já vem aberta.
  useEffect(() => {
    if (useOpenView.getState().drawer) return;
    const { battle, allies, self } = state;
    if (gm) setDrawer(preparing ? useGmView.getState().tabs.prepare : battle.combat.active ? null : "combat");
    else if (!allies.some((ally) => ally.ownerId === self.id)) setDrawer("party");
    // eslint-disable-next-line react-hooks/exhaustive-deps -- só ao montar
  }, []);

  // Os avisos rápidos moram fora desta tela: o espaço entre os painéis vai para a raiz.
  const [left, right] = [RAIL + (drawer ? DRAWER + GAP : 0), sheet ? SHEET + GAP * 2 : 0];
  useLayoutEffect(() => {
    const root = document.documentElement;
    root.style.setProperty("--toast-left", `${left}px`);
    root.style.setProperty("--toast-right", `${right}px`);
    return () => {
      root.style.removeProperty("--toast-left");
      root.style.removeProperty("--toast-right");
    };
  }, [left, right]);

  // A altura da barra muda com o que ela mostra (avisos, magias): o que fica acima dela lê daqui.
  const barRef = useRef<HTMLDivElement>(null);
  const [foot, setFoot] = useState(112);
  useLayoutEffect(() => {
    const el = barRef.current;
    if (!el) return;
    // Para os avisos, também na raiz.
    const root = document.documentElement.style;
    const observer = new ResizeObserver(() => {
      const height = el.offsetHeight + GAP * 2;
      setFoot(height);
      root.setProperty("--open-foot", `${height}px`);
    });
    observer.observe(el);
    return () => {
      observer.disconnect();
      root.removeProperty("--open-foot");
    };
  }, []);

  return (
    <div
      className="shell open"
      data-drawer={drawer ?? undefined}
      data-order-in-drawer={orderInDrawer || undefined}
      data-pennants={pennants || undefined}
      data-both-sides={(drawer && sheet) || undefined}
      style={
        {
          minWidth: LAYOUT.appMinWidth,
          minHeight: LAYOUT.appMinHeight,
          "--drawer-w": `${DRAWER}px`,
          "--sheet-w": `${SHEET}px`,
          "--rail-w": `${RAIL}px`,
          "--open-left": `${left}px`,
          "--open-right": `${right}px`,
          "--foot": `${foot}px`,
        } as CSSProperties
      }
    >
      <TopBar state={state}>
        <Open.OpenNav gm={gm} />
      </TopBar>
      <main className="map-area" data-tour="map">
        <BattleMap state={seen} readOnly={!!preview} />
        <Chrome.DiceOverlay />
        <Chrome.TourOffer gm={gm} />
        {gm && <Chrome.VersionOffer />}
        {pennants && <Open.Pennants state={seen} />}
        {!drawer && !preparing && <Open.LastLines />}
        <Open.OpenDrawer state={state} />
        {sheet && (
          <aside className="col open-sheet">
            <Memo.SelectedPanel state={state} />
          </aside>
        )}
        <div className="action-slot" ref={barRef}>
          {/* Recolhida, continua montada: guarda a rolagem escondida, a quantidade e o que foi digitado. */}
          <div className="action-hold" hidden={!bar}>
            <Open.ActionBar state={state} onFold={preparing ? foldDice : undefined} />
          </div>
          {!bar && (
            <Button variant="default" leftSection={<DieIcon faces={20} size={20} />} onClick={() => useOpenView.setState({ dice: true })}>
              {t("open.dice")}
            </Button>
          )}
        </div>
      </main>
      <ShellWindows state={state} />
    </div>
  );
}

const foldDice = () => useOpenView.setState({ dice: false });
