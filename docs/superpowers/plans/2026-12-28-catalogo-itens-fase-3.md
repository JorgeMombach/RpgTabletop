# Catálogo de itens, fase 3 (baús): plano de implementação

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** o mestre põe itens do catálogo num baú sem digitar, e quem os leva recebe tudo na ficha: dano, efeito, CA, peso, preço e o texto do catálogo.

**Architecture:** o loot do tipo item e arma ganha os campos opcionais que o item da ficha já tem. O baú continua salvo por `chest:update`: não há ação nem pedido novo. As contas das linhas do editor saem de `MapChests.tsx` para um arquivo sem React, testado no servidor. A janela do catálogo se divide em uma parte comum (busca, lista, leitura) e o que cada lugar faz com o item: pôr na ficha ou pôr no baú.

**Tech Stack:** TypeScript, React, Mantine, `node:test`.

**Spec:** [docs/design/catalogo-itens.md](../../design/catalogo-itens.md); o baú de hoje, em [docs/design/baus.md](../../design/baus.md)

## Global Constraints

- O app não soma CA, peso nem preço e não calcula bônus de ataque (ADR-06).
- Só o mestre edita o baú, conferido no servidor (`requireGm`). O jogador não recebe o loot antes de o baú abrir (`chestsFor`, em `view.ts`), e isso vale para os campos novos.
- Arquivo de sessão, cena em arquivo e conjunto da 2.24 abrem iguais: todo campo novo é opcional.
- Tabelas de loot ficam fora: aceitam dado no lugar do número.
- Sem "D&D" em texto de tela; textos nos três idiomas. Só componentes do Mantine e ícones Tabler (skill `interface`).
- Sem `any` nem cast forçado; nomes de variáveis com significado; comentários em português.
- Commits na branch `feat/catalogos-sistema`, um por tarefa, com format, typecheck e testes verdes. Push e PR são do Jorge.

## Review Focus

1. **Abrir e salvar um baú sem mexer:** o editor refaz cada linha ao salvar; os campos novos não podem sumir (Tarefa 2).
2. **Juntar com o que já está na ficha:** hoje só nome, nota, bônus e dano contam. Um *Escudo* +3 cairia na pilha do *Escudo* +2 e perderia a CA (Tarefa 1).
3. **Rolar uma tabela com o mesmo nome de um item do catálogo no baú:** as linhas não se juntam, porque a da tabela não tem peso nem preço (Tarefa 2).
4. **Esc com o catálogo por cima do editor:** fecha só o catálogo; num baú recém-posto, fechar o editor apagaria o baú (Tarefa 3).
5. **Baú cheio (20 coisas):** item novo é recusado com aviso; o que já está na lista ainda soma (Tarefas 2 e 3).

## Muda em relação ao desenho (aprovado pelo Jorge em 2026-12-28)

- **CA, peso e preço no editor do baú são só leitura:** uma linha embaixo dos campos (*CA +2 · 6 lb · 10 PO*). Nome, quantidade, nota, dano e bônus continuam editáveis. Mais três campos por linha encheriam a lista, que tem altura fixa; quem leva o item muda o resto na ficha.
- **Sem bônus de ataque ao escolher no catálogo:** depende de quem vai usar. O mestre ainda pode escrevê-lo na linha da arma, como hoje.
- **O nome entra no idioma do mestre:** o baú guarda uma cópia, como a ficha. Um jogador com o app em inglês lê o nome em português, e o texto do catálogo, em inglês.
- **Correção junto:** *Armas dos abatidos* também perde o efeito do ataque (fogo, corte) a caminho do baú. Passa a levar.

## Arquivos

| Arquivo | Papel |
|---|---|
| `shared/src/types.ts` | Campos novos em `LootEntry`. |
| `shared/src/catalog.ts` | `sameItemFields`: a regra única de "é o mesmo item". |
| `server/src/actions/chests.ts` | Valida os campos novos e os entrega à ficha. |
| `server/src/actions/sheet.ts` | `item:addFromCatalog` usa a mesma regra; `sourceOf` ao lado de `itemInfoOf`. |
| `client/src/lootRows.ts` (novo) | Linhas do editor do baú, sem tela: ler, gravar, juntar, item do catálogo, armas dos abatidos. |
| `client/src/map/MapChests.tsx` | Botão *Do catálogo*, linha de CA, peso e preço. |
| `client/src/components/ItemCatalogWindow.tsx` | Parte comum `ItemCatalog`, usada pela ficha e pelo baú. |
| `client/src/components/LootWindow.tsx` | A CA aparece para quem escolhe. |

---

### Tarefa 1: o baú guarda e entrega tudo (servidor)

**Files:**
- Modify: `shared/src/types.ts`, `shared/src/catalog.ts`, `server/src/actions/chests.ts` (`parseLoot`, `deliver`), `server/src/actions/sheet.ts`
- Test: `server/test/chests.test.ts`, `server/test/chest-open.test.ts`, `server/test/item-catalog.test.ts`

**Interfaces — Produces:**

```ts
// types.ts: o loot do tipo item e arma
type LootInfo = Pick<InventoryItem, "source" | "ac" | "weight" | "price">;
export type LootEntry =
  | { id: string; kind: "coins"; coins: Coins }
  | ({ id: string; kind: "item"; name: string; qty: number; note?: string } & LootInfo)
  | ({ id: string; kind: "weapon"; name: string; qty: number; bonus?: number; damage?: string; element?: AttackElement; note?: string } & LootInfo);

// catalog.ts: tudo conta, menos id, quantidade e empunhada
export type ItemFields = Omit<InventoryItem, "id" | "qty" | "wielded">;
export function sameItemFields(one: ItemFields, other: ItemFields): boolean;

// sheet.ts: texto de até 64 letras, como no arquivo de sessão; vazio = sem origem
export function sourceOf(raw: unknown): Pick<InventoryItem, "source">;
```

`sameItemFields` trata campo ausente e `undefined` como iguais, e compara `price` por valor e moeda. A lista de campos é conferida pelo tipo: campo novo em `InventoryItem` que ninguém somou à lista não compila (a fase 5 vai criar um).

- [x] **Testes que falham:**
  - `item-catalog.test.ts`, `sameItemFields`: mudar um campo por vez (nome, nota, bônus, dano, efeito, origem, CA, peso, preço) dá `false`; `{ name: "Corda", note: undefined }` e `{ name: "Corda" }` dão `true`.
  - `chests.test.ts`: `chest:update` guarda uma arma com `source`, `element`, `weight` e `price`, e um item com `source`, `ac`, `weight` e `price`. Recusa peso `-1` (*Peso inválido.*), moeda `"xx"` (*Preço inválido.*) e efeito `"gelatina"` (*Efeito do ataque inválido.*), sem mudar o baú.
  - `chests.test.ts`: o jogador recebe `loot: []` com o baú fechado, e os campos novos só depois de aberto; ida e volta pelo arquivo de sessão guarda tudo, e o baú sem os campos volta sem eles.
  - `chest-open.test.ts`: *Pegar*, *Dar para…* e a disputa entregam o item com todos os campos (`deepEqual` com o item da ficha, menos `id`). A arma do catálogo se empunha.
  - `chest-open.test.ts`: com *Escudo* CA +2 na ficha, levar *Escudo* CA +3 cria outra linha; levar outro CA +2 igual soma na primeira, também com ela empunhada (arma) ou com quantidade 0.
- [x] Rodar: `npx tsx --test server/test/chests.test.ts server/test/chest-open.test.ts server/test/item-catalog.test.ts`. Esperado: falham os novos, passam os antigos.
- [x] Implementar. `parseLoot` usa `itemInfoOf`, `sourceOf` e, na arma, `elementOf`. `deliver` monta os campos uma vez e procura com `sameItemFields`; `item:addFromCatalog` troca a comparação dela pela mesma função.
- [x] Rodar os três arquivos: passam, com os antigos sem edição.
- [x] Conferir quem copia o loot, sem mudar código: `mapHistory.ts` (*Desfazer* do baú apagado), `kits.ts`, `sceneFiles.ts` e `scenes.ts` copiam o objeto inteiro. Um teste em `kits.test.ts` guarda um baú com escudo num conjunto e confere a CA ao pôr.
- [x] Commit `Baú guarda e entrega CA, peso, preço e efeito (B-100)`.

### Tarefa 2: linhas do editor do baú, sem tela

**Files:**
- Create: `client/src/lootRows.ts`
- Modify: `client/src/map/MapChests.tsx` (passa a usar o arquivo novo; nada muda na tela), `client/src/itemSearch.ts`
- Test: `server/test/loot-rows.test.ts` (novo)

**Interfaces:**
- Consumes: `sameItemFields`, `itemFromEntry` (`shared/src/catalog.ts`), `LootEntry` da Tarefa 1.
- Produces:

```ts
// lootRows.ts
/** O que a linha leva sem mostrar em campo: volta igual ao salvar. */
export type KeptFields = Pick<InventoryItem, "source" | "element" | "ac" | "weight" | "price">;
export type ItemRow = { kind: "item" | "weapon"; name: string; qty: string | number; note: string; bonus: string | number; damage: string; kept: KeptFields };
export type LootRow = { kind: "coins"; coins: Partial<Record<Coin, string | number>> } | ItemRow;

export function emptyRow(kind: "item" | "weapon"): ItemRow;
export function toRows(loot: readonly LootEntry[]): LootRow[];
export function fromRows(rows: readonly LootRow[]): LootInput[];
/** Põe loot na lista, somando no que é igual; `left` = quantas coisas não couberam. */
export function mergeLoot(rows: readonly LootRow[], loot: readonly LootInput[]): { rows: LootRow[]; left: number };
/** Item do catálogo como loot: com dano é arma; sem dano (escudo, corda, zarabatana) é item. */
export function lootFromEntry(entry: ItemEntry, choice: { lang: CatalogLang; qty: number; damage: string }): LootInput;
export function weaponsOf(fallen: readonly Pick<Combatant, "attacks">[]): ItemRow[];

// itemSearch.ts: aceita também as linhas do baú
export function ownedQty(items: readonly { source?: string; qty: number }[] | undefined): ReadonlyMap<string, number>;
```

- [x] **Testes que falham:**
  - ida e volta: `fromRows(toRows(loot))` devolve o mesmo loot, sem os ids, com moedas, escudo do catálogo, espada com efeito e item antigo sem campos novos;
  - `lootFromEntry`: `srd:longsword` com dano `1d10` vira arma com `element`, `weight`, `price` e `source`; `srd:shield` vira item com `ac: "+2"`; `srd:blowgun` vira item, sem dano; `srd:acid-vial` vira arma; dano apagado vira item, sem efeito;
  - os 245 itens, nos três idiomas, passam por `parseLoot` sem recusa;
  - `mergeLoot`: a mesma espada duas vezes soma; com 1d8 e com 1d10 ficam duas linhas; *Espada Longa* vinda de tabela não soma na do catálogo; com 20 linhas, item novo dá `left: 1` e o repetido soma;
  - `weaponsOf`: dois goblins com o mesmo ataque viram uma linha com quantidade 2 e o efeito dele; o mesmo ataque com efeitos diferentes, duas linhas.
- [x] Rodar `npx tsx --test server/test/loot-rows.test.ts`. Esperado: falha, porque o arquivo não existe.
- [x] Implementar, movendo `Row`, `toRows`, `mergeLoot`, `fromRows` e `weaponsOf` de `MapChests.tsx`.
- [x] Rodar: passa. Rodar também `tables.test.ts`, `chests.test.ts` e `unsaved-forms.test.ts`.
- [x] Commit `Linhas do editor de baú guardam os campos do catálogo (B-100)`.

### Tarefa 3: *Do catálogo* no editor, janela do loot e fechamento

**Files:**
- Modify: `client/src/components/ItemCatalogWindow.tsx`, `client/src/map/MapChests.tsx`, `client/src/components/LootWindow.tsx`, `client/src/itemFacts.ts`, `client/src/i18n/{pt-BR,en,es}.ts`, `client/src/palette/toolOptions.ts` (se o teste das opções pedir)
- Modify: `CHANGELOG.md`, `README.md`, `SPEC.md`, `docs/testes/2.25.md`, `docs/arquitetura.md`, `docs/design/{catalogo-itens,baus}.md`, `docs/backlog.md`
- Test: `server/test/item-search.test.ts`

**Interfaces:**
- Consumes: `lootFromEntry`, `mergeLoot`, `ownedQty` da Tarefa 2.
- Produces:

```tsx
// ItemCatalogWindow.tsx: a parte comum; `ItemCatalogWindow` (ficha) passa a usá-la
export function ItemCatalog(props: {
  opened: boolean;
  onClose: () => void;
  fullScreen?: boolean;
  itemId: string | null;
  onPick: (itemId: string | null) => void;
  owned: ReadonlyMap<string, number>;
  /** O que fica embaixo do texto: o formulário da ficha ou o do baú. */
  action: (entry: ItemEntry) => ReactNode;
}): JSX.Element;

// itemFacts.ts: "CA +2 · 6 lb · 10 PO", só com o que o item tem
export function infoText(info: Pick<InventoryItem, "ac" | "weight" | "price">, lang: CatalogLang, t: Translate): string;
```

- [x] **Teste que falha**, em `item-search.test.ts`: `infoText` nos três idiomas (*1,5 lb* e *1.5 lb*), com um campo só e sem nenhum (texto vazio).
- [x] Fotos de antes: editor do baú com moedas, item e arma, e a janela do loot do jogador, no computador e em 375 px.
- [x] Editor: botão **Do catálogo** ao lado de *Moedas*, *Item* e *Arma*. Abre a janela por cima, com quantidade, dano (e uma ou duas mãos na versátil), o botão **Pôr no baú** e a dica *O bônus de ataque depende de quem levar.* A lista marca quantos já estão neste baú.
- [x] Ao pôr, a janela continua aberta e mostra *No baú: 2. Só vale quando você salvar o baú.* (era um aviso flutuante; vários seguidos cobriam os botões do editor). Sem lugar, vale o aviso `chests.rollFull`.
- [x] Esc e clique fora fecham só o catálogo (`closeOnEscape` do editor desligado enquanto ele está aberto). Fechar o editor depois disso ainda pergunta se há algo não salvo.
- [x] Linha do baú: embaixo dos campos, `infoText`; sem CA, peso nem preço, nada aparece.
- [x] Janela do loot: a CA entra no detalhe do item (*CA +2 · nota*), e a arma continua com bônus e dano. Peso e preço ficam para a ficha, como na linha dela.
- [x] Conferir na tela, com foto de depois: pôr espada longa (duas mãos), escudo e corda; salvar, reabrir e salvar de novo; abrir o baú com dois jogadores querendo o escudo; ver na ficha de quem levou a CA, o peso, o preço e o nome que abre o texto. Nos três idiomas, com a janela em 1024 × 640 e o jogador em 375 px.
- [x] Documentação: *Adicionado* e *Corrigido* (armas dos abatidos) no CHANGELOG; baús no README e na SPEC; passos no roteiro da 2.25; arquitetura; `baus.md` (a CA deixou de ir só na nota); desenho (fase 3 feita) e *Notas* do B-100.
- [x] Fechar: format, typecheck, suíte em partes paralelas e build. O desempenho do mapa não é medido: nada muda no desenho dele.
- [x] Commit `Itens do catálogo nos baús (B-100)` e parar para o Jorge validar. **Daqui já dá para lançar.**
