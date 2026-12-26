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

**Próxima versão: 2.22**, numa branch nova a partir da `master` depois do lançamento da 2.21.0, fechada em 2026-12-24 (itens em [historico/backlog-2.21.md](historico/backlog-2.21.md)). **Na 2.22:** as correções que saírem do teste do dono na 2.21 ([testes/2.21.md](testes/2.21.md)) e a B-71 (menus mais simples), que espera os exemplos dele. O B-62 (celular) entrou na 2.22 em 2026-12-26 (dono); a B-73 (salvamento automático) espera o instalador (B-03). **A ordem no arquivo é a prioridade**, não o número.

### B-62 — Investigar: desempenho no celular (M) · em andamento (`fix/perda-de-dados`; falta conferir no iPhone)
- **Por quê:** no celular a performance é bem ruim e o aparelho esquentou bastante, mesmo sendo bom (iPhone 15 Pro). Correção menor, mas precisa entender.
- **Pronto quando:** medido no celular (fps, o que pesa: chão, clima, animação parada, tamanho da tela em pixels reais) e com um plano; correções baratas já feitas (ex.: limitar a resolução pela densidade da tela, parar animação sem mudança, nitidez *Automática* mais baixa no celular).
- **Testes:** desempenho (`?bench` no celular ou na emulação, antes e depois).
- **Onde mexer:** `client/src/components/MobileShell.tsx`, `GroundRenderer.ts`, ajuste de nitidez; skill `desempenho`, [design/desempenho.md](design/desempenho.md).
- **Notas:** adiado pelo dono em 2026-12-22: o celular só foi testado por curiosidade; ninguém usa agora, e a homologação das outras funções vem antes. No mesmo dia, ao fechar o escopo da 2.20, voltou como *possível*: confirmar com o dono antes de começar.
  - **2026-12-26, três ajustes (escolha do dono):** (1) fora da aba *Mapa*, o mapa não anima nem desenha: `offscreen` em `BattleMap`, `animate` falso em `GroundLayer`, `stagePause.ts` para as camadas do Konva, e o clima só com o trovão; o que muda na cena continua chegando e aparece ao voltar; (2) camadas do Konva a no máximo 2 × no telefone (`client/src/phone.ts`); (3) *Automática* com teto de 70% no telefone de tela densa (`autoCeiling` em `shared/src/resolution.ts`). Tablet e computador não mudam.
  - **Medido na emulação (393 × 852):** ~30 desenhos do chão por segundo em *Ficha*, *Dados* e *Combate* antes, 0 depois. O fps do *Mapa* com os ajustes não foi medido (painel escondido). O calor só dá para ver no aparelho: falta o dono jogar no iPhone.

### B-71 — Experiência de uso: menus mais simples (G) · ideia, para a 2.22 (falta desenho; espera os exemplos do dono)
- **Por quê (dono, 2026-12-22):** "nossa UI tá muito legal, mas a UX nem tanto: os menus seguem confusos e muito complexos". O visual fica; o que muda é achar e entender as coisas.
- **De onde parte:** o B-32 (2.18) já levantou os fluxos e fez os modos *Preparar* e *Jogar*, a busca Ctrl+K, as linhas limpas e o relógio único ([design/fluxos.md](design/fluxos.md)). O dono recusou a barra flutuante no clique do token e a barra de ação do personagem: não propor de novo sem motivo novo.
- **Perguntas para o desenho:** quais menus confundem mais (o dono aponta 3 a 5 casos reais, de preferência do teste da 2.19); se o problema é de mestre, de jogador ou dos dois; o que pode ficar escondido atrás de um *Mais*.
- **Pronto quando:** casos apontados pelo dono listados com o caminho de hoje (cliques e telas) e o proposto; protótipo aprovado em página de teste (ADR-22); no app, os mesmos casos com caminho mais curto ou mais claro.
- **Testes:** em tela (mestre, jogador, celular e tamanho mínimo, antes e depois); `server/test/command-palette.test.ts` se mudar comando; tutoriais (B-34) conferidos, porque apontam para botões da tela.
- **Onde mexer:** `client/src/components/` (`GmTabs.tsx`, `gmLayout.ts`, `BuildPanel.tsx`, `SelectedPanel.tsx`, `DicePanel.tsx`, `Settings.tsx`), menus do mapa em `client/src/map/`; skill `interface`.
- **Notas:** —

### B-75 — Pincel do mundo: mudar as terras do mapa gerado (G) · ideia (falta desenho)
- **Por quê (dono, 2026-12-23):** fase 5 do desenho do B-36 ([design/mundo.md](design/mundo.md)), separada dele. Hoje o mestre edita nomes, lugares e marcadores, mas a terra sai do gerador e só muda gerando outro mundo.
- **O que faz:** levantar terra, abrir mar, erguer serra e mudar o clima com um pincel; os rios se refazem.
- **Perguntas para o desenho:** onde fica (na janela *Mapa do mundo*?); tamanhos e força do pincel; se os rios se refazem ao soltar ou num botão; o que fazer com cidade que ficou no mar; como o *Desfazer* guarda a terra, que é pesada. Mundo feito de imagem fica de fora: não tem terra para mudar.
- **Pronto quando:** página de teste aprovada (ADR-22); no app, o mestre muda a costa, uma serra e o clima, os rios continuam descendo até o mar, *Desfazer* volta tudo e o arquivo de sessão guarda o resultado.
- **Testes:** unitário (rio até o mar depois de editar; mesma edição dá o mesmo mundo; só o mestre); em tela nos dois estilos; desempenho ao pintar e ao refazer os rios (skill `desempenho`).
- **Onde mexer:** `shared/src/worldGen/` (`rivers.ts`, `climate.ts`, `ground.ts`), `server/src/actions/world.ts`, `client/src/map/world/` (`prepareWorld.ts`, `worldWorker.ts`, `useWorldEdit.ts`), `client/src/components/WorldEditor.tsx`.
- **Notas:** gerar o mundo inteiro leva uns 0,43 s no servidor; refazer tudo a cada pincelada não cabe.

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

### B-73 — Salvamento automático a cada 5 minutos (e talvez login simples) (M) · em espera (depende do B-03)
- **Por quê (dono, 2026-12-22):** "quando houver instalador, seguir com autosave (a cada 5 min). Talvez login (simplificado por ora?)".
- **Perguntas para o desenho:**
  - **Salvamento:** precisa mesmo esperar o instalador? O app do mestre já grava o arquivo de sessão em disco quando o mestre salva, então a parte técnica não depende dele. Quantas cópias guardar, onde, e como oferecer a última ao abrir. No navegador e no Docker: fica de fora?
  - **Login:** para quê (recuperar o personagem em outro aparelho, guardar sessões por pessoa, impedir que alguém entre com o nome de outro)? Hoje a entrada é só pelo nome (ADR-09) e login está fora do escopo na SPEC. Se for adiante, vira item próprio.
- **Pronto quando:** com alteração não salva, o app do mestre grava uma cópia a cada 5 minutos sem travar o jogo e sem sobrescrever o arquivo que o mestre salvou; depois de uma queda, dá para abrir a última cópia.
- **Testes:** unitário (só grava se houve alteração; guarda o número certo de cópias; a cópia não conta como sessão salva pelo mestre); no app do mestre, fechar à força e recuperar; desempenho de exportar numa cena pesada.
- **Onde mexer:** `desktop/src/main.ts` e `preload.ts`, `client/src/sessionFile.ts`, contagem de alterações ([ADR-20](adr/ADR-20-alteracoes-nao-salvas-contadas-no-servidor.md)). Muda o [ADR-04](adr/ADR-04-estado-em-memoria-sem-persistencia.md) e o [ADR-17](adr/ADR-17-salvar-carregar-por-arquivo.md) (hoje nada é gravado sozinho): ADR novo e SPEC no mesmo PR.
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

### B-83 — QA que joga: agente que testa o app como mestre e jogador (G) · feito, na branch chore/agente-qa
- **Por quê (dono, 2026-12-25):** "toda vez que eu jogo encontro bugs". Um agente sem acesso ao código joga no app de produção, como mestre e como jogador, e entrega um relatório de bugs, fluxos confusos e melhorias.
- **Pronto quando:** o piloto (combate) entrega um relatório que o dono acha útil; depois, os outros circuitos de [design/qa.md](design/qa.md).
- **Testes:** não se aplica ao código do app; o piloto mede achados reais e alarmes falsos.
- **Onde mexer:** `.claude/agents/qa-jogador.md`, `.claude/skills/testar-app/`, `docs/testes/qa/`; desenho em [design/qa.md](design/qa.md).
- **Notas:** **Os nove circuitos (piloto e mais oito) foram rodados em 2026-12-26** na 2.21.0; relatórios em [testes/qa/](testes/qa/), achados no B-84, nada corrigido. Para conferir à mão, porque o agente não alcança: pincel de terreno em arraste rápido, avatar e importar ficha, toque de verdade no celular e cancelar o "salvar como" do navegador. Endereços já usados neste navegador: `localhost` e `127.0.0.1` a `127.0.0.25`; para uma primeira visita, começar em `127.0.0.26`. Histórico: o dono pediu para seguir com os oito circuitos que faltavam e juntar os achados no B-84, sem corrigir nada antes de terminar. Mais cedo, no mesmo dia: desenho aprovado pelo dono; agente, skill, circuito de combate e servidor `qa` (`.claude/launch.json`) montados. Provado no build da 2.21.0: mestre (`localhost`) e jogador (`127.0.0.1`) no mesmo navegador, e arrastar token no mapa pela tela; `127.0.0.2` responde. **Piloto rodado em 2026-12-26** ([relatório](testes/qa/2026-12-26-combate.md)): 9 bugs relatados, 7 confirmados na tela e no código, 2 já decididos na SPEC; o agente gastou 344 mil tokens em ~13 min; mestre e dois jogadores juntos funcionaram. **Falta (dono):** escolher no B-84 o que corrigir. Antes de uma rodada nova: conferir se a mesa está vazia (aba esquecida do QA se reconecta sozinha). Achado solto, que o agente não relatou: no primeiro acesso, o aviso *Primeira vez?* cobre a mensagem de como começar no meio do mapa (mestre e jogador, janela de 1024 × 768).

### B-84 — Correções do QA (G) · feito, na branch fix/perda-de-dados
- **Por quê (dono, 2026-12-26):** juntar tudo o que o QA trouxer, rodar o sistema inteiro e só então escolher o que vale corrigir.
- **Pronto quando:** o dono passou pela lista e marcou o que entra; cada bug escolhido tem teste que falha antes e passa depois (quando é do servidor) ou foto de antes e depois.
- **Testes:** `server/test/` para regra; em tela para o resto (skill `teste-visual`).
- **Onde mexer:** a causa provável de cada um está no relatório do circuito, em [testes/qa/](testes/qa/).
- **Notas:** a lista, por gravidade. Entre parênteses, o circuito.
  - **Perda de dados, em quatro fases: feita** (dono, 2026-12-26).
    1. Ficha e magia: **feita**. `client/src/editMerge.ts` compara três versões (a de quando abriu, a digitada e a da mesa) e `client/src/components/EditConflict.tsx` pergunta os conflitos. Tudo no client: o servidor não mudou, então dois salvamentos no mesmo instante ainda ficam com o último. Teste em `server/test/edit-merge.test.ts`.
    2. Ataques, itens e rolagens salvas: **feita**. Os três formulários de `SheetTabs.tsx` gravam pelo hook `useMergedSave`. Recurso não tem edição (só criar e apagar) e as moedas já gravam uma de cada vez: nada a juntar. Ficou de fora: se outra pessoa apaga o ataque, o item ou a magia durante a edição, o formulário some com o que foi digitado.
    3. Diário (`JournalWindow.tsx`): **feita**. Além de perguntar ao salvar, o editor acompanha a mesa no que não foi mexido (`followTable`), e a entrada apagada com texto pendente continua aberta para salvar como nova. O digitado é comparado como o servidor grava (`journalDraftOf`): mudou `parseJournalEntry`, mude junto.
    4. Avisos de *Limpar campo* e de apagar cena: **feita**. Os dois leem `client/src/sceneLosses.ts`, tipado pelos campos de `StoredScene`; teste em `save-guard.test.ts`. A lista da SPEC (F7) foi corrigida.
    5. Fechar ficha ou baú com algo não salvo: **feita**. Cada formulário usa `useUnsaved(campos)` (`client/src/useUnsaved.tsx`) e a janela chama `leaveForms` antes de fechar; formulário novo na ficha ou no baú precisa do hook. *Cancelar* do formulário descarta direto. Teste em `server/test/unsaved-forms.test.ts`.
    - [x] Trocar de aba dentro da ficha (Magia, Itens…) descarta o formulário aberto sem perguntar (achado ao corrigir o item 5). A aba tem os próprios formulários, que contam também na ficha (`createUnsavedForms(parent)`); vale no celular, que usa o mesmo `SheetTabs`.
    - **Armadilha:** janela aberta por cima de outra fecha as duas com um Esc. Usar `useQuestionOpen()` (`client/src/confirm.tsx`) no `closeOnEscape` da de baixo, como em `SheetModal.tsx`; `useModals().modals.length` sozinho não basta.
  - **Sigilo, em quatro etapas: feita** (dono, 2026-12-26; e o "anda com ?" no fim).
    1. Porta secreta: **feita**. `server/src/secretDoors.ts` a transforma em parede comum emendada com as vizinhas, no que o jogador recebe (`view.ts`) e na visão dos personagens (`sight.ts`). Aberta em segredo, continua parede até revelar. Teste em `secret-door.test.ts`.
    2. Nome no log: **feita**. `seenByPlayers` (`view.ts`) diz se os jogadores veem um combatente; o log guarda o nome visto na hora (`turn.seenName`). Aviso novo com nome de combatente precisa dela. Teste em `log-hidden-names.test.ts`.
    3. Terreno sem névoa: **feita**. O chão chega em mensagens antes do estado, que traz a névoa; no client, o chão inteiro de outra cena espera o estado (`heldChanges.ts`, `changeGround` em `session.ts`). Vale também para a imagem do mapa. Teste em `held-changes.test.ts`.
    4. Cena gerada: **feita**. Campo `fog` em `scene:generate` (sem ele, como a IA cria, nasce sem névoa) e *Criar sem abrir* em `SceneGenDialog.tsx`.
    5. "anda com ?": **feita**. O jogador recebe o efeito de quem ele não vê como do ambiente (`effectFor` em `view.ts`: sem conjurador, concentração nem vínculo). Remover quem segura solta o efeito (`releaseFollowers`), e o *Desfazer* prende de novo. No caminho: a sessão salva com efeito de quem já saiu era recusada ao abrir; agora abre. Teste em `effect-follow.test.ts`.
  - **Correções curtas: feitas** (2026-12-26). Campo numérico: a regra da vírgula é global (`integerFields.ts`; todos os `NumberInput` do app são de inteiros, e um com decimal precisaria ficar de fora). `useT` devolve uma função por idioma, para `useMemo` com `t` refazer. Quadro claro não pode ser `Paper`: o tema põe fundo escuro.
  - **Combate: feito** (2026-12-26). A vez mora em `server/src/actions/turn.ts`: quem sai da ordem usa `leaveOrder`, nunca `removeFromOrder` direto. `store.startedTurn` evita descontar duas vezes depois do *Desfazer*. No client, `clickGuard.ts` ignora o clique que cairia em outro botão (segundo de um clique duplo, ou botão que mudou de lugar com o mouse parado há menos de 350 ms). A duração posta antes do combate **não mudou**: é regra escrita na SPEC (E15), na lista *Regras para o dono decidir*. Testes em `turn-leave.test.ts` e `roll-request.test.ts`.
  - **Cenas e mapa: feito** (2026-12-26). `BattleMap` enquadra ao entrar e a cada troca de cena, para todos; sem imagem e sem moldura, pelo que está posto (`sceneContent` em `fitView.ts`). *Levar o grupo* vive no store (`bringParty`) e quem aplica é `switchScene`. A peça escolhida fica por último na camada para o arrasto ser dela; o clique ainda escolhe a de cima (`pickAt`). As frestas das tábuas viram o tom médio de longe (`seamDetail` em `floorShader.ts`), sem mudar a partir de ~30 px por casa. O teste de desempenho em cena sem moldura passa a medir com o mapa enquadrado: não comparar com medições antigas dessas cenas.
  - **Efeitos e jogador: feito** (2026-12-26). `effectShown` em `view.ts`: o próprio efeito chega sempre (até desligado) e o dos outros por qualquer casa vista; o que anda com quem o jogador não vê segue só pelo centro, para a borda não entregar o lugar. Esc do mapa passa por `escapesMap` (`Shortcuts.tsx`), que respeita janela e lista abertas; caixa de marcar não conta mais como campo de texto. Teste em `effect-sight.test.ts`.
  - **Telas, sessão, tutorial e gerador: feito** (2026-12-26), e com isso a lista de bugs acabou. Trilha com cena de exemplo fica no `localStorage` e volta no mesmo passo ao recarregar (`resumeTrail`). A dica do botão clicado some até o mouse sair dele (`tipGuard.ts`). Salvar no Chrome e no Edge usa o *Salvar como* do navegador, que avisa se foi cancelado; nos outros continua o download. Gerador: a cama é desenhada deitada e era posta como se estivesse em pé (`turn: 90` em `furniture.ts`); ela conta como comprida no `placement.ts`; barril, caixote e saco ficam inteiros fora da parede; móvel alto na parede de cima da taverna desce um pouco. **Cenas geradas de novo com a mesma semente saem com a mobília diferente**; paredes, luzes e chão da masmorra continuam iguais (conferido com 18 sementes).
  - **Fluxos da luta: feito** (2026-12-26). `roll:apply` vale também para dano; `hp:undo` devolve a última mudança de vida (com a fase do chefe) só se nada mexeu nela depois. Avisos de cura em `healNotice.ts`. *Armas dos abatidos* no baú copia os ataques dos mobs a 0 (mordida e garra vêm junto, para o mestre tirar).
  - **Fichas e jogador: feito** (2026-12-26). `ally:transfer` aceita `swap`; `calledIn` põe o dono no aviso quando há nomes iguais; chefe do bestiário mantém o número na fase 2. O empilhar sobre um oculto **fica como está de propósito**: a tela do jogador não sabe do oculto, e desviar o token o revelaria. Rolagem salva já tinha edição: o botão agora se chama *Editar rolagens*.
  - **Primeira sessão, salvar e cenas: feito** (2026-12-26). `saveAndTell` (`client/src/commands.ts`) salva pelo painel, pelo topo (`SaveButton`) e pela busca; no app do mestre o "Salvar como" do sistema não conta o nome escolhido, então o aviso sai sem ele. Rascunhos em `client/src/formDraft.ts` (sessionStorage, só nesta aba; avatar, fases e ataques não entram). Palavras-chave da busca: campo `words` das fichas de `commandList.ts`. A "vila" é o tamanho *Pequeno* da *Cidade*, agora com esse nome.
  - **Mapa e ambiente: feito** (2026-12-26). Tocha do mapa apagada: `out` em `MapTorch` e ação `maptorch:light`. Contorno das paredes sobre a névoa, só para o mestre: `GmWallGuide.tsx`. Porta com um clique: `openingAt.ts`. Cidade que leva a uma cena: `sceneId` em `WorldPlace`, tirado para o jogador em `view.ts`. Sem imagem, os desenhos acompanham o grid (`moveDrawings`). **Ficaram como decisão, só com aviso mais claro:** a rolagem do mestre nascer oculta e o *Desfazer* seguir a ferramenta aberta. **A água quase preta da caverna foi aprovada no B-35:** a cena não mudou; a prévia do gerador passou a mostrar a cor certa.
  - **Desempenho medido** (2026-12-26, build, notebook, contra a `master`): p95 igual nos 9 cenários da cena pesada e nos 6 repetidos com 584 paredes. Só o arraste rápido com as 584 paredes, repetido, teve uns 2 quadros lentos a mais em 179, dentro da variação entre rodadas. `docs/desempenho/2026-12-26-b84.json`.
  - **Ordem sugerida** (a decidir pelo dono; cada linha cabe numa sessão)
    1. Perda de dados: ficha, magia e diário sobrescritos (mesma origem), anotação excluída com texto aberto, avisos de *Limpar campo* e de apagar cena, janelas que fecham sem perguntar (ficha e baú).
    2. Sigilo: **feito**.
    3. Curtos e de causa certa: *Cancelar* que move o grupo, resultado do baú ilegível, *Cancelar* sem tradução, vírgula nos números, idioma do painel *Dados*.
    4. Combate: pedido de rolagem, virada da rodada, duração antes do combate, inimigos abatidos, bônus que sobra.
    5. Cenas e mapa: enquadrar ao abrir, *Levar o grupo* na cena gerada, *Colocar no mapa*, Delete em *Objetos*, *Apagar todas*.
    6. O resto, e os fluxos confusos junto com a B-71.
  - **Bugs graves** (perda de dados ou jogador vendo o que não pode)
    - [x] A porta secreta aparece para o jogador como um buraco na parede (mapa 1); chove dentro da casa e a luz sai pelo buraco por cima da névoa (ambiente).
    - [x] Duas pessoas editando a mesma ficha ou magia: quem salva por último apaga o que o outro salvou, sem aviso (fichas 1).
    - [x] O cabeçalho do log diz ao jogador o nome do inimigo que ele não vê, na vez dele (ambiente 1).
    - [x] Ao trocar de cena, o jogador vê o terreno sem névoa por um instante (ambiente 2). Medido: uns 50 ms em 3 de 3 trocas na mesma máquina; em rede lenta, o atraso da rede.
    - [x] Diário aberto em duas abas: a última a salvar apaga o texto da outra, sem aviso (salvar 2).
    - [x] Anotação excluída numa aba leva junto o texto não salvo da outra (salvar 3).
    - [x] *Limpar campo* apaga também paredes, névoa, clima, efeitos e baús, que o aviso não cita, e não tem volta; a limpeza é de propósito, o errado é o aviso (salvar 5).
  - **Bugs que atrapalham**
    - [x] *Apagar todas* em *Paredes* e *Tochas* não avisa que não tem volta, e o *Desfazer* fica aceso sem efeito (mapa 2).
    - [x] Delete na ferramenta *Objetos*, sem objeto escolhido, remove o token selecionado antes (mapa 3).
    - [x] *Ajustar* não enquadra cena feita só com o grid: já está em [pendencias.md](pendencias.md), sobe de prioridade (mapa).
    - [x] Trocar de cena não enquadra a cena nova, e o jogador nunca é enquadrado (gerados 3).
    - [x] Cidade com nome comprido (27 letras ou mais) fica sem nome no mapa do mundo (gerados 1).
    - [x] Arrastar a mesa selecionada leva a louça que está em cima (gerados 2).
    - [x] Fechar a ficha com algo não salvo descarta sem avisar; um clique fora basta (fichas 3).
    - [x] Invocação com duração feita antes do combate perde uma rodada ao iniciar; pelo código, vale também para efeitos e condições (fichas 2). → é regra da SPEC (E15); foi para as regras a decidir.
    - [x] Efeito com o centro fora da visão some inteiro para o jogador, mesmo sendo dele e com a borda à vista (ambiente 3).
    - [x] O jogador desliga o próprio efeito e não consegue religar: ele some da lista (jogador 1).
    - [x] *Colocar no mapa* usa o centro da vista e pode pôr o personagem fora das paredes (jogador 2).
    - [x] Esc com uma lista aberta fecha *Fixar como efeito* e apaga a área (jogador 3).
    - [x] O cone sai do token selecionado, até de um inimigo, e a tela diz que sai de onde se clica (jogador 4).
    - [x] Excluir um personagem não avisa a dona nem vai para o log (jogador 5).
    - [x] A janela do baú fecha e descarta o item digitado, sem perguntar (salvar 4).
    - [x] No navegador, cancelar o "salvar como" ainda mostra "Sessão salva" e apaga o "Não salvo"; visto só no código (salvar, dúvida).
    - [x] O aviso de apagar cena não diz que não tem volta, nem cita NPCs, efeitos e clima (salvar 6).
    - [x] *Cancelar* a chegada do grupo não cancela: o clique atravessa o botão e leva o grupo para lá; no celular, pelo código, o *Cancelar* de colocar token também (sessão inteira 1).
    - [x] Cena gerada abre para todos na hora e sem névoa: os jogadores veem a planta inteira até o mestre agir, e não há como criar sem abrir (gerados, fluxo 3; sessão inteira 2).
    - [x] Botões mudam de lugar quando outra pessoa age, e o clique cai em outra coisa, como a lixeira do vizinho (sessão inteira 3).
    - [x] *Levar o grupo ao abrir* não vale para a cena recém-gerada, e se desmarca ao sair de *Preparar* (sessão inteira 4).
    - [x] *Rolar mobs em campo* dá iniciativa a inimigo abatido (sessão inteira 5).
    - [x] O resultado do baú é ilegível: texto escuro em fundo escuro (sessão inteira 6).
    - [x] O bônus de ataque sobra de uma criatura para outra, até na luta seguinte (sessão inteira 7).
    - [x] O jogador da vez não recebe o *Pedir rolagem*, e a rolagem dele não conta (combate 1).
    - [x] Remover ou ocultar o último da ordem, na vez dele, não vira a rodada; quem recebe a vez não desconta a condição (combate 2).
    - [x] A vírgula some nos campos numéricos: `7,5` de dano tira 75 (combate 3).
    - [x] Recarregar no meio de um tutorial prende a mesa na cena "Tutorial" e deixa cena e "Herói" sobrando (primeira sessão 1).
    - [x] *Pôr no mapa* do catálogo só manda para a lista *Mobs* (primeira sessão 2).
    - [x] Trocar o idioma deixa o painel *Dados* no idioma antigo até recarregar (primeira sessão 3).
    - [x] *Pedir rolagem* a todos espera quem está offline e não fecha (primeira sessão 4).
    - [x] Mudar as rolagens fora de combate não avisa a mesa, embora a tela diga que avisa (primeira sessão 5).
    - [x] O chat apaga o que se digita enquanto a mensagem anterior ainda vai (primeira sessão 6).
  - **Bugs de detalhe**
    - [x] Desfazer a remoção de quem estava na vez não devolve a vez (combate 4).
    - [x] A dica do botão cobre o menu que ele abriu: *Mais*, *Névoa*, *Preparar/Jogar* e o idioma da tela de entrada (combate 5, primeira sessão 10, sessão inteira 9).
    - [x] O segundo ataque com a mesma arma sai sem nome no log (combate 6).
    - [x] Janela de atalhos com barra de rolagem horizontal, em 1280 × 960 e 1280 × 800 (combate 7, primeira sessão 11).
    - [x] No primeiro acesso, o aviso *Primeira vez?* cobre a mensagem de como começar (achado ao preparar o piloto).
    - [x] A carta que o mestre mostrou, já fechada, reabre a cada recarga (primeira sessão 7).
    - [x] *Cancelar* sem tradução em todas as confirmações (primeira sessão 8).
    - [x] Palavra comprida vaza do chat, e texto acima de 500 caracteres é cortado sem aviso (primeira sessão 9).
    - [x] O piso de tábuas some no zoom mínimo (mapa 4).
    - [x] Cenas geradas com móveis empilhados ou em cima da parede (gerados 4).
    - [x] O descanso longo promete "todos os recursos de volta", e o que não volta sozinho continua gasto (fichas 4).
    - [x] O acerto da magia na ficha diz que rola, mas não é botão (fichas 5).
    - [x] Fórmula errada no campo *Cura* dá erro de *Dano* (fichas 6).
    - [x] "anda com ?" entrega que há alguém escondido, e fica depois que ele é removido (ambiente 4).
    - [x] Esc não fecha a ferramenta *Névoa* depois de clicar em *Visão dos personagens* (ambiente 5).
    - [x] Clique duplo em *Invocar* ou *Rolar e aplicar*: o segundo clique cai em outro botão, até no de excluir (jogador 6).
    - [x] Clique duplo na reação e na iniciativa mostra erro vermelho mesmo tendo dado certo (jogador 7).
    - [x] Ctrl+K oferece *Abrir a ficha* de quem não se pode abrir, e nada acontece (jogador 8).
    - [x] O cartão da rolagem secreta não diz "secreta" na tela do mestre (jogador 9).
    - [x] O gerador sugere nome de cena que já existe (salvar 7).
    - [x] Moedas divididas igual mostram um dado que não decidiu nada (sessão inteira 9).
    - [x] O texto do baú manda à aba *Mesa*, mas em *Jogar* as tabelas ficam em *Cena* (sessão inteira 9).
    - [x] O diário vazio diz "Nada encontrado." (sessão inteira 9).
  - **Fluxos confusos** (alimentam a B-71)
    - [x] Escolher a arma na lista já rola o ataque, antes de mirar (combate, fluxo 1).
    - [x] Aplicar uma cura rolada: o botão fica no log, fora da tela; com poção é igual, e ao curar um amigo ninguém avisa que falta aplicar (combate, fluxo 2; fichas, fluxo 1; jogador, fluxo 1).
    - [x] *Rolar como* segue o selecionado, não quem está na vez; é decisão da SPEC, mas confundiu (combate, fluxo 3).
    - [x] O jogador não percebe que foi atacado, porque a rolagem do mestre nasce oculta; é decisão da SPEC (combate, fluxo 4).
    - [x] Convidar sem endereço detectado: só há o link **de mestre** para copiar, e o tutorial empurra a mandá-lo (primeira sessão, fluxo 2).
    - [x] Mestre achar como convidar: fica em *Preparar* > *Mesa*, no fim da coluna (primeira sessão, fluxo 1).
    - [x] Chat escondido no fim do painel *Dados*, e mensagem para todos chega sem aviso (primeira sessão, fluxo 3).
    - [x] Duas pessoas com o mesmo nome ficam idênticas na lista (primeira sessão, fluxo 4).
    - [x] O tutorial escurece o que pede para usar (primeira sessão, fluxo 5).
    - [x] Tutorial do mestre leva os jogadores para outra cena, sem explicar (primeira sessão, fluxo 6).
    - [x] *Desfazer*: Ctrl+Z muda de sentido conforme a ferramenta aberta, zera ao trocar de cena e não há refazer; são decisões, mas nada avisa (mapa, fluxos 1 e 2).
    - [x] A seta não acompanha o tamanho do grid em cena sem imagem (mapa, fluxo 3).
    - [x] Criar cena e começar a usá-la leva 6 cliques; a cena nova não abre sozinha (mapa, fluxo 4).
    - [x] Clicar numa porta trancada não dá resposta nenhuma ao jogador (mapa, fluxo 5).
    - [x] *Água* troca *Retângulo* por pincel sem avisar, e *Porta* ignora o clique simples (mapa, fluxos 6 e 7).
    - [x] Achar o gerador de cena: é uma varinha sem texto no fim da barra (gerados, fluxo 1).
    - [x] Cidade do mundo não tem *Leva à cena*, só o marcador (gerados, fluxo 4).
    - [x] O resultado de uma rolagem feita pela ficha aparece atrás dela, escurecido (fichas, fluxo 2).
    - [x] Recurso e rolagem salva não têm edição: é apagar e criar de novo (fichas, fluxo 3).
    - [x] Trocar personagens entre dois jogadores não dá direto; a opção só aparece bloqueada (fichas, fluxo 4).
    - [x] *+ Mobs* em *Preparar* não dá retorno: a lista fica em *Jogar* (fichas, fluxo 5).
    - [x] Chefes iguais ficam sem número na fase 2, e *Colocar no mapa* pode empilhar alguém sobre um oculto (fichas, fluxo 6).
    - [x] Portas e paredes quase somem para o mestre sob a névoa e à noite; a saída é desligá-la, e os jogadores veem o mapa (ambiente, fluxo 1).
    - [x] *Apagar* a tocha do mapa exclui o objeto, e ela não tem como reacender; no personagem só apaga a chama (ambiente, fluxo 2).
    - [x] Mover um efeito fixado só pela alça do centro (ambiente, fluxo 3).
    - [x] *Revelar o mapa* desativado na cena gerada (ambiente, fluxo 4).
    - [x] A pílula *Chuva* do relógio liga o som para a mesa, mas parece só informar (ambiente, fluxo 5).
    - [x] *Ver como jogador* fica no fim da aba *Cena*, longe da névoa (ambiente, fluxo 6).
    - [x] Mirar e atacar no celular: 7 toques, sem mostrar no mapa quem virou alvo (jogador, fluxo 2).
    - [x] Tentar andar fora da vez não dá explicação: o arrasto só move o mapa (jogador, fluxo 3).
    - [x] O log fica no fim da coluna, abaixo dos dados (jogador, fluxo 4).
    - [x] Invocações: um dado de iniciativa por criatura, sem *rolar todos* (jogador, fluxo 5).
    - [x] No celular, o nome de quem está na vez é cortado pelos ícones (jogador, fluxo 6).
    - [x] *Salvar* e o selo "Não salvo" só existem em *Preparar* > *Mesa*; jogando, nada lembra (salvar, fluxo 1).
    - [x] Ao recarregar, o personagem do jogador não volta selecionado, e mira e bônus somem (salvar, fluxo 4).
    - [x] Limpar os corpos: dois cliques por corpo, e a busca não acha "corpo" nem "abatido" (sessão inteira, fluxo 1).
    - [x] Gerar ou abrir cena no meio do jogo: procura-se em *Jogar* > *Cena*, mas fica em *Preparar* (sessão inteira, fluxo 3).
    - [x] Não há tipo "Vila" no gerador; é "Cidade pequena" (sessão inteira, fluxo 4).
  - **Melhorias**
    - [x] Pular inimigo abatido na ordem da iniciativa e remover todos os abatidos de uma vez (combate, sessão inteira).
    - [x] *Aplicar* também para dano com alvo, como já existe na cura (combate, sessão inteira).
    - [x] Desfazer a última mudança de vida (combate).
    - [x] Pedido de rolagem mais visível para o jogador (combate).
    - [x] Cores iniciais diferentes para cada personagem (combate, primeira sessão, jogador, sessão inteira).
    - [x] Avisar quando o app corrige um valor digitado (combate).
    - [x] Mostrar o ataque no cartão do bestiário (combate).
    - [x] Ctrl+K achar "chat", "sussurro", "idioma" e "regras" (primeira sessão).
    - [x] Oferecer a trilha seguinte ao terminar *Criar o personagem* (primeira sessão).
    - [x] Textos: "1 foram para a lista Mobs"; "use só o grid" e "Aguardando o mestre montar o campo" com a cena já pronta; "regras da mesa" na dica do jogador; "offline" quando o mestre sai (primeira sessão, mapa, gerados).
    - [x] Lista de cenas: tirar o "sem mapa" das feitas à mão, mostrar sempre renomear e apagar e dar mais espaço ao nome (mapa, gerados).
    - [x] Água da caverna mais legível; aviso de carregamento na prévia do mundo (gerados).
    - [x] Ficha: lembrar a última aba, mostrar a duração da invocação inteira e a descrição ao dono em *Selecionado* (fichas).
    - [x] Avisos: excluir personagem citar a criatura invocada; pôr o dono quando há nomes iguais; tirar "ocultar" da dica do jogador (fichas).
    - [x] Trazer *Selecionado* à vista ao clicar num token; marcar no bestiário quem tem fases (fichas).
    - [x] Cor padrão das setas mais visível; dizer o limite de *Quantidade* ao invocar; um nome só para *Desenho* e *Setas* (jogador).
    - [x] Lembrar ao criar o personagem que os ataques ficam na ficha; marcar no chat que escolher alguém é sussurro (jogador).
    - [x] Salvar: dizer o nome do arquivo, manter "Salvo às" depois de recarregar e citar no texto diário, névoa e outras cenas (salvar).
    - [x] Guardar rascunho do diário e do formulário de personagem ao recarregar (salvar).
    - [x] Ao encerrar a luta, mostrar o que continua ativo: condições, concentração, efeitos e invocações (sessão inteira).
    - [x] Montar o baú a partir dos inimigos derrotados (sessão inteira).
    - [x] Avisar que trocar o tipo de grid não tem volta, e usar a mesma cor nos botões que apagam (mapa).
    - [x] Miniaturas de móveis escuros mais claras; botões da janela do baú parados no lugar (mapa).
  - **Regras decididas pelo dono** (2026-12-26): 7 mudaram, 8 ficam como estão
    - [x] Voltar o turno e avançar de novo deve descontar a condição outra vez? Hoje desconta. **Mudou:** não desconta de novo (`store.rewound`).
    - [x] Condição com duração deve continuar depois de encerrar o combate? Hoje continua. **Fica como está.**
    - [x] O mestre deve poder tirar da lista *Na sessão* quem já saiu? Hoje não há como. **Mudou:** sim (`player:remove`).
    - [x] A tela deve avisar os jogadores de que o mestre lê os sussurros entre eles? **Mudou:** sim, embaixo do campo, só no sussurro a outro jogador.
    - [x] Cidade e nome novos no mundo devem nascer *Só eu*, como o marcador? Hoje nascem visíveis a todos (gerados). **Mudou:** sim, repetindo a última escolha de cada lista.
    - [x] Duração posta antes do combate deve contar a primeira rodada inteira? Hoje a primeira vez já desconta uma (fichas). **Fica como está.**
    - [x] O descanso longo deve tirar a condição *Concentração*? Hoje não tira (fichas). **Mudou:** sim, com os efeitos e conjurados que dependiam dela.
    - [x] O jogador pode transformar, e com isso controlar e remover, um efeito do mestre? Hoje pode; a SPEC diz que qualquer um transforma (ambiente). **Mudou:** transforma, mas o efeito continua do mestre.
    - [x] Área apontada pelo mestre sobre a névoa deve aparecer ao jogador? Hoje aparece (ambiente). **Fica como está.**
    - [x] Rolagem aberta do mestre como inimigo não visto deve mostrar o nome dele? Hoje mostra, sem avisar (ambiente, jogador). **Mudou:** não; o mestre vê a marca *nome só para você* (`LogEntry.unseen`).
    - [x] Com as regras "só na sua vez", mudar a altura e desligar o próprio efeito devem ser barrados? Hoje não são (jogador). **Fica como está.**
    - [x] O dado de iniciativa deve rolar com as rolagens travadas? Hoje rola (jogador). **Fica como está.**
    - [x] Os jogadores devem ver o número da iniciativa dos inimigos? Hoje veem (jogador). **Fica como está.**
    - [x] A concentração deve acabar quando a pessoa muda de cena e o efeito fica na outra? Hoje continua (sessão inteira). **Fica como está.**
    - [x] A água da caverna deve clarear? Hoje é quase preta, como aprovado no B-35 (gerados). **Fica como está.**

## Ideias

(soltas, sem decisão; sobem para a *Fila* quando o dono decidir)

- **Sombra pela luz das tochas decidida por direção** (do B-08): hoje a marcha no mapa de alturas liga por tocha inteira quando há objeto ou token ao alcance; decidindo por intervalo de ângulo e distância visto da tocha, o pixel fora de todos os intervalos pula a marcha. No PC de mesa o mapa das tochas custa 8,3 ms na cena pesada; ganho estimado de ~4 ms nessa cena (~8% do desenho), só em cena noturna com tochas perto de objetos.
