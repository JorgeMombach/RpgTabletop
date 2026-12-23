import { ActionIcon, Button, CloseButton, Group, SimpleGrid, Stack, Text, TextInput, Tooltip, UnstyledButton } from "@mantine/core";
import { IconSearch } from "@tabler/icons-react";
import { useEffect, useRef, type KeyboardEvent } from "react";
import { PROP_CATEGORIES, PROP_CATEGORY, type PropKind } from "@rpg/shared";
import { useT } from "../i18n";
import { useApp } from "../store";
import { GroundRenderer } from "./ground/GroundRenderer";
import { useGroundOutputs } from "./ground/groundOutputs";
import { loadIconCache, useIconCache } from "./iconCache";
import { drawProp, PROP_EXTENT } from "./propArt";
import { propIconImage, PROP_ICON_SIZE } from "./propIcons";
import { openPropCategory, searchProps, usePropCatalog } from "./props/propCatalog";
import { findProps, PROP_CATEGORY_LABEL, propsOfCategory } from "./props/propCategories";
import { PROP_LABEL } from "./props/propLabels";
import { GPU_PROP_KINDS } from "./props/propPass";

/** Espera entre as tentativas do ícone da placa enquanto o programa compila ou as aquarelas carregam. */
const ICON_RETRY_MS = 400;

/**
 * O desenho do objeto no catálogo. Com a placa de vídeo, o quadrado fica vazio até o desenho dela ficar pronto (B-14:
 * nunca o desenho antigo trocando pelo novo), tentando até conseguir (B-23: desistir deixava o antigo para sempre); o
 * antigo só sem placa, se ela falhou ou para tipo que ela não desenha.
 */
function PropIcon({ kind, size = PROP_ICON_SIZE }: { kind: PropKind; size?: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const gpuIcon = useGroundOutputs((state) => state.propIcon);
  const groundFailed = useApp((state) => state.groundFailed);
  const cacheLoaded = useIconCache((state) => state.loaded);
  useEffect(loadIconCache, []);
  useEffect(() => {
    const ctx = ref.current?.getContext("2d");
    if (!ctx) return;
    // o motor pode ainda não ter nascido (`gpuIcon` nulo logo ao abrir a página): esperado, não é falta de placa
    const gpuExpected = GPU_PROP_KINDS.has(kind) && GroundRenderer.supported() && !groundFailed;
    let timer = 0;
    const paint = () => {
      // o guardado entre aberturas (B-23) ou o feito agora pela placa
      const icon = gpuExpected && cacheLoaded ? propIconImage(gpuIcon, kind, size * 2) : null;
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, size * 2, size * 2);
      if (icon) {
        ctx.drawImage(icon, 0, 0);
        return;
      }
      if (gpuExpected) {
        // sem o banco lido ou sem motor, o efeito roda de novo quando eles chegam
        if (cacheLoaded && gpuIcon) timer = window.setTimeout(paint, ICON_RETRY_MS);
        return;
      }
      ctx.setTransform(2, 0, 0, 2, 0, 0);
      ctx.translate(size / 2, size / 2);
      drawProp(ctx, kind, size / (PROP_EXTENT[kind] * 2), 17);
    };
    paint();
    return () => window.clearTimeout(timer);
  }, [kind, size, gpuIcon, groundFailed, cacheLoaded]);
  return <canvas ref={ref} width={size * 2} height={size * 2} style={{ width: size, height: size, display: "block" }} aria-hidden />;
}

/** Escolhe o tipo do próximo objeto e abre a categoria dele. */
function pickProp(kind: PropKind) {
  useApp.setState({ propKind: kind, propMode: "place", selectedPropId: null });
  openPropCategory(PROP_CATEGORY[kind]);
}

/** Escolhe de fora do painel (busca Ctrl+K): limpa a busca dele, para a categoria do objeto aparecer. */
export function showProp(kind: PropKind) {
  searchProps("");
  pickProp(kind);
}

/** Objetos por fileira da grade. */
const COLUMNS = 6;

/** Teclado de um grupo de escolha: as setas andam (`perRow` na vertical), Home e End vão às pontas, e o foco escolhe. */
function moveChoice(event: KeyboardEvent<HTMLElement>, perRow: number) {
  if (event.ctrlKey || event.metaKey || event.altKey || event.shiftKey) return;
  const choices = [...event.currentTarget.querySelectorAll<HTMLElement>("[role=radio]")];
  const current = choices.findIndex((choice) => choice === document.activeElement);
  const targets: Record<string, number> = {
    ArrowRight: current + 1,
    ArrowLeft: current - 1,
    ArrowDown: current + perRow,
    ArrowUp: current - perRow,
    Home: 0,
    End: choices.length - 1,
  };
  if (current < 0 || !(event.key in targets)) return;
  event.preventDefault();
  const next = choices[targets[event.key]];
  if (!next) return;
  next.focus();
  next.click();
}

/** O Tab para uma vez em cada grupo: no escolhido ou, sem ele ali, no primeiro. */
const tabStop = (options: readonly string[], chosen: string, option: string) => (option === (options.includes(chosen) ? chosen : options[0]) ? 0 : -1);

function PropTiles({ kinds, label, steady }: { kinds: readonly PropKind[]; label: string; steady?: boolean }) {
  const t = useT();
  const propKind = useApp((state) => state.propKind);
  return (
    <SimpleGrid
      cols={COLUMNS}
      spacing={2}
      verticalSpacing={2}
      className={steady ? "prop-grid" : undefined}
      role="radiogroup"
      aria-label={label}
      onKeyDown={(event) => moveChoice(event, COLUMNS)}
    >
      {kinds.map((kind) => (
        <Tooltip key={kind} label={t(PROP_LABEL[kind])}>
          <ActionIcon
            className="prop-tile"
            w="100%"
            role="radio"
            aria-checked={propKind === kind}
            aria-label={t(PROP_LABEL[kind])}
            tabIndex={tabStop(kinds, propKind, kind)}
            onClick={() => pickProp(kind)}
          >
            <PropIcon kind={kind} />
          </ActionIcon>
        </Tooltip>
      ))}
    </SimpleGrid>
  );
}

function PropResults({ query }: { query: string }) {
  const t = useT();
  const propKind = useApp((state) => state.propKind);
  const kinds = findProps(
    query,
    (kind) => t(PROP_LABEL[kind]),
    (category) => t(PROP_CATEGORY_LABEL[category]),
  );
  if (kinds.length === 0)
    return (
      <Text size="xs" c="dimmed" ta="center" py="md" role="status">
        {t("props.searchNone")}
      </Text>
    );
  return (
    <Stack gap={2} role="radiogroup" aria-label={t("props.pick")} onKeyDown={(event) => moveChoice(event, 1)}>
      {kinds.map((kind) => (
        <UnstyledButton
          key={kind}
          className="prop-row"
          role="radio"
          aria-checked={propKind === kind}
          tabIndex={tabStop(kinds, propKind, kind)}
          onClick={() => pickProp(kind)}
        >
          <PropIcon kind={kind} />
          <Text fw={700} truncate flex={1} title={t(PROP_LABEL[kind])}>
            {t(PROP_LABEL[kind])}
          </Text>
          <Text size="xs" c="dimmed" flex="none">
            {t(PROP_CATEGORY_LABEL[PROP_CATEGORY[kind]])}
          </Text>
        </UnstyledButton>
      ))}
    </Stack>
  );
}

/**
 * Escolha do próximo objeto (B-76, docs/design/objetos.md): busca, categorias em botões, a grade da categoria aberta e os
 * usados há pouco. `recentShown` falso com um objeto do mapa escolhido: o lugar fica para as opções dele, sem rolar.
 */
export function PropPicker({ recentShown }: { recentShown: boolean }) {
  const t = useT();
  const { category, recent, query } = usePropCatalog();
  const propKind = useApp((state) => state.propKind);
  const searching = query.trim() !== "";
  // painel fechado ou em Espalhar/Apagar: a busca não espera a volta
  useEffect(() => () => searchProps(""), []);
  return (
    <Stack gap={6}>
      <TextInput
        value={query}
        onChange={(event) => searchProps(event.currentTarget.value)}
        onKeyDown={(event) => {
          if (event.key === "Escape" && query) searchProps("");
        }}
        placeholder={t("props.search")}
        aria-label={t("props.search")}
        leftSection={<IconSearch size={14} />}
        rightSection={query ? <CloseButton size="sm" aria-label={t("props.searchClear")} onClick={() => searchProps("")} /> : null}
      />
      {searching ? (
        <PropResults query={query} />
      ) : (
        <>
          <Group gap={4} role="radiogroup" aria-label={t("props.category")} onKeyDown={(event) => moveChoice(event, 1)}>
            {PROP_CATEGORIES.map((option) => (
              <Button
                key={option}
                className="prop-category"
                size="compact-sm"
                fz={13}
                variant="default"
                role="radio"
                aria-checked={category === option}
                tabIndex={tabStop(PROP_CATEGORIES, category, option)}
                onClick={() => openPropCategory(option)}
              >
                {t(PROP_CATEGORY_LABEL[option])}
              </Button>
            ))}
          </Group>
          <PropTiles kinds={propsOfCategory(category)} label={t("props.pick")} steady />
          {recentShown && recent.length > 0 && (
            <div>
              <Text size="xs" c="dimmed" mb={2}>
                {t("props.recent")}
              </Text>
              <PropTiles kinds={recent} label={t("props.recent")} />
            </div>
          )}
        </>
      )}
      <Text size="xs" aria-live="polite">
        {t("props.chosen")} <b>{t(PROP_LABEL[propKind])}</b>
      </Text>
    </Stack>
  );
}
