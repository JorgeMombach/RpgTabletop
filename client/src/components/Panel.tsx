import { Collapse, Group, Paper, Stack, Text, UnstyledButton } from "@mantine/core";
import { IconChevronDown } from "@tabler/icons-react";
import { useEffect, useState, type ReactNode } from "react";
import { create } from "zustand";
import { showRightTabOf } from "./rightTab";

interface PanelProps {
  title: string;
  /** Com que nome lembrar que está recolhido, para o painel cujo título muda (padrão: o título). */
  storageKey?: string;
  aside?: ReactNode;
  className?: string;
  /** Destaque do painel (ex.: "Sua vez!" na iniciativa). */
  highlighted?: boolean;
  /** Nome para outras telas acharem o painel (ex.: o cartão Preparar a mesa leva até ele). */
  anchor?: string;
  children?: ReactNode;
}

const STORAGE_KEY = "rpg.collapsedPanels";

// Preferência só deste navegador; sem storage, todos os painéis começam abertos.
function readCollapsed(): string[] {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "[]");
  } catch {
    return [];
  }
}

function writeCollapsed(titles: string[]) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(titles));
  } catch {
    // ignora
  }
}

/**
 * Pedido para abrir um painel recolhido (busca Ctrl+K, B-32): o painel com essa âncora se abre. O `nonce` muda a cada
 * pedido, para o mesmo painel abrir de novo depois de recolhido.
 */
export const usePanelReveal = create<{ anchor: string | null; nonce: number }>(() => ({ anchor: null, nonce: 0 }));

export function revealPanel(anchor: string) {
  showRightTabOf(anchor);
  usePanelReveal.setState((s) => ({ anchor, nonce: s.nonce + 1 }));
}

/** De quanto em quanto (ms), e até quantas vezes, se olha se a linha do painel já apareceu. */
const ROW_CHECK = { interval: 60, limit: 40 };

/**
 * Leva até uma linha do painel. Recolhido, ele só atualiza o conteúdo ao abrir, e o tempo de abrir muda com a altura:
 * espera a linha existir e caber no painel (antes disso está cortada, e a rolagem pararia no meio do caminho).
 */
function flashRow(panel: HTMLElement, rowId: string, wait: boolean, checks = 0) {
  const row = panel.querySelector<HTMLElement>(`[data-row="${CSS.escape(rowId)}"]`);
  const inPlace = !!row && row.offsetHeight > 0 && row.getBoundingClientRect().bottom <= panel.getBoundingClientRect().bottom;
  if (wait && !inPlace && checks < ROW_CHECK.limit) {
    window.setTimeout(() => flashRow(panel, rowId, wait, checks + 1), ROW_CHECK.interval);
    return;
  }
  if (row) flashElement(row, "center");
  else flashElement(panel, "start");
}

/** Abre o painel (se recolhido), leva até ele e faz ele piscar. Com `rowId`, até a linha dele (`data-row`), se existir. */
export function flashPanel(anchor: string, rowId?: string) {
  const el = document.querySelector<HTMLElement>(`[data-panel="${anchor}"]`);
  const collapsed = el?.querySelector(".panel-toggle")?.getAttribute("aria-expanded") === "false";
  // Numa aba fechada da coluna da direita: espera ela abrir para rolar até o painel.
  const hidden = !!el && el.getClientRects().length === 0;
  revealPanel(anchor);
  if (!el) {
    // Gaveta do mapa aberto: o painel só existe depois dela abrir.
    window.setTimeout(() => {
      const late = document.querySelector<HTMLElement>(`[data-panel="${anchor}"]`);
      if (late && rowId) flashRow(late, rowId, true);
      else if (late) flashElement(late, "start");
    }, ROW_CHECK.interval);
    return;
  }
  if (rowId) flashRow(el, rowId, collapsed || hidden);
  else if (hidden) window.setTimeout(() => flashElement(el, "start"), ROW_CHECK.interval);
  else flashElement(el, "start");
}

/** Traz o painel à vista na coluna dele, só se estiver fora dela (token clicado com a coluna rolada, B-84). */
export function bringPanel(anchor: string) {
  window.setTimeout(() => {
    const panel = document.querySelector<HTMLElement>(`[data-panel="${anchor}"]`);
    const column = panel?.closest(".col");
    if (!panel || !column) return;
    const top = panel.getBoundingClientRect().top - column.getBoundingClientRect().top;
    if (top < -40 || top > column.clientHeight - PANEL_PEEK_PX) panel.scrollIntoView({ behavior: "smooth", block: "start" });
  }, ROW_CHECK.interval);
}
/** Quanto do painel precisa aparecer para valer como à vista. */
const PANEL_PEEK_PX = 160;

function flashElement(el: HTMLElement, block: ScrollLogicalPosition) {
  el.scrollIntoView({ behavior: "smooth", block });
  el.classList.remove("panel-flash");
  void el.offsetWidth;
  el.classList.add("panel-flash");
}

export function Panel({ title, storageKey = title, aside, className, highlighted, anchor, children }: PanelProps) {
  const [collapsed, setCollapsed] = useState(() => readCollapsed().includes(storageKey));

  function setOpen(open: boolean) {
    setCollapsed(!open);
    const others = readCollapsed().filter((t) => t !== storageKey);
    writeCollapsed(open ? others : [...others, storageKey]);
  }
  const toggle = () => setOpen(collapsed);

  const reveal = usePanelReveal((s) => (anchor && s.anchor === anchor ? s.nonce : 0));
  useEffect(() => {
    if (reveal) setOpen(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- só quando chega um pedido novo
  }, [reveal]);

  return (
    // Placa do guia visual (E20): cantoneiras de bronze e título em Cinzel; estilos em styles.css (.plaque).
    <Paper component="section" className={`plaque ${highlighted ? "highlighted" : ""} ${className ?? ""}`} p="md" data-panel={anchor}>
      <span className="plaque-rivets" aria-hidden />
      {/* O título ocupa o próprio tamanho: sem lugar para os dois, o botão desce e, se ainda faltar, ele quebra a linha (B-98). */}
      <Group justify="space-between" wrap="wrap" gap="xs" mb={collapsed ? 0 : "sm"}>
        <UnstyledButton onClick={toggle} aria-expanded={!collapsed} className="panel-toggle" style={{ flex: "1 1 auto", minWidth: 0 }}>
          <Group gap={8} wrap="nowrap">
            <span className="plaque-diamond" aria-hidden />
            <Text component="h2" ff="heading" className="panel-title" c="bronze.4" lineClamp={2} title={title} style={{ minWidth: 0 }}>
              {title}
            </Text>
            <span className="plaque-rule" aria-hidden />
            <IconChevronDown size={14} stroke={2} className={`chevron ${collapsed ? "collapsed" : ""}`} color="var(--mantine-color-dark-3)" aria-hidden />
          </Group>
        </UnstyledButton>
        {!collapsed && aside}
      </Group>
      <Collapse expanded={!collapsed}>
        <Stack gap="sm">{children}</Stack>
      </Collapse>
    </Paper>
  );
}
