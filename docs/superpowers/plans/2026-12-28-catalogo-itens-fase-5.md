# Catálogo de itens, fase 5 (Não identificado): plano de implementação

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** o mestre põe num baú um item *Não identificado* e escreve o que se vê (*Espada com runas*); o jogador só recebe isso, no baú e na ficha, até o mestre clicar em *Identificar*.

**Architecture:** o item guarda nos campos de sempre o que o jogador vê, e os dados reais num campo à parte, `secret`. Quem já lê `name` (log, disputa do loot, resumo da sessão, Ctrl+K, rolagem) mostra a aparência sem mudar nada, e o servidor só precisa tirar um campo do que manda ao jogador. *Identificar* troca a aparência pelo que está em `secret`.

**Tech Stack:** TypeScript, Socket.IO, React, Mantine, `node:test`.

**Spec:** [docs/design/catalogo-itens.md](../../design/catalogo-itens.md), item 3 de *Decidido com o dono* e fase 5.

## Global Constraints

- O jogador não recebe nome, texto, origem, dano, CA, peso nem preço reais, **nem o aviso de que há algo escondido**, em nenhum evento do servidor. Permissão e filtro no servidor, nunca só na tela.
- Só o mestre marca e identifica. O app não confere nada além disso (ADR-06).
- Fichas, baús e sessões salvas até hoje abrem iguais. Item sem a marca se comporta como agora.
- Textos novos nos três idiomas, inclusive os do servidor (`client/src/i18n/serverText.ts`; skill `acao-nova`). Sem "D&D" em texto de tela.
- Só componentes do Mantine e ícones Tabler (skill `interface`). Sem `any` nem cast forçado; nomes com significado; comentários em português.
- Commits na branch `feat/catalogos-sistema`, com format, typecheck e testes verdes. Push e PR são do Jorge.

## Review Focus

1. **O jogador baixa a própria ficha e importa de volta:** a conferência não pode dizer *diferente* por causa do segredo (isso o entregaria), e substituir não pode apagá-lo (Tarefa 1).
2. **O jogador mexe no item antes de identificar** (quantidade, observação, bônus, empunhar): o segredo continua lá, e o que ele escreveu não se perde ao identificar (Tarefa 1).
3. **Dois itens com a mesma aparência e segredos diferentes:** não se juntam, na ficha nem no baú, senão um dos dois some (Tarefa 1).
4. **Reabrir o editor de um baú com item não identificado e salvar sem mexer:** nada muda, e os dados reais não viram a aparência (Tarefa 2).
5. **O mestre em *Ver como jogador*:** vê só a aparência, sem o botão *Identificar* (Tarefa 1, pelo `view:preview`).

## Por onde o item sai do servidor (conferido em 2026-12-28)

| Caminho | Hoje | Com `secret` |
|---|---|---|
| Ficha do dono (`allyFor`, `view.ts`) | inventário inteiro | **tirar `secret` de cada item** |
| Baú aberto (`chestsFor`, `view.ts`) | loot inteiro | **tirar `secret` de cada entrada** |
| Ficha em arquivo (`sheets:check`, `sheets:import`) | compara e devolve a ficha da mesa | **`characterSheet` sem `secret` para o jogador; o segredo volta pelo id do item** |
| Log *levou…*, resultado da disputa, momentos do resumo | usam `name` | já mostram a aparência |
| Rolagem de ataque e de cura, mensagens de recusa | usam `name`, `damage` | já mostram a aparência |
| Ficha de outros jogadores, telão, foto do assistente de IA | sem inventário e sem loot | nada muda |
| Arquivo de sessão, cenas e conjuntos | só o mestre | guardam o segredo |

## Muda em relação ao desenho (para o Jorge aprovar)

- **O jogador não é avisado de que o item está sem identificar.** Se a aparência é *Anel de prata*, um aviso já entregaria que há algo ali. Quem quiser avisar escreve na aparência: *Anel de prata (algo mágico)*.
- **Arma não identificada chega sem dado.** O dano real entregaria o +2. O jogador pode digitar 1d8 na ficha enquanto isso. A poção de cura não identificada também não tem *Usar*.
- **Ao identificar, só o mestre e o dono do personagem recebem o aviso no log**, porque a ficha é particular.
- **Serve para qualquer item do baú**, não só os mágicos do catálogo. Moedas ficam fora.
- **A marca se põe no baú.** Na ficha só dá para *Identificar*, e identificar não tem volta. Esconder um item que o jogador já viu não faz sentido.
- **O arquivo de ficha baixado pelo jogador não leva o segredo.** Levado para outra mesa, o item é só o que se via. O baixado pelo mestre leva.

## Arquivos

| Arquivo | O que muda |
|---|---|
| `shared/src/types.ts` | `ItemSecret`; `secret` em `InventoryItem` e no `LootEntry` do tipo `item`. |
| `shared/src/catalog.ts` | `sameItemFields` compara o segredo. |
| `shared/src/sheetFile.ts` | `characterSheet` do jogador sai sem segredo. |
| `shared/src/events.ts` | Ação `item:identify`. |
| `server/src/actions/sheet.ts` | `secretOf` (validação) e `item:identify`. |
| `server/src/actions/chests.ts`, `server/src/session-file.ts` | Leem e guardam `secret`. |
| `server/src/actions/sheetFiles.ts` | Devolve o segredo ao substituir a ficha. |
| `server/src/view.ts` | Tira `secret` do que vai ao jogador. |
| `client/src/lootRows.ts` | A linha do editor sabe a aparência. |
| `client/src/map/MapChests.tsx` | *Não identificado* e *O que os jogadores veem*. |
| `client/src/components/LootWindow.tsx`, `SheetTabs.tsx`, `client/src/itemFacts.ts` | O mestre lê o que o item é; botão *Identificar*. |
| `server/test/unidentified-items.test.ts` (novo) | O segredo não sai, de ponta a ponta. |

---

### Tarefa 1: segredo no servidor

**Files:**
- Modify: `shared/src/types.ts`, `shared/src/catalog.ts`, `shared/src/sheetFile.ts`, `shared/src/events.ts`, `server/src/actions/sheet.ts`, `server/src/actions/chests.ts`, `server/src/actions/sheetFiles.ts`, `server/src/session-file.ts`, `server/src/view.ts`, `client/src/i18n/serverText.ts`
- Test: `server/test/unidentified-items.test.ts` (novo), `server/test/sheet-files.test.ts`, `server/test/session-file.test.ts`

**Interfaces:**
- Consumes: `sourceOf`, `itemInfoOf`, `damageOf`, `elementOf` (`sheet.ts`); `logOnlyFor(store, players, template, templateForThem, params)` (`dice.ts`).
- Produces:

```ts
// shared/src/types.ts
/** O que o item é de verdade, enquanto não foi identificado (B-100): só o mestre recebe. */
export type ItemSecret = Omit<InventoryItem, "id" | "qty" | "wielded" | "secret">;
// InventoryItem e LootEntry (kind "item"): secret?: ItemSecret
// O loot não identificado é sempre "item": "weapon" já diria que é arma.

// shared/src/events.ts
"item:identify": { id: string; itemId: string };

// server/src/actions/sheet.ts
export function secretOf(raw: unknown): Pick<InventoryItem, "secret">; // ausente → {}
```

- [x] **Teste que falha, de ponta a ponta** (`unidentified-items.test.ts`): mestre e dois jogadores com `onAny` guardando **tudo** o que cada jogador recebe, e as respostas das ações dele. Baú com aparência *Espada com runas* e segredo com valores que não aparecem em mais lugar nenhum: nome *Lâmina Zurzal*, observação *Zurzalina*, origem `srd:weapon-plus/2/longsword`, dano `7d7+7`, CA *Zurz 19*, peso 77,7, preço 7.777. Abrir, disputar com *Quero*, levar, mudar a quantidade, empunhar com 1d8, rolar, baixar e conferir a ficha.
  - No JSON do que os jogadores receberam não há nenhum desses valores nem a palavra `secret`.
  - O mestre recebe tudo em `chests[].loot[].secret` e em `inventory[].secret`.
  - `view:preview` do mestre: igual ao jogador.
- [x] **Testes que falham, por regra:**
  - `chest:update` com segredo sem nome recusa com *Informe o nome do item.*; com aparência vazia também; nos dois, o baú não muda;
  - `sameItemFields`: mesma aparência com segredos diferentes, ou um com e outro sem, é `false`; segredos iguais, `true`;
  - `item:upsert` do jogador: `secret` no pedido é ignorado; o que o item já tinha continua depois de mudar nome, quantidade e observação;
  - `item:addFromCatalog` do mesmo item real não soma na linha não identificada;
  - `item:identify`: jogador recusado com a mensagem comum de só mestre; item sem segredo recusa com *Esse item já está identificado.*; id e quantidade ficam;
  - identificar junta o que o jogador escreveu: observação real e a dele separadas por ` · ` (até `LIMITS.spellNote`); o bônus dele fica se o real tem dano e não tem bônus; o resto vem do segredo; `wielded` só fica se o resultado ainda é arma;
  - o aviso *Identificado: {seen} é {real}.* chega ao mestre e ao dono, e não ao outro jogador; personagem sem dono: só ao mestre;
  - ficha em arquivo, pelo jogador: baixar e conferir sem mudar nada dá `same`; mudar a vida e substituir mantém o segredo do item de mesmo id (só no primeiro, se o arquivo repetir o id); arquivo com `secret` escrito à mão entra sem ele; *Voltar ficha anterior* do mestre devolve o segredo;
  - ficha em arquivo, pelo mestre: o arquivo dele leva e traz o segredo; substituir pelo arquivo do jogador mantém o que estava na mesa;
  - arquivo de sessão, cena em arquivo e conjunto: salvar e abrir devolve o segredo igual no baú e na ficha; sessão antiga abre igual.
- [x] Rodar: `npx tsx --test server/test/unidentified-items.test.ts`. Esperado: falha por `secret` ausente e ação desconhecida.
- [x] Implementar. Pontos que os testes não decidem:
  - `view.ts`: uma função só, `withoutSecret`, usada em `allyFor` (dono) e em `chestsFor` (jogador). O item é copiado sem o campo; o estado do servidor não muda.
  - `characterSheet(c, notes)`: o segundo parâmetro passa a se chamar `gmData` e cobre as notas do mestre e os segredos.
  - `replaceSheet`: devolve o segredo por id de item nas importações, do jogador e do mestre. O *Voltar ficha anterior* usa a ficha guardada como está.
  - `SAME_FIELD` continua cobrando todo campo novo pelo tipo, também dentro do segredo.
- [x] Rodar os testes novos e a suíte. Esperado: tudo passa.
- [x] **Prova do filtro:** tirar `withoutSecret` de cada um dos dois lugares, um por vez, e ver o teste de ponta a ponta falhar. Desfazer.
- [x] Commit `Item não identificado no servidor (B-100)` e parar.

**Como ficou (2026-12-28):**
- O dono aprovou as seis diferenças em relação ao desenho.
- `withoutSecret` em `view.ts` (ficha e baú) e `characterSheet(c, false)` são as três travas. Desligando cada uma, `unidentified-items.test.ts` acusa o vazamento.
- No baú, o servidor só aceita nome e quantidade como aparência, mesmo que a tela mande tipo, números ou origem junto.
- O aviso ficou *Identificado: Espada com runas é Espada Longa +2.*, sem depender do gênero do nome; o do mestre diz de quem é a ficha.
- **Achado no caminho e corrigido:** `sameSheet` comparava o JSON na ordem dos campos, e item vindo do baú ou do catálogo tem outra ordem. A ficha recém-baixada aparecia como diferente, sem diferença nenhuma.
- **Até a Tarefa 2:** o editor do baú ainda não conhece `secret` e o perderia ao salvar. Nenhuma tela cria um, então nada se perde hoje.

### Tarefa 2: editor do baú, loot e ficha

**Files:**
- Modify: `client/src/lootRows.ts`, `client/src/map/MapChests.tsx`, `client/src/components/LootWindow.tsx`, `client/src/components/SheetTabs.tsx`, `client/src/itemFacts.ts`, `client/src/i18n/pt-BR.ts`, `en.ts`, `es.ts`
- Test: `server/test/loot-rows.test.ts`, `server/test/item-search.test.ts` (`itemLabel`)

**Interfaces:**
- Consumes: `ItemSecret`, `item:identify` (Tarefa 1).
- Produces: `ItemRow.appearance: string | null` (`null` = identificado). Nos outros campos da linha ficam sempre os dados **reais**, para o mestre editar como hoje.

```
 ARMA                                            ✕
 Nome [Espada Longa +2      ]  Qtd. [1]
 Bônus [  ]  Dano [1d8+2]
 ☑ Não identificado
 O que os jogadores veem [Espada com runas      ]
 Só isso aparece para eles, até você identificar na ficha.
```

- [x] **Testes que falham** (`loot-rows.test.ts`):
  - `fromRows` com aparência manda `{ kind: "item", name: aparência, qty, secret: {dados reais} }`; `toRows` devolve a mesma linha, com o tipo certo (arma se o segredo tem bônus ou dano);
  - ida e volta sem mexer é idêntica, para arma, item, poção de cura e item do catálogo com CA, peso e preço;
  - desmarcar volta ao loot comum, sem `secret`;
  - `mergeLoot`: *Do catálogo* não soma numa linha não identificada; duas linhas iguais em tudo, inclusive na aparência, somam;
  - `itemLabel` com segredo termina em ` (é: Espada Longa +2)`, para a comparação de fichas do mestre não mostrar duas linhas iguais como diferentes.
- [x] Implementar `lootRows.ts` e `itemFacts.ts`; rodar os testes. Esperado: passam.
- [x] **Editor do baú:** `Checkbox` *Não identificado* em item e arma; marcado, aparece *O que os jogadores veem*, obrigatório, com exemplo *Espada com runas*. A linha marcada mostra um selo no título.
- [x] **Janela do loot e ficha, para o mestre:** embaixo da aparência, *É: Espada Longa +2 · 1d8+2*. Na ficha, o nome real abre o texto do catálogo se tiver origem, e há o botão *Identificar*, com confirmação (`confirmAction`), porque não tem volta. A tela decide pela presença de `secret`, que o jogador nunca recebe.
- [x] Conferir em tela, no build de produção, com fotos: mestre marca e salva, reabre e salva sem mexer; jogador no celular vê e leva *Espada com runas*; mestre identifica, e a ficha do jogador troca na hora, com o aviso. *Ver como jogador*. Editor em 1024 × 640, nos três idiomas.
- [x] Commit `Não identificado no baú, no loot e na ficha (B-100)` e **parar** para o Jorge aprovar as fotos.

**Como ficou (2026-12-28), esperando o dono aprovar as fotos:**
- Conferido no build de produção: mestre em 1024 × 640 (pt, en, es) e jogadora no celular, do baú à identificação. Uma segunda jogadora, ouvindo tudo o que recebe enquanto o mestre identificava, não recebeu o nome real.
- **Mudou ao ver na tela:** a lista de loot é baixa, e o campo *O que os jogadores veem* nascia fora da vista. Agora marcar leva o foco até ele, e salvar em branco também, com o erro em cima do campo (*Escreva o que os jogadores veem.*).
- *Ver como jogador* só troca o mapa: ficha e loot abertos pelo mestre continuam os dele, com o nome real, como já era com o resto da ficha. O estado de `view:preview` sai sem o segredo (Tarefa 1).
- `item:identify` entrou no `covers` do comando da ficha no Ctrl+K, junto das outras ações de item.

### Tarefa 3: fechamento

**Files:**
- Modify: `CHANGELOG.md`, `README.md`, `SPEC.md`, `docs/testes/2.25.md`, `docs/arquitetura.md`, `docs/design/catalogo-itens.md`, `docs/backlog.md`

- [ ] Tirar dos documentos o aviso da fase 4 de que o jogador vê o nome verdadeiro e de que é preciso escrever o item à mão (CHANGELOG, README, SPEC, roteiro, desenho e *Notas* do B-100).
- [ ] Escrever o que entrou, com as diferenças aprovadas acima. No `CLAUDE.md`, **propor** ao Jorge a linha do filtro por papel (segredo do item), sem mudar o arquivo.
- [ ] Regressão: item comum do catálogo do baú à ficha, *Armas dos abatidos*, tabela de loot no baú, poção de cura identificada (*Usar*), sessões da 2.24 e da fase 4, comparação e importação de fichas.
- [ ] Fechar: format, typecheck, suíte em partes paralelas e build.
- [ ] Commit `Fase 5 do catálogo de itens fechada (B-100)` e parar. O B-100 fica pronto para sair na 2.25.
