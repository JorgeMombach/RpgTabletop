# Modo telão (B-94)

**Situação (2026-12-27):** comportamento aprovado pelo dono. Etapa 1 (servidor) feita; faltam a tela (etapa 2), o convite (etapa 3) e a medição com a documentação (etapa 4).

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

## Riscos

- **Desempenho:** com a TV ligada no notebook, a mesma placa integrada desenha o mapa duas vezes. Se não couber, baixa a qualidade do telão, não a da tela do mestre.
- **Navegador de smart TV** pode não aguentar o mapa; o caminho garantido é o cabo HDMI.

## Fora desta versão

Mapa em escala real para miniaturas (TV deitada) e controle remoto da câmera.
