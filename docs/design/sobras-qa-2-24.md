# Sobras do QA da 2.24 (B-98)

**Situação (2026-12-28):** aprovada pelo dono, com as três recomendações das *Decisões*. **Fases 1 a 3 feitas**, na 2.25.0, e a **4**, em `feat/ajustes-2.26` (2026-12-29). Os pontos vêm do [relatório do QA](../testes/qa/2026-12-28-emboscada.md); os 4 bugs e o fluxo 1 já saíram na 2.24 (B-97).

## Objetivo

Tirar do caminho o que fez o agente do QA parar ou errar numa emboscada comum: achar, entender e voltar atrás. São ajustes em telas que já existem, sem tela nova.

**Fora:** mudar regra de jogo (ADR-06) e as propostas recusadas no B-71 (barra flutuante no clique do token, barra de ação do personagem).

## O que já está resolvido

- **Buscar *armadilha* no Ctrl+K:** o B-101 deu essa palavra à zona com gatilho. Conferido na tela: ela vem depois da *Armadilha de Caça* e da magia *Encontrar Armadilhas*, que têm a palavra no nome.
- **Revelar os ocultos na hora do gatilho:** o aviso já revela todos os escolhidos num clique. O que ainda se faz um por um é **escolher** as criaturas ao montar a zona.

## Fase 1: achar e ler (P) · feita

Só tela, sem mudar o servidor.

**Como ficou (2026-12-28):**
- **O Esc era defeito, e do app todo.** A dica aberta embaixo do mouse se fecha com o Esc e segurava a tecla, então o mapa não a recebia; valia também para as ferramentas da barra. Agora ela passa adiante (`client/src/tipGuard.ts`, `letThrough.ts`). Mudar as escutas do mapa para o `document` não basta: com o foco no botão, a dica segura antes.
- **Na ficha completa, os botões da magia foram para baixo do nome,** porque escritos não cabem ao lado. *Concentrar*, que era só um *C*, também ganhou nome.
- **Título comprido** (*Efectos en el mapa*) não cabe nem sozinho: quebra em duas linhas.

1. **Vida no grupo selecionado.** Cada linha da lista mostra a vida (*12/20*) ao lado do nome. O jogador só agrupa os próprios aliados, então não vê vida nova.
2. **Título cortado na coluna estreita.** O botão ao lado desce para a linha de baixo antes de o título ser cortado.
3. **Catálogos de magias e de itens.** A busca começa vazia a cada abertura e ao trocar o idioma. Os filtros (classe, círculo, tipo) ficam: quem monta um mago escolhe *Mago* uma vez.
4. **Magia à mão com nome repetido.** Aviso embaixo do nome: *Lia já tem Bola de Fogo*. Não impede.
5. **Botões da magia com nome.** Na ficha grande, a linha mostra *Área*, *Acerto* e *Dano* escritos. Na coluna estreita e no celular ficam os ícones, com a dica de hoje.
6. **Palavras da busca para o marcador:** *ponto*, *local*, *nota*, *lembrete*.
7. **Esc com o foco num botão do painel.** O QA viu duas vezes e não conferiu. Primeiro repetir; se não acontecer, fica registrado e não se mexe.

## Fase 2: a zona e a carta da mesa (P) · feita

Só tela.

**Como ficou (2026-12-28):**
- **O lado se escolhe quando o cartão abre** ou o mapa se enquadra, e não a cada arrasto: um cartão que troca de lugar debaixo do mouse faz clicar no botão errado (`client/src/map/zones/cardSide.ts`).
- **Os dois cartões abertos** não se cobrem. No mapa estreito não cabem lado a lado: vale o lado em que se cobrem menos, e o de editar fica por cima, com o × à vista.
- ***As selecionadas*** pega só quem está oculto no grupo; com um token só escolhido, também vale.
- **No topo, o mestre lê *Mostrando*,** e não mais *Ver o que o mestre mostrou*: com o botão novo, a frase inteira não cabia em 1024 px.

1. **Cartões da zona sem tapar a zona.** O aviso de quem entrou abre à esquerda e o cartão de editar, à direita. Quando a zona está embaixo do cartão, ele abre do outro lado. Se os dois lados tapam, fica onde é hoje.
2. ***Ver no mapa* escrito** no aviso, no lugar do ícone sozinho.
3. **Escolher as criaturas de uma vez.** Ao lado de *Revelar*, na zona: *Todas as ocultas* e *As selecionadas* (as do grupo no mapa). Vale o limite de 30.
4. **Parar de mostrar à mão.** Na janela que o mestre vê, um botão *Parar de mostrar*, que fecha para todos e no telão. O × continua fechando só a dele, e o botão do topo ganha a mesma saída. Também na busca Ctrl+K.

## Fase 3: voltar atrás no dano (M)

Muda o servidor.

Hoje, *Desfazer a vida* devolve os pontos, mas a linha do log continua dizendo *Metade*, e o servidor recusa aplicar de novo.

- **Desfazer a vida reabre a linha.** O servidor passa a lembrar de qual rolagem veio a última mudança de vida. Ao desfazer, de um ou do grupo, o alvo volta a ter *Inteiro*, *Metade* e *Nada*.
- **Um desfazer no próprio selo do log,** para quem pode aplicar. É o único caminho para o *Nada*, que não mexe na vida.
- **Vida que mudou depois não volta.** Vale a recusa de hoje, com o mesmo aviso, e o selo fica.
- **Concentração:** desfazer não apaga o teste que já foi pedido, como hoje.

Testes: metade → desfazer → inteiro dá a vida certa; o mesmo no grupo; vida mexida no meio recusa e mantém o selo; *Nada* reabre; jogador não reabre alvo que não é dele; rolagem secreta, só o mestre; sessão da 2.24 abre igual.

**Feita em 2026-12-29.** O que apareceu no caminho:

- O selo usa uma ação nova, `roll:reopen`, um alvo por vez. A permissão é a de aplicar.
- A recusa do selo tem texto próprio, *A vida de {nome} mudou depois: não dá para desfazer*, no modelo da do grupo. A do *Desfazer* do painel continua a de sempre.
- Aplicar a vários de uma vez (*Todos os que faltam*) passou a contar como mudança em grupo: antes, *Desfazer a vida* do grupo recusava o que veio do log.
- Dano em quem já estava com 0, ou cura em quem já estava cheio, não muda a vida: reabre sem devolver nada.
- O que o servidor lembra não vai no arquivo de sessão, como o desfazer de hoje. Com o servidor reaberto, o selo de uma rolagem antiga recusa, menos o *Nada*.
- O contrato do arquivo de sessão não mudou: a linha reaberta é igual à que nunca foi aplicada.

## Fase 4: o que a mesa vê (M) · feita

Depende das decisões 1 a 3, abaixo.

1. **Nome da magia na área.** No mapa, *Bola de Fogo · Esfera 20 ft*, quando a área vem do botão da magia. Trocar a forma à mão ou sair da ferramenta tira o nome. O nome passa pelo servidor, com limite de tamanho.
2. **Telão com a luta inteira.** Na vez de alguém, o enquadramento inclui também os inimigos à vista por perto e a área que está sendo marcada.
3. **Número da iniciativa dos inimigos.** Conforme a decisão 1.

Testes: o que cada papel recebe, procurado em tudo o que chega ao jogador e ao telão; as contas da câmera, que são puras. Em tela: mestre, jogador, celular e telão. Desempenho do telão com a área se mexendo.

O que apareceu no caminho:

- **O grupo de mobs se reconhecia pelo número.** Sem ele, *Goblin 1–6* viraria seis linhas. O servidor manda um sinal de quem age junto (`initHidden`), que é o id do primeiro que o jogador recebe: o de alguém na névoa entregaria que há mais gente.
- **Atrasar a vez contava o número.** Quem espera um inimigo empatava com ele; com a opção ligada, o aliado fica com o próprio número e só muda de lugar.
- **A ordem ainda dá uma faixa:** quem está entre um 18 e um 12 tem algo entre eles. É o preço de deixar a ordem à vista, como decidido.
- **"Inimigos" do telão são os de quem está na vez:** na vez de um mob, entram os personagens por perto.
- **A faixa da iniciativa cobria o alto do quadro**, às vezes com quem está na vez embaixo. O quadro agora começa abaixo dela.
- **Desempenho:** telão a 1280 × 720, com a área se mexendo 30 vezes por segundo: 60 fps, p95 de 16,9 ms, igual a parada. A conta do quadro leva 0,17 ms com 200 mobs. Mesa leve, no computador do dono.

## Decisões do dono

1. **O jogador vê o número da iniciativa dos inimigos?** Hoje vê, junto com o d20 na dica.
   - **Opção da mesa, começando como hoje (recomendo).** Um *Esconder a iniciativa dos inimigos* em *Configurações › Mesa*, ao lado do que já esconde dano e cura. A ordem continua à vista; o número não sai do servidor.
   - Esconder sempre: mais simples, mas muda a mesa de quem gosta de ver.
   - Deixar como está.
2. **Quem lê o nome da magia na área?**
   - **A do jogador, todos; a do mestre, só ele (recomendo).** O inimigo que mira não entrega a magia antes da hora.
   - Todos leem sempre: mais simples, mas mostra a magia do inimigo.
3. **O telão deve abrir mais o quadro?** Você decidiu que a câmera segue a vez (B-94), e isto muda um pouco essa regra.
   - **Só até um limite (recomendo):** inimigos a até 12 casas de quem está na vez, sem afastar além de 24 casas de altura.
   - Deixar como está.

## Ordem

As fases não dependem uma da outra. Proponho 1, 2 e 3 antes da 2.25 e a 4 depois das decisões; se a 4 atrasar, a versão sai sem ela. Cada fase fecha com antes e depois para o dono aprovar, testes, CHANGELOG e roteiro da versão.
