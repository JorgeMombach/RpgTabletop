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

**Próxima versão: 2.26**, depois da 2.25.0, fechada em 2026-12-29 (itens em [historico/backlog-2.25.md](historico/backlog-2.25.md)). Já pronto para ela: o B-98 ([historico/backlog-2.26.md](historico/backlog-2.26.md)). Entram também os andares (B-88), em andamento. Entram nela as correções que saírem do teste do dono na 2.25, na 2.24, na 2.23 e na 2.22 ([testes/2.25.md](testes/2.25.md), [testes/2.24.md](testes/2.24.md), [testes/2.23.md](testes/2.23.md), [testes/2.22.md](testes/2.22.md)), com o celular no iPhone entre elas, e os casos da B-71 (menus mais simples) que ele for trazendo. A B-73 (salvamento automático) espera o instalador (B-03). **A ordem no arquivo é a prioridade**, não o número.

### B-71 — Experiência de uso: menus mais simples (G) · em andamento, contínuo (caso a caso, conforme o dono encontra; não fecha com uma versão)
- **Por quê (dono, 2026-12-22):** "nossa UI tá muito legal, mas a UX nem tanto: os menus seguem confusos e muito complexos". O visual fica; o que muda é achar e entender as coisas.
- **De onde parte:** o B-32 (2.18) já levantou os fluxos e fez os modos *Preparar* e *Jogar*, a busca Ctrl+K, as linhas limpas e o relógio único ([design/fluxos.md](design/fluxos.md)). O dono recusou a barra flutuante no clique do token e a barra de ação do personagem: não propor de novo sem motivo novo.
- **Como anda (dono, 2026-12-27):** feito aos poucos, ao longo do tempo, conforme aparece um fluxo para arrumar. Cada caso é um ajuste próprio: ver o caminho de hoje na tela, propor (o pequeno vai direto; o maior, com opções para o dono escolher), fazer e anotar na lista de *Casos*. Quem procura o próximo item da fila pula este, a não ser que haja caso aberto aqui.
- **Pronto quando (cada caso):** caminho mais curto ou mais claro no app, com antes e depois aprovados pelo dono. O item só fecha quando ele disser.
- **Testes:** em tela (mestre, jogador, celular e tamanho mínimo, antes e depois); `server/test/command-palette.test.ts` se mudar comando; tutoriais (B-34) conferidos, porque apontam para botões da tela.
- **Onde mexer:** `client/src/components/` (`GmTabs.tsx`, `gmLayout.ts`, `BuildPanel.tsx`, `SelectedPanel.tsx`, `DicePanel.tsx`, `Settings.tsx`), menus do mapa em `client/src/map/`; skill `interface`.
- **Notas:** 2026-12-26: o dono não lembra dos casos ("são muitos fluxos, esqueci de anotar"); um amigo também achou complexo, sem dizer onde, e os tutoriais ajudaram só um pouco. Não esperar uma lista dele: levantar os casos observando alguém usar.
- **Casos resolvidos na 2.23.0:**
  - *Mapa do mundo* sem mapa abria uma janela enorme e vazia: agora abre pequena.
  - Pedras de rua no *Piso*, que abre em *Cômodo* e pede parede: foram para o *Terreno*, com pincel ([design/pisos.md](design/pisos.md)).
  - *Moldura* escondida entre as peças e sem explicação: aparece no mapa vazio, no *+ Cena* e no topo do *Construir* ([design/moldura.md](design/moldura.md)).
- **Casos abertos:** nenhum; o dono segue testando.

### B-88 — Andares na mesma cena (GG) · em andamento (`feat/ajustes-2.26`, as 5 fases feitas; sai na 2.26)
- **Por quê (brainstorm com o dono, 2026-12-27):** taverna com térreo e porão, torre, navio com convés inferior. Hoje cada andar é outra cena, e o grupo não pode se dividir; as escadas e os alçapões são só desenho. É o destaque do Foundry 14 (*Scene Levels*).
- **Decidido (dono, 2026-12-27):** o grupo pode se dividir, e cada um vê só o andar do próprio personagem; nada aparece do andar de baixo; o jogador usa sozinho as escadas que o mestre liberou. Desenho em [design/andares.md](design/andares.md), em 5 fases; estrutura no [ADR-30](adr/ADR-30-andares-dentro-da-cena.md).
- **Pronto quando:** dois personagens lutam no porão e dois no salão, no mesmo combate, cada jogador vendo só o seu andar; o jogador desce por uma escada liberada; uma sessão antiga abre igual.
- **Testes:** os do desenho (*Testes* e *Segredo*); em tela, mestre, jogador, celular e telão; desempenho obrigatório (skill `desempenho`).
- **Onde mexer:** `shared/src/types.ts` (`SceneContent`, `Scene`, `StoredScene`), `server/src/view.ts`, `sight.ts`, `app.ts` (envios do chão e da imagem), `session-file.ts`, `server/src/actions/`, `client/src/map/`.
- **Notas:** 2026-12-27: desenho e ADR escritos, sem código. O dono confirmou as escolhas em 2026-12-29. 2026-12-29: desenho conferido no código da 2.25 e fases divididas em tarefas; saem na 2.26 (dono). **Fase 1 feita:** todo acesso ao mapa passa por `storeyOf`; a cena guarda `storeys` (um andar só, por ora) e quem está no mapa tem `storeyId`. Sessão da 2.25 comparada campo a campo, igual. Envio, desempenho e QA iguais aos de antes ([relatório](testes/qa/2026-12-29-sessao-inteira.md)). **Fase 2, tarefa 1 feita** (servidor, sem botão): o mestre monta os andares (`actions/storeys.ts`) e cada pessoa recebe o seu; testes em `storeys.test.ts`. **Tarefa 2 feita** (segredo): imagem, chão, régua, área, ping, animação e número de vida só vão a quem vê o andar (`storeyCast.ts`); `storey-secrets.test.ts` procura um segredo de cada tipo em tudo o que chega ao jogador e ao telão. **Tarefa 3 feita** (trocar de andar): *Levar* e escadas (`actions/storeyMoves.ts`, `storey-moves.test.ts`). **Tarefa 4 feita, fase 2 completa:** o telão escolhe o andar (`screenStorey.ts`), o *Desfazer* do mapa volta ao andar de cada passo (`undoSteps.ts` na tela, `actorOf` em `actions/apply.ts`) e o cartão de zona chega de outro andar; testes em `storey-combat.test.ts`. A conta do telão custa 6 a 35 µs por envio, com 64 criaturas. **Fase 3, tarefa 1:** página de teste pronta ([andares-teste.html](design/andares-teste.html)), com três seletores e três contornos; escolhidos o prédio no canto e o fantasma de força média. **Fase 3, tarefa 2 feita:** seletor, lugar fechado e contorno na tela do mestre (`client/src/map/storeys/`), com testes em `storey-list.test.ts` e `storeys.test.ts`. **Fase 3, tarefa 3 feita, fase 3 completa:** *Levar ao andar…* (`storeys/StoreySubmenu.tsx`) e destino da escada (`stair/StairDestination.tsx`, `stairArrival.ts`); a escada de volta se acha por `stairBack` em `storey.ts`. **Próximo:** fase 4, tarefa 1 (botão da escada para o jogador: até lá, liberar não muda nada na tela dele). Armadilha: `battle.map.grid` vem vazio no mapa quadrado. **Tarefa 3 feita** (servidor, sem botão): *Levar* (`group:storey`) e escada ligada e liberada (`stair:link`, `stair:linkBack`, `stair:use`); testes em `storey-moves.test.ts`. Armadilha: no código, `floors` já é o *Piso*; o andar se chama `storey`.
  - 2026-12-29, **fase 4, tarefa 1 feita:** botão da escada do jogador (`map/stair/StairCard.tsx`), o mesmo no menu do token e no Ctrl+K, e o andar dos colegas nas listas (`components/StoreyTag.tsx`); a regra está em `storeyList.ts`, com teste em `storey-list.test.ts`.
  - 2026-12-29, **fase 4, tarefa 2 feita, fase 4 completa:** quem tem o personagem num andar e o invocado em outro alterna (`map/storeys/StoreySwitch.tsx`, regra `ownRows` em `storeyList.ts`); o telão corta a câmera entre andares e diz o nome do que mostra (`bigscreen/ScreenStorey.tsx`, `useAutoCamera.ts`); *Ver como jogador* diz o andar. Nada mudou no servidor.
  - 2026-12-29, **fase 5 feita, item completo:** o *Olhem aqui* diz ao mestre quantos não viram (`playersAway` em `storeyCast.ts`); passo dos andares no tutorial; o primeiro andar ganha nome no idioma do mestre (`translateFirst` em `storeyActions.ts`). Medição no build com cinco andares pesados: p95 de 16,9 ms, igual a um andar só, e trocar de andar é mais rápido que trocar de cena ([medição](desempenho/2026-12-29-b88-andares.json)). QA com o grupo dividido: 7 bugs, todos corrigidos ([relatório](testes/qa/2026-12-29-andares.md)); as sobras estão no B-103.

### B-99 — Catálogos dizem de que sistema são (P) · parte 1 feita (v2.25.0); parte 2 em espera (segundo sistema)
- **Por quê (dono, 2026-12-28):** o catálogo de magias é todo de D&D (classes, níveis, escolas), mas a tela não diz isso, nem que usar é opcional. O app não é só para D&D: um dia pode ter magias e inimigos de outros sistemas, e eles não devem ficar misturados.
- **De qual D&D:** 5e de 2014. Os dois catálogos (monstros e magias) vêm do SRD 5.1; o 5.5e (2024) é o SRD 5.2, que o app não tem.
- **Parte 1 (agora):**
  - a janela *Catálogo de magias* e a aba *Catálogo* do bestiário dizem o sistema e a edição (D&D 5e, SRD 5.1), à vista e não só numa dica;
  - um texto curto diz que é opcional: serve de atalho, e dá para escrever a própria magia ou o próprio monstro, de qualquer sistema.
- **Parte 2 (só quando houver um segundo sistema):** cada catálogo fica separado por sistema, com escolha ou filtro; classes, níveis e escolas são do sistema escolhido, não gerais.
- **Pronto quando (parte 1):** quem abre qualquer um dos dois catálogos sabe de que sistema e edição ele é e que não precisa usá-lo, em pt-BR, en e es, também no celular.
- **Testes:** em tela, mestre e jogador, computador e celular (375 px), nos três idiomas, com antes e depois. A parte 2 ganha testes quando for desenhada.
- **Onde mexer:** `client/src/components/SpellCatalogWindow.tsx` e `CatalogTab.tsx`, textos em `client/src/i18n/`; [design/catalogo-magias.md](design/catalogo-magias.md) e [design/catalogo-srd.md](design/catalogo-srd.md). Parte 2: `shared/src/catalog.ts` e `server/src/catalog/`.
- **Notas:** os monstros já vêm em coleções com nome (`CatalogCollection`), que hoje só aparece ao lado da contagem; as magias são uma lista única (`catalog:spells`), sem coleção. O id já traz a origem (`srd:fireball`).
  - 2026-12-28, parte 1: o texto do SRD 5.1 só autoriza "compatible with fifth edition" ou "5E compatible", então a tela diz *Compatível com 5E · SRD 5.1 (2014)*, sem "D&D" ([design/catalogo-srd.md](design/catalogo-srd.md), parte 6). O sistema fica no cabeçalho da janela de magias e no topo da aba *Catálogo*; o "opcional" aponta para *+ Magia* e *Meus modelos*. O nome da coleção saiu do lado da contagem, porque repetia.
  - Para a parte 2: `catalog.system` é um texto fixo, igual para os dois catálogos; com um segundo sistema, ele passa a vir da coleção.

### B-102 — Sobras do QA da sessão inteira (M) · ideia (o dono escolhe o que entra)
- **Por quê:** o QA de fechamento da fase 1 dos andares achou um bug antigo e atritos de uso ([relatório](testes/qa/2026-12-29-sessao-inteira.md)). Nenhum vem dos andares.
- **Bug:** *Pôr no mapa* do catálogo, aberto pelo *+* do painel *Mobs*, cria os mobs e não pede onde pôr. No painel *Bestiário* já funciona, desde a 2.22.
- **Fluxos que mais atrapalharam:** no painel *Dados*, Enter rola a cura como dano; a masmorra coberta fica no breu até ligar *Visão dos personagens*; o jogador caído não é avisado do teste contra a morte; a arma do baú não aparece em *Ataques* sem *Empunhar*.
- **Pronto quando:** os itens escolhidos resolvidos, com foto de antes e depois.
- **Testes:** em tela, mestre e jogador; o bug, pelos dois caminhos do catálogo.
- **Onde mexer:** `client/src/components/BestiaryPanel.tsx` (`BestiaryModal`) para o bug; os outros, conforme a escolha.
- **Notas:** —

### B-103 — Sobras do QA dos andares (M) · ideia (o dono escolhe o que entra)
- **Por quê:** o QA com o grupo dividido ([relatório](testes/qa/2026-12-29-andares.md)) fechou sem trava nem vazamento, e os 7 bugs já foram corrigidos. Sobraram caminhos longos ou pouco claros.
- **Para escolher:**
  - **Fazer um porão:** *Criar embaixo* no menu do andar, contorno do andar de cima para alinhar, e o mestre enxergar melhor num *Lugar fechado* enquanto desenha. É o maior dos achados. **Aprovado pelo dono (2026-12-29)**, fase 6 em [design/andares.md](design/andares.md): as duas tarefas feitas (criar embaixo e contorno do vizinho; claridade enquanto constrói). Falta o dono testar.
  - **Seguir a vez entre andares:** clicar em alguém de outro andar, na lista ou na iniciativa, leva ao andar dele; *Câmera segue a vez* diz que troca de andar.
  - **Avisos:** o jogador saber que o mestre o levou a outro andar; o *Olhem aqui* dizer quem não viu; apagar um andar avisar das escadas que levam a ele.
  - **Escada para quem joga:** clicar nela de longe diz que é preciso pisar.
  - **Andares com o mesmo nome:** diferenciar em *Levar ao andar…* e no Ctrl+K.
- **Pronto quando:** a definir com o que o dono escolher.
- **Testes:** os da escolha; repetir o circuito `andares` do QA.
- **Onde mexer:** `client/src/map/storeys/`, `client/src/map/stair/`, `server/src/storeyCast.ts`.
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

## Ideias

(soltas, sem decisão; sobem para a *Fila* quando o dono decidir)

- **Sombra pela luz das tochas decidida por direção** (do B-08): hoje a marcha no mapa de alturas liga por tocha inteira quando há objeto ou token ao alcance; decidindo por intervalo de ângulo e distância visto da tocha, o pixel fora de todos os intervalos pula a marcha. No PC de mesa o mapa das tochas custa 8,3 ms na cena pesada; ganho estimado de ~4 ms nessa cena (~8% do desenho), só em cena noturna com tochas perto de objetos.
