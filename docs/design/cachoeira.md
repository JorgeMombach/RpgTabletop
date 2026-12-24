# Cachoeira (B-79)

**Status:** segunda versão do desenho (2026-12-23), aprovada pelo dono no mesmo dia. No app, só a regra; o mapa ainda não desenha a queda. Na primeira, o dono pediu um visual entre o *Véu* e o *Forte* e apontou duas falhas: a queda terminava num corte reto e, no mar, se abria por cima da rocha.

Hoje a rocha do penhasco é desenhada por cima da água, e o rio aparece cortado. O desenho faz a água cair pela face da escarpa e abrir espuma embaixo.

**Página de teste:** `node docs/design/cachoeira-gerar.mjs`, depois `npm run paginas` e `http://127.0.0.1:5197/cachoeira-teste.html`. O chão, a água, a rocha, a luz e o clima são os do app; só o passo da queda é novo.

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
| Noite, tochas, caverna | A luz da cena vale para a queda; ela não brilha no escuro. |
| Ponte, navio, objeto, escada | Ficam por cima. |
| Cena hexagonal | Igual (pela regra; ainda não vista em tela). |
| *Reduzir efeitos* | A queda aparece parada. |

**Cenas dos geradores:** 312 cenas (13 tipos, 24 sorteios cada) e nenhuma ganharia queda.

## Custo

Notebook com placa integrada AMD Radeon, tela de 1440 × 1100 (escala 1,25), visual do meio. Um quadro completo, esperando a placa, com e sem a queda, intercalados:

| Cena | Sem | Com | Diferença |
|---|---|---|---|
| Rio no bosque, tela toda | 15,1 ms | 15,3 ms | 0,2 ms |
| Rio no bosque, de perto (2,6×) | 28,0 ms | 29,7 ms | 1,3 ms |
| Larga (9,6 casas), tela toda | 35,9 ms | 37,1 ms | 1,1 ms |
| Larga, de perto (2,2×) | 59,4 ms | 62,1 ms | 2,1 ms |
| Sem queda | 19,2 ms | 19,3 ms | nada (0,1 ms, dentro do ruído) |

- Os números servem para a **diferença**. A página desenha sempre na resolução cheia, sem a redução automática do app, e por isso o valor total não diz se o app cumpre a régua (≥ 58 fps, p95 ≤ 17 ms).
- Achar as quedas e montar os campos levou de 10 a 50 ms na página, só quando o terreno ou o relevo muda. No app, vai para o Worker.
- Compilar o shader levou cerca de 0,7 s. No app, compila em paralelo e só quando a cena tem queda.
- A primeira versão custava de 5 a 35 ms por quadro, por calcular o ruído ponto a ponto. O ruído pronto numa textura resolveu; não voltar ao calculado.

## Fases

1. **Regra (feita, 2026-12-23):** `shared/src/waterfall.ts`, com os testes em `server/test/waterfall.test.ts`. A página de teste já usa essa.
2. **Mapa:** passo novo depois do relevo e antes de navios e pontes, conta no Worker, cena `rpgDev.cena("cachoeira")`, espera na foto da cena, *Reduzir efeitos*, hexagonal em tela, medição no app antes e depois.
3. **MCP e documentos:** planta e resumo da IA dizem onde há queda; sai do guia o aviso de que não existe cachoeira; `mcp.md`, `agua.md` e `relevo.md`.

## Riscos

- **Desempenho com a cena cheia:** a diferença é pequena, mas uma cena com muita água já é pesada hoje. Só a medição no app confirma a régua.
- **Primeiro desenho:** a queda pode aparecer um instante depois da rocha, enquanto o shader compila. O passo usa uma saída só, para não repetir o problema do B-45.
- **Borda irregular:** o shader da queda repete a conta da borda da escarpa. Mudou uma, muda a outra.
- **Medir a face pela beira do penhasco inteira (`rim`), não só pela da queda:** com a da queda, as pontas viram círculos e a água invade a rocha no mar. As pontas vêm da beira molhada (`wet`, `lipEnds`).
- **Pintura em andamento:** a conta só roda quando a pincelada termina; durante o gesto, a queda fica como estava.

## Onde mexer (para a IA)

| O quê | Onde |
|---|---|
| Regra e campo (`findWaterfalls`, `fallField`) | `shared/src/waterfall.ts` (feito) |
| Shader | `docs/design/cachoeira-glsl.ts` → `client/src/map/ground/fallShader.ts` |
| Passo e textura de ruído (`FallPass`, `noiseTexture` em `cachoeira-teste.ts`) | `client/src/map/ground/fallPass.ts`, chamado em `GroundRenderer.render()` depois do relevo |
| Distância da margem | textura assada da água, canal azul (`water.bakedImages.data`) |
| Foto da cena para a IA | `settledFor` em `GroundLayer.tsx`: a espera do passo entra em `renderer.busy` |
| Aviso do MCP | `server/src/mcp/guide.ts` e testes `mcp.test.ts`, `mcp-edit.test.ts` |
| Planta e resumo da IA | `server/src/mcp/plan.ts` |
