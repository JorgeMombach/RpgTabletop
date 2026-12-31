# Avaliação de UX: jogador novo, no celular (2026-12-31)

Segunda avaliação da [B-108](../../design/ux.md), com **uma rodada**, no código da `feat/personagem-no-mapa` (2.27.1 com os casos 1 a 5 da B-71).

## Resumo

- **Quem usou:** o agente, no papel de quem joga RPG de papel e nunca abriu o app. Tela de celular (375 × 812), em português. Recusou o tutorial.
- **A mesa:** um mestre automático montou a cena, chamou a luta e jogou pelos outros.
- **Resultado:** concluiu os cinco objetivos, com 36 cliques pela tabela dele (o texto do agente diz 28; a tabela é a que vale).
- **Leitura principal:** o que veio da B-71 funcionou: *Rolar dano*, *Aplicar* e a mira foram elogiados. O que falta no celular é **trazer para a tela aberta o que o jogador precisa fazer agora**: rolar a iniciativa, entrar no mapa, atacar e passar a vez moram cada um numa aba.
- **Achados:** 5 problemas, todos confirmados na conferência.
- **Gasto do agente:** 90 mil tokens, 102 usos de ferramenta, 4 minutos. A estimativa era de 215 a 345 mil.
- **Endereços já usados:** `127.0.0.2` (rodada) e `127.0.0.10` (conferência). A próxima rodada começa em `127.0.0.3`.

**Limites:** uma rodada só. É um navegador de computador do tamanho de um celular: dedo, teclado do aparelho e iPhone ficaram de fora.

## Por objetivo

Os números são sinal, não nota. O mínimo foi contado pelos passos, sem refazer cada um na tela.

| Objetivo | Resultado | Cliques | Mínimo | Sem efeito | Caminhos errados | Hesitações |
|---|---|---|---|---|---|---|
| 1. Entrar e criar a personagem com o ataque | sozinho | 14 | 13 | 0 | 0 | 0 |
| 2. Entrar no mapa e na luta | sozinho | 8 | 5 | 1 | 2 | 2 |
| 3. Andar, atacar, dar dano e passar a vez | sozinho | 12 | 10 | 0 | 1 | 2 |
| 4. Acertar a vida depois do golpe | com o aviso *Aplicar* | 1 | 1 | 0 | 0 | 0 |
| 5. Achar o que o Thorin tirou | sozinho | 1 | 1 | 0 | 0 | 0 |

- **Objetivo 5** ficou mais fácil do que seria: o agente já tinha visto o número de relance.

## Problemas

As fotos estão em `.dev/ux/2026-12-31-jogador-novo/`, fora do Git.

### 1. Ninguém mostra ao jogador onde rolar a iniciativa · gravidade 3

- **Tentava:** atender ao "Rolem a iniciativa" do mestre, que chegou pelo chat.
- **Aconteceu:** *Ver*, no aviso da mensagem, abriu os *Dados*, onde nada fala de iniciativa. O botão estava em *Combate*: um dado sem texto ao lado do nome.
- **Na conferência:** antes de a luta começar, o app não avisa que falta a iniciativa. Com ela andando, a faixa *Rolar iniciativa* só aparece na aba *Ficha*; as outras abas não acendem nem dizem nada. O d20 dos *Dados* não entra na ordem.
- **Por que confunde:** a pessoa rola o d20 livre, acha que cumpriu e a mesa fica esperando.
- **Fotos:** `p1-ver-leva-aos-dados.jpg`, `p1-iniciativa-em-combate.jpg`

### 2. Na sua vez, o mapa não mostra como atacar · gravidade 3

- **Tentava:** atacar tocando no goblin.
- **Aconteceu:** o goblin só ficou selecionado, e a *Ficha* trocou a Luna por ele. Da intenção até a rolagem do acerto foram 7 cliques, passando por *Mapa*, *Ficha*, *Mapa* e *Dados*.
- **Na conferência:** o caminho curto tem 5 (*Dados*, *Mirar*, goblin, *Ir aos dados*, `+4`), e ainda assim troca de aba três vezes. O toque que só seleciona é decisão do dono (2026-12-14), que recusou a barra flutuante no token.
- **Por que confunde:** o topo diz *Sua vez!*, mas o mapa não diz o que fazer com ela.
- **Foto:** `p2-goblin-tocado.jpg`

### 3. O botão de ataque mais chamativo rola sem o bônus · gravidade 3

- **Tentava:** atirar com o arco (+4).
- **Aconteceu:** *Rolar ataque*, grande e dourado, estava com `+ 0`. O certo era o `+4` pequeno na linha do arco. Hesitou e acertou.
- **Na conferência:** o campo só recebe o bônus depois que um ataque da ficha é usado uma vez. Com um ataque só na ficha, continua em zero, e nada avisa.
- **Foto:** `p3-rolar-ataque-mais-zero.jpg`

### 4. *Colocar no mapa* some logo depois de criar o personagem · gravidade 2

- **Tentava:** pôr a Luna no mapa depois de cadastrar o arco.
- **Aconteceu:** foi à aba *Mapa*, que não falava dela.
- **Na conferência:** o aviso de criado dura 12 segundos, menos que cadastrar um ataque. A ficha abre já rolada para baixo, porque guarda a posição do formulário, e esconde o botão do topo. No *Mapa*, nada diz que falta colocar alguém.
- **Fotos:** `p4-ficha-rolada.jpg`, `p4-mapa-sem-pista.jpg`

### 5. *Passar a vez* só existe na aba *Combate* · gravidade 2

- **Tentava:** encerrar o turno a partir do mapa.
- **Aconteceu:** achou de primeira, pelo ponto da aba, mas é uma troca de tela em todo turno.
- **Foto:** `p5-sua-vez-no-mapa.jpg`

## Botões pequenos

- **Nenhum reprovado** pela regra de 24 px com espaço livre, mas o combinado para o celular (B-106) é de 36 a 44 px, e estes ficam abaixo:
  - *Ação*, *Ação bônus*, *Movimento* e *Reação*, em *Combate*: 23 px de altura.
  - Os botões de acerto e dano de cada ataque, em *Dados*: 34 px.
  - O valor da iniciativa: 34 × 32 px.
- **Tokens:** com o mapa inteiro na tela, têm uns 20 a 25 px, estimados pelo agente. Aproximar resolve.

## Casos sugeridos para a B-71

| # | Caso | Hoje | Mais curto |
|---|---|---|---|
| 6 | **Chamar para a iniciativa** | *Ver* › *Dados* › procurar › *Combate* › dado sem nome | Faixa *Rolar iniciativa* em qualquer aba, assim que a iniciativa do mestre sair |
| 7 | **Agir pelo mapa na sua vez** | *Atacar* e *Passar a vez* em outras abas | Dois botões no pé do mapa, só na sua vez: *Atacar* (liga a mira) e *Passar a vez*. Resolve os problemas 2 e 5 sem mexer no toque do token |
| 8 | ***Rolar ataque* com o bônus certo** | Campo em `+ 0` ao lado de um ataque `+4` | Com ataques na ficha, o campo já vem com o primeiro, e o dourado diz qual é |
| 9 | **Lembrar quem está fora do mapa** | Aviso de 12 s e botão fora da vista | A ficha abre no topo, e o *Mapa* mostra *Colocar Luna no mapa* até ela entrar |
| 10 | **Botões de luta do tamanho do dedo** | 23 e 34 px | Pelo menos 36 px no celular |

O caso 7 chega perto da *barra de ação do personagem*, que o dono recusou em 2026-12-14. A diferença é aparecer só no celular, só na sua vez e com dois botões.

## Descartados na conferência

- **"Toque de novo para confirmar" e entrou no primeiro toque:** o segundo toque só vale para o dedo; a ferramenta clica como mouse.
- **A barra de ferramentas encosta no quadro da rodada:** é só acabamento e não atrapalhou.

## Bugs vistos no caminho

- *Inic.* já vem com `0`, e digitar 2 deixa `02`. O valor salvo sai certo. Bastaria selecionar o zero ao tocar no campo.
