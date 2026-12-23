import type { WorldEntry, WorldList, WorldPut } from "@rpg/shared";
import { useEffect, useMemo, useRef, useState } from "react";
import { create } from "zustand";
import { act } from "../../actions";
import type { SheetItem } from "./itemPicture";
import type { PaintedNames } from "./WorldImages";
import { mergeItems, NO_OVERRIDES, sameItem, stillPending, tidyText, type Overrides, type Placed } from "./worldItems";

/** Uma mudança desta pessoa: antes e depois (`null` = não existia). */
interface Step {
  list: WorldList;
  id: string;
  before: Placed | null;
  /** Mudanças seguidas da mesma coisa (letra a letra no nome) contam como uma só. */
  merge?: string;
}

const MAX_STEPS = 60;
/** Quanto esperar o estado novo depois da resposta, antes de voltar a mostrar só o que o servidor diz. */
const STATE_WAIT_MS = 3000;

/** O *Desfazer* do mundo: deste navegador, e de um mundo de cada vez. Fechar a janela não apaga. */
const useSteps = create<{ key: string | null; steps: Step[] }>(() => ({ key: null, steps: [] }));

/** A mesma lista enquanto o conteúdo não muda: a folha só é refeita quando precisa. */
function useSteady<Item>(items: Item[]): Item[] {
  const steady = useRef(items);
  const key = JSON.stringify(items);
  const lastKey = useRef(key);
  if (lastKey.current !== key) {
    lastKey.current = key;
    steady.current = items;
  }
  return steady.current;
}

const withChange = (overrides: Overrides, { list, item }: Placed): Overrides => ({ ...overrides, [list]: { ...overrides[list], [item.id]: item } });
const withoutItem = (overrides: Overrides, list: WorldList, id: string): Overrides => ({ ...overrides, [list]: { ...overrides[list], [id]: null } });

/** O item como o servidor vai guardar: texto limpo e, no nome, nunca em branco (`null`). */
function tidy(placed: Placed): Placed | null {
  const text = tidyText(placed.item.text);
  if (placed.list === "labels") return text ? { list: "labels", item: { ...placed.item, text } } : null;
  if (placed.list === "places") return { list: "places", item: { ...placed.item, text } };
  return { list: "pins", item: { ...placed.item, text } };
}

export type WorldEdit = ReturnType<typeof useWorldEdit>;

/**
 * A edição de um mundo (B-36): o que a pessoa muda aparece na hora e vai ao servidor quando ela solta ou para de
 * escrever. O que está sendo mexido sai da folha e anda sozinho por cima dela, porque refazer a folha leva alguns quadros.
 */
export function useWorldEdit(entry: WorldEntry) {
  const { id: worldId, size } = entry;
  // outra imagem de outro formato muda as posições: o que se guardou antes não serve mais
  const stepsKey = size ? `${worldId} ${size.cols}×${size.rows}` : worldId;
  const [overrides, setOverrides] = useState(NO_OVERRIDES);
  /** O que está sob o ponteiro ou sendo escrito agora. */
  const [live, setLive] = useState<Placed | null>(null);
  /** Já solto, mas a folha com ele ainda não ficou pronta. */
  const [settling, setSettling] = useState<SheetItem | null>(null);
  const steps = useSteps((s) => (s.key === stepsKey ? s.steps : null));

  // o servidor já devolveu: vale o que ele diz
  useEffect(() => {
    setOverrides((current) => {
      const next = {
        labels: stillPending(entry.labels, current.labels),
        places: stillPending(entry.places, current.places),
        pins: stillPending(entry.pins, current.pins),
      };
      return next.labels === current.labels && next.places === current.places && next.pins === current.pins ? current : next;
    });
  }, [entry]);

  const saved = useMemo(
    () => ({
      labels: mergeItems(entry.labels, overrides.labels),
      places: mergeItems(entry.places, overrides.places),
      pins: mergeItems(entry.pins, overrides.pins),
    }),
    [entry, overrides],
  );
  const liveOf = (list: WorldList) => (live?.list === list ? { [live.item.id]: null } : {});
  const labels = useSteady(mergeItems(saved.labels, liveOf("labels")));
  const places = useSteady(mergeItems(saved.places, liveOf("places")));
  const pins = useMemo(() => (live?.list === "pins" ? mergeItems(saved.pins, { [live.item.id]: live.item }) : saved.pins), [saved, live]);

  const savedItem = (id: string): Placed | null => {
    const label = saved.labels.find((item) => item.id === id);
    if (label) return { list: "labels", item: label };
    const place = saved.places.find((item) => item.id === id);
    if (place) return { list: "places", item: place };
    const pin = saved.pins.find((item) => item.id === id);
    return pin ? { list: "pins", item: pin } : null;
  };

  /** Guarda a mudança na tela até o servidor devolver; recusada, volta atrás (o aviso já apareceu). */
  async function send(change: Placed | { list: WorldList; id: string }): Promise<boolean> {
    const id = "item" in change ? change.item.id : change.id;
    const applied = (current: Overrides) => ("item" in change ? withChange(current, change) : withoutItem(current, change.list, id));
    setOverrides(applied);
    const sent = "item" in change ? change.item : null;
    const forget = () =>
      setOverrides((current) => {
        const { [id]: waiting, ...others } = current[change.list];
        return waiting === sent ? { ...current, [change.list]: others } : current;
      });
    const result = "item" in change ? await act("world:put", { id: worldId, ...change }) : await act("world:remove", { id: worldId, itemId: id });
    if (result.ok) window.setTimeout(forget, STATE_WAIT_MS);
    else {
      forget();
      setSettling(null);
    }
    return result.ok;
  }

  function remember(step: Step) {
    useSteps.setState((current) => {
      const before = current.key === stepsKey ? current.steps : [];
      const last = before[before.length - 1];
      if (step.merge && last?.merge === step.merge && last.id === step.id) return current;
      return { key: stepsKey, steps: [...before, step].slice(-MAX_STEPS) };
    });
  }

  /** Fecha a mudança. `merge` junta com a anterior de mesma chave no *Desfazer*. */
  function commit(placed: Placed, merge?: string) {
    const clean = tidy(placed);
    const before = savedItem(placed.item.id);
    const final = clean ?? before;
    // fora da folha enquanto mexia: fica por cima até ela voltar com ele
    if (live && final && final.list !== "pins") setSettling(final);
    setLive(null);
    if (!clean || !before || sameItem(before.item, clean.item)) return;
    remember({ list: clean.list, id: clean.item.id, before, merge });
    void send(clean);
  }

  /** Cria e devolve o `id` que o servidor deu. */
  async function add(put: WorldPut): Promise<string | null> {
    const result = await act("world:put", { id: worldId, ...put });
    const id = result.ok ? result.ids?.[0] : undefined;
    if (!id) return null;
    remember({ list: put.list, id, before: null });
    return id;
  }

  function remove({ list, item }: Placed) {
    setLive(null);
    remember({ list, id: item.id, before: savedItem(item.id) });
    void send({ list, id: item.id });
  }

  function undo() {
    const { steps: current } = useSteps.getState();
    const step = steps?.[steps.length - 1];
    if (!step) return;
    useSteps.setState({ steps: current.slice(0, -1) });
    setLive(null);
    void send(step.before ?? { list: step.list, id: step.id });
  }

  /** A folha ficou pronta: o que esperava por ela sai de cima. */
  function painted({ labels: shownLabels, places: shownPlaces }: Pick<PaintedNames, "labels" | "places">) {
    if (!settling) return;
    const shown = settling.list === "labels" ? shownLabels : shownPlaces;
    if (shown.some((item) => item.id === settling.item.id)) setSettling(null);
  }

  const lifted: SheetItem | null = live && live.list !== "pins" ? live : settling;
  return { labels, places, pins, lifted, live, setLive, savedItem, commit, add, remove, undo, canUndo: (steps?.length ?? 0) > 0, painted };
}
