# Catálogo de itens, fase 1 (dados e servidor dos itens comuns): plano de implementação

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** o servidor tem os 245 itens comuns do SRD 5.1 nos três idiomas e sabe copiar um deles para a ficha, com dano, CA, peso e preço.

**Architecture:** a mesma receita das magias (B-90): um gerador em `scripts/srd51/` escreve a lista e os textos em `server/src/catalog/`; a lista e o texto saem por pedidos fora do estado da mesa; `item:addFromCatalog` copia. O `InventoryItem` ganha quatro campos opcionais. Nada muda na tela: isso é a fase 2.

**Tech Stack:** TypeScript, Socket.IO, `node:test`, gerador em `.mjs` sem dependência.

**Spec:** [docs/design/catalogo-itens.md](../../design/catalogo-itens.md)

## Global Constraints

- O app não soma CA, peso nem preço, não calcula bônus de ataque nem confere força mínima (ADR-06).
- Peso em lb nos três idiomas. CA é texto curto (*14 + DES (máx. 2)*, *18*, *+2*).
- Sem "D&D" em texto de tela. Tradução nossa, do texto do SRD; livro oficial não se copia.
- Recusas com `fail()` em português como modelo, traduzidas em `client/src/i18n/serverText.ts`. Validar tudo antes de alterar o estado.
- Sem `any` nem cast forçado; nomes de variáveis com significado; comentários em português.
- Arquivo de sessão continua no formato 2; arquivo antigo abre igual.
- Commits na branch da tarefa, com `npm run format`, `npm run typecheck` e `npm test` verdes. Push e PR são do Jorge.

## Review Focus

1. **O + e o − da quantidade, e o formulário de hoje, não conhecem os campos novos:** regravar o item não pode apagar CA, peso, preço nem origem (Tarefa 1).
2. **Zarabatana (dano 1) e rede (sem dano):** o app não rola "1" nem "1d1"; o item entra sem dano, e o texto diz (Tarefas 2 e 3).
3. **Mesmo item em idiomas ou com edições diferentes:** não pode somar na cópia que a pessoa mudou (Tarefa 3).
4. **Quantidade no teto (9999) ou ficha com 100 itens:** recusa sem mudar nada; somar numa linha que já existe funciona mesmo com 100 itens (Tarefa 3).
5. **Arquivo de sessão adulterado:** peso negativo, moeda desconhecida ou CA enorme não entram (Tarefa 1).

## Antes de começar

- Branch `feat/catalogo-itens`, a partir da `master` com o PR de `feat/catalogos-sistema` já incluído. Se ele ainda não entrou, perguntar ao Jorge se continua na mesma branch.
- Fonte numa pasta nova do scratchpad, fora do repositório: `weapons.json`, `armor.json` e `items.json`, de `https://api.open5e.com/v2/{weapons,armor,items}/?document__key=srd-2014&limit=1000`.

---

### Tarefa 1: campos novos no item da ficha

**Files:**
- Modify: `shared/src/types.ts` (`InventoryItem`), `shared/src/events.ts` (`item:upsert`, `LIMITS`)
- Modify: `server/src/actions/sheet.ts` (`item:upsert`), `server/src/session-file.ts` (inventário), `client/src/i18n/serverText.ts`
- Test: `server/test/sheet.test.ts`, `server/test/save-guard.test.ts`

**Interfaces — Produces:**

```ts
export interface ItemPrice { amount: number; coin: Coin }
// em InventoryItem, todos opcionais:
source?: string;   // "srd:longsword"
ac?: string;       // só informação
weight?: number;   // lb, de uma unidade
price?: ItemPrice; // de uma unidade
// em "item:upsert": ausente = fica como está; null (ou "" na CA) = tira
ac?: string | null; weight?: number | null; price?: ItemPrice | null;
// em LIMITS:
itemAc: 40, itemWeight: 99_999
// exportada de server/src/actions/sheet.ts, usada também pelo session-file:
export function itemInfoOf(raw: { ac?: unknown; weight?: unknown; price?: unknown }): Pick<InventoryItem, "ac" | "weight" | "price">
```

`source` não entra no `item:upsert`: só o catálogo a põe, e editar não a tira (como nas magias).

- [x] **Passo 1: testes que falham**, em `sheet.test.ts`:
  - *"CA, peso e preço à mão"*: `item:upsert` com `ac: "14 + DES (máx. 2)"`, `weight: 0.05`, `price: { amount: 5, coin: "cp" }` guarda os três iguais.
  - *"regravar sem os campos não os apaga"*: no item acima, `item:upsert` com `itemWithQty(combatente, item, 3)` deixa `qty` 3 e os três campos intactos; com `ac: ""`, `weight: null`, `price: null`, os três somem.
  - *"valor ruim é recusado sem mudar nada"*: `weight: -1`, `weight: 100_000`, `price: { amount: 1.5, coin: "gp" }` e `price: { amount: 1, coin: "xx" }` voltam `ok: false`, e o item fica igual.
  - Em `save-guard.test.ts`, o item `i2` ganha `source: "srd:dagger"`, `ac: "+1"`, `weight: 1`, `price: { amount: 2, coin: "gp" }` (o `Required<InventoryItem>` obriga).
- [x] **Passo 2:** `npx tsx --test server/test/sheet.test.ts server/test/save-guard.test.ts`. Esperado: falham os testes novos.
- [x] **Passo 3: implementar.** `itemInfoOf`: CA por `optLine` com `LIMITS.itemAc`; peso finito de 0 a `LIMITS.itemWeight`, guardado com até 3 casas; preço inteiro de 0 a `LIMITS.coins`, moeda em `COINS`. Recusas: `"Peso inválido."` e `"Preço inválido."`, traduzidas. No `session-file.ts`, `source` como nas magias (`optText`, 64).
- [x] **Passo 4:** os mesmos testes passam; `server/test/server-text.test.ts` e `sheet-files.test.ts` também.
- [x] **Passo 5:** commit `Item da ficha guarda CA, peso, preço e origem (B-100)`.

### Tarefa 2: gerador e dados

**Files:**
- Modify: `shared/src/catalog.ts`, `server/src/catalog/srd51.ts`, `client/src/palette/toolOptions.ts`
- Create: `scripts/srd51/items.mjs`, `scripts/srd51/item-names.mjs`, `scripts/srd51/item-source.mjs`, `scripts/srd51/items/lote-01.mjs` (e seguintes)
- Create (gerados): `server/src/catalog/srd51-items.ts`, `server/src/catalog/srd51-item-details.ts`
- Test: `server/test/item-catalog.test.ts`

**Interfaces — Consumes:** `ItemPrice` (Tarefa 1). **Produces:**

```ts
export const ITEM_KINDS = ["weapon", "armor", "gear", "tool", "poison", "vehicle", "trade"] as const;
export type ItemKind = (typeof ITEM_KINDS)[number];
export const WEAPON_PROPERTIES = ["ammunition", "finesse", "heavy", "light", "loading", "reach", "special", "thrown", "twoHanded", "versatile"] as const;
export type WeaponProperty = (typeof WEAPON_PROPERTIES)[number];

export interface ItemEntry {
  id: string;              // "srd:longsword"
  name: Tr;
  kind: ItemKind;
  damage?: string;
  element?: AttackElement; // "corte" | "perfuracao" | "impacto" nas armas
  ac?: Tr;
  weight?: number;
  price?: ItemPrice;
  weapon?: { martial?: true; properties: WeaponProperty[]; range?: [number, number]; versatile?: string };
  armor?: { category: "light" | "medium" | "heavy" | "shield"; strength?: number; stealth?: true };
}
export interface ItemDetails { text: Tr }

// server/src/catalog/srd51.ts
export const ITEM_CATALOG: ItemEntry[];
export const catalogItem: (id: string) => ItemEntry | undefined;
export const catalogItemDetails: (id: string) => ItemDetails | null;
```

**Valores decididos:**

- **245 itens:** os 237 da fonte, menos `acid` (repetido de `acid-vial`) e as 5 moedas (`copper-piece`, `silver-piece`, `electrum-piece`, `gold-piece`, `platinum-piece`), mais 14 escritos à mão em `item-source.mjs`: os 7 pacotes e *bit and bridle* (2 gp, 1 lb), *feed* (5 cp, 10 lb), *exotic saddle* (60 gp, 50 lb), *military saddle* (20 gp, 30 lb), *pack saddle* (5 gp, 15 lb), *riding saddle* (10 gp, 25 lb) e *saddlebags* (4 gp, 8 lb). Estábulo é serviço e fica fora.
- **Pacotes:** ladrão 16 gp, diplomata 39, masmorra 12, artista 40, explorador 10, sacerdote 19, estudioso 40. Sem peso. O texto lista o conteúdo, conferido no SRD.
- **`kind`:** *weapon* → `weapon`; *armor* e *shield* → `armor`; *tools* → `tool`; *poison* → `poison`; os dois veículos → `vehicle`; *trade good* → `trade`; o resto (munição, bastão, cajado, varinha, anel) → `gear`.
- **Preço:** a fonte vem em ouro; vira a maior moeda entre `gp`, `sp` e `cp` que dá número inteiro (0,05 → 5 `cp`).
- **Peso:** zero na fonte some, menos o bastão (`rod`), que tem 2 lb.
- **CA:** `11 + DES`, `14 + DES (máx. 2)`, `18`, `+2` em pt-BR e es; em inglês, `11 + Dex`, `14 + Dex (max 2)`.
- **Dano fora das armas:** ácido 2d6 `acido`; fogo de alquimista 1d4 `fogo`; água benta 2d6 `radiante`; armadilha de caça 1d4 `perfuracao`. Veneno fica sem dano (depende do teste de resistência; está no texto).
- **Zarabatana e rede:** sem `damage`; o texto da zarabatana na fonte é só "A blowgun.", e ganha *1 de dano perfurante* nos três idiomas (o inglês, em `item-source.mjs`).

- [x] **Passo 1: testes que falham**, em `item-catalog.test.ts`, no modelo de `spell-catalog.test.ts`:
  - *"traz os 245 itens"*: 245 ids únicos; 37 `weapon` e 13 `armor`; nome nos três idiomas, sem repetir em nenhum, até `LIMITS.spellName`; todo `damage` passa em `normalizeExpression`; todo `ac` cabe em `LIMITS.itemAc`; todo `weight` e `price` passam em `itemInfoOf`.
  - *"arma, armadura e escudo"*: `srd:greatsword` = `2d6`, `corte`, 6 lb, 50 `gp`, `martial`, `heavy` e `twoHanded`; `srd:longsword` com `versatile: "1d10"`; `srd:longbow` com `range: [150, 600]`; `srd:breastplate` com CA `14 + DES (máx. 2)`, 20 lb, 400 `gp`; `srd:shield` com CA `+2`, 6 lb, 10 `gp`; `srd:chain-mail` com `strength: 13` e `stealth: true`.
  - *"arruma o que a fonte erra"*: sem `srd:acid` e sem moeda; `srd:rod` com 2 lb; `srd:arrow-bow` a 5 `cp`; `srd:blowgun` e `srd:net` sem `damage`; `srd:explorers-pack` a 10 `gp`.
  - *"todo item tem texto nos três idiomas"*, com os mesmos números, listas e negritos do inglês, e sem tabela nem título (as duas conferências de `spell-catalog.test.ts`).
- [x] **Passo 2:** `npx tsx --test server/test/item-catalog.test.ts`. Esperado: falha, `ITEM_CATALOG` não existe.
- [x] **Passo 3: gerador** `node scripts/srd51/items.mjs <pasta>`, com a saída e a lista de *Faltam* de `spells.mjs`: sai com erro se faltar nome, texto ou vocabulário, e se um arquivo de tradução citar item que não existe. Conferir *fonte × SRD* nos itens que só existem na Open5e (venenos e mercadorias).
- [x] **Passo 4: traduções:** 245 nomes em `item-names.mjs` (`chave|pt|es`) e os textos em lotes de uns 60. Ferramentas e instrumentos repetem o mesmo texto: escrever uma vez e apontar.
- [x] **Passo 5:** `ITEM_KINDS` e `WEAPON_PROPERTIES` entram em `SHARED_LISTS_NOT_IN_PALETTE` com o motivo `FILTER`; sem isso, `palette-options.test.ts` falha (B-101).
- [x] **Passo 6:** passam `item-catalog.test.ts` e `palette-options.test.ts`. **Mostrar ao Jorge uns 20 nomes e textos** antes de seguir.
- [x] **Passo 7:** commit `Itens comuns do SRD nos três idiomas (B-100)`.

**Mudou em relação ao plano (2026-12-28):**

- **79 itens ficam sem texto** (`ItemDetails.text` é opcional): a fonte só repetia o nome (*A dagger.*). Todo item de armadura, ferramenta e veneno tem texto.
- **Balas de funda entram como saco de 20** (4 cp, 1,5 lb): uma só custaria menos que 1 cp.
- **Animais e tecidos sem peso**, porque o SRD não dá. O id `essense-of-ether` foi corrigido para `essence-of-ether`.
- **Cajado é foco, não arma:** a fonte o liga ao bordão.
- **Basta `items.json`:** ele já traz dano e CA de cada item. Os outros dois arquivos não são usados.
- **Conferido com a 5e-database** em 204 itens: preço, peso, dano, CA, força mínima e furtividade batem, fora as diferenças de unidade.

### Tarefa 3: pedir e copiar para a ficha

**Files:**
- Modify: `shared/src/catalog.ts`, `shared/src/events.ts`, `server/src/actions/sheet.ts`, `server/src/app.ts`, `client/src/i18n/serverText.ts`
- Test: `server/test/item-catalog.test.ts`

**Interfaces — Consumes:** Tarefas 1 e 2; `langOf` de `server/src/actions/catalog.ts`. **Produces:**

```ts
export function itemFromEntry(entry: ItemEntry, lang: CatalogLang): Omit<InventoryItem, "id" | "qty">;
"item:addFromCatalog": { id: string; entryId: string; lang: CatalogLang; qty: number; bonus?: number | null; damage?: string };
"catalog:items": (ack: (res: { ok: true; items: ItemEntry[] } | ActionFailure) => void) => void;
"catalog:item": (id: string, ack: (res: { ok: true; details: ItemDetails | null } | ActionFailure) => void) => void;
```

**Regras:** `damage` ausente = o do catálogo; `""` = sem dano. A quantidade vai de 1 a `LIMITS.itemQty`. Soma na linha que já existe só se tudo, fora `id`, `qty` e `wielded`, for igual à cópia que seria criada; senão, linha nova. Permissão por `editable`, como em `item:upsert`.

- [x] **Passo 1: testes que falham:**
  - *"jogador lê a lista e o texto; quem não entrou, não"*: 245 itens; `catalog:item` de id desconhecido dá `details: null`; sem entrar, `ok: false` nos dois.
  - *"copia no idioma pedido"*: `srd:greatsword` em `es` tem nome em espanhol, `2d6`, `corte`, 6 lb, 50 `gp`, `source`, sem `bonus`; `srd:shield` tem `ac: "+2"`; depois de `item:wield`, a espada está empunhada.
  - *"bônus e dano são os da pessoa"*: `bonus: 7, damage: "2d6+4"` entram; `damage: ""` fica sem dano; `damage: "abc"` é recusado e nada entra.
  - *"repetir soma; cópia editada ou em outro idioma, não"*: duas vezes `srd:dagger` = uma linha com `qty` 2; depois de mudar a nota, a terceira cria linha nova; em `en`, outra.
  - *"limites"*: com 100 itens, item novo é recusado (`Limite de {n} itens.`), e somar no que já existe funciona; passar de 9999 é recusado sem mudar a quantidade.
  - *"a cópia é independente"*: mudar nome e preço na ficha guarda a `source` e não muda `catalogItem("srd:dagger")`.
  - *"só o dono e o mestre"*: outro jogador é recusado; o mestre consegue; o outro jogador não recebe o inventário no estado.
- [x] **Passo 2:** `npx tsx --test server/test/item-catalog.test.ts`. Esperado: falham os testes da mesa.
- [x] **Passo 3: implementar.** Recusas novas: `"Esse item não está no catálogo."` e `"Quantidade demais: o limite é {n}."`, traduzidas. Os pedidos seguem `catalog:spells` e `catalog:spell` em `app.ts`.
- [x] **Passo 4:** passam `item-catalog.test.ts`, `sheet.test.ts`, `server-text.test.ts` e `command-palette.test.ts` (ele lista as ações do jogo: `item:addFromCatalog` entra ao lado de `item:upsert` em `commandList.ts`).
- [x] **Passo 5:** commit `Copiar item do catálogo para a ficha (B-100)`.

### Tarefa 4: fechar a fase

- [ ] `npm run format`, `npm run typecheck`, `npm test` em partes paralelas e `npm run build` (anotar quanto o `dist/server.cjs` cresceu).
- [ ] Regressão: ficha com itens de um arquivo salvo na 2.24 abre igual; baú, item de cura e arma empunhada seguem como antes.
- [ ] `docs/design/catalogo-itens.md` (fase 1 feita, com o comando do gerador), *Notas* do B-100 e `docs/arquitetura.md`. **Sem linha no CHANGELOG:** nada aparece para o usuário até a fase 2.
- [ ] Commit `Fase 1 do catálogo de itens fechada (B-100)` e parar para o Jorge validar.
