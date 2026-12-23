import { Box, Button, Group, SegmentedControl, Switch, Text, Tooltip } from "@mantine/core";
import { IconArrowBackUp, IconDice5, IconTrash } from "@tabler/icons-react";
import { refitShip, shipHull, type Ship } from "@rpg/shared";
import { memo } from "react";
import { useT } from "../../i18n";
import { useApp } from "../../store";
import { removeShips, undo, updateShip, useMapUndo } from "../mapHistory";
import { SHIP_MODELS, shipModelOf, type ShipModel } from "./shipLayout";
import { nextShipSeed } from "./shipTool";

const MODEL_LABEL = {
  "schooner-small": "ship.schoonerSmall",
  "schooner-large": "ship.schooner",
  galleon: "ship.galleon",
} as const satisfies Record<ShipModel["id"], string>;

/**
 * Opções da ferramenta Navio (mestre, docs/design/navio.md): qual navio, mastros e velas e *Variar* do próximo navio; com
 * um escolhido, os mesmos controles mudam o dele, e dá para apagá-lo.
 */
export const ShipOptions = memo(function ShipOptions({ selected }: { selected: Ship | null }) {
  const t = useT();
  const brush = useApp((s) => s.shipBrush);
  const undoCount = useMapUndo((s) => s.ship);
  const { rigging } = selected ?? brush;
  const model = shipModelOf(selected ?? brush);
  const { length, rows } = shipHull(model);

  function pickModel(id: string) {
    const next = SHIP_MODELS.find((option) => option.id === id);
    if (!next) return;
    const { kind, size } = next;
    useApp.setState((s) => ({ shipBrush: { ...s.shipBrush, kind, size } }));
    if (selected && next !== model) void updateShip(selected, refitShip(selected, { kind, size }));
  }
  function showRigging(next: boolean) {
    useApp.setState((s) => ({ shipBrush: { ...s.shipBrush, rigging: next } }));
    if (selected) void updateShip(selected, { rigging: next });
  }
  function vary() {
    if (selected) void updateShip(selected, { seed: Math.floor(Math.random() * 2 ** 16) });
    else nextShipSeed();
  }

  return (
    <Box>
      <SegmentedControl
        size="xs"
        fullWidth
        data={SHIP_MODELS.map(({ id }) => ({ value: id, label: t(MODEL_LABEL[id]) }))}
        value={model.id}
        onChange={pickModel}
        aria-label={t("ship.model")}
      />
      <Text size="xs" c="dimmed" mt={4}>
        {t("ship.measure", { length, rows })}
      </Text>
      <Switch size="xs" mt={10} label={t("ship.rigging")} checked={rigging} onChange={(event) => showRigging(event.currentTarget.checked)} />
      <Group gap="xs" wrap="wrap" align="center" mt={10}>
        <Tooltip label={t("ship.varyTip")}>
          <Button size="compact-xs" variant="default" leftSection={<IconDice5 size={12} />} onClick={vary}>
            {t("props.vary")}
          </Button>
        </Tooltip>
        <Tooltip label={t("ship.undoTip")}>
          <Button size="compact-xs" variant="default" disabled={undoCount === 0} leftSection={<IconArrowBackUp size={12} />} onClick={() => void undo("ship")}>
            {t("walls.undo")}
          </Button>
        </Tooltip>
        {selected && (
          <Button
            size="compact-xs"
            variant="default"
            color="red"
            leftSection={<IconTrash size={12} />}
            onClick={() => {
              void removeShips([selected]);
              useApp.setState({ selectedShipId: null });
            }}
          >
            {t("ship.remove")}
          </Button>
        )}
      </Group>
      <Text size="xs" c="dimmed" mt={6}>
        {t(selected ? "ship.hintSelected" : "ship.hint")}
      </Text>
    </Box>
  );
});
