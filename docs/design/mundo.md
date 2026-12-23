# Gerador de mundo: mapa de continentes (B-36)

**Situação (2026-12-23):** caminho C aprovado pelo dono. Página aprovada (edição e desenho). Fases 1 (servidor) e 2 (desenho no mapa, janela e botão do jogador) feitas; a próxima é a 3, edição. Página de teste: [mundo-teste.html](mundo-teste.html) (gerador em `mundo-gerar.js`, desenho em `mundo-desenho.js`, montanhas e lugares em `mundo-simbolos.js`, ícones dos marcadores em `mundo-icones.js`).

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
- **Cidades e lugares:** arrastar, renomear, criar e trocar o desenho. São dez: cidade, vila grande, vila, porto, fortaleza, torre, ruínas, templo, acampamento e mina.
- **Marcadores:** texto, um dos 22 ícones (os Tabler que a interface já usa) ou uma imagem do mestre, e a cena a que leva. O cartão tem *Ir para a cena*, que é a troca de cena de sempre, com as travas dela (não troca com combate aberto).
- **Quem vê:** cada nome, lugar e marcador tem *Só eu* ou *Todos*. O marcador novo repete a última escolha do mestre; o primeiro nasce em *Só eu*, para nada vazar sem querer.
- **Da cena para o mundo:** na lista de cenas, *Marcar no mundo* leva ao mapa já com a cena escolhida.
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
- **O que a cena guarda** (`world`, opcional): estilo, altura (640 × 400, um byte por ponto; 0 é mar), umidade, temperatura e serra (320 × 200, um byte cada), rios como linhas, nomes e lugares; os marcadores entram na fase 3. Costa e biomas são recalculados.
- **Escala na cena:** 64 × 40 casas, cada uma com 10 pontos do mundo, para token e névoa funcionarem sem mudança.
- **Ações, só do mestre:** `world:generate` (opções, semente e nome; o servidor refaz e guarda como cena nova), `world:style`, `world:label`, `world:place` e `world:pin` (criar, mudar, apagar).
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
3. **Edição:** nomes, lugares e marcadores (criar, arrastar, renomear, liberar, apagar, desfazer), ícone por imagem, ligação com a cena e o diário, *Marcar no mundo*, gerar a cena a partir do ponto, *O grupo está aqui*, visão do jogador no celular.
4. **Mapa do mestre:** importar uma imagem no lugar do mundo gerado, com os mesmos nomes, lugares, marcadores e cenas por cima.
5. **Pincel do mundo** (depois, em item separado): levantar terra, abrir mar, erguer serra, mudar o clima; os rios se refazem.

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
