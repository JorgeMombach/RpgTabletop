import { ActionIcon, Group, Select, Stack, Text, TextInput, Tooltip } from "@mantine/core";
import { IconLock, IconSend } from "@tabler/icons-react";
import { LIMITS } from "@rpg/shared";
import type { FormEvent } from "react";
import { act } from "../actions";
import { CHAT_ALL, restoreChatText, setChatDraft, useChatDraft } from "../chatDraft";
import { useT } from "../i18n";
import { useApp } from "../store";

/**
 * Mensagem no log (Passo 6): para todos ou um sussurro. O jogador sussurra para o mestre ou para outro jogador
 * (B-66; o mestre também vê esse); o mestre, para cada jogador (o servidor confere). Fica em cima do log, no painel Dados, no log flutuante e na janela do log.
 */
export function ChatBar() {
  const t = useT();
  const self = useApp((s) => s.state?.self);
  const players = useApp((s) => s.state?.players);
  const allies = useApp((s) => s.state?.allies);
  const { to, text } = useChatDraft();
  // Texto colado além do limite não é cortado em silêncio: diz quanto passou e só envia depois de encurtar.
  const excess = text.trim().length - LIMITS.chatLength;
  if (!self || !players) return null;
  const gm = self.role === "gm";

  // Os outros jogadores, com o personagem ao lado do nome ("Ana (Thalia)").
  const others = players
    .filter((player) => player.role === "player" && player.id !== self.id)
    .map((player) => {
      const char = allies?.find((ally) => ally.ownerId === player.id && !ally.summonerId);
      return { value: player.id, label: char && char.name !== player.name ? `${player.name} (${char.name})` : player.name };
    });
  const everyone = [{ value: CHAT_ALL, label: t("chat.all") }];
  const whispers = [...(gm ? [] : [{ value: "gm", label: t("chat.toGm") }]), ...others];
  const data = [...everyone, ...whispers];
  // O jogador escolhido saiu da sessão: volta para todos.
  const target = data.some((d) => d.value === to) ? to : CHAT_ALL;

  async function send(e: FormEvent) {
    e.preventDefault();
    if (!text.trim() || excess > 0) return;
    // O campo esvazia já: o que se digita enquanto a mensagem vai é da próxima (B-84). Recusada, ela volta para o campo.
    setChatDraft({ text: "" });
    const res = await act("chat:send", { text, ...(target !== CHAT_ALL && { to: target }) });
    if (!res.ok) restoreChatText(text);
  }

  const bar = (
    <Group component="form" gap={4} wrap="nowrap" onSubmit={send}>
      <Select
        size="xs"
        w={118}
        // Escolher alguém é sussurrar: o grupo e o cadeado dizem isso (B-84).
        data={whispers.length > 0 ? [...everyone, { group: t("chat.whisperGroup"), items: whispers }] : everyone}
        leftSection={target === CHAT_ALL ? undefined : <IconLock size={12} />}
        title={target === CHAT_ALL ? undefined : t("chat.whisperGroup")}
        value={target}
        onChange={(v) => v && setChatDraft({ to: v })}
        allowDeselect={false}
        comboboxProps={{ withinPortal: true, width: 200, position: "bottom-start" }}
        aria-label={t("chat.to")}
      />
      <TextInput
        size="xs"
        style={{ flex: 1, minWidth: 0 }}
        value={text}
        error={excess > 0 && t("chat.tooLong", { n: excess, max: LIMITS.chatLength })}
        onChange={(e) => setChatDraft({ text: e.currentTarget.value })}
        placeholder={t(target === CHAT_ALL ? "chat.placeholder" : "chat.whisperPlaceholder")}
        aria-label={t("chat.message")}
        rightSection={
          <Tooltip label={t("chat.send")}>
            <ActionIcon type="submit" size="sm" variant="subtle" disabled={!text.trim() || excess > 0} aria-label={t("chat.send")}>
              <IconSend size={14} />
            </ActionIcon>
          </Tooltip>
        }
      />
    </Group>
  );
  // Sussurro entre jogadores: quem escreve sabe que o mestre também recebe (B-84).
  if (gm || target === CHAT_ALL || target === "gm") return bar;
  return (
    <Stack gap={2}>
      {bar}
      <Text size="xs" c="dimmed">
        {t("chat.gmReads")}
      </Text>
    </Stack>
  );
}
