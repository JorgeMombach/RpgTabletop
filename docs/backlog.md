# Backlog

A fila do que fazer. Uma sessão de agente (ou uma pessoa) pega **o primeiro item "pronto para fazer"** de cima para baixo, faz numa branch própria e, ao parar, atualiza o item. Itens feitos saem daqui no fechamento da versão (o histórico até a 2.16 está em [historico/backlog-ate-2.16.md](historico/backlog-ate-2.16.md); os da 2.17, em [historico/backlog-2.17.md](historico/backlog-2.17.md)); o que o usuário percebe vai para o CHANGELOG.

## Como usar

- **Pedido novo do dono** vira um item no fim de *Fila* (ou onde ele mandar), com o número seguinte (`B-NN`). Ideia solta, sem decisão, vai para *Ideias*.
- **Antes de começar:** ler só o item, os documentos e ADRs que ele cita e as skills do assunto (tabela no `CLAUDE.md`). Item grande ou com escolha do dono: propor o plano em fases e esperar o "segue".
- **Pronto** é o do `CLAUDE.md` (typecheck, testes, teste em tela com antes/depois quando aparece, medição quando pesa, CHANGELOG e roteiro de teste) mais o *Pronto quando* do item.
- **Ao parar** (terminou, sessão acabou ou mudou de assunto): atualizar o status e as *Notas* (o que foi feito, o que falta, decisões e o porquê). É isso que a próxima sessão lê; a conversa não vai junto.
- **Decisão que muda como o projeto é feito** vira um ADR em [adr/](adr/README.md).
- **Defeito pequeno achado no caminho** (não quebra o uso): uma linha em [pendencias.md](pendencias.md), na área dele.

### Formato do item

```markdown
### B-NN — Título curto (P | M | G | GG) · status
- **Por quê:** o que o dono quer e para quê (palavras dele quando der).
- **Pronto quando:** o que dá para conferir no fim.
- **Testes:** unitário (qual arquivo/caso), em tela (cena e o que comparar), desempenho (quais cenários), ou "não se aplica" com o motivo.
- **Onde mexer:** caminhos prováveis e documentos/ADRs de referência.
- **Notas:** (a sessão escreve ao parar) feito, falta, decisões.
```

Tamanho: P = uma sessão curta; M = uma sessão; G = dividir em fases (cada fase cabe numa sessão); GG = muito maior que um G comum (muitas fases, vários dias; ex.: o B-35, com nove tipos de cena). Na dúvida entre G e GG, contar as fases: mais de quatro é GG. Status: `ideia` → `pronto para fazer` → `em andamento (branch)` → `feito (vX.Y.Z)` ou `em espera (motivo)`.

## Fila

**Próxima versão: 2.19**, numa branch nova (`feat/ajustes-2.19`). A 2.18.0 saiu em 2026-12-16 e a 2.18.1 (B-46) em 2026-12-17 (itens em [historico/backlog-2.18.md](historico/backlog-2.18.md)); o gerador de cenas subiu travado. **Ordem desde 2026-12-19:** primeiro as correções da sessão de jogo (B-52 a B-61), depois as duas investigações de desempenho (B-62, B-63), depois B-45 e B-47 a B-50; as melhorias novas (B-64 a B-68), as ideias B-36 e B-37 e o B-69 ficam no fim da fila. **A ordem no arquivo é a prioridade**, não o número.

> **Correções da sessão de jogo de 2026-12-19 (prioridade, pedido do dono):** apareceram jogando com o pessoal na 2.18.1. Entram na próxima versão. Vários vieram em uma linha só: a primeira coisa de cada item é reproduzir e, se o defeito não for o que está escrito, perguntar ao dono antes de corrigir.

### B-52 — Relógio do jogo travou na noite (P) · feito, na `feat/ajustes-2.19`
- **Por quê:** na sessão, o relógio do jogo "bugou e ficou de noite para sempre".
- **Pronto quando:** reproduzido (qual caminho leva a isso: avançar a hora, pausar, trocar de cena, carregar arquivo de sessão, virar o dia) e corrigido; a hora avança e a luz do mapa acompanha de novo, também depois de carregar um arquivo salvo nesse estado.
- **Testes:** unitário do servidor no caminho achado (falha antes, passa depois); em tela (relógio passando pela noite e voltando ao dia).
- **Onde mexer:** `server/src/actions/clock.ts`, `client/src/components/ClockPanel.tsx`, `client/src/map/SkyClock.tsx`, luz do dia no `GroundRenderer.ts`; [design/clima.md](design/clima.md).
- **Notas:** (2026-12-22) **Servidor certo** em todos os caminhos (avançar, acertar, virar o dia, trocar de cena, limpar o campo, carregar arquivo: todos chamam `syncLight`; os testes de `clock.test.ts` já cobriam). **Causa achada no client:** a hora local do giro do relógio do céu (`draft` no `SkyClock` e `useSkyDraft`, que o `GroundLayer` usa no lugar da hora do servidor) só saía quando o arraste terminava com `pointerup`/`pointercancel`. Arraste que nunca terminava deixava a hora local presa para sempre na tela do mestre: começar com o botão direito (o menu do navegador engole o soltar), fechar o relógio com Esc no meio do giro (o mostrador some com os ouvintes) ou o navegador tirar o ponteiro (troca de janela). O painel *Relógio* andava, o mapa e o medalhão do mestre não; jogadores viam certo. **Correção:** a lógica da hora local saiu para `client/src/map/hourDraft.ts` (`HourDraft`, com agendador injetado); `abandon()` ao fechar o relógio e ao desmontar; arraste só com o botão principal (`startsDrag`) e termina também em `lostpointercapture` (`DRAG_END_EVENTS`, vale para vento e intensidade, que contam como cancelado). Teste: `server/test/sky-draft.test.ts`. **Cena fechada** (porta; taberna, masmorra e caverna geradas nascem fechadas) continua escura a qualquer hora, de propósito: o dono escolheu não mexer (2026-12-22). **Falta:** conferir na tela (roteiro `docs/testes/2.19.md`, seção B-52; cena de campo aberto, mestre + um jogador).

### B-53 — Som do clima: desligar pelo próprio relógio (P) · feito, na `feat/ajustes-2.19`
- **Por quê:** no painel do relógio o mestre escolhe o clima (ex.: chuva) e pode ligar o som junto (som de chuva). Mas para tirar o som tem que ir no painel *Jogar*, na cena. O dono quer que o que entra pelo relógio também saia pelo relógio (explicado em 2026-12-19).
- **Pronto quando:** no relógio, o som ligado pelo clima pode ser desligado ali mesmo (botão ou o mesmo controle que liga, mostrando que está tocando); trocar ou tirar o clima pelo relógio também resolve o som que ele ligou (decidir com o dono se troca/desliga junto ou só oferece); o painel *Jogar* continua mostrando o som e podendo tirá-lo, os dois sempre em acordo.
- **Testes:** unitário do servidor se a ação de clima ou som mudar (ligar e desligar o som do clima pelo relógio); em tela (chuva com som → desligar pelo relógio → painel *Jogar* sem o som).
- **Onde mexer:** `client/src/components/ClockPanel.tsx`, `server/src/actions/weather.ts`, `server/src/actions/sound.ts`, painel *Jogar* (onde hoje se tira o som); [design/clima.md](design/clima.md).
- **Notas:** (2026-12-22) O "relógio" do pedido é o **relógio do céu** (`SkyClock.tsx`; o clima saiu do painel *Relógio* no B-41), não o `ClockPanel.tsx`. **Decisão do dono (2026-12-22): trocar ou tirar o clima troca ou desliga o som junto**, não só oferece. **Servidor:** `followWeatherSound` em `server/src/actions/sound.ts`, chamada pelo `weather:set` quando o clima muda. Só mexe se o canal `ambient` toca exatamente o som gerado do clima de antes (`WEATHERS[kind].sound`, o que o botão do relógio liga): clima novo com outro som troca, mesmo som continua sem recomeçar (chuva → chuva forte), sem som ou sem clima para. Música, `ambient2` e outro ambiente ficam. Voltar a um clima com som não liga sozinho. Vale também para a busca (Ctrl+K), que usa o mesmo `weather:set`. **Não** acompanha: troca de cena, *Limpar o campo* e carregar arquivo (não são "pelo relógio"; o som nem vai no arquivo). **Client:** o botão do som no relógio não some mais quando toca: fica aceso (`pressed`) e o clique manda `sound:stop` do ambiente; texto novo `weather.stopAmbient` (pt-BR, en, es). Os dois painéis leem o mesmo `state.sound.ambient`, então ficam em acordo. Testes: "som do clima (B-53)" em `server/test/weather.test.ts`. **Conferência na tela (2026-12-22, só mestre):** achou um defeito: o botão não acendia e o clique recomeçava o som em vez de parar, porque o relógio recebia o som pela prop do `BattleMap`, e o mapa não redesenha quando só o `sound` muda (fica em `MAP_STATE_IGNORED`). Correção: o `SkyClock` lê o ambiente direto do `useApp`; a prop `playingAmbient` saiu. Sem teste automático (os testes são só do servidor); conferido na tela: liga e acende, desliga e apaga, chuva → chuva forte sem recomeçar, neve → vento, névoa e tirar o clima param, parar pelo *Jogar* apaga o botão. **Falta:** o dono conferir com um jogador ouvindo (roteiro, seção B-53).

### B-54 — Salvar e carregar: revisão, e importar sem as rolagens antigas (M) · feito, na `feat/ajustes-2.19`
- **Por quê:** carregar o arquivo de sessão deu problema na sessão ("revisitar essa parte"), e importar o save trouxe todos os dados já rolados para o log.
- **Pronto quando:** carregar um arquivo salvo na 2.18 devolve a sessão sem defeito (levantar com o dono o que deu errado); o log de rolagens não volta ao importar (decidir com o dono: começa vazio, ou guarda só as últimas N); arquivos antigos continuam abrindo.
- **Testes:** unitário em `server/test/` (salvar, importar, conferir campos e log vazio; arquivo da versão anterior abre).
- **Onde mexer:** `server/src/session-file.ts`, `server/src/actions/dice.ts` (log), [design/salvar-importar.md](design/salvar-importar.md), [adr/](adr/README.md) ADR-17.
- **Notas:** (2026-12-22) Feito. **Combinado com o dono:** carregar não teve defeito na sessão de jogo; o incômodo era só o log. Decisão: o arquivo não guarda o log; carregar começa com o log vazio (cada noite de jogo tem as próprias rolagens; o que importa guardar é a mesa: personagens, vida, fichas, mobs, cenas). **Feito:** `exportSession` grava `log: []` (o campo fica, vazio, porque as versões anteriores exigem a lista para abrir o arquivo); `parseSession` não lê o log do arquivo (arquivo antigo com log abre e o log fica de fora, sem ser conferido: um log estranho não impede de abrir a mesa); saíram de `server/src/session-file.ts` a validação do log (`logEntry`, `rollResult`, `rollTerm`, `logParams`) e a religação dos autores do log no `importSession`. Efeito colateral bom: antes, carregar fazia o dado 3D (`DiceOverlay`) e os avisos (`client/src/session.ts`) repetirem as linhas do arquivo que a tela ainda não tinha visto. Formato do arquivo continua 2. **Testes:** `server/test/session-file.test.ts` (o arquivo sai sem log; carregar por cima de mesa com log limpa o log, também na tela do jogador; arquivo "da 2.18" com rolagens, sussurro e campo desconhecido abre com o log vazio) e `server/test/save-guard.test.ts` (o jogo volta igual, menos o log, que volta vazio; a linha de log com todos os campos ficou como a mesa em memória). SPEC (E18) atualizada. **Conferência na tela (2026-12-22, dev):** ok. Salvar com 7 linhas no log gera o arquivo com `log: []`; mexer na mesa (hora, clima, rolagens) e carregar volta tudo ao ponto salvo com o log vazio; arquivo marcado 2.18.1 com linhas no log e um campo desconhecido abre com o log vazio, inclusive pelo botão *Carregar* do painel *Sessão* (confirmação, "Sessão carregada.", "Nenhuma rolagem ainda.", aviso "Salvo"); carregar não repete dado 3D nem aviso; com um jogador conectado (rolagem e sussurro), o log dele também esvazia e ele continua conectado. **Falta:** o dono abrir um arquivo salvo de verdade na 2.18.1 (o testado foi montado a partir de um salvo na 2.19) e o *Salvar* com download no navegador e no app do mestre.

### B-55 — Log de dados em janela separada quebrado (P) · feito, na `feat/ajustes-2.19`
- **Por quê:** abrir o log de dados numa janela extra não funciona direito.
- **Pronto quando:** reproduzido no navegador e no app do mestre (Electron) e corrigido; a janela abre, mostra as rolagens e acompanha as novas.
- **Testes:** em tela nos dois (navegador e `npm run app`).
- **Onde mexer:** `client/src/logWindow.ts`, `client/src/components/FloatingLog.tsx`, `Shell.tsx`; no Electron, abertura de janela em `desktop/`.
- **Notas:** o dono viu só no app do mestre: a janela abria vazia e o log continuava no painel *Dados*. No navegador (jogadores) funcionava.
  - **Causa:** em `desktop/src/main.ts`, o `did-create-window` barrava *toda* navegação da janela do log (`will-navigate` → `preventDefault()`). O Electron 44 avisa `will-navigate` também do primeiro carregamento da janela aberta por `window.open` (`/?janela=log`), então ela nunca carregava. Sem a janela responder pelo `BroadcastChannel`, a mesa desistia em 3 a 6 s e o log voltava ao painel.
  - **Correção:** `isTableUrl(url)` em `desktop/src/main.ts` compara a origem com a do servidor. A janela do log só barra navegação para fora da mesa, como a janela principal. Os dois testes antigos por prefixo (`url.startsWith(server.local)`), na permissão de abrir a janela e no `will-navigate` da principal, passaram a usar a mesma função: com a mesa na `:3000`, `http://localhost:30001` passava no prefixo. Cliente e servidor não mudaram.
  - **Como foi provado:** script isolado com o `electron.exe` 44.9.3 do projeto, com janelas invisíveis e um servidor HTTP mínimo numa porta aleatória, e os mesmos handlers do `main.ts`. Com a trava antiga, a janela filha fica sem endereço e sem título, e o `will-navigate` chega com o próprio `/?janela=log`. Com a guarda nova, ela carrega, lê o mesmo `localStorage` e a mesa recebe o "here" pelo canal. O script não ficou no repositório: o projeto não tem teste do Electron. Para refazer, abra uma janela com `sandbox: true`, chame `window.open(".../?janela=log")` com `executeJavaScript(..., true)` e leia `getURL()` da filha.
  - **Falta conferir no app empacotado** (`docs/testes/2.19.md`, seção B-55): a janela abre com o log e acompanha as rolagens, o painel fica só com *Trazer de volta*, arrastar para o segundo monitor, soltar o log flutuante fora da mesa, chat pela janela de fora, as três formas de trazer de volta, fechar a mesa com a janela aberta, link externo indo para o navegador.
  - **Achado no caminho, em `docs/pendencias.md` (Interface):** a conferência de 3 s dá pouca folga para a janela nova responder; fechar a janela do log apaga a régua e a área do mestre na tela dos outros.
  - **Conferência no app empacotado (2026-12-22, `npm run package`, `release/win-unpacked`, um monitor):** com duas rolagens no log, o ícone abre a janela *Log de rolagens* já com as duas (não fica vazia). O painel *Dados* passa a mostrar só "O log está numa janela fora da mesa" e *Trazer de volta*, e continua assim depois de 10 s. Um d20 rolado na mesa aparece na janela de fora na hora. Uma mensagem pela barra da janela de fora chega ao log. *Voltar para a mesa*, o X da janela e *Trazer de volta* no painel fecham a janela e põem o log de volta no painel. Fechar a mesa com a janela aberta: a pergunta de salvar aparece; com *Sair sem salvar*, as duas janelas fecham e o app termina. **Falta (com o dono):** segundo monitor, soltar o log flutuante fora da mesa, sussurro chegando ao jogador e link externo abrindo no navegador.

### B-56 — Zoom pisca ao aproximar e afastar (M) · feito, na `feat/ajustes-2.19`
- **Por quê:** o zoom "fica flicando" ao aproximar e afastar.
- **Pronto quando:** reproduzido (qual cena, quais objetos, qual nitidez) e sem piscar no zoom; conferir se é parente do B-46 (objetos piscando na troca de nitidez do atlas, 2.18.1) ou outro passo do chão.
- **Testes:** em tela (gravar ou fotografar o zoom antes e depois); desempenho no cenário `zoom`.
- **Onde mexer:** `client/src/map/BattleMap.tsx`, `client/src/map/ground/GroundRenderer.ts` e o atlas dos objetos (ver Notas do B-46 em [historico/backlog-2.18.md](historico/backlog-2.18.md) se já estiver lá, ou o commit `716fcf4`); skill `desempenho`.
- **Notas:**
  - **2026-12-22, relato do dono:** não são os objetos piscando (não é o B-46): o mapa inteiro "vai e volta" aos pouquinhos ao aproximar e ao afastar, com a rodinha e com o touchpad, em qualquer cena, na *Nítida*; certo no app do mestre e no notebook, não visto no PC de mesa (mais rápido).
  - **Causa:** corrida no zoom do gesto (`BattleMap.tsx`). Cada passo da rodinha mexe só no palco e guarda o passo como pendente; a visão vai para o React no fim do gesto (120 ms sem rodinha) ou quando o afastamento passa da folga do chão (1,25×), e aí o pendente era apagado. O passo seguinte partia de `pendingZoom ?? viewRef.current`, mas o `viewRef` só muda quando o React redesenha: um passo que chegasse entre mandar e redesenhar partia da visão **antiga** e o palco voltava uns passos; no redesenho, o React punha no palco a visão recebida (para a frente de novo) e, no fim, o zoom podia terminar atrás de onde estava. Máquina lenta, janela maior; touchpad e rodinha devagar (pausas > 120 ms no meio do gesto) caem nela mais.
  - **Reproduzido** forçando a ordem na tela (um passo logo depois do fim do gesto, antes do redesenho): ampliando 1 → 1,12 → 1,25 → 1,40, o 4.º passo levou o palco a **1,12**, o React pôs 1,40 e o mapa terminou em 1,12.
  - **Correção:** `client/src/map/viewTracker.ts` (`ViewTracker`: visão mandada ao React + passo pendente; `latest()`, `hold`, `request`, `settle`; e `zoomAround`). `setView` passa sempre pelo rastreador (as funções de atualização partem da visão mais nova, não da fila do React), o `zoomAt` parte de `latest()` e o palco do Konva recebe `latest()` nas props (`stagePlace`), para o redesenho no meio de um gesto não voltar o palco. O resto do mapa (chão, grid, mesa) continua na visão do React. O deslize da câmera (`glideToPoint`) também parte de `latest()`.
  - **Depois, na tela:** a mesma corrida vai 1,40 → 1,57 sem voltar (fim 1,5735 = 1,12⁴); afastando com três passos no mesmo instante, 0,89 → 0,80 → 0,71 sem voltar. Zoom com pausas de 130 ms no meio (16 para fora, 24 para dentro, 8 para fora): só as 2 trocas de sentido pedidas, fim exatamente em 1,0, chão e palco alinhados em todos os quadros. Foto `.dev/fotos/b56-depois.png` (cena *objetos*, 1,57×). Não há foto de "antes" que mostre o defeito: ele é de movimento; a prova é a sequência de escalas acima.
  - **Teste:** `server/test/view-tracker.test.ts` (corrida aproximando, corrida afastando, mudança de visão no meio do gesto, ponto parado no zoom). Com `request`/`settle` sem guardar a visão mandada (como era antes), dois falham (escala 1,12 em vez de 1,57).
  - **Desempenho** (notebook, `docs/desempenho/2026-12-22-b56-zoom.json`, `repeatZoom(6)`, 1600 × 900): p95 17,0–17,2 ms antes, 16,9–17,1 depois; pior quadro ~33 ms nos dois. Sem mudança (a correção não mexe no desenho).
  - **Ficou como suposição:** não deu para usar touchpad nem mouse de verdade (só eventos sintéticos); a corrida explica o relato, mas a confirmação final é o roteiro em `docs/testes/2.19.md`
  - **Conferência na tela (2026-12-22, dev, navegador do app, cena `objetos` com 49 objetos, 1366 × 850):** rodinha pelo navegador (eventos de verdade do Chromium, não `dispatchEvent`), com a escala do palco gravada a cada quadro. Devagar (passo, 150 ms, passo): 1 → 1,12 → 1,25 → 1,40 → 1,57 e de volta a 1, sem voltar nenhuma vez. Rajada de 6 passos para cada lado: 1 → 1,97 → 1, só uma mudança de sentido (a do gesto) e o ponto embaixo do mouse no mesmo lugar do mapa no fim. Botões **+** e **−** (3 de cada): até 1,95 e de volta a 1, meio da tela parado. *Enquadrar* no meio de uma rajada: vai para o enquadramento e fica, sem pular para o zoom de antes. no notebook e no PC do mestre.
  - **Dono (2026-12-22):** conferiu com o mouse e o touchpad dele e o zoom não volta mais; a suposição acima ficou confirmada.

### B-57 — Revelar baú direto (P) · feito, na `feat/ajustes-2.19`
- **Por quê:** revelar o baú está estranho: hoje tem que editar o baú e só então revelar.
- **Pronto quando:** o mestre revela o baú numa ação só (do menu do baú no mapa), sem abrir a edição; o jogador vê o baú e o conteúdo como antes.
- **Testes:** unitário se mudar a ação (`chest:*`); em tela (mestre revela, jogador vê).
- **Onde mexer:** `server/src/actions/chests.ts`, menu do baú no mapa (`client/src/map/MapMenu.tsx`), [design/baus.md](design/baus.md).
- **Notas:** ação nova `chest:set { id, hidden?, locked? }` (só mestre; valida os dois campos antes de mudar; não mexe em nome, desenho nem loot, então os ids do loot e uma contagem em andamento ficam), no molde do `door:set`. Antes, o único caminho era o `chest:update`, que exige o baú inteiro e recria os ids do loot. No menu do botão direito do baú (`MapMenu.tsx`), o mestre ganhou *Revelar aos jogadores*/*Esconder dos jogadores* e *Trancar*/*Destrancar*; o baú invisível não mostra mais *Abrir* (o servidor recusava com "Revele o baú antes de abrir."). `chest:set` entrou no `covers` da ferramenta Baús na busca (`commandList.ts`). Teste: `server/test/chests.test.ts` ("B-57: …"). Falta conferir na tela, com mestre e jogador: roteiro em `docs/testes/2.19.md`, seção *Revelar baú direto (B-57)*.
  - **Conferência na tela (2026-12-22, dev, mestre + jogadora):** baú invisível com loot: o menu do mestre mostra *Revelar aos jogadores* e *Trancar*, sem *Abrir*. Revelar: a jogadora passa a ver o baú, sem a lista do loot. *Trancar* pelo menu: abrir pela jogadora responde "Está trancado."; *Destrancar*: ela abre e a contagem do loot começa. *Esconder dos jogadores*: o baú some da tela dela e o loot fica igual. Durante a contagem do loot (20 s) a janela do loot fica por cima e o botão direito no baú não abre o menu (comportamento de antes). **Falta:** menu do jogador (só *Abrir*), cadeado visível para os dois, e salvar e carregar depois de revelar/trancar.

### B-58 — Ficha de outro jogador abre com listas vazias (P) · feito, na `feat/ajustes-2.19`
- **Por quê:** o jogador consegue clicar em magias, recursos, ataques e itens do personagem de outro jogador, mas só aparece "lista vazia" (mesmo não estando).
- **Causa provável:** o servidor já tira essas listas para quem não é dono (`withoutSheet` em `server/src/view.ts`, regra de produto: jogador não recebe magias de outro jogador); a interface é que continua mostrando os botões.
- **Pronto quando:** o jogador não vê esses botões (ou vê um aviso de "ficha de outro jogador") no personagem alheio; mestre e dono continuam vendo tudo. O filtro do servidor fica como está.
- **Testes:** em tela (jogador olhando o próprio personagem e o de outro).
- **Onde mexer:** painel da ficha no client (buscar quem abre magias/recursos/ataques/itens); `server/src/view.ts` só para leitura.
- **Notas:** causa confirmada: `SelectedPanel.tsx` mostrava o `SheetTabs` para qualquer aliado (`c.type === "ally" || gm`), sem olhar o dono; o servidor manda o aliado alheio sem magias, recursos, ataques, itens, moedas e rolagens salvas (`allyFor` → `withoutSheet` em `server/src/view.ts`, que ficou como está), e cada aba caía no texto de lista vazia. A ficha em janela (`SheetModal`) já estava certa (`canOpenSheet`: só dono ou mestre), e os ataques rápidos do painel Dados já usam só o personagem do próprio jogador. Decisão do dono (2026-12-22): aviso em vez de esconder. Agora as abas só aparecem com `canEdit` (mestre ou dono); no aliado alheio vai um `EmptyState compact` com cadeado e o texto `selected.otherSheet` (pt-BR, en, es). Só client, sem teste de servidor (o filtro não mudou). Falta conferir na tela com dois jogadores (e celular): roteiro em `docs/testes/2.19.md`, seção *Ficha de outro jogador (B-58)*.
  - **Conferência na tela (2026-12-22, dev, computador, duas jogadoras e mestre):** jogadora selecionando o personagem da outra: no *Selecionado* aparece o aviso com o cadeado no lugar das abas, com vida, nome e iniciativa como antes. O próprio personagem: botão *Ficha* e recursos. Mestre selecionando o personagem de uma jogadora: ficha inteira, sem aviso. **Falta:** celular e invocado.

### B-59 — Aviso mais claro de token dentro de efeito de área (P) · feito, na `feat/ajustes-2.19`
- **Por quê:** está difícil perceber que o token deve tomar dano no lugar onde ele está aparecendo (o aviso do efeito de área sobre o token passa despercebido).
- **Pronto quando:** token dentro de efeito de área tem marca bem visível (a combinar com o dono: contorno pulsando, ícone do efeito, cor), visível de longe e no celular, sem pesar.
- **Testes:** em tela (antes e depois, dia e noite); desempenho com vários tokens em área.
- **Onde mexer:** desenho dos tokens no mapa, efeitos (`server/src/actions/effects.ts` só para leitura), [design/efeitos.md](design/efeitos.md); skill `interface`.
- **Notas (2026-12-22):**
  - **Decisão do dono:** opção 2 de 3 (fixa; fixa com pulso curto; pulsando sempre). Marca só nos tokens dentro de efeito **ligado e com dano por turno** (os mesmos que geram aviso no servidor), para todos verem.
  - **Como ficou:** `harmfulEffectOn` (`shared/src/effectArea.ts`, o de cima quando há vários) calculado em `BattleMap.tsx` (`hazardByToken`, só quando um token anda ou os efeitos mudam) e passado ao `Token` (`hazard`). Desenho em `client/src/map/hazardMark.tsx`: anel grosso na cor do efeito com traço escuro por baixo (cores escuras clareiam para o pergaminho, `markTint`) e selo com ícone do Tabler por tipo na borda esquerda (cantos e lado direito já são de outros selos). Pulsa 3 s (3 ondas) ao aparecer, ao trocar de efeito e quando a vez do token começa; parada não anima. *Reduzir efeitos*: sem pulso.
  - **Testes:** `server/test/effect-move.test.ts` ("marca do token (B-59)": ligado, com dano, o de cima, pintura, fora do mapa).
  - **Falta (dev não podia rodar em paralelo):** foto de antes e depois, dia e noite, celular; medir com vários tokens em área (pulso de todos juntos ao abrir a cena ou começar o combate). Roteiro em `docs/testes/2.19.md`. Ao abrir uma cena, todos os tokens já dentro pulsam uma vez: ver se incomoda.
  - **Conferência na tela (2026-12-22, dev, só mestre, PC de casa):** fotos de dia e de noite em `.dev/fotos/b59-*.png`. Marca certa: fogo com dano (anel laranja e selo de chama), lama com dano (selo de gota), teia sem dano sem marca. Em cima do fogo o anel laranja se mistura com as chamas, e de noite o token na lama quase não destaca (anel e token escuros); **o dono viu as fotos e decidiu deixar como está (2026-12-22).** O pulso existe, mas nas fotos paradas quase não aparece: ver ao vivo. **Medida** (12 tokens, 8 dentro de um cubo de fogo de 25 pés): parado 60 fps, p95 17 ms; pulso de todos juntos com p95 17 ms. Ligar o efeito dá um quadro de ~170–215 ms, com ou sem marca (não é deste item: linha em `pendencias.md`). **Falta:** celular, jogador, *Reduzir efeitos*, combate com a vez começando dentro, e medir no notebook.

### B-60 — Efeito de área livre, sem prender no quadrado (M) · feito, na `feat/ajustes-2.19`
- **Por quê:** os efeitos de área ficam presos às casas do grid; o dono quer poder colocá-los livres no mapa.
- **Pronto quando:** o efeito pode ser posto e movido em posição livre (com a opção de prender na casa, como hoje, se o dono quiser manter); o aviso de "token dentro" (B-59) continua certo com a posição livre; arquivos salvos antigos abrem iguais.
- **Testes:** unitário (posição livre aceita e validada no servidor; quem está dentro); em tela.
- **Onde mexer:** `shared/src/events.ts` e `types.ts` (posição do efeito), `server/src/actions/effects.ts`, desenho no mapa; skill `acao-nova`.
- **Notas (2026-12-22):**
  - **Decisões do dono:** livre por padrão, **Shift prende** na meia casa (hex: centro ou vértice), como nos objetos; mover **arrastando uma alça redonda no meio** do efeito (aparece ao passar o mouse com *Mover*; no celular, ao tocar), porque arrastar a área inteira brigava com mover a visão; **névoa fica de fora** do mover (é da cena, grande); levar um efeito com dano para cima de um token **avisa como "entrou"**.
  - **Formato:** nenhum campo novo. `validArea` (`server/src/validate.ts`) aceita qualquer origem dentro do mapa, em centésimos, e não recebe mais o grid; arquivo antigo (meia casa ou centésimos no hex) abre igual.
  - **Ação nova `effect:move`** (`events.ts`, `server/src/actions/effects.ts`): quem criou ou o mestre, regra *Efeitos só na sua vez*, `effectMovable` (`shared/src/effectArea.ts`: sem pintura, sem névoa, sem `followId`). Aviso de quem passou a ficar dentro: `warnOnEffectMove` (`server/src/actions/hazards.ts`). Fora da busca de ações (`NOT_IN_PALETTE`): é gesto no mapa.
  - **Client:** `areaOrigin(p, grid, snap)` (`AreaShape.tsx`), `aimedArea(..., snap)` e `AreaAimPreview snap` (`areaAim.tsx`); alça em `client/src/map/EffectHandle.tsx`, dentro da camada dos tokens e por baixo deles (sem canvas novo), some com a mira ligada. No arrasto, `useEffectDrag` (`dragFollow.ts`) desloca o desenho do Konva (`useEffectOffset` no `EffectShape`) e o da placa (`EffectPass.setDragged`, o mesmo caminho do efeito que segue o token: sem refazer a máscara). A origem só vai ao servidor ao soltar.
  - **Testes:** `server/test/effect-move.test.ts` (posição livre, quem está dentro, permissões e tipos que não se movem, aviso ao mover, ida e volta no arquivo); `map.test.ts` atualizado (0,3 deixou de ser recusado).
  - **Falta (não podia rodar o dev em paralelo):** conferir na tela e medir o arrasto numa cena pesada; roteiro em `docs/testes/2.19.md`. Pontos a olhar: a alça some se o `act` responder antes do estado novo chegar (pisca de volta um quadro?) e o cursor `grab` ao passar na alça.
  - **Conferência na tela (2026-12-22, dev, só mestre):** posição livre gravada (fogo em 6,37 × 6,21; cubo de lama em 10,4 × 9,3). A alça aparece ao passar o mouse, com o nome do efeito; arrastar em passos leva o efeito e a origem só vai ao servidor ao soltar. O arraste de um movimento só da ferramenta do navegador não pega (o Konva precisa de vários movimentos; com a mão não acontece). Centro do efeito embaixo de um token: o token fica por cima da alça, como decidido. Em combate, levar o fogo para cima de três goblins gerou "entrou no Fogo" para os três, e levar de novo no mesmo turno não repetiu. **Falta:** Shift prendendo, hex, jogador e celular, mira ligada, luz do fogo de noite no arrasto, e medir o arrasto numa cena pesada no notebook.

### B-61 — Ping na cor do personagem (P) · feito, na `feat/ajustes-2.19`
- **Por quê:** o ping no mapa deve sair na cor do avatar do personagem de quem pingou.
- **Pronto quando:** ping do jogador sai na cor do avatar dele (mestre com a cor que já tem); legível em qualquer chão.
- **Testes:** em tela (dois jogadores pingando).
- **Onde mexer:** `client/src/map/PingShape.tsx`, `BattleMap.tsx`.
- **Notas:** o servidor manda `color` no `PingBroadcast` (`server/src/app.ts`, evento `map:ping`): a cor do token do personagem que `playerCharacter` (`server/src/actions/dice.ts`, agora exportado) escolhe, o mesmo que dá o nome do ping e a cor dos dados (E22). Com vários personagens, vale a regra que já existia: em combate, o combatente dele que está na vez (pode ser um invocado); fora disso, o personagem principal. Por isso não precisou perguntar ao dono. Mestre e jogador sem personagem vão sem `color`, e o client usa as cores de antes (dourado para os seus, azul para os dos outros). No client, `color` entra no `pings` do store (`session.ts`, `store.ts`); `BattleMap.tsx` mudou só na linha do `PingShape` (por causa do zoom do B-56, na outra sessão). Legibilidade em `PingShape.tsx`: a cor passa pelo `markTint` do B-59 (cor escura clareia; dourado e azul não mudam) e cada onda tem um contorno de tinta por baixo (3 círculos a mais por ping, no máximo 12 pings). Esse contorno também vale para o ping do mestre. Teste: `server/test/ping.test.ts` ("B-61: …"). Falta conferir na tela, com dois jogadores e o mestre, em chão claro e à noite: roteiro em `docs/testes/2.19.md`, seção *Ping na cor do personagem (B-61)*.
  - **Conferência na tela (2026-12-22, dev, duas jogadoras e mestre):** pings de cada um, foto `.dev/fotos/b61-pings.png`: verde "Lia (Jogador)", roxo "Mira (Bia)" e dourado "Mestre" na tela do mestre, com o contorno escuro nas ondas; o servidor manda a cor só para jogador com personagem. **Falta:** ver o ping do mestre azul na tela do jogador, mudar a cor e pingar de novo, invocado em combate, legibilidade em neve, areia e à noite, e celular.

### B-63 — Investigar: fps cai ao arrastar e mexer o mouse no PC dos jogadores (M) · feito, na branch `claude/b63-fps-mouse-b4fef5` (vai para `feat/ajustes-2.19`)
- **Por quê:** no PC do pessoal, arrastar a tela rápido acaba com o fps, e só mexer o mouse já derruba. O dono não reproduz (fps estável hospedando e jogando). Pista: o console avisou de muitas camadas; o Konva sugere 3 a 5 e usar `Konva.Group`.
- **O que já se sabe:** o `BattleMap.tsx` tem 17 `<Layer>` (cada uma é um canvas próprio). Mexer o mouse pode estar redesenhando camadas por causa de hover.
- **Pronto quando:** causa achada (pedir ao pessoal a placa, navegador e o aviso exato do console); camadas juntadas onde não precisam ser separadas e hover sem redesenhar o palco inteiro; medido antes e depois.
- **Testes:** desempenho (`pan`, `zoom` e um cenário novo de mouse parado se mexendo, se precisar).
- **Onde mexer:** `client/src/map/BattleMap.tsx` e camadas filhas; skill `desempenho`.
- **Notas:** pista do dono (2026-12-22): aconteceu no PC de um amigo com máquina boa, não no notebook nem no PC de mesa do dono. Naquele dia não se usou cena (mapa) pronta: a névoa ligada sem cena cobre o grid inteiro. Suspeita: a névoa de grid inteiro pesa ao arrastar ou ao mexer o mouse (redesenho da névoa ou das camadas a cada movimento). Medir com névoa cobrindo o grid todo, sem cena, além do caso com cena.
  - **Fase 1 (2026-12-22, investigação + correção barata):** caso montado com mestre (`localhost`) e jogador pelo IP da rede, sem cena e com a névoa cobrindo o grid; e com a cena `objetos`. Medido no jogador, no notebook (integrada AMD), em 1600×900 e em 2560×1440 emulada (DPR 1,25: canvas de 2817×1800). Números em `docs/desempenho/2026-12-22-b63-arraste.json`.
  - **Causa principal (achada):** a cada redesenho do palco (todo passo do arraste, todo zoom), o Konva limpa o canvas de clique de **toda** camada, até das com `listening={false}`, que nunca são consultadas. Esse canvas tem o tamanho da tela e fica na memória do processador (`willReadFrequently`). Com 15–17 camadas, eram 15–17 telas inteiras limpas por quadro; o custo cresce com o tamanho da tela, e por isso aparece no monitor grande do amigo e não no notebook. Prova: em 2560×1440, só mudar `stage.x()` a cada quadro, sem desenhar nada, já dava 31 fps; sem o `drawHit`, 60. Correção em `client/src/map/konvaHit.ts` (importado no `main.tsx`): camada que não escuta pula o `drawHit` (com canvas passado, de exportar ou cache, segue o do Konva). No jogador com *Mover*, só 2 das 15 camadas escutavam (a dos tokens e a das paredes/portas; objetos, baús e tochas ligam o clique por ferramenta); clique no token conferido no mestre.
  - **Antes → depois, arraste no jogador (fps / p95):** sem cena, névoa no grid, 2560×1440: 22 / 50–67 → 57–58 / 17. Sem névoa, 2560: 27,7 / 50 → 59,8 / 17. Cena `objetos`, 2560: 26 / 50 → 59,6 / 17. Cena `objetos`, 1600×900, arraste rápido: 49 / 33 → 59,4 / 17. Parado e mexendo o mouse: 60 / 17 em todos os casos, antes e depois.
  - **A névoa não é a causa:** na placa ela custa ~4 ms por desenho a 30 Hz (fumaça ~2 ms, véu ~2 ms, máscaras ~1 ms, em 1617×1060); névoa ligada ou desligada dá quase o mesmo arraste. Ela só soma duas camadas marcadoras (`BandAnchor` `fogTint` e `fog`), que entravam na conta do canvas de clique. Esconder os 7 canvas vazios e tirar os `mix-blend-mode` dos blocos do chão não mudou nada.
  - **Mexer o mouse sem arrastar não reproduziu** (eventos sintéticos a 60/s e o mouse do navegador): nenhuma camada redesenha, só o `getIntersection` (~0,05 ms). Hipótese: com tokens na tela, passar o mouse num token muda o `hoverId` e redesenha o palco inteiro, e cada redesenho pagava as 15 telas de clique (agora não paga). Conferir com o amigo na 2.19.
  - **Cenário novo no teste:** `fastPan` (vai e volta a ~2400 px/s por 3 s). Na cena pesada, 1600×900: p95 66,7 → 50 (melhor, mas fora da meta de 17); `pan` e `zoom` iguais (17). Na cena pesada em 2560×1440, a integrada fica presa no desenho do chão (mediana 33 ms até no `pan` devagar).
  - **Plano da fase 2 (proposto no fim da fase 1):** (a) arraste rápido na cena pesada: o arraste sai da folga do chão e refaz o desenho completo e o React do mapa várias vezes por segundo (`panNeedsSync` → `setView`); folga maior no gesto ou adiar o desenho completo. (b) Juntar camadas paradas (17 `<Layer>`, 7 delas vazias e visíveis, mais 6 telas dos blocos): menos canvas de tela inteira para o navegador compor e menos memória de vídeo; risco médio (ordem de desenho, névoa por cima de tochas/baús, camadas que ligam o clique por ferramenta). (c) Hover num token sem redesenhar o palco inteiro (redesenhar só a camada dos tokens). Medição honesta de interface é no build (`VITE_BENCH=1`), não no dev.
  - **Fase 2 (2026-12-22, só medição; nenhuma mudança no mapa):** números em `docs/desempenho/2026-12-22-b63-fase2.json`; `repeatFastPan(n)` novo no teste. (a) **Arraste rápido na cena pesada:** no build (`VITE_BENCH=1`, uma aba só), 1600×900, `fastPan` p95 33,4 → **17** com a correção da fase 1: já na meta. O p95 de 50 no dev era o React de desenvolvimento (43–59 ms por sincronização da visão). Em 2560×1440 na integrada: mediana 50 → 16,7, p95 50 → 50 (e a resolução do chão cai para 0,7); parado fica em 17. Os quadros lentos que sobram não têm script: é a placa refazendo o chão inteiro (terreno, relevo, pisos) cada vez que a visão chega ao React (`PAN_SYNC` 0,15 da tela, ~12 vezes por segundo nesse arraste). Diminuir isso pede folga maior no gesto (chão mais borrado enquanto arrasta, contra o padrão de nitidez) ou refazer o chão em partes; o dono decidiu não mexer (2026-12-22): só volta se aparecer em placa dedicada. (b) **Juntar camadas:** sem ganho medido (esconder os 7 canvas vazios não mudou o arraste, nem em 2560); o aviso do Konva no console é só aviso. Não feito: risco médio sem ganho. (c) **Hover:** trocar o token sob o mouse refaz o `BattleMap` no React, mas algumas trocas por segundo dão 60 fps (dev, 6 mobs); só trocando a cada quadro cai para 40. Não feito.
  - **Armadilhas:** a aba do jogador tem que estar na frente (`tabs_select`); aba de trás dá 23 fps e quadros de 1 s. O `?bench` deu `connections: 2` (a aba que o `npm run dev` abre no navegador padrão): antes e depois na mesma condição, trocando o `drawHit` pelo console. O `passTimes` do diagnóstico mede errado o `fogTint` (pendência).

### B-45 — Primeira água e ponte de pedra sem travar a tela (M) · pronto para fazer
- **Por quê:** com a página recém-aberta, a primeira água que aparece (abrir uma cena com rio ou mar, gerada ou não, ou pintar água) para a tela por 3,5–8 s; a ponte de pedra, mais ~3–4 s. Com o gerador (B-35), "gerar um rio logo ao abrir o app" vira caminho comum. Escolha do dono (2026-12-16): item próprio, não dentro do B-35.
- **O que já se sabe:** não é a compilação que o `warm` adianta (aquecido, o programa chega pronto e trava igual); é o **primeiro desenho** de cada programa grande, dentro do processo da placa, sem script (ANGLE/Direct3D 11 montando o shader final). Números, como medir e os dois caminhos na pendência *Primeira água da sessão trava a tela* em [pendencias.md](pendencias.md).
- **Proposta:** encolher os shaders `bake` e `water` da água (`waterShader.ts`) e o da ponte de pedra (`bridgeShader.ts`, duas cópias do voronoi): laços com limite menor ou fora do shader, partes repetidas juntas, o que for caro e parado indo para o assado. Medir o tempo do primeiro desenho a cada passo. Se não bastar, desenhar uma vez num alvo de 1 × 1 ao abrir (move o tranco para a abertura; só com o dono de acordo).
- **Pronto quando:** no build, página recém-aberta, a primeira cena com rio largo (ponte de pedra) abre sem quadro acima de ~1 s no notebook, e a água e a ponte saem iguais (foto antes e depois).
- **Testes:** em tela (antes e depois, dia e noite, rio, costa, mar e ponte de pedra), desempenho (`firstWater`, `zoom`, `pan` e a troca de cena medida como na pendência).
- **Onde mexer:** `client/src/map/ground/waterShader.ts`, `waterPass.ts`, `bridgeShader.ts`, `bridgePass.ts`; skill `desempenho`.
- **Notas:** —

> **Depois do B-35 (pedido do dono em 2026-12-16):** os itens B-46 a B-50 vêm logo depois que o dono testar o gerador no build da 2.18 (ele sobe travado; liberar com `?gerador=liberar`, ver `client/src/components/sceneGenLock.ts`). Ao fim deles, tirar a trava. O B-51 pode ir em paralelo, numa branch só dele.

### B-47 — Taverna: janelas e luz de fora pela hora do dia (M) · pronto para fazer
- **Por quê:** a taverna gerada fica sempre escura por dentro, mesmo de dia. O lado de fora pode ter claridade (respeitando o horário) e a taverna deve ter janelas, já que o app tem suporte a elas.
- **Pronto quando:** taverna gerada tem janelas nas paredes de fora (salão e cômodos); de dia entra luz por elas e o quintal fica claro; à noite fica como hoje (luz das lareiras, velas e lamparinas).
- **Testes:** unitário do gerador (janelas só em parede externa, sem cair em porta nem em canto); em tela (taverna de dia, entardecer e noite).
- **Onde mexer:** gerador da taverna (`shared/src/…` do B-35, ver `docs/design/gerador.md`), janelas e luz do dia no mapa.
- **Notas:** —

### B-48 — Taverna: planta com mais forma (M) · pronto para fazer
- **Por quê:** a taverna é um simples quadrado; poderia ter mais forma (prédio em L, alas, varanda, recortes).
- **Pronto quando:** a taverna sai com contornos variados conforme a semente, sem perder salão livre para a briga, cômodos alcançáveis e porta da frente dando para o quintal.
- **Testes:** unitário do gerador (todo cômodo alcançável, porta na parede de fora); em tela (várias sementes nos três tamanhos).
- **Onde mexer:** gerador da taverna e `docs/design/gerador.md`.
- **Notas:** —

### B-49 — Taverna: mobília de taverna (M) · pronto para fazer
- **Por quê:** a taverna precisa de mobília própria de taverna (hoje são mesas soltas, barris e balcão de caixotes).
- **Pronto quando:** objetos novos de taverna (a escolher com o dono: bancos, mesas compridas, balcão de verdade, prateleira de garrafas, barris de chope, etc.) no catálogo e usados pelo gerador.
- **Testes:** em tela (página de objetos e taverna gerada, antes e depois); desempenho (cenário com muitos objetos).
- **Onde mexer:** objetos do mapa (skill `objeto-novo`) e gerador da taverna. Decidir a lista com o dono antes de desenhar.
- **Notas:** —

### B-50 — Gerador: tirar a trava da 2.18 (P) · pronto para fazer
- **Por quê:** o B-35 subiu na 2.18 escondido (`client/src/components/sceneGenLock.ts`), porque não deu para testar antes da versão.
- **Pronto quando:** depois do teste do dono e de B-46 a B-49, a varinha e a busca aparecem para o mestre sem o `?gerador=liberar`; a trava e o passo dela no roteiro saem.
- **Testes:** em tela (mestre vê a varinha; jogador não).
- **Onde mexer:** apagar `sceneGenLock.ts`; `BuildPanel.tsx`, `palette/runCommand.ts`, CHANGELOG.
- **Notas:** —

### B-51 — Prettier em todo o projeto (P) · pronto para fazer
- **Por quê:** aplicar formatação automática (Prettier) no projeto inteiro, para o código ter um padrão só.
- **Pronto quando:** configuração do Prettier na raiz (respeitando LF), script `npm run format` e `format:check` (no CI, se o dono quiser), e o projeto todo formatado num commit só, separado de qualquer outra mudança.
- **Testes:** `npm run typecheck`, `npm test` e `npm run build` iguais antes e depois.
- **Onde mexer:** `package.json`, `.prettierrc`, `.prettierignore`, `.github/workflows/`. Fazer numa branch própria e sem outros itens abertos, para não dar conflito com tudo.
- **Notas:** —

> **Melhorias novas de 2026-12-19:** depois das correções e dos itens do gerador.

### B-64 — Passar personagem de um jogador para outro (P) · feito, na branch claude/musing-hofstadter-1a9052 (para juntar na feat/ajustes-2.19)
- **Por quê:** na segunda sessão um amigo entrou com um nome diferente do da primeira e foi preciso um contorno. O mestre deve poder passar um personagem vinculado para outro jogador (outro nome).
- **Pronto quando:** o mestre escolhe o personagem e o novo dono (jogador conectado); o personagem passa com ficha, magias e itens; só o mestre pode; o jogador novo vê a ficha completa e o antigo deixa de ver.
- **Testes:** unitário em `server/test/` (só mestre; ficha chega ao novo dono pelo filtro de `view.ts` e some do antigo).
- **Onde mexer:** `ownerId` do combatente (`shared/src/types.ts`), ação nova em `server/src/actions/combatants.ts`, `shared/src/events.ts`; skill `acao-nova`.
- **Notas:** ação nova `ally:transfer { id, playerId }` (`server/src/actions/combatants.ts`): só mestre; recusa mob/NPC, conjurado (vai junto com quem conjurou), jogador desconectado, mestre, o próprio dono e **quem já tem personagem** (um por jogador, como no `ally:create`: o resto do app procura "o" personagem de cada um). Troca o `ownerId` do personagem, dos conjurados dele e dos efeitos que ele conjurou (se eram do dono antigo) e escreve no log "{name} agora é de {player}.". O filtro de `view.ts` não mudou: ele já decide pela `ownerId`, então a ficha passa a ir ao novo dono e some do antigo. Interface: *Mais* > *Passar para outro jogador…* no painel Selecionado (mestre, só personagem), janela `client/src/components/TransferAllyModal.tsx`. Teste: `server/test/ally-transfer.test.ts`. Arquivo de sessão: nada novo (o `ownerId` já ia).

### B-65 — Mover token com as setas (P) · feito, na branch `feat/ajustes-2.19`
- **Por quê:** cada seta do teclado move o token selecionado uma casa.
- **Pronto quando:** com um token selecionado, as setas movem uma casa (no hexágono, decidir com o dono as direções); respeita a permissão (jogador só os próprios); não rouba as setas de campos de texto.
- **Testes:** em tela (mestre e jogador; grid quadrado e hex); servidor já valida o movimento.
- **Onde mexer:** `client/src/components/Shortcuts.tsx`, ação de mover token; [design/tokens-movimento.md](design/tokens-movimento.md).
- **Notas:** (2026-12-22) As setas já existiam desde os atalhos de teclado (`BattleMap.tsx`, atalho do token: soma 1 na coluna ou linha e manda `token:move`; `canMove` no cliente, permissão no servidor) e funcionavam no quadrado e no hex. Conferido no app com mestre e jogador (o jogador move o próprio aliado, não o mob), nos três grids. **Hex decidido com o dono:** fica o zigue-zague (uma direção reta, a outra alternando as duas diagonais), registrado em [design/tokens-movimento.md](design/tokens-movimento.md). **Corrigido:** com o foco na borda entre a coluna e o mapa (ou numa aba ou num controle deslizante), a seta mexia na peça e andava o token junto. Agora `typingOrDialog` (`client/src/components/Shortcuts.tsx`) devolve verdadeiro para seta com `defaultPrevented` ou com foco numa peça de papel aba, slider, separador, rádio, opção, menu ou lista. O `BattleMap.tsx` não foi mexido. A ajuda (`?`) já tinha *Andar uma casa* e o README já citava as setas. Teste novo em `server/test/grid-geometry.test.ts` (o passo das setas cai numa casa vizinha e o zigue-zague volta ao eixo). A parte do foco não tem teste unitário (os testes rodam sem DOM): foi conferida na tela. A tela de celular (`MobileShell`) não tem atalhos de teclado, de propósito.

### B-66 — Sussurro entre jogadores (P) · feito, na branch claude/musing-hofstadter-1a9052 (para juntar na feat/ajustes-2.19)
- **Por quê:** hoje só mestre → jogador e jogador → mestre. Os jogadores querem mandar mensagem secreta uns aos outros.
- **Pronto quando:** jogador escolhe outro jogador no sussurro; só remetente e destinatário recebem (decidir com o dono se o mestre vê também); validado no servidor.
- **Testes:** unitário (`chat:send` de jogador para jogador chega só a quem deve).
- **Onde mexer:** `server/src/actions/dice.ts` (`chat:send`, hoje recusa com "Sussurro é só com o mestre."), filtro do log em `server/src/view.ts`, `client/src/components/ChatBar.tsx`.
- **Notas:** **decisão do dono (2026-12-22): o mestre também vê** o sussurro entre jogadores, como "sussurro de A para B"; os outros jogadores não recebem. `chat:send` aceita `to` = id de outro jogador (recusa o próprio id e quem não existe: "Sussurre para outro jogador ou para o mestre."). O filtro de `view.ts` não mudou: o jogador já só recebia sussurro que escreveu ou que era para ele, e o mestre recebe o log inteiro. Client: `ChatBar.tsx` lista os outros jogadores também para o jogador (a mesma barra serve à janela do log de fora); `whisperLabel` em `RollLog.tsx` mostra "sussurro para você" a quem recebe de jogador e "sussurro para Bruno" ao mestre (o autor já aparece na linha); `session.ts` só avisa (toast) quem recebe, não o mestre que só acompanha. Teste: `server/test/chat.test.ts` (chega a quem escreveu, a quem recebe e ao mestre; o terceiro não).

### B-62 — Investigar: desempenho no celular (M) · adiado (ninguém joga pelo celular por enquanto, 2026-12-22)
- **Por quê:** no celular a performance é bem ruim e o aparelho esquentou bastante, mesmo sendo bom (iPhone 15 Pro). Correção menor, mas precisa entender.
- **Pronto quando:** medido no celular (fps, o que pesa: chão, clima, animação parada, tamanho da tela em pixels reais) e com um plano; correções baratas já feitas (ex.: limitar a resolução pela densidade da tela, parar animação sem mudança, nitidez *Automática* mais baixa no celular).
- **Testes:** desempenho (`?bench` no celular ou na emulação, antes e depois).
- **Onde mexer:** `client/src/components/MobileShell.tsx`, `GroundRenderer.ts`, ajuste de nitidez; skill `desempenho`, [design/desempenho.md](design/desempenho.md).
- **Notas:** adiado pelo dono em 2026-12-22: o celular só foi testado por curiosidade; ninguém usa agora, e a homologação das outras funções vem antes.

### B-67 — Cura e uso de itens no mapa (M) · ideia (falta desenho)
- **Por quê:** "como ficam os efeitos em uso de itens (poções, itens de cura) e magias de cura? Hoje temos só dano."
- **Para o desenho:** respeitando o ADR-06 (o app registra, não calcula), cura é somar a vida que a pessoa digita; falta o caminho na interface (rolar cura num alvo como se rola dano, B-30) e o efeito visual (brilho de cura no token, gasto do item no inventário).
- **Pronto quando:** desenho aprovado; rolar cura de magia ou item num alvo soma a vida e mostra o efeito; usar poção tira uma do inventário.
- **Testes:** unitário (cura soma, sem passar do máximo se for a regra combinada; item gasto); em tela (página de teste do efeito antes, ADR-22).
- **Onde mexer:** `server/src/actions/dice.ts`, `sheet.ts`, efeitos de ataque ([design/ataques.md](design/ataques.md)).
- **Notas:** —

### B-68 — Gerador: cidade, portões da cidade, fazenda e deserto (GG) · ideia (falta desenho)
- **Por quê:** novos cenários para escolher na geração procedural: cidade, portões da cidade (muralha etc.), fazendas (campo com fazenda) e deserto.
- **Pronto quando:** cada cenário desenhado com o dono e no gerador, testável no Node pela semente; um cenário por fase.
- **Testes:** unitário do gerador (semente repete; caminhos alcançáveis); em tela; desempenho em cada cenário (cidade pode ter muitos objetos).
- **Onde mexer:** gerador do B-35, [design/gerador.md](design/gerador.md); objetos novos com a skill `objeto-novo` (casas, muralha, portão, cerca, plantação, dunas já existem em parte).
- **Notas:** depois do B-50 (trava tirada). Deserto deve ser o mais barato (terreno e dunas existem).

### B-36 — Gerador de mundo: mapa de continentes (G) · ideia (falta desenho)
- **Por quê:** "gerar mapa de continentes, gerar mundos, só pra galera poder situar as cenas". É viável: ruído para a altura, nível do mar decide terra e água, depois biomas (neve, floresta, deserto) por altura e umidade, rios descendo para o mar.
- **Perguntas para o desenho:** é uma cena especial (sem grid de combate, em outra escala) ou uma imagem gerada que vira o fundo de uma cena? Recomendado: cena de **mundo** com o mesmo motor do chão (terreno e água já existem) em escala grande, com nomes de lugares que o mestre escreve, e marcadores que levam para as cenas ("a batalha da ponte foi aqui"), ligando com o diário da campanha. Edição depois: pincel de terreno como hoje.
- **Pronto quando:** desenho aprovado; gerador testável no Node (semente).
- **Testes:** unitário (semente repete); em tela; desempenho num mundo grande.
- **Onde mexer:** `shared/src/` (gerador), `water.ts`, `terrain.ts`, diário ([design/diario.md](design/diario.md)); ligado ao B-35 (mesmo jeito de gerar).
- **Notas:** —

### B-37 — Navio: escuna primeiro, galeão depois (G) · ideia (sem prioridade, falta desenho)
- **Por quê:** o dono quer um navio de verdade (escuna, galeão) além dos barcos do B-28. Num navio o convés costuma ser o palco do combate (abordagem), então ele não é só um objeto grande.
- **O que pesa no desenho (levantado em 2026-12-13):**
  - **Tamanho:** escuna 6 a 8 casas, galeão 10 a 14. O objeto assado de hoje (até 600 px) fica borrado nesse tamanho, e assar maior pesa na placa integrada. Caminhos: navio em pedaços (proa, meio e popa, cada um assado) ou um assado maior só para ele. Medir.
  - **Velas:** de pé e de lado, como no barco com vela, cobririam metade do convés e esconderiam os tokens. Padrão para a mesa: velas recolhidas nas vergas (faixas finas), mastros como círculos, convés livre. Velas abertas como opção, para o navio que é só cenário.
  - **Objeto ou chão?** Um convés onde os tokens andam lembra mais o piso sobre a água (tábuas viram píer, B-25) do que um objeto. Decidir antes de codar, provavelmente com ADR.
- **Proposta:** escuna primeiro (dois mastros, convés corrido). O galeão vem depois, reaproveitando o que a escuna provar (castelos de proa e popa elevados, escadas, mais mastros e canhões). Página de teste antes, como no B-28.
- **Pronto quando:** desenho aprovado na página de teste; no app, com o desempenho medido na placa alvo.
- **Testes:** em tela (de perto e de longe, com tokens no convés), desempenho com o navio na cena, servidor se virar ação ou material novo.
- **Onde mexer:** página nova em `docs/design/`, `client/src/map/props/` ou `shared/src/floor.ts` (conforme a decisão objeto ou chão), `GroundRenderer.ts`.
- **Notas:** depois do B-28 (reaproveita o acabamento novo, as texturas de foto e o "de lado" do mastro).

### B-69 — MCP e plugins: criar cenas conversando com a IA (GG) · ideia (bem para o fim, falta desenho)
- **Por quê (dono, 2026-12-19):** quem tem uma IA à disposição (Claude, Codex ou outro) cria a cena do jeito que quer conversando em linguagem natural ("quero um mapa grande com uma cachoeira, duas casinhas e floresta"), pagando o próprio uso (tokens). A IA, guiada pelo nosso MCP e pelos plugins, faz as perguntas certas (tamanho da moldura, quantidade de objetos, clima, hora...) e monta a cena. O gerador procedural continua sendo o caminho instantâneo para quem não tem IA; o MCP é o caminho sob medida para quem tem.
- **Ideia de forma:**
  - **Servidor MCP** (aberto a qualquer cliente MCP, não só Claude) com ferramentas para montar cena: criar cena e moldura, pintar terreno, água e relevo, pôr paredes, pisos, portas e janelas, espalhar objetos, luz, clima e hora; e para **ver** o resultado (resumo do que tem na cena e, se der, uma foto do mapa) para a IA conferir e corrigir.
  - **Plugins** (skills/instruções) com o roteiro de perguntas e o catálogo do que existe (objetos, terrenos, tipos de cena do gerador), para a IA não inventar o que o app não tem.
  - Reaproveitar o gerador (B-35, B-68) como ponto de partida: a IA escolhe o tipo e a semente e depois ajusta à mão.
- **Perguntas para o desenho:** onde o MCP roda (junto do servidor do mestre ou à parte, falando com ele pela chave de mestre, ADR-12); o que ele pode mexer (só montar cenas, ou também a sessão em jogo); como a cena chega ao app (direto na sessão aberta ou como arquivo de cena); permissões validadas no servidor como qualquer ação.
- **Pronto quando:** desenho aprovado (ADR); primeira fase com um conjunto pequeno de ferramentas (cena, terreno, objetos, ver o resultado) montando uma cena simples a partir de uma conversa.
- **Testes:** unitário das ferramentas (cada uma vira ações validadas no servidor); de ponta a ponta com um cliente MCP montando uma cena.
- **Onde mexer:** ações em `server/src/actions/*.ts` e contrato em `shared/src/events.ts` (o MCP deve passar pelas mesmas ações, não por um caminho paralelo); gerador do B-35; `server/src/start.ts` se rodar junto do servidor.
- **Notas:** —

### B-21 — Camadas paradas guardadas em texturas (G) · em espera (fase 1 medida e desfeita em 2026-12-02: não pagou; ver Notas)
- **Por quê:** fase 3 do plano do B-08. Hoje todo desenho completo refaz o chão inteiro na tela (terreno, relevo, pisos, paredes, objetos parados); guardando o que não muda em texturas em blocos, arrastar e dar zoom só movem e escalam essas texturas, e por quadro só se desenha o que anima. É o que deixa a animação continuar durante o gesto (B-09) e a arte mais rica do terreno sair de graça ao mover a tela (B-19).
- **Pronto quando:** desenho aprovado (ADR); arraste e zoom com água animando no notebook dentro da régua de 2026-12-02 (≥ 58 fps, p95 ≤ 17 ms na *Automática*; o PC de mesa saiu da régua, ver B-19); visual parado igual.
- **Testes:** teste de desempenho do app no notebook (arraste, zoom, parado com animação); fotos de antes/depois.
- **Onde mexer:** `client/src/map/ground/GroundRenderer.ts`, `GroundLayer.tsx`; [design/renderizador-chao.md](design/renderizador-chao.md), [design/desempenho.md](design/desempenho.md).
- **Notas:** fase 1 tentada em 2026-12-02 e **desfeita por decisão do dono** (o código não ficou; a cena `rpgDev.cena("terreno")` ficou): só o terreno em blocos presos ao mapa. `shared/src/groundTiles.ts` (degraus de √2 em pixels por casa, faixas de blocos; teste `server/test/groundTiles.test.ts`), `client/src/map/ground/terrainTiles.ts` (blocos de 256 px com borda de 1 px, teto 160, 6 blocos por desenho quando outro degrau cobre o lugar), `drawTerrain` no `GroundRenderer` montando a imagem do terreno com eles; chave `groundDiagnostics.skipTiles` (desenho antigo) e cena `rpgDev.cena("terreno")`. Visual igual (diferença média 0,37 e 0,18 em 255, sem emenda). **Medição A/B** (`docs/desempenho/2026-12-02-b21-fase1-ab.json`, notebook, cena pesada): zoom repetido, antigo p95 17 em 8 de 8; blocos p95 33 em 3 de 8. Arraste igual (p95 17 nos dois). Leitura: na cena pesada cada quadro animado já gasta quase todo o tempo da placa (água, luz, névoa, objetos, cópias), então espalhar os blocos novos depois do zoom empurra esses quadros para 33 ms; o desenho completo do terreno de hoje é um tranco só e cabe; e o arraste já era barato (gesto com menos pixels e o palco andando por CSS). Os blocos não pagam com o terreno de hoje; o gargalo por quadro é o do B-20. Se voltar: desenhar todos os blocos do degrau novo de uma vez (sem espalhar) ainda custa mais que o desenho de hoje (área com sobra e até 1,4× os pixels); só vale quando os passos por quadro (B-20) deixarem folga, ou para animar durante o gesto (B-09).

### B-03 — Instalador com atualização (G) · em espera (custo, desde 2026-11-04)
- **Por quê:** trocar o executável portátil por instalador com atualização automática ou opcional.
- **Pronto quando:** a definir quando sair da espera. Sem certificado pago o Windows mostra aviso; no Mac, sem assinatura, a atualização automática provavelmente não funciona.
- **Testes:** a definir (empacotamento: `npm run package`, checks de executáveis da CI).
- **Onde mexer:** `scripts/package.mjs`, `desktop/`; skill `publicar-versao`; [adr/ADR-18-app-do-mestre-com-electron.md](adr/ADR-18-app-do-mestre-com-electron.md).
- **Notas:** —

### B-04 — Hospedagem sob demanda, sem VPN (G) · em espera (custo)
- **Por quê:** a VPN incomoda, mas dá para jogar. Decisão já tomada: servidor ligado só durante a sessão (umas 5 horas), sem previsão de comercializar; o mestre salva o arquivo no fim e carrega na próxima, como hoje.
- **Pronto quando:** a definir. Antes: comparar máquina paga por hora, planos gratuitos com conexão em tempo real e túnel a partir do PC do mestre, sem instalar nada nos jogadores; medir envio dos mapas e estabilidade contra a VPN; pesquisar preços na hora.
- **Testes:** a definir.
- **Onde mexer:** imagem Docker e chave de mestre já existem ([adr/ADR-13-docker-como-forma-secundaria-de-rodar.md](adr/ADR-13-docker-como-forma-secundaria-de-rodar.md), [adr/ADR-12-chave-de-mestre-como-alternativa-ao.md](adr/ADR-12-chave-de-mestre-como-alternativa-ao.md)).
- **Notas:** junto com isto: permissão de mestre e jogadores escolhida ao criar a sala.

### B-05 — Assinatura dos executáveis (P) · em espera (certificados pagos)
- **Por quê:** tirar o aviso do SmartScreen no Windows e do Gatekeeper no Mac.
- **Pronto quando:** a definir quando houver certificado.
- **Testes:** release na CI com os executáveis assinados.
- **Onde mexer:** workflow de release, `scripts/package.mjs`; skill `publicar-versao`.
- **Notas:** —

## Ideias

(soltas, sem decisão; sobem para a *Fila* quando o dono decidir)

- **Sombra pela luz das tochas decidida por direção** (do B-08): hoje a marcha no mapa de alturas liga por tocha inteira quando há objeto ou token ao alcance; decidindo por intervalo de ângulo e distância visto da tocha, o pixel fora de todos os intervalos pula a marcha. No PC de mesa o mapa das tochas custa 8,3 ms na cena pesada; ganho estimado de ~4 ms nessa cena (~8% do desenho), só em cena noturna com tochas perto de objetos.
