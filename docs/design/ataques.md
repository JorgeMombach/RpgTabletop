# Efeitos de ataque de um token no outro

Desenho do B-30, começado em 2026-12-14 na branch `feat/ajustes-2.18`. **Status: aprovado pelo dono em 2026-12-14, com as 5 respostas propostas no fim; página de teste aprovada em 2026-12-14 (com corte, perfuração e impacto diferentes); fase 3 (contrato e servidor) e fase 4 (no app, com o campo *Efeito* nos formulários), fase 5 (ataque em área) e fase 6 (medição e README) prontas: item fechado.** As decisões marcadas *(chamada minha)* foram propostas por mim e aprovadas junto com o documento.

## Por quê

O dono quer "efeitos de ataques (luz, raios, sei lá)". Hoje um ataque é só uma linha no log: ninguém vê no mapa quem atacou quem. Já está combinado que, ao rolar o ataque, a pessoa **escolhe o alvo** e o efeito sai de um token para o outro. O dono pediu para pensar em todos os casos: ataque em área, golpe errado, vários alvos, névoa.

## O que é

- **Mira:** antes de rolar, quem ataca escolhe um ou mais alvos no mapa. A mira é opcional: sem alvo, a rolagem fica como hoje, sem efeito nenhum.
- **Ataque:** ao rolar o ataque, sai o efeito do atacante até o alvo (golpe, projétil ou feixe, na cor do elemento) e termina num impacto neutro, que não diz se acertou.
- **Resultado:** quem rolou ou o mestre marca **acertou** ou **errou** na linha do log. Ao marcar, o alvo mostra o impacto (acertou) ou o desvio (errou). O app não compara com a CA (ADR-06).
- **Dano:** rolar o dano com o mesmo alvo mostra o impacto do elemento no alvo.
- **Área:** o efeito sai do conjurador até a área e explode nela.
- **Só desenho:** o efeito não mexe em vida, condição nem posição. Os números de dano subindo do token continuam vindo só de quando alguém muda a vida (`hits.ts`).

### Metas

- **Escolher o alvo sem atrapalhar a rolagem de hoje:**
  - Um botão de mira ao lado de *Rolar ataque* no painel Dados e ao lado dos ataques e magias na ficha. Depois de clicar nele, um clique num token marca o alvo; Shift + clique (ou um segundo toque, no celular) junta mais alvos; Esc ou clicar fora sai da mira.
  - O alvo fica marcado no token com uma mira fina, só na tela de quem escolheu, e vale para as rolagens seguintes de ataque e dano.
  - **Limpa sozinho** quando o turno passa *(chamada minha)*. Também pode ser limpo pelo × da mira.
  - O mestre rolando "como" um mob usa o mesmo alvo; trocar o "Rolar como" não limpa a mira.
- **Forma do efeito**, pela arma ou magia *(chamada minha)*:

  | Forma | Quando (padrão) | Como é |
  |---|---|---|
  | Golpe | ataque de arma com o alvo encostado | arco de lâmina ou estocada na frente do atacante, que avança meio passo e volta |
  | Projétil | ataque de arma com o alvo longe | flecha ou virote em arco baixo, com rastro curto |
  | Feixe | magia com acerto (raio de fogo, rajada mística) | bola ou raio de energia em linha reta, com brilho e faíscas |
  | Toque | magia com o alvo encostado | clarão da mão do atacante até o alvo |

  "Encostado" é só para escolher o desenho: o app não decide se o alcance vale (ADR-06).
- **Elemento**, que dá a cor, as partículas e o impacto: corte, perfuração, impacto (os três físicos), fogo, frio, relâmpago, ácido, veneno, necrótico, radiante, força, trovão, psíquico e cura. São os 13 tipos de dano do 5e mais cura.
  - **De onde vem** *(chamada minha)*: um campo opcional *Efeito* no ataque salvo, na arma do inventário e na magia. Vazio, o app adivinha pelo nome com uma tabela de palavras (ex.: "fogo", "fire" e "chama" levam a fogo; "arco" e "besta" a perfuração; "cura" e "heal" a cura). Sem palavra conhecida, fica o padrão: corte para arma e força para magia.
- **Acerto, erro e crítico:**
  - Marcar *acertou* ou *errou* é um toque na linha do log. Pode marcar quem rolou ou o mestre, e dá para trocar depois.
  - **Rolar o dano com o mesmo atacante e o mesmo alvo, sem marcação, marca acertou sozinho** *(chamada minha: evita um clique na maioria dos ataques; pode virar opção se o dono não quiser)*.
  - 20 natural: o impacto do ataque ganha um brilho extra (o app já percebe o 20 natural para dobrar o dano). O 1 natural não muda nada no desenho *(chamada minha: cada sistema trata diferente)*.
- **Vários alvos:** um efeito para cada alvo, saindo juntos ou um atrás do outro (~0,12 s de diferença), até 8 alvos. Serve para mísseis mágicos, relâmpago em cadeia e quem ataca duas vezes.
- **Ataque em área** (bola de fogo, cone de frio): a mira também aceita uma **área de efeito que já está no mapa** (E17/E19). O efeito sai do conjurador, vai até o meio da área (o cone e a linha saem dele mesmo, sem viagem) e um clarão do elemento cobre a forma da área por ~0,6 s. A área continua como estava, com o desenho dela.
- **Névoa de guerra e o que cada um vê:**
  - Quem não recebe o atacante (mob coberto pela névoa ou escondido) vê só o impacto no alvo, sem a viagem.
  - Quem não recebe o alvo vê só a saída do atacante.
  - Quem não recebe nenhum dos dois não vê nada.
  - Rolagem oculta do mestre e rolagem secreta seguem o log: quem não recebe a linha não vê o efeito.
- **Reduzir efeitos:** sem movimento. Uma linha fina do atacante ao alvo e um anel no alvo que somem em 0,6 s, para ainda dar para ver quem atacou quem *(chamada minha)*.
- **Desempenho:** nada por quadro quando não há ataque. Durante o ataque, sprites prontos desenhados com `drawImage`, como as partículas do pouso (B-29); o alvo é sem custo visível com 8 ataques ao mesmo tempo na cena pesada do notebook.

### Não metas

- **Regras:** o app não confere alcance, linha de visão, CA, resistência nem quem está na área (ADR-06).
- **Aplicar o dano:** o mestre continua mudando a vida como hoje.
- **Luz de verdade no mapa:** a bola de fogo não ilumina o chão em volta, só tem brilho próprio *(chamada minha: a luz passa pelo passo da luz do chão, e acender e apagar uma luz por ataque custa; fica para depois, medindo)*.
- **Explosão em área sem área no mapa:** para mirar numa área, ela precisa existir. Desenhar uma área só para o clarão fica para depois, se o dono pedir.
- **Animar o token que ataca** além do meio passo do golpe.

### Anti-metas

- Efeito que entrega posição de quem está escondido na névoa.
- O efeito dizer que acertou antes de alguém marcar.
- Mira que trava a rolagem: sem alvo, tudo funciona como hoje.
- Efeito tão longo que atrapalha o próximo turno: tudo acaba em até ~1,2 s.

## Caminhos considerados

- **Alvo pelo menu do token** ("Atacar…" e depois rolar). Descartado por ora *(chamada minha)*: obriga a rolar por outro caminho, e a ficha e o painel Dados já são onde se rola. Pode entrar depois como atalho que só abre a mira.
- **Efeito na placa de vídeo, junto dos efeitos de área.** Descartado *(chamada minha)*: os ataques passam por cima dos tokens, e os efeitos de área ficam embaixo deles. Sprites numa forma só acima dos tokens é o mesmo caminho que já pagou no pouso.
- **O servidor decidir acerto pela CA.** Descartado: a CA não é confiável e o app não é motor de regras (ADR-06).

## Como fica

- **Contrato:**
  - `dice:roll` ganha `targetIds?: string[]` (combatentes) e `targetEffectId?: string` (área). O limite de alvos vai para `LIMITS`.
  - A linha do log guarda `byId` (o atacante), `targetIds`, `targetEffectId`, o efeito (`fx: { form, element }`) e `outcome?: "hit" | "miss"`.
  - Ação nova `roll:outcome` (`{ logId, outcome }`): só quem rolou ou o mestre, só em linha de ataque.
  - `SavedAttack`, `Spell` e `InventoryItem` ganham o campo opcional do efeito (`element`; vazio = adivinhar pelo nome).
  - Como ficou (fase 3): o `fx` só é guardado quando há alvo; alvo só em ataque ou dano; `roll:outcome` com `null` tira a marcação. O dano marca o ataque **mais recente** de quem rolou (se for no mesmo alvo e no mesmo turno; um ataque mais novo em outro alvo encerra a busca). No filtro do jogador, sem atacante e sem nenhum alvo que ele recebe, o `fx` também some.
- **Servidor:**
  - Valida: alvos que existem na cena atual, sem repetir, até o limite; área que existe.
  - O dano sem marcação marca o ataque mais recente do mesmo atacante no mesmo alvo, dentro do mesmo turno.
  - Filtro em `view.ts`: o jogador recebe só os ids (atacante, alvos, área) de quem ele recebe. Assim um id de mob escondido não vaza.
  - A linha nova do log entra no arquivo de sessão (ADR-17) com a validação dos campos novos.
- **Client:**
  - A mira mora no estado local (não vai para o servidor até a rolagem).
  - O efeito toca quando chega uma linha nova de ataque ou dano com alvo (e quando a marcação muda). Linhas que já estavam no log ao entrar na mesa não tocam.
  - Desenho: uma forma só, numa camada acima dos tokens, que anima só enquanto houver efeito (como `LandingDust`). Sprites por elemento, feitos uma vez, com mistura aditiva para o brilho.
  - Posições pelo centro do token na geometria do grid (quadrado e hex), e o impacto na borda do token, do lado de onde veio.
  - Log: "Ataque · Espada longa → Goblin" com os botões de acertou e errou para quem pode marcar.
  - Como ficou (fase 4): com a mira ligada, todo clique num token põe ou tira da mira (sem Shift: funciona igual no celular), e rolar desliga a mira; os alvos ficam até o turno passar ou o ×. O palpite pelo nome casa pelo começo de cada palavra (e pelo fim só nas armas compostas do inglês, como *longsword*). O efeito espera os dados 3D pararem.

## Página de teste

[ataques-teste.html](ataques-teste.html) (`npm run paginas`), com o desenho em [ataques-fx.js](ataques-fx.js) no formato que vai para o app (como o B-29). **Status: pronta em 2026-12-14, esperando o dono aprovar.**
- **Cena:** um atacante e um ou três alvos num chão de terra e grama, de dia, no entardecer e de noite.
- **Controles:** os 14 elementos; a forma (*Padrão* escolhe como o app vai escolher); a distância (encostado, perto, longe); área (esfera, cone, linha); *Quem olha vê* (os dois, só o alvo, só o atacante: a névoa); *Ataque*, *Ataque (20 natural)*, *Acertou*, *Errou*, *Dano*, *Dano crítico* e *Ataque → dano*; *Demonstração* (passa por todos os elementos); *8 de uma vez*; câmera lenta, pausa, zoom e *Reduzir efeitos*. O contador mostra as partículas e o custo por quadro.
- **Como cada coisa ficou** *(chamadas minhas, para o dono aprovar)*:
  - **Golpe** (cada dano físico com o seu, pedido do dono em 2026-12-14: antes os três ficavam iguais): **corte**, o atacante avança meio passo e um arco de lâmina varre da mão dele por cima do alvo; **perfuração**, estocada reta da mão do atacante atravessando o alvo; **impacto**, pancada de cima para baixo e a onda no chão. Arma encantada (elemento que não é físico): o arco na cor do elemento.
  - **Projétil:** **perfuração**, flecha em arco baixo, ~20 casas por segundo (5 casas: 0,36 s); **corte**, machadinha girando, em arco mais alto e mais devagar; **impacto**, pedra de funda girando. Os três com sombra no chão embaixo do caminho. Arma encantada: flecha com o brilho e o rastro do elemento.
  - **Feixe:** bola de energia com rastro (fogo, frio, ácido, veneno, necrótico, força, cura), ~15 casas por segundo; relâmpago quebrado e tremido; radiante como um feixe reto com fios torcendo em volta; trovão e psíquico como ondas em crescente.
  - **Toque:** clarão na mão do atacante e o estouro no alvo.
  - **Impacto de cada elemento:** dois cortes cruzados e faíscas (corte); estocada (perfuração); onda e poeira (impacto); labaredas, brasas e fumaça (fogo); cacos e geada (frio); faíscas e raios curtos (relâmpago); gotas (ácido); nuvem (veneno); sombra que implode e fiapos subindo (necrótico); estrela de raios (radiante); anéis (força); três anéis e poeira (trovão); ondas que entram no alvo (psíquico); estrelinhas subindo (cura).
  - **Acertou:** o alvo treme e o elemento estoura de novo, maior. **Errou:** o alvo desvia de lado e o golpe passa riscando onde ele estava.
  - **Área:** clarão em degradê na forma da área, a partir do meio (esfera) ou da ponta (cone, linha), mais pedaços leves espalhados de dentro para fora. Na linha, o raio ou o feixe corre a área inteira.
  - **Reduzir efeitos:** linha tracejada do atacante ao alvo e um anel parado, que somem em 0,6 s.
- **Custo** (no painel do navegador do app, sem a placa do notebook): ataque sozinho, ~0,2 ms por quadro. Pior caso, 8 ataques e 8 danos ao mesmo tempo (~600 partículas no pico): a maioria dos quadros entre 1,2 e 2,5 ms, com picos isolados de ~13 ms que parecem vir da medição fora da tela (canvas fora da página acumulando trabalho da placa); conferir no app, no notebook, na fase 6. Para chegar nisso, o rastro sai pela distância andada (uma mancha a cada 0,4 raio de token), e não pelo tempo, e a área usa pedaços de 2 a 3 partículas em vez do estouro inteiro.

## Fases

1. **Este documento** aprovado.
2. **Página de teste** aprovada.
3. **Contrato e servidor:** alvos, atacante, efeito e marcação no log; `roll:outcome`; filtro em `view.ts`; arquivo de sessão; campo do efeito no ataque, arma e magia. Testes no servidor: alvo inválido, limite, quem pode marcar, dano que marca acertou, e o jogador sem ids de quem não recebe.
4. **No app:** mira no painel Dados e na ficha, alvo e botões no log, e o efeito no mapa para alvos tokens.
5. **Área:** mirar numa área e o clarão sobre a forma.
6. **Medição e fechamento:** cenário novo no `?bench` (8 ataques ao mesmo tempo na cena pesada), CHANGELOG, roteiro de teste e README (como mirar).

## Perguntas para o dono

1. Rolar o dano marca *acertou* sozinho? (proposta: sim)
2. A mira limpa sozinha quando o turno passa? (proposta: sim)
3. Elemento pelo campo *Efeito* com palpite pelo nome? (proposta: sim)
4. *Reduzir efeitos* mostra linha e anel parados ou nada? (proposta: linha e anel)
5. A bola de fogo acender o chão à noite fica para depois? (proposta: sim)
