# Navio: a escuna

Item B-37 do [backlog](../backlog.md). Desenho de 2026-12-22, **à espera da aprovação do dono**; nada disto está no app. Página de teste: [navio-teste.html](navio-teste.html). O galeão fica para depois.

## Por quê

O dono quer um navio cujo convés sirva de palco de combate: abordagem, tokens dos dois lados, barris para se esconder atrás. Os barcos que já existem (a remo e com vela) têm até 3 casas e são cenário, não lugar de luta.

## O que é

Uma escuna de 8 casas de casco (perto de 10 com o gurupés e a ponta da retranca), dois mastros e velas recolhidas, vista de cima. O casco e o convés fazem papel de chão: o grid passa por cima, os tokens andam em cima e o mestre põe barris, caixotes e o que mais quiser no convés, com os objetos de sempre.

Na escuna as velas ficam presas a retrancas que correm ao comprido, no meio do navio, e não a vergas atravessadas. Recolhidas, elas ocupam uma faixa fina na linha do meio. No convés de duas fileiras essa faixa cai em cima de uma linha do grid, entre as fileiras, e quase não encosta nos tokens.

### Não metas

- Não calcula nada: não navega, não afunda, não dá cobertura (ADR-06).
- Não balança. Um convés que se mexe embaixo de tokens parados parece defeito, e obrigaria a redesenhar o chão a cada quadro.
- Galeão, canhões, castelos elevados e velas abertas ficam para depois.

## Caminhos comparados

| | A. Objeto em pedaços (proa, meio, popa) | B. Objeto assado maior | C. Convés como piso | **D. Peça do mapa, assada em textura própria (recomendado)** |
|---|---|---|---|---|
| **Nitidez** | Boa (96 pontos por casa), com risco de emenda à mostra entre os pedaços | Ruim com o que existe: o lugar maior do atlas tem 328 px para 3,4 casas; esticado a 8 casas sobram 34 pontos por casa | Tábuas ótimas, mas a borda segue pontos de 1/4 de casa: a proa sai facetada | Ótima: 128 pontos por casa, só com o detalhe fino calculado na hora |
| **Placa integrada** | Três lugares grandes do atlas, disputados com os outros objetos | Lugar novo no atlas para um tipo só; com muitos objetos na tela a nitidez dele cai junto | O mais barato | Textura própria de 9,2 MB por navio, preparada uma vez |
| **Grid no convés** | Não aparece: os objetos ficam por cima do grid | Não aparece | Aparece | Aparece: o casco entra no bloco do chão, como a ponte |
| **Tokens e objetos em cima** | Funciona, mas o objeto depende da ordem da lista, e clicar no convés pega o navio | Igual | Funciona | Funciona; o navio só é escolhido com a ferramenta dele |
| **Paredes no convés** | Ficam escondidas embaixo do navio | Igual | Aparecem | Aparecem |
| **Mover e girar** | Três objetos para mover juntos | Simples | Não dá: teria de apagar e pintar de novo; tábuas só na horizontal ou na vertical | Simples |
| **Arquivo de sessão** | Nada muda | Nada muda | Nada muda | Uma lista nova por cena, opcional, como a das pontes |

**Recomendado: o D.** É o caminho que as pontes já provaram: uma peça do mapa com lista própria, desenhada no chão. Os caminhos A e B perdem o grid no convés, que é justamente o que um palco de combate precisa. O C não faz proa, não gira e não se move.

O limite de nitidez que preocupava no backlog vinha de guardar o desenho num quadrado. O navio é comprido e estreito: numa caixa retangular, a nitidez de 128 pontos por casa cabe em 1370 × 441 px por peça.

## Como fica

### Duas peças

1. **Casco e convés**, desenhados no chão, depois das pontes. O grid, as paredes, os objetos e os tokens ficam por cima.
2. **Mastreação** (mastros, retrancas, velas recolhidas, enxárcias, gurupés e flâmula), desenhada depois dos objetos de baixo e, no padrão recomendado, antes dos tokens. Por ser separada, pode ser escondida ou trocada (velas abertas, no futuro) sem refazer o casco. A sombra dela cai solta no convés e na água, pela altura de cada parte.

### Dados e ações (proposta)

- `ships: Ship[]` por cena: `{ id, kind: "schooner", col, row, rotation, seed, beam: 2 | 3, rigging: boolean }`.
- `ship:add`, `ship:update` e `ship:remove`, só do mestre, validadas no servidor.
- Até **4 navios** por cena (perto de 37 MB de textura com todos na tela).
- Arquivo de sessão: lista opcional. Arquivo antigo abre sem navio, como já acontece com as pontes (`b.bridges ?? []` em `session-file.ts`).
- Trocar o grid não apaga o navio. *Limpar campo* apaga.
- Os jogadores veem o navio como veem o piso e as pontes, por baixo da névoa.

### Interface (proposta)

Ferramenta **Navio** no painel *Construir*: clicar põe o navio, com a prévia antes; arrastar move, a alça gira, e o painel tem *Convés* (2 ou 3 fileiras), *Mastros e velas* (mostrar ou esconder) e *Variar*. No giro de 0°, 90°, 180° e 270° as tábuas acompanham as casas; nos outros o navio aparece torto em relação ao grid, e tudo continua funcionando.

### Desenho

- A forma está em [navio-glsl.js](navio-glsl.js), no formato do app: `NAVIO.HULL`, `NAVIO.RIG` e as partes comuns.
- **Emenda sem serrilha:** o material assado é lido ponto a ponto, e uma faixa clara e fina aparece em degraus de perto. A cinta pintada é traçada pela distância até a borda, que é suave; nas outras emendas a cor vai um pouco na direção da parte vizinha.
- **Convés mais claro que a borda:** com a mesma madeira em tudo, de longe o navio virava uma mancha marrom e os tokens sumiam nela.
- **Sem água embaixo:** nada impede; em terra vira navio encalhado ou em estaleiro. A espuma só deve aparecer sobre a água.
- **Sem WebGL 2:** contorno do casco numa cor chapada, para o mestre não perder o navio.

## Medidas

Na página de teste, no notebook com placa integrada (AMD Radeon), 1920 × 1080:

| | |
|---|---|
| Preparo do casco e da mastreação a 128 pontos por casa | ~17 ms cada, uma vez por navio |
| Idem a 96 / a 48 pontos por casa | ~12 ms / ~5 ms cada |
| Memória a 128 / a 96 / a 48 | 9,2 / 5,2 / 1,3 MB por navio |
| Compilação da forma do casco / da mastreação | 1,4 s / 1,0 s (o combinado no projeto é até 3 s) |
| Compilação do programa que desenha as peças | **5,5 s** |
| Um desenho da cena inteira da página | ~9 ms com a escuna; ~10 ms com o barco de hoje esticado |

- O tempo por desenho é da página toda (água, barcos, tokens) e só serve para comparar um com o outro. Não é medição do app.
- Os ~34 ms de preparo passam de um quadro (16,7 ms). No app, preparar uma peça por quadro ainda dá dois quadros longos ao pôr o navio. Se incomodar, o preparo pode ser feito em faixas.
- **Pendente para o app:** baixar os 5,5 s do programa de desenho. Boa parte é a cor de todos os materiais, e o navio usa só cinco deles.

## Página de teste

`npm run paginas` e abrir <http://127.0.0.1:5197/navio-teste.html>. A primeira abertura leva alguns segundos compilando.

- **Hoje** mostra o barco com vela do app esticado para 8 casas; **Novo**, a escuna.
- Os barris e caixotes no convés e os dois barcos na água são objetos do app, com a mesma luz, para comparar.
- *Convés*, *Mastros e velas* e *Pontos por casa* mostram as opções das escolhas abaixo.

Conferido pelo checklist da skill `objeto-novo`: de longe (40 px por casa) e de perto (240), dia, entardecer e luar, cinco sementes, giros de 0°, 45° e 90°, sem erro da placa.

## Escolhas do dono

1. **Caminho:** peça do mapa (D)? *Recomendado: sim.*
2. **Convés:** duas fileiras têm a proporção de uma escuna e cerca de 12 casas para tokens; três fileiras dão cerca de 18, com o casco mais gordo e a retranca em cima da fileira do meio. *Recomendado: duas como padrão e três como opção; a forma já faz as duas.*
3. **Mastros e velas:** embaixo dos tokens, em cima ou escondidos? *Recomendado: embaixo, com a opção de esconder. Em cima é mais fiel, mas cobre tokens.*
4. **Mover o navio leva junto os tokens e objetos do convés?** *Recomendado: não na primeira versão. É outra função, com desfazer e permissões próprias.*

## Fases depois da aprovação

1. Contrato, ações, arquivo de sessão e filtro, com testes no servidor.
2. Passe do navio no renderizador (casco no chão, mastreação depois dos objetos, alturas para a luz) e a compilação do desenho mais leve.
3. Ferramenta, prévia, textos nos três idiomas.
4. Medição na placa alvo com navio na cena e fechamento.

## Rascunho de ADR (PROPOSTA, sem número)

> **ADR-NN — Navio como peça do mapa, com o convés no chão**
>
> - **Estado:** proposta (2026-12-22). Só entra em `docs/adr/` se o dono aprovar.
> - **Contexto:** o navio é grande (8 casas ou mais) e o convés é palco de combate: precisa do grid, de tokens e de objetos por cima, e de ser movido e girado inteiro. Os objetos ficam por cima do grid e dividem um atlas feito para até 3,4 casas; o piso não gira, não se move e tem borda de 1/4 de casa.
> - **Decisão:** o navio é uma peça do mapa com lista própria por cena (`ships`), como as pontes. A forma é assada em duas peças, casco e mastreação, cada uma numa textura retangular só dela, fora do atlas dos objetos. O casco é desenhado na saída do chão, embaixo do grid; a mastreação, depois dos objetos de baixo.
> - **Alternativas:** objeto em pedaços; objeto assado maior no atlas; convés como material do piso (comparação em `docs/design/navio.md`).
> - **Consequências:** o convés funciona como qualquer chão, sem regra nova para tokens, paredes ou objetos. Custa ações, ferramenta e passe novos, e 9,2 MB de textura por navio na tela. O galeão reaproveita o mesmo caminho com outra forma. O navio não balança e, na primeira versão, não carrega o que está em cima.
