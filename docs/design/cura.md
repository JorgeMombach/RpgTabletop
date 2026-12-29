# Cura e uso de itens no mapa

Desenho do B-67, feito com o dono em 2026-12-22 para a versão 2.19 (branch `feat/ajustes-2.19`). **Status: documento e página de teste aprovados pelo dono em 2026-12-22; feito no app em 2026-12-22 (B-67, fases 2 a 4).** As decisões marcadas *(chamada minha)* foram propostas por mim e aprovadas junto com o documento.

## Por quê

O dono perguntou: "como ficam os efeitos em uso de itens (poções, itens de cura) e magias de cura? Hoje temos só dano." Depois do B-30, o dano tem um caminho completo: escolher o alvo, rolar e ver o efeito ir de um token ao outro. A cura não tem. Quem cura precisa rolar por fora e digitar o valor no menu do token, e a poção não sai do inventário.

## O que já existe (e não muda)

- **Vida:** `hp:change` soma ou tira e **trava no máximo**. A cura não mexe na vida temporária e, quando o personagem volta a ter vida, apaga os testes contra a morte (`changeHp`/`setHp` em `server/src/actions/combatants.ts`).
- **Número subindo:** toda vez que a vida muda, o servidor manda o golpe ou a cura (`HpHit`) e o token mostra "−7" vermelho ou "+9" verde (`FloatNumber` em `client/src/map/Token.tsx`, fila em `client/src/map/hits.ts`). A regra *Esconder dano e cura dos inimigos* esconde esses números dos jogadores nos mobs e NPCs.
- **Elemento cura** (B-30): é um dos 14 elementos. Tem uma bola verde que voa até o alvo e solta estrelinhas subindo nele (`impact: "heal"` em `client/src/map/attackFx.ts`). O palpite pelo nome já acha "cura" e "heal".
- **Permissão:** o mestre edita tudo; o jogador edita só os próprios aliados (`canEdit`). **Isso não muda.**
- **Slots de magia:** marcados à mão na ficha, à parte da rolagem. **Isso também não muda** (ADR-06: o app não decide o nível da magia).

## O que é

- **Rolar cura num alvo**, como se rola dano: a pessoa mira (B-30), rola a cura da magia ou do item, e o efeito de cura vai até o alvo. A linha do log fica "Cura 9 → Thorin".
- **Aplicar:** a cura rolada **não soma sozinha**. Na linha do log aparece *Aplicar 9* para quem pode editar o alvo (o dono do personagem ou o mestre). Clicou, a vida sobe (sem passar do máximo), o "+9" sobe do token junto com um **brilho de cura**, e o botão vira *Aplicado*. Cada alvo recebe uma vez só.
- **Usar item:** um item do inventário que tem uma cura ganha o botão *Usar*. Ele rola a cura no alvo (o próprio personagem, se ninguém estiver na mira) e tira 1 da quantidade **na mesma ação**. Um aviso rápido diz "Poção de cura usada (restam 2) · Desfazer".
- **Magia de cura:** igual, sem gastar nada. O slot continua sendo marcado à mão.

### Metas

- **Cura de magia e de item pelo mesmo caminho.** Os dois já têm o campo de dano (`damage`, ex.: `2d4+2`) e o campo *Efeito* (`element`). Com *Efeito* = cura (escolhido ou adivinhado pelo nome), esse dado é uma cura:
  - na ficha, o botão diz *Rolar cura* em vez de *Dano*, e o campo do formulário passa a se chamar *Cura* *(chamada minha)*;
  - a rolagem sai com o tipo **cura** (`kind: "heal"`), e não como dano. Por isso ela **não marca "acertou"** no ataque anterior, como o dano faz;
  - no painel Dados, *Cura* entra como terceira opção ao lado de *Ataque* e *Dano* *(chamada minha)*.
- **Aplicar, com a regra de permissão de hoje** (pergunta 1: opção B). Quem não pode editar o alvo vê a linha do log sem o botão. Se a cura foi em três alvos, cada um mostra o seu *Aplicar*, para quem pode editar aquele alvo.
- **A cura não passa do máximo** *(chamada minha: é como a vida já funciona hoje)*. O log continua mostrando o valor rolado ("Cura 12"), mesmo que só 5 tenham cabido.
- **Usar gasta na hora, com Desfazer** (pergunta 2: opção C).
  - *Usar* só aparece em item com cura e fica apagado com quantidade 0. O item com 0 continua na lista *(chamada minha: o jogador pode ganhar outra poção depois)*.
  - *Desfazer* devolve o 1 ao item. A linha do log continua lá (rolagem não se apaga), e uma cura já aplicada continua aplicada *(chamada minha)*.
  - Qualquer item com cura tem *Usar* (poção, bálsamo, frutinha do *Goodberry*), não só os que têm "poção" no nome.
  - Item com cura não é arma: não aparece *Empunhar* nele *(chamada minha)*.
- **Efeito no mapa** (pergunta 3: opção B):
  - **Ao rolar:** o efeito de cura do B-30, que já existe. Com o alvo sendo o próprio token (poção bebida, *Cura pelas mãos* em si mesmo), não há viagem: as estrelinhas saem direto no token *(chamada minha)*.
  - **Ao aplicar:** um **brilho de cura** no token, junto do "+9": um anel de luz verde-dourada que sobe do pé à cabeça do token e some, em ~0,8 s. É o contrário do clarão vermelho que o dano já dá.
  - O brilho toca **toda vez que a vida sobe**, inclusive na cura digitada no menu do token *(chamada minha: um efeito só para "ganhou vida", saindo do mesmo lugar do número)*. Por isso ele segue a mesma regra *Esconder dano e cura dos inimigos*.
  - **Reduzir efeitos:** sem subir. Um contorno verde no token que acende e some em 0,6 s *(chamada minha)*.

### Não metas

- **Aplicar o dano pelo log.** O *Aplicar* nasce para a cura, mas a ação foi feita para servir ao dano também. Ligado no dano em 2026-12-26 (B-84), com a mesma regra de quem aplica e uma vez por alvo.
- **Gastar slot de magia sozinho.** O app não sabe em que nível a magia foi lançada (ADR-06).
- **Vida temporária pela rolagem** (*Vida falsa*, *Inspirar liderança*): continua no campo próprio. Pode virar item depois.
- **Regras de cura:** o app não confere alcance, se o alvo está vivo nem se o mob pode ser curado (ADR-06).
- **Desenho próprio para a poção** (frasco voando e quebrando): fica a bola de cura de sempre (pergunta 3).

### Anti-metas

- O jogador conseguir mexer na vida de quem ele não pode editar.
- A mesma cura entrar duas vezes no mesmo alvo.
- Gastar a poção sem rolar, ou rolar sem gastar.
- O brilho entregar a vida de um mob para o jogador (por exemplo, brilhar num mob com a regra que esconde os números ligada).

## Caminhos considerados

1. **O servidor sabe o que é uma cura (escolhido).** Tipo de rolagem novo `heal`, ação `roll:apply` que soma o total no alvo e marca quem já recebeu, e ação `item:use` que rola e gasta numa ação só. Dá mais contrato e mais testes, mas é a única que garante "aplicou uma vez só" e "gastou junto com a rolagem", com a permissão validada no servidor.
2. **O botão só chama `hp:change`.** Quase sem servidor novo, mas dá para aplicar duas vezes, ninguém sabe se já entrou, e gastar o item vira uma segunda ação que pode ficar pela metade. Descartado.
3. **Aplicar sozinho quando o alvo é você mesmo.** Economiza um clique na poção bebida, mas cria duas regras para a mesma coisa. Descartado.

## Como fica

- **Contrato** (`shared/src/events.ts`, `shared/src/types.ts`):
  - `RollKind` ganha `"heal"`. Alvo continua valendo só para ataque, dano e, agora, cura.
  - A linha do log ganha `applied?: string[]` (os alvos que já receberam a cura).
  - Ação nova `roll:apply` (`{ logId, targetId }`): só em linha de cura, só num alvo da linha, só por quem pode editar esse alvo (`canEdit`), uma vez por alvo. Soma o total da rolagem com `changeHp` (que trava no máximo, apaga os testes contra a morte e manda o `HpHit`).
  - **Vários alvos de uma vez (B-87, 2026-12-27):** o contrato passou a `roll:apply { logId, targetIds, share? }` (inteiro, metade ou nada; cura só inteira), tudo ou nada; o que não foi inteiro fica em `shares` na linha do log.
  - **Desfazer (B-98, 2026-12-29):** `roll:reopen { logId, targetId }` devolve a vida e tira o alvo de `applied` e `shares`; `hp:undo` e `group:hpUndo` fazem o mesmo quando a última mudança veio do log.
  - Ação nova `item:use` (`{ id, itemId, targetIds? }`): quem pode editar o dono do item; o item precisa ter `damage` e elemento cura (o escolhido ou o palpite pelo nome) e quantidade maior que 0. Rola o `damage` como cura nos alvos (sem alvo: o próprio dono do item) e tira 1 da quantidade. Devolve o id da linha do log.
  - *Desfazer* do *Usar*: devolve 1 à quantidade *(chamada minha: o que é mais simples para o construtor decidir: `item:upsert` com a quantidade de volta, ou uma ação `item:qty` própria)*.
  - O palpite do elemento pelo nome precisa existir no servidor também, para `item:use` e para o tipo `heal`. Hoje ele mora no client *(chamada minha: mover a tabela de palavras para `shared/`)*.
- **Servidor:**
  - `dice:roll` com `kind: "heal"`: rótulo "Cura", sem crítico, e não chama `markHitByDamage`.
  - Filtro em `view.ts`: `applied` segue o mesmo filtro de `targetIds` (o jogador só recebe ids de quem ele recebe). Nada de vida de mob passa pela linha: ela só traz o valor rolado, que o jogador já vê.
  - Arquivo de sessão (ADR-17): ~~`kind: "heal"` e `applied` validados ao carregar~~. Desde o B-54 (2.19) o log não vai no arquivo de sessão, então a cura também não.
- **Client:**
  - Ficha: *Rolar cura* nas magias e *Usar* nos itens com cura; o rótulo *Cura* no formulário quando o *Efeito* é cura. Painel Dados com a opção *Cura*.
  - Log: "Cura 9 → Thorin" com *Aplicar 9* (ou *Aplicado*) em cada alvo que a pessoa pode editar.
  - Efeito ao rolar: o que o B-30 já toca para dano com cura, agora para o tipo `heal`; com o próprio token como alvo, só o impacto.
  - Brilho ao aplicar: dentro do `FloatNumber` (`client/src/map/Token.tsx`), quando o `delta` é positivo, no mesmo lugar onde o dano já pinta o clarão vermelho. Nada novo por quadro: só anima enquanto o número sobe.
  - Textos novos nos três idiomas (pt-BR, en, es).

## Página de teste

[cura-teste.html](cura-teste.html) (`npm run paginas`). **Status: aprovada em 2026-12-22, com o padrão *Só o anel*.**

- **Cena:** um personagem e um aliado num chão escuro, nos três formatos de token (aliado, mob, NPC).
- **Controles:** *Aplicar +9* (o brilho com o número, como vai ficar no app); *Dano −7* (o que já existe, para comparar); *Poção em si mesmo* (estrelinhas sem viagem e, logo depois, o brilho); *Cura no aliado* (a bola de cura indo até ele e, ao aplicar, o brilho); *Reduzir efeitos*; câmera lenta.

## Fases

1. **Este documento** e a **página de teste** aprovados.
2. **Contrato e servidor:** tipo `heal`, `roll:apply`, `item:use`, palpite do elemento em `shared/`, filtro em `view.ts`, arquivo de sessão. Testes no servidor: cura soma e trava no máximo; aplicar duas vezes recusa; jogador não aplica em quem não edita (e aplica no próprio personagem quando a cura veio de outro jogador); `item:use` gasta 1 e recusa com 0 ou sem cura; cura não marca "acertou"; jogador não recebe `applied` de mob escondido.
3. **No app:** ficha (*Rolar cura*, *Usar*, rótulo *Cura*), painel Dados, log com *Aplicar*, *Desfazer* do item, efeito ao rolar (com o caso do próprio token) e o brilho no `FloatNumber`. Conferido em tela com foto de antes e depois.
4. **Fechamento:** medir o cenário de ataques no `?bench` com curas (o brilho é por token, só enquanto sobe), CHANGELOG, roteiro em `docs/testes/2.19.md` e README (como curar e usar item).

## Decisões do dono (2026-12-22)

1. **Quem aplica a cura:** só quem pode editar o alvo (o dono do personagem ou o mestre), por um botão *Aplicar* no log. A regra de permissão fica como está. (Opção B.)
2. **Usar poção:** gasta 1 na hora, com *Desfazer* no aviso. (Opção C.)
3. **Efeito:** o efeito de rolar que já existe, mais um brilho no token quando a vida sobe de fato. (Opção B.)
4. **Caminho de construção:** o servidor sabe o que é uma cura (tipo `heal`, `roll:apply`, `item:use`). (Caminho 1.)
