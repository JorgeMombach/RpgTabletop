import { Group, Kbd, Text } from "@mantine/core";
import { useT } from "../i18n";
import type { KeyPart } from "./commandList";

/** Teclas lado a lado: "Ctrl" "&" "Z" (o "&" vira um "+" entre elas). Texto solto (ex.: "arrastar") sai sem moldura. */
export function KeyCaps({ parts }: { parts: readonly KeyPart[] }) {
  const t = useT();
  return (
    <Group gap={3} wrap="nowrap" style={{ flex: "none" }}>
      {parts.map((part, index) =>
        typeof part === "string" ? (
          part === "&" ? (
            <Text key={index} span size="xs" c="dimmed">
              +
            </Text>
          ) : (
            <Kbd key={index} className="game-kbd">
              {part}
            </Kbd>
          )
        ) : (
          <Text key={index} span size="xs" c="dimmed">
            {t(part.text)}
          </Text>
        ),
      )}
    </Group>
  );
}
