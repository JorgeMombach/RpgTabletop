import { ActionIcon, CloseButton, Divider, Group, Paper, Stack, Text, Tooltip } from "@mantine/core";
import { memo, useEffect, useRef } from "react";
import { create } from "zustand";
import {
  IconBox,
  IconBrush,
  IconBuildingBridge2,
  IconChevronDown,
  IconFlame,
  IconFrame,
  IconHome,
  IconStairs,
  IconLayoutBoardSplit,
  IconMountain,
  IconSailboat2,
  IconTexture,
  IconTree,
  IconWall,
  IconWand,
} from "@tabler/icons-react";
import { NEW_FRAME } from "@rpg/shared";
import { useT, type MessageKey } from "../i18n";
import { TOOL_KEYS } from "../palette/commandList";
import { FloorOptions } from "../map/floor/FloorOptions";
import { BridgeOptions } from "../map/bridge/BridgeOptions";
import { HouseOptions } from "../map/house/HouseOptions";
import { ShipOptions } from "../map/ship/ShipOptions";
import { StairOptions } from "../map/stair/StairOptions";
import type { MapView } from "../map/viewTracker";
import { boxOfStair } from "../map/zones/cardSide";
import { useCardSide } from "../map/zones/useCardSide";
import { MapChestOptions } from "../map/MapChests";
import { PropOptions } from "../map/MapProps";
import { MapTorchOptions } from "../map/MapTorches";
import { PaintOptions } from "../map/PaintOptions";
import { ReliefOptions } from "../map/terrain/ReliefOptions";
import { TerrainOptions } from "../map/terrain/TerrainOptions";
import { WallOptions } from "../map/WallShape";
import { setTool, useApp, type MapTool } from "../store";
import { FrameOptions, setFrameAndFit } from "./FrameOptions";
import { SceneGenDialog } from "./SceneGenDialog";
import { openSceneGen } from "./sceneGenStore";
import { TipTitle } from "./TipTitle";
import { useGmMode } from "./gmMode";

/** Ferramentas de construção do mapa: ficam na barra vertical colada no mapa (B-32), não na barra de cima. */
export const BUILD_TOOLS = [
  "walls",
  "torches",
  "chests",
  "props",
  "paint",
  "terrain",
  "relief",
  "floor",
  "bridge",
  "ship",
  "house",
  "stair",
] as const satisfies readonly MapTool[];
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
  ship: { text: "ship.tool", tip: "ship.toolTip", icon: IconSailboat2 },
  house: { text: "house.tool", tip: "house.toolTip", icon: IconHome },
  stair: { text: "stair.tool", tip: "stair.toolTip", icon: IconStairs },
};

/**
 * Opções da moldura abertas (B-26). A *Moldura* fica na mesma barra, mas não é ferramenta do mapa: abre as opções e
 * deixa o mapa em *Mover* (para arrastar e conferir a moldura). Escolher uma ferramenta fecha as opções dela.
 */
export const useFrameOpen = create<{ open: boolean }>(() => ({ open: false }));
const setFrameOpen = (open: boolean) => useFrameOpen.setState({ open });

/** Opções recolhidas (B-71): só o título fica, e a ferramenta continua na mão para usar o mapa que elas tapavam. */
const useOptionsFolded = create<{ folded: boolean }>(() => ({ folded: false }));

/** Barra de construir aberta pelo martelo no modo *Jogar* (no *Preparar* ela fica sempre à vista). */
const useBuildDock = create<{ open: boolean }>(() => ({ open: false }));

/** Mostra a barra (martelo, busca Ctrl+K). */
export function openBuildDock() {
  useBuildDock.setState({ open: true });
}

/** Abre as opções da moldura, com o mapa em *Mover*. */
export function openFrameOptions() {
  setTool("move");
  setFrameOpen(true);
  openBuildDock();
}

/** *Montar com moldura*, no mapa vazio: põe uma e já mostra as opções dela. */
export function startWithFrame() {
  openFrameOptions();
  void setFrameAndFit(NEW_FRAME);
}

/** Recolhe a barra no *Jogar*: a ferramenta volta a *Mover* e a moldura fecha. */
export function closeBuildDock() {
  useBuildDock.setState({ open: false });
  setFrameOpen(false);
  if (isBuildTool(useApp.getState().tool)) setTool("move");
}

/** A barra está à vista: no *Preparar*, com o martelo aberto ou com uma ferramenta de construir escolhida. */
export function useBuildDockShown(): boolean {
  const prepare = useGmMode() === "prepare";
  const open = useBuildDock((s) => s.open);
  const tool = useApp((s) => s.tool);
  const frameOpen = useFrameOpen((s) => s.open);
  return prepare || open || isBuildTool(tool) || frameOpen;
}

/**
 * Construir (B-32, mestre): uma barra vertical de ícones colada na borda esquerda do mapa, como a de camadas de outras
 * mesas, e as opções da ferramenta escolhida numa placa ao lado dela, perto de onde se constrói. No *Preparar* fica
 * sempre à vista; no *Jogar*, recolhida no martelo da barra do mapa, e a tecla de uma ferramenta abre sozinha.
 */
export const BuildDock = memo(function BuildDock({ viewNow }: { viewNow: () => MapView }) {
  const t = useT();
  const shown = useBuildDockShown();
  const tool = useApp((s) => s.tool);
  const frameOpen = useFrameOpen((s) => s.open);
  const frameShown = frameOpen && !isBuildTool(tool);
  const folded = useOptionsFolded((s) => s.folded);
  // Outra ferramenta (ou a moldura) abre com as opções à vista: é nelas que se escolhe o que pôr.
  useEffect(() => useOptionsFolded.setState({ folded: false }), [tool, frameShown]);
  // Ferramenta escolhida (na barra ou pela tecla) fecha a moldura de vez: o Esc de volta a Mover não a reabre.
  // No *Jogar*, a barra aberta pela tecla fica aberta até o martelo, como se tivesse sido aberta por ele.
  useEffect(() => {
    if (!isBuildTool(tool)) return;
    setFrameOpen(false);
    openBuildDock();
  }, [tool]);
  const title = isBuildTool(tool) ? t(TOOLS[tool].text) : frameShown ? t("mapPanel.frame") : null;
  // As opções crescem com uma escada escolhida (B-104): se a tapam, abrem do outro lado do mapa.
  const options = useRef<HTMLDivElement>(null);
  const selectedStair = useApp((s) => (tool === "stair" && s.state?.battle.stairs.find((stair) => stair.id === s.selectedStairId)) || null);
  const side = useCardSide(options, "left", {
    moment: selectedStair?.id ?? "",
    enabled: !!selectedStair,
    others: ".zone-card, .zone-alerts",
    zones: () => {
      const map = useApp.getState().state?.battle.map;
      return selectedStair && map ? [boxOfStair(selectedStair, map, viewNow())] : [];
    },
  });
  // A janela *Gerar cena* fica montada num lugar só, com a barra aberta ou recolhida: a busca Ctrl+K também a abre, e
  // recolher a barra com ela aberta não pode apagar as escolhas.
  return (
    <>
      <SceneGenDialog />
      {shown && (
        <div className={`build-dock at-${side}`}>
          <Paper className="build-rail" p={4} shadow="md" radius="md" role="radiogroup" aria-label={t("build.pick")}>
            <Stack gap={2}>
              {/* Primeiro e separada das peças: é o tamanho da cena, a decisão de antes de construir. */}
              <Tooltip position="right" label={<TipTitle title={t("build.frame")}>{t("build.frameTip")}</TipTitle>}>
                <ActionIcon
                  size="lg"
                  variant={frameShown ? "filled" : "subtle"}
                  color={frameShown ? undefined : "gray"}
                  role="radio"
                  aria-checked={frameShown}
                  aria-label={t("build.frame")}
                  data-tour="build-frame"
                  onClick={() => {
                    setFrameOpen(!frameShown);
                    if (!frameShown) setTool("move");
                  }}
                >
                  <IconFrame size={18} />
                </ActionIcon>
              </Tooltip>
              <Divider my={2} />
              {BUILD_TOOLS.map((id) => {
                const { text, tip, icon: Icon } = TOOLS[id];
                const active = tool === id;
                return (
                  <Tooltip
                    key={id}
                    position="right"
                    label={
                      <TipTitle title={t(text)} shortcut={TOOL_KEYS[id]}>
                        {t(tip)}
                      </TipTitle>
                    }
                  >
                    <ActionIcon
                      size="lg"
                      variant={active ? "filled" : "subtle"}
                      color={active ? undefined : "gray"}
                      role="radio"
                      aria-checked={active}
                      aria-label={t(text)}
                      data-tour={`build-${id}`}
                      onClick={() => setTool(active ? "move" : id)}
                    >
                      <Icon size={18} />
                    </ActionIcon>
                  </Tooltip>
                );
              })}
              <Tooltip position="right" label={<TipTitle title={t("sceneGen.title")}>{t("build.generateTip")}</TipTitle>}>
                <ActionIcon size="lg" variant="subtle" color="gray" aria-label={t("sceneGen.title")} onClick={openSceneGen}>
                  <IconWand size={18} />
                </ActionIcon>
              </Tooltip>
            </Stack>
          </Paper>
          {title && (
            <Paper ref={options} className="build-options plaque" data-folded={folded || undefined} p="sm" shadow="md" radius="md">
              <Group justify="space-between" wrap="nowrap" mb={folded ? 0 : 6}>
                <Text ff="heading" fw={700} size="sm" c="bronze.4" truncate>
                  {title}
                </Text>
                <Group gap={2} wrap="nowrap" style={{ flex: "none" }}>
                  <Tooltip label={t(folded ? "build.unfoldTip" : "build.foldTip")}>
                    <ActionIcon
                      size={24}
                      variant="subtle"
                      color="gray"
                      aria-label={t(folded ? "build.unfold" : "build.fold")}
                      aria-expanded={!folded}
                      onClick={() => useOptionsFolded.setState({ folded: !folded })}
                    >
                      <IconChevronDown size={16} style={{ transform: folded ? undefined : "rotate(180deg)" }} />
                    </ActionIcon>
                  </Tooltip>
                  <Tooltip label={t("build.closeTip")}>
                    <CloseButton
                      size={24}
                      aria-label={t("common.close")}
                      onClick={() => {
                        setFrameOpen(false);
                        setTool("move");
                      }}
                    />
                  </Tooltip>
                </Group>
              </Group>
              <div className="build-options-body">
                <BuildOptions tool={tool} frameShown={frameShown} />
              </div>
            </Paper>
          )}
        </div>
      )}
    </>
  );
});

/** Opções da ferramenta: leem do estado só o que usam (paredes, tochas, o objeto escolhido), aqui e não no mapa. */
function BuildOptions({ tool, frameShown }: { tool: MapTool; frameShown: boolean }) {
  const walls = useApp((s) => s.state?.battle.walls);
  const sceneStyle = useApp((s) => s.state?.battle.map.wallStyle ?? "stone");
  const torchCount = useApp((s) => s.state?.battle.torches.length ?? 0);
  const selectedProp = useApp((s) => s.state?.battle.props.find((p) => p.id === s.selectedPropId) ?? null);
  const selectedBridge = useApp((s) => s.state?.battle.bridges.find((bridge) => bridge.id === s.selectedBridgeId) ?? null);
  const selectedHouse = useApp((s) => s.state?.battle.houses.find((house) => house.id === s.selectedHouseId) ?? null);
  const selectedShip = useApp((s) => s.state?.battle.ships.find((ship) => ship.id === s.selectedShipId) ?? null);
  const selectedStair = useApp((s) => s.state?.battle.stairs.find((stair) => stair.id === s.selectedStairId) ?? null);
  return (
    <>
      {tool === "walls" && walls && <WallOptions walls={walls} style={sceneStyle} />}
      {tool === "torches" && <MapTorchOptions count={torchCount} />}
      {tool === "chests" && <MapChestOptions />}
      {tool === "props" && <PropOptions selected={selectedProp} />}
      {tool === "paint" && <PaintOptions />}
      {tool === "terrain" && <TerrainOptions />}
      {tool === "relief" && <ReliefOptions />}
      {tool === "floor" && <FloorOptions />}
      {tool === "bridge" && <BridgeOptions selected={selectedBridge} />}
      {tool === "ship" && <ShipOptions selected={selectedShip} />}
      {tool === "house" && <HouseOptions selected={selectedHouse} />}
      {tool === "stair" && <StairOptions selected={selectedStair} />}
      {frameShown && <FrameOptions />}
    </>
  );
}
