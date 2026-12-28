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

**Próxima versão: 2.24**, na branch `feat/ajustes-2.24`, aberta depois da 2.23.0, fechada em 2026-12-27 (itens em [historico/backlog-2.23.md](historico/backlog-2.23.md)). **Na 2.24:** o combate em lote (B-86 e B-87), feito; depois, as ideias do brainstorm B-89 a B-96, feitas; o B-88 (andares) ficou para a versão seguinte, só com o desenho (dono, 2026-12-27); as correções que saírem do teste do dono na 2.23 e na 2.22 ([testes/2.23.md](testes/2.23.md), [testes/2.22.md](testes/2.22.md)), com o celular no iPhone entre elas, e os casos da B-71 (menus mais simples) que ele for trazendo. A B-73 (salvamento automático) espera o instalador (B-03). **A ordem no arquivo é a prioridade**, não o número.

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

### B-86 — Combate em lote: seleção múltipla de tokens (G) · feito, na branch `feat/ajustes-2.24`
- **Por quê (brainstorm com o dono, 2026-12-27):** hoje só dá para selecionar um token (`selectedId`), e o mestre repete o mesmo gesto em cada goblin. O dono escolheu o combate em lote para começar a 2.24.
- **Pronto quando:** o mestre escolhe vários tokens no mapa e, de uma vez, move o grupo, dá dano ou cura, põe e tira condição, oculta e revela, tira do mapa e remove; o jogador faz o mesmo só com os próprios aliados.
- **Testes:** unitário (tudo ou nada; permissão por alvo; grupo que não cabe; *Desfazer*); em tela (mestre e jogador); desempenho ao arrastar o grupo.
- **Onde mexer:** desenho em [design/selecao-multipla.md](design/selecao-multipla.md); `client/src/store.ts`, `client/src/map/BattleMap.tsx`, `TokenMenu.tsx`, `server/src/actions/`; skills `acao-nova` e `interface`.
- **Notas:** 2026-12-27: desenho aprovado pelo dono, em 5 fases. **Fase 1 (servidor) feita na branch:** ações `group:*` em `server/src/actions/groups.ts`, até 100 por lote (`LIMITS.batchTargets`), com as funções das ações de um só extraídas e reaproveitadas; testes em `batch-actions.test.ts`. Ainda não há tela. As decisões que a fase tomou estão no desenho (*Detalhes do servidor*). Não medido: lote de 100 tokens. **Fase 2 (escolher e ver) feita na branch**, visual aprovado pelo dono: `groupIds` ao lado do `selectedId` no `store.ts` (que mantém os dois coerentes), regras em `map/groupSelection.ts`, gesto em `map/lasso.ts`, lista em `SelectedPanel.tsx`. O laço soma ao grupo. O `Token` passou a ser `memo` e ignora as funções que recebe: elas só podem depender do id do token. Um laço que não pegou ninguém, visto uma vez logo após trocar para hex, não se repetiu em 48 tentativas. Ctrl + arrastar foi conferido com eventos simulados; Mac não foi testado; desempenho não medido (fase 4). **Fase 3 (agir) feita na branch**, visual aprovado pelo dono: regras em `map/groupActions.ts`, menu em `map/GroupMenu.tsx`, painel em `components/GroupActions.tsx` e as ações em `commands.ts`, as mesmas para painel, menu, teclas e Ctrl+K (regras no desenho, *Agir no grupo*). Com um grupo, o botão direito não muda a seleção. Não conferido: Mac, hex, inglês e espanhol na tela. **Fase 4 (mover juntos) feita na branch**, visual aprovado pelo dono: contas em `map/groupDrag.ts`, companheiros movidos direto no Konva por `map/tokenHandles.ts`, `followers` em `map/dragFollow.ts`, e `direct` no `group:move` (Ctrl ao soltar). Desempenho em `docs/desempenho/2026-12-27-b86-arraste-de-grupo.json`: um token igual a antes, 8 no mesmo p95 de um só. Com 30, o contorno tracejado da fase 2 pesava até ao arrastar quem está fora; virou imagem pronta (`groupRingArt`). Ainda sobra um pouco a mais que com um só; limitar a sombra dos erguidos e os recortes do fio não mudou nada (A/B). Não conferido: toque em aparelho real, Mac, *Reduzir efeitos* e mapa sem WebGL durante o arraste do grupo, vez que passa com o grupo na mão. **Fase 5 (fechamento) feita na branch:** os dois gestos na lista de atalhos, *Tirar do mapa* no Ctrl+K (um teste cobra que cada ação do grupo tenha comando próprio), README e SPEC; painel e atalhos vistos em inglês e espanhol.

### B-87 — Combate em lote: dano em área pelo log (M) · feito, na branch `feat/ajustes-2.24`
- **Por quê (brainstorm com o dono, 2026-12-27):** a bola de fogo em vários alvos. O *Aplicar* do dano pelo log já existe desde o B-84, mas só com o total inteiro e um clique por alvo.
- **Fase 1:** em cada alvo do dano, *Inteiro*, *Metade* (arredonda para baixo) ou *Nada*; e *Aplicar em todos* nos que ainda faltam. A mesa decide quem passou no teste (ADR-06). Cura continua só com o total, também com *Aplicar em todos*.
- **Fase 2 (decidida em 2026-12-27):** mirar uma área não gera alvos na linha do log, então não há o que aplicar. Ao rolar o dano, todos os que estão dentro viram alvos, aliados também, até 30; a mira token a token continua em 8 (`LIMITS.attackTargets`). Desenho em [design/selecao-multipla.md](design/selecao-multipla.md).
- **Pronto quando:** um dano em 8 alvos se resolve sem digitar número nenhum, cada alvo recebe uma vez só e ninguém mexe em quem não pode editar.
- **Testes:** `server/test/heal.test.ts` ou arquivo próprio (metade, nada, todos, tudo ou nada, permissão, secreta, filtro do jogador); em tela com 1 e com 8 alvos, na coluna estreita.
- **Onde mexer:** `server/src/actions/dice.ts` (`roll:apply`), `server/src/view.ts`, `shared/src/events.ts` e `types.ts`, `client/src/components/RollLog.tsx`; [design/cura.md](design/cura.md).
- **Notas:** 2026-12-27: **fase 1 feita na branch**, visual aprovado pelo dono. `roll:apply` recebe `targetIds` e `share` (`full`, `half`, `none`), confere a lista inteira antes de mexer em qualquer vida e guarda em `shares` quem não levou o inteiro (com o filtro de `applied` em `view.ts`). *Nada* não chama `changeHp`: sem teste de Concentração e sem apagar o *Desfazer*. Tela em `ApplyTargets` (`RollLog.tsx`), conferida como mestre na coluna estreita e como jogador no celular (375 px); inglês e espanhol não foram vistos na tela. **Fase 2 feita na branch**, visual aprovado pelo dono: `withAreaTargets` (`dice.ts`) monta a lista no servidor (primeiro quem já estava na mira, depois os de dentro, até `LIMITS.areaTargets`); quem passou do limite vira aviso só do mestre. Só no dano: ataque e cura na área seguem sem lista. Estar na área não marca *Acertou* num ataque anterior. O log mostra 8 alvos, primeiro os que a pessoa pode aplicar, e abre o resto. Desempenho (`areaDamage`, 30 alvos, dev, notebook): p95 17 ms sem a lista, 50 na primeira versão, 16,9 no fim. O que pesava: cada labareda criava a própria imagem de cor (agora 5 tons, `shade`) e 30 tokens tremendo redesenhavam a camada deles; com mais de 8 alvos o token só acende. Não visto: os textos novos em inglês e espanhol na tela, *Reduzir efeitos* e grid hexagonal.

### B-88 — Andares na mesma cena (GG) · em espera (depois da 2.24)
- **Por quê (brainstorm com o dono, 2026-12-27):** taverna com térreo e porão, torre, navio com convés inferior. Hoje cada andar é outra cena, e o grupo não pode se dividir; as escadas e os alçapões são só desenho. É o destaque do Foundry 14 (*Scene Levels*).
- **Decidido (dono, 2026-12-27):** o grupo pode se dividir, e cada um vê só o andar do próprio personagem; nada aparece do andar de baixo; o jogador usa sozinho as escadas que o mestre liberou. Desenho em [design/andares.md](design/andares.md), em 5 fases; estrutura no [ADR-30](adr/ADR-30-andares-dentro-da-cena.md).
- **Pronto quando:** dois personagens lutam no porão e dois no salão, no mesmo combate, cada jogador vendo só o seu andar; o jogador desce por uma escada liberada; uma sessão antiga abre igual.
- **Testes:** os do desenho (*Testes* e *Segredo*); em tela, mestre, jogador, celular e telão; desempenho obrigatório (skill `desempenho`).
- **Onde mexer:** `shared/src/types.ts` (`SceneContent`, `Scene`, `StoredScene`), `server/src/view.ts`, `sight.ts`, `app.ts` (envios do chão e da imagem), `session-file.ts`, `server/src/actions/`, `client/src/map/`.
- **Notas:** 2026-12-27: desenho e ADR escritos, sem código. O dono ainda não leu as escolhas marcadas com *(minha)* no desenho: confirmar antes da fase 1. Armadilha: no código, `floors` já é o *Piso*; o andar se chama `storey`.

### B-89 — Biblioteca de cenas e grupos prontos (M) · feito, na branch `feat/ajustes-2.24`
- **Por quê (brainstorm com o dono, 2026-12-27):** reaproveitar o preparo. Não dá para duplicar uma cena nem guardar uma só em arquivo.
- **O que faz:** duplicar cena; salvar e abrir uma cena em arquivo; guardar conjuntos ("acampamento orc": mobs, barracas e fogueira) e pôr com um clique.
- **Decidido (dono, 2026-12-27):** mobs entram na cópia como novos (vida cheia, sem condições); os conjuntos moram na sessão, com baixar e abrir em arquivo; o conjunto não leva o chão pintado. Desenho em [design/biblioteca-de-cenas.md](design/biblioteca-de-cenas.md).
- **Pronto quando:** uma cena preparada numa campanha abre em outra, e um conjunto salvo entra em qualquer cena.
- **Testes:** unitário (cópia independente; arquivo inválido recusado; só o mestre); em tela.
- **Onde mexer:** `server/src/actions/scenes.ts`, `session-file.ts`, `sheetFiles.ts` (modelo de arquivo parcial), `client/src/components/ScenesPanel.tsx`; [design/salvar-importar.md](design/salvar-importar.md).
- **Notas:** 2026-12-27: visual aprovado pelo dono. Etapa 1: duplicar cena, baixar e abrir em arquivo (`server/src/actions/sceneFiles.ts`, `client/src/sceneFiles.ts`, menu na linha da cena em `ScenesPanel.tsx`; testes em `server/test/scene-files.test.ts` e no `save-guard`). A cópia da IA (`copyAiScene`, ADR-29) continua à parte: leva só o mapa, por segurança. `freshMob` e `freshEffects` servem para os conjuntos. Etapa 2 feita: conjuntos no servidor (`shared/src/sceneKit.ts`, `server/src/actions/kits.ts`, testes em `server/test/kits.test.ts`). A conta de lugares do grupo virou `settleSpots` (`groups.ts`), usada também pelo conjunto; a cópia de cena passou a dar id curto aos objetos, como o `prop:add`. Porta do conjunto em cima de parede da cena não corta a parede. Etapa 3 feita: painel *Conjuntos*, retângulo, lista e silhueta (`client/src/map/kits/`, `KitsPanel.tsx`, passo `kits` no `mapHistory.ts`; teste da lista em `server/test/kit-rows.test.ts`). Medido com `rpgBench.kits()` (`docs/desempenho/2026-12-27-b89-silhueta.json`): a silhueta não muda o fps. Não visto em aparelho de toque de verdade (só toque simulado). Etapa 4: documentação e roteiro.

### B-90 — Catálogo de magias do SRD (G) · feito, na branch `feat/ajustes-2.24`
- **Por quê (brainstorm com o dono, 2026-12-27):** hoje a magia é digitada à mão. Repete a receita do catálogo de monstros.
- **O que faz:** busca por nome, nível, escola e classe; texto em pt-BR, en e es; *Adicionar à ficha* já com dano, efeito e concentração.
- **Decidido (dono, 2026-12-27):** janela pelo botão *Catálogo* na aba *Magia*; botão na linha que abre a ferramenta *Área* no tamanho certo; selo **C** que põe a condição *Concentração* ao clicar. Desenho em [design/catalogo-magias.md](design/catalogo-magias.md).
- **Pronto quando:** o jogador acha uma magia do SRD 5.1, lê no próprio idioma e a põe na ficha sem digitar.
- **Testes:** unitário (dados completos nos três idiomas; cópia independente; permissão); em tela no computador e no celular.
- **Onde mexer:** `scripts/srd51/`, `server/src/catalog/`, `server/src/actions/catalog.ts`, `client/src/components/MagicSection.tsx`; [design/catalogo-srd.md](design/catalogo-srd.md).
- **Notas:** licença CC BY 4.0, com o crédito que já está na tela *Sobre*. Etapa 1 feita (dados e servidor): `scripts/srd51/spells.mjs`, `spell:addFromCatalog` em `server/src/actions/magic.ts`, `server/test/spell-catalog.test.ts`. Etapa 2 feita: `client/src/components/SpellCatalogWindow.tsx`, `client/src/spellSearch.ts`; a janela fica no `Shell` e no `MobileShell`, e a ficha não fecha com o Esc dela. Etapa 3 feita: `client/src/spellActions.ts` (mirar a área e pôr a condição) e os botões em `MagicSection.tsx`; `isConcentration` foi para o `shared`. Etapa 4 feita: as 319 com texto em pt-BR, en e es (`scripts/srd51/spells/lote-*.mjs`), traduzidas por subagentes com guia de termos, conferidas por teste (números, listas e negritos) e por leitura de uma amostra; o dono lê as que a mesa usa pelo roteiro da 2.24. Correções do inglês da fonte em `scripts/srd51/spell-source.mjs`. Nome ou texto errado: mudar o lote ou `spell-names.mjs` e rodar o gerador. Armadilha: as classes da Open5e estão erradas (ver o desenho).

### B-91 — Marcadores na cena, ligados ao diário (M) · feito, na branch `feat/ajustes-2.24`
- **Por quê (brainstorm com o dono, 2026-12-27):** o mapa do mundo já tem marcadores; a cena de batalha, não. O mestre quer a anotação no lugar da coisa.
- **O que faz:** alfinete numa casa, com título e nota, secreto por padrão ou aberto para todos, ligado a uma entrada do diário.
- **Decidido (dono, 2026-12-27):** debaixo da névoa não aparece até o grupo descobrir o lugar; texto dos jogadores separado do que só o mestre vê; no mapa só o ícone, com o nome ao passar o mouse. Ícones do mundo reaproveitados. Desenho em [design/marcadores-cena.md](design/marcadores-cena.md).
- **Pronto quando:** o mestre põe, move, edita, libera e apaga; o jogador só recebe os liberados.
- **Testes:** unitário (filtro do secreto em `view.ts`, névoa, arquivo de sessão); em tela.
- **Onde mexer:** `shared/src/world.ts` (marcadores do mundo), `server/src/view.ts`, `client/src/components/WorldItemCard.tsx`, `client/src/map/`; [design/diario.md](design/diario.md).
- **Notas:** 2026-12-27: as quatro fases feitas (página de teste; servidor; mapa, menu, cartão, Ctrl+K e *Desfazer*; medição). Dono aprovou o desenho B, atrás do token. Servidor em `shared/src/marker.ts` e `server/src/actions/markers.ts`, filtro em `markerFor` (`view.ts`). Client em `client/src/map/SceneMarkers.tsx`, `MarkerCard.tsx` e `markerPicture.ts`; as peças comuns com o cartão do mundo foram para `client/src/components/PinFields.tsx`. Armadilha: na camada dos tokens a luz da cena apagava os marcadores à noite; por isso o desenho sai acima da luz (ver o documento). Fase 4 (medição): 60 marcadores não mudam nada na cena pesada, p95 até 16,9 ms com e sem eles (`rpgBench.markers()`, `docs/desempenho/2026-12-27-b91-marcadores.json`). A medição mostrou os marcadores crescendo no meio do zoom; corrigido (o desenho usa a escala do palco, não a do React). Não medido em celular nem em tela de 2560 × 1440.

### B-92 — Mostrar só para um jogador (P) · feito, na branch `feat/ajustes-2.24`
- **Por quê (brainstorm com o dono, 2026-12-27):** *Mostrar para a mesa* abre para todos; a carta que só um personagem leu não tem como.
- **Decidido (dono, 2026-12-27):** ninguém fica sabendo; a linha do log vai só para o mestre e para quem recebeu.
- **Pronto quando:** o mestre escolhe todos ou alguns jogadores, e o servidor só envia a quem foi escolhido.
- **Testes:** `server/test/handout.test.ts` (quem não foi escolhido não recebe, nem ao reconectar); em tela.
- **Onde mexer:** `server/src/actions/handout.ts`, `client/src/components/Handout.tsx`; a escolha de jogadores do `roll:request` serve de modelo.
- **Notas:** 2026-12-27: feito, visual aprovado pelo dono. `handout:show` recebe `playerIds` (vazio = todos); `handoutFor` filtra o cartão no envio e na entrada, e `LogEntry.onlyFor` guarda a linha particular (`asChosen` em `view.ts` troca o modelo e tira os nomes). Continua um cartão por vez: o particular substitui o da mesa, que fecha para os outros. Não visto na tela: inglês e espanhol.

### B-93 — Zonas com gatilho (G) · feito, na branch `feat/ajustes-2.24`
- **Por quê (brainstorm com o dono, 2026-12-27):** armadilha, emboscada e teletransporte sem o mestre ter que lembrar.
- **O que faz:** área invisível para os jogadores; quando um token entra, o mestre recebe um aviso com botão para revelar mobs, tocar som, mostrar um texto ou levar o token a outro ponto. O app avisa e o mestre dispara (ADR-06).
- **Decidido (dono, 2026-12-27):** só aliados disparam; avisa uma vez, com *Armar de novo* e a opção *avisar sempre*; a mesa não pausa sozinha. Desenho em [design/zonas-com-gatilho.md](design/zonas-com-gatilho.md).
- **Pronto quando:** o mestre desenha a zona no mapa, recebe o cartão de quem entrou e dispara cada ação, e o jogador não percebe nada.
- **Testes:** `server/test/trigger-zones.test.ts` e `zone-cells.test.ts`; em tela.
- **Onde mexer:** `shared/src/zone.ts`, `server/src/zones.ts`, `server/src/actions/zones.ts`, `client/src/map/`.
- **Notas (2026-12-27):** etapa 1 (servidor) feita, com testes. Etapa 2 feita, mapa e editor (o dono viu as fotos e mandou seguir): `client/src/map/zones/` (`zoneTool.ts` o modo e o gesto, `ZonesOnMap.tsx` o desenho e a etiqueta clicável, `ZoneCard.tsx` a placa e o cartão, `zoneCells.ts` as contas, com teste em `server/test/zone-cells.test.ts`); cria pelo menu do chão ou Ctrl+K; desfaz em `mapHistory.ts`, menos a troca de imagem. Os campos de texto do cartão do marcador viraram `useTypedTexts.ts`, usado pelos dois. Conferida num Edge de verdade, em quadrado e hex; não conferida no toque. Etapa 3 feita, o cartão de quem entrou e as ações em três idiomas (o dono viu as fotos e mandou seguir): `client/src/map/zones/ZoneAlerts.tsx`, que lê o estado direto da store, porque o mapa ignora `zoneAlerts` para não se redesenhar; fica no alto à esquerda porque embaixo os avisos rápidos cobriam os botões. Revelar usa `group:hidden`, só com quem ainda está oculto na cena, e o som, `sound:sfx`. Etapa 4 feita: medição (`rpgBench.zones`), CHANGELOG, README, SPEC, arquitetura e roteiro. Com 30 zonas cobrindo o mapa, o zoom fica em 58,1 fps em média, com duas voltas em quatro abaixo da meta de 58 (números no desenho, *Desempenho*). Armadilha: uma volta só do zoom engana, para os dois lados; compare médias. Não verificados: toque, som ouvido de verdade e o cartão de editar em inglês e espanhol na tela. A imagem não vai no estado: o mestre recebe `hasImage`, e o editor só mostra a miniatura do que foi enviado naquela página (depois de recarregar, some a miniatura, não a imagem).

### B-94 — Modo telão (M) · feito, na branch `feat/ajustes-2.24`
- **Por quê (brainstorm com o dono, 2026-12-27):** mesa presencial, com o mapa numa TV.
- **O que faz:** tela só de leitura, sem painéis, com a visão do grupo.
- **Decidido (dono, 2026-12-27):** a câmera anda sozinha (segue a vez em combate, enquadra o grupo fora dele, e vai aonde o mestre pingar com *Olhem aqui*); por cima do mapa, só a faixa da iniciativa e os dados; link próprio, sem chave, fora do limite de jogadores, até 2. Desenho em [design/telao.md](design/telao.md).
- **Pronto quando:** um segundo aparelho mostra o mapa como os jogadores veem, sem poder agir.
- **Testes:** unitário (o telão não executa ação nenhuma nem recebe dado do mestre); em tela em 1920 × 1080; desempenho.
- **Onde mexer:** `server/src/net.ts`, `view.ts`, `client/src/viewAs.ts` (ver como jogador), `client/src/components/Shell.tsx`; [ADR-09](adr/ADR-09-identidade-sem-autenticacao-mestre-definido-por.md) e [ADR-12](adr/ADR-12-chave-de-mestre-como-alternativa-ao.md).
- **Notas:** 2026-12-27: etapa 1 feita, o servidor: evento `screen:join` e `store.screens`, à parte dos jogadores, para o telão ser recusado em toda ação e não virar mestre no `localhost` (testes em `server/test/screen.test.ts`). Etapa 2 feita, a tela: `client/src/bigscreen/`, aberta por `?janela=telao` (testes da câmera em `server/test/big-screen-camera.test.ts`; conferida em 1920 × 1080). Não verificados: tela cheia de verdade, som e fluidez do deslize da câmera (o painel do navegador não deixa). Etapa 3 feita, o convite: *Abrir telão* (abre mudo), link com QR code e a linha no painel *Na sessão*. Etapa 4 feita: medição com a mesa e o telão no mesmo notebook, que mostrou a mesa caindo de 59 para 22 fps; agora o telão cede qualidade primeiro e a mesa fica em 43 na cena pesada (24 enquanto a câmera desliza), abaixo da meta de 58 (números e causa no desenho, *Desempenho*). Janela separada, tela cheia, mudo, aviso de pop-up e reabertura conferidos no Edge e no app do mestre. Não verificados: TV ou projetor de verdade, navegador de smart TV, QR code lido por celular e o som.

### B-95 — Resumo da sessão no diário (M) · feito, na branch `feat/ajustes-2.24`
- **Por quê (brainstorm com o dono, 2026-12-27):** o log não vai no arquivo salvo (B-54); depois da noite de jogo não sobra registro do que houve.
- **O que faz:** um botão cria um rascunho no diário com combates, rodadas, quedas, críticos e loot, para o mestre editar.
- **Decidido (dono, 2026-12-27):** anotar durante o jogo (o log só guarda 200 linhas); entram combates, quedas, derrotados, 20 e 1 naturais em ataques e testes, tesouro e descansos; os momentos vão no arquivo de sessão até virarem resumo; só botão, sem lembrete ao salvar. Desenho em [design/resumo-da-sessao.md](design/resumo-da-sessao.md).
- **Pronto quando:** o mestre fecha a noite com um rascunho editável, que os jogadores só veem se ele liberar.
- **Testes:** unitário (rolagem secreta e mob oculto não entram em texto liberado sem o mestre ver); em tela.
- **Onde mexer:** `server/src/actions/journal.ts`, `dice.ts`, `loot.ts`; [design/diario.md](design/diario.md).
- **Notas:** 2026-12-27: etapa 1 feita (servidor, montagem do texto nos três idiomas e arquivo). Anota em `server/src/moments.ts`; monta em `client/src/recap.ts`; testes em `server/test/session-recap.test.ts`. Etapa 2 feita: *Resumir a sessão* no painel, na janela do diário e no Ctrl+K (`openSessionRecap` em `client/src/components/JournalWindow.tsx`); o rascunho guarda o `recapUpTo` ao recarregar a página, e *Descartar* o solta (os momentos ficam para outro resumo). Etapa 3 feita: CHANGELOG, README, SPEC, arquitetura e roteiro. O dono viu as fotos da etapa 2 e mandou seguir. Armadilha: o `node --watch` do dev pode reiniciar sozinho com a suíte rodando ao lado, e a mesa de teste some.

### B-96 — Tempo por turno (P) · feito, na branch `feat/ajustes-2.24`
- **Por quê (brainstorm com o dono, 2026-12-27):** manter o ritmo do combate.
- **O que faz:** relógio opcional por turno, regra da mesa; ao acabar, só avisa, sem passar a vez.
- **Decidido (dono, 2026-12-27):** só nos turnos dos jogadores; ao acabar, cor para todos e toque curto para quem está na vez e para o mestre. Parar com a *Pausa* foi escolha da sessão, falta o dono confirmar.
- **Pronto quando:** ligado, todos veem o mesmo tempo; desligado (padrão), nada muda.
- **Testes:** `server/test/turn.test.ts` e `table-rules.test.ts` (começo da vez, pausa, atraso); em tela.
- **Onde mexer:** `shared/src/types.ts` (`TableRules`), `server/src/actions/turn.ts`, `client/src/components/TurnControls.tsx`, `Settings.tsx`.
- **Notas:** 2026-12-27: feito, visual aprovado pelo dono. `turn:seconds` guarda `turnSeconds` (vai no arquivo); `syncTurnClock` (`server/src/turnClock.ts`) acerta o relógio antes de cada envio e o client recebe `battle.turnClock` com o que falta, campo que o mapa e os painéis ignoram para não redesenhar. Tela e toque em `client/src/components/TurnClock.tsx`. Aliado sem dono não tem relógio; *Voltar turno* começa outro. Não ouvido de verdade (só conferido que o toque dispara) nem visto em inglês e espanhol.

### B-97 — Correções do QA da 2.24 (P) · feito, na branch `feat/ajustes-2.24` (2026-12-28)
- **Por quê:** o QA de 2026-12-28 jogou as novidades da 2.24 e achou 4 bugs, sem travar nem vazar segredo. Relatório: [testes/qa/2026-12-28-emboscada.md](testes/qa/2026-12-28-emboscada.md).
- **Bugs:**
  - [x] Token no lugar errado para quem estava com a aba em segundo plano (desde a 2.18).
  - [x] Mirar com a ferramenta *Área* ligada leva a área até o alvo.
  - [x] Tempo por turno avisa que ajustou um valor que não ajustou (e os outros campos com unidade).
  - [x] *Encerrar o combate?* mostra efeito sem nome.
- **Decidido pelo dono (2026-12-28):** a área só marcada, sem fixar, também lista quem está dentro ao rolar o dano.
- **Decidido pelo dono (2026-12-28):** os ocultos ficam no fim da numeração (descartados: número só ao revelar, números sorteados, deixar como estava).
- **Para decidir:** os jogadores verem o número da iniciativa dos inimigos; os outros fluxos e melhorias do relatório.
- **Pronto quando:** os bugs escolhidos têm teste ou conferência em tela, com antes e depois.
- **Testes:** o que der em `server/test/` (código puro do client); em tela, os passos do relatório.
- **Onde mexer:** `client/src/map/Token.tsx` (`slide`), `client/src/map/BattleMap.tsx`, `client/src/integerFields.ts`, `client/src/commands.ts` (`stillActive`), `client/src/aim.ts`.
- **Notas:** token: `stopSlide` em `Token.tsx` cancela o deslize que ficou aberto quando ele já está na casa certa (sem teste automático: vive no componente; conferido com a aba em segundo plano, 3 de 3). Mira: com *Mirar* ligado, o clique num token não chega à ferramenta *Área*; no chão, a área ainda muda de lugar. Campos: `fieldNumber` (`integerInput.ts`). Área marcada: `markedArea` no store do client e `targetArea` em `dice:roll`; o servidor lista (`withAreaTargets`). A linha leva quem rolou sempre que há área marcada, mesmo vazia: se dependesse de haver alguém dentro, entregaria ao jogador um escondido (há teste). Numeração: `putHiddenLast` (`server/src/hiddenNumbers.ts`), chamada ao ocultar, revelar, adicionar do bestiário, invocar e pôr conjunto; `keepNumber` no combatente marca quem foi ocultado com a iniciativa em andamento, que não troca de número. Não cobre a névoa (os nomes mudariam enquanto o grupo explora), nem um *Bandido 1* sozinho à vista, que ainda sugere outros.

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
