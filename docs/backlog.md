# Backlog

A fila do que fazer. Uma sessão de agente (ou uma pessoa) pega **o primeiro item "pronto para fazer"** de cima para baixo, faz numa branch própria e, ao parar, atualiza o item. Itens feitos saem daqui no fechamento da versão (o histórico até a 2.16 está em [historico/backlog-ate-2.16.md](historico/backlog-ate-2.16.md)); o que o usuário percebe vai para o CHANGELOG.

## Como usar

- **Pedido novo do dono** vira um item no fim de *Fila* (ou onde ele mandar), com o número seguinte (`B-NN`). Ideia solta, sem decisão, vai para *Ideias*.
- **Antes de começar:** ler só o item, os documentos e ADRs que ele cita e as skills do assunto (tabela no `CLAUDE.md`). Item grande ou com escolha do dono: propor o plano em fases e esperar o "segue".
- **Pronto** é o do `CLAUDE.md` (typecheck, testes, teste em tela com antes/depois quando aparece, medição quando pesa, CHANGELOG e roteiro de teste) mais o *Pronto quando* do item.
- **Ao parar** (terminou, sessão acabou ou mudou de assunto): atualizar o status e as *Notas* (o que foi feito, o que falta, decisões e o porquê). É isso que a próxima sessão lê; a conversa não vai junto.
- **Decisão que muda como o projeto é feito** vira um ADR em [adr/](adr/README.md).
- **Defeito pequeno achado no caminho** (não quebra o uso): uma linha em [pendencias.md](pendencias.md), na área dele.

### Formato do item

```markdown
### B-NN — Título curto (P | M | G) · status
- **Por quê:** o que o dono quer e para quê (palavras dele quando der).
- **Pronto quando:** o que dá para conferir no fim.
- **Testes:** unitário (qual arquivo/caso), em tela (cena e o que comparar), desempenho (quais cenários), ou "não se aplica" com o motivo.
- **Onde mexer:** caminhos prováveis e documentos/ADRs de referência.
- **Notas:** (a sessão escreve ao parar) feito, falta, decisões.
```

Tamanho: P = uma sessão curta; M = uma sessão; G = dividir em fases (cada fase cabe numa sessão). Status: `ideia` → `pronto para fazer` → `em andamento (branch)` → `feito (vX.Y.Z)` ou `em espera (motivo)`.

## Fila

Os itens B-06 a B-19 vieram do teste do dono em 2026-12-01 (2.16.0, qualidade *Leve* e *Automática*) e ficam na frente dos antigos. Desempenho primeiro: "difícil de publicar do jeito que está".

### B-06 — O app pode estar desenhando na placa integrada (P) · feito, na branch feat/ajustes-2.17 (falta o dono confirmar o fps no app)
- **Por quê:** na foto do dono (só grama e grid, 28 fps, pior quadro 50 ms, "chão 0.2 ms"), o Gerenciador de Tarefas mostra **GPU 0 "AMD Radeon(TM)…" a 100%** e o processador a 4%. Esse nome é o da placa integrada do Ryzen 5 9600X, não o da RX 6650 XT ("AMD Radeon RX 6650 XT"). O contexto WebGL é pedido sem `powerPreference` (`GroundRenderer.ts:161`, `torchIcons.ts:31`) e o Electron não pede a placa forte. Se confirmar, boa parte do "fps ruim ao mover a tela" é isso, e as medições do bench também podem ter saído da integrada.
- **Pronto quando:** dá para ver qual placa o mapa usa (nome do `WEBGL_debug_renderer_info` no medidor de fps e no relatório do `rpgBench`); o app do mestre e o navegador pedem a placa de alto desempenho; o README diz como forçar no Windows (*Configurações → Sistema → Tela → Gráficos*) se o sistema ignorar; o dono confirma que o fps mudou (ou não) no PC dele.
- **Testes:** em tela, o nome da placa no medidor; desempenho, `run(["pan", "water50"])` antes e depois, anotando a placa no relatório.
- **Onde mexer:** `getContext("webgl2", { powerPreference: "high-performance", … })` nos dois lugares; `desktop/src/main.ts`: `app.commandLine.appendSwitch("force_high_performance_gpu")` antes do `ready`; `client/src/map/FpsMeter.tsx`; `client/src/bench/bench.ts` (campo `gpu`). Relaciona com o B-02 (medir na integrada): depois deste item, a integrada vira escolha, não acidente.
- **Notas:** (2026-12-01) Feito: `powerPreference: "high-performance"` nos dois contextos WebGL (`GroundRenderer.ts`, `torchIcons.ts`, constante `GPU_PREFERENCE` em `client/src/map/ground/gpuName.ts`); `force_high_performance_gpu` no `desktop/src/main.ts` antes do `ready`; o chão anota o nome da placa (`rememberGpu`), o medidor de fps mostra o nome curto (`gpuLabel.ts`, `shortGpuName`, teste em `server/test/gpu-name.test.ts`) e o completo na dica (`fps.gpu`, 3 idiomas); `rpgBench` grava `gpu` no relatório; README (*Problemas comuns → Placa de vídeo*), CHANGELOG, `docs/testes/2.17.md` e a skill `desempenho` (passo *Mesma placa*). **Confirmado:** o painel do navegador do app Claude, no PC do dono, desenha na integrada (`ANGLE (AMD, AMD Radeon(TM) Graphics (0x0000164C) Direct3D11…)`), e pedir `high-performance` ou `low-power` na página dá a mesma placa: no Chromium do Windows o `powerPreference` não troca o adaptador (ele é escolhido quando o processo de vídeo abre). Então quem resolve é a chave do Electron (app do mestre) e, no navegador, a configuração de Gráficos do Windows; o `powerPreference` fica por ser o pedido certo (vale no Mac com duas placas). **Medições antigas do bench saíram da integrada** (foram pelo painel do app Claude): não comparar com as novas sem olhar o `gpu`. Não medido antes/depois aqui: o painel continua na integrada, então os números não mudariam; o `?bench` não roda no app empacotado. **Falta:** o dono abrir o app do mestre (`npm run app`) e conferir no selo que aparece a RX 6650 XT e se o fps subiu (roteiro 2.17).

### B-07 — W A S D move o mapa pelo caminho lento (P) · feito, na branch feat/ajustes-2.17 (falta o dono conferir no app)
- **Por quê:** o dono achou: "usar W A S D para mover a tela piora muito o fps; clicando e arrastando fica muito mais estável". No código, o arraste anda só com o palco (desde `f04397b`), mas o W A S D chama `setView` a cada quadro (`BattleMap.tsx` ~1650): o React refaz o `BattleMap` e o chão faz um `paint` completo por quadro.
- **Pronto quando:** W A S D usa o mesmo caminho do arraste (palco andando, desenho com folga, visão gravada no React ao soltar a tecla ou de tempos em tempos), e o fps segurando a tecla fica igual ao do arraste.
- **Testes:** desempenho, cenário novo `keyPan` no bench (segurar D por 1 s), antes e depois; em tela, andar com W A S D com água na tela.
- **Onde mexer:** `client/src/map/BattleMap.tsx` (efeito do W A S D e o caminho do arraste), `client/src/map/ground/groundOutputs.ts` (`panning`), `client/src/bench/bench.ts`.
- **Notas:** (2026-12-01) Feito: o W A S D liga `panning`, move só o palco do Konva a cada quadro e grava a visão no React ao sair da folga (`PAN_SYNC`) e ao soltar as teclas; arraste e teclado passam pela mesma função (`stageMovedRef` no `BattleMap.tsx`: `--pan-x/y` no CSS + gravação quando sai da folga). Contas puras em `client/src/map/stagePan.ts` (`panNeedsSync`, `keyPanStep`), teste em `server/test/stage-pan.test.ts`. Cenário novo `keyPan` no bench (segura D por 1 s). **Armadilha 1:** mover o palco de dentro do `requestAnimationFrame` com o desenho automático do Konva (que pede o desenho para o quadro seguinte, com a camada de clique) cortava o fps à metade na integrada, sem nenhum script longo; o W A S D desliga o `Konva.autoDrawEnabled` só na troca de posição, chama `drawScene()` das camadas no mesmo quadro e refaz tudo (com hit) ao soltar, como o Konva faz no arraste. **Armadilha 2 (achado):** o `pan` do bench **não arrastava** desde `16043e2`: o Konva 9 só começa o arraste com `mousedown` e o cenário mandava só eventos de ponteiro; os `pan` antigos (inclusive `2026-12-01-arraste.json` do B-01 e o "arrastar mais leve" da 2.16) mediram o mapa parado. Corrigido (só eventos de mouse); README de `docs/desempenho/` avisa. **Medição** (integrada *AMD Radeon(TM) Graphics*, painel do app Claude, 1600×900, cena pesada sem água; 4 conexões na mesa porque o servidor era o do dono, então vale só a comparação lado a lado): A/B na mesma cena, segurando D 1 s, 2–3 rodadas cada — W A S D antigo ~25 fps (p95 67, ~20 quadros > 25 ms), novo **56 fps** (p95 33, ~5 quadros lentos, um a cada gravação da visão), arraste 59–60 fps (anda ~315 px/s no teste contra 700 do teclado, por isso grava menos vezes; por gravação o custo é o mesmo). Bench `run(["pan","keyPan"])` em `docs/desempenho/2026-12-01-teclado.json` (pan p95 33, keyPan p95 50; ruidoso, cena recém-montada). **Falta:** o dono conferir no app (roteiro 2.17) e, se quiser o teclado ainda mais liso, baratear a gravação da visão (é o mesmo custo do arraste; assunto do B-08).

### B-08 — Mapa mais barato a cada quadro: motor do desenho (G) · em andamento (feat/ajustes-2.17; fase 0 feita, esperando o relatório do PC de mesa)
- **Por quê:** "seguimos com problemas grandes de desempenho… o problema é só ao mover a tela… talvez devamos migrar para alguma engine?". Mesmo só com grama a placa vai a 100%. O custo é da montagem, não do jogo: cada desenho do chão renderiza na tela WebGL e **copia** cada camada para uma tela 2D (`copyTo`, até 12 cópias de tela cheia), e o Konva junta essas telas em camadas de tela cheia; o terreno é um passo de tela cheia por tipo de terreno, com detalhe calculado por pixel; e o contexto usa `preserveDrawingBuffer: true`. Numa placa integrada isso não fecha 60 fps.
- **Caminhos a comparar no desenho** (recomendação: A):
  - **A. Um canvas WebGL só para o mapa:** as camadas se juntam na própria placa, sem cópia para telas 2D; o que é parado (terreno, relevo, paredes, pisos) vai para texturas em blocos guardadas, e arrastar ou dar zoom só move e escala essas texturas; por quadro, só o que anima (água, vento, tochas, clima). O Konva fica só para o que se clica (tokens, alças, régua). É o que uma engine faria, sem reescrever o app.
  - **B. Trocar o Konva por PixiJS** (cena WebGL com objetos): resolve a junção também, mas troca toda a camada de tokens e interação; maior e mais arriscado que A.
  - **C. Engine de jogo (Godot/Unity para a web):** descartar. Reescreveria o app inteiro, pacote pesado, e perde a integração com a interface em React.
- **Pronto quando:** desenho aprovado com ADR (muda como o mapa é montado); depois, por fases: no PC do dono, na placa integrada e na *Automática*, arrastar e dar zoom com água na tela a ≥ 55 fps (p95 ≤ 25 ms), sem perder o visual aprovado parado.
- **Testes:** bench completo antes e depois de cada fase, com o nome da placa (B-06); cenário de arraste com água em zoom alto (o caso do dono: "fps = 18").
- **Onde mexer:** `client/src/map/ground/GroundRenderer.ts` (`copyTo`, passes), `GroundLayer.tsx`, `GroundOutputLayer.tsx`, `groundOutputs.ts`, `terrainShader.ts`, `BattleMap.tsx`. Base: [design/desempenho.md](design/desempenho.md), [design/renderizador-chao.md](design/renderizador-chao.md), [adr/ADR-21-resolucao-dinamica-e-qualidade-do-mapa.md](adr/ADR-21-resolucao-dinamica-e-qualidade-do-mapa.md).
- **Notas:** (2026-12-01)
  - **Placa de referência:** a integrada do **9600X do PC de mesa** (2 núcleos de vídeo, muito fraca), onde o dono testa o executável baixado. O notebook de desenvolvimento tem integrada bem melhor (~6–7 núcleos; é a *AMD Radeon(TM) Graphics (0x0000164C)* que o painel do app Claude usa): número do notebook não vale como meta, só para conferir que algo funciona ou comparar proporções. (O B-06 atribuiu essa placa ao "PC do dono"; era o notebook.)
  - **O que o código mostra:** o "um canvas WebGL só" do caminho A não cabe literal, porque as camadas da placa e do Konva se intercalam (grid, desenhos, baús, auras e tokens no meio; a névoa cobre baús e desenhos; a luz multiplica os tokens). O palco tem **25 camadas Konva** (cada uma uma tela do tamanho do mapa, 3 com `mix-blend-mode`); no arraste o Konva redesenha todas a cada quadro; cada `paint` faz até 12 `copyTo`.
  - **Plano combinado (A ajustado):** 0) medir onde está o custo; 1) arraste e zoom só no compositor (palco anda por `transform` de CSS, sem o Konva redesenhar); 2) juntar as saídas na placa (~5 telas apresentadas direto, ex. `OffscreenCanvas` + `transferToImageBitmap`; grid no shader; ADR; o dono decide mudanças de ordem das camadas); 3) camadas paradas guardadas em texturas (destrava o B-09); 4) tirar `preserveDrawingBuffer` e bench de fechamento. A ordem de 1–3 sai da fase 0.
  - **Fase 0 feita:** botão *Teste de desempenho* em *Configurações → Este dispositivo* (só mestre, roda no executável), `client/src/components/PerformanceTest.tsx` + `client/src/bench/diagnose.ts`: cena pesada + lago, zoom alto no rio, e 6 medidas — parado; arrastando; sem cópias (`groundDiagnostics.skipCopies`, `client/src/map/ground/groundDiagnostics.ts`); só mesa e chão (camadas Konva 2+ com `visible(false)`); só CSS (`translate` no contêiner do palco, o piso da fase 1); qualidade *Leve*. Qualidade fixa em *Nítida* durante o teste; preferências voltam no fim. Ajudantes do `bench.ts` exportados (`dragStage` vai e volta). No dev: `(await import("/src/bench/diagnose.ts")).diagnose()`.
  - **Notebook** (`docs/desempenho/2026-12-01-diagnostico-notebook.json`): tudo a 60 fps de mediana; arrastando, p95 33 em todas as variantes com arraste (os quadros de gravação da visão), só CSS p95 17. Sem cópias, o desenho do chão no processador cai de 2,0 para 1,1 ms. Não diz nada sobre a integrada fraca.
  - **PC de mesa** (`docs/desempenho/2026-12-01-diagnostico-pc-mesa.json`, integrada *0x13C0*, 1920 × 1009, dpr 1). A coluna `fps` do relatório engana (é pela mediana, e a mediana fica em 16,7 ms porque o custo vem em picos); o que vale é quadros no mesmo tempo: só CSS 149 quadros (60 fps), **arrastando 73 (~29 fps; p95 150 ms, pior 334)**, sem cópias 103 (~41; p95 83), só o chão 102 (~41; p95 83), **Leve 149 (~60; p95 17, pior 83)**. Leitura: (1) mover a imagem pronta é de graça até nessa placa, e o redesenho do Konva a cada quadro não pesa (a mediana fica em 16,7 em todas); (2) o custo é o **desenho completo do chão a cada gravação da visão** (cada um trava 100–330 ms na placa, com 0,9 ms de processador); (3) cópias + camadas Konva são ~40% desse pico; (4) com 36% dos pixels (Leve) o pico quase some: queda muito maior que a proporção de pixels, o que sugere **memória de vídeo estourando** (a integrada tem pouca memória reservada; 25 telas + as texturas de tela cheia dos passos) além do custo por pixel. **Água parada durante todo o teste** (`still` e `cssOnly` sem desenho do chão): o detector de aparelho lento ou *Reduzir efeitos* desligou a animação; o custo dela não foi medido.
  - **Fase 1 feita (junto com a 2ª rodada do teste, num executável só, combinado com o dono):** na *Automática* e na *Leve*, o desenho do chão no meio do arraste/W A S D e o desenho com folga do zoom saem com os pixels da Leve (`gestureResolution` em `shared/src/resolution.ts`, teste em `server/test/resolution.test.ts`; `gestureView` no `GroundLayer.tsx`); o nítido vem ao soltar (o efeito de desenho já redesenhava com `panning` voltando a `false`). *Nítida* continua cheia no gesto (ADR-21). Conferido no notebook: tela do chão 898×735 parado, 539×441 no meio do arraste, 898×735 ao soltar. **Custo conhecido:** a troca de tamanho realoca as texturas de tela do renderizador (no começo e no fim do gesto); o desenho ao soltar ainda é o completo (o tranco único fica para as fases 2–3).
  - **Teste, 2ª rodada:** `fps` real (quadros ÷ tempo), coluna de resolução, `animationBefore` (*Reduzir efeitos* / vigia) e `qualityBefore`; a água anima à força (`groundDiagnostics.ignoreStall` no `watchFrame`, `resumeStalledAnimation`); medidas: parado 100% e 60%, arrastando como na 2.16 (Nítida 100%) × com a fase 1 (Automática), sem cópias, só o chão, só CSS, e 85/70/60%. Notebook rodando (painel estreito, 479 px; só conferência).
  - **PC de mesa, 2ª rodada** (`docs/desempenho/2026-12-01-diagnostico-pc-mesa-fase1.json`, fps real): parado com a água animando **100% = 25 fps** (p95 100) × **60% = 59**; arrastando como na 2.16 = **18**, **com a fase 1 = 44** (p95 50, pior 217: realocação, desenho nítido ao soltar e a água voltando a 100% no fim da medida); sem cópias 23; só o chão 26; só CSS 25 (a água animando a 100% ao fundo pesa sozinha); 85% = 38, 70% = 44, 60% = 57. Leitura: **um desenho completo em 100% custa ~100 ms nessa placa, com ou sem cópias**; de 100 para 85% (72% dos pixels) o fps dobra, e de 85 a 60 sobe aos poucos: um degrau de memória/banda no topo mais o custo por pixel. As cópias e as camadas, sozinhas, rendem pouco (18 → 23/26).
  - **Teste, 3ª rodada:** tempo por passo do desenho completo (`groundDiagnostics.passTimes`; `pass()`/`startPasses()` no `GroundRenderer`, que esperam a placa **lendo 1 pixel da tela WebGL**: o `gl.finish` do Chromium volta antes de a placa terminar e dava tudo ~0 ms) e memória (`client/src/bench/gpuMemory.ts` envolve `texImage*`/`texStorage*` durante o teste; o teste passa por 60% e volta a 100% para as texturas da tela entrarem na conta; telas 2D = camadas do Konva + saídas do chão). Cada espera custa ~1 ms, então passo de ~1 ms é "quase nada".
  - **Notebook, 1600 × 900, dpr 1,25** (só proporção): por desenho em 100% — **cópias 30 ms**, névoa 14, luz 12, objetos 10, clima 7, terreno/água/blits/poeira/paredes/moldura 1–3 cada (o terreno está guardado; a água em si custa ~1). Em 60%: cópias 25 (custo por cópia, não por pixel), névoa 7, luz 8, objetos 6. **Memória: telas 2D 242 MB** (25 camadas Konva do tamanho do palco, que inclui a área sob a coluna da esquerda, mais as saídas) contra texturas ≥ 95 MB. Leitura provisória: o que pesa são as **saídas** (cópia + passo de tela cheia de névoa, luz, objetos e clima) e a memória das telas 2D, não o chão em si: aponta para a fase 2.
  - **PC de mesa, 3ª rodada** (`docs/desempenho/2026-12-01-diagnostico-pc-mesa-passos.json`): por desenho em 100% (com as esperas; ~69 ms somados) — **névoa 20,6**, **luz 13**, **objetos 11,2**, **cópias 9,7**, **clima 7,4**, água 2,9, blits 1,1, o resto < 1. Em 60% (~35 ms): névoa 9,3, cópias 6,8, luz 5,3, objetos 5,3, clima 3,1. Névoa, luz, objetos e clima caem ~2,2–2,5× (pixels: 2,8×): **custo por pixel**, sem degrau de memória nos passos; as cópias caem só 1,4× (custo por cópia). Memória: telas 2D 218 MB, texturas ≥ 89 MB. **Arraste com a fase 1 = 55,6 fps, p95 16,8, pior 83** (a meta do arraste cumprida), mas a resolução no começo já era 60% (o regulador tinha baixado com a água animando), então o desenho nítido ao soltar em 100% não entrou nessa medida. Parado com a água animando: 100% = 26 fps, 60% = 59.
  - **Leitura:** o chão (terreno, água, relevo) é barato; o custo é das **saídas de tela cheia** — névoa, luz, objetos e clima somam ~52 ms dos ~69 em 100%, as cópias ~10. A fase 2 (juntar saídas) tiraria as cópias e a memória das telas, mas sozinha deixaria ~52 ms em 100%. Proposta ao dono: antes dela, **baratear os passos de saída** (névoa e clima em meia resolução, que são macios; luz já é meia em parte — conferir; objetos guardados quando não há vento na tela) e pôr o **zoom** no teste (a meta fala de arrastar e dar zoom).
  - **Saídas, etapa 1 (feita, combinada com o dono):** névoa (fumaça e véu) e cobertura do clima desenhadas num alvo de **meia resolução** e ampliadas com filtro linear (`drawHalf` no `GroundRenderer`; `FogPass.prepare` faz as máscaras a partir do canvas inteiro e `uMaskScale` no `fogShader.ts` corrige os pixels da máscara por casa). A chuva no ar e o brilho ficam em resolução cheia (riscos finos). Fotos antes/depois iguais a olho (`.dev/fotos/nevoa-antes-zoom.png` × `nevoa-depois-zoom.png`, cena pesada com névoa revelada em 3,3–15,13, zoom 2,07). Teste: passos separados (`fogSmoke`, `fogTint`, `weatherCover`, `weatherAir`, `weatherGlow`, `lightHeights`, `lightMap`, `lightFlames`, `lightTorches`, `propsBelow`, `propsAbove`, `propsCanopyFog`) e **zoom** (`zoom` Nítida × `zoomGesture` Automática, 10 passos afastando e 10 aproximando). No notebook (só proporção, ~1,5 ms de espera por passo): **a névoa nas copas (`propsCanopyFog`) custa 12 ms em 100%** — é o mesmo shader da névoa, em resolução cheia, e é quase tudo do "objetos"; o mapa de luz 15; zoom como na 2.16 = 29 fps, com a fase 1 = 38 (o zoom pesa até no notebook).
  - **PC de mesa, etapa 1** (`docs/desempenho/2026-12-01-diagnostico-pc-mesa-saidas1.json`; visual **aprovado pelo dono**): névoa 20,6 → **6,6 ms** (fumaça 3,4 + véu 3,2), clima 7,4 → 5,4 (cobertura 1,5 + ar 3,9); soma dos passos em 100% 69 → ~57 ms. **Parado com a água animando em 100%: 26 → 40 fps** (60% continua 59). Arraste com a fase 1: 58 fps, p95 17. **Zoom: como na 2.16 = 17 fps; com a fase 1 = 30 fps (p95 67, pior 133)**, com 8,8 ms de processador por desenho (troca de tamanho realocando as texturas: o gesto em 60% e o nítido em 100%). Maiores passos em 100% agora: **névoa nas copas 10,3**, mapa de luz 9,6, cópias 9,6, alturas da luz 5, ar do clima 3,9.
  - **Saídas, etapa 2, fase 1 (feita, esperando o visual e o relatório do dono):** o multiplicador da névoa nas copas é desenhado no alvo de meia resolução e aplicado ampliado com mistura de multiplicação (cor e alfa) sobre os objetos de cima (`drawProps` no `GroundRenderer`; `drawHalf` virou `renderHalf` + `blitHalf`; `FogPass.shadeCanopies` virou `renderCanopyShade`, que só desenha no alvo ligado). Fotos `.dev/fotos/copas-antes.png` × `copas-depois.png` (cena pesada, névoa revelada em 30,8–43,17, área 36,10 14×12, escala 0,8, dpr 1,25): diferença média 2,77 contra 2,63 entre duas fotos seguidas do depois (chuva e chama), ou seja, dentro do ruído. Notebook, 1600 × 900, dpr 1,25 (só proporção): `propsCanopyFog` ~12 → **5,8 ms** (igual à fumaça da névoa, 5,8, que já era meia resolução); no PC de mesa a névoa nas copas era 3× a fumaça (10,3 × 3,4), então o esperado é ~3,5 ms.
  - **Próximo (etapa 2, a combinar com o dono):** (1) ~~névoa nas copas~~ feita; (2) **zoom**: evitar realocar as texturas a cada troca entre 60% e 100% (guardar os dois tamanhos, ou desenhar o gesto num pedaço do canvas cheio com `viewport`) e medir o desenho nítido do fim do zoom; (3) depois, decidir a fase 2 (cópias 9,6 ms + 218 MB de telas 2D) com os números novos.

### B-09 — Animações não param ao arrastar e dar zoom (M) · em espera (depois do B-08)
- **Por quê:** "ao clicar e mover a tela todas as animações travam… a animação cessa e volta de maneira abrupta, não é visualmente agradável". Hoje o relógio da animação sai sem desenhar durante o gesto (`GroundLayer.tsx` ~620, `zoomingRef`/`panningRef`): foi o jeito de segurar o fps.
- **Pronto quando:** água, vento, tochas e clima continuam animando durante arraste e zoom, sem derrubar o fps abaixo da meta do B-08. Se ainda não couber em algum aparelho, a animação desacelera suave (meia taxa) em vez de congelar.
- **Testes:** em tela, gravar arraste e zoom com água e floresta (antes/depois); desempenho, `pan` e `zoom` com animação ligada.
- **Onde mexer:** `client/src/map/ground/GroundLayer.tsx` (relógio da água), depende de como o B-08 guarda as camadas paradas.
- **Notas:** —

### B-10 — Relevo derruba o fps enquanto é pintado (M) · pronto para fazer
- **Por quê:** "adicionar relevo segue tendo uma perda imensa de fps (cai abaixo dos 20); depois de adicionado, volta ao normal". O empacotamento já foi para o Worker (`f5d37e2`); o que sobra é o cálculo na placa a cada traço.
- **Pronto quando:** a causa medida (cronômetro em `ReliefPass` e no Worker); o cálculo dividido em fatias com limite de tempo por quadro (ou fora da linha principal); cenário `relief` com p95 ≤ 33 ms na placa integrada.
- **Testes:** desempenho, `run(["relief"])` antes e depois, com o nome da placa; em tela, pintar um morro com o medidor de fps.
- **Onde mexer:** `client/src/map/ground/reliefPass.ts`, `reliefWorker.ts`, `reliefPack.ts`, `GroundLayer.tsx`. Skill `desempenho` (*Achar a causa de uma piora*).
- **Notas:** —

### B-11 — Ponteiro do mouse por ferramenta (M) · pronto para fazer
- **Por quê:** "fica estranho e pouco intuitivo que estamos usando uma ferramenta de desenho"; com retângulo não há nada indicando que dá para puxar; ao pôr objetos e baús o ponteiro é o normal; ao arrastar o mapa, nada de "mãozinha"; no ping, um ícone que faça sentido. Hoje só as paredes trocam o ponteiro, e quem troca (tokens, objetos, tochas, baús, ao passar o mouse) volta para `""`, não para o da ferramenta.
- **Proposta (padrão único):**
  - *Mover:* `grab`; segurando o mapa, `grabbing`.
  - *Pincel* (terreno, relevo, piso, pintar efeitos, névoa): o círculo do pincel que já existe, mais `crosshair`; em *Retângulo*, `crosshair` com um quadradinho (ponteiro próprio em SVG).
  - *Pôr no mapa* (objetos, baús, tochas, token sendo posto): ponteiro de "pôr" (SVG com +) e o objeto meio transparente seguindo o mouse.
  - *Régua, área, ponte, escada, paredes:* `crosshair`.
  - *Ping:* SVG de exclamação.
  - Ao sair de cima de um token ou objeto, volta o da ferramenta.
- **Pronto quando:** cada ferramenta tem o seu ponteiro, numa função só (`toolCursor`), e os ponteiros SVG seguem o tema; fotos de antes e depois de cada um.
- **Testes:** em tela (skill `teste-visual`), percorrer as ferramentas; unitário não se aplica.
- **Onde mexer:** `client/src/map/BattleMap.tsx` (ferramenta atual, cursores de pincel), `MapProps.tsx`, `MapChests.tsx`, `MapTorches.tsx`, `Token.tsx` (trocam `style.cursor`), `client/src/styles.css`, `client/public/` (SVGs). Skill `interface`.
- **Notas:** —

### B-12 — Prévia transparente ao pôr ponte, escada e área (M) · pronto para fazer
- **Por quê:** ponte e escada: "proponho que fiquem transparentes enquanto são colocadas, para ir vendo como vai ficar; hoje é apenas um retângulo". Área: ver o tamanho só escolhendo o tipo (cone, esfera…), mais transparente, acompanhando o cursor, antes de clicar.
- **Pronto quando:** o rascunho de ponte e escada é desenhado pelo mesmo passo da placa de vídeo, com uns 50% de opacidade, enquanto se arrasta; com a ferramenta *Área* e um tipo escolhido, a forma no tamanho padrão segue o mouse, clara, e o clique/arraste funciona como hoje.
- **Testes:** em tela, arrastar uma ponte e uma escada e passear com cada tipo de área (antes/depois); unitário não se aplica (só cliente).
- **Onde mexer:** `client/src/map/bridge/BridgeLayer.tsx` e `stair/StairLayer.tsx` (hoje o rascunho é `Line` com cor chapada), `ground/bridgePass.ts`, `ground/stairPass.ts` (aceitar o rascunho com opacidade), `BattleMap.tsx` (`bridgeDraft`, `stairDraft`, ferramenta `area`), `AreaShape.tsx`.
- **Notas:** —

### B-13 — Amostras de terreno, piso e ponte com a textura de verdade (M) · pronto para fazer
- **Por quê:** "a imagem que representa cada terreno não tem relação nenhuma com o terreno desenhado em vários casos; o mesmo em pisos". No painel, o terreno usa a aquarela antiga (`terreno/<imagem>.webp` com filtro de CSS, `TerrainOptions.tsx:70`), e piso e ponte usam uma cor chapada (`ColorSwatch`).
- **Pronto quando:** cada amostra mostra um pedaço do desenho de verdade (o mesmo programa da placa de vídeo, como já se faz com os ícones dos objetos, guardado depois da primeira vez); sem placa de vídeo, fica a amostra de hoje.
- **Testes:** em tela, foto do painel *Construir* em Terreno, Piso e Ponte (antes/depois), comparando cada amostra com uma faixa pintada no mapa.
- **Onde mexer:** `client/src/map/terrain/TerrainOptions.tsx`, `floor/FloorOptions.tsx`, `bridge/BridgeOptions.tsx`, `ground/GroundRenderer.ts` (função de amostra como o `propIcon`), `ground/groundOutputs.ts`.
- **Notas:** —

### B-14 — Ícones dos objetos "recarregam" ao abrir o painel (P) · pronto para fazer
- **Por quê:** "a primeira vez que clico em objetos, os itens demoram a mostrar a textura nova; parece que os ícones tomam um reload". No código, `PropIcon` (`MapProps.tsx:264`) desenha primeiro a arte antiga em 2D e troca pela da placa de vídeo quando o programa termina de compilar (tenta de novo a cada 400 ms).
- **Pronto quando:** ao abrir o painel, os ícones aparecem já no desenho novo, ou um espaço vazio discreto até ficarem prontos, nunca o antigo trocando pelo novo. O programa dos objetos compila logo que o mapa abre.
- **Testes:** em tela, abrir *Objetos* logo depois de carregar a página (antes/depois).
- **Onde mexer:** `client/src/map/MapProps.tsx` (`PropIcon`), `client/src/map/props/propPass.ts` (ícone), `ground/GroundRenderer.ts` (aquecer o programa).
- **Notas:** —

### B-15 — Tamanho padrão por objeto (cogumelos menores) (P) · pronto para fazer
- **Por quê:** "grandes esses cogumelos no padrão, podemos diminuir". Todo objeto novo entra com `size: 1` (`BattleMap.tsx:1254`).
- **Pronto quando:** cada tipo de objeto tem o seu tamanho padrão (cogumelos ~0,6; revisar flores, ossos, pedrinhas e outros pequenos junto com o dono), usado ao pôr e no ícone do catálogo.
- **Testes:** unitário, se o padrão for para o `shared` (o servidor aceitar o tamanho padrão dentro de `LIMITS.propSize`); em tela, pôr cada objeto pequeno (antes/depois).
- **Onde mexer:** `shared/src/types.ts` (`PROP_DEFAULTS` ganha `size`), `client/src/map/BattleMap.tsx`, `client/src/map/scatter.ts` (já tem tamanhos próprios). Skill `acao-nova` se mexer no contrato.
- **Notas:** —

### B-16 — Escada sobre o relevo: perspectiva e manchas na madeira (M) · pronto para fazer
- **Por quê:** "a perspectiva da escada ainda está estranha; olha essa interação com o relevo, essas manchas de madeira estão muito estranhas" (foto do dono: escada e ponte de madeira contornando um morro em volta de um lago, com faixas escuras e degraus que não acompanham a encosta).
- **Pronto quando:** a causa das manchas achada (suspeita: sombra do relevo ou de altura caindo sobre a madeira, ou a madeira repetida em faixas pela inclinação) e corrigida; a escada sobre encosta lê como degraus subindo; foto da mesma cena antes/depois aprovada.
- **Testes:** em tela, montar a cena da foto (morro com lago, escada e ponte de madeira em volta) com `rpgDev.cena`; unitário não se aplica.
- **Onde mexer:** `client/src/map/ground/stairShader.ts`, `stairPass.ts`, `bridgeShader.ts`, `heightPass.ts`/`heightCode.ts` (sombras). [design/escadas.md](design/escadas.md), [design/estruturas-ajustes.md](design/estruturas-ajustes.md).
- **Notas:** —

### B-17 — Píer difícil de achar (P) · pronto para fazer
- **Por quê:** "não adicionamos os píers? Não achei." Ele existe: é o *Piso* de tábuas pintado sobre a água, que ganha estacas, sombra e água escura ([design/pontes.md](design/pontes.md)). Ninguém descobre isso sozinho.
- **Pronto quando:** dá para achar o píer pela interface: um botão *Píer* no painel *Ponte* que escolhe *Piso* + tábuas (e o texto de ajuda diz "pinte sobre a água"), ou uma linha de ajuda em *Piso* e *Ponte*. Decidir com o dono qual dos dois.
- **Testes:** em tela, achar e pintar um píer a partir do painel (antes/depois).
- **Onde mexer:** `client/src/map/bridge/BridgeOptions.tsx`, `floor/FloorOptions.tsx`, `client/src/i18n/*.ts`. Skill `interface`.
- **Notas:** —

### B-18 — Texto escapando do painel Som (P) · pronto para fazer
- **Por quê:** o título "EFEITOS (TOCAM UMA VEZ PARA TODOS)" passa da borda do painel lateral (foto do dono).
- **Pronto quando:** o título cabe no painel em pt-BR, en e es (texto mais curto, como "Efeitos (para todos)", com o resto na dica, ou título que quebra linha); conferir os outros títulos de seção do painel lateral na largura mínima.
- **Testes:** em tela, painel Som na largura mínima nos três idiomas.
- **Onde mexer:** `client/src/i18n/pt-BR.ts` (`sound.sfx`), `en.ts`, `es.ts`, o componente do painel Som. Skill `interface`.
- **Notas:** —

### B-19 — Texturas de terreno à altura do mar (G) · pronto para fazer (desenho primeiro, depois do B-08)
- **Por quê:** "as texturas não se conectam, parece desenho no Paint; contraste muito grande entre as texturas com efeito e as estáticas" (foto: mar animado ao lado de grama e areia chapadas, faixas de terra, pedra e lama com borda dura); e "as texturas não melhoram muito no *Automática* nem no *Nítida*". Hoje a base é a aquarela que repete a cada 8 casas, com detalhe por pixel por cima; a borda entre terrenos é ruído com um escurecido.
- **Pronto quando:** desenho com página de teste aprovada (ADR-22) cobrindo: transição entre terrenos (mistura e sombra de contato, não recorte), variação em escala grande (sem a repetição visível), luz e relevo fino que conversam com a água, e o que cada qualidade ganha de fato (o *Nítida* precisa mostrar diferença). Depois, a passagem para o mapa por fases, com medição.
- **Testes:** página de teste (skill `teste-visual`), foto da mesma cena (a da praia do dono) antes/depois em cada qualidade; desempenho, `idle`, `pan` e `zoom`, porque mais arte por pixel pesa, e por isso vem depois do B-08 (com o terreno guardado em textura, a arte mais rica sai de graça ao mover a tela).
- **Onde mexer:** `client/src/map/ground/terrainShader.ts`, `client/src/map/terrain/terrainArt.ts`, `client/public/terreno/`. [design/renderizador-chao.md](design/renderizador-chao.md), memória do padrão de nitidez (Full HD, grão por pixel).
- **Notas:** —

### B-01 — Pintar água 50 vezes ficou mais lento (M) · feito, na branch feat/ajustes-2.17
- **Por quê:** desempenho é prioridade. No teste de desempenho, o cenário `water50` foi de p95 50 ms (2026-11-25, `docs/desempenho/2026-11-25-zoom-agua.json`) para 67 ms (2026-12-01, `2026-12-01-relevo.json`).
- **Pronto quando:** a causa está achada e, se for regressão, o `water50` volta a ≤ 50 ms sem perder o mar aberto nem a costa (2.16) — ou está explicado por que o custo novo é o preço de algo aprovado, com o número registrado.
- **Testes:** `rpgBench.run(["water50"])` antes e depois (e `repeatWater` para separar ruído); testes de água (`server/test/water.test.ts`) verdes; foto do mar aberto e de um lago antes/depois (`rpgDev.cena("mar")`).
- **Onde mexer:** suspeitos são o preenchimento do mar aberto (`SEA_FILL_CELLS` em `shared/src/water.ts`, campo maior a cada traço) e a moldura no Worker (`client/src/map/ground/waterWorker.ts`). Skill `desempenho` (seção *Achar a causa de uma piora*). [design/mar.md](design/mar.md), [design/agua.md](design/agua.md).
- **Notas:** (2026-12-01) **Não é regressão do código; é o ambiente da medição.**
  - A/B no mesmo navegador, 1600 × 900, cada lado com servidor e Vite próprios e limpos (worktrees temporárias, portas 3988/3989 e 5183/5184): `edfe2d7` (o dos 50 ms) deu `repeatWater(50)` p95 50,1 e 50,0; o código atual (2.16.0) deu 50,0 e 50,0, e o `run(["water50"])` deu 50,1 e 50,0 ([2026-12-01-agua-limpo.json](desempenho/2026-12-01-agua-limpo.json)). As tarefas longas de cada ação têm a mesma mediana nos dois (54–56 ms).
  - No dev de sempre (5173/3999), o mesmo código e o mesmo estado da mesa deram 66,6, 66,6 e 83,2. A diferença: havia um **Chrome conectado ao mesmo dev** (o `npm run dev` abre uma aba sozinho, `open: true` em `client/vite.config.ts`). Essa aba entra como mestre, segue a cena de teste e redesenha a cena pesada a cada ação, disputando processador e placa de vídeo com a medição. As medições de 2026-12-01 (`arraste`, `relevo`) provavelmente pegaram isso.
  - Onde vai o tempo de cada ação (para quem for otimizar depois): o `state:full` dispara um render do React no microtask logo após a mensagem do socket (o Zustand usa `useSyncExternalStore`, faixa síncrona); render ~10–20 ms (o shell inteiro, `DesktopShell`, re-renderiza a cada ação; muitos `Box`/`Tooltip` do Mantine) e o resto da tarefa (~30 ms) é commit e efeitos. Os handlers do socket, o ack e o desenho na placa (`GroundRenderer.render` ~2 ms) são baratos. Tudo medido no dev (React em modo de desenvolvimento, mais lento que o empacotado).
  - O p95 do `water50` anda em degraus de quadro (50 = 3 quadros, 66,6 = 4): tarefas de 30–60 ms ficam na fronteira, então uma rodada só não separa piora de ruído.
  - Para não repetir (decisão do dono: skill + aviso no teste): rota de dev `GET /__dev/conexoes` (`server/src/app.ts`, só com `--dev` e só do próprio computador; teste em `server/test/dev-connections.test.ts`) conta as conexões que entraram na mesa; o `rpgBench` (`client/src/bench/bench.ts`) pergunta ao começar, avisa no console se há mais de uma e grava `connections` no relatório do `run`. Skill `desempenho`: passo "Só esta aba na mesa" e o roteiro do A/B com worktree. Conferido no dev com o Chrome aberto: `connections: 2` e o aviso no console. Sem linha no CHANGELOG nem no roteiro de teste: só muda o teste de desempenho do desenvolvimento.

### B-02 — Medir a 2.16 no PC com placa integrada (P) · em espera (depende do dono)
- **Por quê:** os ganhos do bloco de desempenho da 2.16 (arraste no palco, resolução automática, relevo no Worker) só aparecem em máquina fraca; aqui elas não perdem quadros.
- **Pronto quando:** o dono anotou, com *Mostrar fps*, o fps parado, arrastando e com água/clima, e se a *resolução* baixou sozinha; o resultado está nas *Notas* e, se ainda engasgar, há item novo com o caso.
- **Testes:** roteiro em [testes/2.16.md](testes/2.16.md), seção de desempenho.
- **Onde mexer:** nada até o resultado. [adr/ADR-21-resolucao-dinamica-e-qualidade-do-mapa.md](adr/ADR-21-resolucao-dinamica-e-qualidade-do-mapa.md).
- **Notas:** —

### B-03 — Instalador com atualização (G) · em espera (custo, desde 2026-11-04)
- **Por quê:** trocar o executável portátil por instalador com atualização automática ou opcional.
- **Pronto quando:** a definir quando sair da espera. Sem certificado pago o Windows mostra aviso; no Mac, sem assinatura, a atualização automática provavelmente não funciona.
- **Testes:** a definir (empacotamento: `npm run package`, checks de executáveis da CI).
- **Onde mexer:** `scripts/package.mjs`, `desktop/`; skill `publicar-versao`; [adr/ADR-18-app-do-mestre-com-electron.md](adr/ADR-18-app-do-mestre-com-electron.md).
- **Notas:** —

### B-04 — Hospedagem sob demanda, sem VPN (G) · em espera (custo)
- **Por quê:** a VPN incomoda, mas dá para jogar. Decisão já tomada: servidor ligado só durante a sessão (umas 5 horas), sem previsão de comercializar; o mestre salva o arquivo no fim e carrega na próxima, como hoje.
- **Pronto quando:** a definir. Antes: comparar máquina paga por hora, planos gratuitos com conexão em tempo real e túnel a partir do PC do mestre, sem instalar nada nos jogadores; medir envio dos mapas e estabilidade contra a VPN; pesquisar preços na hora.
- **Testes:** a definir.
- **Onde mexer:** imagem Docker e chave de mestre já existem ([adr/ADR-13-docker-como-forma-secundaria-de-rodar.md](adr/ADR-13-docker-como-forma-secundaria-de-rodar.md), [adr/ADR-12-chave-de-mestre-como-alternativa-ao.md](adr/ADR-12-chave-de-mestre-como-alternativa-ao.md)).
- **Notas:** junto com isto: permissão de mestre e jogadores escolhida ao criar a sala.

### B-05 — Assinatura dos executáveis (P) · em espera (certificados pagos)
- **Por quê:** tirar o aviso do SmartScreen no Windows e do Gatekeeper no Mac.
- **Pronto quando:** a definir quando houver certificado.
- **Testes:** release na CI com os executáveis assinados.
- **Onde mexer:** workflow de release, `scripts/package.mjs`; skill `publicar-versao`.
- **Notas:** —

## Ideias

(soltas, sem decisão; sobem para a *Fila* quando o dono decidir)
