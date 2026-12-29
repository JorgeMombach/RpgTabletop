import { Portal } from "@mantine/core";
import { IconChevronRight, IconStairs } from "@tabler/icons-react";
import type { ClientState } from "@rpg/shared";
import { useRef } from "react";
import { useT } from "../../i18n";
import { MenuItem, useSidePanel } from "../TokenMenu";
import { takeToStorey } from "./storeyActions";
import { storeysToGo } from "./storeyList";

/** *Levar ao andar…* (mestre, B-88), no menu do token e no do grupo: a lista de andares abre ao lado. Some sem outro andar para ir. */
export function StoreySubmenu({
  state,
  ids,
  menu,
  open,
  onOpen,
  onClose,
}: {
  state: ClientState;
  ids: string[];
  menu: React.RefObject<HTMLDivElement | null>;
  open: boolean;
  onOpen: () => void;
  /** Fecha o menu inteiro, depois de escolher. */
  onClose: () => void;
}) {
  const t = useT();
  const anchor = useRef<HTMLButtonElement>(null);
  const targets = storeysToGo(state, ids);
  if (targets.length === 0) return null;
  return (
    <>
      <MenuItem
        ref={anchor}
        icon={<IconStairs size={16} />}
        open={open}
        onClick={onOpen}
        onMouseEnter={onOpen}
        right={<IconChevronRight size={14} color="var(--mantine-color-dark-3)" />}
      >
        {t("storeys.take")}
      </MenuItem>
      {open && (
        <Targets
          targets={targets}
          menu={menu}
          anchor={anchor}
          onPick={(id) => {
            void takeToStorey(ids, id);
            onClose();
          }}
        />
      )}
    </>
  );
}

function Targets({
  targets,
  menu,
  anchor,
  onPick,
}: {
  targets: { id: string; name: string }[];
  menu: React.RefObject<HTMLDivElement | null>;
  anchor: React.RefObject<HTMLButtonElement | null>;
  onPick: (id: string) => void;
}) {
  const t = useT();
  const { pos, attach } = useSidePanel(menu, anchor);
  return (
    <Portal>
      <div
        ref={attach}
        className="token-menu token-menu-storeys"
        role="menu"
        aria-label={t("storeys.take")}
        style={pos}
        onContextMenu={(e) => e.preventDefault()}
      >
        {targets.map(({ id, name }) => (
          <MenuItem key={id} icon={<IconStairs size={16} />} onClick={() => onPick(id)}>
            {name}
          </MenuItem>
        ))}
      </div>
    </Portal>
  );
}
