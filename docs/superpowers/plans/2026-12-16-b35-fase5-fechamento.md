# B-35 fase 5: medição e fechamento, plano de implementação

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** fechar o gerador de cena (B-35) para sair na 2.18: as pendências deixadas pelas fases 1–4 resolvidas ou registradas, os nove tipos medidos do mesmo jeito no **build**, vistos na tela e na janela, revisão independente e documentação final.

**Architecture:** nenhuma peça nova do gerador. Mexe na janela (`SceneGenDialog.tsx`), em contas de distância (`dungeon.ts`, `sconce.ts`), na cerca do campo (`field.ts`) e, se o dono escolher, no aquecimento dos programas da água (`GroundRenderer`). O resto é medição, fotos e docs.

**Spec:** [docs/design/gerador.md](../../design/gerador.md), [ADR-25](../../adr/). Molde: [plano da fase 4](2026-12-16-b35-fase4-rio-costa-mar.md). Notas de cada fase no item B-35 de [docs/backlog.md](../../backlog.md).

## Global Constraints

- O dono commita: nunca `git commit`/`push`/PR. Cada tarefa termina com `git add` + `git commit -m "B-35: …"` **prontos para o dono** e para esperando o "segue".
- Branch `feat/ajustes-2.18`; não trocar de branch.
- **Nenhum tipo muda de planta sem querer:** `DUNGEON_FINGERPRINTS` passa; impressão SHA-1 dos outros oito tipos (36 cenas por tipo, como nas fases 3–4) igual antes e depois das Tarefas 1–2. Só a Tarefa 3 (cerca) pode mudar o campo, e só o campo.
- Sem `any`, sem cast forçado, nomes com significado; textos e comentários em português.
- Pronto de cada tarefa: `npm run typecheck` e `npm test` passando; correção com teste que falha antes e passa depois.

## Tarefas

### Tarefa 1 — A janela gera uma vez só ao abrir

Hoje, ao abrir, a prévia é gerada com a semente antiga e de novo com a nova (o `useEffect` troca a semente depois do primeiro desenho). No grande, são até ~30 ms jogados fora a cada abertura.

- [ ] Passar a semente (e o "nome padrão de novo") para o `useSceneGenOpen`: `openSceneGen` sorteia a semente na hora de abrir; o `useEffect([open])` sai.
- [ ] Conferir na tela contando as chamadas de `generateScene` ao abrir (1 em vez de 2) e que *Variar*, trocar de tipo e reabrir continuam sorteando.

### Tarefa 2 — Determinismo entre motores (ressalva do `Math.hypot`)

`Math.hypot` e `Math.atan2` podem diferir no último bit entre motores (Electron e Chrome são iguais; Firefox e Safari não necessariamente). Num mestre no Firefox a prévia pode, raro, não bater com a cena criada no servidor. Sobram dois lugares no gerador:

- [ ] `dungeon.ts` (espaçamento das arandelas, 2 linhas): comparar distância ao quadrado.
- [ ] `sconce.ts` (`snapSconce`, usado pelo gerador e pela ferramenta de arandela): escolher a parede mais perto por distância ao quadrado (mesmo resultado para a ferramenta). O giro (`atan2` arredondado a grau inteiro) fica: nas paredes de eixo da masmorra e da taverna o resultado é exato; anotar a ressalva no ADR-25 (só uma parede diagonal com ângulo exatamente no meio de dois graus poderia divergir, e o gerador não faz parede diagonal com arandela).
- [ ] Teste-guarda: nenhum arquivo de `shared/src/sceneGen/` usa `Math.random`, `Math.hypot`, `Math.sin`, `Math.cos`, `Math.atan2` nem `**` com expoente fracionário (leitura do texto dos arquivos, ignorando comentários). Falha antes (por `dungeon.ts`), passa depois.
- [ ] Impressões iguais antes e depois (ver *Global Constraints*).

### Tarefa 3 — A cerca do campo grande sempre sai

Hoje ~1 em 9 campos grandes sai sem cerca (estrada, caminho e arena tiram lugar). Depois das 40 tentativas, tentar o **outro lado da estrada** e, por último, um pedaço curto (mínimo 4) junto do caminho lateral; o teste passa de "≥ 80% com cerca" para "todos com cerca" nas sementes conferidas (1–5, 1234, três tamanhos, níveis 0–2). Só o campo muda (as impressões dele se regravam).

### Tarefa 4 — (escolha do dono) Primeira água da página trava 3,5–8 s

Está em `docs/pendencias.md` e **já existia antes do gerador**, mas o gerador o deixa à vista: gerar um *Campo com rio*, *Costa* ou *Mar* logo depois de abrir o app trava a tela por segundos. Caminho: achar com a página recém-aberta, no build, qual programa da água compila devagar (o ANGLE, como foi com a ponte de pedra) e aquecê-lo em `GroundRenderer.warm`; medir antes e depois (abrir rio como primeira cena, e pintar água numa floresta). Ver *Escolhas* abaixo.

### Tarefa 5 — Medição dos nove tipos no build, com o mesmo laço

As medições das fases 1–4 foram no dev, com laços de zoom diferentes (a taverna deu zoom p95 33 com um passo por quadro; as do ar livre, 17 com 16 ms entre passos). Fechar com um número limpo:

- [ ] `npm run build` e o app servido pelo build, no notebook (placa de referência), 1600 × 900.
- [ ] Os nove tipos, **grande no máximo**, semente 1234 (masmorra e caverna com entrada *Por cima*): abertura da cena (troca até assentar), parado, zoom (16 ms entre passos, como o `zoomScenario`) e arraste. Laço de `requestAnimationFrame` colado no console (no build não há `rpgDev`; as cenas são criadas pela janela).
- [ ] Resultado em `docs/desempenho/2026-12-1x-b35-todos.json`; régua: p95 ≤ 17 ms, ≥ 58 fps. Tipo fora da régua: anotar e propor o corte (orçamento de objetos, tochas) antes de mudar.

### Tarefa 6 — Tela: o que ficou sem ver

- [ ] A janela com cada tipo (o *Mar* nunca foi aberto nela), *Variar* em cada um, e os textos nos três idiomas sem cortar em 1024 × 640.
- [ ] A noite (brilho da lua) no rio, na costa e no mar; a correnteza do rio perto da borda de saída com a água andando.
- [ ] Uma foto de cada tipo (médio, semente 1234) para o dono, em `.dev/fotos/b35-final-<tipo>.png`.

### Tarefa 7 — Revisão independente e documentação final

- [ ] Revisão do B-35 inteiro (diff da branch contra `master`, só o gerador) por subagente; corrigir o que for grave, o resto vira pendência.
- [ ] CHANGELOG `[Não lançado]`: uma linha final do gerador (tirar o "os outros tipos vêm nas próximas etapas"); README (como gerar uma cena); roteiro `docs/testes/2.18.md` completo para os nove tipos; `docs/design/gerador.md` como saiu; ADR-25 com a ressalva do giro; SPEC (escopo da 2.18) se o gerador ainda não está lá.
- [ ] `docs/pendencias.md`: as que ficam (abaixo). Backlog: B-35 `feito, na branch feat/ajustes-2.18`, Notas da fase 5.

## Fica de fora (vira pendência ou item, não é desta fase)

- Objetos aparecem aos poucos por 1–2 s ao abrir a cena (atlas; já está nas pendências, não é do gerador).
- Barco a vela visto de cima parece barco a remo maior: é desenho de objeto (skill `objeto-novo`); item próprio se o dono quiser.
- Costa de pedra como laje lisa (o dono aprovou assim); paredes de madeira finas na taverna; móveis novos da taverna (item que o dono vai abrir; troca só a `TAVERN_FURNITURE`).

## Escolhas que deixei com padrão (o dono pode trocar ao aprovar)

- **Tarefa 4 (primeira água):** padrão **entra nesta fase**, porque quem gera um rio logo ao abrir o app vê a tela parar por até 8 s. *Alternativa:* fica na pendência e o roteiro avisa.
- **Tarefa 3 (cerca):** padrão **sempre com cerca**. *Alternativa:* aceitar campo sem cerca às vezes e só registrar.
- **Medição:** padrão no **build** pelo navegador servido pelo build. *Alternativa:* no app do mestre empacotado (`npm run app`), que é o que o mestre usa, mas sem console fácil.
