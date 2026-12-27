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

**Próxima versão: 2.23**, numa branch nova a partir da `master` depois do lançamento da 2.22.0, fechada em 2026-12-26 (itens em [historico/backlog-2.22.md](historico/backlog-2.22.md)). **Na 2.23:** as correções que saírem do teste do dono na 2.22 ([testes/2.22.md](testes/2.22.md)), com o celular no iPhone entre elas, e os casos da B-71 (menus mais simples) que ele for trazendo; a versão não espera a B-71 acabar. A B-73 (salvamento automático) espera o instalador (B-03). **A ordem no arquivo é a prioridade**, não o número.

### B-71 — Experiência de uso: menus mais simples (G) · em andamento, contínuo (caso a caso, conforme o dono encontra; não fecha com uma versão)
- **Por quê (dono, 2026-12-22):** "nossa UI tá muito legal, mas a UX nem tanto: os menus seguem confusos e muito complexos". O visual fica; o que muda é achar e entender as coisas.
- **De onde parte:** o B-32 (2.18) já levantou os fluxos e fez os modos *Preparar* e *Jogar*, a busca Ctrl+K, as linhas limpas e o relógio único ([design/fluxos.md](design/fluxos.md)). O dono recusou a barra flutuante no clique do token e a barra de ação do personagem: não propor de novo sem motivo novo.
- **Como anda (dono, 2026-12-27):** feito aos poucos, ao longo do tempo, conforme aparece um fluxo para arrumar. Cada caso é um ajuste próprio: ver o caminho de hoje na tela, propor (o pequeno vai direto; o maior, com opções para o dono escolher), fazer e anotar na lista de *Casos*. Quem procura o próximo item da fila pula este, a não ser que haja caso aberto aqui.
- **Pronto quando (cada caso):** caminho mais curto ou mais claro no app, com antes e depois aprovados pelo dono. O item só fecha quando ele disser.
- **Testes:** em tela (mestre, jogador, celular e tamanho mínimo, antes e depois); `server/test/command-palette.test.ts` se mudar comando; tutoriais (B-34) conferidos, porque apontam para botões da tela.
- **Onde mexer:** `client/src/components/` (`GmTabs.tsx`, `gmLayout.ts`, `BuildPanel.tsx`, `SelectedPanel.tsx`, `DicePanel.tsx`, `Settings.tsx`), menus do mapa em `client/src/map/`; skill `interface`.
- **Notas:** 2026-12-26: o dono não lembra dos casos ("são muitos fluxos, esqueci de anotar"); um amigo também achou complexo, sem dizer onde, e os tutoriais ajudaram só um pouco. Não esperar uma lista dele: levantar os casos observando alguém usar.
- **Casos resolvidos (2.23, branch `fix/movimento-e-layout`):**
  - *Mapa do mundo* sem mapa abria uma janela enorme e vazia: agora abre pequena.
  - Pedras de rua no *Piso*, que abre em *Cômodo* e pede parede: foram para o *Terreno*, com pincel ([design/pisos.md](design/pisos.md)).
  - *Moldura* escondida entre as peças e sem explicação: aparece no mapa vazio, no *+ Cena* e no topo do *Construir* ([design/moldura.md](design/moldura.md)).
- **Casos abertos:** nenhum; o dono segue testando.

### B-85 — Arraste com rastro: dano ao atravessar efeito e contador de movimento (G) · feito, na branch `fix/movimento-e-layout` (sai na 2.23)
- **Por quê (dono, 2026-12-26):** com as setas, o token que atravessa uma nuvem tóxica recebe o aviso de dano, porque cada casa é um movimento. No arraste, só contam a casa de saída e a de chegada: quem atravessa a nuvem e para do outro lado não é avisado. E as setas não andam na diagonal; só o arraste anda.
- **Pronto quando:** em combate, o token que passa por dentro de um efeito ligado com dano recebe o aviso, por qualquer jeito de mover; dá para ver por onde ele passou; dá para andar na diagonal sem arrastar. O movimento continua livre e o dano continua sendo só um aviso (ADR-06).
- **Testes:** unitário no servidor (atravessa e avisa; contorna e não avisa; uma vez por turno por efeito; caminho inventado pelo cliente recusado; hexagonal; criatura grande); em tela, mestre, jogador e celular; desempenho do arraste (`torchTokenDrag`).
- **Onde mexer:** `token:move` (`server/src/actions/map.ts`), `warnOnEnter` (`server/src/actions/hazards.ts`), arraste em `client/src/map/Token.tsx`, setas em `useTokenWalk.ts` e `heldSteps.ts`.
- **Notas:** 2026-12-26: o dono escolheu o arraste com rastro e pediu junto um contador de quanto o token andou no arraste e no turno, sem limite. Desenho aprovado em [design/movimento-com-rastro.md](design/movimento-com-rastro.md), em 4 fases.
  - **Fase 1 feita (2026-12-26), nada na tela:** `shared/src/moveTrail.ts` (`startTrail`, `extendTrail`, `endTrail`, `isTrail`, `cellsAlong`); `path` opcional no `token:move`; `warnOnEnter` passo a passo; `walked` no combatente e a ação `token:resetWalk`. Testes: `server/test/move-trail.test.ts` e `token-walk.test.ts`. O client ainda não manda o caminho, então o jogo segue como antes.
  - **Fase 2, página pronta (2026-12-26):** `docs/design/rastro-teste.html`, com `rastro-teste.ts` e `rastro-desenho.ts` (casas, linha ou pegadas). O dono escolheu a **linha**, mais delicada e no estilo do app; a página agora compara três acabamentos dela e a plaquinha do contador. `scripts/paginas.mjs` agora compila na hora o `.ts` de uma página que não tem o `.js`.
  - **Fase 3 feita (2026-12-26):** acabamento *fio de bronze*. `client/src/map/trailArt.ts` (desenho), `TokenTrail.tsx` (estado, fio e plaquinha), `Token.tsx` (monta e manda o caminho; Ctrl ao soltar manda sem ele), linha *Andou no turno* com *Zerar* no `SelectedPanel.tsx`. Conferido como mestre (token normal, grande, chefe voando, miúdo, hexagonal, noite) e como jogador em tela de celular com toque simulado. Medição: [desempenho/2026-12-26-rastro.json](desempenho/2026-12-26-rastro.json), igual com e sem o rastro. Achado e corrigido junto: no toque, arrastar devagar o token ou o mapa abria o menu de segurar no meio do arraste.
  - **Fase 4 feita (2026-12-26):** `heldSteps.ts` decide passos de uma ou duas teclas (`JOIN_MS`, 60 ms para juntar), `arrowSteps.ts` diz a casa de cada seta e `useTokenWalk.ts` manda o caminho, então as setas somam no contador. No hexagonal, vale a última seta. Ajuda de teclas nos três idiomas, ADR-06, SPEC e README. Testes: `server/test/held-steps.test.ts`.
  - **Não testado:** o dedo num celular de verdade (está no roteiro da 2.23).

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
