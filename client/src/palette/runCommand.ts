import type { ClientState, CombatantView } from "@rpg/shared";
import { act } from "../actions";
import { confirmEndCombat, confirmRerollAll, removeCombatant } from "../commands";
import { flashPanel } from "../components/Panel";
import { openGmTab } from "../components/GmTabs";
import { useFrameOpen } from "../components/BuildPanel";
import { openJournal } from "../components/JournalWindow";
import { useSettingsOpen } from "../components/Settings";
import { useShortcutsHelp } from "../components/Shortcuts";
import { allCombatants, currentGroup } from "../format";
import { t } from "../i18n";
import { toast } from "../notify";
import { saveSessionFile } from "../sessionFile";
import { openSheet, select, setDicePrefs, setTool, setVolume, useApp, useVolume } from "../store";
import { COMMANDS, commandById, type CommandDef, type CommandId } from "./commandList";
import { useMapBridge } from "./mapBridge";

/** O que um comando enxerga ao ser listado e executado. */
export interface CommandContext {
  state: ClientState;
  gm: boolean;
  /** Combatente escolhido (no mapa ou nas listas), se houver. */
  selected: CombatantView | undefined;
}

interface Runner {
  /** Vale agora (além de "só o mestre", que vem da ficha). Sem isso, vale sempre. */
  when?: (ctx: CommandContext) => boolean;
  run: (ctx: CommandContext) => void;
  /** Liga/desliga: mostra o estado de agora na busca. */
  on?: (ctx: CommandContext) => boolean;
}

/** Quem pode mexer no combatente escolhido: o mestre, ou o dono do aliado. */
const editsSelected = ({ gm, selected, state }: CommandContext) => !!selected && (gm || (selected.type === "ally" && selected.ownerId === state.self.id));

const map = () => useMapBridge.getState().bridge;
const inCombat = ({ state }: CommandContext) => state.battle.combat.active;

function toggleDevicePref(pref: "diceAnim" | "reduceFx" | "followTurn" | "showFps"): Runner {
  return { run: () => setDicePrefs({ [pref]: !useApp.getState()[pref] }), on: () => useApp.getState()[pref] };
}

function goToPanel(def: CommandDef, gm: boolean) {
  if (!def.panel) return;
  if (gm && def.panel.tab) openGmTab(def.panel.tab, def.panel.anchor);
  else flashPanel(def.panel.anchor);
}

/**
 * O que cada comando faz. `null` = só aparece na ajuda de atalhos (gesto). O tipo exige uma entrada para cada ficha
 * de `commandList.ts`: ficha sem execução não compila.
 */
const RUNNERS: Record<CommandId, Runner | null> = {
  "token.damage": { when: editsSelected, run: () => map()?.openTokenMenu("damage") },
  "token.heal": { when: editsSelected, run: () => map()?.openTokenMenu("heal") },
  "token.conditions": { when: editsSelected, run: () => map()?.openTokenMenu("conditions") },
  "token.menu": { when: ({ selected }) => !!selected, run: () => map()?.openTokenMenu() },
  "token.step": null,
  "token.torch": { when: editsSelected, run: ({ selected }) => selected && void act("torch:set", { id: selected.id, lit: !selected.torch }), on: ({ selected }) => !!selected?.torch },
  "token.height": null,
  "token.facing": null,
  "token.hide": {
    when: ({ selected }) => !!selected && selected.type !== "ally",
    run: ({ selected }) => selected && void act("combatant:setHidden", { id: selected.id, hidden: !selected.hidden }),
    on: ({ selected }) => !!selected?.hidden,
  },
  "token.remove": { when: (ctx) => editsSelected(ctx) && (ctx.gm || ctx.selected?.type === "ally"), run: ({ selected }) => selected && void removeCombatant(selected) },
  "token.sheet": { when: ({ selected }) => !!selected, run: ({ selected }) => selected && openSheet(selected.id) },
  "token.deselect": { when: ({ selected }) => !!selected, run: () => select(null) },

  "tool.move": { run: () => setTool("move") },
  "tool.ruler": { run: () => setTool("ruler") },
  "tool.area": { run: () => setTool("area") },
  "tool.ping": { run: () => setTool("ping") },
  "tool.draw": { run: () => setTool("draw") },
  "tool.walls": { run: () => setTool("walls") },
  "tool.torches": { run: () => setTool("torches") },
  "tool.chests": { run: () => setTool("chests") },
  "tool.props": { run: () => setTool("props") },
  "tool.paint": { run: () => setTool("paint") },
  "tool.terrain": { run: () => setTool("terrain") },
  "tool.relief": { run: () => setTool("relief") },
  "tool.floor": { run: () => setTool("floor") },
  "tool.bridge": { run: () => setTool("bridge") },
  "tool.stair": { run: () => setTool("stair") },
  "tool.fog": { run: () => setTool("fog") },
  "tool.frame": {
    run: () => {
      setTool("move");
      useFrameOpen.setState({ open: true });
      openGmTab("map", "build");
    },
  },
  "tool.areaTurn": null,
  "tool.quickRuler": null,
  "tool.quickPing": null,

  "view.zoomIn": { run: () => map()?.zoom(1.2) },
  "view.zoomOut": { run: () => map()?.zoom(1 / 1.2) },
  "view.pan": null,
  "view.fit": { run: () => map()?.fit() },

  "combat.start": { when: ({ state }) => !state.battle.combat.active && state.battle.combat.order.length > 0, run: () => void act("combat:start", {}) },
  "combat.next": { when: inCombat, run: () => void act("combat:next", {}) },
  "combat.prev": { when: inCombat, run: () => void act("combat:prev", {}) },
  "combat.end": { when: inCombat, run: () => void confirmEndCombat() },
  "combat.reroll": { when: inCombat, run: () => void confirmRerollAll(false) },
  "combat.rollMobs": { when: (ctx) => !inCombat(ctx), run: () => void act("init:rollMobs", {}) },
  "combat.pass": {
    when: ({ state, gm }) => !gm && currentGroup(state).some((combatant) => combatant.ownerId === state.self.id),
    run: () => void act("combat:pass", {}),
  },

  "general.palette": null,
  "general.help": { run: () => useShortcutsHelp.setState({ open: true }) },
  "general.undo": null,
  "general.escape": null,
  "general.settings": { run: () => useSettingsOpen.setState({ open: true }) },
  "general.journal": { when: ({ gm }) => gm || useApp.getState().journal.length > 0, run: () => openJournal() },
  "general.pause": { run: ({ state }) => void act("pause:set", { paused: !state.pause }), on: ({ state }) => !!state.pause },
  "general.save": {
    run: () =>
      void saveSessionFile()
        .then((saved) => saved && toast({ kind: "success", text: t("session.saved") }))
        .catch((err: Error) => toast({ kind: "error", text: err.message })),
  },

  "time.plus1h": { when: ({ state }) => !!state.clock, run: () => void act("clock:advance", { minutes: 60 }) },
  "time.plus8h": { when: ({ state }) => !!state.clock, run: () => void act("clock:advance", { minutes: 8 * 60 }) },

  "prefs.diceAnim": toggleDevicePref("diceAnim"),
  "prefs.reduceFx": toggleDevicePref("reduceFx"),
  "prefs.followTurn": toggleDevicePref("followTurn"),
  "prefs.showFps": toggleDevicePref("showFps"),
  "prefs.mute": { run: () => setVolume({ muted: !useVolume.getState().muted }), on: () => useVolume.getState().muted },

  "panel.initiative": { run: ({ gm }) => goToPanel(commandById("panel.initiative"), gm) },
  "panel.mobs": { run: ({ gm }) => goToPanel(commandById("panel.mobs"), gm) },
  "panel.npcs": { run: ({ gm }) => goToPanel(commandById("panel.npcs"), gm) },
  "panel.allies": { run: ({ gm }) => goToPanel(commandById("panel.allies"), gm) },
  "panel.effects": { run: ({ gm }) => goToPanel(commandById("panel.effects"), gm) },
  "panel.scenes": { run: ({ gm }) => goToPanel(commandById("panel.scenes"), gm) },
  "panel.build": { run: ({ gm }) => goToPanel(commandById("panel.build"), gm) },
  "panel.map": { run: ({ gm }) => goToPanel(commandById("panel.map"), gm) },
  "panel.clock": { run: ({ gm }) => goToPanel(commandById("panel.clock"), gm) },
  "panel.weather": { run: ({ gm }) => goToPanel(commandById("panel.weather"), gm) },
  "panel.sound": { run: ({ gm }) => goToPanel(commandById("panel.sound"), gm) },
  "panel.handout": { run: ({ gm }) => goToPanel(commandById("panel.handout"), gm) },
  "panel.bestiary": { run: ({ gm }) => goToPanel(commandById("panel.bestiary"), gm) },
  "panel.tables": { run: ({ gm }) => goToPanel(commandById("panel.tables"), gm) },
  "panel.journal": { run: ({ gm }) => goToPanel(commandById("panel.journal"), gm) },
  "panel.players": { run: ({ gm }) => goToPanel(commandById("panel.players"), gm) },
  "panel.session": { run: ({ gm }) => goToPanel(commandById("panel.session"), gm) },
  "panel.invite": { when: ({ state }) => !!state.host, run: ({ gm }) => goToPanel(commandById("panel.invite"), gm) },
  "panel.selected": { run: ({ gm }) => goToPanel(commandById("panel.selected"), gm) },
  "panel.dice": { run: ({ gm }) => goToPanel(commandById("panel.dice"), gm) },
};

/** Monta o contexto a partir do estado de agora. */
export function commandContext(state: ClientState): CommandContext {
  const selectedId = useApp.getState().selectedId;
  const selected = selectedId ? allCombatants(state).find((combatant) => combatant.id === selectedId) : undefined;
  return { state, gm: state.self.role === "gm", selected };
}

/** Comando que a pessoa pode usar agora, com o que executar e, se for liga/desliga, o estado. */
export interface AvailableCommand {
  def: CommandDef;
  run: () => void;
  on?: boolean;
}

/** Comandos da busca que valem agora para esta pessoa, na ordem do registro. */
export function availableCommands(ctx: CommandContext): AvailableCommand[] {
  return COMMANDS.flatMap((def): AvailableCommand[] => {
    const runner = RUNNERS[def.id];
    if (!runner) return [];
    if ("gm" in def && def.gm && !ctx.gm) return [];
    if (runner.when && !runner.when(ctx)) return [];
    return [{ def, run: () => runner.run(ctx), on: runner.on?.(ctx) }];
  });
}
