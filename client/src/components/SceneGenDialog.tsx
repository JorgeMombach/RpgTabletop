import { Button, Group, Modal, SegmentedControl, Select, Stack, Text, TextInput } from "@mantine/core";
import { IconArrowsShuffle } from "@tabler/icons-react";
import { useEffect, useMemo, useState } from "react";
import {
  generateScene,
  KIND_LEVELS,
  LIMITS,
  SCENE_KINDS,
  SCENE_SIZE_IDS,
  SCENE_SIZES,
  type Level,
  type LevelKey,
  type SceneKind,
  type SceneSize,
} from "@rpg/shared";
import { act } from "../actions";
import { switchScene } from "../commands";
import { useT, type MessageKey } from "../i18n";
import { toast } from "../notify";
import { useMapBridge } from "../palette/mapBridge";
import { useApp } from "../store";
import { PREVIEW_WIDTH, ScenePreview } from "./ScenePreview";
import { closeSceneGen, rerollSceneSeed, useSceneGenOpen } from "./sceneGenStore";

const KIND_LABEL: Record<SceneKind, MessageKey> = {
  dungeon: "sceneGen.kindDungeon",
  cave: "sceneGen.kindCave",
  tavern: "sceneGen.kindTavern",
  forest: "sceneGen.kindForest",
  clearing: "sceneGen.kindClearing",
  field: "sceneGen.kindField",
  farm: "sceneGen.kindFarm",
  gates: "sceneGen.kindGates",
  river: "sceneGen.kindRiver",
  desert: "sceneGen.kindDesert",
  coast: "sceneGen.kindCoast",
  sea: "sceneGen.kindSea",
};
const SIZE_LABEL: Record<SceneSize, MessageKey> = {
  small: "sceneGen.sizeSmall",
  medium: "sceneGen.sizeMedium",
  large: "sceneGen.sizeLarge",
};
/** Nome de cada linha de densidade e dos três níveis dela (o gênero muda: *Poucas salas*, *Poucas decorações*). */
const LEVEL_TEXT: Record<LevelKey, { label: MessageKey; levels: readonly [MessageKey, MessageKey, MessageKey] }> = {
  rooms: {
    label: "sceneGen.rooms",
    levels: ["sceneGen.fewFem", "sceneGen.normal", "sceneGen.manyFem"],
  },
  clutter: {
    label: "sceneGen.clutter",
    levels: ["sceneGen.fewFem", "sceneGen.normal", "sceneGen.manyFem"],
  },
  halls: {
    label: "sceneGen.halls",
    levels: ["sceneGen.fewMasc", "sceneGen.normal", "sceneGen.manyMasc"],
  },
  water: {
    label: "sceneGen.water",
    levels: ["sceneGen.fewFemOne", "sceneGen.normal", "sceneGen.manyFemOne"],
  },
  chambers: {
    label: "sceneGen.chambers",
    levels: ["sceneGen.fewMasc", "sceneGen.normal", "sceneGen.manyMasc"],
  },
  furniture: {
    label: "sceneGen.furniture",
    levels: ["sceneGen.furnitureFew", "sceneGen.normal", "sceneGen.furnitureMany"],
  },
  mess: {
    label: "sceneGen.mess",
    levels: ["sceneGen.messFew", "sceneGen.normal", "sceneGen.messMany"],
  },
  trees: {
    label: "sceneGen.trees",
    levels: ["sceneGen.treesFew", "sceneGen.normal", "sceneGen.treesMany"],
  },
  glade: {
    label: "sceneGen.glade",
    levels: ["sceneGen.gladeSmall", "sceneGen.normal", "sceneGen.gladeLarge"],
  },
  stones: {
    label: "sceneGen.stones",
    levels: ["sceneGen.fewFem", "sceneGen.normal", "sceneGen.manyFem"],
  },
  riverWidth: {
    label: "sceneGen.riverWidth",
    levels: ["sceneGen.riverNarrow", "sceneGen.normal", "sceneGen.riverWide"],
  },
  seaShare: {
    label: "sceneGen.seaShare",
    levels: ["sceneGen.seaFew", "sceneGen.normal", "sceneGen.seaMany"],
  },
  rocks: {
    label: "sceneGen.rocks",
    levels: ["sceneGen.fewFem", "sceneGen.normal", "sceneGen.manyFem"],
  },
  islands: {
    label: "sceneGen.islands",
    levels: ["sceneGen.fewFem", "sceneGen.normal", "sceneGen.manyFem"],
  },
  boats: {
    label: "sceneGen.boats",
    levels: ["sceneGen.boatsFew", "sceneGen.normal", "sceneGen.boatsMany"],
  },
  dunes: {
    label: "sceneGen.dunes",
    levels: ["sceneGen.fewFem", "sceneGen.normal", "sceneGen.manyFem"],
  },
  // Escolha, não densidade: nenhum, poço raso ou lago.
  oasis: {
    label: "sceneGen.oasis",
    levels: ["sceneGen.oasisNone", "sceneGen.oasisSmall", "sceneGen.oasisLarge"],
  },
  crops: {
    label: "sceneGen.crops",
    levels: ["sceneGen.fewFem", "sceneGen.normal", "sceneGen.manyFem"],
  },
  // Escolha, não densidade: só a casa, com o celeiro, ou a casa maior com celeiro de baias e barracão.
  buildings: {
    label: "sceneGen.buildings",
    levels: ["sceneGen.buildingsHouse", "sceneGen.buildingsBarn", "sceneGen.buildingsFull"],
  },
  // Escolhas: a muralha dos portões da cidade (com ou sem passarela e torres) e o fosso.
  ramparts: {
    label: "sceneGen.ramparts",
    levels: ["sceneGen.rampartsPlain", "sceneGen.rampartsWalkway", "sceneGen.rampartsFortified"],
  },
  moat: {
    label: "sceneGen.moat",
    levels: ["sceneGen.moatNone", "sceneGen.moatDry", "sceneGen.moatWater"],
  },
  houses: {
    label: "sceneGen.houses",
    levels: ["sceneGen.fewFem", "sceneGen.normal", "sceneGen.manyFem"],
  },
  // Escolha, não densidade: os três valores são ENTRANCE_NONE, _ABOVE e _SIDE.
  entrance: {
    label: "sceneGen.entrance",
    levels: ["sceneGen.entranceNone", "sceneGen.entranceAbove", "sceneGen.entranceSide"],
  },
};
const LEVELS: readonly Level[] = [0, 1, 2];
/** Largura da coluna das escolhas, em pixels. */
const OPTIONS_WIDTH = 260;

/** Quanto esperar a cena nova chegar antes de desistir de enquadrar. */
const FIT_WAIT_MS = 5000;

/**
 * Enquadra a cena nova quando ela chega do servidor (a troca responde antes do estado novo). Dois quadros depois,
 * para o mapa já estar com a moldura nova.
 */
function fitWhenOpened(sceneId: string) {
  const fitSoon = () => requestAnimationFrame(() => requestAnimationFrame(() => useMapBridge.getState().bridge?.fit()));
  if (useApp.getState().state?.sceneId === sceneId) return fitSoon();
  const stop = useApp.subscribe((app) => {
    if (app.state?.sceneId !== sceneId) return;
    stop();
    clearTimeout(timer);
    fitSoon();
  });
  const timer = setTimeout(stop, FIT_WAIT_MS);
}

/**
 * Gerar cena (B-35, docs/design/gerador.md): tipo, tamanho e densidade, prévia na hora, *Variar* e *Criar cena*. A
 * prévia é a mesma função que o servidor roda com a semente, então a cena criada é a da prévia.
 */
export function SceneGenDialog() {
  const t = useT();
  const open = useSceneGenOpen((s) => s.open);
  const sceneCount = useApp((s) => s.state?.scenes?.length ?? 0);
  const [kind, setKind] = useState<SceneKind>("dungeon");
  const [size, setSize] = useState<SceneSize>("medium");
  const [levels, setLevels] = useState<Level[]>(() => KIND_LEVELS.dungeon.map(() => 1));
  const seed = useSceneGenOpen((s) => s.seed);
  const [name, setName] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  // Cada vez que abre, o nome padrão de novo (a semente nova já chega com a abertura: `openSceneGen`).
  useEffect(() => {
    if (open) setName(null);
  }, [open]);

  const scene = useMemo(() => (open ? generateScene({ kind, size, levels, seed }, "preview") : null), [open, kind, size, levels, seed]);
  const defaultName = t("sceneGen.defaultName", {
    kind: t(KIND_LABEL[kind]),
    n: sceneCount + 1,
  });
  const finalName = (name ?? defaultName).trim() || defaultName;

  function chooseKind(next: SceneKind) {
    setKind(next);
    setLevels(KIND_LEVELS[next].map(() => 1));
  }

  async function create() {
    const state = useApp.getState().state;
    if (!state) return;
    setBusy(true);
    const result = await act("scene:generate", {
      kind,
      size,
      levels,
      seed,
      name: finalName,
    });
    setBusy(false);
    if (!result.ok) return;
    closeSceneGen();
    const [sceneId] = result.ids ?? [];
    if (!sceneId) return;
    if (state.battle.combat.active)
      toast({
        kind: "info",
        text: t("sceneGen.createdInCombat", { name: finalName }),
      });
    else if (await switchScene(state, { id: sceneId, name: finalName })) fitWhenOpened(sceneId);
  }

  const { cols, rows } = SCENE_SIZES[size];
  return (
    <Modal opened={open} onClose={closeSceneGen} title={t("sceneGen.title")} size={OPTIONS_WIDTH + PREVIEW_WIDTH + 64}>
      {/* Escolhas à esquerda e prévia à direita: cabe em 1024 × 640 sem rolar. */}
      <Group align="flex-start" gap="md" wrap="nowrap">
        <Stack gap="sm" w={OPTIONS_WIDTH} style={{ flexShrink: 0 }}>
          <Select
            label={t("sceneGen.kind")}
            data={SCENE_KINDS.map((id) => ({
              value: id,
              label: t(KIND_LABEL[id]),
            }))}
            value={kind}
            allowDeselect={false}
            onChange={(value) => {
              const next = SCENE_KINDS.find((id) => id === value);
              if (next) chooseKind(next);
            }}
          />
          <div>
            <Text size="sm" fw={500} mb={4}>
              {t("sceneGen.size")}
            </Text>
            <SegmentedControl
              fullWidth
              value={size}
              onChange={(value) => {
                const next = SCENE_SIZE_IDS.find((id) => id === value);
                if (next) setSize(next);
              }}
              data={SCENE_SIZE_IDS.map((id) => ({
                value: id,
                label: t(SIZE_LABEL[id]),
              }))}
            />
          </div>
          {KIND_LEVELS[kind].map((key, index) => (
            <div key={key}>
              <Text size="sm" fw={500} mb={4}>
                {t(LEVEL_TEXT[key].label)}
              </Text>
              <SegmentedControl
                fullWidth
                value={String(levels[index] ?? 1)}
                onChange={(value) => {
                  const next = LEVELS.find((level) => String(level) === value);
                  if (next !== undefined) setLevels((current) => current.map((old, position) => (position === index ? next : old)));
                }}
                data={LEVELS.map((level) => ({
                  value: String(level),
                  label: t(LEVEL_TEXT[key].levels[level]),
                }))}
              />
            </div>
          ))}
          <TextInput
            label={t("sceneGen.name")}
            value={name ?? defaultName}
            maxLength={LIMITS.sceneName}
            onChange={(event) => setName(event.currentTarget.value)}
          />
        </Stack>
        <Stack gap={4} style={{ flex: 1, minWidth: 0 }}>
          {scene && <ScenePreview scene={scene} />}
          <Text size="xs" c="dimmed" ta="center">
            {t("sceneGen.cells", { cols, rows })}
          </Text>
        </Stack>
      </Group>
      <Group justify="space-between" mt="md">
        <Button variant="default" leftSection={<IconArrowsShuffle size={16} />} onClick={rerollSceneSeed}>
          {t("sceneGen.vary")}
        </Button>
        <Button loading={busy} onClick={() => void create()}>
          {t("sceneGen.create")}
        </Button>
      </Group>
    </Modal>
  );
}
