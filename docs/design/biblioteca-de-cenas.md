# Biblioteca de cenas e conjuntos prontos (B-89)

**Situação (2026-12-27):** comportamento aprovado pelo dono. Etapas 1 (duplicar cena e cena em arquivo) e 2 (conjuntos no servidor) feitas; faltam os conjuntos no mapa (etapa 3) e a documentação (etapa 4).

## Objetivo

Reaproveitar o preparo: repetir uma cena na mesma mesa, levar uma cena para outra campanha e guardar um pedaço de cena ("acampamento orc") para pôr onde quiser. Só o mestre.

## Duplicar cena e cena em arquivo

- **Duplicar:** cria "Taverna (2)" sem abrir, também com combate em andamento. A cópia é independente (ids novos em tudo) e conta no limite de cenas.
- **Baixar cena / Abrir cena de um arquivo:** a cena entra como nova, sem mexer no que está na mesa. Arquivo inválido é recusado inteiro, com a mesma conferência do arquivo de sessão.

A cópia é **preparo para usar de novo**, não o retrato da luta (isso é o arquivo de sessão):

| O quê | Na cópia |
|---|---|
| Imagem, grid, moldura, terreno, relevo, piso, clima | iguais |
| Paredes, portas, casas, pontes, escadas, navios, objetos, tochas, correntezas | iguais |
| Mobs e NPCs | vida cheia, sem condições nem vida temporária, magias e recursos cheios, fora da iniciativa; quem estava oculto continua oculto |
| Chefe que já mudou de fase | volta à primeira pelo modelo do bestiário; sem o modelo na mesa, fica na fase em que está, com a vida cheia (o app não guarda as fases que passaram) |
| Baús | fechados, com o conteúdo de agora |
| Efeitos | os do mestre; os de jogador, de aliado ou presos a quem não foi copiado ficam de fora |
| Desenhos | os do mestre; as setas dos jogadores ficam de fora |
| Marcadores | iguais; **no arquivo**, sem a ligação com o diário (é de outra campanha) |
| Névoa | ligada ou não, como estava, sem nada descoberto |
| Aliados, invocações e posições do grupo | não vão |

O arquivo leva as notas secretas do mestre: não é para mandar aos jogadores.

## Conjuntos

- **Guardar:** arrastar um retângulo no mapa, conferir a lista do que há dentro, desmarcar o que não entra e dar um nome.
- **Pôr:** a silhueta segue o mouse e um clique coloca; um *Desfazer* só tira tudo. Criatura em casa ocupada vai para a casa livre mais perto. Se passar de um limite da cena, nada entra.
- **Leva:** mobs e NPCs (como na tabela acima), objetos, tochas, baús, efeitos, e parede, casa, ponte, escada ou navio que esteja inteiro no retângulo. Não leva o chão pintado: emendar terreno e relevo sobre outro chão deixa marcas, e para isso há o *Duplicar cena*.
- **Onde moram:** na sessão, como o bestiário (nada é gravado sozinho, ADR-04), com baixar e abrir em arquivo para outra campanha.
- **Entra tudo ou nada:** recusado com o motivo se passar de um limite, sair da moldura, cair em cima de uma parede da cena ou de outro baú, ou se o grid for de outro tipo (quadrado, hex).
- **O que depende sai junto:** desmarcar a parede tira a arandela dela; desmarcar o mob tira o efeito que ele conjurou.
- **Nomes:** quem já existe na cena vira o próximo número ("Goblin 1" → "Goblin 4").
- **Desfazer** vale enquanto a cena estiver aberta e tira o que ainda estiver lá, com as invocações das criaturas do conjunto.
- **Fora desta versão:** girar ao pôr e conjuntos prontos de fábrica.

## Servidor

- `freshScene` (`server/src/actions/sceneFiles.ts`): a cópia limpa, usada ao duplicar, baixar e abrir.
- Ações `scene:duplicate` e `scene:import`; evento `scene:export` (só o mestre recebe).
- Arquivo (`shared/src/sceneFile.ts`): `{ app, kind: "scene", format: 1, appVersion, savedAt, name, scene }`. Mob cujo modelo não existe no bestiário de quem abre perde só a ligação com ele.
- Conjuntos: regras das peças em `shared/src/sceneKit.ts` (`kitPiecesIn` diz o que entra, `kitPiecesAt` leva para outro lugar; servem também à lista e à silhueta da etapa 3), ações `kit:save`, `kit:rename`, `kit:remove`, `kit:place`, `kit:undo` e `kit:import` em `server/src/actions/kits.ts` e evento `kit:export`. O estado do mestre leva só o resumo de cada conjunto; as peças vêm pelo `kit:export`. Até 40 por sessão.
