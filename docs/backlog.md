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

### B-52 — Relógio do jogo travou na noite (P) · pronto para fazer
- **Por quê:** na sessão, o relógio do jogo "bugou e ficou de noite para sempre".
- **Pronto quando:** reproduzido (qual caminho leva a isso: avançar a hora, pausar, trocar de cena, carregar arquivo de sessão, virar o dia) e corrigido; a hora avança e a luz do mapa acompanha de novo, também depois de carregar um arquivo salvo nesse estado.
- **Testes:** unitário do servidor no caminho achado (falha antes, passa depois); em tela (relógio passando pela noite e voltando ao dia).
- **Onde mexer:** `server/src/actions/clock.ts`, `client/src/components/ClockPanel.tsx`, `client/src/map/SkyClock.tsx`, luz do dia no `GroundRenderer.ts`; [design/clima.md](design/clima.md).
- **Notas:** —

### B-53 — Som do clima: desligar pelo próprio relógio (P) · pronto para fazer
- **Por quê:** no painel do relógio o mestre escolhe o clima (ex.: chuva) e pode ligar o som junto (som de chuva). Mas para tirar o som tem que ir no painel *Jogar*, na cena. O dono quer que o que entra pelo relógio também saia pelo relógio (explicado em 2026-12-19).
- **Pronto quando:** no relógio, o som ligado pelo clima pode ser desligado ali mesmo (botão ou o mesmo controle que liga, mostrando que está tocando); trocar ou tirar o clima pelo relógio também resolve o som que ele ligou (decidir com o dono se troca/desliga junto ou só oferece); o painel *Jogar* continua mostrando o som e podendo tirá-lo, os dois sempre em acordo.
- **Testes:** unitário do servidor se a ação de clima ou som mudar (ligar e desligar o som do clima pelo relógio); em tela (chuva com som → desligar pelo relógio → painel *Jogar* sem o som).
- **Onde mexer:** `client/src/components/ClockPanel.tsx`, `server/src/actions/weather.ts`, `server/src/actions/sound.ts`, painel *Jogar* (onde hoje se tira o som); [design/clima.md](design/clima.md).
- **Notas:** —

### B-54 — Salvar e carregar: revisão, e importar sem as rolagens antigas (M) · pronto para fazer
- **Por quê:** carregar o arquivo de sessão deu problema na sessão ("revisitar essa parte"), e importar o save trouxe todos os dados já rolados para o log.
- **Pronto quando:** carregar um arquivo salvo na 2.18 devolve a sessão sem defeito (levantar com o dono o que deu errado); o log de rolagens não volta ao importar (decidir com o dono: começa vazio, ou guarda só as últimas N); arquivos antigos continuam abrindo.
- **Testes:** unitário em `server/test/` (salvar, importar, conferir campos e log vazio; arquivo da versão anterior abre).
- **Onde mexer:** `server/src/session-file.ts`, `server/src/actions/dice.ts` (log), [design/salvar-importar.md](design/salvar-importar.md), [adr/](adr/README.md) ADR-17.
- **Notas:** —

### B-55 — Log de dados em janela separada quebrado (P) · pronto para fazer
- **Por quê:** abrir o log de dados numa janela extra não funciona direito.
- **Pronto quando:** reproduzido no navegador e no app do mestre (Electron) e corrigido; a janela abre, mostra as rolagens e acompanha as novas.
- **Testes:** em tela nos dois (navegador e `npm run app`).
- **Onde mexer:** `client/src/logWindow.ts`, `client/src/components/FloatingLog.tsx`, `Shell.tsx`; no Electron, abertura de janela em `desktop/`.
- **Notas:** —

### B-56 — Zoom pisca ao aproximar e afastar (M) · pronto para fazer
- **Por quê:** o zoom "fica flicando" ao aproximar e afastar.
- **Pronto quando:** reproduzido (qual cena, quais objetos, qual nitidez) e sem piscar no zoom; conferir se é parente do B-46 (objetos piscando na troca de nitidez do atlas, 2.18.1) ou outro passo do chão.
- **Testes:** em tela (gravar ou fotografar o zoom antes e depois); desempenho no cenário `zoom`.
- **Onde mexer:** `client/src/map/BattleMap.tsx`, `client/src/map/ground/GroundRenderer.ts` e o atlas dos objetos (ver Notas do B-46 em [historico/backlog-2.18.md](historico/backlog-2.18.md) se já estiver lá, ou o commit `716fcf4`); skill `desempenho`.
- **Notas:** —

### B-57 — Revelar baú direto (P) · pronto para fazer
- **Por quê:** revelar o baú está estranho: hoje tem que editar o baú e só então revelar.
- **Pronto quando:** o mestre revela o baú numa ação só (do menu do baú no mapa), sem abrir a edição; o jogador vê o baú e o conteúdo como antes.
- **Testes:** unitário se mudar a ação (`chest:*`); em tela (mestre revela, jogador vê).
- **Onde mexer:** `server/src/actions/chests.ts`, menu do baú no mapa (`client/src/map/MapMenu.tsx`), [design/baus.md](design/baus.md).
- **Notas:** —

### B-58 — Ficha de outro jogador abre com listas vazias (P) · pronto para fazer
- **Por quê:** o jogador consegue clicar em magias, recursos, ataques e itens do personagem de outro jogador, mas só aparece "lista vazia" (mesmo não estando).
- **Causa provável:** o servidor já tira essas listas para quem não é dono (`withoutSheet` em `server/src/view.ts`, regra de produto: jogador não recebe magias de outro jogador); a interface é que continua mostrando os botões.
- **Pronto quando:** o jogador não vê esses botões (ou vê um aviso de "ficha de outro jogador") no personagem alheio; mestre e dono continuam vendo tudo. O filtro do servidor fica como está.
- **Testes:** em tela (jogador olhando o próprio personagem e o de outro).
- **Onde mexer:** painel da ficha no client (buscar quem abre magias/recursos/ataques/itens); `server/src/view.ts` só para leitura.
- **Notas:** —

### B-59 — Aviso mais claro de token dentro de efeito de área (P) · pronto para fazer
- **Por quê:** está difícil perceber que o token deve tomar dano no lugar onde ele está aparecendo (o aviso do efeito de área sobre o token passa despercebido).
- **Pronto quando:** token dentro de efeito de área tem marca bem visível (a combinar com o dono: contorno pulsando, ícone do efeito, cor), visível de longe e no celular, sem pesar.
- **Testes:** em tela (antes e depois, dia e noite); desempenho com vários tokens em área.
- **Onde mexer:** desenho dos tokens no mapa, efeitos (`server/src/actions/effects.ts` só para leitura), [design/efeitos.md](design/efeitos.md); skill `interface`.
- **Notas:** ligado ao B-60 (mesmos efeitos).

### B-60 — Efeito de área livre, sem prender no quadrado (M) · pronto para fazer
- **Por quê:** os efeitos de área ficam presos às casas do grid; o dono quer poder colocá-los livres no mapa.
- **Pronto quando:** o efeito pode ser posto e movido em posição livre (com a opção de prender na casa, como hoje, se o dono quiser manter); o aviso de "token dentro" (B-59) continua certo com a posição livre; arquivos salvos antigos abrem iguais.
- **Testes:** unitário (posição livre aceita e validada no servidor; quem está dentro); em tela.
- **Onde mexer:** `shared/src/events.ts` e `types.ts` (posição do efeito), `server/src/actions/effects.ts`, desenho no mapa; skill `acao-nova`.
- **Notas:** —

### B-61 — Ping na cor do personagem (P) · pronto para fazer
- **Por quê:** o ping no mapa deve sair na cor do avatar do personagem de quem pingou.
- **Pronto quando:** ping do jogador sai na cor do avatar dele (mestre com a cor que já tem); legível em qualquer chão.
- **Testes:** em tela (dois jogadores pingando).
- **Onde mexer:** `client/src/map/PingShape.tsx`, `BattleMap.tsx`.
- **Notas:** —

### B-62 — Investigar: desempenho no celular (M) · pronto para fazer
- **Por quê:** no celular a performance é bem ruim e o aparelho esquentou bastante, mesmo sendo bom (iPhone 15 Pro). Correção menor, mas precisa entender.
- **Pronto quando:** medido no celular (fps, o que pesa: chão, clima, animação parada, tamanho da tela em pixels reais) e com um plano; correções baratas já feitas (ex.: limitar a resolução pela densidade da tela, parar animação sem mudança, nitidez *Automática* mais baixa no celular).
- **Testes:** desempenho (`?bench` no celular ou na emulação, antes e depois).
- **Onde mexer:** `client/src/components/MobileShell.tsx`, `GroundRenderer.ts`, ajuste de nitidez; skill `desempenho`, [design/desempenho.md](design/desempenho.md).
- **Notas:** —

### B-63 — Investigar: fps cai ao arrastar e mexer o mouse no PC dos jogadores (M) · pronto para fazer
- **Por quê:** no PC do pessoal, arrastar a tela rápido acaba com o fps, e só mexer o mouse já derruba. O dono não reproduz (fps estável hospedando e jogando). Pista: o console avisou de muitas camadas; o Konva sugere 3 a 5 e usar `Konva.Group`.
- **O que já se sabe:** o `BattleMap.tsx` tem 17 `<Layer>` (cada uma é um canvas próprio). Mexer o mouse pode estar redesenhando camadas por causa de hover.
- **Pronto quando:** causa achada (pedir ao pessoal a placa, navegador e o aviso exato do console); camadas juntadas onde não precisam ser separadas e hover sem redesenhar o palco inteiro; medido antes e depois.
- **Testes:** desempenho (`pan`, `zoom` e um cenário novo de mouse parado se mexendo, se precisar).
- **Onde mexer:** `client/src/map/BattleMap.tsx` e camadas filhas; skill `desempenho`.
- **Notas:** —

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

### B-64 — Passar personagem de um jogador para outro (P) · pronto para fazer
- **Por quê:** na segunda sessão um amigo entrou com um nome diferente do da primeira e foi preciso um contorno. O mestre deve poder passar um personagem vinculado para outro jogador (outro nome).
- **Pronto quando:** o mestre escolhe o personagem e o novo dono (jogador conectado); o personagem passa com ficha, magias e itens; só o mestre pode; o jogador novo vê a ficha completa e o antigo deixa de ver.
- **Testes:** unitário em `server/test/` (só mestre; ficha chega ao novo dono pelo filtro de `view.ts` e some do antigo).
- **Onde mexer:** `ownerId` do combatente (`shared/src/types.ts`), ação nova em `server/src/actions/combatants.ts`, `shared/src/events.ts`; skill `acao-nova`.
- **Notas:** —

### B-65 — Mover token com as setas (P) · pronto para fazer
- **Por quê:** cada seta do teclado move o token selecionado uma casa.
- **Pronto quando:** com um token selecionado, as setas movem uma casa (no hexágono, decidir com o dono as direções); respeita a permissão (jogador só os próprios); não rouba as setas de campos de texto.
- **Testes:** em tela (mestre e jogador; grid quadrado e hex); servidor já valida o movimento.
- **Onde mexer:** `client/src/components/Shortcuts.tsx`, ação de mover token; [design/tokens-movimento.md](design/tokens-movimento.md).
- **Notas:** —

### B-66 — Sussurro entre jogadores (P) · pronto para fazer
- **Por quê:** hoje só mestre → jogador e jogador → mestre. Os jogadores querem mandar mensagem secreta uns aos outros.
- **Pronto quando:** jogador escolhe outro jogador no sussurro; só remetente e destinatário recebem (decidir com o dono se o mestre vê também); validado no servidor.
- **Testes:** unitário (`chat:send` de jogador para jogador chega só a quem deve).
- **Onde mexer:** `server/src/actions/dice.ts` (`chat:send`, hoje recusa com "Sussurro é só com o mestre."), filtro do log em `server/src/view.ts`, `client/src/components/ChatBar.tsx`.
- **Notas:** —

### B-67 — Cura e uso de itens no mapa (M) · em andamento (branch `claude/brave-elbakyan-85f7a3`, a levar para `feat/ajustes-2.19`)
- **Por quê:** "como ficam os efeitos em uso de itens (poções, itens de cura) e magias de cura? Hoje temos só dano."
- **Desenho:** [design/cura.md](design/cura.md), página de teste [design/cura-teste.html](design/cura-teste.html). Em resumo: magia ou item com *Efeito* = cura rola **cura** (tipo `heal`) num alvo, com o efeito de cura do B-30; a vida **não sobe sozinha**: a linha do log traz *Aplicar N* para quem pode editar o alvo (o dono ou o mestre, regra de permissão de hoje), uma vez por alvo, sem passar do máximo; item com cura tem *Usar*, que rola e tira 1 na mesma ação, com *Desfazer*; quando a vida sobe de fato, um brilho verde-dourado sobe pelo token junto do "+N".
- **Pronto quando:** rolar cura de magia ou item num alvo mostra o efeito e o *Aplicar*; aplicar soma a vida (sem passar do máximo) uma vez por alvo, só para quem edita o alvo; *Usar* tira 1 do item junto com a rolagem e *Desfazer* devolve; o brilho toca quando a vida sobe.
- **Plano:**
  1. ~~Documento e página de teste aprovados pelo dono~~ (feito em 2026-12-22).
  2. ~~**Contrato e servidor:**~~ (feito em 2026-12-22, ver *Notas*) `RollKind` `heal`; `applied` na linha do log; ações `roll:apply` e `item:use`; palpite do elemento pelo nome movido para `shared/`; `heal` sem crítico e sem marcar acerto; filtro de `applied` em `view.ts`; arquivo de sessão. Testes: cura soma e trava no máximo; aplicar duas vezes recusa; jogador não aplica em quem não edita; `item:use` gasta 1 e recusa com 0 ou sem cura; cura não marca acerto; jogador sem `applied` de mob escondido.
  3. ~~**No app:**~~ (feito em 2026-12-22, ver *Notas*) *Rolar cura* e *Usar* na ficha, rótulo *Cura* no formulário, opção *Cura* no painel Dados, *Aplicar* no log, *Desfazer* do item, efeito ao rolar (no próprio token, sem viagem) e o brilho no `FloatNumber` (`Token.tsx`). Textos nos três idiomas. Foto de antes e depois.
  4. **Fechamento:** `?bench` do cenário de ataques com curas, CHANGELOG, `docs/testes/2.19.md`, README.
- **Testes:** os do passo 2 no servidor; em tela, a página aprovada (ADR-22) e a conferência no app.
- **Onde mexer:** `shared/src/events.ts`, `shared/src/types.ts`, `server/src/actions/dice.ts`, `sheet.ts`, `combatants.ts` (`changeHp`, `canEdit`), `server/src/view.ts`, `server/src/session-file.ts`, `shared/src/attackElement.ts` (era `client/src/attackElement.ts`), a ficha (`SheetTabs.tsx`, `DamageRollButton.tsx`, `MagicSection.tsx`), `DicePanel.tsx`, o log, `client/src/map/Token.tsx`.
- **Notas:** desenho feito em 2026-12-22 (sessão de desenho, sem código no app). Decisões do dono: aplicar só por quem edita o alvo (opção B), poção gasta na hora com *Desfazer* (C), brilho ao aplicar (B), servidor sabe o que é cura (caminho 1). Desenho e página aprovados pelo dono em 2026-12-22, junto com as minhas chamadas: a cura não passa do máximo; o brilho toca em toda cura, inclusive a digitada no menu do token; item com 0 fica na lista; *Desfazer* não apaga a linha do log nem a cura já aplicada; na página, a variante *Anel e faíscas* está como opção (o padrão é *Só o anel*). O *Aplicar* foi feito para servir ao dano no futuro, mas isso não entra aqui.
  - **Fase 2 (2026-12-22):** `RollKind` ganhou `"heal"` (rótulo "Cura", sem crítico, não chama `markHitByDamage`); `LogEntry.applied`; `dice:roll` virou a função `rollDice()` (`server/src/actions/dice.ts`), usada também pelo `item:use` com o dono do item como quem rola (assim o item respeita vez, pedido do mestre e antispam, e nada é gasto se a rolagem for recusada); `roll:apply` em `dice.ts` (soma com `changeHp`, que trava no máximo e manda o "+N" pelo `collectHits`); `item:use` e a recusa de empunhar item de cura em `sheet.ts`; `elementFor` passou para `shared/src/attackElement.ts`, com `isHealingItem()` (tem dado e o efeito é cura, escolhido ou pelo nome; o escolhido vale mais que o nome); `applied` filtrado como `targetIds` em `view.ts`; `kind: "heal"` e `applied` no arquivo de sessão. Chamada minha a mais: **rolagem secreta do jogador só o mestre aplica** (quem rolou não sabe o total). Sem alvo, o `item:use` mira o próprio dono; o `fx` padrão é `{ cura, feixe }` (o client decide o desenho do próprio token na fase 3). Testes em `server/test/heal.test.ts` (15). Recusas novas traduzidas em `serverText.ts`; a mensagem "Alvo só em ataque ou dano." virou "Alvo só em ataque, dano ou cura.".
  - **Armadilha:** o worktree não tinha `node_modules` próprio, então `@rpg/shared` resolvia para o `shared/` do checkout principal e os testes rodavam com o contrato velho. Resolvido com uma junção `node_modules/@rpg/shared` → `shared/` do worktree (ignorada pelo git).
  - **Fase 3 (2026-12-22):** `DamageRollButton.tsx` rola cura quando o efeito é cura (magia, recurso ou ataque; ícone de coração), e o formulário da magia e do item troca o rótulo do dado para *Cura*; `healAimFields()` em `client/src/aim.ts` (sem ninguém na mira, quem rola é o alvo); inventário (`SheetTabs.tsx`): *Usar* no item de cura, sem *Empunhar*, com a mira no topo quando há item de cura, e o aviso com *Desfazer* (devolve 1 pela quantidade de agora); painel Dados: botão de coração ao lado de *Rolar dano* e o atalho de magia de cura rolando cura; log (`RollLog.tsx`, `HealTargets`): *Aplicar N* em cada alvo que quem olha pode editar, *Aplicado* depois; mapa: `playHeal` em `AttackFxLayer.tsx` (a bola até o alvo e as estrelinhas; em si mesmo, só as estrelinhas) e o brilho em `client/src/map/healGlow.ts`, chamado no `FloatNumber` (`Token.tsx`) quando o número é positivo. `roll:apply` ficou fora da busca de ações (`NOT_IN_PALETTE`) e `item:use` entrou nos `covers` do painel Selecionado. Textos nos três idiomas. Conferido no app (dev): magia com mira em Thorin → "Curar ferimentos · Cura 9" com *Aplicar 9*; clicar soma e vira *Aplicado*; *Usar* na poção sem mira → cura na própria Clara, 3 → 2, *Desfazer* volta a 3; foto do brilho em `.dev/fotos/b67-brilho-depois.png` (o painel do navegador estava escondido, então a animação foi pega fora do tempo; o desenho é o mesmo da página aprovada).
  - **Falta (fase 4):** `?bench` do cenário de ataques com curas, CHANGELOG, `docs/testes/2.19.md`, README. Conferir no notebook o brilho com várias curas ao mesmo tempo.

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
