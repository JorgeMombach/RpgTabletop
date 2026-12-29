import { isPlaced } from "../combatants";
import { Group, Portal, Text } from "@mantine/core";
import {
  IconBolt,
  IconBox,
  IconDice5,
  IconDoor,
  IconDoorEnter,
  IconDoorExit,
  IconEye,
  IconEyeOff,
  IconFlame,
  IconFlameOff,
  IconHandFinger,
  IconLock,
  IconLockOpen,
  IconMapPin,
  IconPencil,
  IconRotateClockwise,
  IconSkull,
  IconSquare,
  IconTrash,
  IconTree,
  IconUsersGroup,
  IconWindow,
} from "@tabler/icons-react";
import type { ClientState } from "@rpg/shared";
import { useEffect, useRef, type ReactNode } from "react";
import { act } from "../actions";
import { useT, type MessageKey } from "../i18n";
import { setTool, useApp } from "../store";
import { gatherParty } from "./gatherParty";
import { openChest } from "./MapChests";
import { PROP_LABEL } from "./props/propLabels";
import { placeTorch } from "./MapTorches";
import { addChest, recordTorchErase, removeChest, removeMarker, removeProps, removeWall, updateMarker, updateProp } from "./mapHistory";
import { pickMarker, placeMarker } from "./SceneMarkers";
import { zoneHas } from "./zones/zoneCells";
import { drawZone, pickZone } from "./zones/zoneTool";
import { liveMapThing, type MapThing } from "./mapPick";
import { tourSignal } from "../tour/runTrail";
import { MenuItem, useMenuFrame } from "./TokenMenu";

/** Quanto girar um objeto por clique, em graus. */
const PROP_TURN = 90;

/**
 * Menu do botão direito no mapa (B-32), fora dos tokens: no chão, numa porta, janela, baú, tocha ou objeto. As
 * mesmas ações das ferramentas de construir e do clique, perto de onde a pessoa está olhando. O servidor confere as
 * permissões de novo; aqui só some o que a pessoa não pode fazer.
 */
export function MapMenu({
  state,
  thing: picked,
  point,
  x,
  y,
  onPing,
  onAddMob,
  onClose,
}: {
  state: ClientState;
  thing: MapThing;
  /** Onde o botão foi apertado, em casas (a tocha nova vai nesse ponto). */
  point: { x: number; y: number };
  x: number;
  y: number;
  onPing: () => void;
  onAddMob: () => void;
  onClose: () => void;
}) {
  const t = useT();
  const ref = useRef<HTMLDivElement>(null);
  const { pos, attach } = useMenuFrame(ref, x, y, onClose);
  const gm = state.self.role === "gm";
  const thing = liveMapThing(picked, state.battle);
  // Sumiu do mapa (apagado por outra pessoa, desfeito): o menu fecha.
  useEffect(() => {
    if (!thing) onClose();
  }, [thing, onClose]);
  // Tutorial (B-34): o passo "abra o menu do chão" avança só com o do chão (não o de porta, baú, tocha ou objeto).
  useEffect(() => {
    if (picked.kind === "floor") tourSignal("groundMenu");
  }, [picked.kind]);
  if (!thing) return null;

  const run = (fn: () => unknown) => () => {
    fn();
    onClose();
  };

  let title: MessageKey;
  let icon: ReactNode;
  let items: ReactNode;
  switch (thing.kind) {
    case "floor":
      title = "mapMenu.floor";
      icon = <IconSquare size={16} />;
      items = (
        <>
          <MenuItem icon={<IconHandFinger size={16} />} onClick={run(onPing)}>
            {t("mapMenu.ping")}
          </MenuItem>
          {gm && (
            <>
              {state.allies.some(isPlaced) && (
                <MenuItem icon={<IconUsersGroup size={16} />} onClick={run(() => gatherParty(thing.cell))}>
                  {t("mapMenu.gather")}
                </MenuItem>
              )}
              <MenuItem icon={<IconSkull size={16} />} onClick={run(onAddMob)}>
                {t("mapMenu.addMob")}
              </MenuItem>
              <MenuItem icon={<IconFlame size={16} />} onClick={run(() => placeTorch(point.x, point.y, useApp.getState().torchStyle, state.battle.walls))}>
                {t("mapMenu.addTorch")}
              </MenuItem>
              <MenuItem
                icon={<IconBox size={16} />}
                onClick={run(() =>
                  addChest(thing.cell.col, thing.cell.row, useApp.getState().chestStyle).then(
                    (res) => res.ok && res.ids?.[0] && useApp.setState({ editingChestId: res.ids[0], newChestId: res.ids[0] }),
                  ),
                )}
              >
                {t("mapMenu.addChest")}
              </MenuItem>
              <MenuItem icon={<IconMapPin size={16} />} onClick={run(() => placeMarker(point.x, point.y))}>
                {t("mapMenu.addMarker")}
              </MenuItem>
              <MenuItem icon={<IconBolt size={16} />} onClick={run(() => drawZone())}>
                {t("mapMenu.addZone")}
              </MenuItem>
              {state.battle.zones
                .filter((zone) => zoneHas(zone.cells, thing.cell))
                .map((zone) => (
                  <MenuItem key={zone.id} icon={<IconPencil size={16} />} onClick={run(() => pickZone(zone.id))}>
                    {t("mapMenu.editZone", { name: zone.name || t("zones.unnamed") })}
                  </MenuItem>
                ))}
            </>
          )}
        </>
      );
      break;

    case "door": {
      const { wall } = thing;
      const door = wall.door;
      if (!door) return null;
      title = "walls.door";
      icon = <IconDoor size={16} />;
      const blocked = !gm && !!door.locked;
      items = (
        <>
          {blocked ? (
            <MenuItem icon={<IconLock size={16} />} disabled onClick={() => {}}>
              {t("walls.locked")}
            </MenuItem>
          ) : (
            <MenuItem
              icon={door.open ? <IconDoorExit size={16} /> : <IconDoorEnter size={16} />}
              onClick={run(() => act("door:set", { id: wall.id, open: !door.open }))}
            >
              {door.open ? t("mapMenu.closeDoor") : t("mapMenu.openDoor")}
            </MenuItem>
          )}
          {gm && (
            <>
              <MenuItem
                icon={door.locked ? <IconLockOpen size={16} /> : <IconLock size={16} />}
                onClick={run(() => act("door:set", { id: wall.id, locked: !door.locked }))}
              >
                {door.locked ? t("mapMenu.unlock") : t("mapMenu.lock")}
              </MenuItem>
              <MenuItem
                icon={door.secret ? <IconEye size={16} /> : <IconEyeOff size={16} />}
                onClick={run(() => act("door:set", { id: wall.id, secret: !door.secret }))}
              >
                {door.secret ? t("mapMenu.unsecret") : t("mapMenu.secret")}
              </MenuItem>
              <RemoveItem onClick={run(() => removeWall(wall))} />
            </>
          )}
        </>
      );
      break;
    }

    case "window": {
      const { wall } = thing;
      const pane = wall.window;
      if (!pane) return null;
      title = "walls.window";
      icon = <IconWindow size={16} />;
      items = (
        <>
          <MenuItem icon={<IconWindow size={16} />} onClick={run(() => act("window:set", { id: wall.id, closed: !pane.closed }))}>
            {pane.closed ? t("mapMenu.openShutter") : t("mapMenu.closeShutter")}
          </MenuItem>
          <RemoveItem onClick={run(() => removeWall(wall))} />
        </>
      );
      break;
    }

    case "chest": {
      const { chest } = thing;
      title = "mapMenu.chest";
      icon = <IconBox size={16} />;
      items = (
        <>
          {/* Invisível não abre (o servidor recusa): primeiro revela. */}
          {!chest.hidden && (
            <MenuItem icon={<IconBox size={16} />} onClick={run(() => openChest(chest))}>
              {chest.opened ? t("mapMenu.lookChest") : t("mapMenu.openChest")}
            </MenuItem>
          )}
          {gm && (
            <>
              {/* B-57: revelar e trancar direto, sem abrir a edição. */}
              <MenuItem
                icon={chest.hidden ? <IconEye size={16} /> : <IconEyeOff size={16} />}
                onClick={run(() => act("chest:set", { id: chest.id, hidden: !chest.hidden }))}
              >
                {chest.hidden ? t("mapMenu.revealChest") : t("mapMenu.hideChest")}
              </MenuItem>
              <MenuItem
                icon={chest.locked ? <IconLockOpen size={16} /> : <IconLock size={16} />}
                onClick={run(() => act("chest:set", { id: chest.id, locked: !chest.locked }))}
              >
                {chest.locked ? t("mapMenu.unlock") : t("mapMenu.lock")}
              </MenuItem>
              <MenuItem icon={<IconPencil size={16} />} onClick={run(() => useApp.setState({ editingChestId: chest.id }))}>
                {t("mapMenu.edit")}
              </MenuItem>
              <RemoveItem onClick={run(() => removeChest(chest))} />
            </>
          )}
        </>
      );
      break;
    }

    case "torch": {
      const { torch } = thing;
      title = "mapMenu.torch";
      icon = <IconFlame size={16} />;
      items = (
        <>
          <MenuItem
            icon={torch.out ? <IconFlame size={16} /> : <IconFlameOff size={16} />}
            onClick={run(() => act("maptorch:light", { id: torch.id, lit: !!torch.out }))}
          >
            {t(torch.out ? "mapMenu.lightTorch" : "mapMenu.putOutTorch")}
          </MenuItem>
          <RemoveItem
            label="mapMenu.deleteTorch"
            onClick={run(async () => {
              const before = state.battle.torches;
              const res = await act("maptorch:remove", { id: torch.id });
              // Entra no Desfazer da ferramenta Tochas, como a borracha.
              if (res.ok)
                recordTorchErase(
                  before,
                  before.filter((other) => other.id !== torch.id),
                );
            })}
          />
        </>
      );
      break;
    }

    case "marker": {
      const { marker } = thing;
      title = "marker.title";
      icon = <IconMapPin size={16} />;
      items = (
        <>
          <MenuItem icon={<IconPencil size={16} />} onClick={run(() => pickMarker(marker.id))}>
            {t("mapMenu.edit")}
          </MenuItem>
          <MenuItem
            icon={marker.shared ? <IconEyeOff size={16} /> : <IconEye size={16} />}
            onClick={run(() => updateMarker(marker.id, { shared: marker.shared ? undefined : true }))}
          >
            {marker.shared ? t("mapMenu.hideChest") : t("mapMenu.revealChest")}
          </MenuItem>
          <RemoveItem onClick={run(() => removeMarker(marker))} />
        </>
      );
      break;
    }

    case "prop": {
      const { prop } = thing;
      title = PROP_LABEL[prop.kind];
      icon = <IconTree size={16} />;
      items = (
        <>
          <MenuItem icon={<IconRotateClockwise size={16} />} onClick={run(() => updateProp(prop, { rotation: (prop.rotation + PROP_TURN) % 360 }))}>
            {t("mapMenu.rotate")}
          </MenuItem>
          <MenuItem icon={<IconDice5 size={16} />} onClick={run(() => updateProp(prop, { seed: Math.floor(Math.random() * 2 ** 16) }))}>
            {t("mapMenu.vary")}
          </MenuItem>
          <MenuItem
            icon={<IconPencil size={16} />}
            onClick={run(() => {
              // A ferramenta zera o escolhido ao trocar: escolhe depois.
              setTool("props");
              useApp.setState({ selectedPropId: prop.id });
            })}
          >
            {t("mapMenu.edit")}
          </MenuItem>
          <RemoveItem onClick={run(() => removeProps([prop]))} />
        </>
      );
      break;
    }
  }

  return (
    <Portal>
      <div ref={attach} className="token-menu" role="menu" aria-label={t(title)} style={pos} onContextMenu={(e) => e.preventDefault()}>
        <Group gap={8} wrap="nowrap" className="token-menu-head">
          <span className="token-menu-icon">{icon}</span>
          <Text size="sm" fw={700} truncate>
            {t(title)}
          </Text>
        </Group>
        {items}
      </div>
    </Portal>
  );
}

/** Apagar, separado embaixo e em vermelho, como o Remover do menu do token. */
function RemoveItem({ onClick, label = "mapMenu.remove" }: { onClick: () => void; label?: MessageKey }) {
  const t = useT();
  return (
    <>
      <div className="token-menu-sep" />
      <MenuItem danger icon={<IconTrash size={16} />} onClick={onClick}>
        {t(label)}
      </MenuItem>
    </>
  );
}
