import type { ClientState } from "@rpg/shared";
import { useMemo } from "react";
import { BattleMap } from "../map/BattleMap";
import { useMobileLayout } from "../layout";
import { useApp } from "../store";
import { TourLayer } from "../tour/TourLayer";
import { LAYOUT, useColumnWidths } from "./ColumnResizer";
import { MobileShell } from "./MobileShell";
import { OpenShell } from "./open/OpenShell";
import { RightTabs } from "./RightTabs";
import { Chrome, Memo, ShellWindows, TopBar } from "./shellParts";

/** Jogador em tela pequena vai para o layout de celular (E23); no computador, cada um escolhe a disposição (ADR-32). */
export function Shell({ state }: { state: ClientState }) {
  const mobile = useMobileLayout(state.self.role === "gm");
  const open = useApp((s) => s.screenLayout === "open");
  return (
    <>
      {mobile ? <MobileShell state={state} /> : open ? <OpenShell state={state} /> : <ColumnsShell state={state} />}
      <TourLayer />
    </>
  );
}

/** Painéis fixos dos dois lados do mapa: a disposição padrão. */
function ColumnsShell({ state }: { state: ClientState }) {
  // Ver como jogador (Passo 11): o mapa mostra o estado dele; os painéis continuam os do mestre.
  const preview = useApp((s) => (s.state?.self.role === "gm" ? s.preview : null));
  const { widths, max, collapsed, resize, collapse, toggle, reset } = useColumnWidths();
  // As mesmas funções a cada envio: o divisor das colunas (em `memo`) só redesenha quando a coluna muda.
  const leftColumn = useMemo(
    () => ({
      onResize: (width: number) => resize("left", width),
      onCollapse: () => collapse("left"),
      onReset: () => reset("left"),
      onToggle: () => toggle("left"),
    }),
    [resize, collapse, reset, toggle],
  );
  const rightColumn = useMemo(
    () => ({
      onResize: (width: number) => resize("right", width),
      onCollapse: () => collapse("right"),
      onReset: () => reset("right"),
      onToggle: () => toggle("right"),
    }),
    [resize, collapse, reset, toggle],
  );
  const gm = state.self.role === "gm";

  return (
    <div
      className="shell"
      style={{
        gridTemplateColumns: `${widths.left}px 6px minmax(${LAYOUT.mapMinWidth}px, 1fr) 6px ${widths.right}px`,
        // Onde o mapa começa: a tela dele fica ancorada aqui e não anda com a coluna (BattleMap).
        ["--map-left" as string]: `${widths.left + 6}px`,
        minWidth: LAYOUT.appMinWidth,
        minHeight: LAYOUT.appMinHeight,
      }}
    >
      <TopBar state={state} />

      <aside className={`col left ${gm ? "with-tabs" : ""} ${collapsed.left ? "collapsed" : ""}`}>
        {gm ? (
          <Memo.GmTabs state={state} />
        ) : (
          <>
            <Memo.InitiativePanel state={state} />
            <Memo.AlliesPanel state={state} />
            <Memo.EffectsPanel state={state} />
            <Memo.PlayersPanel state={state} />
          </>
        )}
      </aside>
      <Chrome.ColumnResizer side="left" width={widths.left} max={max.left} collapsed={collapsed.left} {...leftColumn} />

      <main className="map-area" data-tour="map">
        <BattleMap state={preview ?? state} readOnly={!!preview} />
        <Chrome.DiceOverlay />
        <Chrome.TourOffer gm={gm} />
        {gm && <Chrome.VersionOffer />}
      </main>

      <Chrome.ColumnResizer side="right" width={widths.right} max={max.right} collapsed={collapsed.right} {...rightColumn} />
      <aside className={`col right with-tabs ${collapsed.right ? "collapsed" : ""}`}>
        <Memo.JoinFightBanner state={state} />
        <RightTabs selfId={state.self.id}>
          <Memo.SelectedPanel state={state} />
          <Memo.DicePanel state={state} />
        </RightTabs>
      </aside>

      <ShellWindows state={state} />
    </div>
  );
}
