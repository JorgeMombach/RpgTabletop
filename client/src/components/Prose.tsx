import { List, Stack, Text } from "@mantine/core";
import { Fragment, type ReactNode } from "react";

/** "**Primeiro Rugido.** texto": o que está entre ** vai em negrito. */
function inline(text: string): ReactNode {
  return text.split(/\*\*(.+?)\*\*/g).map((part, i) => (i % 2 ? <b key={i}>{part}</b> : <Fragment key={i}>{part}</Fragment>));
}

/** Descrição com parágrafos e listas ("* 1º nível: …"), como no SRD. */
export function Prose({ text, size = "sm" }: { text: string; size?: "xs" | "sm" }) {
  const parts = text.split("\n").filter((l) => l.trim());
  const out: ReactNode[] = [];
  let items: string[] = [];
  const flush = () => {
    if (items.length) {
      out.push(
        <List key={`l${out.length}`} size={size} spacing={0} withPadding>
          {items.map((it, i) => (
            <List.Item key={i}>{inline(it)}</List.Item>
          ))}
        </List>,
      );
      items = [];
    }
  };
  for (const line of parts) {
    if (/^\*\s/.test(line)) items.push(line.replace(/^\*\s+/, ""));
    else {
      flush();
      out.push(
        <Text key={`p${out.length}`} size={size}>
          {inline(line)}
        </Text>,
      );
    }
  }
  flush();
  return <Stack gap={size === "xs" ? 2 : 8}>{out}</Stack>;
}
