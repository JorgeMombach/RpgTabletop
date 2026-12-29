import { Paper, Text, UnstyledButton } from "@mantine/core";
import { IconSwords } from "@tabler/icons-react";
import type { ClientState } from "@rpg/shared";
import { useT } from "../../i18n";
import { viewStorey } from "../viewStorey";
import { Faces, Mark } from "./StoreyPicker";
import { ownRows, type StoreyRow } from "./storeyList";
import { usePickerHeight } from "./usePickerHeight";
import { useStoreyKeys } from "./useStoreyKeys";

/** Jogador com o personagem num andar e o invocado em outro (B-88): alterna só entre esses. Com todos no mesmo, não aparece. */
export function StoreySwitch({ state, compact }: { state: ClientState; compact: boolean }) {
  const rows = ownRows(state);
  return rows.length > 0 && <Rows rows={rows} compact={compact} />;
}

function Rows({ rows, compact }: { rows: StoreyRow[]; compact: boolean }) {
  const t = useT();
  const rootRef = usePickerHeight();
  useStoreyKeys();
  return (
    <div className="storey-picker storey-switch" ref={rootRef} data-compact={compact || undefined}>
      <Paper component="section" className="storeys" p={4} shadow="md" radius="md" aria-label={t("storeys.mine")}>
        <div className="storey-rows">
          {rows.map((row) => (
            <div key={row.id} className="storey-row" data-seen={row.seen || undefined}>
              <UnstyledButton className="storey-go" aria-current={row.seen} onClick={() => void viewStorey(row.id)}>
                <Text span size="sm" fw={row.seen ? 700 : 500} truncate title={row.name}>
                  {row.name}
                </Text>
                {row.acting && (
                  <Mark label={t("storeys.acting")} className="acting">
                    <IconSwords size={14} />
                  </Mark>
                )}
                <Faces row={row} />
              </UnstyledButton>
            </div>
          ))}
        </div>
      </Paper>
    </div>
  );
}
