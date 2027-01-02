# Backlog

A fila do que fazer. Uma sessão de agente (ou uma pessoa) pega **o primeiro item "pronto para fazer"** de cima para baixo, faz numa branch própria, a partir da `develop` ([git-flow.md](git-flow.md)), e, ao parar, atualiza o item. Itens feitos saem daqui no fechamento da versão (o histórico até a 2.16 está em [historico/backlog-ate-2.16.md](historico/backlog-ate-2.16.md); os da 2.17, em [historico/backlog-2.17.md](historico/backlog-2.17.md)); o que o usuário percebe vai para o CHANGELOG.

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

**Próxima versão: 0.30.0** (ou 0.29.1, se só tiver correções), com itens a escolher pelo dono, depois da 0.29.0, fechada em 2027-01-01 com as fases 1 a 5 do B-03. Entram nela as correções que saírem do teste do dono na 0.29, na 2.28, na 2.27, na 2.26, na 2.25, na 2.24, na 2.23 e na 2.22 ([testes/0.29.md](testes/0.29.md), [testes/2.28.md](testes/2.28.md), [testes/2.27.md](testes/2.27.md), [testes/2.26.md](testes/2.26.md), [testes/2.25.md](testes/2.25.md), [testes/2.24.md](testes/2.24.md), [testes/2.23.md](testes/2.23.md), [testes/2.22.md](testes/2.22.md)), com o celular no iPhone entre elas, e os casos da B-71 (menus mais simples) que ele for trazendo. Já feitos para ela: o instalador de produção (B-03, fase 6), o salvamento automático (B-73) e a sessão grande (B-109). **A ordem no arquivo é a prioridade**, não o número.

### B-03 — Instalador, aviso de versão nova e repositório público (G) · feito, na `feat/instalador-passo-a-passo` (fases 1 a 5 na v0.29.0; passo a passo e fase 6 saem na próxima versão)
- **Por quê (dono, 2026-12-31):** saber quando há versão nova e atualizar sem baixar tudo à mão, abrir mais rápido e poder fechar o repositório do código sem deixar ninguém sem download.
- **Fases** (todas na mesma branch, a pedido do dono; detalhes e *Pronto quando* em [design/instalador.md](design/instalador.md)):
  1. Compactar o servidor no build (P). **Feita.**
  2. Configurações do mestre em arquivo próprio (P). **Feita.**
  3. Repositório público com os apps e o README de uso (M). **Feita**; roda de verdade pela primeira vez na 0.29.0.
  4. Aviso de versão nova nos três sistemas (M). **Feita.**
  5. Instalador DEV para Windows, em fluxo próprio (M). **Feito**; rodou no GitHub. O dono pediu, em 2027-01-02, telas de instalação com escolha da pasta: **feitas**, aceitas em 2027-01-02.
  6. Instalador de produção (P). **Feito**: sai com os três executáveis no CD prod.
- **Decidido:** sem certificado pago; instalador só no Windows; o portátil continua e só avisa, com link; o CI/CD de hoje não muda.
- **Pronto quando:** o mestre no Windows atualiza de uma versão para outra pelo próprio app, e os outros são avisados.
- **Testes:** os de cada fase; no fim, atualizar de verdade entre duas versões, com mesa aberta e com a internet caindo.
- **Onde mexer:** `scripts/build.mjs`, `scripts/package.mjs`, `desktop/`, `client/src/sessionFile.ts`, `.github/workflows/` (só arquivos novos); skill `publicar-versao`; [ADR-18](adr/ADR-18-app-do-mestre-com-electron.md) e [ADR-31](adr/ADR-31-git-flow-e-cd-por-ambiente.md). A fase 3 pede ADR novo.
- **Notas:** **fase 6** (2027-01-02): `instalador.yml` reaproveitado por `prod.yml` e `instalador-dev.yml`; o app de produção procura em `releases/latest/download`. Falta ver rodar no GitHub, na 0.30.0, e a primeira atualização de produção, na versão seguinte a ela. **Passo a passo** (2027-01-02): `desktop/instalador.nsh` e `listInstalledParts` em `scripts/package.mjs`. Ensaiado com identidade própria: pasta sem permissão, pasta com outro programa, mudar de pasta, app aberto, arquivo travado (volta tudo), atualização sem telas na pasta escolhida, passagem do instalador antigo para o novo e desinstalação pelas telas. Armadilha: com telas, o electron-builder dá à pasta o nome do `.exe`, igual no DEV e no de produção; o `customInit` corrige. **Primeiro teste do dono** (2027-01-01): o fluxo rodou verde no GitHub e o app instalou; a atualização não entrou porque o app foi fechado no meio do download, sem aviso. Corrigido na `fix/atualizacao-interrompida`: andamento no cartão e pergunta ao fechar (`CloseGuard.tsx`, `closeStep.ts`). Versões DEV geradas antes dela ainda não avisam. **Fase 5** (2027-01-01): `npm run package -- --instalador` (só com versão `-dev.`), `desktop/src/updater.ts`, `desktop/instalador.nsh` e `instalador-dev.yml`. Ensaiada no Windows com um servidor local no lugar do GitHub: instalar por cima, atualizar ao fechar, internet caindo, arquivo estragado, reabrir no meio, desinstalar e outro app aberto ao lado. **Para rodar no GitHub:** o arquivo do fluxo precisa estar na `master` (o botão só aparece para a branch padrão), o que acontece com a 0.29.0. O segredo `DOWNLOADS_TOKEN` já está nos ambientes `dev` e `prod` (o do `prod` só vale na `master`). **Fase 4** (2027-01-01): `desktop/src/newVersion.ts` (pergunta e leitura da resposta) e `client/src/components/VersionOffer.tsx` (cartão no canto do mapa e linha no menu do nome). Ensaiada no Electron com a resposta do GitHub trocada e uma cópia do app que se dizia 0.29.0: tutorial primeiro, combate, *Agora não*, reabrir, outra versão, sem internet. Não avisa em 1.x/2.x, que são maiores que 0.x na conta dela: por isso só dá para ver no app depois de subir o número. **Fase 3** (2027-01-01): `publico/`, `downloads.yml` e `release-notes.mjs --publico`; ensaiada com um GitHub simulado, falta rodar de verdade. O dono criou o repositório e guardou a chave em 2027-01-01; ela vence, e a data está com ele. **Fase 1** (2027-01-01): `scripts/compactar.mjs` (opções e mapa), usado por `build.mjs` e `package.mjs`; `scripts/traduzir-erro.mjs`; `server.cjs` de 7,2 para 5,2 MB. A suíte inteira passou também sobre o código compactado (testes empacotados com `minify` numa pasta temporária). Só o Windows foi gerado aqui; a imagem Docker e os outros sistemas ficam para a CI. O `falhas.log` passou a guardar por onde o erro passou, para o tradutor. **Fase 2** (2027-01-01): `desktop/src/preferences.ts`, `preferencesFile.ts` e o preload. Conferida no app: porta ocupada, arquivo estragado e mudança logo antes de fechar. Armadilha: ao fechar a janela, só o `beforeunload` consegue falar com o processo principal; `pagehide` e `unload` se perdem. A numeração 0.x já foi decidida e feita ([ADR-34](adr/ADR-34-numeracao-0-x-ate-comecar-a-vender.md)). Os nomes curtos dos arquivos também estão feitos; o do instalador está decidido (seção *Nomes dos arquivos* do desenho).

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
- **Casos resolvidos na 2.28.0:** 1 a 15, das três avaliações de UX, e o convite que diz para quem serve cada endereço ([historico/backlog-2.28.md](historico/backlog-2.28.md)). Nenhum caso aberto; o próximo é o 16. Avaliação nova: skill `avaliar-ux`, só com o sim do dono.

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

### B-75 — Pincel do mundo: mudar as terras do mapa gerado (G) · em espera (dono, 2026-12-29: grande para o valor que entrega)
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

### B-73 — Salvamento automático a cada 5 minutos (M) · feito, na `develop` (PR 62); sai na próxima versão
- **Por quê (dono, 2026-12-22):** "quando houver instalador, seguir com autosave (a cada 5 min)".
- **Decidido (dono, 2027-01-01):** só no app do mestre, na pasta do app; **como num jogo**: a cópia conta como salva, o app salva também ao fechar e, ao abrir, oferece continuar; salvar à mão é para guardar uma versão específica. O login saiu daqui: se for adiante, vira item próprio.
- **Fases:**
  1. Gravar sozinho (P). **Feita** ([ADR-37](adr/ADR-37-copias-automaticas-da-mesa.md)).
  2. Contar como salva, salvar ao fechar e continuar ao abrir (M). **Feita**, visual aprovado.
  3. Fechar: matar o app à força e recuperar pela tela, CHANGELOG, roteiro e README de uso (P). **Feita**.
- **Pronto quando:** o app do mestre salva sozinho a cada 5 minutos e ao fechar, sem travar o jogo nem tocar nos arquivos do mestre; ao abrir, inclusive depois de uma queda, dá para continuar de onde parou.
- **Testes:** `server/test/desktop-table-copies.test.ts`; no app do mestre, fechar à força e recuperar.
- **Onde mexer:** `desktop/src/tableCopies.ts`, `main.ts` e `preload.ts`; `RunningTable` em `server/src/app.ts`; `client/src/tableCopies.ts`, `components/ContinueTable.tsx`, `CloseGuard.tsx` e `SessionPanel.tsx`.
- **Notas:** **fase 1** (2027-01-01): conferida no app empacotado, com o intervalo encurtado para 5 s: mesa parada não grava, não repete sem mudança, guarda 3, e a cópia sobra inteira ao matar o app à força. Pausa de 49 ms com 66 MB. **Fase 2** (2027-01-01): conferida no app empacotado: salvar ao fechar, continuar, morte à força, disco que falha, jogador na mesa, cópia estragada, tema Biombo e *Mapa aberto*. **Fase 3** (2027-01-01): app morto à força depois do salvamento real de 5 minutos, e a mesa voltou igual. **Junção com a `develop`** (2027-01-01): a B-109 (PR 61) mexia nos mesmos trechos; ficou um `loadSession` só em `server/src/app.ts`, que conta `loads` e devolve as cenas. O limite de 250 MB não vale para o salvamento automático (ADR-37, com teste).

### B-04 — Hospedagem sob demanda, sem VPN (G) · em espera (custo)
- **Por quê:** a VPN incomoda, mas dá para jogar. Decisão já tomada: servidor ligado só durante a sessão (umas 5 horas), sem previsão de comercializar; o mestre salva o arquivo no fim e carrega na próxima, como hoje.
- **Pronto quando:** a definir. Antes: comparar máquina paga por hora, planos gratuitos com conexão em tempo real e túnel a partir do PC do mestre, sem instalar nada nos jogadores; medir envio dos mapas e estabilidade contra a VPN; pesquisar preços na hora.
- **Testes:** a definir.
- **Onde mexer:** imagem Docker e chave de mestre já existem ([adr/ADR-13-docker-como-forma-secundaria-de-rodar.md](adr/ADR-13-docker-como-forma-secundaria-de-rodar.md), [adr/ADR-12-chave-de-mestre-como-alternativa-ao.md](adr/ADR-12-chave-de-mestre-como-alternativa-ao.md)).
- **Notas:** junto com isto: permissão de mestre e jogadores escolhida ao criar a sala.

### B-05 — Assinatura dos executáveis (P) · em espera (certificados pagos; o dono decidiu em 2026-12-31 não pagar por enquanto)
- **Por quê:** tirar o aviso do SmartScreen no Windows e do Gatekeeper no Mac.
- **Pronto quando:** a definir quando houver certificado.
- **Testes:** release na CI com os executáveis assinados.
- **Onde mexer:** workflow de release, `scripts/package.mjs`; skill `publicar-versao`.
- **Notas:** —

### B-109 — Sessão com mais de 50 MB salva, mas não carrega (P) · feito, na `develop` (PR 61); sai na próxima versão
- **Por quê:** achado na B-73 (2027-01-01). Uma sessão de 44 MB abre; uma de 66 MB (9 cenas com mapa grande) derruba a conexão ao carregar, e a tela só diz que o servidor não respondeu. O mestre salva sem nenhum aviso e descobre na sessão seguinte.
- **Pronto quando:** toda sessão que o app salva, ele abre; passou de um limite, a tela diz isso ao salvar e ao carregar.
- **Testes:** exportar e importar uma sessão acima de 50 MB pela conexão de verdade.
- **Onde mexer:** `maxHttpBufferSize` em `server/src/app.ts` (vale também para os jogadores: não é só subir o número), `session:import` e `client/src/components/SessionPanel.tsx`. Um caminho é carregar por uma rota HTTP só do mestre.
- **Notas:** feito em 2027-01-01. Carregar vai por `POST /sessao` (`server/src/sessionRoute.ts`), só do mestre, conferido antes de ler o corpo; o limite do socket não mudou. Limite de 250 MB por arquivo (`LIMITS.sessionFileBytes`), avisado ao salvar e ao carregar. Testes em `server/test/session-size.test.ts`. Falta o dono conferir o roteiro *Sessão grande* (`docs/testes/0.29.md`).

### B-110 — Menu do jogo no Esc (M) · protótipo antes de desenvolver
- **Por quê (dono, 2027-01-02):** configurações, salvar, convidar, tutoriais, atalhos e *Sobre* estão espalhados entre abas, painéis e o menu do nome. Num jogo, Esc abre um menu com tudo isso num lugar só.
- **O que faz:** Esc abre um menu no meio da tela com, por exemplo, *Continuar*, *Salvar*, *Carregar*, *Salvamentos automáticos*, *Convidar jogadores*, *Configurações*, *Tutoriais*, *Atalhos do teclado*, *Sobre* e *Sair*. A lista final sai do protótipo.
- **Primeiro o protótipo (pedido do dono):** página de teste em `docs/design/`, com duas ou três versões navegáveis, para ele escolher antes de qualquer código no app.
- **Perguntas para o protótipo:**
  - O Esc já cancela ferramenta, limpa seleção e fecha janelas. Sugestão: o menu só abre quando não há nada para cancelar.
  - O menu do nome sai, ou fica como atalho para o mesmo menu? E o painel *Sessão*?
  - *Configurações* abre dentro do menu ou leva à aba de hoje?
  - O jogador vê menos itens: sem salvar, carregar nem convidar. No celular, sem Esc, o que abre o menu?
  - Abrir o menu não deve pausar o jogo dos outros. O app já tem pausa própria.
- **Pronto quando:** protótipo aprovado; no app, tudo o que está no menu se alcança com Esc e um clique, e o Esc de hoje continua funcionando.
- **Testes:** ordem do Esc (menu aberto, ferramenta, seleção, janela, menu do jogo); papel do jogador; em tela nos quatro temas, nas duas disposições e no celular; tutoriais (B-34) e busca (Ctrl+K) conferidos, porque apontam para esses botões.
- **Onde mexer:** `client/src/components/shellParts.tsx` (menu do nome), `Shortcuts.tsx`, `SessionPanel.tsx`, `Settings.tsx`, `client/src/menuEscape.ts` e o Esc de `client/src/map/BattleMap.tsx`; skill `interface`.
- **Notas:** é parente da B-71 (menus mais simples), mas grande para ser um caso dela.

## Ideias

(soltas, sem decisão; sobem para a *Fila* quando o dono decidir)

- **Tema em pixel art** (dono, 2027-01-02): um quinto tema, ao lado de Forja, Astrolábio, Biombo do mestre e Grimório. Hoje um tema muda só a interface, e o mapa e os tokens ficam iguais para todos ([ADR-33](adr/ADR-33-temas-por-variaveis-de-css.md)). Decidir antes: só painéis, letras, ícones e dados em pixel art (cabe no que existe, mais as letras e os ícones), ou também o mapa (refazer toda a arte; muito maior). Começa por protótipo.

- **Sombra pela luz das tochas decidida por direção** (do B-08): hoje a marcha no mapa de alturas liga por tocha inteira quando há objeto ou token ao alcance; decidindo por intervalo de ângulo e distância visto da tocha, o pixel fora de todos os intervalos pula a marcha. No PC de mesa o mapa das tochas custa 8,3 ms na cena pesada; ganho estimado de ~4 ms nessa cena (~8% do desenho), só em cena noturna com tochas perto de objetos. **Conferido em 2026-12-29:** no notebook, a cena pesada (20 tochas, noite, chuva) arrasta e dá zoom com p95 de 16,8 ms em resolução cheia, dentro da meta de 17 ([medição](desempenho/2026-12-29-b88-fase1.json)). O dono só prioriza se pesar; por ora, não pesa.
