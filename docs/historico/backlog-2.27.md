# Backlog — itens da 2.27.0

Itens do [backlog](../backlog.md) que saíram na 2.27.0 (fechada em 2026-12-29, branch `feat/ajustes-2.27`), com as *Notas* de quando foram feitos. O roteiro de teste da versão é [testes/2.27.md](../testes/2.27.md). Saíram também sete consertos de [pendencias.md](../pendencias.md).

### B-102 — Sobras do QA da sessão inteira (M) · feito (v2.27.0)
- **Por quê:** o QA de fechamento da fase 1 dos andares achou um bug antigo e atritos de uso ([relatório](../testes/qa/2026-12-29-sessao-inteira.md)). Nenhum vem dos andares.
- **Bug:** *Pôr no mapa* do catálogo, aberto pelo *+* do painel *Mobs*, cria os mobs e não pede onde pôr. No painel *Bestiário* já funciona, desde a 2.22.
- **Fluxos que mais atrapalharam:** no painel *Dados*, Enter rola a cura como dano; a masmorra coberta fica no breu até ligar *Visão dos personagens*; o jogador caído não é avisado do teste contra a morte; a arma do baú não aparece em *Ataques* sem *Empunhar*.
- **Pronto quando:** os itens escolhidos resolvidos, com foto de antes e depois.
- **Testes:** em tela, mestre e jogador; o bug, pelos dois caminhos do catálogo.
- **Onde mexer:** `client/src/components/BestiaryPanel.tsx` (`BestiaryModal`) para o bug; os outros, conforme a escolha.
- **Notas:** plano aprovado pelo dono em 2026-12-29. Feito: o bug (`enter`, em `BestiaryModal`); seletor *Dano* | *Cura* no painel *Dados*, que volta a *Dano* depois de rolar; `vision` em `scene:generate`, marcada na janela (a IA e quem não manda o campo ficam como antes); aviso do caído (`downedNews.ts`, testável, e `downedNotice.ts`); arma guardada em *Ataques* (`stowedWeapons`). O resultado do teste contra a morte continua marcado à mão (ADR-06).

### B-103 — Sobras do QA dos andares (M) · feito (v2.27.0)
- **Por quê:** o QA com o grupo dividido ([relatório](../testes/qa/2026-12-29-andares.md)) fechou sem trava nem vazamento, e os 7 bugs já foram corrigidos. Sobraram caminhos longos ou pouco claros.
- **Para escolher:**
  - **Fazer um porão:** *Criar embaixo* no menu do andar, contorno do andar de cima para alinhar, e o mestre enxergar melhor num *Lugar fechado* enquanto desenha. É o maior dos achados. **Feito (v2.26.0)**, fase 6 em [design/andares.md](../design/andares.md).
  - **Seguir a vez entre andares:** clicar em alguém de outro andar, na lista ou na iniciativa, leva ao andar dele; *Câmera segue a vez* diz que troca de andar.
  - **Avisos:** o jogador saber que o mestre o levou a outro andar; o *Olhem aqui* dizer quem não viu; apagar um andar avisar das escadas que levam a ele.
  - **Escada para quem joga:** clicar nela de longe diz que é preciso pisar.
  - **Andares com o mesmo nome:** diferenciar em *Levar ao andar…* e no Ctrl+K.
- **Pronto quando:** as três fases do [desenho](../design/andares.md#sobras-do-qa-b-103) feitas, com foto de antes e depois.
- **Testes:** os de cada fase; no fim, repetir o circuito `andares` do QA.
- **Onde mexer:** `client/src/map/storeys/`, `client/src/map/stair/`, `server/src/storeyCast.ts`.
- **Notas:** plano aprovado pelo dono em 2026-12-29, com as quatro recomendações. **As três fases feitas** (seguir a vez; avisos; escada de longe e nomes repetidos). O [QA de novo](../testes/qa/2026-12-29-andares-2.md) achou 3 bugs, já corrigidos: `stairEndCell` (`shared/src/stair.ts`) dá a casa de cada ponta, e `SceneFade` (`client/src/map/ground/sceneFade.ts`) só termina a troca de luz com ela desenhada. O resto foi para o B-104. Fora do item: o QA também se perdeu para abrir o telão.

### B-104 — Sobras do segundo QA dos andares (M) · feito (v2.27.0)
- **Por quê:** o [segundo QA](../testes/qa/2026-12-29-andares-2.md) fechou sem trava nem vazamento, mas ainda se perdeu nestes pontos.
- **Para escolher:**
  - **Levar sem escada:** avisar que a pessoa caiu fora das paredes, ou deixar clicar onde pôr.
  - **Ligar a escada:** *Sobe* e *Desce* já sugerirem o andar vizinho; o painel não cobrir a escada.
  - **Ctrl+K:** *Ver como jogador*, e o andar atual com "você está aqui".
  - **Mirar:** dizer que a mira não vale entre andares.
  - **Pequenos:** clicar em alguém da lista *Sem iniciativa* escolher; duplo clique para renomear o andar; aviso de nome cortado; aviso do rodapé por cima do menu do andar; porão mais claro para o mestre fora do *Construir*.
- **Pronto quando:** o que o dono escolher, com foto de antes e depois.
- **Testes:** os de cada ponto.
- **Onde mexer:** `client/src/map/storeys/`, `client/src/map/stair/`, `client/src/palette/commandList.ts`.
- **Notas:** plano aprovado pelo dono em 2026-12-29, com todos os pontos. Feito; como ficou em [design/andares.md](../design/andares.md#sobras-do-segundo-qa-b-104).

### B-105 — Sobras do QA da 2.27 (M) · feito (v2.27.0)
- **Por quê:** o [QA curto da 2.27](../testes/qa/2026-12-29-curto-2-27.md) fechou sem trava nem vazamento, mas se perdeu em alguns pontos. O dono pediu para corrigir na mesma versão (2026-12-29).
- **Feito:**
  - **Cura no inimigo:** `aimKeptFor` (`client/src/aimUse.ts`) diz quem fica na mira ao trocar entre ferir e curar. Atacou alguém do próprio lado sem querer: ele continua na mira da cura.
  - **Mirar pelas listas:** `aimFromList` (`client/src/map/storeys/storeyActions.ts`).
  - **Colocar sem atravessar parede:** `freeSpotThisSide` (`shared/src/reachableSpot.ts`), em todo lugar que procura casa livre. Sem lugar deste lado, vale a mais perto, como antes.
  - **Avisos:** `client/src/pendingNotice.ts` (cura, dano, vida cheia), `downedNews.ts` (os outros jogadores), `darkNews.ts` (lugar fechado sem luz).
  - **Escada sob a névoa do mestre:** `client/src/map/stair/CoveredStairs.tsx`, em desenho chapado por cima da bruma.
  - **Pequenos:** dica do Ctrl + clique, casa de chegada ocupada, nome de andar apagado, faixa da pausa ao lado da lista de andares.
- **Notas:** os painéis da coluna da jogadora continuam mudando de altura: evitar isso pede mudar a ordem ou fixar a altura deles, e quem errou o clique foi o agente, que demora segundos entre olhar e clicar.
