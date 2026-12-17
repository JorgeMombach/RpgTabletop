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

**Próxima versão: 2.19**, numa branch nova (`feat/ajustes-2.19`). A 2.18.0 saiu em 2026-12-16 (itens em [historico/backlog-2.18.md](historico/backlog-2.18.md)); o gerador de cenas subiu travado e B-46 a B-50 vêm primeiro.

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

### B-45 — Primeira água e ponte de pedra sem travar a tela (M) · pronto para fazer
- **Por quê:** com a página recém-aberta, a primeira água que aparece (abrir uma cena com rio ou mar, gerada ou não, ou pintar água) para a tela por 3,5–8 s; a ponte de pedra, mais ~3–4 s. Com o gerador (B-35), "gerar um rio logo ao abrir o app" vira caminho comum. Escolha do dono (2026-12-16): item próprio, não dentro do B-35.
- **O que já se sabe:** não é a compilação que o `warm` adianta (aquecido, o programa chega pronto e trava igual); é o **primeiro desenho** de cada programa grande, dentro do processo da placa, sem script (ANGLE/Direct3D 11 montando o shader final). Números, como medir e os dois caminhos na pendência *Primeira água da sessão trava a tela* em [pendencias.md](pendencias.md).
- **Proposta:** encolher os shaders `bake` e `water` da água (`waterShader.ts`) e o da ponte de pedra (`bridgeShader.ts`, duas cópias do voronoi): laços com limite menor ou fora do shader, partes repetidas juntas, o que for caro e parado indo para o assado. Medir o tempo do primeiro desenho a cada passo. Se não bastar, desenhar uma vez num alvo de 1 × 1 ao abrir (move o tranco para a abertura; só com o dono de acordo).
- **Pronto quando:** no build, página recém-aberta, a primeira cena com rio largo (ponte de pedra) abre sem quadro acima de ~1 s no notebook, e a água e a ponte saem iguais (foto antes e depois).
- **Testes:** em tela (antes e depois, dia e noite, rio, costa, mar e ponte de pedra), desempenho (`firstWater`, `zoom`, `pan` e a troca de cena medida como na pendência).
- **Onde mexer:** `client/src/map/ground/waterShader.ts`, `waterPass.ts`, `bridgeShader.ts`, `bridgePass.ts`; skill `desempenho`.
- **Notas:** —

> **Depois do B-35 (pedido do dono em 2026-12-16):** os itens B-46 a B-50 vêm logo depois que o dono testar o gerador no build da 2.18 (ele sobe travado; liberar com `?gerador=liberar`, ver `client/src/components/sceneGenLock.ts`). Ao fim deles, tirar a trava. O B-51 pode ir em paralelo, numa branch só dele.

### B-46 — Gerador: árvores somem e voltam ao dar zoom ou mover a cena (M) · pronto para fazer
- **Por quê:** nas cenas criadas pelo gerador, ao dar zoom in/out ou arrastar a cena, as árvores parecem recarregar: somem um instante e voltam, aparentemente ao acaso.
- **Pronto quando:** cena de floresta e campo geradas, zoom e arraste em vários níveis: nenhuma árvore pisca nem some.
- **Testes:** em tela (floresta grande, zoom e arraste, antes e depois); desempenho (`zoom`, `pan`) se a correção mexer no desenho.
- **Onde mexer:** desenho dos objetos no mapa (`client/src/map/ground/GroundRenderer.ts`, passe dos objetos e recorte pela tela); começar reproduzindo e vendo se acontece também com árvores postas à mão.
- **Notas:** —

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
