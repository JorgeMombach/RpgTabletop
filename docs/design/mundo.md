# Gerador de mundo: mapa de continentes (B-36)

**Situação (2026-12-23):** caminho C aprovado pelo dono. Página aprovada (edição e desenho). Fases 1 (servidor), 2 (desenho no mapa, janela e botão do jogador), 3 (edição) e 4 (mapa do mestre) feitas. Falta só o pincel do mundo, que é item separado. Página de teste: [mundo-teste.html](mundo-teste.html) (gerador em `mundo-gerar.js`, desenho em `mundo-desenho.js`, montanhas e lugares em `mundo-simbolos.js`, ícones dos marcadores em `mundo-icones.js`).

> **O mundo saiu das cenas (B-78, 2026-12-23).** O dono reprovou o mundo como cena. Agora ele fica só na janela *Mapa do mundo*: botão do topo, um ou mais mapas (até 10), *Novo mapa*, renomear, apagar, *Trocar imagem*. Não ocupa a mesa, não conta nas cenas e não aceita parede, token, objeto nem névoa. O que este documento diz sobre "cena do mundo", 64 × 40 casas, régua, grid e névoa sobre o mundo é história; vale a *Revisão* do [ADR-27](../adr/ADR-27-mundo-como-fundo-de-cena.md).

## Por quê

Pedido do dono: "gerar mapa de continentes, gerar mundos, só pra galera poder situar as cenas". O mapa responde "onde fica isso?" e "onde foi aquela batalha?". É um registro (ADR-06): não calcula viagem, distância nem encontro.

**Dá certo quando:** em menos de um minuto o mestre tem um mundo bonito, escreve dois ou três nomes, põe um marcador na cena de hoje e mostra para a mesa.

**Falhou mesmo funcionando, se:** parece um mapa de batalha visto de longe; o mestre não consegue pôr os nomes da campanha dele; o jogador descobre pelo mapa um lugar que ainda era segredo; o app engasga com o mundo aberto.

**Não é:** globo, política e fronteiras, estradas, viagem com tempo e provisões, nem zoom contínuo do mundo até a cena de batalha.

## Os caminhos

O backlog recomendava uma cena com o motor do chão em escala grande. Para conferir, o mesmo mundo (semente 7) foi posto no `GroundRenderer` do app, com os terrenos, a água e o relevo de hoje, em 160 × 100 casas:

![O mesmo mundo no motor do chão e nos três estilos propostos](previas/mundo-comparacao.webp)

O motor desenha chão visto a poucos metros. De longe, a serra vira calçamento de pedra, o rio vira uma valeta em degraus com barranco e a espuma da praia fica do tamanho de um país. Não é defeito dele: é a escala. A conversão de bioma para terreno foi simples e daria para melhorar as cores, mas não a escala das texturas.

| | A. Motor do chão em escala grande | B. Imagem gerada como fundo | C. Mundo em dados, com desenho próprio (**recomendado**) |
|---|---|---|---|
| Aparência | Parece mapa de batalha; sem símbolo de montanha nem mata | A dos três estilos, borrada ao aproximar (lado máximo de 4096) | A dos três estilos, nítida em qualquer zoom |
| Desempenho | Refaz tudo a cada mudança de visão e a água anima sem parar | O melhor: uma imagem parada | Igual ao B, se o desenho for guardado numa imagem e refeito só ao parar o zoom |
| Edição pelo mestre | Pincel de terreno que já existe, mas rio, costa e nomes ficam por conta dele | Nenhuma: só gerar outro | Nomes e marcadores já; pincel próprio de terra, mar e serra depois |
| Trocar o estilo depois | Não | Não | Sim, o mundo é o mesmo |
| Nomes e marcadores | Novos nos três caminhos | Novos | Novos, e o nome acompanha a serra e foge do que já está escrito |
| O que o jogador recebe | O terreno inteiro | A imagem inteira, com o que estiver escrito nela | O contorno; nomes e marcadores secretos ficam no servidor |
| Arquivo de sessão | 1,0 MB | De 1 a 4 MB, conforme o formato (estimativa) | Uns 0,65 MB (conta) |
| Código novo | Pouco | Pouco | Mais: gerador, desenho e canal próprios |

**Recomendação: C.** Muda o que o backlog dizia num ponto só: continua sendo uma **cena**, mas o fundo dela é o mundo, desenhado por um passo próprio, e não o terreno. Por ser cena, já vêm de graça a troca de cena, a névoa (para esconder continente não descoberto), os desenhos, o ping e os tokens (o grupo como um token no mapa).

**Por que não guardar só a semente:** pelo ADR-25, as receitas podem mudar entre versões. Um mundo guardado como semente mudaria de forma ao atualizar o app, com os marcadores no lugar errado. Por isso a cena guarda o mundo pronto, e a semente só serve para gerar.

### Medições

Notebook de referência (AMD integrada, `0x0000164C`), Full HD, com outras sessões usando a mesma placa: servem para comparar os caminhos, não como régua. Tempo por desenho, mediana e p95.

| | Mediana | p95 |
|---|---|---|
| Motor do chão, visão mudou | 244 ms | 347 ms |
| Motor do chão, quadro parado (água animando) | 47 ms | 84 ms |
| Desenho próprio, chão, conforme o estilo e o zoom | 26 a 75 ms | 42 a 454 ms |
| Desenho próprio, rios, símbolos e nomes | 4 a 20 ms | 6 a 30 ms |

- O desenho próprio também não cabe em 17 ms, então **não pode ser refeito durante o arraste**. No app ele é guardado: a folha inteira numa imagem, e a parte visível refeita em resolução cheia quando o gesto termina (o zoom do mapa já funciona assim). Parado, não custa nada.
- Gerar leva de 0,9 a 1,5 s no Node e no Chrome com a máquina ocupada. É mais que as cenas de hoje (0,4 s) e seguraria o servidor. Meta da fase 1: até 0,4 s, ou gerar fora da linha principal. A prévia roda num Worker.

## O que o mestre vê

### Janela *Gerar mundo*

No painel **Construir**, ao lado de *Gerar cena*:

```
┌ Gerar mundo ──────────────────────────────────────┐
│ Terras     [Continentes ▾]                        │
│ Mar        ( Pouco  | Normal    | Muito  )        │
│ Montanhas  ( Poucas | Normal    | Muitas )        │
│ Clima      ( Frio   | Temperado | Quente )        │
│ Estilo     ( Ilustrado | Pergaminho )             │
│ [x] Sugerir nomes                                 │
│ ┌──────────────── prévia ────────────────┐        │
│ │        (o próprio mapa, pequeno)       │        │
│ └────────────────────────────────────────┘        │
│ Nome  [Mundo             ]                        │
│              [ Variar ]        [ Criar mundo ]    │
└───────────────────────────────────────────────────┘
```

| Opção | Valores | O que muda |
|---|---|---|
| Terras | Continentes · Continente único · Arquipélago · Mar interior | Onde a terra se junta |
| Mar | Pouco · Normal · Muito | Parcela de terra (nos continentes: 46%, 37% e 27%), igual em toda semente |
| Montanhas | Poucas · Normal · Muitas | Quantidade de serras |
| Clima | Frio · Temperado · Quente | Quanto do mapa é gelo ou deserto; o norte é sempre mais frio |
| Estilo | Ilustrado · Pergaminho | Só o desenho; troca depois sem mexer no mundo |
| Sugerir nomes | sim · não | Com nomes inventados ou em branco |

A semente não aparece, como em *Gerar cena*. Tamanho único: o mundo tem sempre 640 × 400 pontos.

### No mapa

A semente dá o ponto de partida, e o mestre muda o resto (pedido do dono, 2026-12-23). Tudo se arrasta, se clica para mudar e tem *Desfazer*:

- **Nomes:** renomear qualquer um, mudar tamanho e inclinação, apagar ou criar outro. O nome novo já nasce como mar, montanha ou região, conforme o ponto clicado.
- **Cidades e lugares:** arrastar, renomear, criar e trocar o desenho. São dez: cidade, vila grande, vila, porto, fortaleza, torre, ruínas, templo, acampamento e mina. Podem levar a uma cena, como o marcador (B-84); o jogador não recebe essa ligação.
- **Onde se edita:** na janela *Mapa do mundo*. Na cena do mundo, clicar num marcador abre a janela já com o cartão dele.
- **Marcadores:** texto, um dos 22 ícones (os Tabler que a interface já usa) ou uma imagem do mestre, e a cena a que leva. O cartão tem *Ir para a cena*, que é a troca de cena de sempre, com as travas dela (não troca com combate aberto).
- **Quem vê:** cada nome, lugar e marcador tem *Só eu* ou *Todos*. O marcador, a cidade e o nome novos repetem a última escolha do mestre para aquela lista; o primeiro nasce em *Só eu*, para nada vazar sem querer. Os do mundo gerado nascem visíveis.
- **Da cena para o mundo:** na lista de cenas, *Marcar no mundo* leva ao mapa já com a cena escolhida. Se um marcador já leva a ela, o botão vira *Ver no mundo*.
- **Do mundo para a cena:** *Gerar cena* e um clique no ponto abrem o gerador com o tipo que combina com o lugar: a cidade, ruína ou mina mais perto; senão, mar, costa, rio, serra ou o bioma. A cena criada já fica com um marcador ali.
- **Marcador que nasce de uma cena** tem o nome dela, então nasce sempre em *Só eu*, mesmo se a última escolha foi *Todos*.
- **O grupo está aqui:** marcador azul, um por mundo. Clicar de novo com a ferramenta traz o grupo para o ponto.
- Cena apagada: o marcador fica, sem o botão. Entrada do diário apagada: idem.
- O grid nasce desligado. Régua escondida, porque a medida em pés não faz sentido nessa escala. Sem clima nem luz da hora: um mapa não anoitece.

## O que o jogador vê

- O mundo, quando o mestre abre essa cena, e os nomes e marcadores liberados.
- No cartão: o texto e a entrada do diário, **só se ela também estiver liberada**. Nunca o nome da cena (as cenas preparadas são segredo do mestre) nem o botão de ir.
- O filtro é no servidor (`view.ts`): nome ou marcador secreto não sai de lá, com teste.
- **Limite conhecido:** a forma das terras vai inteira para o jogador mesmo com névoa, como acontece hoje com a imagem do mapa. A névoa cobre na tela.

## Como funciona por dentro

- **Gerador** em `shared/src/worldGen/`, função pura, no jeito do ADR-25: sorteio com semente e nenhuma função que varie entre motores.
- **Receita:** contorno das terras → serras como linhas que fogem da costa → altura → rios → umidade (o vento vem do oeste e seca atrás da serra) → temperatura → biomas → nomes. O nível do mar sai do próprio mundo. Os rios seguem uma inundação que começa no mar e sobe, então todo rio desce até o mar ou até outro rio.
- **O que a cena guarda** (`world`, opcional): estilo, altura (640 × 400, um byte por ponto; 0 é mar), umidade, temperatura e serra (320 × 200, um byte cada), rios como linhas, nomes, lugares e marcadores. Costa e biomas são recalculados.
- **Escala na cena:** 64 × 40 casas, cada uma com 10 pontos do mundo, para token e névoa funcionarem sem mudança.
- **Ações, só do mestre:** `world:generate` (opções, semente e nome; o servidor refaz e guarda como cena nova), `world:import` (imagem, tamanho, estilo e nome), `world:style`, `world:put` (cria ou muda um nome, lugar ou marcador, que vai inteiro) e `world:remove`. Uma ação só para os três, porque a regra é a mesma; com `id`, o *Desfazer* traz de volta o que foi apagado.
- **Envio:** a terra vai num evento próprio (`world`), ao entrar e ao trocar de cena. O estado completo leva só o estilo, os nomes e os lugares, já filtrados: sem os secretos e sem os que a névoa cobre.
- **Limites:** 80 nomes, 60 lugares e 60 marcadores, com até 60 letras cada. O mundo conta como uma das 20 cenas.
- **Sem WebGL 2:** o mundo aparece em cores chapadas, com nomes e marcadores.

### O desenho no app (fase 2)

- **Duas imagens prontas no Konva** (`client/src/map/world/WorldImages.tsx`): atrás, o mundo inteiro sem nomes, com 2 pixels por ponto; na frente, a tela com 20% de folga, em resolução cheia, com nomes e lugares. Andar e aproximar só movem as imagens. A da frente é refeita quando o gesto termina ou a folga acaba, um pouco por quadro.
- **Quem desenha o quê:** a terra, na placa, em faixas de 330 mil pixels, uma por quadro; montanhas, mata e lugares, no processador, dentro do Worker do mundo, que devolve faixas prontas; rios e nomes, na tela principal.
- **Por que o traço saiu da placa:** são dezenas de milhares de formas pequenas. O JavaScript levava poucos milissegundos, mas a placa integrada se atrasava, e o arraste de perto ficava com p95 de 33 a 166 ms.
- **Letra:** a da página aprovada era a reserva do sistema (Palatino), porque a Cinzel nunca chegou a carregar nela. O app usa a mesma: `"Palatino Linotype", "Book Antiqua", Palatino, Georgia`. Aparelho sem nenhuma delas mostra outra serifada.
- **Tela estreita:** com o mundo inteiro num celular, nomes e lugares encolhem até 68%.
- **Jogador:** `world:share` escolhe o mundo que o botão *Mapa do mundo* abre (um por vez; nenhum ao criar). Vai para ele só o que não é secreto nem está sob a névoa, sem o nome da cena. A terra é pedida na hora de abrir (`world:ground`).
- **Na cena de mundo** não há régua, relógio do céu, luz da hora nem clima, e a barra de construir não oferece terreno, relevo e piso. Paredes, tochas, baús, objetos, pontes e escadas continuam oferecidos.

### A edição no app (fase 3)

- **Mudança na hora, ação no fim:** o que está na mão aparece só nesta tela e vai ao servidor ao soltar, na pausa de quem escreve ou ao sair do campo (`client/src/map/world/useWorldEdit.ts`). Recusada, volta como estava.
- **A folha não é refeita a cada movimento:** o nome ou lugar arrastado sai dela e anda por cima numa imagem própria (`itemPicture.ts`), até a folha nova ficar pronta com ele.
- **Desfazer:** 60 passos, deste navegador, um mundo de cada vez. Letras seguidas no mesmo nome contam como um passo.
- **O que o mestre mexeu** (`fixed`) aparece sempre e escolhe o lugar antes dos nomes gerados.
- **Marcadores** têm tamanho de tela e são imagens prontas (`pinPicture.ts`, `WorldPins.tsx`). A imagem do mestre é reduzida para 80 px, porque vai no estado a cada envio.
- **O jogador não recebe** a cena a que o marcador leva, nem a ligação com uma entrada do diário que não foi liberada.

**Com 60 marcadores na cena** (mesma régua da medição abaixo): p95 de 16,8 a 17,1 ms em tudo nas rodadas limpas, nos dois estilos. Arrastar uma cidade ou uma serra na janela: p95 de 16,9 ms. Em várias rodadas o Chrome sem janela travou de 0,2 a 1,8 s e estragou um ou dois cenários. Três rodadas sem marcador, alternadas com três com 60, travaram igual, e a mais limpa das seis foi com 60: os marcadores não pesam. Vale conferir no app com a janela aberta.

### O mapa do mestre (fase 4)

- **Onde:** a janela *Gerar mundo* tem *Gerar* e *Usar meu mapa*. A imagem passa pela mesma preparação da imagem de mapa comum: até 4096 px, PNG, JPG ou WebP. A busca (Ctrl+K) abre direto em *Usar meu mapa como mundo*.
- **Formato:** o mundo tem o formato da imagem, em casas inteiras, no maior tamanho que cabe em 64 × 40. Mapa quadrado dá 40 × 40, sem corte nem borda vazia; o arredondamento apara no máximo meia casa. Tira muito comprida (lado menor abaixo de 10 casas) é cortada nas pontas.
- **Nada é adivinhado:** o app não sabe onde é mar ou serra na imagem. Por isso não sugere nomes, todo nome novo nasce como *região*, e *Gerar cena* sugere *Campo*, a menos que haja uma cidade, ruína ou mina por perto.
- **O estilo** vale só para a letra e os símbolos; a imagem não muda.
- **Por dentro:** `ground` guarda a terra gerada ou a imagem com o tamanho dela (`WorldPicture`). A imagem vai no mesmo evento da terra, fora do estado, e o estado leva só o tamanho (`size`). Item fora da imagem é recusado no servidor.

### Trocar a imagem (B-74)

- **Onde:** *Trocar imagem*, ao lado do estilo, só em mapa feito de imagem. Antes de valer, uma prévia mostra a imagem nova com os nomes, lugares e marcadores já por cima.
- **Mesmo formato:** nada se move. **Outro formato:** o mapa passa ao formato novo e cada item fica na mesma posição proporcional (`moveToSize`, em `shared/src/world.ts`), então nada fica de fora.
- **Desfazer:** por 20 s, no aviso. Troca de volta para a imagem anterior com a mesma conta; o que foi criado ou movido nesse meio-tempo fica. Outro formato zera o *Desfazer* das edições de antes, que guardava posições do tamanho antigo.
- **Quem está com o mapa aberto** vê a imagem nova sem recarregar: a terra é outro objeto no servidor, então a marca `land` muda e a janela a pede de novo.

**Com uma imagem de 4096 × 2560 e 60 marcadores:** em três rodadas, p95 de 16,8 a 17,3 ms em todos os cenários nas passagens sem travada. As travadas do Chrome sem janela caíram num cenário diferente a cada vez, e também na cena vazia. O arraste rápido de perto ficou em 17,2 e 17,3 ms, no limite da régua.

**Medição:** `rpgBench.world("illustrated" | "parchment")`, 1600 × 900, notebook de referência, no build e no Chrome sem janela. p95 em ms; antes = tudo desenhado na placa:

| | Antes | Ilustrado | Pergaminho |
|---|---|---|---|
| Parado | 16,9 | 16,8 | 16,8 |
| Zoom | 16,8 | 16,9 | 16,8 |
| Arraste, mundo inteiro | 16,9 | 16,8 | 16,8 |
| Arraste de perto | 33,3 | 16,8 | 16,9 |
| Arraste rápido de perto | 50 | 16,8 | 16,9 |

Foram três rodadas do Ilustrado e uma do Pergaminho. Numa das três, o arraste deu 267 ms com o mundo inteiro e 50 de perto, mas a cena vazia medida logo antes também travou (233 e 200). Sem janela, o Chrome para de 0,2 a 1,5 s de vez em quando, sem JavaScript rodando, com ou sem mundo; por isso o pior quadro não serve de régua aqui.

## Fases

1. **Gerador no `shared/` e no servidor (feita, 2026-12-23):** `world:generate`, arquivo de sessão, envio, nomes em três idiomas. Gerar baixou de 0,8 a 1,5 s para uns 0,43 s no pacote do servidor (meta: 0,4).
2. **Desenho no mapa e janela (feita, 2026-12-23)** com prévia, no estilo escolhido, e o botão *Mapa do mundo* do jogador. Já dá para usar, com os nomes sugeridos.
3. **Edição (feita, 2026-12-23):** nomes, lugares e marcadores (criar, arrastar, renomear, liberar, apagar, desfazer), ícone por imagem, ligação com a cena e o diário, *Marcar no mundo*, gerar a cena a partir do ponto, *O grupo está aqui*, visão do jogador no celular.
4. **Mapa do mestre (feita, 2026-12-23):** importar uma imagem no lugar do mundo gerado, com os mesmos nomes, lugares, marcadores e cenas por cima.
5. **Pincel do mundo** (item separado, B-75): levantar terra, abrir mar, erguer serra, mudar o clima; os rios se refazem.

## Testes

- **Unitário:** mesma semente, mesmo mundo; parcela de terra de cada opção; todo rio termina no mar ou em outro rio; cidade nunca no mar; nomes sem repetir; nenhuma função proibida nos arquivos.
- **Servidor:** só o mestre; opção inválida recusada; limite de cenas; jogador não recebe nome nem marcador secreto, nem o nome da cena; ida e volta no arquivo; arquivo antigo abre.
- **Em tela:** cada tipo de terra em várias sementes, de longe e de perto, mestre e jogador, celular.
- **Desempenho:** parado, arraste e zoom com o mundo aberto, na régua do notebook (≥ 58 fps, p95 ≤ 17 ms).

## Já conferido na página

- 40 mundos (10 sementes em cada tipo de terra, variando mar, montanhas e clima): em todos, cada rio que chega à costa termina nela, e a água só cresce rio abaixo.
- Quatro mundos comparados camada por camada (altura, rios, nomes…): idênticos no Node e no Chrome. Firefox e Safari não foram testados.
- Outros 40 mundos depois da segunda rodada: nenhuma cidade na água (antes, 13 caíam nela), nenhum nome repetido.
- Fotos de 10 sementes, nos quatro tipos de terra e nos três estilos, de longe e de perto.
- Edição com ponteiro de verdade no Chrome: arrastar cidade, renomear, trocar o símbolo, criar nome, lugar e marcador, liberar, apagar e desfazer. Como jogador, o que é secreto some e nada se arrasta. Enviar imagem para o marcador ainda não foi testado.
- Na semente 7, nenhum dos 30 nomes gerados se sobrepõe. Nome que o mestre mexeu aparece sempre, mesmo por cima de outro.

**Limites da página:** ao arrastar, ela refaz o desenho inteiro (o app não vai fazer isso). O nome de uma serra muito curva sai reto. Os nomes inventados usam uma lista curta de sílabas e, no app, precisam das formas em inglês e espanhol ("Mar de…", "Serra de…").

## Decidido pelo dono (2026-12-23)

1. **Caminho:** o C, mundo em dados com desenho próprio.
2. **Estilo:** *Ilustrado* e *Pergaminho*, à escolha do mestre.
3. **Nomes:** inventados para quem quer rapidez, mas todos editáveis.
4. **Tudo se ajusta:** a semente só dá o padrão. O mestre arrasta, renomeia e cria cidades, nomes e marcadores.
5. **Marcador novo:** secreto ou à vista, como o mestre quiser.
6. **Pincel de terra, mar e serra:** depois, em item separado.
7. **Desenho:** gostou das costas e das ilhas; cidades, vilas e montanhas estavam com "cara de Canva". Refeitas em `mundo-simbolos.js`, cada uma diferente da vizinha.
8. **Edição:** arrastar, criar e renomear aprovados como estão na página.
9. **Lugares, terceira rodada:** ainda "cartunescos" perto de um mapa que parece físico. Os dez, de cidade a mina, viraram gravura: traço de pena que engrossa e afina, luz da esquerda como nas montanhas, sombra em riscos e cor de aguada sobre o papel.
10. **Lugares como gravura:** aprovados.
11. **Jogador:** vê o mundo a qualquer hora, num botão *Mapa do mundo*, depois que o mestre liberar.
12. **Cena a partir do ponto:** clicar no mapa gera ali a batalha, já com o tipo sugerido pelo lugar (floresta, costa, deserto…), pelo *Gerar cena* que já existe.
13. **O grupo está aqui:** marcador especial que o mestre arrasta.
14. **Mapa do mestre:** importar uma imagem e pôr cidades, nomes, marcadores e cenas por cima, logo depois da edição.
15. **Estilo *Relevo*:** sai.

## Falta o dono confirmar

- **Quantos mundos por sessão.** Adotado na fase 2, sem resposta dele: pode ter mais de um (outro continente, outro plano), e o mestre escolhe qual os jogadores abrem, um por vez.

## Decisão registrada

[ADR-27](../adr/ADR-27-mundo-como-fundo-de-cena.md).
