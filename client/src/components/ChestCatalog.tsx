import { Button, Group, Stack, Text } from "@mantine/core";
import { IconCircleCheck } from "@tabler/icons-react";
import type { ItemEntry } from "@rpg/shared";
import { useMemo, useState, type FormEvent } from "react";
import { useLang, useT } from "../i18n";
import { ownedQty, qtyOf } from "../itemSearch";
import { lootFromEntry, type ItemLoot, type LootRow } from "../lootRows";
import { EntryFields, ItemCatalog } from "./ItemCatalogWindow";

/**
 * O catálogo de itens por cima do editor de baú (B-100). O item entra nas linhas do formulário: o baú só muda ao salvar.
 */
export function ChestCatalog({
  opened,
  onClose,
  rows,
  onAdd,
}: {
  opened: boolean;
  onClose: () => void;
  rows: readonly LootRow[];
  onAdd: (loot: ItemLoot) => void;
}) {
  const t = useT();
  const [itemId, setItemId] = useState<string | null>(null);
  const inChest = useMemo(() => rows.flatMap((row) => (row.kind === "coins" ? [] : [{ source: row.kept.source, qty: Number(row.qty) || 0 }])), [rows]);
  const owned = useMemo(() => ownedQty(inChest), [inChest]);
  return (
    <ItemCatalog
      opened={opened}
      onClose={() => {
        setItemId(null);
        onClose();
      }}
      itemId={itemId}
      onPick={setItemId}
      owned={owned}
      ownedLabel={t("items.inChest")}
      action={(entry) => <PutForm entry={entry} inChest={qtyOf(inChest, entry.id)} onAdd={onAdd} />}
    />
  );
}

/** Quantidade e dano antes de pôr. Sem bônus de ataque: depende de quem levar (ADR-06), e a linha do baú o aceita. */
function PutForm({ entry, inChest, onAdd }: { entry: ItemEntry; inChest: number; onAdd: (loot: ItemLoot) => void }) {
  const t = useT();
  const lang = useLang((s) => s.lang);
  const [qty, setQty] = useState<string | number>(1);
  const [damage, setDamage] = useState(entry.damage ?? "");

  function submit(event: FormEvent) {
    event.preventDefault();
    onAdd(lootFromEntry(entry, { lang, qty: Number(qty) || 1, damage }));
  }

  return (
    <div>
      {/* No lugar de um aviso flutuante: pondo vários itens seguidos, eles cobririam o Salvar do baú. */}
      <div role="status">
        {inChest > 0 && (
          <Group gap={6} mb={4}>
            <IconCircleCheck size={16} color="var(--mantine-color-copper-4)" />
            <Text size="sm">{t("items.inChestQty", { n: inChest })}</Text>
          </Group>
        )}
      </div>
      <form onSubmit={submit} className="spell-add">
        <Stack gap="xs">
          <EntryFields entry={entry} qty={qty} onQty={setQty} damage={damage} onDamage={setDamage}>
            <Button type="submit" style={{ flex: "1 1 auto" }}>
              {t("items.putInChest")}
            </Button>
          </EntryFields>
          {entry.weapon && (
            <Text size="xs" c="dimmed">
              {[t("items.chestBonusHint"), entry.magic?.plus && t("items.plusHint", { n: entry.magic.plus })].filter(Boolean).join(" ")}
            </Text>
          )}
        </Stack>
      </form>
    </div>
  );
}
