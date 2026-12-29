import { Button, Group, Loader, Modal, Text, UnstyledButton } from "@mantine/core";
import { IconChevronLeft, IconCircleCheck } from "@tabler/icons-react";
import { memo, useEffect, useState, type Dispatch, type ReactNode, type SetStateAction } from "react";
import { useLang, useT } from "../i18n";
import { toast } from "../notify";

/** A lista de um catálogo, pedida quando a janela abre. Sem ela não há o que mostrar: avisa e fecha. */
export function useCatalogList<Entry>(opened: boolean, load: () => Promise<Entry[]>, close: () => void): Entry[] | null {
  const [entries, setEntries] = useState<Entry[] | null>(null);
  useEffect(() => {
    if (!opened || entries) return;
    let alive = true;
    load().then(
      (loaded) => alive && setEntries(loaded),
      (err: Error) => {
        if (!alive) return;
        toast({ kind: "error", text: err.message });
        close();
      },
    );
    return () => {
      alive = false;
    };
  }, [opened, entries]);
  return entries;
}

/** A busca começa vazia a cada abertura e no idioma novo; os outros filtros ficam (B-98). */
export function useFreshQuery<Filter extends { query: string }>(opened: boolean, setFilter: Dispatch<SetStateAction<Filter>>) {
  const lang = useLang((s) => s.lang);
  useEffect(() => {
    if (opened) setFilter((filter) => (filter.query ? { ...filter, query: "" } : filter));
  }, [opened, lang]);
}

/** O texto de uma entrada: `undefined` = chegando; `null` = não veio. */
export function useCatalogDetails<Details>(id: string, load: (id: string) => Promise<Details | null>): Details | null | undefined {
  const [details, setDetails] = useState<Details | null | undefined>(undefined);
  useEffect(() => {
    let alive = true;
    load(id).then(
      (loaded) => alive && setDetails(loaded),
      (err: Error) => {
        if (!alive) return;
        setDetails(null);
        toast({ kind: "error", text: err.message });
      },
    );
    return () => {
      alive = false;
    };
  }, [id]);
  return details;
}

/**
 * Moldura dos catálogos de magias (B-90) e de itens (B-100): a lista de um lado e a leitura do outro; no celular
 * (`fullScreen`), uma de cada vez, com o botão de voltar. Fica por cima da ficha.
 */
export function CatalogWindow({
  opened,
  onClose,
  fullScreen,
  icon,
  title,
  loading,
  list,
  reading,
  back,
  onBack,
  children,
}: {
  opened: boolean;
  onClose: () => void;
  fullScreen: boolean;
  icon: ReactNode;
  title: string;
  loading: boolean;
  list: ReactNode;
  /** Há uma entrada escolhida: no celular, ela toma o lugar da lista. */
  reading: boolean;
  back: string;
  onBack: () => void;
  children: ReactNode;
}) {
  const t = useT();
  return (
    <Modal
      opened={opened}
      onClose={onClose}
      size={900}
      zIndex={201}
      fullScreen={fullScreen}
      padding={0}
      title={
        <Group gap={8} wrap="nowrap">
          {icon}
          <div>
            <Text ff="heading" fw={700} c="bronze.4" fz={18} lh={1.2}>
              {title}
            </Text>
            {/* No cabeçalho (B-99): no celular, com uma entrada aberta, a lista some e isto continua à vista. */}
            <Text ff="text" fw={700} size="xs" lh={1.3} lts={0} c="var(--mantine-color-text)">
              {t("catalog.system")}
            </Text>
          </div>
        </Group>
      }
      classNames={{ header: "journal-head", body: "journal-body" }}
    >
      {loading ? (
        <Loader size="sm" color="bronze" mx="auto" my="xl" display="block" />
      ) : (
        <div className={`journal-split${fullScreen ? ` single ${reading ? "entry" : "list"}` : ""}`}>
          <aside className="journal-list">{list}</aside>
          <section className="journal-main">
            {fullScreen && (
              <Button variant="subtle" color="gray" leftSection={<IconChevronLeft size={16} />} m="xs" mb={0} onClick={onBack}>
                {back}
              </Button>
            )}
            {children}
          </section>
        </div>
      )}
    </Modal>
  );
}

/** Só textos e uma função que não muda: com centenas de linhas, escolher uma redesenha duas. */
export const CatalogRow = memo(function CatalogRow({
  id,
  name,
  side,
  owned,
  ownedQty,
  active,
  onPick,
}: {
  id: string;
  name: string;
  /** O texto apagado à direita. */
  side: string;
  /** Já está na ficha: o que o selo diz. */
  owned: string | null;
  ownedQty?: number;
  active: boolean;
  onPick: (id: string) => void;
}) {
  return (
    <UnstyledButton className={`spell-row${active ? " active" : ""}`} aria-current={active || undefined} onClick={() => onPick(id)}>
      <span className="spell-row-name" title={name}>
        {name}
      </span>
      {owned && <IconCircleCheck size={14} color="var(--mantine-color-copper-4)" aria-label={owned} style={{ flex: "none" }} />}
      {ownedQty !== undefined && <span className="spell-row-school">×{ownedQty}</span>}
      <span className="spell-row-school">{side}</span>
    </UnstyledButton>
  );
});

export function Fact({ label, children }: { label: string; children: ReactNode }) {
  return (
    <Text size="sm">
      <Text span size="xs" c="dimmed" display="block">
        {label}
      </Text>
      {children}
    </Text>
  );
}
