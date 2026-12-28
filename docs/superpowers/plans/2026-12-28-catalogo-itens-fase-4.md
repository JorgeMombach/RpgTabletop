# Catálogo de itens, fase 4 (itens mágicos): plano de implementação

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** os 240 itens mágicos do SRD 5.1 no catálogo, em português, inglês e espanhol, com raridade e escolha da versão (*Espada Longa +2*, *Poção de Cura Maior*), para a ficha e para o baú.

**Architecture:** cada título do SRD é um item do catálogo. O que muda de uma versão para outra (arma ou armadura base, +N, raridade, dado de cura) vira uma escolha, e a versão escolhida é calculada a partir do item comum, por uma função única em `shared/`, usada no servidor e na janela. A versão tem id próprio (`srd:weapon-plus/2/longsword`), que viaja no `entryId` e na `source` de hoje: nenhuma ação nem pedido novo.

**Tech Stack:** TypeScript, React, Mantine, `node:test`; gerador em Node (`scripts/srd51/`).

**Spec:** [docs/design/catalogo-itens.md](../../design/catalogo-itens.md)

## Global Constraints

- O app não soma CA, peso nem preço, não calcula o bônus de ataque, não confere sintonização e não gasta carga (ADR-06). Da arma +N, só o dano já vem com o +N.
- Os 245 itens comuns não mudam: mesmos ids, nomes e números. Fichas, baús e sessões salvas abrem iguais.
- Nada em inglês sem querer: o gerador para se faltar nome ou texto. Só entre as Tarefas 1 e 4 aceita faltas, com `--rascunho`. **Nesse intervalo a branch não pode ser lançada.**
- Textos sob CC BY 4.0, gerados por `node scripts/srd51/items.mjs <pasta>`; nunca editar os arquivos gerados.
- Sem "D&D" em texto de tela; lb e ft nos três idiomas; nomes com até 60 letras (`LIMITS.spellName`) e ids com até 64.
- Só componentes do Mantine e ícones Tabler (skill `interface`). Sem `any` nem cast forçado; nomes com significado; comentários em português.
- Commits na branch `feat/catalogos-sistema`, com format, typecheck e testes verdes. Push e PR são do Jorge.

## Review Focus

1. **Clicar no nome de uma *Espada Longa +2* na ficha:** abre *Arma +1, +2 ou +3* já nessa versão, não na primeira nem em "item desconhecido" (Tarefa 2).
2. **Versão sem dado para rolar** (*Zarabatana +1*, *Rede +1*): entra sem dano, e não com "1+1"; na versátil, uma e duas mãos levam o +N (Tarefa 1).
3. **Pedir o grupo sem escolher a versão** (`srd:weapon-plus`) ou com uma que não existe (`srd:flame-tongue/net`): recusa com mensagem, sem item pela metade (Tarefa 1).
4. **Poção de cura posta num baú:** não pode aparecer como *Arma*, e na ficha de quem leva o botão *Usar* rola a cura (Tarefa 2).
5. **Buscar *espada longa*:** a comum vem primeiro; as mágicas que a têm como versão aparecem uma vez cada, no grupo delas (Tarefa 2).

## O que a fonte tem (conferido em 2026-12-28)

As 499 linhas da Open5e foram comparadas com a 5e-database e com uma transcrição do SRD 5.1, que tem **240 títulos** de item mágico (cerca de 180 mil caracteres por idioma).

- **Faltam na Open5e:** *Armadura +N*, *Escudo +N*, *Munição +N*, *Machado do Berserker* e a *Pedra Ioun de Fortitude*.
- **Base errada:** nas espadas mágicas de "qualquer espada" falta a cimitarra; *Espada Afiada* traz a espada curta, que não causa corte.
- **Texto errado:** *Bola de Cristal* cortada; *Asas de Voo* com o capítulo de itens conscientes colado no fim; *Varinha Maravilhosa* com dez mil espaços; o texto da arma +N não diz qual raridade é qual.
- **29 textos têm tabela**, que o leitor do app não desenha.

## Muda em relação ao desenho (para o Jorge aprovar)

- **Uma linha por título do SRD, 240 no total.** As 14 pedras Ioun, as 9 estatuetas e as 4 bolas de cristal também ficam juntas, cada uma com a sua versão, porque no livro são um item só.
- **Só vira versão o que muda nome *e* número ou raridade.** O que é só um tipo fica no texto, e quem quiser anota: cor da *Cota de Escamas de Dragão*, tipo de resistência do anel, da poção e da armadura, elemento da gema, tamanho do tapete, golem do manual.
- **Tabelas viram listas** (*01–05: …*), como nas magias.
- **Dano extra fica no texto:** *Língua de Fogo* entra com o dano da espada; os 2d6 de fogo dependem de ela estar acesa.
- **A raridade não vai para a ficha nem para o baú:** aparece no catálogo, que abre pelo nome do item.
- **Poção de cura no baú aparece como *Cura*, não *Arma*.** Hoje, tudo que tem dado é chamado de arma ali.
- **Sem preço nos mágicos:** o SRD não dá nenhum, menos a *Poção de Cura* comum (50 PO).

## Arquivos

| Arquivo | Papel |
|---|---|
| `shared/src/catalog.ts` | Tipos do item mágico e das versões. |
| `shared/src/itemVersions.ts` (novo) | Versão escolhida → item pronto; id do grupo; lista de versões. |
| `scripts/srd51/magic-source.mjs`, `magic-names.mjs` (novos) | Bases e versões pelo SRD, correções, textos que faltam; nomes. |
| `scripts/srd51/items/magic-*.mjs` (novos) | Textos traduzidos, em lotes. |
| `scripts/srd51/items.mjs` | Gera também os mágicos, em arquivos próprios. |
| `server/src/catalog/srd51.ts`, `srd51-magic-items.ts`, `srd51-magic-item-details.ts` | Lista e textos (os dois últimos, gerados). |
| `client/src/itemSearch.ts`, `client/src/itemFacts.ts` | Raridade no filtro, busca pelas versões, contagem por grupo. |
| `client/src/components/ItemCatalogWindow.tsx`, `ChestCatalog.tsx` | Filtro *Raridade* e escolha da versão. |
| `client/src/map/MapChests.tsx`, `client/src/components/LootWindow.tsx` | *Cura* no lugar de *Arma*. |

---

### Tarefa 1: versões, números e nomes dos 240, com amostra de textos

**Files:**
- Create: `shared/src/itemVersions.ts`, `scripts/srd51/magic-source.mjs`, `scripts/srd51/magic-names.mjs`, `scripts/srd51/items/magic-00.mjs`
- Modify: `shared/src/catalog.ts`, `shared/src/index.ts`, `scripts/srd51/items.mjs`, `server/src/catalog/srd51.ts`, `server/src/actions/sheet.ts`
- Test: `server/test/magic-items.test.ts` (novo), `server/test/item-catalog.test.ts`

**Interfaces — Produces:**

```ts
// catalog.ts
export const ITEM_KINDS = [/* os 7 de hoje */ "magic"] as const;
export const RARITIES = ["common", "uncommon", "rare", "veryRare", "legendary", "artifact"] as const;
export type Rarity = (typeof RARITIES)[number];
export const MAGIC_TYPES = ["weapon", "armor", "potion", "ring", "rod", "scroll", "staff", "wand", "wondrous"] as const;

/** Uma versão que não depende da base: +2, "Maior", "3º nível", "Agilidade". */
export interface ItemVariant {
  key: string;
  name: Tr;
  rarity?: Rarity;
  plus?: 1 | 2 | 3;
  damage?: string;
  weight?: number;
  price?: ItemPrice;
}
export interface MagicFacts {
  type: (typeof MAGIC_TYPES)[number];
  /** Ausente = depende da versão. */
  rarity?: Rarity;
  attunement?: true;
  /** Somado ao dano da base (Matadora de Gigantes +1, Vingadora Sagrada +3). */
  plus?: 1 | 2 | 3;
  /** Ids dos itens comuns que podem ser a base ("srd:longsword"). Uma só = sem escolha. */
  bases?: string[];
  variants?: ItemVariant[];
}
// ItemEntry ganha `magic?: MagicFacts`; ItemDetails ganha `attunement?: Tr` ("por um clérigo, druida ou paladino").

// itemVersions.ts
export interface VersionChoice { variant?: string; base?: string }
/** "srd:weapon-plus/2/longsword" → "srd:weapon-plus". Item sem versão devolve o próprio id. */
export function groupIdOf(id: string): string;
export function versionId(entry: ItemEntry, choice: VersionChoice): string;
/** Lê o id; escolha que falta ou não existe = undefined. */
export function choiceOf(entry: ItemEntry, id: string): VersionChoice | undefined;
/** O item pronto para copiar: nome, dano, CA e peso da versão. Sem versões, o próprio item. */
export function versionOf(entry: ItemEntry, choice: VersionChoice, common: (id: string) => ItemEntry | undefined): ItemEntry | undefined;
export function versionsOf(entry: ItemEntry, common: (id: string) => ItemEntry | undefined): ItemEntry[];
```

**Regras da versão:** com base e +N da variante, o nome é *Espada Longa +2*; com base e nome próprio, *Língua de Fogo (Espada Longa)*; com variante e sem base, o nome dela (*Poção de Cura Maior*). Uma base só não aparece no nome. Dano, duas mãos, tipo de dano, propriedades e peso vêm da base; +N soma no dado (`1d8` → `1d8+2`). Na CA, soma no primeiro número: *14 + DES (máx. 2)* → *15 + DES (máx. 2)*, *+2* → *+3*. O item mágico não herda o preço da base. *Armadura de Mitral* também perde a força mínima e a desvantagem em Furtividade.

**Bases, pelo SRD:** qualquer espada = grande, longa, rapieira, cimitarra e curta; que causa corte = grande, longa e cimitarra; qualquer machado = de batalha, grande e machadinha; qualquer arma = as 37; armadura média ou pesada, menos gibão de peles = 8; leve, média ou pesada = 12.

- [x] **Testes que falham**, em `magic-items.test.ts`:
  - 240 itens `magic`, ids e nomes únicos nos três idiomas também contra os 245 comuns; todo item tem raridade própria ou em todas as variantes;
  - `srd:weapon-plus/2/longsword`: *Espada Longa +2*, `1d8+2` (duas mãos `1d10+2`), corte, 3 lb, sem preço, raro; `.../1/blowgun` e `.../1/net`: sem dano;
  - `srd:armor-plus/1/half-plate`: CA *16 + DES (máx. 2)* e *16 + Dex (max 2)* em inglês; `srd:shield-plus/1`: *+3*;
  - `srd:giant-slayer/greataxe`: `1d12+1`; `srd:flame-tongue/scimitar` existe; `srd:sword-of-sharpness/shortsword`, não;
  - poções de cura: `2d4+2`, `4d4+4`, `8d4+8`, `10d4+20`, efeito `cura`, comum a muito rara; só a comum tem preço (50 PO) e peso (0,5 lb);
  - **todas** as versões, nos três idiomas: nome com até 60 letras, id com até 64, e nome, CA, peso e dano aceitos pela validação da ficha e por `parseLoot`, sem cortar nada;
  - `item:addFromCatalog`: põe a versão com `source` igual ao id dela; soma se repetir; *Espada Longa +1* não soma na comum; grupo sem versão recusa com *Escolha a versão do item.*; versão inexistente, com *Esse item não está no catálogo.*;
  - `catalog:item` com o id da versão devolve o texto do grupo; com versão inexistente, `null`;
  - sessão salva com um item de versão abre igual.
- [x] Rodar `npx tsx --test server/test/magic-items.test.ts`. Esperado: falha.
- [x] Implementar. O gerador lê também `magicitems.json` e confere que cada um dos 240 títulos tem linha em `magic-names.mjs`; as faltas da seção *O que a fonte tem* são corrigidas em `magic-source.mjs`. Conferir ali os números de cada `plus` com o texto em inglês ("gain a +3 bonus to attack and damage").
- [x] Traduzir a amostra (`magic-00.mjs`, 12 itens): *Arma +N*, *Armadura +N*, *Poção de Cura*, *Língua de Fogo*, *Vingadora Sagrada*, *Bolsa Devoradora*, *Manto Élfico*, *Anel de Proteção*, *Varinha de Bolas de Fogo*, *Pedra Ioun* (versões), *Machado do Berserker* (maldição) e *Baralho de Ilusões* (tabela). Termos iguais aos das magias.
- [x] Rodar o gerador com `--rascunho`: lista os 228 sem texto. Rodar os testes novos e `item-catalog.test.ts` (o total passa a 485; os 245 comuns continuam conferidos à parte).
- [x] Commit `Itens mágicos no catálogo: versões, nomes e amostra (B-100)`.
- [ ] **Parar:** o Jorge confere a tabela de nomes e os 12 textos antes do resto da tradução.

**Como ficou (2026-12-28):** a fonte dos mágicos é a transcrição do SRD (`srd-magic-items.json`), e não a `magicitems.json` da Open5e: os textos são iguais palavra por palavra, ela já traz os 240 títulos com tipo, raridade e sintonização, e só perdeu duas tabelas e colou dois trechos (corrigidos em `magic-source.mjs`). `MagicFacts` ganhou `lightArmor` (*Armadura de Mitral*). Nível de magia é *círculo* em português e *fiend* é *corruptor*, como nas magias.

### Tarefa 2: janela, baú e busca

**Files:**
- Modify: `client/src/itemSearch.ts`, `client/src/itemFacts.ts`, `client/src/components/{ItemCatalogWindow,ChestCatalog,LootWindow}.tsx`, `client/src/map/MapChests.tsx`, `client/src/palette/{gameNames,toolOptions}.ts`, `client/src/i18n/{pt-BR,en,es}.ts`
- Test: `server/test/item-search.test.ts`, `server/test/loot-rows.test.ts`, `server/test/command-palette.test.ts`

**Interfaces:**
- Consumes: `versionOf`, `versionsOf`, `choiceOf`, `versionId`, `groupIdOf`, `RARITIES` da Tarefa 1.
- Produces:

```ts
// itemSearch.ts
export interface ItemFilter { query: string; kind: ItemKind | null; rarity: Rarity | null }
/** Conta pelo grupo: duas versões da mesma arma mágica somam na linha dela. */
export function ownedQty(items: readonly Pick<InventoryItem, "source" | "qty">[] | undefined): ReadonlyMap<string, number>;

// itemFacts.ts: "Raro", ou "Incomum a muito raro" quando depende da versão
export function rarityText(entry: ItemEntry, t: Translate): string;
```

- [x] **Testes que falham:**
  - busca: *espada longa* devolve a comum em *Armas* e, em *Itens mágicos*, *Arma +1, +2 ou +3* e *Língua de Fogo* uma vez cada; *espada longa +2* acha *Arma +1, +2 ou +3*; *raro* no filtro devolve só mágicos, com os grupos em que alguma versão é rara;
  - `ownedQty` soma `srd:weapon-plus/1/dagger` e `srd:weapon-plus/2/dagger` em `srd:weapon-plus`; os comuns contam como hoje;
  - `rarityText` nos três idiomas, com raridade fixa e variada;
  - `lootFromEntry` com a versão *Poção de Cura Maior*: dado, efeito `cura`, peso e origem; levada do baú, `isHealingItem` é verdadeiro, *Usar* funciona e *Empunhar* recusa;
  - Ctrl+K: os 240 pelo nome do grupo e em inglês, sem as versões; *anel* não passa na frente de ferramenta.
- [x] Fotos de antes: lista e item aberto, no computador e em 375 px.
- [x] Janela: filtro *Raridade* ao lado do *Tipo* (escolher uma mostra só mágicos). Linha da lista com a raridade à direita. No item: *Anel · Raro · Exige sintonização (por um druida)*.
- [x] Escolha da versão acima da quantidade: +1/+2/+3 em `SegmentedControl`; base e demais variantes em `Select` com busca. Começa na primeira, ou na que está na ficha quando se chega pelo nome. Dano, CA, peso, raridade e o nome no botão acompanham.
- [x] Na arma com +N, a dica: *Some +2 ao bônus de ataque do personagem.* O campo de bônus continua vazio.
- [x] Baú: *Cura* no título da linha e na janela do loot quando `isHealingItem`, sem o campo de bônus; o rótulo *Dano* vira *Cura* também no catálogo.
- [x] Conferir na tela, com fotos de depois: mestre põe *Espada Longa +2* e *Poção de Cura Maior* num baú; o jogador, no celular, leva, abre o texto pelo nome (na versão certa) e usa a poção. Janela em 1024 × 640, nos três idiomas.
- [x] Commit `Versões e raridade no catálogo de itens (B-100)` e **parar** para o Jorge aprovar as fotos.

**Como ficou (2026-12-28), além do plano:**
- O item mágico abre já na versão que a busca achou (*espada longa +2* abre a *Espada Longa +2*), e não na primeira (`searchedChoice`).
- Na lista, as versões somam na linha do item; no item aberto, *Na ficha* e *No baú* contam só a versão escolhida (`qtyOf`).
- Escolher uma raridade solta o tipo comum, e escolher um tipo comum solta a raridade, para a lista não ficar vazia.
- Nome comprido na lista quebra em duas linhas em vez de ser cortado (vale também para as magias).
- No editor do baú, uma cura que já tinha bônus de ataque continua mostrando o campo, para dar para apagar.

### Tarefa 3: tradução, primeira metade

**Files:**
- Create: `scripts/srd51/items/magic-01.mjs` a `magic-03.mjs`
- Test: `server/test/magic-items.test.ts`

Pode ir para uma sessão com modelo mais barato: a amostra aprovada na Tarefa 1 dá o tom e os termos.

- [x] **Teste:** estender aos mágicos a conferência que já existe nos comuns, para todo texto presente: mesmos números e dados, mesmos itens de lista e negritos do inglês nos três idiomas; negritos fechados; nenhum `|` de tabela; nenhum "ver capítulo". Nome de magia citado é o do catálogo de magias naquele idioma.
- [x] Traduzir em lotes de uns 30 mil caracteres em inglês, por ordem alfabética do original, até *Marvelous Pigments* (metade do texto). Rodar o gerador com `--rascunho` e o teste a cada lote; um commit por lote (`Textos dos itens mágicos, lote N (B-100)`).
- [x] **Parar**, com cinco textos sorteados dos lotes para o Jorge ler.

**Como ficou (2026-12-28):**
- Três lotes, `magic-01.mjs` a `magic-03.mjs`, com 105 textos. Com os 12 da amostra, são 117 dos 240; faltam 123.
- Trechos quebrados na transcrição em inglês foram corrigidos em `magic-source.mjs`: frase partida no meio (*Elmo do Teletransporte*, *Fortaleza Instantânea*), hífen solto (*20-foot- wide*) e o resultado 71–80 da *Bolsa de Feijões*, que estava colado no 61–70.
- O teste confere também o nome das magias citadas, "capítulo", inglês que sobrou e se a primeira metade está completa. Na Tarefa 4, trocar esse último pela conferência dos 240.
- Termos fixados: *restrained* = contido (es *apresado*), *Dash* = ação Disparada (es *acción de Correr*), *lightning* = elétrico (es *relámpago*), *thunder* = trovejante (es *trueno*), *bludgeoning* = concussão (es *contundente*), XP em espanhol = PX.
- Os dois arquivos gerados dos mágicos entraram no `.prettierignore`, como os outros gerados.

### Tarefa 4: tradução, segunda metade, e fechamento

**Files:**
- Create: `scripts/srd51/items/magic-04.mjs` a `magic-07.mjs`
- Modify: `scripts/srd51/items.mjs` (sai o `--rascunho`), `CHANGELOG.md`, `README.md`, `SPEC.md`, `docs/testes/2.25.md`, `docs/arquitetura.md`, `docs/design/catalogo-itens.md`, `docs/backlog.md`
- Test: `server/test/magic-items.test.ts`

- [x] Traduzir o resto (de *Medallion of Thoughts* em diante), do mesmo jeito.
- [x] **Teste:** os 240 têm texto nos três idiomas. Tirar o `--rascunho`: o gerador volta a parar em qualquer falta.
- [x] Medir o tamanho de `dist/server.cjs` e da lista enviada por `catalog:items`, antes e depois, e anotar nas *Notas*. Abrir a janela e rolar a lista inteira no app de produção, sem engasgo visível.
- [x] Regressão: ficha e baú com itens comuns, sessão salva na 2.24 e na fase 3, Ctrl+K, comparação de fichas.
- [x] Documentação: CHANGELOG, README, SPEC, roteiro da 2.25, arquitetura, desenho (fase 4 feita) e *Notas* do B-100, com o aviso de que o jogador vê o nome do item mágico no baú até a fase 5.
- [x] Fechar: format, typecheck, suíte em partes paralelas e build.
- [x] Commit `Itens mágicos traduzidos e fase 4 fechada (B-100)` e parar para o Jorge validar. **Daqui já dá para lançar.**

**Como ficou (2026-12-28):**
- Quatro lotes, `magic-04.mjs` a `magic-07.mjs`, com 123 textos. São os 240.
- Mais trechos da fonte em inglês corrigidos em `magic-source.mjs`: linhas coladas na *Varinha Maravilhosa* e no *Robe dos Itens Úteis*, a faixa 86–00 da *Esfera da Aniquilação* e frases com palavra faltando.
- Prova de que o gerador para: com um texto tirado de propósito, saiu com erro e disse qual faltava.
- No app de produção, os 485 itens foram abertos um a um em português e em espanhol: nenhum com marcação solta, idioma trocado ou texto mais largo que a janela.
- Sessões salvas pelo código da 2.24 e pelo da fase 3 abrem com itens, moedas e baús iguais. A comparação de edições (CA, peso, preço) é coberta por `edit-merge.test.ts`.
- Medidas de tamanho e de rolagem nas *Notas* do B-100.
