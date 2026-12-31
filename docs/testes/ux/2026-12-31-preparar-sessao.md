# Avaliação de UX: preparar a sessão de sábado (2026-12-31)

Segunda [avaliação de UX](../../design/ux.md) como mestre (B-108), na branch `feat/personagem-no-mapa` (2.27.1 mais o *Não lançado*), com **uma rodada**.

## Resumo

- **Quem usou:** o agente, no papel de um mestre que joga com caderno e nunca abriu o app. Computador, 1280 × 800, em português, na disposição *Colunas* e no tema Forja. Recusou o tutorial.
- **Resultado:** concluiu cinco dos seis objetivos sozinho. Voltou para a estrada, mas **não conseguiu conferir o que os jogadores veem**.
- **Leitura principal:** montar é rápido e agrada. O que falha é a **confiança no que ficou pronto**: ver com os olhos do jogador, enxergar os bandidos à noite e saber que os escondidos ainda estão fora do mapa.
- **Achados:** 8 apontados. Na conferência, 6 confirmados e 2 confirmados em parte. Um bug apontado não se repetiu.
- **Conferido no fim:** quatro bandidos no mapa, dois deles ocultos, com 11 de vida, CA 12 e o ataque certo; dois lugares; estrada em uso, à noite e com chuva forte.
- **Gasto do agente:** 160 mil tokens, 273 usos de ferramenta, 8 minutos e meio.
- **Endereço usado:** `127.0.0.3`. A próxima rodada começa em `127.0.0.4`.

**Limite:** com uma rodada só, tudo aqui apareceu em 1 de 1.

## Por objetivo

Os números são sinal, não nota. O mínimo foi contado pelos passos do agente, sem refazer tudo na tela.

| Objetivo | Resultado | Cliques | Mínimo | Sem efeito | Caminhos errados | Hesitações |
|---|---|---|---|---|---|---|
| 1. Estrada na mata, noite e chuva | sozinho | 26 | cerca de 14 | 3 | 1 | 1 |
| 2. Bandido no programa e no mapa | sozinho | 15 | 15 | 0 | 0 | 0 |
| 3. Dois bandidos escondidos | sozinho | 9 | 5 | 0 | 0 | 1 |
| 4. Esconderijo com paredes e porta | sozinho | 18 | cerca de 13 | 1 | 0 | 2 |
| 5. Voltar e conferir a visão dos jogadores | **metade** | 13 | não há caminho direto | 0 | 4 | 1, longa |
| 6. Achar onde guardar | sozinho | 0 | 0 | 0 | 0 | 0 |

- **Objetivo 3:** o mínimo usa o *Colocar no mapa* do aviso, que dura 12 segundos. O agente não o usou e foi procurar os ocultos na lista *Mobs*, em *Jogar*.
- **Objetivo 5:** sozinho na mesa, só o telão mostra a visão dos jogadores.

## Problemas

As fotos estão em `.dev/ux/2026-12-31-preparar-sessao/`, fora do Git.

### 1. Sem jogador na mesa, não há como ver como jogador · gravidade 3

- **Tentava:** ter certeza de que os dois bandidos escondidos não aparecem.
- **Aconteceu:** 12 cliques em cinco lugares, até a busca. "Ver como" não acha nada.
- **Na conferência:** o app tem *Ver como jogador*, na Névoa e na lista de jogadores, mas ele **só aparece com algum jogador na mesa**. Quem prepara está sempre sozinho. Resta o telão, recolhido em *Convidar* › *Mostrar numa TV ou projetor*, onde ninguém procura isso.
- **Fotos:** `1-busca-ver-como`, `1-telao`.

### 2. À noite, o mapa escurece na hora de posicionar · gravidade 3

- **Tentava:** pôr os bandidos perto da estrada e ver onde ficaram.
- **Aconteceu:** com *Terreno* ou *Objetos* na mão, tudo se vê. Ao clicar em *Colocar no mapa*, o mapa ficou quase preto. Os bandidos viram pontinhos, e não dá para distinguir os ocultos.
- **Na conferência:** confirmado. O mestre ter um brilho mínimo e o mapa clarear só com as ferramentas do *Construir* é **decisão do dono** ([luz.md](../../design/luz.md)). O que ela não previu é que pôr gente no mapa também é construir a cena.
- **Fotos:** `2-noite-antes`, `2-noite-depois`.

### 3. Os ocultos ficam fora do mapa sem lembrete · gravidade 3

- **Tentava:** pôr os quatro bandidos.
- **Aconteceu:** o botão *Colocar no mapa (2)* contou só os visíveis e sumiu depois deles. Metade da emboscada continuou fora do mapa.
- **Na conferência:** confirmado. **O botão é de hoje** (ajustes do QA), e deixar os ocultos de fora foi escolha minha, porque eles não entram na iniciativa. Para uma emboscada, a escolha está errada. O aviso de 12 segundos também não diz que são ocultos.
- **Fotos:** `3-ocultos-aviso`, `3-ocultos-botao-sumiu`.

### 4. O relógio do céu fica por cima do mapa · gravidade 2 (o agente deu 3)

- **Tentava:** seguir o trabalho depois de escolher noite e chuva.
- **Aconteceu:** o relógio continuou aberto ao trocar de aba, de modo e de lugar, e cobriu até a instrução "Clique onde aparece Bandido 1".
- **Na conferência:** confirmado em parte. Um clique no chão vazio **fecha**, mas só com a ferramenta *Mover*. Com a *Névoa* na mão, não fechou. Não há X; o miolo fecha, e só a dica do mouse diz isso.
- **Fotos:** `4-relogio-instrucao`, `4-relogio-paredes`.

### 5. Floresta perto da borda perde a pincelada inteira · gravidade 2

- **Tentava:** encher de árvores os dois lados da estrada.
- **Aconteceu:** duas pinceladas longas sumiram, com o aviso "Fora da moldura".
- **Na conferência:** confirmado, com o centro do pincel dentro. Basta **uma** árvore cair fora para o servidor recusar todas. O *Terreno* corta o que passa e pinta o resto.
- **Foto:** `5-floresta-fora`.

### 6. A barra e o painel do *Construir* cobrem a ponta do mapa · gravidade 2

- **Aconteceu:** no enquadramento inicial, a ponta esquerda fica debaixo da barra de ícones. Traço que começa ali não sai, e nada avisa.
- **Na conferência:** a barra cobre mesmo uma faixa do mapa. O traço perdido não foi refeito. O painel já recolhe com a seta (caso 4 da B-71), e o agente a usou.
- **Foto:** `6-barra-cobre`.

### 7. Catorze ícones do *Construir* sem nome · gravidade 2

- **Tentava:** achar o chão de grama e terra.
- **Aconteceu:** abriu *Paredes* por engano e passou o mouse em cinco ícones até achar *Terreno*.
- **Na conferência:** confirmado em *Colunas*. O nome só aparece na dica do mouse. Não achei decisão do dono sobre isso.
- **Foto:** `7-icones`.

### 8. *Modelo* e *template* são a mesma coisa · gravidade 1

- A aba diz *Meus modelos*; os botões, *+ Template* e *Criar template*. Confirmado na tela.
- **Foto:** `8-template`.

## Botões pequenos

Medidos em quatro telas (*Objetos* aberto, relógio aberto, *Cenas e mapa* e *Combate*). **Um reprovado:** as contas da intensidade, no relógio (53 × 16 px), coladas no miolo que o fecha. *Lua*, *Lugar fechado* e o som da chuva têm 15 px de altura, com espaço em volta.

## Casos sugeridos para a B-71

O dono escolheu os cinco no mesmo dia, e estão feitos na `feat/personagem-no-mapa` ([B-71](../../backlog.md)).

| Caso | Hoje | Proposta |
|---|---|---|
| 11. **Conferir a visão dos jogadores sozinho** | só pelo telão, em 4 ou 5 cliques, se a pessoa adivinhar | *Ver como jogador* funciona sem ninguém na mesa ("um jogador qualquer") e está na busca |
| 12. **Ocultos no lembrete** | *Colocar no mapa* ignora os ocultos | o botão conta todos e diz quantos são ocultos; o aviso também diz |
| 13. **Claro ao posicionar** | o mapa escurece ao pôr alguém | o mapa clareia para o mestre também enquanto ele põe alguém no mapa, como nas ferramentas do *Construir* |
| 14. **Relógio que sai da frente** | fecha só no miolo, com Esc ou no chão com *Mover* | um X, e fechar ao pegar uma ferramenta ou pôr alguém no mapa |
| 15. **Floresta até a borda** | uma árvore fora derruba a pincelada | descartar só as de fora, como o *Terreno* |

Ficam para depois, se o dono quiser: nomes nos ícones do *Construir* (7), a barra sobre o mapa (6) e trocar *template* por *modelo* (8).

## Descartados na conferência

- **"*Jogar* › *Cena* abre rolada no meio":** não se repetiu; abriu no começo.
- **Arrastar o mob da lista falhou duas vezes:** o próprio agente suspeita da ferramenta. Não refeito.
- **Telão bloqueado:** foi o navegador do teste. O app avisou certo.

## Funcionou bem

A ficha do bandido, com os campos do caderno; quantidade e *Adicionar ocultos* no mesmo lugar; noite e chuva em dois cliques; a estrada num arraste; a troca de lugar, sem perder nada; e *Salvar* sempre à vista, com o sinal de pendência.
