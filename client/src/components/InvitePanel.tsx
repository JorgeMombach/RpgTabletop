import { Accordion, ActionIcon, Button, Code, Collapse, CopyButton, Group, Image, Stack, Text, TextInput, Tooltip } from "@mantine/core";
import { IconDeviceTv, IconEye, IconQrcode } from "@tabler/icons-react";
import { ANY_PLAYER, type HostInfo } from "@rpg/shared";
import QRCode from "qrcode";
import { useEffect, useState } from "react";
import { BIG_SCREEN_QUERY } from "../bigscreen/bigScreenMode";
import { openBigScreen } from "../bigscreen/openBigScreen";
import { closeGameMenu } from "../gameMenu";
import { inviteReach, type InviteReach } from "../inviteReach";
import { CAN_POP_OUT } from "../logWindow";
import { NewAllyLink } from "./NewAllyLink";
import { Panel } from "./Panel";
import { useT, type MessageKey } from "../i18n";
import { tourSignal } from "../tour/runTrail";
import { useApp } from "../store";
import { viewAs } from "../viewAs";

/** QR code do endereço, para o jogador apontar a câmera do celular (E12). Gerado aqui mesmo, sem internet. */
function QrImage({ value }: { value: string }) {
  const t = useT();
  const [src, setSrc] = useState<string | null>(null);
  useEffect(() => {
    let alive = true;
    // Escuro sobre pergaminho: as câmeras leem melhor com bom contraste e margem clara.
    void QRCode.toDataURL(value, { margin: 2, width: 240, color: { dark: "#141218", light: "#ece4d4" } }).then((url) => alive && setSrc(url));
    return () => {
      alive = false;
    };
  }, [value]);
  return src ? <Image src={src} w={180} h={180} radius="sm" mx="auto" alt={t("invite.qrOf", { value })} /> : null;
}

/** `forPlayers`: link de jogador, o que o tutorial destaca e espera copiar (B-34); o do mestre não conta. */
function CopyRow({ value, label, forPlayers = false }: { value: string; label?: string; forPlayers?: boolean }) {
  const t = useT();
  const [showQr, setShowQr] = useState(false);
  return (
    <Stack gap={6}>
      <Group gap="xs" wrap="nowrap" justify="space-between">
        <div style={{ minWidth: 0 }}>
          <Code block style={{ wordBreak: "break-all", whiteSpace: "normal" }}>
            {value}
          </Code>
          {label && (
            <Text size="xs" c="dimmed" mt={2}>
              {label}
            </Text>
          )}
        </div>
        <Group gap={4} wrap="nowrap" style={{ flex: "none" }}>
          <Tooltip label={showQr ? t("invite.hideQr") : t("invite.showQrTip")}>
            <ActionIcon
              variant={showQr ? "light" : "default"}
              color={showQr ? "bronze" : undefined}
              size="input-xs"
              aria-label={showQr ? t("invite.hideQr") : t("invite.showQr")}
              aria-pressed={showQr}
              onClick={() => setShowQr((v) => !v)}
            >
              <IconQrcode size={16} />
            </ActionIcon>
          </Tooltip>
          <CopyButton value={value} timeout={1500}>
            {({ copied, copy }) => (
              <Button
                data-tour={forPlayers ? "invite-copy" : undefined}
                variant={copied ? "light" : "default"}
                color={copied ? "copper" : undefined}
                onClick={() => {
                  copy();
                  if (forPlayers) tourSignal("linkCopied");
                }}
              >
                {copied ? t("invite.copied") : t("invite.copy")}
              </Button>
            )}
          </CopyButton>
        </Group>
      </Group>
      <Collapse expanded={showQr}>{showQr && <QrImage value={value} />}</Collapse>
    </Stack>
  );
}

/** Para quem o endereço serve (B-71): o nome da rede sozinho não dizia. */
const REACH: Record<InviteReach, MessageKey> = { home: "invite.reachHome", vpn: "invite.reachVpn", set: "invite.reachSet" };

const ADDRESS_KEY = "rpg.inviteAddress";

/**
 * Só o começo do endereço (`http://192.168.0.10:3000`): o caminho e a chave de mestre ficam de fora, para quem colar o
 * link errado não entregar a mesa. `null`: não é um endereço que outro aparelho alcance.
 */
function playerAddress(typed: string): string | null {
  const text = typed.trim();
  if (!text) return null;
  try {
    const url = new URL(/^https?:\/\//i.test(text) ? text : `http://${text}`);
    const local = url.hostname === "localhost" || url.hostname === "[::1]" || url.hostname.startsWith("127.");
    return local || !/[.:]/.test(url.hostname) ? null : url.origin;
  } catch {
    return null;
  }
}

/** Nenhum endereço detectado (B-84): a pessoa digita o do computador, e sai o link de jogador para copiar. */
function TypedAddress({ typed, onChange }: { typed: string; onChange: (typed: string) => void }) {
  const t = useT();
  const address = playerAddress(typed);
  return (
    <Stack gap="xs">
      <TextInput
        label={t("invite.typeLabel")}
        description={t("invite.typeHint")}
        placeholder="192.168.0.10:3000"
        value={typed}
        error={typed.trim() !== "" && !address && t("invite.typeBad")}
        onChange={(event) => {
          onChange(event.currentTarget.value);
          localStorage.setItem(ADDRESS_KEY, event.currentTarget.value);
        }}
      />
      {address && <CopyRow value={address} forPlayers />}
      <Text size="xs" c="dimmed">
        {t("invite.none")} <Code>PUBLIC_URLS</Code> {t("invite.noneHint")} <Code>http://192.168.0.10:3000</Code>
      </Text>
    </Stack>
  );
}

export function InvitePanel({ host }: { host: HostInfo }) {
  const t = useT();
  return (
    <Panel title={t("invite.title")} anchor="invite">
      <InviteBody host={host} />
    </Panel>
  );
}

/** O convite em si: no painel e na tela do menu do jogo. */
export function InviteBody({ host }: { host: HostInfo }) {
  const t = useT();
  // Outro dispositivo não alcança o "localhost" daqui: usa o primeiro endereço de convite.
  const [typed, setTyped] = useState(() => localStorage.getItem(ADDRESS_KEY) ?? "");
  const reachable = host.addresses[0]?.url ?? playerAddress(typed);
  const gmLink = `${host.addresses[0]?.url ?? location.origin}/?gm=${host.gmKey}`;

  return (
    <>
      {host.addresses.length === 0 ? (
        <TypedAddress typed={typed} onChange={setTyped} />
      ) : (
        <Stack gap="xs">
          {host.addresses.map((a) => (
            <CopyRow key={a.url} value={a.url} label={t(REACH[inviteReach(a)], { network: a.label })} forPlayers />
          ))}
          {host.addresses.every((a) => inviteReach(a) === "home") && (
            <Text size="xs" c="dimmed">
              {t("invite.farAway")}
            </Text>
          )}
        </Stack>
      )}
      <NewAllyLink />
      <PreviewAsPlayer />
      <Accordion variant="contained" chevronPosition="left">
        <Accordion.Item value="bigScreen">
          <Accordion.Control icon={<IconDeviceTv size={16} />}>
            <Text size="xs" c="dimmed">
              {t("invite.bigScreen")}
            </Text>
          </Accordion.Control>
          <Accordion.Panel>
            <Stack gap="xs">
              <Text size="xs" c="dimmed">
                {t("invite.bigScreenAbout")}
              </Text>
              {CAN_POP_OUT && (
                <>
                  <Button variant="default" leftSection={<IconDeviceTv size={16} />} onClick={openBigScreen}>
                    {t("bigScreen.open")}
                  </Button>
                  <Text size="xs" c="dimmed">
                    {t("invite.bigScreenOpen")}
                  </Text>
                </>
              )}
              {reachable && <CopyRow value={`${reachable}/${BIG_SCREEN_QUERY}`} label={t("invite.bigScreenLink")} />}
            </Stack>
          </Accordion.Panel>
        </Accordion.Item>
        <Accordion.Item value="gm">
          <Accordion.Control>
            <Text size="xs" c="dimmed">
              {t("invite.gmOther")}
            </Text>
          </Accordion.Control>
          <Accordion.Panel>
            <Stack gap="xs">
              <Text size="xs" c="dimmed">
                {t("invite.gmWarn")}
              </Text>
              <CopyRow value={gmLink} />
            </Stack>
          </Accordion.Panel>
        </Accordion.Item>
      </Accordion>
    </>
  );
}

/** Mesa vazia: quem prepara a sessão confere aqui o que os jogadores vão ver (B-71, caso 11). Com alguém, há o olho em *Jogadores*. */
function PreviewAsPlayer() {
  const t = useT();
  const preview = () => {
    closeGameMenu();
    viewAs(ANY_PLAYER);
  };
  const empty = useApp(({ state }) => !state?.players.some(({ role }) => role === "player"));
  if (!empty) return null;
  return (
    <Tooltip label={t("viewAs.anyoneTip")} multiline maw={280}>
      <Button variant="default" leftSection={<IconEye size={14} />} onClick={preview}>
        {t("viewAs.pick")}
      </Button>
    </Tooltip>
  );
}
