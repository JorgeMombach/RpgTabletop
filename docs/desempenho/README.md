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
| `keyPan` | segura o D por 1 s (o mapa anda pelo teclado) |
| `firstWater` | o primeiro lago da cena |
| `water50` | 50 vezes: traço de água, correnteza e desfazer os dois |
| `relief` | um morro e uma duna, até terminar de calcular |
| `forestWind` | 5 s parado com a floresta balançando |
| `tokenDrag` | arrasta um token 6 casas, larga (pouso com poeira) e volta (B-29); falha se o token não chegar |
| `tokenSlide` | o token muda de casa 4 vezes sem arraste, como chega de outro jogador (deslize e pouso, B-29) |
| `attacks` | 8 ataques com 2 alvos cada, de uma vez, e depois os 8 danos (efeitos de ataque, B-30; dados 3D desligados no cenário). O p95 é das 16 rolagens chegando, não do efeito: sem alvo dá o mesmo (2026-12-14) |
| `dayCycle` | o dia inteiro em passos de 15 min, um envio a cada 120 ms, o ritmo do arraste no relógio do mapa (B-31). No dev o p95 é o custo de cada envio do estado no React de desenvolvimento (~150 ms na cena pesada, o chat dá o mesmo); no build de produção deu p95 33 ms (2026-12-14) |
| `wind` | o vento de 0° a 60°, a -60° e de volta, um envio a cada 120 ms, como quem arrasta o controle do vento (B-38) |
| `chat` | 12 mensagens no chat, uma a cada 300 ms: envio do estado que não muda nada do mapa (B-38) |

**Medir no build:** o React de desenvolvimento exagera o custo de cada envio do estado (~150 ms no dev contra ~30 ms no build). Para o que pesa na interface, gere o build com o teste dentro e rode o servidor dele: `VITE_BENCH=1 npm run build` (no Git Bash) e `node dist/server.cjs --port 3998 --no-open`, depois abra `http://localhost:3998/?bench`. Sem o `--dev` não há a rota que conta as conexões (`connections` sai `null`): confira à mão que só essa aba está na mesa. Não publique esse build.

Os números de cada cenário:
- **tempo entre quadros:** mediana, piores 5% e o pior, em ms (16,7 = 60 quadros por segundo);
- **memória do JS:** em MB;
- **objetos vivos na placa de vídeo:** texturas, buffers, programas e framebuffers.

Compare sempre medições com o mesmo tamanho de tela (`screen` no arquivo). E só medições com uma conexão na mesa (`connections: 1`; os arquivos antes de 2026-12-01 não têm o campo): outra aba do app aberta redesenha a cena junto e piora os números.
