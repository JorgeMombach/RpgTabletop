# Cachoeira (B-79)

**Status:** segunda versão do desenho (2026-12-23), aprovada pelo dono no mesmo dia. O mapa já desenha a queda (fase 2), e a IA do mestre sabe onde ela está (fase 3). Na primeira, o dono pediu um visual entre o *Véu* e o *Forte* e apontou duas falhas: a queda terminava num corte reto e, no mar, se abria por cima da rocha.

Antes, a rocha do penhasco era desenhada por cima da água, e o rio aparecia cortado. O desenho faz a água cair pela face da escarpa e abrir espuma embaixo.

**Página de teste:** `node docs/design/cachoeira-gerar.mjs`, depois `npm run paginas` e `http://127.0.0.1:5197/cachoeira-teste.html`. O chão, a água, a rocha, a luz e o clima são os do app; só o passo da queda é da página (com o shader do app), para comparar os visuais.

## Decisões para o dono

1. **Automática ou peça?** Recomendado: **automática**. A queda aparece onde a água pintada cruza uma escarpa e some quando o mestre apaga a água ou o relevo.
   - A peça daria escolha (por exemplo, um penhasco sem queda), mas teria de ser alinhada à borda irregular da rocha, girada e esticada à mão, e ficaria solta quando o relevo mudasse. Também pediria ação, permissão, arquivo de sessão e tradução.
2. **Visual:** **meio-termo entre A e C**, como o dono pediu: fios brancos com a água azul aparecendo entre eles e névoa moderada. A página ainda mostra o A (véu, mais azul) e o C (forte, quase todo branco) para comparar. A variação com pedras no meio da queda saiu.
3. **Cenas salvas mudam sozinhas?** Recomendado: **sim, sem opção para desligar**. Uma cena antiga com rio pintado por cima de uma escarpa passa a ter queda ao abrir. O arquivo não muda.

## Regra

Há queda na beira de uma escarpa quando as três condições valem:

- há água por pelo menos 1 casa acima da beira;
- a água continua embaixo até passar o pé da rocha (a face tem 1,15 casa, mais 0,35 de folga);
- a beira com água tem pelo menos 0,75 casa.

A água cai sempre para o lado baixo. Para os lados, a queda vai até onde há água na beira de cima e não passa das pontas; as laterais são desfiadas, com a rocha molhada aparecendo. Só a espuma se espalha um pouco mais. A regra usa só o terreno e o relevo, sem olhar a grade.

| Caso | O que acontece |
|---|---|
| Larga ou estreita | Uma queda por trecho de beira; a mais larga faz mais espuma. |
| Vários níveis | Uma queda por degrau. Vários níveis na mesma beira: uma queda só, com mais espuma, porque a face da rocha também tem uma largura só. |
| Relevo suave (rampa) | Sem queda. |
| Rio diagonal, penhasco redondo | A queda segue a beira. |
| Água funda e mar | Contam como água, em cima ou embaixo. |
| Correnteza contrária ou sem linha | A queda é a mesma. Com a linha contrária, o rio continua correndo para o lado que o mestre desenhou. |
| Lago encostado no pé, ou água que para na beira | Sem queda. |
| Lago num buraco, com sobra de pincel na borda | Sem queda (é para isso que existe a exigência de 1 casa). |
| Neve | A água continua caindo. A neve do clima cobre a rocha, mas não a queda. |
| Gelo | O app não tem água congelada; queda congelada fica de fora. |
| Noite, tochas, caverna | A luz da cena vale para a queda; ela não brilha no escuro. Na cena fechada, a parte azul fica quase preta, como a água; a espuma continua clara. |
| Ponte, navio, objeto, escada | Ficam por cima. |
| Cena hexagonal | Igual (vista em tela no app). |
| *Reduzir efeitos* | A queda aparece parada. |

**Cenas dos geradores:** 312 cenas (13 tipos, 24 sorteios cada) e nenhuma ganharia queda.

## Custo

### No app (2026-12-23)

Mesmo notebook, tela de 1600 × 900 (escala 1,25), qualidade *Automática*, em `docs/desempenho/2026-12-23-b79-cachoeira.json`. "Sem" é o mesmo código com a queda desligada.

| Cena comum (`rpgDev.cena("cachoeira")`, duas quedas, à noite) | Sem | Com |
|---|---|---|
| Parada, inteira e de perto | 60 fps | 60 fps |
| Arraste, inteira / de perto | 58,6 / 59,2 fps | 58,9 / 59,5 fps |
| Zoom, inteira | 58,9 fps | 58,9 fps |
| Zoom de perto (média de 12) | 59,3 fps | 59,0 fps |

- Na cena comum, a régua é cumprida (p95 de 17 ms).
- O passo da queda soma cerca de 0,4 ms por desenho com o mapa inteiro e de 0,7 a 1,1 ms de perto, com uma queda de 16 casas.
- A **cena pesada com cachoeiras** (`rpgBench.falls()`) fica abaixo da régua ao arrastar e dar zoom, **com ou sem a queda**: de 50 a 57 fps na *Automática*. As idas e vindas entre rodadas são maiores que o custo da queda.
- Na cena pesada de sempre, sem queda, `zoom`, `pan`, `firstWater` e `relief` ficaram iguais (p95 de 17 ms).

### Na página de teste

Notebook com placa integrada AMD Radeon, tela de 1440 × 1100 (escala 1,25), visual do meio. Um quadro completo, esperando a placa, com e sem a queda, intercalados:

| Cena | Sem | Com | Diferença |
|---|---|---|---|
| Rio no bosque, tela toda | 15,1 ms | 15,3 ms | 0,2 ms |
| Rio no bosque, de perto (2,6×) | 28,0 ms | 29,7 ms | 1,3 ms |
| Larga (9,6 casas), tela toda | 35,9 ms | 37,1 ms | 1,1 ms |
| Larga, de perto (2,2×) | 59,4 ms | 62,1 ms | 2,1 ms |
| Sem queda | 19,2 ms | 19,3 ms | nada (0,1 ms, dentro do ruído) |

- Os números servem para a **diferença**. A página desenha sempre na resolução cheia, sem a redução automática do app, e por isso o valor total não diz se o app cumpre a régua (≥ 58 fps, p95 ≤ 17 ms).
- Achar as quedas e montar os campos levou de 10 a 50 ms na página, só quando o terreno ou o relevo muda. No app, é feito no Worker.
- Compilar o shader levou cerca de 0,7 s. No app, compila em paralelo e só quando a cena tem queda.
- A primeira versão custava de 5 a 35 ms por quadro, por calcular o ruído ponto a ponto. O ruído pronto numa textura resolveu; não voltar ao calculado.

## Fases

1. **Regra (feita, 2026-12-23):** `shared/src/waterfall.ts`, com os testes em `server/test/waterfall.test.ts`. A página de teste já usa essa.
2. **Mapa (feita, 2026-12-23):** passo novo depois do relevo e antes de navios e pontes, conta no Worker da água, cena `rpgDev.cena("cachoeira")` e medição `rpgBench.falls()`. Conferidos no app: foto da cena para a IA, *Reduzir efeitos*, hexagonal, noite com fogueira, caverna, ponte por cima, relevo suave por cima do penhasco e troca de cena.
3. **MCP e documentos (feita, 2026-12-23):** a planta mostra a queda como faixa branca; o resumo diz a largura, o lugar, quantos níveis e para que lado cai; o guia ensina a conseguir uma, e saiu o aviso de que não existia. A conta leva cerca de 20 ms no servidor numa cena de 60 × 40, e roda duas vezes por resposta (texto e planta).

## Riscos

- **Desempenho com a cena cheia:** a diferença é pequena, mas uma cena com muita água já é pesada hoje. Medido no app: a queda não muda o fps, mas a cena pesada já fica abaixo da régua de perto, com ou sem ela.
- **Primeiro desenho:** a queda pode aparecer um instante depois da rocha, enquanto o shader compila. O passo usa uma saída só, para não repetir o problema do B-45.
- **Borda irregular:** o shader da queda repete a conta da borda da escarpa. Mudou uma, muda a outra.
- **Medir a face pela beira do penhasco inteira (`rim`), não só pela da queda:** com a da queda, as pontas viram círculos e a água invade a rocha no mar. As pontas vêm da beira molhada (`wet`, `lipEnds`).
- **Pintura em andamento:** a conta só roda quando a pincelada termina; pintando relevo, a queda fica como estava até ~1 s depois de soltar (o mesmo atraso da margem). Pintando terreno, ela some junto com a água animada e volta quando a conta chega.
- **Troca de cena:** o relevo da cena nova vai para a água na hora, sem esse atraso; senão, a cena nova mostraria por um instante quedas do relevo da anterior.

## Onde mexer (para a IA)

| O quê | Onde |
|---|---|
| Regra e campo (`findWaterfalls`, `fallField`) | `shared/src/waterfall.ts` (feito) |
| Shader | `client/src/map/ground/fallShader.ts` (a página usa o mesmo) |
| Conta fora da tela | `client/src/map/ground/waterWorker.ts` (`falls` no `WaterResult`; campo em meia precisão) |
| Passo, visual (`FALL_STYLE`) e textura de ruído | `client/src/map/ground/fallPass.ts`, chamado em `GroundRenderer.render()` depois do relevo |
| Distância da margem | textura assada da água, canal azul (`water.bakedImages.data`) |
| Foto da cena para a IA | `settledFor` em `GroundLayer.tsx`: a espera do passo entra em `renderer.busy` (feito) |
| Quedas da área, para a IA | `fallsIn` em `server/src/mcp/ground.ts`; planta em `plan.ts`, texto em `summary.ts`, guia em `guide.ts`; testes em `mcp-edit.test.ts` |
