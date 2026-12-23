import { Box, Button, Group, SegmentedControl, Switch, Text, Tooltip } from "@mantine/core";
import { IconArrowBackUp, IconDice5, IconTrash } from "@tabler/icons-react";
import { refitShip, SHIP_SIZES, type Ship, type ShipSize } from "@rpg/shared";
import { memo } from "react";
import { useT } from "../../i18n";
import { useApp } from "../../store";
import { removeShips, undo, updateShip, useMapUndo } from "../mapHistory";
import { nextShipSeed } from "./shipTool";

const SIZE_LABEL = { large: "ship.large", small: "ship.small" } as const satisfies Record<ShipSize, string>;

/**
 * Opções da ferramenta Navio (mestre, docs/design/navio.md): tamanho, mastros e velas e *Variar* do próximo navio; com
 * um escolhido, os mesmos controles mudam o dele, e dá para apagá-lo.
 */
export const ShipOptions = memo(function ShipOptions({ selected }: { selected: Ship | null }) {
  const t = useT();
  const brush = useApp((s) => s.shipBrush);
  const undoCount = useMapUndo((s) => s.ship);
  const { size, rigging } = selected ?? brush;

  function pickSize(next: ShipSize) {
    useApp.setState((s) => ({ shipBrush: { ...s.shipBrush, size: next } }));
    if (selected && selected.size !== next) void updateShip(selected, refitShip(selected, { size: next }));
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
      <Group gap={6} wrap="nowrap">
        <Text size="xs" c="dimmed" style={{ flex: "none" }}>
          {t("ship.size")}
        </Text>
        <SegmentedControl
          size="xs"
          style={{ flex: 1 }}
          data={SHIP_SIZES.map((value) => ({ value, label: t(SIZE_LABEL[value]) }))}
          value={size}
          onChange={(value) => pickSize(value === "small" ? "small" : "large")}
          aria-label={t("ship.size")}
        />
      </Group>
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
