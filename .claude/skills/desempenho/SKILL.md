---
name: desempenho
description: Mede o desempenho do mapa do Jamal's Tabletop com o teste repetível (?bench) e compara com a medição anterior. Use antes e depois de qualquer mudança de desempenho, ou quando pedirem para medir fps, zoom, memória ou engasgos.
---

# Medir o desempenho do mapa

O teste (`client/src/bench/`) monta uma cena pesada numa cena nova e roda 8 cenários. Depois apaga a cena.

A cena pesada tem:
- 60 × 40 casas, com rio e relevo;
- 300 árvores;
- 20 tochas;
- 6 cômodos;
- névoa;
- chuva à noite.

O desenho e as metas estão em `docs/design/desempenho.md`.

## Passos

1. **Dev rodando:** `preview_start` com o nome `dev` (servidor :3999 + Vite :5173). Abra pelo `localhost`, que entra como mestre. Se o dono já tem o dev desta pasta rodando (portas ocupadas), use o dele em vez de subir outro.
   - **Custo de interface (envio do estado, React):** meça no build, não no dev (o dev dá ~5× mais). `VITE_BENCH=1 npm run build` no Git Bash, `node dist/server.cjs --port 3998 --no-open` em segundo plano, e `preview_start` com `url` `http://localhost:3998/?bench` (entra pelo nome, como mestre). Sem a rota de conexões: confira à mão que só essa aba está na mesa. Detalhes em `docs/desempenho/README.md`.
2. **Só esta aba na mesa:** outra aba ou janela do app aberta (o `npm run dev` abre uma sozinho no navegador padrão; o app do mestre também conta se estiver ligado ao mesmo servidor) segue a cena de teste e redesenha a cena pesada junto. Isso levou o `water50` de 50 para 66–83 ms sem mudança de código (B-01). O teste avisa no console e grava `connections` no relatório: tem que ser `1`. Se não for, peça ao dono para fechar as outras abas antes de medir.
3. **Mesma placa:** o relatório traz `gpu`, a placa que desenhou. O painel do navegador do app Claude roda no **notebook** de desenvolvimento, na integrada dele (*AMD Radeon(TM) Graphics (0x0000164C)*, ~6–7 núcleos): só compare medições com o mesmo `gpu` e anote a placa junto dos números. **O notebook é a placa de referência** (desde 2026-12-02, B-19): o PC de mesa do dono ganhou placa dedicada e saiu da régua; não peça medição lá. Como a integrada do notebook é mais forte que a antiga do PC de mesa, a régua nele é mais dura: arrastar e dar zoom a **≥ 58 fps**, **p95 ≤ 17 ms**, e desenho completo do chão ≤ 33 ms.
4. **Janela à vista:** `tabs_context` tem que dizer que o painel do navegador está **exibido**. Com ele escondido, o navegador segura os quadros e os números não valem.
5. **Tamanho fixo:** `resize_window` 1600 × 900, para comparar medições. Volte para `desktop` no fim.
6. **Abrir** `http://localhost:5173/?bench` (`navigate`), esperar 3 s e conferir que `window.rpgBench` existe.
7. **Rodar só o que a mudança toca** (ex.: `run(["forestWind"])`, `run(["zoom", "pan"])`); o teste inteiro (`run()`, ~2 min) fica para fechar um bloco ou versão. Pedido só um cenário, o que prepara a cena para ele (primeira água, relevo) roda sem medir. Rode em duas chamadas do `javascript_tool`:
   - `window.__benchResult = null; window.rpgBench.run(["forestWind"]).then((r) => (window.__benchResult = r), (e) => (window.__benchResult = { erro: e.message })); "começou"`
   - depois, repetindo até vir: `for (let i = 0; i < 40 && !window.__benchResult; i++) await new Promise((r) => setTimeout(r, 1000)); JSON.stringify(window.__benchResult)`
8. **Salvar** o JSON formatado em `docs/desempenho/AAAA-MM-DD-<rótulo>.json` (rótulo curto: `inicio`, `zoom`, `vazamento`…).
9. **Comparar** com o arquivo anterior da pasta. Monte uma tabela por cenário com `p95Ms`, `worstMs` e `heapMb`: antes, depois e a diferença. No `water50`, compare também `water50Before` com o fim do `water50` (memória e `gl`).

Se der erro, a mensagem diz qual ação foi recusada. A cena de teste se apaga sozinha; se sobrar uma chamada "Teste de desempenho", apague-a no painel de cenas.

## Um cenário só, repetido

O p95 de um cenário curto sai de poucos quadros e varia muito de uma rodada para outra (o `zoom` e o `relief` já deram 33 numa e 50 na outra). Para separar ruído de piora, ou para comparar duas versões do código na mesma sessão, repita só o cenário na mesma cena pesada:

- `window.rpgBench.repeatZoom(6)`: o zoom 6 vezes (devolve uma lista, uma medida por vez). A primeira vez carrega o tranco do primeiro zoom da cena; compare as outras.
- `window.rpgBench.repeatFastPan(4)`: o arraste rápido (`fastPan`) 4 vezes, uma medida por vez. Meça no build: no dev, o React do mapa a cada vez que a visão chega a ele (40–60 ms) domina o resultado.
- `window.rpgBench.repeatWater(10)`: os traços do `water50` 10 vezes (uma medida só).

Rode como o teste inteiro (a promessa numa chamada, a espera em outra). Para achar de onde vem um quadro lento, observe os quadros longos do navegador antes de rodar: `new PerformanceObserver((list) => …).observe({ type: "long-animation-frame" })` mostra que scripts (arquivo e função) ocuparam cada quadro; quadro longo sem script é desenho do navegador.

## Achar a causa de uma piora

- **Tempo das peças:** antes de rodar, envolva com cronômetro o método suspeito pelo protótipo (`const { GroundRenderer } = await import(<url do módulo>)`; guarde `performance.now()` antes e depois numa lista) e leia a lista no fim. Assim se separa o que custa (ex.: `ReliefPass.setWindows` levava 70–155 ms).
- **Quadro lento sem script longo** (o observador não mostra nada acima de 50 ms, mas o p95 dá 33–66): é desenho. Compare a mesma mudança feita de lugares diferentes (dentro de um `requestAnimationFrame` × de um `setTimeout`); foi assim que o B-07 achou que mexer no palco do Konva de dentro do `requestAnimationFrame`, com o desenho automático, cortava o fps à metade.
- **Só no PC dos outros (monitor grande):** `resize_window` 2560 × 1440 na aba e meça de novo. Custo que cresce com os pixels da tela (canvas inteiros limpos ou compostos por quadro) some no 1600 × 900; foi assim que o B-63 achou o canvas de clique do Konva limpo em toda camada a cada passo do arraste. Para separar Konva de chão e de navegador, mude só `stage.x()` a cada quadro, sem desenhar nada, e desligue uma peça por vez pelo protótipo.
- **O cenário mexe mesmo no mapa?** Confira antes que a posição do palco (`Konva.stages[0].x()`) mudou: o `pan` passou meses medindo o mapa parado porque o Konva 9 só começa o arraste com `mousedown`.
- **O cenário está medindo o que deve?** O `settle` espera 1 s sem quadro acima de 25 ms; trabalho que termina depois disso cai no cenário seguinte (já aconteceu com o relevo dentro do `forestWind`).
- **Teste A/B:** desligue a mudança suspeita por uma constante marcada `// TEMP`, meça, volte e confira por busca que não sobrou.
- **Versão antiga contra a atual (piora sem suspeito):** `git worktree add --detach <pasta no scratchpad> <commit>`; na worktree, `node_modules` com junções para os pacotes do principal, **menos** `@rpg/*` (junções para as pastas da própria worktree); no `client/vite.config.ts` dela, outra porta (`strictPort`), o proxy para outra porta de servidor e `fs.allow` com a pasta do usuário (as fontes vêm do `node_modules` principal). Suba servidor (`tsx src/index.ts --dev --port …`) e Vite em segundo plano e meça os dois lados com servidor limpo (outra worktree para o código atual). Ao terminar, apague as junções com `cmd /c rmdir` **antes** do `git worktree remove --force`, senão a remoção entra nelas e apaga o `node_modules` de verdade.

## Metas

| Cenário | Meta |
|---|---|
| `zoom`, `pan`, `fastPan`, `keyPan` | `p95Ms` ≤ 17 (≥ 58 fps arrastando e dando zoom com água animando) |
| `water50` | memória e `gl` no fim = `water50Before` ±10% |
| `relief`, `firstWater`, `forestWind` | `p95Ms` ≤ 33 (o ritmo das animações; o desenho completo do chão também tem que caber em 33 ms) |

## O que cada número quer dizer

- `medianMs` / `p95Ms` / `worstMs`: tempo entre quadros (16,7 = 60 fps; 33 = 30 fps). O `p95` é o que se sente como engasgo.
- `heapMb`: memória do JS no fim do cenário. Varia com o coletor de lixo; só uma subida grande e repetida indica vazamento.
- `resolutionMin`: menor resolução do chão no cenário (1 = pixels da tela). Abaixo de 1, o regulador baixou por quadros perdidos (B-38).
- `gl`: texturas, buffers, programas e framebuffers vivos na placa de vídeo. Deve ficar estável entre o começo e o fim do `water50`.
