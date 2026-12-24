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

**Próxima versão: 2.21**, numa branch nova a partir da `master` depois do lançamento da 2.20.0, fechada em 2026-12-23 (itens em [historico/backlog-2.20.md](historico/backlog-2.20.md)). **Na 2.21:** as correções que saírem do teste do dono na 2.20 ([testes/2.20.md](testes/2.20.md)) e a B-71 (menus mais simples), que espera os exemplos dele. O B-62 (celular) ficou sem versão definida (dono, 2026-12-23); a B-73 (salvamento automático) espera o instalador (B-03). **A ordem no arquivo é a prioridade**, não o número.

### B-80 — Escada: o programa da placa leva 30 s para compilar (M) · feito, na branch feat/ajustes-2.21
- **Por quê:** achado ao corrigir a demora das miniaturas do *Construir* (2026-12-24). Na primeira vez depois de instalar ou atualizar, as amostras da *Escada* só aparecem uns 38 s depois de abrir o painel (na 2.20, mais de 42 s). Quase tudo é um programa só, o da escada de passagem (`path`, 19 mil letras): 30 s no notebook, com a fila inteira parada atrás dele.
- **Pronto quando:** o programa compila em poucos segundos no notebook, como o das pontes (1,5 a 4 s), e a escada sai igual na tela.
- **Testes:** tempo de compilação antes e depois, com pasta de dados nova (a placa guarda os programas entre aberturas); em tela, foto de cada formato e material antes e depois; desempenho, a cena com escadas.
- **Onde mexer:** `client/src/map/ground/stairShader.ts`, `stairPass.ts`. Suspeita a conferir: laços que o Direct3D desenrola ou função grande repetida em muitos lugares.
- **Notas (2026-12-24):** feito, falta o dono conferir.
  - **Causa (medida):** a cor da escada (`drawPathStair`, com vários `fbm` e saídas no meio) era calculada **dentro do laço que percorre as escadas**. Sem ela o programa caía de 28 s para 1,5 s; tirar só a rocha dava 20 s, só o `fbm` 14,5 s, só a sombra não mudava. Não era laço desenrolado (o `uNoUnroll` já estava em todos).
  - **Correção (`stairShader.ts`):** o laço só escolhe qual escada e qual parte aparece (a última da lista, como antes), e a cor sai uma vez, depois dele (~6 s). Madeira e grão da pedra viraram uma chamada só, com cada parte escolhendo onde ler (~3,6 s).
  - **Tempos no notebook, sem cache:** antes 28,2 e 27,2 s; depois 3,4 a 3,8 s (5 medidas). Na mesma sessão, a ponte de pedra 3,8 s, as outras 1,4 s, o caracol 2,4 s. Com outros testes ocupando o PC, tudo sobe até ~2,5×.
  - **Aparência:** igual, em todos os formatos, materiais e saídas, soltas, no penhasco, no morro e sobrepostas, de dia e ao entardecer: no máximo 3 pixels por foto, com 1 nível (de 255) de diferença.
  - **Desenho:** 20 escadas em 1600 × 900, de ~37 para ~27 ms por desenho completo.
  - **Não medido:** o fps no teste de desempenho (o painel do navegador estava escondido) e o app do mestre empacotado. No navegador, com o B-81 junto e pasta de dados nova, as amostras do painel *Escada* saem em 8,4 a 8,7 s (eram uns 38 s).
  - **Sobra, se precisar:** a mesma mudança no caracol leva o programa dele de 2,4 para 1,0 s.

### B-81 — Cena gerada aparece por partes e demora (M) · feito, na branch feat/ajustes-2.21
- **Por quê (dono, 2026-12-24, testando a 2.20):** gerar uma cena de cidade "demorou horrores": foi aparecendo por partes, e "a ponte demorou horrores para carregar". No print dele (`.dev/fotos/b81-cidade-por-partes.png`, só no PC dele), os objetos já estão no mapa, mas não se veem calçamento, muralha nem telhados. Os previews dos terrenos no *Construir* também demoram.
- **Pronto quando:** medido quanto cada parte leva para aparecer na primeira cidade depois de instalar ou atualizar, com a causa confirmada; a cena aparece em poucos segundos ou, enquanto falta algo, o mapa avisa que está carregando em vez de parecer pronto pela metade.
- **Testes:** em tela, gerar a cidade com pasta de dados nova (sem os programas que a placa guarda entre aberturas) e de novo com ela já usada, anotando quando cada camada aparece; desempenho, entrar na mesa e trocar de cena não podem travar mais que hoje.
- **Onde mexer:** `client/src/map/ground/glKit.ts` (`ProgramCache`), `compileQueue.ts`, `GroundRenderer.ts`, `GroundLayer.tsx`, `map/iconWarmup.ts`.
- **Notas:**
  - **Causa, medida (notebook, primeira vez):** uma cidade precisa de uns 55 programas da placa, 50 a 80 s de compilação somada, e só um compilava por vez. Os ícones e as amostras dos painéis disputavam a vaga com a cena. Dar prioridade à cena, sozinho, não bastava: ainda levava uns 70 s.
  - **Feito:** o que a cena na tela pede passa na frente de tudo e compila em paralelo (metade dos núcleos, no máximo 6: `frontLanesFor`, em `compileQueue.ts`); as amostras do painel aberto também; o preparo segue um por vez. Enquanto falta algo, o mapa mostra *Carregando a cena…* (`map/SceneLoading.tsx`).
  - **Medido, cidade com canal:** primeira vez, de 67 a 72 s para 21 a 22 s; terreno e calçamento de 46 a 55 s para 6 a 8 s. Painel *Terreno*: a última amostra de 19 s para 7 s. Cidade com muralha, já com o B-80: completa em 18 a 20 s, a escada em 10,5 a 13 s.
  - **Custo:** na primeira vez, os engasgos acima de 100 ms somam mais (de 2,7 a 4,2 s para 3,9 a 5,6 s, em menos tempo de espera); o pior quadro ficou entre 0,5 e 1 s, contra 0,5 a 0,6 s. Trocar de cena com tudo pronto não mudou. Baixar `MAX_FRONT_LANES` de 6 para 4 não paga (cidade com muralha, 2 rodadas de cada): completa em 22 a 25 s em vez de 18 a 20 s, engasgos somando 3,1 a 3,5 s em vez de 3,6 a 3,7 s, pior quadro igual (~0,55 s).
  - **Aviso aprovado pelo dono (2026-12-24):** texto, lugar (alto do mapa) e também para os jogadores. Não medido: celular e PC com menos núcleos. Ideia não feita: preparar os programas já com a janela *Gerar cena* aberta.

### B-82 — Seta segurada: o token trava e depois dispara (P) · feito, na branch feat/ajustes-2.21
- **Por quê (dono, 2026-12-24):** andar com as setas funciona bem toque a toque, mas, com a seta segurada, o token engasga e, ao soltar, dispara para bem longe, como se os passos se acumulassem e saíssem todos de uma vez.
- **Pronto quando:** com a seta segurada, o token anda de casa em casa, em ritmo constante; ao soltar, para onde está (no máximo termina o passo que já começou). Um toque anda uma casa, como hoje.
- **Testes:** unitário (segurar não acumula passos; soltar para; servidor lento); em tela, segurar e soltar numa cena vazia e numa pesada, como mestre e como jogador, contando casas andadas e o que ainda anda depois de soltar.
- **Onde mexer:** `client/src/map/BattleMap.tsx` (atalhos do token selecionado, `token:move`).
- **Notas:** feito em 2026-12-24. **Causa, medida no build:** cada repetição do teclado (~30 por segundo) mandava um `token:move`, e a posição corria na frente do desenho: o deslize (0,22 s) recomeçava a cada passo e mal saía do lugar. Em 2,5 s o mestre andava 27 casas com 3 desenhadas; ao soltar, o desenho corria as outras 25 em meio segundo. Em máquina lenta (processador 4× mais lento), as teclas também esperavam na fila da página. **Agora:** `heldSteps.ts` decide os passos (um por vez; segurando, o próximo sai 220 ms depois da resposta, o tempo do deslize) e `useTokenWalk.ts` liga ao mapa. Medido: 8 ou 9 casas em 2,5 s, uma a cada ~0,28 s, e o desenho nunca mais de uma casa atrás. A repetição do teclado só diz que a tecla ficou segurada, então a pausa antes de começar a andar é a do sistema (~0,5 s), como antes, e um toque demorado continua valendo uma casa. Passo recusado para aquela tecla até apertar de novo (um aviso só; antes, um por repetição). **Pausa inicial decidida pelo dono (2026-12-24):** fica a do teclado. Falta o dono testar.

### B-62 — Investigar: desempenho no celular (M) · em espera (dono, 2026-12-23: fica para depois da 2.20)
- **Por quê:** no celular a performance é bem ruim e o aparelho esquentou bastante, mesmo sendo bom (iPhone 15 Pro). Correção menor, mas precisa entender.
- **Pronto quando:** medido no celular (fps, o que pesa: chão, clima, animação parada, tamanho da tela em pixels reais) e com um plano; correções baratas já feitas (ex.: limitar a resolução pela densidade da tela, parar animação sem mudança, nitidez *Automática* mais baixa no celular).
- **Testes:** desempenho (`?bench` no celular ou na emulação, antes e depois).
- **Onde mexer:** `client/src/components/MobileShell.tsx`, `GroundRenderer.ts`, ajuste de nitidez; skill `desempenho`, [design/desempenho.md](design/desempenho.md).
- **Notas:** adiado pelo dono em 2026-12-22: o celular só foi testado por curiosidade; ninguém usa agora, e a homologação das outras funções vem antes. No mesmo dia, ao fechar o escopo da 2.20, voltou como *possível*: confirmar com o dono antes de começar.

### B-71 — Experiência de uso: menus mais simples (G) · ideia, para a 2.21 (falta desenho; espera os exemplos do dono)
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

## Ideias

(soltas, sem decisão; sobem para a *Fila* quando o dono decidir)

- **Sombra pela luz das tochas decidida por direção** (do B-08): hoje a marcha no mapa de alturas liga por tocha inteira quando há objeto ou token ao alcance; decidindo por intervalo de ângulo e distância visto da tocha, o pixel fora de todos os intervalos pula a marcha. No PC de mesa o mapa das tochas custa 8,3 ms na cena pesada; ganho estimado de ~4 ms nessa cena (~8% do desenho), só em cena noturna com tochas perto de objetos.
