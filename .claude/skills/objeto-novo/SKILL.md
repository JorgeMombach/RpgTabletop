---
name: objeto-novo
description: Padrão de qualidade e receita para desenhar objetos do mapa do Jamal's Tabletop (formas GLSL dos props) - régua com os objetos do app, checklist antes de mostrar ao dono, ajudantes (take, takeRound, LEAN, postAt, uprightBar, vesselAt), acabamento assado, texturas de foto e armadilhas. Use antes de criar, refazer ou polir qualquer objeto do mapa, ou a página de teste de objetos.
---

# Objeto novo (ou refeito)

Versão para pessoas: seção *Padrão de desenho (a régua)* em `docs/design/objetos.md`. Origem: B-28 (2026-12-13). O dono reprovou 9 de 12 objetos ("totalmente 2D", "feito no Paint", "não dá pra entender sem o nome") porque foram mostrados sem comparar com o app. **Regra dura: nada vai para o dono sem passar no checklist abaixo, lado a lado com a régua.**

Carregue também `teste-visual` (página e navegador) e, ao integrar, `desempenho`.

## Arquivos

| O quê | Onde |
|---|---|
| Página modelo (copiar para lote novo) | `docs/design/objetos-2-18-teste.html` (`?lote=a\|b`, `?ref=0` esconde a régua) |
| Formas novas (GLSL em template string, igual ao que vai para o app) | `docs/design/objetos-2-18-glsl.js`: `PAINT`, `HELPERS`, `SHAPES`/`SHAPES_B`, `SHAPE_CALL` |
| Régua (formas do app copiadas) | `docs/design/objetos-referencia-glsl.js`, gerado por `node docs/design/objetos-referencia-gerar.cjs` (rodar de novo se o app mudar) |
| Texturas de foto CC0 (ambientCG, 512 px, `_cor.jpg` + `_relevo.jpg`) | `client/public/objetos/` + `LICENCA.txt`; servidas pela página via `scripts/paginas.mjs` |
| Formas e desenho no app | `client/src/map/props/propShapes.ts` (tipos de antes), `propShader.ts` (`SHAPE_CALL`, `LOT_A`/`LOT_B`, `STANDING`, `grainMode`, preparo `propBakeFragment`, `PROP_DRAW_FRAGMENT`, `PROP_HEIGHT_FRAGMENT`) |
| Formas da 2.18 no app (gerado, não editar à mão) | `client/src/map/props/propShapesNew.ts`, por `node docs/design/objetos-2-18-gerar.cjs` (copia `HELPERS`/`SHAPES`/`SHAPES_B` da página e troca o LEAN fixo por `uLeanVec`) |
| Atlas, giro e linhas | `propLayout.ts` (`PROP_EXTENT`, `PROP_CAST`, `UPRIGHT_KINDS`, `propSlotKey`, `leanVector`, `propRow`), `propPass.ts` (preparo por quadro, `FLOATING_KINDS` na água) |
| Servir as páginas | `npm run paginas` → `http://127.0.0.1:5197/` |

## Levar um tipo novo para o app (checklist)

1. `PROP_KINDS` (sempre **no fim**: o índice vai no desenho) e `PROP_DEFAULTS` em `shared/src/types.ts`; teste em `server/test/props.test.ts` (falha antes).
2. Tabelas `Record<PropKind, …>` (o typecheck aponta todas): `PROP_EXTENT`/`PROP_CAST` (`propLayout.ts`), `ROOM` (`map/scatter.ts`), marcador sem WebGL 2 (`marker` em `map/propArt.ts`), `PROP_LABEL` (`map/MapProps.tsx`), nome em `i18n/pt-BR.ts`, `en.ts`, `es.ts`.
3. Forma: na página (`SHAPES*` + `SHAPE_CALL`), gerar `propShapesNew.ts`, pôr o tipo no `SHAPE_CALL` e num lote (`LOT_*`) de `propShader.ts`. Lote novo: export novo no gerador e um `LOT_*` (só os programas do lote levam o GLSL dele).
4. Em pé: `UPRIGHT_KINDS` (`propLayout.ts`) e `STANDING` (altura do mais alto e de onde o "de lado" começa) em `propShader.ts`; madeira escura vertical: `grainMode` 3. Boia: `FLOATING_KINDS`.
5. Cena de dev em `client/src/dev/devTools.ts` (`lote-a`, `lote-b`, `objetos-2-18` como modelo), foto, e medir (preparo por forma com `readPixels` de 1 px, compilação num contexto à parte, cena pesada com `bench.measure`; ver `docs/desempenho/2026-12-14-b28-fase*.json`).

## Checklist antes de mostrar (de perto ~120 e de longe, dia/entardecer/luar, 3 sementes + Variar)

- [ ] **Volume em toda peça:** nenhum `take` com `h` constante numa área grande. Use `takeRound` (perfil arredondado), barriga (`sin`), curvatura de tábua, dobra de pano.
- [ ] **Chanfro:** as arestas brilham (vem da normal assada; peça sem degrau de `h` nas bordas não ganha).
- [ ] **Contato e cantos:** sombra de cantos (AO) escurece encaixes; o objeto não flutua.
- [ ] **Textura de foto** no material certo (madeira segue o veio; ferro com ferrugem; barro; palha). Sem zebra nem manchas grandes.
- [ ] **Lê sem o rótulo:** tape o nome. Se não dá para saber o que é, mude a forma (mostre o detalhe que identifica: proa, letras, barras, aduelas).
- [ ] **Nível da régua:** ao lado de barril/carroça/tenda, não parece mais simples nem de outro jogo.
- [ ] Console sem erro, compilação ok nos dois lotes.

Não passou: refazer antes de mostrar. Mostrar em lote pequeno, com foto de perto.

## Contrato das formas

- `Hit {sd, h, mat, tone, edge}`. `sd > 0` dentro. `h` em casas (altura). `tone` 0–1 (em `M_PAINT`, um `P_*`).
- `take(o, sd, h, mat, tone)`: fica a parte de **maior `h`** (fora de todas, a mais próxima). Ordem não importa para oclusão; importa a altura.
- `takeRound(o, sd, base, rise, w, mat, tone)`: `take` com perfil arredondado (base + rise na largura w). Preferir a `take` para peça sólida.
- `takeHit(o, part)`: junta um `Hit` (ex.: `crateBox(...)` da régua).
- `o.edge`: linha escura (costura, junta de tábua). Ajustar só quando `o.mat` é o da peça que acabou de entrar (`if (sd > 0.0 && o.mat == M_WOOD)`).
- Semente: `hash12(vec2(seed, k))` com `k` distinto por decisão; variar forma, estado e cor por semente.
- Materiais: `M_WOOD`, `M_DARK`, `M_IRON`, `M_CLOTH`, `M_BONE`, `M_STONE`, `M_PAINT` (+ `P_RED`, `P_BLUE`, `P_CLAY`, `P_STEEL`, `P_GOLD`, `P_COPPER`, `P_BLOOD`, `P_DARK`...), `M_RINGS` (topo cortado). Palha = `M_CLOTH` com tone > 0,93.
- Laço: `for (int i = 0; i < N + uNoUnroll; i++) { if (i >= n) break; ... }` (não desenrolar: compilação).

## Objetos em pé (LEAN)

`const float LEAN = 0.5`: ponto na altura z aparece `LEAN·z` acima na tela (−y). Ao longo do raio de visão o ponto mais alto é o mais próximo, então a regra de maior `h` do `take` já dá a oclusão certa.

- `uprightCoord(q, base, d, front)` → `(s, z)` na face vertical pela direção `d`.
- `postAt(o, q, base, w, H, mat, tone)`: poste com face e topo (anéis).
- `uprightBar(o, q, a, b, zA, zB, w, mat, tone)`: barra entre dois pontos **já na tela** (a = pé − (0, zA·LEAN)).
- `vesselAt(...)` / `vesselProfile(t)`: sólido de revolução em pé (24 passos + 5 de bissecção). `coinStackAt`, `railAt` (cerca).
- Peça sobre outra (mastro no convés): medir o LEAN a partir da altura de apoio (`DECK`), senão o pé sai do lugar.
- Na página: tipo em `UPRIGHT` (sombra sai do pé: `uLean` 0,5, faixa de altura na varredura; contato só perto do chão) e, se a madeira escura é vertical, em `UPRIGHT_GRAIN` (`uGrain` 3). Apoio elevado: `uLeanBase`.
- **Usar:** alto e fino (placa, cerca, gaiola, vaso, moedas, mastro/vela). **Não usar:** chato no chão (armas, sangue, tapeçaria), casco de barco, o que boia e balança.
- **No app (resolvido, B-28 fase 3):** a subida é `uLeanVec` (a tela no espaço do objeto, `leanVector(rotation)`); cada giro (grau inteiro) de um tipo em pé é uma forma no atlas (`propSlotKey`). Ajudantes do gerador: `leanFrame`/`fromLeanFrame` (peça redonda ou face que fica sempre de frente), `leanDown` (pé que desce na tela), `acrossLean` (no lugar de `abs(d.x)`). Na página continue escrevendo com -y fixo; o gerador troca. Peça nova que use `vec2(0.0, z * LEAN)` à mão precisa de troca nova no gerador (ele falha se o trecho não bater).
- **Sombra a partir do pé no app:** o preparo dos tipos em `STANDING` procura, 16 passos só dentro da silhueta, a altura da coluna em pé em cada ponto e grava no A da inclinação; o mapa de alturas lê esse valor (`uprightKind`). Contato só perto do chão.

## Acabamento (assado, não por quadro)

- `bakeFragment(kind)` desenha cada item uma vez em duas RGBA8 (MRT): forma `(0.5+sd*2, h/4, edge*4, mat/tone)` e inclinação `(n.xy, ao, 1)`. Tamanho `min(600, extent·2·170)` px.
- AO: 12 amostras (raios 0,045/0,12); chanfro na normal; sombra de contato.
- `DRAW_FS` lê as texturas (NEAREST unidade 5, LINEAR 6, inclinação 7); detalhes de foto nas unidades 8–12 via `detailAt(mat, tone, q, seed)` (RG relevo, B luminância, A ferrugem).
- Reassar em *Variar* e na troca de acabamento (`bakeAll()`).
- **AO por quadro derrubou o contexto WebGL e levou ~60 s para compilar.** Sempre assar.

## Armadilhas já pagas

- Ternário com sampler (`c ? texA : texB`) não compila: usar `if`.
- Sombra "fantasma" na ponta: a varredura começa em 0 e vai de k=1 a 28 inclusive (`k < 29`). No app a sombra vem do mapa de alturas; o fantasma dos em pé foi resolvido com a altura em pé assada (acima).
- Placa girada 90°: a tábua ficava de quina e sumia (`acrossLean` = 0). Face que identifica o objeto fica de frente (`fromLeanFrame`).
- Medir a montagem de uma cena: a primeira água da página dá ~3 s sozinha (cena `mar`, sem objetos). Separe antes de culpar os objetos.
- Forma mudou e o objeto não: o atlas guarda pela chave; recarregue a página (o HMR troca o programa, mas não reassa).
- Peça alta em pé com sombra em cunha larga: faltava descontar o LEAN e limitar a faixa de altura.
- Palha virou zebra (trama do pano): palha sem trama; manchas "de cérebro": escala 4,0.
- `max` no lugar de `min` ao cortar um segmento (lança quebrada) gera faixa enorme.
- Canvas errado depois de redimensionar o painel: chamar `resize()`. Painel do navegador escondido = tempo e quadro falsos.
- Destroços só com tábuas soltas parecem gravetos. O que faz ler é o detalhe que identifica: proa partida, aduelas, letras, barras.
- Tamanho grande (> ~3 casas): o assado de 600 px borra; ver B-37.
