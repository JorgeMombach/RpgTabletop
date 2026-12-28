# Catálogo de itens, fase 2 (janela e ficha): plano de implementação

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** a pessoa acha um item no catálogo, vê dano ou CA, peso e preço no próprio idioma e o põe na ficha sem digitar; os itens feitos à mão também ganham CA, peso e preço.

**Architecture:** a janela repete a do catálogo de magias (B-90): lista e filtros de um lado, item do outro, uma parte de cada vez no celular. A moldura comum às duas sai de `SpellCatalogWindow.tsx` para um componente só. Busca e textos curtos ficam em arquivos sem React, testados no servidor. O servidor não muda: pedidos e ação são os da fase 1.

**Tech Stack:** TypeScript, React, Mantine, Zustand, `node:test`.

**Spec:** [docs/design/catalogo-itens.md](../../design/catalogo-itens.md)

## Global Constraints

- O app não soma CA, peso nem preço, não calcula bônus de ataque nem confere força mínima (ADR-06).
- Peso em lb nos três idiomas; o número segue o idioma (*1,5 lb* em pt e es, *1.5 lb* em en).
- Cabeçalho *Compatível com 5E · SRD 5.1 (2014)* (`catalog.system`) e, embaixo dos filtros, que usar é opcional (B-99). Sem "D&D" em texto de tela.
- Só componentes do Mantine e ícones Tabler; ícone sozinho com `Tooltip` e `aria-label`. Cabe em 375 px (skill `interface`).
- Textos nos três idiomas (`client/src/i18n/{pt-BR,en,es}.ts`), chaves novas em `items.*` e `sheet.items.*`.
- Sem `any` nem cast forçado; nomes de variáveis com significado; comentários em português.
- Commits na branch `feat/catalogos-sistema`, um por tarefa, com format, typecheck e testes verdes. Push e PR são do Jorge.

## Review Focus

1. **Ctrl+K, item com nome de ferramenta:** hoje o nome igual ao digitado vem primeiro. Com os itens na busca, o mestre que digita *tocha* e aperta Enter cairia no catálogo, e não em *Tochas*; o mesmo com *baú* (Tarefa 4).
2. **Duas pessoas com o mesmo item aberto:** o mestre muda o preço enquanto o jogador muda a CA; nenhuma mudança se perde (Tarefa 3).
3. **Adicionar a mesma arma de novo:** com o bônus vazio, viraria outra linha ao lado da que já tem +5 (Tarefas 1 e 2).
4. **Item sem dano nem CA** (corda, sino) **ou sem texto** (adaga): a janela não pode mostrar campo vazio nem parecer quebrada (Tarefas 1 e 2).
5. **Esc com o catálogo por cima da ficha:** fecha só o catálogo, e o que estava digitado na ficha continua (Tarefa 2).

## Muda em relação ao desenho

- **Bônus e dano da cópia que já está na ficha:** o desenho diz que o bônus vem vazio. Se a ficha já tem aquele item, os dois campos vêm com os valores dela, e adicionar soma na mesma linha. Sem cópia na ficha, vem vazio, com a dica.
- **Filtro *Mercadoria*:** há 23 itens desse tipo (trigo, seda, vaca) que o desenho não listou. O filtro de raridade espera a fase 4.
- **Poção de cura fica para a fase 4:** o SRD a conta como item mágico, e ela não está nos 245.

## Arquivos

| Arquivo | Papel |
|---|---|
| `client/src/itemSearch.ts` (novo) | Filtro, grupos por tipo e a cópia que já está na ficha. Sem tela nem rede. |
| `client/src/itemFacts.ts` (novo) | Peso, preço e o resumo da linha (*2d6 · Corte*, *CA +2*) como texto. Sem tela. |
| `client/src/catalogs.ts` | Ganha a lista de itens e o pedido do texto, de itens e de magias. |
| `client/src/components/CatalogWindow.tsx` (novo) | Moldura das duas janelas: cabeçalho, lista e leitura, *voltar* no celular, carregando. |
| `client/src/components/ItemCatalogWindow.tsx` (novo) | Filtros, lista, leitura e *Adicionar à ficha*. |
| `client/src/components/SheetTabs.tsx`, `client/src/editMerge.ts`, `EditConflict.tsx` | Botão *Catálogo*, nome que abre o texto e os três campos novos. |
| `client/src/palette/*` | Itens no Ctrl+K. |

---

### Tarefa 1: busca e textos dos itens, sem tela

**Files:**
- Create: `client/src/itemSearch.ts`, `client/src/itemFacts.ts`
- Modify: `client/src/catalogs.ts`, `client/src/spellSearch.ts` (usa o `fold` da busca Ctrl+K, que já fazia o mesmo que o `plain` dela), `client/src/components/SpellCatalogWindow.tsx` (usa `loadSpellDetails`)
- Test: `server/test/item-search.test.ts`

**Interfaces — Produces:**

```ts
// itemSearch.ts
export interface ItemFilter { query: string; kind: ItemKind | null }
export function itemsByKind(items: readonly ItemEntry[], filter: ItemFilter, lang: CatalogLang): { kind: ItemKind; items: ItemEntry[] }[];
/** Quantos de cada origem a ficha tem, somando as linhas. */
export function ownedQty(inventory: readonly InventoryItem[] | undefined): ReadonlyMap<string, number>;
/** A última cópia daquele item na ficha: dá o bônus e o dano sugeridos. */
export function copyOnSheet(inventory: readonly InventoryItem[] | undefined, entryId: string): InventoryItem | undefined;

// itemFacts.ts (o `t` vem de fora: o i18n do client depende do navegador)
export function weightText(weight: number, lang: CatalogLang): string;
export function priceText(price: ItemPrice, lang: CatalogLang, t: (key: MessageKey) => string): string;
/** O que a linha mostra à direita: dano e tipo, CA ou, sem os dois, o preço. */
export function itemStat(entry: ItemEntry, lang: CatalogLang, t: (key: MessageKey) => string): string;

// catalogs.ts
export const loadItems: () => Promise<ItemEntry[]>;
export const loadItemDetails: (id: string) => Promise<ItemDetails | null>;
export const loadSpellDetails: (id: string) => Promise<SpellDetails | null>;
```

- [x] **Testes que falham**, com os 245 itens de verdade:
  - sem filtro vêm os 245, nos grupos na ordem de `ITEM_KINDS`, em ordem alfabética do idioma;
  - `"espada"` acha *Espada Curta*, *Espada Grande* e *Espada Longa*; `"greatsword"` acha *Espada Grande*; `"mandoble"` em es acha *Mandoble*; `"xyz"` não acha nada;
  - tipo e busca juntos: `poison` + `"verme"` acha só *Veneno de Verme Púrpura*;
  - `ownedQty` soma duas linhas da mesma origem e ignora item feito à mão; `copyOnSheet` devolve a última cópia;
  - `weightText(1.5, "pt-BR")` = `1,5 lb` e em en = `1.5 lb`; `priceText` do barco de quilha = `3.000 PO`;
  - `itemStat`: Espada Grande = `2d6 · Corte`; Escudo = `CA +2`; Corda de Cânhamo = `1 PO`.
- [x] Rodar `npx tsx --test server/test/item-search.test.ts`: falha por módulo que não existe.
- [x] Implementar. O guardado dos textos sai de `SpellCatalogWindow.tsx` para `catalogs.ts` como uma função só, usada pelos dois catálogos; se falhar, a próxima abertura tenta de novo, como hoje.
- [x] Rodar de novo, mais `spell-search.test.ts`: passam.
- [x] Commit `Busca do catálogo de itens, ainda sem janela (B-100)`.

### Tarefa 2: a janela, aberta pela ficha

**Files:**
- Create: `client/src/components/CatalogWindow.tsx`, `client/src/components/ItemCatalogWindow.tsx`
- Modify: `client/src/components/SpellCatalogWindow.tsx` (passa a usar a moldura), `Shell.tsx`, `MobileShell.tsx`, `SheetModal.tsx` (Esc), `SheetTabs.tsx` (`ItemsSection`), `client/src/palette/toolOptions.ts` (`FILTER` do seletor novo), `client/src/styles.css`, i18n
- Test: `server/test/palette-options.test.ts` (o seletor novo tem dono), conferência na tela

**Interfaces — Produces:**

```ts
export const openItemCatalog: (allyId: string, itemId?: string | null) => void;
export const useItemCatalog: UseBoundStore<StoreApi<{ allyId: string | null; itemId: string | null }>>;
export function ItemCatalogWindow(props: { fullScreen?: boolean }): JSX.Element;
```

- [x] **Foto de antes** (skill `teste-visual`): catálogo de magias e aba *Itens*, no computador e em 375 px.
- [x] Extrair a moldura. O catálogo de magias tem que ficar igual à foto.
- [x] A janela de itens:
  - **Filtros:** busca e *Tipo* (os 7 de `ITEM_KINDS`).
  - **Linha:** nome, selo *na ficha* com a quantidade (*×2*) e `itemStat`.
  - **Leitura:** nome; categoria (*Arma marcial*, *Armadura pesada*, *Ferramenta*…) e propriedades da arma; dano, CA, alcance, força mínima, desvantagem em Furtividade, peso e preço, só os que existem; o texto, se houver.
  - **Arma versátil:** `SegmentedControl` *Uma mão* / *Duas mãos*, que troca o dado no campo *Dano*.
  - **Adicionar:** *Quantidade* sempre (1); *Dano* só se o item tem dado; *Bônus de ataque* só em arma, com a dica *Depende do personagem: atributo e proficiência*. Se já há cópia na ficha, dano e bônus vêm dela. Depois de adicionar, o formulário continua: dá para pôr outro.
- [x] Na aba *Itens*: botão *Catálogo* ao lado de *+ Item*, para quem edita; o nome do item com `source` abre o texto (`spell-link`, como nas magias).
- [x] `SheetModal`: `catalogOpen` vale para os dois catálogos, e o Esc fecha só o de cima.
- [x] Conferir na tela, como mestre e como jogador pelo IP da rede: Espada Longa com duas mãos, Escudo, Adaga (sem texto), Zarabatana (sem campo de dano), Corda; Espada Grande com +5 posta duas vezes vira *×2* numa linha só; Esc com um formulário aberto na ficha; coluna na largura mínima; 375 px; inglês e espanhol.
- [x] **Foto de depois**, mandar ao Jorge e commit `Janela do catálogo de itens (B-100)`. **Parar para ele aprovar a tela.**

### Tarefa 3: CA, peso e preço ao editar o item

**Files:**
- Modify: `client/src/components/SheetTabs.tsx` (`ItemForm` e a linha do item), `client/src/editMerge.ts`, `client/src/components/EditConflict.tsx`, `client/src/sheetDiff.ts`, `client/src/palette/toolOptions.ts` (`FIELD` do seletor de moeda), i18n
- Test: `server/test/edit-merge.test.ts` e `server/test/sheet-diff.test.ts` (novo: hoje nada testa `sheetDiff`; se o i18n impedir de importar no Node, passar o `t` de fora)

**Interfaces — Produces:** `ItemFields` ganha `ac: string`, `weight: number | null` e `price: ItemPrice | null`.

- [x] **Testes que falham:**
  - um muda a CA e o outro o preço: ficam os dois, sem conflito;
  - os dois mudam o preço para valores diferentes: conflito em `price`, e só nele;
  - item salvo na 2.24, sem os campos: abre vazio, e salvar sem mexer não os cria;
  - comparar fichas mostra a troca de CA de um item (*Escudo (CA +2)*).
- [x] Implementar o formulário: *CA* (texto, até `LIMITS.itemAc`), *Peso* (lb, aceita decimal) e *Preço* (número e moeda, começando em PO), numa linha que quebra em 375 px. Campo apagado tira o valor. Embaixo: *Só informação: o app não soma nada na ficha.*
- [x] A linha do item mostra a CA junto do dano e da nota; peso e preço aparecem só ao editar, para a linha não encher.
- [x] Rodar os testes: passam. Conferir na tela, com foto de antes e depois do formulário.
- [x] Commit `CA, peso e preço ao editar o item (B-100)`.

### Tarefa 4: Ctrl+K e fechamento

**Files:**
- Modify: `client/src/catalogs.ts` (`loadCatalogs`), `client/src/palette/{gameNames,runCommand,toolOptions,search}.ts`, `client/src/palette/CommandPalette.tsx`
- Modify: `CHANGELOG.md`, `README.md`, `docs/testes/2.25.md`, `docs/arquitetura.md`, `docs/design/catalogo-itens.md`, `docs/backlog.md`
- Test: `server/test/palette-options.test.ts`

**Interfaces — Produces:** `NameTarget` ganha `{ kind: "catalogItem"; id: string }`; `OptionTarget`, `{ kind: "itemCatalog" }`; `NameCatalogs`, `items`.

- [ ] **Testes que falham**, com os itens somados aos catálogos do teste:
  - *espada grande* e *greatsword* levam a `catalogItem` `srd:greatsword`, para o mestre e para o jogador;
  - mestre: *tocha* traz primeiro um comando ou uma ferramenta, e *baú* também; o item vem depois;
  - jogador com *Adaga* na ficha: a da ficha vem antes da do catálogo;
  - *escudo*: o item *Escudo* vem antes das magias que só começam com a palavra;
  - *catálogo de itens* abre a janela.
- [ ] Implementar: os itens entram na lista antes das magias, e o nome igual ao digitado vale 3 para eles, não 4. Assim perdem para comando ou ferramenta que começa com a mesma palavra. A ordem do que já existe não muda.
- [ ] Sem aliado para receber, vale o aviso que as magias já dão (`palette.needAlly`).
- [ ] Rodar os testes da busca: passam, inclusive os antigos sem edição.
- [ ] Documentação: *Adicionado* no CHANGELOG, a aba *Itens* no README, os passos no roteiro da 2.25, arquitetura, desenho (fase 2 feita) e *Notas* do B-100.
- [ ] Fechar: format, typecheck, suíte em partes paralelas, build, e uma volta final na tela (mestre e jogador, computador e celular). O desempenho do mapa não é medido: nada muda no desenho dele.
- [ ] Commit `Itens do catálogo no Ctrl+K e fase 2 fechada (B-100)` e parar para o Jorge validar. **Daqui já dá para lançar.**
