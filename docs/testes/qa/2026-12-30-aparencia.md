# QA do circuito aparência (2026-12-30)

Primeira rodada do circuito `aparencia`: os quatro temas e as duas disposições da tela.

## Resumo

- **Versão:** build da branch `feat/temas-e-menus` (`4623d5cd`), já com a 2.27.0.
- **Testado:** duas lutas (a primeira completa), com o mestre em *Mapa aberto* e a jogadora trocando para ele no meio; mira, dano, cura, condição, pedido de rolagem, inimigo oculto, hora do dia, pausa e *Preparar*; os quatro temas nas duas disposições (mestre); recarregar a página; Ctrl+K; 12 na ordem; 1280 × 800 e 1024 × 640.
- **Não testado:** a jogadora fora do tema Forja, a ficha em janela no Astrolábio e no Grimório, celular, mais de um jogador, lentidão e animação.
- **Achados:** 8 bugs apontados. 7 confirmados e 1 de propósito. Nenhum trava, nenhum vazamento para a jogadora, nenhum erro no console e nenhum texto ilegível notado.
- **Gasto do agente:** 114 mil tokens, 125 chamadas, 21 minutos.

**Corrigidos em 2026-12-30:** os 7 bugs e o primeiro fluxo confuso (dano em *Colunas*), com os passos repetidos na tela. Testes em `server/test/open-qa.test.ts`.

**Corrigidos em 2026-12-31:** os outros quatro fluxos confusos e as quatro melhorias, a pedido do dono, conferidos na tela. Testes em `server/test/qa-flows.test.ts`.

As fotos ficam em `.dev/qa/2026-12-30-aparencia/` (fora do Git).

## Bugs confirmados

### 1. *Mapa aberto*: a jogadora não é avisada de que precisa rolar a iniciativa · atrapalha
- **Passos:** 1. Jogadora em *Mapa aberto*, com o painel *Combate* fechado. 2. O mestre usa *Iniciativa de novo*.
- **Esperado:** algum sinal na tela dela para rolar.
- **Aconteceu:** a faixa da ordem some e nada entra no lugar. O campo só existe dentro do painel *Combate*. Em *Colunas*, *Sem iniciativa* fica à vista.
- **Repetiu:** 2 de 2 no agente, 1 de 1 na conferência.
- **Causa provável:** a `ActionBar` só chama para a iniciativa no lado do mestre; para o jogador não há nada fora da gaveta.
- **Fotos:** `iniciativa-sem-aviso`, `iniciativa-campo-escondido`.

### 2. *Mapa aberto*: a magia fica cortada na barra e, com alvo, quase some · atrapalha
- **Passos:** 1. Personagem com um ataque e uma magia, na própria vez. 2. Olhar a barra. 3. Mirar em alguém.
- **Esperado:** ver o ataque e a magia e poder clicar neles.
- **Aconteceu:** não cabem os dois. Em 1280 × 800, a área dos ataques tem 262 px e precisa de 574; com alvo, cai para 189. Em 1024 × 640 com alvo, 120 px: aparece um cartão só. O resto depende de uma barrinha de rolagem fina, e a roda do mouse não move a lista. No mestre, corta o segundo ataque dos inimigos.
- **Repetiu:** sempre.
- **Causa provável:** em `open.css`, só `.action-attacks` encolhe; os dados e a mira ficam com a largura toda.
- **Fotos:** `magia-cortada`, `magia-some-com-alvo`, `magia-1024`, `segundo-ataque-mestre`.

### 3. Trocar de disposição apaga o texto do chat que não foi enviado · atrapalha
- **Passos:** 1. Escrever no chat sem enviar. 2. *Configurações* > *Este dispositivo* > a outra disposição. 3. Voltar ao chat.
- **Esperado:** o texto continuar lá, como acontece ao trocar só o tema.
- **Aconteceu:** campo vazio.
- **Repetiu:** 3 de 3 no agente, 1 de 1 na conferência.
- **Causa provável:** o texto fica dentro do `ChatBar`, que é montado de novo na outra disposição.
- **Fotos:** `chat-antes`, `chat-depois`.

### 4. *Mapa aberto*: o botão dourado não faz nada com o painel *Combate* já aberto · atrapalha
- **Passos:** 1. Abrir *Combate*. 2. Sem luta, clicar em *Montar a luta* (ou em *Iniciativa*, com a luta pausada por *Iniciativa de novo*).
- **Esperado:** a luta começar, ou a tela levar até *Iniciar combate* ou *Retomar*.
- **Aconteceu:** nada muda.
- **Repetiu:** 3 de 3 no agente, 1 de 1 na conferência (*Montar a luta*).
- **Causa provável:** o botão só abre a gaveta (`setDrawer("combat")` em `ActionBar.tsx`), que já está aberta.
- **Foto:** `botao-sem-efeito`.

### 5. Trocar de disposição leva o mestre para a aba *Mesa* de *Configurações* · detalhe
- **Passos:** 1. *Configurações* > *Este dispositivo*. 2. Escolher a outra disposição.
- **Esperado:** continuar ali, para comparar ou desfazer.
- **Aconteceu:** a janela continua aberta, mas pula para *Mesa*, onde estão as regras que valem para todos.
- **Repetiu:** 3 de 3 no agente, 1 de 1 na conferência.
- **Causa provável:** a mesma do 3: a janela é montada de novo e a aba escolhida (`Settings.tsx`) volta ao começo.
- **Foto:** `configuracoes-mesa`.

### 6. Esc para fechar um menu também desfaz a seleção · detalhe
- **Passos:** 1. Escolher alguém. 2. Abrir um menu (o `⋯` do combate, por exemplo). 3. Esc.
- **Esperado:** fechar só o menu.
- **Aconteceu:** o menu fecha e a pessoa deixa de estar escolhida. Acontece **também em *Colunas***; em *Mapa aberto* aparece mais, porque o painel *Selecionado* some.
- **Repetiu:** 3 de 3 no agente, 1 de 1 em cada disposição na conferência.
- **Causa provável:** o mapa escuta Esc na página inteira e `escapesMap` (`Shortcuts.tsx`) só poupa janelas, não menus.
- **Foto:** `esc-solta`.

### 7. *Mapa aberto*: o aviso *falta aplicar* cobre o pé do painel esquerdo · detalhe
- **Passos:** 1. *Chat e log* aberto e alguém escolhido, em 1280 × 800. 2. Rolar um dano que falta aplicar.
- **Esperado:** o aviso ao lado do painel.
- **Aconteceu:** ele passa uns 40 px por cima do canto. Sem ninguém escolhido, só encosta na borda.
- **Repetiu:** o agente viu várias vezes; confirmado pela foto dele.
- **Causa provável:** o aviso fica centrado no espaço entre os dois painéis, que é mais estreito que ele.
- **Foto:** `aviso-sobre-painel`.

## Fluxos confusos

- **Rolar o dano do ataque em *Colunas*** (corrigido): 3 cliques errados. `+5` e `1d8+3` têm ícone de dado e parecem dois botões, mas o cartão inteiro só rola o ataque. Caminho: *Rolar dano*, mais abaixo. O desenho novo piorou isso ao pôr o ícone nos dois. Foto: `colunas-ataque-dano`.
- **Quantidade e modificador esquecidos ligados (*Mapa aberto*):** clicou em *d20* e saiu `3d20+5`. Só o `⋯` fica dourado, e o ajuste continua depois de passar a vez. Foto: `ajuste-ligado`.
- **Pedir rolagem em *Mapa aberto*:** fica dentro do `⋯` dos dados, e procurar "pedir" no Ctrl+K não acha nada, nas duas disposições.
- **Grupo de inimigos iguais:** a mira pela ordem e a barra do turno pegam sempre o primeiro, mesmo caído. Caminho: clicar no inimigo certo no mapa.
- **Reforços pelo *Preparar*:** os mobs novos vão só para a lista, e o aviso *Colocar no mapa* some. Quem ficou fora do mapa não entra em *Iniciativa de novo*.
- **Pedido atendido:** *O mestre pediu: Percepção* continua na tela da jogadora depois que ela rola.

## Melhorias

- Mostrar `3d20+5` no próprio botão quando houver ajuste.
- Pôr *Pedir rolagem* na busca.
- Dar um sinal de que há mais gente na ordem: com dois painéis abertos e 12 na ordem, só 4 cartões aparecem. Foto: `doze-na-ordem`.
- Enquadrar o mapa de novo quando a janela muda de tamanho.

## Qual disposição serviu melhor

- **Jogadora:** *Mapa aberto*. Mapa maior, *Passar a vez* à mão, acerto e dano em botões separados. Os bugs 1 e 2 estragam justamente isso.
- **Mestre:** *Colunas* para conduzir a luta, com iniciativa, dados e *Pedir rolagem* à vista. *Mapa aberto* para mostrar e explorar o mapa.

## Descartados na conferência

- **A faixa da ordem some em 1024 × 640 com o painel *Combate* aberto:** de propósito (`open.css`). O painel mostra a mesma ordem, e a faixa teria pouco lugar. Foto: `faixa-1024`.

## Dúvidas do agente

- **Goblins com iniciativa igual aparecem juntos com *Uma rolagem por template* desmarcado:** de propósito; iguais vizinhos na ordem formam grupo (`groupRange`).
- **A faixa e a barra somem no *Preparar* durante a luta** e **mobs do catálogo entram visíveis:** não conferidas.
