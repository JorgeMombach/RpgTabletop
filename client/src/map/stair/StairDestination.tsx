import { Button, Group, Select, Switch, Text, Tooltip } from "@mantine/core";
import { IconCheck, IconMapPin, IconStairs, IconStairsDown, IconStairsUp } from "@tabler/icons-react";
import type { ClientState, StairView } from "@rpg/shared";
import { act } from "../../actions";
import { useT } from "../../i18n";
import { useApp } from "../../store";
import { addStairBack } from "../mapHistory";
import { storeyToSuggest } from "../storeys/storeyList";
import { linkStair, pickArrival } from "./stairArrival";

const NOWHERE = "";

/** Para que andar a escada escolhida leva (mestre, B-88): destino, casa de chegada, escada de volta e se os jogadores podem usar. */
export function StairDestination({ stair }: { stair: StairView }) {
  const storeys = useApp((app) => app.state?.storeys);
  return storeys ? <Destination stair={stair} storeys={storeys} /> : null;
}

function Destination({ stair, storeys }: { stair: StairView; storeys: NonNullable<ClientState["storeys"]> }) {
  const t = useT();
  const { link, way } = stair;
  const { list, seen } = storeys;
  const here = list.findIndex(({ id }) => id === seen);
  const others = list.filter(({ id }) => id !== seen).reverse();
  const target = list.find(({ id }) => id === link?.storeyId);
  const up = stair.exit !== "down";
  const suggested = link ? undefined : storeyToSuggest(storeys, up);

  function pick(id: string | null) {
    const index = list.findIndex((storey) => storey.id === id);
    if ((link?.storeyId ?? NOWHERE) === (id ?? NOWHERE)) return;
    void linkStair(stair, index < 0 ? null : { id: list[index].id, up: index > here });
  }

  return (
    <div className="stair-destination">
      <Select
        size="xs"
        label={t("stair.leadsTo")}
        data={[{ value: NOWHERE, label: t("stair.nowhere") }, ...others.map(({ id, name }) => ({ value: id, label: name }))]}
        value={link?.storeyId ?? NOWHERE}
        onChange={pick}
        allowDeselect={false}
        comboboxProps={{ withinPortal: true }}
      />
      {suggested && (
        <Tooltip label={t("stair.suggestTip")} multiline w={240}>
          <Button
            size="compact-xs"
            mt={6}
            leftSection={up ? <IconStairsUp size={12} /> : <IconStairsDown size={12} />}
            onClick={() => void linkStair(stair, { id: suggested.id, up })}
            styles={{ label: { overflow: "hidden", textOverflow: "ellipsis" } }}
            maw="100%"
          >
            {t("stair.suggest", { storey: suggested.name })}
          </Button>
        </Tooltip>
      )}
      {link && target && (
        <>
          <Switch
            size="xs"
            mt={8}
            label={t("stair.open")}
            checked={!!link.open}
            onChange={(event) => void act("stair:link", { id: stair.id, open: event.currentTarget.checked })}
          />
          <Text size="xs" c="dimmed" mt={4}>
            {t(link.open ? "stair.openOn" : "stair.openOff")}
          </Text>
          <Group gap={6} mt={8}>
            <Tooltip label={t("stair.arrivalTip", { storey: target.name })} multiline w={240}>
              <Button size="compact-xs" variant="default" leftSection={<IconMapPin size={12} />} onClick={() => void pickArrival(stair)}>
                {t("stair.arrival")}
              </Button>
            </Tooltip>
            {!way?.back && (
              <Tooltip label={t("stair.backTip", { storey: target.name })} multiline w={240}>
                <Button size="compact-xs" variant="default" leftSection={<IconStairs size={12} />} onClick={() => void addStairBack(stair)}>
                  {t("stair.back")}
                </Button>
              </Tooltip>
            )}
          </Group>
          {way?.back && (
            <Text size="xs" c="dimmed" mt={6} className="stair-has-back">
              <IconCheck size={12} /> {t("stair.hasBack", { storey: target.name })}
            </Text>
          )}
        </>
      )}
    </div>
  );
}
