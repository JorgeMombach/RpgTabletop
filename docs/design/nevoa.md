# Névoa de guerra na placa de vídeo

Combinado em 2026-11-22, com o dono do projeto, na branch `feat/objetos`. É a **etapa 3 de 4** da troca de motor do mapa (1. [objetos](objetos.md), feita; 2. [sombra por objeto](sombras.md), feita; **3. névoa de guerra**; 4. efeitos e clima), que sai inteira numa versão só. Teste aprovado em [nevoa-teste.html](nevoa-teste.html) (código da página em [nevoa-teste.ts](nevoa-teste.ts)).

## Por quê

O mapa inteiro está indo para o padrão de nitidez do chão (Full HD, detalhe por pixel na placa de vídeo). A névoa de hoje (`Fog.tsx`, `fogRender.ts`) destoa:

- **A borda é mole e em degraus de casa:** o furo é uma imagem montada no processador, com no máximo 5 px por casa, borrada; rente a uma parede, a névoa vaza parede adentro.
- **A fumaça repete:** dois ladrilhos de 256 px no Konva, a 20 quadros por segundo.
- **Pesa:** a imagem do furo é refeita inteira cada vez que a visão muda; em mapa grande, trava.

## O que é

A névoa desenhada na placa de vídeo, como mais um passo do desenho do chão (`GroundRenderer`). Ela é feita a cada quadro, com:

- **fumaça por pixel:** camadas de nuvem que se torcem e andam devagar;
- **borda pela linha de visão de verdade**, cortada pelas casas que o servidor manda.

### Metas

- **Rente às paredes, a borda é firme e reta:** segue a linha de visão, como a luz das tochas, e a fumaça não vaza parede adentro.
  - Num pilar ou cômodo fechado, a fumaça fica dentro das paredes.
- **Onde a visão acaba pelo alcance**, no campo aberto, a borda se desfaz em fiapos que avançam e recuam com a fumaça, até ~1,5 casa.
- **Nunca mostra mais do que o servidor mandou:** só fica limpo o que a linha de visão alcança *e* as casas visíveis que chegaram. Nenhum mob aparece "do nada" no chão já limpo.
- **Fumaça com volume:**
  - **jogador:** tinta escura com reflexo violeta, dobras mais claras, vãos escuros e um relevo leve;
  - **mestre:** a bruma cinza translúcida de hoje (62%). As escadas cobertas aparecem por cima dela, em desenho chapado (B-105, `CoveredStairs.tsx`): embaixo, viravam uma mancha escura.
- **Explorado** (já visto, ninguém olhando agora): o mapa lembrado, escurecido e meio sem cor, com um véu de fumaça que se mexe. A fumaça escura do nunca visto avança só sobre o nunca visto, não sobre o explorado.
- **O que o mestre revela com o pincel** e o explorado seguem as casas, com a borda arredondada e os fiapos, sem os degraus borrados de hoje.
- **60 quadros por segundo:** a visão só é refeita quando ela muda (alguém anda, uma porta abre, o zoom muda); a fumaça lê uma textura de ruído pronta.
- **"Reduzir efeitos":** a fumaça para (a borda continua).

### Não metas

- **A regra da visão não muda:** o servidor continua decidindo casa por casa, em `sightCells` e `updateSight`, e filtrando por elas o que manda. A placa só desenha.
- **"Visto por último aqui"** (`LastSeen.tsx`), o *Cômodo* do pincel, a ferramenta e as opções da névoa ficam como estão.
- **Sem WebGL 2:** a névoa de hoje (`FogLayer`) continua.
- **Efeitos e clima:** etapa 4.

### Anti-metas

- A fumaça atravessando parede, ou saindo de um pilar fechado para o lado visível.
- Mostrar o chão (ou um token) que o servidor não mandou.
- Névoa chapada, sem detalhe, ou com o ladrilho repetido aparecendo.
- O mapa engasgando com a névoa ligada (a página de teste dava poucos quadros antes do ajuste: a visão refeita a cada quadro e ~35 contas de ruído por pixel).

## Caminhos considerados

- **Borda por casa, só mais nítida.** Descartado: continua em degraus rente às paredes.
- **Linha de visão pura.** Descartado: mostra o chão de casas que o servidor ainda não mandou, e o mob surgiria do nada.
- **Linha de visão cortada pelas casas do servidor.** **Escolhida pelo dono** ("a segunda, mas sendo bem bonita").
- **Como construir:**
  - **Um passo novo no desenho do chão.** **Escolhido pelo dono** ("caminho 1"). Aproveita o recorte das tochas e as paredes que já estão na placa, sem trabalho pesado no processador.
  - **Manter o Konva com um furo em resolução maior.** Descartado: continua montando a imagem no processador e com o ladrilho.

## Como fica (a conta da página aprovada)

- **Casas** *(chamada minha, no plano: uma máscara na metade da tela, desenhada com os triângulos de cada trecho de casas (no hex, o polígono de cada uma). Assim a grade hex e o mapa grande saem de graça; na página, era uma textura de 1 ponto por casa)*:
  - **R:** visível agora (`state.battle.sight`), com a pincelada em andamento do mestre (`FogDraft`);
  - **G:** explorado (`fog.explored`, só com a visão dos personagens);
  - **B:** revelado pelo mestre (`fog.revealed`).
  - Refeita só quando uma dessas muda (a chave de hoje, `maskKey`).
- **Recorte da linha de visão** (meia resolução da tela, como a luz; com níveis menores para a borda macia):
  - **R:** o leque de cada aliado no mapa (`lightPolygon` com as paredes que este cliente tem, `lightBlockers`, mais as casas de telhado e os objetos que bloqueiam, `sightVolumes`). O alcance é o da visão dele menos meia diagonal (0,71 casa), para o círculo cair inteiro dentro das casas que o servidor manda e a borda do alcance sair redonda.
  - **G:** o mesmo círculo sem paredes, para saber se a borda ali é de parede (firme) ou de alcance (fiapos).
  - **B e A** *(achado na revisão final)*: à noite, a luz de tochas além da visão, como no servidor. B é o leque longo de quem vê (alcance do dia); A é a área acesa de cada tocha que o cliente conhece (fixas e de quem a carrega à vista). Vale onde os dois se cruzam. Sem isso, um cômodo aceso no fim do corredor, que o servidor mostra, ficava na névoa.
  - Refeito só quando a visão muda.
- **O que fica limpo:** a linha de visão (R) cortada pelas casas visíveis. As casas vão até a beira da casa (`smoothstep(0.2, 0.55)` da leitura linear), para não empurrar a fumaça para dentro do que se vê. Por cima vem o revelado pelo mestre (B).
- **Borda:**
  - **Firme:** linha de visão com ~0,1 casa de borda.
  - **Larga:** ~1,5 casa, para saber onde é a beira.
  - **Fiapos:** o ruído da fumaça empurra o limite para os dois lados na faixa da borda, só fora do círculo do alcance; dentro dele, a borda é de parede e fica com só um respiro (12%).
- **Explorado:** vai até a beira da casa e só se espalha, com o balanço da fumaça, para o lado do nunca visto.
- **Fumaça:**
  - **Ruído:** uma textura de ruído pronta (256 × 256, duas nuvens em R e G, emenda nas bordas, 1 ladrilho = 11 casas), lida em três escalas (grande, média, fina) com o deslocamento de uma nuvem mais lenta.
  - **Relevo:** a nuvem grande comparada com ela mesma, um tico deslocada.
  - **Cores do jogador:**
    - vãos 4, 3, 8;
    - corpo 30, 24, 42;
    - dobras 96, 80, 128.
  - **Cores do mestre:** 92, 88, 110 a 160, 156, 176, e as dobras 232, 230, 240, por cima do mapa a 62%.
  - **Brilho:** a beira da fumaça pega um pouco de luz.
- **Ordem das camadas:** a mesma de hoje (por cima do chão, efeitos, desenhos, paredes e tochas; abaixo dos tokens), como mais uma imagem de saída do chão (como `GroundPropsImage`).
- **Copas por cima dos tokens** (`propsAbove`) *(chamada minha)*: recebem a mesma névoa, porque hoje uma copa em área nunca vista aparece por cima da névoa. O nunca visto a esconde; o explorado a escurece.
- **Desempenho:**
  - a visão (casas e recorte) é refeita só quando muda;
  - a fumaça anda num laço próprio: só a imagem da névoa é refeita, não o chão;
  - parada com "Reduzir efeitos" e no aparelho que não aguenta.
- **Mestre e jogador:** a névoa usa só o que cada um recebe: as casas da visão e as paredes já vêm filtradas pelo servidor.

## Limites conhecidos

- **Degrauzinhos na sombra de pilares e paredes:** onde ela corta as casas na diagonal, alguns trechos curtos saem em degrau. Uma casa vista pela metade fica escondida, porque o servidor não a mandou.
- **Chão iluminado por um mob com tocha fora de vista:** o servidor manda as casas acesas, mas o cliente não sabe dessa tocha. Esse chão fica na névoa até o mob aparecer. O mob em si chega e aparece por cima da névoa, como hoje.
- **Fumaça sobre parede que o jogador ainda não tem:** o servidor não manda paredes não vistas, e a linha de visão do cliente passa por elas. As casas do servidor cortam.

## Casa de telhado como volume (B-77)

*Desenho aprovado pelo dono em 2026-12-23, com as recomendações. As quatro fases foram feitas no mesmo dia.*

Nos *Portões* e na *Cidade*, quem está numa rua vê a outra por cima das casas, e o servidor manda os mobs de lá. O dono decidiu: a casa passa a tapar visão, névoa e luz como um **volume**, com o comportamento da muralha: ela se vê, mas não se vê através dela. Movimento continua livre (ADR-06).

Testado num protótipo no app (servidor, névoa e luz), que foi descartado depois de medir e fotografar.

### A regra

O volume é o **lote** da casa (`HOUSE_SIZE`), girado com ela. A linha de quem vê até uma casa do grid é tapada quando atravessa o volume, com duas exceções:

1. **O próprio telhado se vê.** Uma casa do grid com o meio embaixo do telhado não é tapada pela casa a que pertence.
2. **De cima do telhado, a casa não tapa.** Quem tem o meio do token dentro do volume olha como se aquela casa não existisse. As outras continuam tapando.

### Perguntas do item

**Como o telhado continua aparecendo?** *Recomendo mostrar o telhado inteiro quando se vê um pedaço da beira da casa.* Só com a exceção 1, numa fileira de casas a névoa cortaria os telhados na diagonal: a linha até o fundo da terceira passa pelas duas primeiras. Paredes, objetos e o alcance da visão continuam valendo no telhado, casa por casa; por isso ninguém passa a ver telhado por cima da muralha.

**O que o jogador recebe do servidor?**

- **Visão (`sight`):** as casas do grid pela regra acima. Mob, objeto, efeito, parede e baú da rua de trás deixam de ir, porque já são filtrados por ela.
- **Lista de casas (`houses`):** continua indo inteira para todos, como pontes e navios. O client precisa dela para parar a névoa e a luz; quem esconde o telhado não visto é a névoa. *Limite:* quem abrir as ferramentas do navegador descobre onde há casas, não o que há entre elas.
- **Mob em cima (ou "dentro") da casa:** aparece para quem vê a casa. Para escondê-lo, o mestre usa *Ocultar*, como hoje.

**O que vê um token em cima do telhado?** As ruas dos dois lados, até a próxima casa. Não há altura: de cima de uma casa não se vê por cima da vizinha.

**E uma tocha em cima do telhado?** Ilumina os dois lados. Falta uma parte no desenho da luz: hoje a chama fica a cerca de 1 casa do chão, abaixo do telhado, e quase não clareia nada. A altura dela passa a contar da altura do telhado ali.

**Como a luz para na casa sem apagar o telhado?** O raio da tocha entra na casa e para no **outro lado** dela, não na fachada. O telhado continua com a luz e o sombreado de hoje, e a rua de trás não recebe nada. A chama encostada numa fachada para na beira (`stopAtWall`), para não iluminar de dentro da casa.

**E a sombra que a casa já faz?** Fica igual: a do sol e a das tochas saem do mapa de alturas. Ela já escurecia boa parte do chão de trás; o que o volume tira é a luz que caía nos telhados vizinhos e passava por cima. As casas **não** entram em `sunShadows`, senão a sombra sairia dobrada.

**Casas encostadas:** o volume é o lote, não o telhado desenhado (que tem de 0,1 a 0,2 casa de folga). Assim não sobra fresta entre duas casas vizinhas.

**Em L e a estalagem:** mais de um retângulo por casa, contados como uma casa só. O L tem dois; a estalagem tem três, com o pátio da frente livre. Quem está nesse canto está na rua, não no telhado.

**Tortas e grid hexagonal:** a conta é geométrica e serve às duas grades sem caso especial. Uma casa do grid cortada pelo telhado conta pelo **meio** dela: meio fora, é rua. Assim um mob encostado na parede de trás não aparece pela frente. *Limite:* atrás de uma casa torta ou fora do encaixe, a beira do telhado pode ficar até meia casa sob a névoa, ou meia casa de chão aparecer escurecida, como lembrada.

**A opção por casa:** *Atrapalha a visão* na ferramenta Casa, igual à dos objetos, ligada por padrão. Campo `blocks: boolean` em `House`. Desligada, a casa volta a ser só desenho, com a sombra de hoje.

**Sessões salvas:** a casa de telhado é nova na 2.20 (a 2.19.0 não a tem), então só arquivos de teste ficam sem o campo. Sem ele, vale **ligada**, como no resto do que `parseHouse` completa. O que o grupo já explorou continua explorado.

**Objetos como círculo:** o objeto que atrapalha a visão deixa de ser 8 segmentos e vira um círculo com a mesma área do octógono (raio do pé × 0,95). Em cenas com 29 a 36 desses objetos, contando só a troca, de 1 a 22 casas do grid mudam entre 1.000 e 3.500 vistas, quase todas a mais e na beira das sombras. O objeto continua escondendo o que está nele (o mob dentro da barraca).

**Defeito que já existe, achado aqui:** quem para em cima de uma árvore ou pedra que atrapalha a visão fica cego, vendo só a própria casa do grid. *Recomendo aplicar a exceção 2 também aos objetos:* de cima, o objeto não tapa. De fora nada muda.

### Medido (2026-12-23, notebook, Node, cidade grande com tudo no *Muitas*)

A conta completa de `sightCells`, com as casas vistas em parte e, à noite, as 40 luzes da cena e duas lanternas. Seis personagens espalhados pelas ruas, mediana de 5 rodadas, em ms. Cada célula traz as sementes 1 e 4.

| | Hoje | Como 4 paredes | Volume | **Volume e círculo** |
|---|---|---|---|---|
| Sem marco, dia | 101 / 127 | 158 / 190 | 118 / 118 | **74 / 72** |
| Sem marco, noite | 86 / 97 | 156 / 169 | 95 / 92 | **49 / 49** |
| Canal, dia | 62 / 106 | 77 / 200 | 57 / 82 | **45 / 53** |
| Canal, noite | 143 / 67 | 140 / 146 | 42 / 63 | **29 / 34** |
| Muralha, dia | 132 / 123 | 127 / 137 | 76 / 81 | **47 / 52** |
| Muralha, noite | 123 / 110 | 202 / 128 | 67 / 49 | **38 / 30** |

- **Volume e círculo vão juntos:** só o volume ainda perde para hoje em alguns casos.
- Parte do ganho vem de testar primeiro o que tapou a linha anterior: casas vizinhas costumam ser tapadas pela mesma coisa.
- **Leques da névoa no client:** de 42 a 66 ms para 25 a 45 de dia; de 116 a 169 para 47 a 67 de noite.
- **No build, versão final** ([medição](../desempenho/2026-12-23-b77-telhado.json)): arraste e zoom do mapa a 60 fps, p95 ≤ 17 ms, de dia e de noite, com e sem névoa. Soltar um aliado com névoa: de ~90 para ~59 ms de dia e de ~188 para ~76 de noite. Os leques ainda caíram mais porque cada raio pula as casas fora do rumo dele.

### Muralha

Não muda. No protótipo, nas cenas *Portões* médias com os três níveis de muralha, vistas de dois pontos (a beira de baixo e a área de luta), saem de 35 a 100 casas do grid da visão e **nenhuma casa do grid passou a ser vista** que hoje não se visse. As fases de código levam um teste com o cone do portão e a muralha fechada.

### Onde entra no código

| Peça | Mudança |
|---|---|
| `shared/src/sightVolume.ts` (novo) | os volumes da casa e do objeto, e a conta de cruzar e de parar o raio |
| `shared/src/fog.ts` | `sightCells` recebe os volumes, nas duas grades; sai `propOccluders`. `roomCells` não muda: casa e objeto não fecham cômodo |
| `shared/src/light.ts` | `lightPolygon` e `stopAtWall` recebem os volumes |
| `server/src/sight.ts` | casas na chave (`keyOf`) e na conta |
| `shared/src/house.ts`, `server/src/actions/houses.ts` | o campo `blocks` (o arquivo de sessão já passa por `parseHouse`) |
| `BattleMap.tsx`, `fogGeometry.ts`, `fogPass.ts` | os leques param nos volumes; os telhados entram inteiros na linha de visão, e as casas do servidor cortam os que ninguém vê |
| `lightPass.ts`, `lightSources.ts` | os leques das tochas e das áreas param nos volumes; altura da chama em cima do telhado |
| `HouseOptions.tsx`, i18n | *Atrapalha a visão* |

### Fases, depois da aprovação

1. **Visão no servidor:** volumes, círculos, o campo `blocks`, sessão, testes (rua de trás, encostada, torta, em L, hex, em cima do telhado, opção desligada, sessão sem o campo, muralha) e ADR-28.
2. **Névoa e luz no client:** leques, telhado inteiro, tocha na fachada e em cima do telhado, com fotos.
3. **Opção na ferramenta Casa** e textos nos três idiomas.
4. **Medição no build:** cidade grande, com e sem névoa, de dia e de noite, arraste e zoom.

As fases 1 e 2 entram juntas na versão: só com a primeira, a beira da névoa nas casas sai em degraus do grid e a luz continua passando por cima.

## Página de teste

[nevoa-teste.html](nevoa-teste.html): casa de dois cômodos com portas, campo com pilares, canto revelado pelo mestre e dois aliados andando com visão de 60 ft.
- **Opções:** névoa *Nova* ou *Hoje*; borda *Por casa*, *Linha + casa* ou *Linha pura*; jogador ou mestre; portas; zoom.
- **Aprovada em 2026-11-22**, depois de três ajustes:
  - borda com fiapos e fumaça com volume ("tá bem reta, sem detalhes");
  - 60 quadros por segundo ("o fps tá terrível");
  - a fumaça sem vazar da parede de um pilar ("uma parte do token estaria [visível]").

## Fica para o construtor

- **Grade hexagonal:** o centro e o alcance de cada aliado vêm da geometria (`shapeCenter`, `drawSpan`), como no servidor.
- **Como a névoa entra no `GroundRenderer`:** as entradas (névoa, visão, aliados, objetos que bloqueiam, quem é mestre), o laço da fumaça, e se a imagem da névoa sai junto com a das copas ou à parte.
- **Visão sem os personagens** (`fog.vision` desligado): só o revelado pelo mestre, com a borda por casa e os fiapos.
- Medir no teste do dono antes de lançar (roteiro em `docs/pendencias.md`).
