import { Button, SimpleGrid, Text, Tooltip } from "@mantine/core";
import { useEffect, type ReactNode } from "react";
import { create } from "zustand";
import { IconBox, IconBrush, IconBuildingBridge2, IconFlame, IconFrame, IconStairs, IconLayoutBoardSplit, IconMountain, IconTexture, IconTree, IconWall } from "@tabler/icons-react";
import { useT, type MessageKey } from "../i18n";
import { TOOL_KEYS } from "../map/BattleMap";
import { FloorOptions } from "../map/floor/FloorOptions";
import { BridgeOptions } from "../map/bridge/BridgeOptions";
import { StairOptions } from "../map/stair/StairOptions";
import { MapChestOptions } from "../map/MapChests";
import { PropOptions } from "../map/MapProps";
import { MapTorchOptions } from "../map/MapTorches";
import { PaintOptions } from "../map/PaintOptions";
import { ReliefOptions } from "../map/terrain/ReliefOptions";
import { TerrainOptions } from "../map/terrain/TerrainOptions";
import { WallOptions } from "../map/WallShape";
import { setTool, useApp, type MapTool } from "../store";
import { FrameOptions } from "./FrameOptions";
import { TipTitle } from "./TipTitle";
import { Panel } from "./Panel";

/** Ferramentas de construção do mapa (passo 4 do cenário): saíram da barra do mapa e ficam neste painel. */
export const BUILD_TOOLS = ["walls", "torches", "chests", "props", "paint", "terrain", "relief", "floor", "bridge", "stair"] as const satisfies readonly MapTool[];
export type BuildTool = (typeof BUILD_TOOLS)[number];
export const isBuildTool = (tool: MapTool): tool is BuildTool => (BUILD_TOOLS as readonly MapTool[]).includes(tool);

const TOOLS: Record<BuildTool, { text: MessageKey; tip: MessageKey; icon: typeof IconWall }> = {
  walls: { text: "walls.tool", tip: "walls.toolTip", icon: IconWall },
  torches: { text: "torches.tool", tip: "torches.toolTip", icon: IconFlame },
  chests: { text: "chests.tool", tip: "chests.toolTip", icon: IconBox },
  props: { text: "props.tool", tip: "props.toolTip", icon: IconTree },
  paint: { text: "paint.tool", tip: "paint.toolTip", icon: IconBrush },
  terrain: { text: "terrain.tool", tip: "terrain.toolTip", icon: IconTexture },
  relief: { text: "relief.tool", tip: "relief.toolTip", icon: IconMountain },
  floor: { text: "floor.tool", tip: "floor.toolTip", icon: IconLayoutBoardSplit },
  bridge: { text: "bridge.tool", tip: "bridge.toolTip", icon: IconBuildingBridge2 },
  stair: { text: "stair.tool", tip: "stair.toolTip", icon: IconStairs },
};

/** Um ladrilho da grade do Construir: ícone em cima, nome embaixo; aceso quando escolhido. */
function BuildTile({ text, tip, shortcut, icon: Icon, active, onClick }: { text: string; tip: ReactNode; shortcut?: string; icon: typeof IconWall; active: boolean; onClick: () => void }) {
  return (
    <Tooltip label={<TipTitle title={text} shortcut={shortcut}>{tip}</TipTitle>}>
      <Button
        variant={active ? "filled" : "default"}
        h={48}
        px={0}
        role="radio"
        aria-checked={active}
        onClick={onClick}
        styles={{ inner: { height: "100%" }, label: { flexDirection: "column", justifyContent: "center", gap: 4, height: "100%" } }}
      >
        <Icon size={18} />
        <Text span size="xs" lh={1}>
          {text}
        </Text>
      </Button>
    </Tooltip>
  );
}

/**
 * Painel Construir (mestre, aba Mapa): escolhe a ferramenta de construção e mostra as opções dela logo abaixo,
 * em vez de flutuarem por cima do mapa. Lê do estado só o que as opções usam (paredes, tochas, o objeto escolhido):
 * a aba inteira fica em `memo` com `samePanelProps`, que ignora paredes e tochas.
 *
 * A *Moldura* (B-26) fica na mesma grade, mas não é ferramenta do mapa: abre as opções e deixa o mapa em *Mover*
 * (para arrastar e conferir a moldura). Escolher uma ferramenta fecha as opções dela.
 */
/** Opções da moldura abertas no Construir; fora do componente para a busca Ctrl+K abrir (B-32). */
export const useFrameOpen = create<{ open: boolean }>(() => ({ open: false }));
const setFrameOpen = (open: boolean) => useFrameOpen.setState({ open });

export function BuildPanel() {
  const t = useT();
  const tool = useApp((s) => s.tool);
  const walls = useApp((s) => s.state?.battle.walls);
  const sceneStyle = useApp((s) => s.state?.battle.map.wallStyle ?? "stone");
  const torchCount = useApp((s) => s.state?.battle.torches.length ?? 0);
  const selectedProp = useApp((s) => s.state?.battle.props.find((p) => p.id === s.selectedPropId) ?? null);
  const selectedBridge = useApp((s) => s.state?.battle.bridges.find((bridge) => bridge.id === s.selectedBridgeId) ?? null);
  const selectedStair = useApp((s) => s.state?.battle.stairs.find((stair) => stair.id === s.selectedStairId) ?? null);
  const frameOpen = useFrameOpen((s) => s.open);
  const frameShown = frameOpen && !isBuildTool(tool);
  // Ferramenta escolhida (no painel ou pela tecla) fecha a moldura de vez: o Esc de volta a Mover não a reabre.
  useEffect(() => {
    if (isBuildTool(tool)) setFrameOpen(false);
  }, [tool]);

  return (
    <Panel title={t("build.title")} anchor="build">
      <SimpleGrid cols={3} spacing={4} role="radiogroup" aria-label={t("build.pick")}>
        {BUILD_TOOLS.map((id) => {
          const { text, tip, icon } = TOOLS[id];
          const active = tool === id;
          return <BuildTile key={id} text={t(text)} tip={t(tip)} shortcut={TOOL_KEYS[id]} icon={icon} active={active} onClick={() => setTool(active ? "move" : id)} />;
        })}
        <BuildTile
          text={t("build.frame")}
          tip={t("build.frameTip")}
          icon={IconFrame}
          active={frameShown}
          onClick={() => {
            setFrameOpen(!frameShown);
            if (!frameShown) setTool("move");
          }}
        />
      </SimpleGrid>
      {tool === "walls" && walls && <WallOptions walls={walls} style={sceneStyle} />}
      {tool === "torches" && <MapTorchOptions count={torchCount} />}
      {tool === "chests" && <MapChestOptions />}
      {tool === "props" && <PropOptions selected={selectedProp} />}
      {tool === "paint" && <PaintOptions />}
      {tool === "terrain" && <TerrainOptions />}
      {tool === "relief" && <ReliefOptions />}
      {tool === "floor" && <FloorOptions />}
      {tool === "bridge" && <BridgeOptions selected={selectedBridge} />}
      {tool === "stair" && <StairOptions selected={selectedStair} />}
      {frameShown && <FrameOptions />}
      {!isBuildTool(tool) && !frameShown && (
        <Text size="xs" c="dimmed">
          {t("build.hint")}
        </Text>
      )}
    </Panel>
  );
}
