# Modo telão (B-94)

**Situação (2026-12-27):** comportamento aprovado pelo dono. Feito, na branch `feat/ajustes-2.24`.

## Objetivo

Mesa presencial: uma tela a mais, na TV ou no projetor, só com o mapa, para todos olharem. Ninguém joga por ela.

## Decidido (dono, 2026-12-27)

- **Câmera sozinha:** em combate, segue a vez; fora dele, enquadra o grupo. O ping *Olhem aqui* do mestre leva o telão ao ponto. Não copia a visão do mestre, para a mesa não ver o preparo dele.
- **Por cima do mapa:** uma faixa fina com a rodada, a vez e o tempo por turno, só em combate, e os dados que todos podem ver.
- **Entrada por link próprio, sem chave:** o telão recebe menos que um jogador, então o link não expõe nada novo. Não ocupa vaga de jogador; até 2 ao mesmo tempo.

## Como fica

- **Abrir:** em *Convidar*, o mestre tem *Abrir telão* (uma janela para arrastar até a TV ligada no computador) e um link com QR code para outro aparelho.
- **Começar:** o telão abre com um botão, porque o navegador exige um clique para liberar tela cheia e som. O som toca nele, com botão de mudo.
- **Mostrar para a mesa** e a *Pausa* aparecem nele e somem quando o mestre encerra. A carta só para alguns não chega.
- **Névoa:** a visão somada dos personagens, como os jogadores veem.
- O painel *Jogadores* do mestre mostra que há telão aberto.

## O que recebe

O mesmo que um jogador sem personagem: nada de vida de mob, mob oculto ou na névoa, notas do mestre, sussurro, rolagem oculta ou secreta, nem a ficha dos personagens. Além disso, não recebe o diário nem o mapa do mundo. Ping, régua e área dos outros chegam.

## Servidor (etapa 1)

- **Evento `screen:join`**, separado do `session:join`: no computador do mestre, toda conexão que entra pelo `session:join` vira mestre (ADR-09), e a TV mostraria tudo. O `screen:join` nunca olha endereço nem chave.
- **`store.screens`**, à parte de `store.players`: tudo que procura uma pessoa (ações, salvar, som, IA, ping, régua) não acha o telão e recusa. Ação nova já nasce recusada para ele. Pelo mesmo motivo, ele não entra na lista de jogadores, na contagem de vagas nem no arquivo de sessão.
- **Papel de jogador sem personagem:** o filtro de `view.ts` vale sem mudança, inclusive para dado sensível novo.
- **Queda da rede:** a página volta com o `screenToken` e toma o próprio lugar, em vez de esperar a conexão antiga cair. O token serve também para os arquivos de som, e não serve para entrar como jogador.
- `ClientState.screens`: quantos há, só para o mestre.
- Testes em `server/test/screen.test.ts`: todas as ações e pedidos recusados, segredos de cada tipo e a comparação com o que um jogador recém-chegado recebe.

## Tela (etapa 2)

- **Endereço `?janela=telao`**, como a janela do log; código em `client/src/bigscreen/`. Não usa o nome, o token nem a chave guardados no navegador, porque nele pode estar o mestre. O `screenToken` fica na aba: dois telões no mesmo computador são dois lugares.
- **Mapa:** o `BattleMap` de sempre, com `readOnly` e `bigScreen`: sem ferramentas, sem mouse nem teclado, sem o medalhão da hora, a janela de loot e os cartões de marcador.
- **Câmera** (`camera.ts`, contas puras; `useAutoCamera.ts`, movimento): mostra pelo menos 16 casas de altura. Muda quando passa a vez ou o combate começa e acaba; no meio disso, só se quem se acompanha chega perto da borda ou o grupo se espalha ou se junta, porque mexer a cada passo cansa. Na vez de alguém, o quadro inclui também a área marcada e os adversários de pé e à vista a até 12 casas (mobs na vez de aliado ou NPC, aliados na de mob), do mais perto ao mais longe, enquanto couber em 24 casas de altura (B-98, `frameOf`); quem não cabe fica de fora, e quem está na vez nunca sai. A área só conta depois de meio segundo parada, para o arraste não balançar a tela. O quadro fica abaixo da faixa da iniciativa (`underTrack`; a altura dela é fixa no CSS). Mob que os jogadores não veem não puxa a câmera: na vez dele, ela mostra o grupo. *Olhem aqui* segura o ponto por 6 s; depois, quem andar ou a próxima vez a leva embora.
- **Carta:** ninguém rola a tela, então a letra diminui até caber. Imagem e texto ficam lado a lado.
- **Dados** sempre animados e **som** ligado, mesmo que o mestre os tenha desligado na mesa dele. O mudo do telão não muda o volume guardado do mestre.
- **Botões** de som e tela cheia aparecem ao mexer o mouse. O aparelho não apaga a tela sozinho em `localhost` ou https; por `http://` na rede, o navegador não deixa pedir isso.
- **Lugar tomado:** outra janela com o mesmo `screenToken` (aba duplicada) fica com o lugar, e a primeira avisa (`screen:moved`).

## Convite (etapa 3)

- **Convidar › Mostrar numa TV ou projetor:** o botão *Abrir telão* (também na busca Ctrl+K) e o link com QR code para outro aparelho. O link usa o endereço de convite, ou o digitado quando nenhum foi detectado; nunca `localhost`.
- **Som:** o telão aberto pelo botão começa mudo (`&junto=1`: aberto pela mesa, no mesmo computador), porque o som já sai da mesa no mesmo computador. Aberto pelo link, começa com som.
- **Um por botão:** com a janela já aberta, o botão só a traz para a frente (no app do mestre, pela ponte `focusBigScreen`: lá, o `focus()` da página não ativa outra janela). O segundo telão entra pelo link.
- **Celular e tablet do mestre** não têm o botão, só o link: lá a janela nova esconderia a mesa.
- **App do mestre:** o Electron deixa abrir a janela do telão como a do log (`desktop/src/main.ts`), e ela fecha junto com a mesa.
- **Na sessão:** uma linha *Telão* (ou *2 telões*) para o mestre, fora da contagem de jogadores.

## Desempenho (etapa 4)

Cena pesada em combate, à noite, com dois personagens de tocha; mesa e telão no mesmo notebook (AMD integrada), janelas de 1903 × 933 pixels. Quadros por segundo da mesa:

| | Sem telão | Com telão, antes | Com telão, agora |
|---|---|---|---|
| Parada | 59 | 22 | 43 |
| Arrastando o mapa | 60 | 21 | 41 |
| Zoom | 59 | 21 | 41 |
| A vez passando | 57 | 10 | 24 |

- **O problema:** o regulador de qualidade e o vigia de aparelho lento só trabalham na janela com foco. Com o telão aberto, quem perdia qualidade era a mesa (a água até parava), e ele seguia no máximo.
- **Quem cede primeiro é o telão** (`bigScreenGovernor` em `shared/src/resolution.ts`): mede os próprios quadros sem depender do foco. No computador da mesa começa no mínimo e sobe só enquanto nada engasga; em aparelho próprio começa no melhor. Primeiro caem os quadros da água (30, 15, 10 por segundo), depois a nitidez.
- **Deslize:** anda só o palco, como no arraste do mapa. Antes, o chão inteiro era redesenhado a cada quadro. No computador da mesa, a 30 quadros por segundo.
- **O que resta:** a mesa fica abaixo da meta (58) nessa cena, e o pior momento é o deslize. Pôr o telão em outro processo não ajudou, nem baixá-lo inteiro para 10 quadros por segundo (a mesa seguiu em ~41): o limite é a placa com duas janelas de mapa.
- Medições em `docs/desempenho/2026-12-27-b94-telao-antes.json` e `…-telao.json` (`rpgBench.bigScreen()`).

## Riscos

- **Desempenho:** com a TV ligada no notebook, a mesma placa integrada desenha o mapa duas vezes (ver *Desempenho*).
- **Navegador de smart TV** pode não aguentar o mapa; o caminho garantido é o cabo HDMI.

## Fora desta versão

Mapa em escala real para miniaturas (TV deitada) e controle remoto da câmera.
