import { Button, Group } from "@mantine/core";
import { ALLY_COLORS, type ClientState } from "@rpg/shared";
import { useEffect, useState } from "react";
import { act } from "../actions";
import { useT } from "../i18n";
import { isMobileLayoutNow } from "../layout";
import { toast } from "../notify";
import { turnLocked } from "../format";
import { openSheet, select, setPlacing, useApp } from "../store";
import { readDraft } from "../formDraft";
import { showMobileTab } from "./mobileTab";
import { useNewAlly } from "./newAlly";
import { CombatantForm } from "./CombatantForm";
import { CombatantRow } from "./CombatantRow";
import { Panel } from "./Panel";
import { EmptyState } from "./EmptyState";
import { IconUsers } from "@tabler/icons-react";
import { RestAllMenu } from "./RestButton";
import { SheetFileMenu } from "./SheetFileMenu";
import { downloadCharacters } from "../sheetFiles";

/** Rascunho do personagem novo: recarregar a página volta com o formulário aberto (B-84). */
const DRAFT_KEY = "ally";

/** Volta a aba aberta para o começo: depois de criar o personagem, a ficha abria rolada na altura do formulário (B-71). */
function scrollPaneToTop() {
  // Um quadro depois: a ficha acabou de entrar no lugar do formulário.
  requestAnimationFrame(() => document.querySelector("[data-mobile-pane]")?.scrollTo({ top: 0 }));
}

export function AlliesPanel({ state }: { state: ClientState }) {
  const selectedId = useApp((s) => s.selectedId);
  const [creating, setCreating] = useState(() => readDraft(DRAFT_KEY) !== null);
  const gm = state.self.role === "gm";
  // *Ou crie você um personagem* (B-71): o pedido pode ter chegado antes de o painel aparecer.
  const asked = useNewAlly((s) => s.asked);
  useEffect(() => {
    if (!asked) return;
    useNewAlly.setState({ asked: false });
    setCreating(true);
  }, [asked]);
  // Conjurados (E21) não contam como o personagem do jogador.
  const hasOwn = state.allies.some((a) => a.ownerId === state.self.id && !a.summonerId);
  const t = useT();
  // O jogador baixa o personagem com as invocações e pets dele (entram juntos e continuam ligados).
  const downloadMine = () => {
    const main = state.allies.find((a) => a.ownerId === state.self.id && !a.summonerId);
    if (main) void downloadCharacters([main, ...state.allies.filter((a) => a.summonerId === main.id)], main.name, false);
  };
  const ownerName = (id?: string) => state.players.find((p) => p.id === id)?.name;

  return (
    <Panel
      title={t("allies.title")}
      anchor="allies"
      aside={
        <Group gap={4} wrap="nowrap">
          {gm && state.allies.length > 0 && <RestAllMenu />}
          <SheetFileMenu
            importLabel={t("sheetFile.menuImportCharacters")}
            download={
              gm
                ? {
                    label: t("sheetFile.downloadAll"),
                    disabled: state.allies.length === 0,
                    run: () => void downloadCharacters(state.allies, t("sheetFile.allCharactersName"), true),
                  }
                : hasOwn
                  ? { label: t("sheetFile.downloadMine"), run: () => void downloadMine() }
                  : undefined
            }
          />
          {/* Jogador tem um personagem só (o servidor também recusa um segundo). */}
          {!creating && (gm || !hasOwn) && (
            <Button variant="default" onClick={() => setCreating(true)}>
              {gm ? t("allies.add") : t("allies.create")}
            </Button>
          )}
        </Group>
      }
    >
      {creating && (
        <CombatantForm
          palette={ALLY_COLORS}
          withNotes={gm}
          withDarkvision
          submitLabel={t("allies.createSubmit")}
          draftKey={DRAFT_KEY}
          onCancel={() => setCreating(false)}
          onSubmit={async (v) => {
            const res = await act("ally:create", v);
            if (res.ok) {
              setCreating(false);
              const id = res.ids?.[0];
              if (id) {
                select(id);
                scrollPaneToTop();
                const addAttacks = {
                  label: t("allies.addAttacks"),
                  onward: true,
                  run: () => (isMobileLayoutNow(gm) ? showMobileTab("sheet") : openSheet(id, "attacks")),
                };
                const place = { label: t("selected.onMap"), onward: true, run: () => setPlacing({ ids: [id] }) };
                // Movimento travado fora da vez: o botão do *Selecionado* explica; aqui ele só seria recusado.
                const next = turnLocked(state, "moveOnTurn") ? { action: addAttacks } : { action: place, other: addAttacks };
                toast({ kind: "info", text: t("allies.createdHint", { name: v.name }), ...next }, 12_000);
              }
            }
            return res.ok;
          }}
        />
      )}

      {state.allies.length === 0 && !creating && <EmptyState icon={IconUsers} title={t("empty.allies")} text={gm ? t("allies.emptyGm") : t("allies.empty")} />}

      {state.allies.length > 0 && (
        <ul className="list">
          {state.allies.map((a) => {
            const mine = a.ownerId === state.self.id;
            const owner = ownerName(a.ownerId);
            return (
              <CombatantRow
                key={a.id}
                c={a}
                selected={a.id === selectedId}
                suffix={mine ? t("common.yours") : owner ? `· ${owner}` : undefined}
                draggable={gm || mine}
              />
            );
          })}
        </ul>
      )}
    </Panel>
  );
}
