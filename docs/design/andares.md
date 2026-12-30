# Andares na mesma cena (B-88)

**Situação (2026-12-29):** as três decisões principais são do dono; o plano em fases foi conferido no código da 2.25 e as escolhas estão confirmadas. **As seis fases saíram na 2.26.0.** Decisão de estrutura no [ADR-30](../adr/ADR-30-andares-dentro-da-cena.md).

O que está marcado com *(minha)* foi escolha de quem escreveu; ver *Escolhas confirmadas pelo dono*.

## Objetivo

Taverna com térreo e porão, torre, navio com convés inferior, tudo na mesma cena. O grupo pode se dividir: dois descem ao porão e os outros ficam no salão, no mesmo combate.

Hoje cada andar é outra cena. Trocar de cena leva a mesa inteira, zera a iniciativa e é recusado durante o combate.

## Decidido pelo dono (2026-12-27)

1. **O grupo pode se dividir:** cada pessoa vê o andar em que o personagem dela está.
2. **Nada aparece do andar de baixo:** fora do piso, o andar de cima fica vazio.
3. **O jogador usa a escada sozinho**, por um botão, nas escadas que o mestre liberou.

As outras escolhas dele estão em *Escolhas confirmadas pelo dono*.

## O que é de cada um

| Do andar | Da cena |
|---|---|
| nome e ordem | iniciativa, rodada e tempo por turno |
| imagem do mapa e moldura | rolagens e log |
| chão pintado, relevo e piso | hora, lua e clima |
| paredes, portas, escadas, pontes, navios, casas e objetos | tipo, tamanho e posição do grid, pés por casa |
| tochas, baús, marcadores e zonas | lista de mobs e NPCs (cada um sabe em que andar está) |
| efeitos e desenhos | |
| névoa, explorado e "visto por último" | |
| se é fechado | |

- **Mesmo grid em todos:** a casa 5, 8 do porão fica embaixo da casa 5, 8 do salão. É o que faz as escadas casarem.
- **Andar fechado:** a luz é a da cena fechada de hoje (noite sem lua) e o clima não aparece *(minha)*. O andar aberto segue como hoje, com telhado nos cômodos fechados.
- **Limites** *(minha)*: até 5 andares por cena. Os limites de peças de hoje valem para cada andar.
- **Andar de entrada** *(minha)*: o primeiro criado, até o mestre escolher outro. É o que vê quem está sem personagem no mapa.

## Mestre

- Um seletor de andares no mapa, com o nome e quantos personagens há em cada um. O mestre vê e edita qualquer andar.
- Criar vazio, duplicar, renomear, reordenar e apagar. Apagar é recusado no último andar e enquanto houver alguém nele *(minha)*.
- **Contorno do andar de baixo:** liga e desliga, só na tela do mestre, para alinhar as paredes.
- **Levar ao andar…** no menu do token, também para o grupo selecionado. Cai na mesma casa ou na livre mais perto. O grupo vai inteiro ou não vai.
- Trocar o andar à vista limpa a seleção *(minha)*.

## Jogador

- Vê o andar do personagem. Com aliados em mais de um andar, alterna só entre esses.
- Os colegas de outro andar continuam na lista, com a etiqueta do andar (*Porão*). A posição deles não chega *(minha)*: o nome do andar basta.
- O nome de um andar em que nenhum personagem esteve só chega por uma escada liberada *(minha)*.
- Ping, régua, área e animações de ataque só aparecem para quem vê o mesmo andar. Som, pausa e *Mostrar para a mesa* continuam para todos.

## Escada

- O mestre liga a escada a um andar e a um ponto de chegada. O painel oferece criar a escada de volta, já ligada *(minha)*.
- **Liberada** ou não. Sem liberar, o jogador recebe a escada como hoje, só o desenho: nem o destino nem o botão.
- Com o token na escada, o dono dele vê *Descer para o porão* ou *Subir para o sótão*. Pisar nela não faz nada sozinho (ADR-06).
- Em combate, a regra *Só mover na própria vez* vale para o botão. Subir ou descer não soma ao andado *(minha)*.
- Chegar por uma escada em cima de uma zona com gatilho conta como entrar; ser levado pelo mestre, não *(minha)*.

## Combate

- Uma ordem de iniciativa para a cena. Quem está em outro andar e não é visto segue a regra que a névoa usa hoje.
- Na vez de alguém de outro andar, a câmera do jogador não sai do lugar. A do mestre vai até o andar de quem está na vez, se o acompanhamento estiver ligado *(minha)*.

## Telão

Em combate, o andar de quem está na vez, se a mesa puder ver essa pessoa; se não, fica onde estava. Fora de combate, o andar com mais personagens; no empate, não troca *(minha)*.

## Segredo

É o maior risco do item. O filtro continua no servidor (`view.ts`), com teste para cada linha:

- Mob, NPC, peça, efeito, baú, marcador, chão, imagem e névoa de outro andar não chegam ao jogador. Pontes, navios, casas e escadas, que hoje vão para todos, passam a ir só para quem está no andar.
- Imagem do mapa, terreno, relevo e piso saem hoje em envios para a mesa toda; passam a ser por andar.
- *Alguém vê este mob?* é hoje uma pergunta só para a mesa (`seenByPlayers`). Cada uso dela precisa ser revisto. O texto do log continua da mesa: o nome aparece se algum jogador vê o mob *(minha)*. Alvos e animações são filtrados pela pessoa.
- A visão de cada andar conta só os aliados que estão nele.
- NPC já encontrado que troca de andar volta a ser desconhecido. O mob que troca some da marca "visto por último" *(minha)*.
- A resposta de erro de uma escada não liberada é a mesma de uma escada sem destino.

## Como fazer (para quem for programar)

- **Nome no código:** `storey`. `floors` já é o *Piso* e `level` já é o nível de magia e do relevo.
- **Tipos** (`shared/src/types.ts`): `SceneContent` se divide entre o conteúdo do andar e o da cena; a cena passa a ter `storeys`. O combatente ganha `storeyId` ao lado de `pos`.
- **Quem está em que andar:** o servidor guarda o andar que cada pessoa vê, trocado por uma ação própria. Ação que cria algo vale nesse andar ou no `storeyId` que vier nela; o *Desfazer* manda sempre o `storeyId`, porque o mestre pode já ter trocado. Ação sobre algo que existe acha a peça pelo id, em qualquer andar.
- **Alcance:** cerca de 240 acessos ao mapa da cena em `server/src`. Primeiro uma troca sem mudança de comportamento, com todos os testes de hoje passando com um andar só; depois, os andares.
- **Envio:** cada pessoa recebe um andar, então o estado do jogador deve ter o tamanho de hoje. O mestre recebe o andar à vista e um resumo dos outros.
- **Desenho:** um andar por vez, com o mesmo renderizador. Trocar de andar refaz o chão, como trocar de cena.
- **Arquivo de sessão:** arquivo antigo abre com um andar só, igual ao que era. Baixar, abrir e duplicar cena levam todos os andares. O teto do arquivo continua em 50 MB.
- **Conjuntos** (B-89): entram no andar à vista.
- **IA do mestre** (MCP): na primeira versão, só o andar de entrada *(minha)*.

## Fora da primeira versão

Ver o salão do alto do mezanino, ataque entre andares, zona que leva a outro andar, gerador de cena com vários andares, porão pronto para o navio.

## Conferido no código (2026-12-29)

O desenho é de antes da 2.25. O que a leitura do código mudou ou acrescentou:

- **Tamanho:** são cerca de 240 acessos ao mapa da cena em 47 arquivos do servidor (a conta antiga falava em 215), mais uns 100 nos testes. O que é da cena (iniciativa e rolagens) é a menor parte; o grosso são peças do mapa.
- **A tela quase não muda por baixo.** O estado que chega ao navegador já é "um mapa": continua com o mesmo formato, agora com o andar que a pessoa vê. Os cerca de 300 usos no client não precisam ser reescritos.
- **Quem está em outro andar chega sem posição**, também para o mestre, com o nome do andar ao lado. Assim nada desenha um token no andar errado por esquecimento. *Fora do mapa* continua sendo quem não tem andar.
- **Imagem, terreno, relevo e piso** saem à parte, um envio igual para a mesa, com a lista do que mudou zerada em seguida. Essa lista passa a ser por andar, e quem troca de andar recebe o inteiro.
- **Régua, ping e área** saem na hora, sem passar pelo filtro de `view.ts`. São três caminhos a mais onde um andar pode vazar, e precisam de teste próprio.
- **Lugar fechado** hoje é um campo do clima. Ele e a luz que sai dele passam para o andar; tempo, hora e lua ficam na cena.
- **Efeito que anda com o token** não estava no desenho: quando a pessoa muda de andar, ele vai junto. O efeito fixo fica onde está.
- **Tamanho do arquivo:** cada imagem de mapa pode ter até 8 MB, e a sessão inteira cabe em 50 MB. Cinco andares com imagem grande quase enchem isso; é o mesmo que cinco cenas hoje.

## Escolhas confirmadas pelo dono (2026-12-29)

1. **Colega em outro andar:** o jogador vê só o nome do andar, sem o ponto no mapa.
2. **Sem personagem no mapa:** vê o andar de entrada.
3. ***Olhem aqui* com o grupo dividido:** chama só quem está naquele andar; o mestre lê quantos ficaram de fora.
4. **Efeito que anda com o token** muda de andar com ele; o fixo fica. O invocado nasce no andar de quem conjurou.
5. **Baú:** a janela do loot abre só para quem está no andar.
6. **Telão:** escolhe sozinho, como em *Telão*.
7. **Detalhes:** até 5 andares por cena; andar com alguém dentro não se apaga; andar fechado sem luz do dia e sem clima; escada não soma ao andado; chegar por escada em cima de zona com gatilho dispara; a IA do mestre só mexe no andar de entrada.

Seguem como propostos, sem pergunta ao dono: trocar de andar limpa a seleção, a escada de volta é oferecida, a câmera do mestre vai ao andar da vez, o nome do andar nunca visitado só chega por escada liberada, o texto do log é da mesa, e o mob que troca de andar sai do "visto por último".

## Fases

Cada tarefa é uma parada, com commit. O mestre só ganha botão de andar na fase 3: até lá, o que já entrou fica sem uso na tela, e a 2.26 só fecha com as cinco fases prontas.

### Fase 1: base (G)

Mexe em quase todo o servidor, então com um andar só **nada pode mudar** para quem joga.

1. **Um caminho só até o mapa.** Todo acesso ao mapa da cena passa por uma função que devolve o andar, sem mover os dados ainda. **Feita (2026-12-29).**
   - `storeyOf(store)` em `server/src/storey.ts` devolve o andar; `everyStorey`, os de todas as cenas. `StoreyContent` (`shared/src/types.ts`) diz o que é do andar.
   - `server/test/storey-path.test.ts` recusa quem pegar mapa, peça ou névoa direto da cena.
   - Ficaram de fora, para a tarefa 2: criar a cena (`store.ts`), o arquivo de sessão e a IA do mestre, que copiam a cena inteira. O clima ainda é todo da cena: a luz e o *lugar fechado* passam ao andar na tarefa 2.
   - Na fase 2, `storeyOf` passa a pedir de qual andar se fala, e o compilador aponta cada chamada a decidir.
2. **Mover os dados.** A cena passa a guardar `storeys`, com um andar; o combatente ganha `storeyId`. Sessão, cena em arquivo, duplicar, gerador, conjuntos e IA do mestre acompanham. Arquivo antigo abre igual. **Feita (2026-12-29).**
   - `Storey` (`shared/src/types.ts`) tem id, nome, as peças e `indoor`; a cena fica com `storeys`, criaturas e clima. A luz deixou de ser guardada: sai da hora, da lua e do *lugar fechado*.
   - Só `putAt` e `putBack` (`server/src/storey.ts`) põem alguém numa casa. Quem está no mapa tem andar; quem está fora, não. O conjunto (B-89) não guarda andar.
   - O navegador recebe o mesmo de antes: o `storeyId` sai em `view.ts`.
   - **Formatos:** sessão 3 e cena 2. A 2.26 abre os antigos; a 2.25 recusa os novos, com o aviso de versão mais nova.
   - **Grid** *(minha)*: continua dentro do mapa de cada andar. Na fase 2, mudar o grid muda o de todos os andares da cena.
   - Provas em `server/test/session-2-25.test.ts`: arquivos salvos na 2.25 (`server/test/fixtures/`) e o que mestre e jogadora recebiam com eles.
3. **Fechar.** Tamanho do estado e desempenho iguais aos de antes, e um circuito do QA nas telas principais. **Feita (2026-12-29); fase 1 completa.**
   - Medido contra o commit anterior aos andares (`5a640f2`), na mesma sessão, em voltas alternadas.
   - **Envio:** mesmo conteúdo e mesmo tamanho, com e sem névoa (47 KB para o mestre, 45 KB para o jogador que vê tudo). Uma ação com 5 pessoas e 64 criaturas passou de 2,4 para 2,6 ms no servidor.
   - **Arquivo:** 0,15% maior numa sessão de 2,5 MB (o andar de cada criatura e o nome de cada andar). Salvar e abrir levam o mesmo tempo.
   - **Mapa** (build, notebook, 11 cenários): p95 ≤ 17 ms em todos, como antes (`docs/desempenho/2026-12-29-b88-fase1*.json`). O 33 do zoom de antes é o primeiro zoom da página; repetido seis vezes, dá 16,8 nos dois.
   - **QA:** [uma sessão inteira](../testes/qa/2026-12-29-sessao-inteira.md), sem nenhum problema vindo dos andares.

**Pronto quando:** todos os testes de hoje passam sem mudar o que conferem, e uma sessão salva na 2.25 abre idêntica.

### Fase 2: servidor (G)

O segredo vem antes de qualquer tela.

1. **Andares e quem vê qual:** criar, duplicar, renomear, reordenar e apagar; cada pessoa recebe um andar; quem está em outro chega sem posição. **Feita (2026-12-29), só no servidor: ainda não há botão.**
   - Ações `storey:*` (`server/src/actions/storeys.ts`). O jogador só tem `storey:view`, e só para os andares com personagem dele.
   - `storeyOf(store, pessoa)` é o andar que ela vê, e é onde entra o que ela cria. Peça que já existe é achada em qualquer andar (`pieceStorey`). Ocupação de casa, alvos em área, zonas, avisos de efeito, visão e *Chamar o grupo* só contam quem está no mesmo andar.
   - **Entrada** *(minha)*: é uma marca no andar (`entry`), não o primeiro da lista. Mudar a ordem não troca a entrada; apagar o de entrada passa a marca para outro.
   - **O que chega** *(minha)*: com um andar só, o estado é o mesmo de antes, mais o id do andar (`battle.storeyId`, desde a tarefa 4: é por ele que o *Desfazer* sabe onde cada passo foi feito). Com mais, vem `storeys`: o andar à vista e a lista (o jogador só recebe os que têm aliado). Colega em outro andar vem sem `pos` e com `storeyId`; inimigo e NPC de outro andar não chegam ao jogador.
   - Mover quem está em outro andar é recusado ("… está em outro andar"); tirar do mapa sempre pode. Trocar de andar é a tarefa 3.
   - *Limpar campo* deixa só o andar de entrada. O aviso da tela ainda não diz isso: fase 3.
2. **Segredo:** imagem, chão, régua, ping, área, visão, log, alvos e animações por andar. Um jogador e um telão num andar, um segredo de cada tipo no outro, procurado em tudo o que chega a eles. **Feita (2026-12-29).**
   - O que sai por fora do estado (imagem, terreno, relevo, piso, régua, área e ping) passa por `server/src/storeyCast.ts`, que sabe que andar cada conexão tem na tela. Quem chega a um andar recebe o chão inteiro dele; quem já estava, só o que mudou.
   - Quem troca de andar deixa a régua e a área para trás: somem para os outros, e as dos outros somem para ele. O *olhem aqui* do mestre também só leva quem está no mesmo andar.
   - O log é da mesa: o texto chega a todos, com o nome de mob que algum jogador vê. A animação do ataque e o número de vida só vão a quem vê o andar.
   - Em *Ver como jogador*, o mestre recebe o chão do andar daquele jogador, e o ping dele sai lá.
   - Cada andar tem a sua versão da imagem, nunca igual à de outro: é por ela que a tela sabe que a imagem mudou.
3. **Trocar de andar:** *Levar ao andar…* (grupo inteiro ou ninguém), escada ligada e liberada, efeitos que andam com o token, zonas e invocados. **Feita (2026-12-29), só no servidor: ainda não há botão.**
   - Só `changeStorey` (`server/src/actions/storeyMoves.ts`) troca alguém de andar: usam-na `group:storey` (*Levar*) e `stair:use`. A tela do jogador segue o personagem dele; a do mestre fica onde está.
   - ***Levar*:** quem já está no andar fica onde está; quem está fora do mapa faz o grupo inteiro ser recusado *(minha)*: para pôr no mapa já existe o arrastar.
   - **Escada:** guarda `link` (andar, casa de chegada, liberada). O jogador só recebe `way` (nome do andar e se sobe), e só da liberada; nem o id do andar nem a chegada vão para ele. O mestre usa também a que não liberou.
   - **Escada de volta** (`stair:linkBack`): a mesma, ao contrário, no outro andar. Se a chegada fica longe do desenho, ele vai para lá.
   - **Chegar pela escada conta como entrar** em zona com gatilho e também em efeito com dano *(minha)*; ser levado, não.
   - **Chegada ocupada:** a casa livre mais perto. Mob oculto não desvia ninguém, para não se entregar *(minha)*: o token pode cair em cima dele.
   - O invocado nasce ao lado de quem conjurou e não troca de andar com ele.
   - Apagar um andar deixa as escadas que levavam a ele só como desenho; o conjunto guarda a escada sem destino; duplicar a cena liga às cópias.
4. **Combate, telão e *Desfazer*:** ordem única com o grupo dividido, andar do telão, e o *Desfazer* que devolve a peça ao andar dela. **Feita (2026-12-29).**
   - **Combate:** a ordem já era uma só; de quem o jogador não vê chega só o id, como na névoa. Com *Câmera segue a vez* ligado, a tela do mestre vai até o andar de quem joga, só na troca de vez: se ele voltar, fica onde está.
   - **Telão:** `server/src/screenStorey.ts` escolhe antes de cada envio, um andar para todos os telões. A mesa vê um aliado sempre; um inimigo, se não está oculto nem na névoa e há alguém do grupo no andar dele. Se o andar de agora tem menos gente e outros dois empatam, vai para o primeiro deles *(minha)*. Trocar a entrada não puxa mais o telão.
   - ***Desfazer*:** cada passo guarda o andar em que foi feito, e a ação leva `storeyId`. Um lugar só resolve (`actorOf`, em `actions/apply.ts`): a ação roda como se a pessoa visse aquele andar, sem trocar o dela. Andar apagado, ou que o jogador não pode ver, é recusado.
   - Feito longe da vista, um aviso diz em que andar foi *(minha)*. Trocar de andar não esquece nenhum passo; apagar o andar esquece os dele.
   - No chão, quem confere se o pedaço ainda está como a passada deixou é o servidor (`after`), porque a tela só tem o chão do andar à vista.
   - *Levar* e escada não entram no *Desfazer*, como nenhum movimento de token entra hoje.
   - **Cartão de zona** de outro andar chega com a zona e o nome do andar; *Ver no mapa* leva o mestre até lá.
   - **Fica para as fases 3 e 4:** trocar de andar no meio de uma pincelada longa (o resto cai no andar novo), e o telão deslizar de um andar ao outro como se fosse o mesmo mapa.

**Pronto quando:** cada linha de *Segredo* e de *Testes* tem teste, e cada teste de segredo falha se o filtro sair.

### Fase 3: mestre (M)

1. **Página de teste do seletor e do contorno** do andar de baixo, para aprovar o visual antes (ADR-22). **Feita (2026-12-29):** [andares-teste.html](andares-teste.html) (`npm run paginas`). **Escolhido:** o prédio no canto (o dono ficou entre A e B e deixou a decisão pela melhor UX) e o contorno **C**, o fantasma, na força **média** (dono).
   - Seletor: **A** prédio no canto de baixo, à direita (recomendado: tudo à vista, um clique, e a barra do mapa não cresce); **B** botão na barra do mapa (não cabe num mapa de 480 px); **C** elevador, com subir e descer.
   - Contorno: **A** traço azul tracejado (recomendado: mostra a linha exata e não cobre o piso); **B** planta preenchida; **C** as próprias paredes, sem cor (confunde-se com as deste andar).
   - Nos três seletores: com um andar só, um botão *Andares*; quem está em cada andar aparece pela inicial; em combate, o andar da vez tem as espadas; *Apagar* diz por que está bloqueado; andar novo já abre com o nome para escrever.
   - *(minha)* Shift + Page Up / Page Down troca de andar. Page Up / Page Down sozinhas já mudam a altura do token selecionado.
2. **Seletor de andares**, lugar fechado e contorno, com fotos. **Feita (2026-12-29)**, em `client/src/map/storeys/`.
   - Andar novo entra logo acima do que está à vista, já com o nome para escrever *(minha)*. Com um andar só, o botão *Andares* abre onde se cria o segundo.
   - Num andar marcado *Lugar fechado*, a chuva, a neve e o vento não aparecem no mapa *(minha)*. Só vale com mais de um andar: a cena de um andar segue como antes. A marca só vai ao mestre.
   - Trocar de andar larga a seleção de quem ficou no outro.
   - O contorno (`battle.under`, só para o mestre) leva paredes, portas e escadas do andar logo abaixo (desde a fase 6, do vizinho do lado da entrada), sem dizer para onde a escada vai. Ele é recortado onde este andar tem parede ou escada.
   - **Desempenho do contorno:** redesenhado a cada passo do zoom, com 210 paredes embaixo, o p95 ia de 34 a 350 ms. Agora é uma imagem presa ao mapa, pintada um trecho de parede por vez e só com o mapa parado (`ghostSheets.ts`). Com um prédio desses, leva até uns 3 s para aparecer inteiro ao trocar de andar.
3. ***Levar ao andar…*** e painel da escada, com fotos. **Feita (2026-12-29).**
   - *Levar ao andar…* está no menu do token, no do grupo, no painel *Selecionado* e no Ctrl+K. Só aparece com outro andar para ir e com todos no mapa. A tela do mestre fica onde está; o aviso oferece *Ver* *(minha)*.
   - Escada escolhida: *Leva a* escolhe o andar. A chegada começa embaixo da outra ponta da escada, e o sentido do desenho (sobe ou desce) acompanha o destino *(minha)*. *Chegada* vai ao outro andar para o mestre clicar na casa e volta sozinho.
   - Ligar e liberar não entram no Ctrl+Z: desfazem-se no próprio painel. (Criar a de volta passou a entrar na fase 5.) O sentido que mudou junto entra.
   - Com a escada de volta criada, o botão dá lugar a um aviso. Liberar ou fechar vale para as duas, para ninguém ficar preso do outro lado *(minha)*. "De volta" é a que está onde esta chega e leva até ela: se ela for arrastada para longe, deixa de ser.

### Fase 4: jogador (M)

1. **Botão da escada** e etiqueta do andar dos colegas, no computador e no celular, com fotos. **Feita (2026-12-29).**
   - O jogador com um personagem numa escada liberada vê um cartão embaixo no mapa: *Descer: Porão* ou *Subir: Térreo*. Com vários na escada, vale o selecionado, depois o personagem, depois o invocado *(minha)*. Fora da vez, com *Só mover na própria vez*, o botão fica apagado e diz por quê.
   - O mesmo comando está no menu do token (também para o mestre, em qualquer escada ligada) e no Ctrl+K. A tela do mestre fica onde está, com *Ver* no aviso.
   - Depois de usar, o botão descansa 0,8 s: a escada de volta aparece no mesmo lugar, e um toque duplo faria a pessoa voltar *(minha)*. Se a chegada ficar fora da tela, a câmera do jogador vai até ela.
   - Quem está em outro andar tem o nome do andar em *Aliados*, *Mobs*, *Iniciativa*, no painel *Selecionado*, na lista "+N" e na dica da trilha, que ganha uma marca de escada. Antes a lista dizia "fora do mapa".
   - O cartão e o lembrete de escuridão empilham (`.map-foot`) e ficam acima dos avisos do rodapé, que cobriam o botão.
2. **Telão**, *Ver como jogador* e a alternância de quem tem aliados em mais de um andar, com fotos. **Feita (2026-12-29).**
   - **Alternar:** só com o personagem num andar e um invocado em outro (cada jogador tem um personagem só). Uma lista curta no canto do mapa mostra esses andares, quem dele está em cada um e onde está a vez; **Shift + Page Up / Page Down** e o Ctrl+K também trocam. Colega em outro andar não abre a lista. A câmera vai até o aliado que está ali. Some na pausa.
   - Na vez de um aliado em outro andar, a tela não troca sozinha: as espadas mostram onde é.
   - **Telão:** ao trocar de andar, a câmera corta, como ao trocar de cena, atrás de um véu escuro de 0,9 s que esconde o chão se desenhando *(minha)*. Com *Reduzir efeitos*, corta sem véu. O nome do andar fica no canto, só com mais de um na cena *(minha)*.
   - ***Ver como jogador*:** a faixa diz o andar em que o jogador está, e a câmera vai até o personagem se ele ficou fora da tela. Se o jogador troca, o mestre vai junto.

### Fase 5: fechamento (P)

Medição completa, QA com o grupo dividido, três idiomas, tutorial, README e roteiro. **Feita (2026-12-29).**

- ***Olhem aqui*:** com jogador em outro andar, o mestre lê quantos não viram; o telão não conta.
- **Idiomas:** andar é *storey* em inglês, porque *Floor* já é a ferramenta de pintar piso *(minha)*. Ao criar o segundo andar, o primeiro (*Térreo*) ganha o nome no idioma do mestre.
- **Tutorial:** um passo em *Construir o mapa*.
- **QA** ([relatório](../testes/qa/2026-12-29-andares.md)), o que mudou no desenho:
  - a escada de volta vai junto quando a chegada muda de casa, e criar a de volta agora entra no Ctrl+Z;
  - *Levar o grupo para cá* continua sem puxar quem está em outro andar, mas avisa e oferece *Trazer* *(minha)*;
  - na lista do mestre, o invocado aparece no andar em que está sem quem o invocou.

### Fase 6: porão sem rodeio (P) · aprovada pelo dono (2026-12-29); feita

**Por quê:** no QA, fazer um porão custou uns 4 cliques, sem contorno para alinhar com a casa e com o mapa quase preto. Hoje *Andar* cria sempre acima, o contorno é sempre o do andar de baixo e o mais baixo não tem nenhum.

**Como fica:** no térreo, *Abaixo* cria o *Porão*, já fechado, já à vista, com o nome aberto para escrever e as paredes do térreo apagadas por baixo do desenho. Um clique.

**Escolhas (o dono ficou com a A nas quatro):**

1. **Criar embaixo.** **A)** O botão *Andar* vira dois, *Acima* e *Abaixo*, sempre em relação ao andar à vista. B) *Andar* continua criando acima, e *Criar embaixo* entra nos três pontos.
2. **De qual andar é o contorno.** **A)** Automático: o vizinho do lado da entrada do grupo. No porão, o térreo; no quarto de cima, o térreo; na própria entrada, o de baixo, como hoje. Sem vizinho desse lado, vale o outro. O botão continua só ligando e desligando, e a dica diz o nome do andar. B) O mestre escolhe num menu: o de baixo, o de cima ou nenhum.
3. **Andar abaixo da entrada nasce *Lugar fechado*.** **A)** Sim, com a lua na lista mostrando; desliga nos três pontos. B) Não: o mestre marca.
4. **Enxergar enquanto constrói.** **A)** Com uma ferramenta do *Construir* na mão, o mapa escuro clareia só na tela do mestre; ao guardar a ferramenta, volta a penumbra. Vale também para a noite e para cena fechada de um andar só. B) Fica como está (o brilho mínimo do mestre é o do luar).

**Não muda:** o que o jogador e o telão recebem; duplicar continua pondo a cópia acima; o contorno continua um só por vez, para não pesar.

**Tarefas:**

1. **Criar e alinhar** (escolhas 1 a 3), com fotos. **Feita (2026-12-29):** `storeyToAlign` e `isUnderground` em `server/src/storey.ts`; `bornUnderground` na tela, que só dá o nome, com teste contra o servidor.
   - *Porão* é todo andar que nasce abaixo da entrada, também o criado com *Acima* entre dois porões *(minha)*. O número de *Andar 2*, *Andar 3*… não conta os porões *(minha)*.
   - Na entrada sem andar embaixo, o contorno é o do andar de cima.
   - O cartão do mapa vazio passou para o lado da lista, que o cobria.
   - No porão, o contorno aparece, mas fraco: a luz do lugar fechado também o escurece. A tarefa 2 resolve.
   - Servidor: `storey:add` ganha `below` e já marca o fechado, numa ação só. Antes de pôr alguém no começo da lista, a entrada atual recebe a marca: sem ela, a entrada é o primeiro da lista, e o porão novo viraria a entrada do grupo. O `storey:move` já faz isso.
   - Contorno: `underneath` (`view.ts`) passa a escolher o vizinho e a mandar de qual andar é; continua só para o mestre.
   - Tela: `StoreyPicker.tsx`, comando *Criar andar embaixo* no Ctrl+K, nome *Porão* (e *Porão 2*…) nos três idiomas.
   - Testes que falham antes: criar embaixo não troca a entrada nem o que o jogador vê; vizinho certo com 2, 3 e 5 andares e com a entrada no meio; o contorno não chega ao jogador nem ao telão; limite de andares.
2. **Claridade ao construir** (escolha 4) e fechamento. **Feita (2026-12-29):** `gmFloor` em `sceneLight.ts`, ligado em `BattleMap.tsx`.
   - Só em cena escura (noite, luar, lugar fechado): de dia e ao entardecer apagaria as sombras *(minha)*. Fora da imagem exportada, do telão e do *Ver como jogador*.
   - A claridade soma à luz em vez de cortar por baixo (`uLift` em `lightShader.ts`): o corte deixava vermelha a luz das tochas. Com a ferramenta *Tochas*, a poça de luz aparece fraca; para vê-la de verdade, volte a *Mover*.
   - **Desempenho** ([medição](../desempenho/2026-12-29-b103-claridade.json), notebook, build): zoom com p95 de 16,9 ms com e sem ela; clarear custa um quadro de 49 ms, e voltar, nenhum.
   - **QA:** o passo do porão, repetido pelos cliques do mestre: dois para criar, contra uns 4. O duplo clique em *Andares* não cria andar.
   - `BattleMap.tsx` e `sceneLight.ts`: um segundo brilho mínimo, só com `gm` e ferramenta do *Construir*. *Ver como jogador* continua no breu deles.
   - Foto de antes e depois para o dono aprovar a força. Desempenho: `rpgBench.storeys()` e o zoom com a ferramenta na mão.
   - Repetir o passo do porão no circuito `andares` do QA; roteiro, CHANGELOG, README.

**Risco:** baixo na tarefa 1 (o arquivo de sessão não muda). Na 2, a claridade mexe na luz do mapa: se pesar ou não agradar, sai sozinha, sem afetar a 1.

### Sobras do QA (B-103)

Aprovado pelo dono em 2026-12-29, para a 2.27, em três fases. O arquivo de sessão não muda.

**Escolhas do dono:**

1. Nas listas, só o nome do andar leva até lá; a linha continua só escolhendo, para mexer na vida de alguém sem sair do andar.
2. O aviso de que o mestre levou alguém a outro andar vai só para o dono do personagem.
3. Apagar um andar com escadas ligadas avisa e deixa apagar.
4. Nome repetido é recusado ao renomear. Sessão antiga com nomes iguais continua abrindo.

**Fases:**

1. **Seguir a vez entre andares. Feita (2026-12-29).** `storeyToVisit` (`storeyList.ts`) diz aonde a pessoa pode ir, com teste contra a recusa do servidor; `visitCombatant` (`storeyActions.ts`) escolhe, troca de andar e desliza a câmera.
   - Vale na trilha, na lista "+N" dela e na etiqueta (`StoreyTag.tsx`). O jogador só vai aonde tem aliado dele; nos outros, a etiqueta é só texto.
   - No celular, tocar na etiqueta abre a aba *Mapa* *(minha)*. No *Ver como jogador*, não há botão: o andar trocado seria o do mestre *(minha)*.
   - O grupo de mobs fechado em *Iniciativa* ganhou a etiqueta *(minha)*: antes só aparecia ao abrir.
2. **Avisos. Feita (2026-12-29).** O jogador lê que o mestre o levou a outro andar (não ao usar a escada, trocar de cena nem reconectar); o *Olhem aqui* diz os nomes de quem não viu; apagar um andar diz quantas escadas levam a ele (contagem só para o mestre).
   - Quem levou é marcado no servidor (`store.taken`, em `changeStorey`) e sai uma vez, no envio seguinte, pelo evento `storey:taken`. Por não depender de comparar estados na tela, trocar de cena e reconectar não disparam nada. Quem estava fora da mesa não recebe o aviso ao voltar.
   - Vale também para o invocado e para quando o mestre usa a escada pelo jogador *(minha)*. Vários da mesma pessoa saem num aviso só.
   - O *Olhem aqui* diz o personagem e a pessoa: *Mia (Ana)*.
3. **Escada, nomes e fechamento. Feita (2026-12-29).** Clicar de longe numa escada liberada diz que é preciso pisar (na não liberada, nada, para não entregar que ela leva a algum lugar); recusa do nome repetido; três idiomas, roteiro e o circuito `andares` do QA de novo.
   - `farStairAt` (`storeyList.ts`) decide se há o que dizer. Cala também a escada embaixo da névoa, a que já dá o botão e quem não tem personagem no andar *(minha)*. O mestre não recebe o aviso.
   - Nome igual conta sem diferenciar maiúsculas *(minha)*. Só o renomear recusa: criar e duplicar já escolhem um nome livre.

### Sobras do segundo QA (B-104)

Aprovado pelo dono e feito em 2026-12-29, para a 2.27.

- **Levar com clique:** *Levar ao andar…* vai ao andar e espera a casa de chegada (`storeyTaking.ts`, no molde da chegada da escada). Muda o que a fase de *Levar* dizia: a tela do mestre agora vai junto, e o aviso oferece voltar. *Na mesma casa* guarda o jeito antigo *(minha)*.
  - No servidor, `group:storey` ganhou `at` (opcional): o primeiro da lista fica nela; quem saiu do mesmo andar mantém a formação, e quem veio de outro fica na livre mais perto. Sem `at`, tudo como antes (o *Trazer* do *Levar o grupo para cá* usa assim).
- **Escada:** `storeyToSuggest` dá o andar vizinho pelo sentido da escada. É um botão, e não ligação automática *(minha)*: há escada só de enfeite.
- **Painel da escada:** `useCardSide`, o mesmo das zonas, escolhe o lado ao selecionar a escada. A conta passou a comparar **quanto** se tapa, e não só se tapa.
- **Lugar fechado:** `CLOSED_FLOOR` (`sceneLight.ts`), entre o mínimo de sempre e o de construir; não vale no telão, na imagem exportada nem no *Ver como jogador*.
- **Mira:** `aimFromList` (`storeyActions.ts`) mira pelo clique na trilha e nas listas (B-105); em quem está em outro andar, só avisa.

### Versão

**Decidido pelo dono (2026-12-29):** a 2.25 sai primeiro, sem os andares, porque a mudança é arriscada. Os andares são da 2.26, junto com o que a mesa vê (B-98, fase 4) e as correções do teste da 2.25.

## Desempenho

**Contorno do andar de baixo (2026-12-29, notebook, dev, 1600 × 900, 210 paredes embaixo):** zoom e arraste com p95 de ~17 ms, com e sem ele.

**No build (2026-12-29, notebook de referência, 1600 × 900, cena pesada, duas voltas de cada; `rpgBench.storeys()`, [medição](../desempenho/2026-12-29-b88-andares.json)):**

| | Um andar | 5 andares iguais, grupo em 3 |
|---|---|---|
| Arraste, p95 | 16,8 a 16,9 ms | 16,8 a 16,9 ms |
| Zoom, p95 | 16,8 a 16,9 ms | 16,8 a 16,9 ms |
| Estado de quem vê | 29 KB | 30 KB |

- **Trocar de andar:** o último quadro lento acaba 0,3 a 0,7 s depois do clique; trocar de cena leva ~0,95 s. Não precisa guardar no aparelho o chão dos andares já vistos.
- **Personagem andando com o grupo em três andares:** 41 a 54 ms do pedido à resposta, já com a visão refeita. Não medi a mesma conta com um andar só.

## Testes

Arquivo antigo abre igual; ida e volta com vários andares; cada item de *Segredo* visto por um jogador de outro andar; escada (não liberada, token fora dela, token alheio, fora da vez, chegada ocupada); levar em grupo, tudo ou nada; iniciativa única com o grupo dividido; troca de andar com *Desfazer* pendente.
