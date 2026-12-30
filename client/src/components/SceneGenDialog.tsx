import { Button, Checkbox, Group, Modal, SegmentedControl, Select, Stack, Text, TextInput, Tooltip } from "@mantine/core";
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
import { freeName } from "../freeName";
import { useT, type MessageKey } from "../i18n";
import { useApp } from "../store";
import { openCreatedScene, tellCreatedScene } from "./openCreatedScene";
import { PREVIEW_WIDTH, ScenePreview } from "./ScenePreview";
import { closeSceneGen, rerollSceneSeed, useSceneGenOpen } from "./sceneGenStore";
import { closeWorldMap } from "./worldMapStore";
import { SCENE_KIND_LABEL } from "../optionLabels";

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
  // Escolha: só ruas, o canal com cais e pontes, ou a muralha num lado.
  landmark: {
    label: "sceneGen.landmark",
    levels: ["sceneGen.landmarkNone", "sceneGen.landmarkCanal", "sceneGen.landmarkWall"],
  },
  interiors: {
    label: "sceneGen.interiors",
    levels: ["sceneGen.fewMasc", "sceneGen.normal", "sceneGen.manyMasc"],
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

/**
 * Gerar cena (B-35, docs/design/gerador.md): tipo, tamanho e densidade, prévia na hora, *Variar* e *Criar*. A
 * prévia é a mesma função que o servidor roda com a semente, então a cena criada é a da prévia.
 */
export function SceneGenDialog() {
  const t = useT();
  const open = useSceneGenOpen((s) => s.open);
  const scenes = useApp((s) => s.state?.scenes);
  const fighting = useApp((s) => s.state?.battle.combat.active ?? false);
  const [kind, setKind] = useState<SceneKind>("dungeon");
  const [size, setSize] = useState<SceneSize>("medium");
  const [levels, setLevels] = useState<Level[]>(() => KIND_LEVELS.dungeon.map(() => 1));
  const seed = useSceneGenOpen((s) => s.seed);
  const from = useSceneGenOpen((s) => s.from);
  const wanted = useSceneGenOpen((s) => s.wanted);
  const [name, setName] = useState<string | null>(null);
  // Coberta por padrão: aberta sem névoa, a planta inteira aparece para os jogadores (B-84).
  const [fog, setFog] = useState(true);
  // Com a visão, os jogadores já veem em volta dos personagens: só com a névoa, a masmorra abria toda preta (B-102).
  const [vision, setVision] = useState(true);
  const [busy, setBusy] = useState<"open" | "keep" | null>(null);

  // Cada vez que abre, o nome padrão de novo (a semente nova já chega com a abertura: `openSceneGen`).
  // Vinda do mapa do mundo, já com o tipo que combina com o lugar; da busca Ctrl+K, com o que a pessoa procurou.
  useEffect(() => {
    if (!open) return;
    setName(null);
    setFog(true);
    setVision(true);
    const kindAsked = from?.kind ?? wanted;
    if (kindAsked) chooseKind(kindAsked);
  }, [open, from, wanted]);

  const scene = useMemo(() => (open ? generateScene({ kind, size, levels, seed }, "preview") : null), [open, kind, size, levels, seed]);
  const sceneNames = (scenes ?? []).map((listed) => listed.name);
  const defaultName = freeName(sceneNames, sceneNames.length + 1, (n) => t("sceneGen.defaultName", { kind: t(SCENE_KIND_LABEL[kind]), n }));
  const finalName = (name ?? defaultName).trim() || defaultName;

  function chooseKind(next: SceneKind) {
    setKind(next);
    setLevels(KIND_LEVELS[next].map(() => 1));
  }

  /** Cria e abre para a mesa, ou só guarda na lista de cenas (os jogadores continuam onde estão). */
  async function create(then: "open" | "keep") {
    const state = useApp.getState().state;
    if (!state) return;
    setBusy(then);
    const result = await act("scene:generate", {
      kind,
      size,
      levels,
      seed,
      name: finalName,
      fog,
      vision: fog && vision,
    });
    setBusy(null);
    if (!result.ok) return;
    closeSceneGen();
    const [sceneId] = result.ids ?? [];
    if (!sceneId) return;
    if (from) {
      await from.created({ id: sceneId, name: finalName, kind });
      if (then === "open") closeWorldMap();
    }
    const created = { id: sceneId, name: finalName };
    if (then === "open") await openCreatedScene(state, created);
    else tellCreatedScene(created);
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
              label: t(SCENE_KIND_LABEL[id]),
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
              aria-label={t("sceneGen.size")}
              value={size}
              onChange={(value) => {
                const next = SCENE_SIZE_IDS.find((id) => id === value);
                if (next) setSize(next);
              }}
              data={SCENE_SIZE_IDS.map((id) => ({
                value: id,
                label: t(kind === "city" && id === "small" ? "sceneGen.sizeVillage" : SIZE_LABEL[id]),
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
                aria-label={t(LEVEL_TEXT[key].label)}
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
        <Group gap="sm">
          <Stack gap={4}>
            <Checkbox label={t("sceneGen.fog")} checked={fog} onChange={(event) => setFog(event.currentTarget.checked)} />
            <Tooltip label={t("sceneGen.visionTip")} multiline w={280}>
              <Checkbox
                label={t("fog.vision")}
                checked={fog && vision}
                disabled={!fog}
                onChange={(event) => setVision(event.currentTarget.checked)}
                w="fit-content"
              />
            </Tooltip>
          </Stack>
          {/* Em combate a cena não abre: só o botão que diz o que acontece. */}
          <Button variant={fighting ? "filled" : "default"} loading={busy === "keep"} disabled={busy === "open"} onClick={() => void create("keep")}>
            {t("sceneGen.createOnly")}
          </Button>
          {!fighting && (
            <Button loading={busy === "open"} disabled={busy === "keep"} onClick={() => void create("open")}>
              {t("sceneGen.create")}
            </Button>
          )}
        </Group>
      </Group>
    </Modal>
  );
}
