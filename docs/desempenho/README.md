# Medições de desempenho

Resultados do teste repetível do mapa (`?bench` no app em desenvolvimento), um arquivo por medição: `AAAA-MM-DD-<rótulo>.json`. Como rodar e comparar está na skill `.claude/skills/desempenho/SKILL.md`. O porquê e as metas estão em [docs/design/desempenho.md](../design/desempenho.md).

Cada medição monta a mesma cena pesada, numa cena nova apagada no fim:
- 60 × 40 casas, com rio, relevo e dunas;
- 300 árvores;
- 20 tochas;
- 6 cômodos;
- névoa;
- chuva à noite.

Depois ela mede 8 situações:

| Cenário | O que faz |
|---|---|
| `idle` | 3 s parado |
| `zoom` | 40 passos da rodinha, 20 para dentro e 20 para fora |
| `pan` | arrasta o mapa 600 px (até 2026-12-01 os eventos não arrastavam o palco: os `pan` antigos mediram o mapa parado) |
| `fastPan` | arrasta o mapa indo e voltando a ~2400 px/s por 3 s (B-63: arrastar rápido) |
| `keyPan` | segura o D por 1 s (o mapa anda pelo teclado) |
| `firstWater` | o primeiro lago da cena |
| `water50` | 50 vezes: traço de água, correnteza e desfazer os dois |
| `relief` | um morro e uma duna, até terminar de calcular |
| `forestWind` | 5 s parado com a floresta balançando |
| `tokenDrag` | arrasta um token 6 casas, larga (pouso com poeira) e volta (B-29); falha se o token não chegar |
| `torchTokenDrag` | o mesmo arraste com tocha no token: a luz anda junto |
| `groupDrag` | o arraste do `tokenDrag` com 8 tokens escolhidos, todos juntos (B-86) |
| `torchGroupDrag` | o mesmo, com tocha em 2 dos 8 |
| `tokenSlide` | o token muda de casa 4 vezes sem arraste, como chega de outro jogador (deslize e pouso, B-29) |
| `attacks` | 8 ataques com 2 alvos cada, de uma vez, e depois os 8 danos (efeitos de ataque, B-30; dados 3D desligados no cenário). O p95 é das 16 rolagens chegando, não do efeito: sem alvo dá o mesmo (2026-12-14) |
| `areaDamage` | três danos seguidos numa bola de fogo com 30 mobs dentro (B-87): o impacto em todos e a linha do log com 30 alvos; dados 3D desligados |
| `dayCycle` | o dia inteiro em ~11,5 s a partir da hora da cena, como o relógio do mapa faz desde o B-38: hora local no chão (no máximo a cada 120 ms) e um envio ao servidor a cada 500 ms. Build, notebook: p95 17 ms (2026-12-15; até o B-38 era um envio a cada 120 ms, p95 67). Na página recém-aberta o primeiro nascer do sol engasga uma vez (ver `docs/pendencias.md`): compare a segunda rodada |
| `rpgBench.world(estilo)` | à parte do `run()`: um mundo de semente fixa (B-36), parado, zoom e arrastes, inteiro e de perto (~30 s) |
| `dayCycleWatch` | o mesmo giro visto por quem só recebe (jogador): um envio a cada 500 ms, saltos de ~1 h com a troca suave da luz (B-38). Build, notebook: p95 34 ms |
| `wind` | o vento de 0° a 60°, a -60° e de volta, um envio a cada 120 ms, como quem arrasta o controle do vento (B-38) |
| `chat` | 12 mensagens no chat, uma a cada 300 ms: envio do estado que não muda nada do mapa (B-38) |

À parte, `rpgBench.ships(qualidade, frota)` (B-37, ~4 min) mede a cena pesada com mar sem navio e com quatro (`"schooners"`, o padrão, `"galleons"` ou `"mixed"`, dois de cada), e a ferramenta *Navio* aberta. `"auto"` mostra o que a pessoa sente; `"sharp"` prende a resolução em 100% e mostra o custo. No `"auto"`, **clique na página antes de começar**: sem o foco o regulador não baixa a resolução, e a rodada sai como se fosse nítida.

`rpgBench.falls(qualidade)` (B-79, ~1 min) mede a cena pesada com duas cachoeiras, uma delas de 16 casas de largura: parada, arraste e zoom, inteira e de perto, e o custo de cada passo.

`rpgBench.markers(voltas)` (B-91, ~35 s por volta) mede a cena pesada sem e com 60 marcadores, em voltas alternadas: parada, com a vez pulsando num token perto deles, arraste do mapa, zoom e arraste de token.

`rpgBench.kits(voltas)` (B-89, ~40 s com 3 voltas) mede a cena pesada com o mouse passeando e no zoom, sem e com a silhueta de um conjunto da cena inteira, e o tempo de montar a silhueta.

`rpgBench.zones(voltas, poucas)` (B-93, ~45 s por volta) mede os mesmos casos dos marcadores, sem e com 30 zonas com gatilho cobrindo o mapa inteiro; com `poucas` em `true`, com 8 pequenas. O zoom sai de uns 75 quadros: compare a média de várias voltas, porque uma só engana.

`rpgBench.building(voltas)` (B-103, ~1 min com 2 voltas) mede a cena pesada à noite com o mapa na mão e com a ferramenta *Paredes*, que clareia o mapa do mestre, e o tempo de clarear e voltar.

`rpgBench.storeys(voltas)` (B-88, ~1 min com 2 voltas) mede arraste e zoom da cena pesada com um andar e com cinco iguais, um personagem em três deles, e o tempo de trocar de andar ao lado do de trocar de cena (`calmMs`: quando acaba o último quadro lento).

`rpgBench.bigScreen(voltas)` (B-94, ~1 min por volta) mede a cena pesada em combate, sem e com o telão aberto no mesmo computador, e os quadros das duas janelas: parada, arraste, zoom e a vez passando (a câmera do telão atravessa o mapa). Libere as janelas pop-up do endereço, deixe as duas janelas à vista e o foco na mesa: com ele no telão, o regulador da mesa não trabalha.

**Medir no build:** o React de desenvolvimento exagera o custo de cada envio do estado (~150 ms no dev contra ~30 ms no build). Para o que pesa na interface, gere o build com o teste dentro e rode o servidor dele: `VITE_BENCH=1 npm run build` (no Git Bash) e `node dist/server.cjs --port 3998 --no-open`, depois abra `http://localhost:3998/?bench`. Sem o `--dev` não há a rota que conta as conexões (`connections` sai `null`): confira à mão que só essa aba está na mesa. Não publique esse build.

Os números de cada cenário:
- **tempo entre quadros:** mediana, piores 5% e o pior, em ms (16,7 = 60 quadros por segundo);
- **memória do JS:** em MB;
- **objetos vivos na placa de vídeo:** texturas, buffers, programas e framebuffers.

Compare sempre medições com o mesmo tamanho de tela (`screen` no arquivo). E só medições com uma conexão na mesa (`connections: 1`; os arquivos antes de 2026-12-01 não têm o campo): outra aba do app aberta redesenha a cena junto e piora os números.
