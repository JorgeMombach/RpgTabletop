# MCP: montar cenas conversando com uma IA (B-69)

**Aprovado pelo dono em 2026-12-23**, com todas as fases na 2.20. Decisão de estrutura: [ADR-29](../adr/ADR-29-mcp-dentro-do-servidor-do-mestre.md). Documentação do protocolo lida no mesmo dia (*Fontes*, no fim).

## Por quê

O gerador faz uma cena pronta em segundos, mas com as escolhas dele. Quem já paga uma IA (Claude, Codex, Gemini...) quer pedir "um mapa grande com uma cachoeira, duas casinhas e floresta" e ir ajustando na conversa.

**MCP** é um protocolo aberto: um programa oferece *ferramentas* (funções com nome, entradas e saída) e qualquer IA compatível pode chamá-las. O app oferece as ferramentas; a conversa e o custo ficam no programa de IA do mestre. O app não fala com nenhuma IA por conta própria e não guarda chave de nenhuma.

**Dá certo quando:** o mestre, sem abrir terminal, conecta a IA dele uma vez, pede uma cena e recebe um mapa editável como qualquer outro, sem risco para a mesa em jogo.

**Não é:** IA jogando, narrando ou controlando combate; motor de regras (ADR-06); geração de imagem.

## Resumo das recomendações

| Pergunta | Recomendação |
|---|---|
| Onde roda | Dentro do servidor do mestre, numa porta só desta máquina, desligado até o mestre ligar |
| Como entra | Uma **chave da IA** própria, que só serve para o MCP; nunca a chave de mestre |
| O que mexe | Só o mapa de cenas, e só das que a própria IA criou ou copiou |
| Ferramentas | Dez, no nível da intenção ("rio por estes pontos"), não uma por ação |
| Como a IA vê | Resumo em texto e **planta em PNG** feita no servidor; com a mesa do mestre aberta, também a **foto do mapa** |
| Como o mestre vê | **Prévia na própria conversa**, no programa de IA dele, a cada ajuste |
| Catálogo | Listas fechadas no esquema das ferramentas; detalhes só quando a IA pede |
| Plugin | O roteiro mora no app e vale em qualquer cliente; o plugin só facilita a instalação |
| Dependências | SDK oficial v2: cerca de 0,9 MB no servidor |

## 1. Onde roda

| Alternativa | A favor | Contra |
|---|---|---|
| **A. Dentro do servidor do mestre (recomendada)** | Nada a instalar; vale no Electron, na linha de comando e no Docker pelo mesmo `startServer()`; chama as mesmas ações | Dependência nova no servidor |
| B. Programa à parte, falando pelo Socket.IO | Servidor intocado | Precisa de Node ou de outro executável; precisa da chave de mestre; as ações só mexem na cena aberta, então montaria na frente dos jogadores |
| C. Só no Electron | Isolado | Deixa Docker e linha de comando de fora |

**Porta separada, só local.** A porta do jogo fica aberta na rede, para os jogadores. O MCP escuta em outra, só em `127.0.0.1`, no mesmo processo e com o mesmo `Store`: `http://127.0.0.1:3939/mcp`. Quem está na rede não alcança. A porta é **fixa** (`--mcp-port`): a do jogo pula para a seguinte quando está ocupada, e isso quebraria a configuração da IA. Se a do MCP estiver ocupada, ele não liga e avisa; o jogo abre normalmente.

**Transporte:** Streamable HTTP, sem sessão. É o que a revisão atual (2026-07-28) define para HTTP; o SDK atende também os clientes da versão anterior.

**Docker:** desligado por padrão. Liga com `MCP_KEY`; dentro do container escuta em todas as interfaces, então o exemplo do `docker-compose.yml` publica só na máquina: `127.0.0.1:3939:3939`.

### Quem consegue conectar

| Cliente | Como |
|---|---|
| Claude Code | Endereço e cabeçalho com a chave (`claude mcp add --transport http ... --header ...`) |
| Codex e app do ChatGPT no computador | `url` e `http_headers` em `config.toml`, que os dois dividem |
| VS Code, Cursor, Gemini CLI | Endereço e `headers` na configuração de cada um |
| **Claude Desktop (conversa)** | O conector por endereço sai dos servidores da Anthropic e **não alcança** este computador. Precisa de uma extensão `.mcpb` (seção 7) |
| claude.ai e ChatGPT no navegador | **Não dá**: só alcançam servidores públicos |

## 2. Como entra, sem expor a chave

| Alternativa | Por que sim ou não |
|---|---|
| Só "veio desta máquina" (loopback) | Não: qualquer programa ou página aberta no computador também vem desta máquina, e no Docker não funciona |
| A chave de mestre | Não: ela dá a mesa inteira e ficaria gravada na configuração de outro programa |
| OAuth (tela de login) | Não: o app não tem contas; muito código para uma pessoa só. A autorização é opcional no protocolo |
| **Uma chave só da IA (recomendada)** | Sim: sorteada, só abre o MCP, e trocar a chave corta o acesso sem mexer na mesa |

Cada pedido passa por estas conferências, nesta ordem, antes de o SDK ver qualquer coisa:

1. **`Origin` presente → 403.** Só navegador manda esse cabeçalho, e nenhum cliente nosso é página web. É mais rígido que o protocolo (que exige recusar origem inválida) e mais simples: não há lista para errar. Também não respondemos CORS. Conferido na fase 3: o Claude Code conecta, e o código do VS Code instalado monta os cabeçalhos sem `Origin`. Cursor, Codex e Gemini CLI não foram testados; se algum mandar, ele entra numa lista exata.
2. **`Host` diferente de `127.0.0.1` ou `localhost` → 403.** É a defesa contra *DNS rebinding*: um site aponta o próprio domínio para `127.0.0.1` e o navegador passa a tratá-lo como "o mesmo site".
3. **Sem `Authorization: Bearer <chave da IA>` → 401**, comparando em tempo constante, como em `net.ts`.

O link da prévia é a única porta sem chave: vale só para `GET`, passa pelas conferências 1 e 2 e só entrega o desenho da cena cujo código (sorteado) está no endereço. Trocar a chave ou desligar corta os links também.

A chave nunca vai no endereço, no log, no arquivo de sessão, no estado enviado aos jogadores nem na resposta de uma ferramenta.

**Guardar entre aberturas.** Uma chave nova a cada vez obrigaria a reconfigurar a IA toda sessão. Recomendo que o app do mestre guarde a chave e "ligado/desligado" na pasta do app. É uma **exceção ao ADR-04** (nada da partida é gravado), por isso é decisão do dono. Na linha de comando e no Docker a chave vem de `MCP_KEY`.

**O que isso não resolve:** um programa malicioso já instalado, rodando como o usuário, consegue ler a chave. Contra isso só o alcance pequeno das ferramentas ajuda.

## 3. O que a IA pode mexer

| Alternativa | |
|---|---|
| Tudo que o mestre pode | Um erro da IA muda vida, combate ou apaga mapa no meio do jogo |
| **Só o mapa, em cenas da IA (recomendada)** | Cobre o pedido; a mesa fica fora do alcance |
| Só devolver um arquivo de cena | Seguro, mas o mestre importaria a cada ajuste |

- **Entra:** moldura, terreno, relevo, piso, água e correnteza, objetos, casas de telhado, luzes, clima, paredes, portas, janelas, escadas, pontes, navios, baús vazios e efeitos pintados.
- **Fica fora:** combatentes, vida, iniciativa, dados, log, chat, diário, o que há nos baús, magias em campo, som, névoa, jogadores, regras, salvar e carregar, apagar e abrir cena.
- **Cena pronta não se estraga:** a IA só altera cena que ela criou. Para partir de uma do mestre, ela faz uma **cópia**. O servidor confere; não é só instrução.
- **Tudo do mapa entra.** O dono pediu a ferramenta de criação inteira: terrenos, montanhas, dunas, píeres, barcos, casas, paredes, portas, janelas, escadas, pontes, objetos, luzes, baús (vazios; o loot é do mestre) e efeitos pintados no chão. Um teste (`mcp-build.test.ts`) confere que toda ação de criação de mapa tem ferramenta ou está numa lista do que fica fora, com o motivo, e que as ferramentas usam mesmo as ações que dizem.
- **Baú:** a IA põe vazio, move e tira só enquanto está vazio e fechado. Ela não vê o nome nem o que há dentro. Cópia de uma cena da IA leva os baús vazios, para não duplicar tesouro.
- **Efeito:** só a pintura do mapa, sem dano nem duração. Magia posta por alguém ela não vê nem tira.
- **Monstros, no futuro.** O dono quer criar monstros pelo MCP um dia; fica fora agora, e nada aqui impede.
- **Abrir é do mestre.** A IA nunca troca a cena que os jogadores veem.
- **Cena da IA já aberta:** pode continuar ajustando ("mais árvores"), menos em combate.
- **A hora fica de fora.** O relógio é um só para todas as cenas (B-32): pôr "noite" numa cena nova escureceria a mesa. A IA diz isso e o mestre acerta a hora. Clima, lua e "cena fechada" são da cena.
- **O que a IA lê vai para a empresa da IA.** As ferramentas devolvem só dados do mapa: nunca nomes de jogadores, notas do mestre, diário ou vida. Das cenas do mestre, só nome e tamanho.

### Como, por dentro: a cena de rascunho

Todas as ações de hoje mexem na cena **aberta** (`store.game.battle`). Para montar uma cena fechada sem duplicar regra:

1. o servidor cria uma `Store` temporária com uma cópia da cena;
2. roda nela **as mesmas ações** (`terrain:paint`, `prop:addMany`...), com validação, limites e moldura de sempre;
3. deu tudo certo: devolve só as camadas do mapa à cena. Uma recusa: descarta, e nada muda.

Cada chamada fica **tudo ou nada**, vira um passo de desfazer (as 20 últimas por cena, só em memória) e acende o "Não salvo" uma vez. O passo guarda só as camadas que mudou (terreno, objetos...): se o mestre mexeu depois numa delas, o desfazer é recusado, para não apagar o trabalho dele; mexer em outra camada não atrapalha. A exceção ao tudo ou nada é o `place`: a peça que não coube volta com o motivo, e as outras valem.

O corpo de `runAction` (`app.ts`), que hoje depende do socket, vira uma função usada pelos dois caminhos.

## 4. Ferramentas

**Uma por ação ou por intenção?** O app tem mais de 100 ações, com formatos pensados para o mouse. O protótipo mostrou o problema: `terrain:paint` carimba só os pontos recebidos, porque quem liga um ponto ao outro é o arraste no client. Pedido com 8 pontos, o rio virou **uma fila de poças**. Por isso as ferramentas recebem a intenção e o servidor faz a conta, virando ações normais por baixo.

Nomes e valores em inglês, iguais aos ids do jogo (`pine`, `thatch`); descrições em português. Coordenadas em casas, com (0, 0) no canto de cima à esquerda.

| Ferramenta | Entrada | Saída |
|---|---|---|
| `guide` | `topic`: `interview`, `props`, `ground`, `generator`, `building` | O roteiro ou a parte pedida do catálogo |
| `list_scenes` | (nada) | Id, nome, tamanho, se está aberta, se a IA pode editar |
| `create_scene` | `name` e um começo: `generator` (tipo, tamanho, níveis pelo nome, semente opcional), `blank` (casas, terreno, moldura) ou `copyOf` | Id, resumo, semente |
| `view_scene` | `scene`, `area?`, `image?`, `photo?`, `light?` | Resumo em texto, foto do mapa (com a mesa do mestre aberta) e planta em PNG; com `area`, só aquele pedaço, com o id de cada peça |
| `paint` | `scene` e `strokes`: `layer` (`terrain`, `floor`, `relief`, `dunes`, `effect`), `material` ou `level`, `shape` (`path` com largura, `rect`, `ellipse` ou `polygon`), `slope?` (montanha em degraus), `flows?`, `clearProps?` | O que mudou |
| `build` | `scene`, `rooms` (dois cantos, desenho, piso, portas e janelas por lado), `walls` (cantos ligados), `doors`, `windows` e `gaps` (vãos) em parede que já existe, `change` (desenho, aberta, trancada, secreta, `fill` vira parede) | O que foi construído, com os ids das portas e janelas |
| `place` | `scene`, `props`, `houses`, `lights`, `bridges`, `stairs`, `ships`, `chests` com lugar exato, e `move` (id e quanto andar, girar ou crescer; vale para portas e janelas) | Ids; as recusadas, com o motivo |
| `scatter` | `scene`, `area?`, `kinds` com peso, `count`, `gap`, `on` e `avoid` (terrenos), `onFloor`, `seed` | Quantos couberam e a semente |
| `remove` | `scene`, por `ids` ou por `kinds` (com `area`, só ali) | Quantos saíram |
| `set_weather` | `scene`, `weather`, `intensity`, `wind`, `moon`, `indoor` | Como ficou |
| `undo` | `scene`, `steps?` | O que voltou |

- `flows: true` num caminho de água cria também a linha de correnteza; `clearProps` tira as árvores do leito.
- `build` é tudo ou nada: casa sem a porta não serve. Cômodos encostados dividem a parede, com as portas que ela já tem; a porta cai em casas inteiras na parede mais perto (até 1 casa) e herda o desenho dela. Mover uma porta fecha o lugar antigo.
- `scatter` sorteia no servidor com semente e já desvia de água, paredes, casas e outros objetos. A IA não gasta tokens escrevendo 200 coordenadas.
- Escrita responde com texto curto e quanto resta de cada limite, mais a planta (seção 5).
- Recusa volta como erro da ferramenta, com a mesma frase do app ("Fora da moldura."), para a IA corrigir.
- `guide`, `list_scenes` e `view_scene` são marcadas só leitura, para o cliente poder dispensar a confirmação.

## 5. Como a IA vê o resultado

| Fonte da imagem | A favor | Contra |
|---|---|---|
| **Planta feita no servidor (recomendada para começar)** | Cena fechada, Docker, janela minimizada; sem dependência (`node:zlib`) | É um esquema: não mostra a beleza |
| Foto pela janela do mestre | O mapa de verdade | Só a cena aberta; depende da janela visível e de esperar o desenho terminar |
| Janela escondida no Electron | Foto de cena fechada | Segundo mapa na placa integrada (contra a meta de desempenho); não existe no Docker |
| Desenhar o WebGL2 no servidor | Independe do client | Não há placa no Docker; dependência nativa pesada |

A planta mostra terreno, relevo, pisos, paredes, casas, objetos por tamanho, cachoeiras (faixa branca sobre a água) e linhas a cada 5 casas, para a IA apontar lugares. O texto traz o que a imagem não conta: contagens por tipo, caixas de água e construções, onde fica cada cachoeira, com a largura e para onde cai, e avisos (objeto na água, casa sobre degrau).

| Planta do protótipo | A mesma cena no app |
|---|---|
| ![Planta](previas/mcp-exemplo-planta.png) | ![No app](previas/mcp-exemplo-app.jpg) |

### Foto do mapa (fase 5)

`view_scene` traz a foto do mapa como ele fica na mesa e, logo depois, a planta, que tem as casas numeradas. As outras ferramentas continuam só com a planta, para cada ajuste seguir rápido.

O servidor não tem placa de vídeo, então pede o desenho à página do mestre. Ela abre **o próprio app num quadro invisível** (`iframe` com `?janela=foto`), entrega a cena, espera o desenho terminar e devolve um JPEG.

| Alternativa | |
|---|---|
| Fotografar a tela do mestre | Só vale para a cena aberta, no zoom em que ele está, com tokens |
| Trocar a cena do mapa do mestre por um instante | Pisca na tela dele e mistura ferramentas e seleções |
| **Quadro invisível com o mesmo mapa (escolhida)** | Vale para cena fechada, é o mesmo desenho por construção, e a mesa não é tocada |

- **O que vai no pedido:** só o mapa. O servidor monta uma mesa vazia com a cena: sem criaturas, jogadores, anotações, névoa, magia em campo, nome ou conteúdo dos baús. Se a cena copiada tem uma imagem de mapa do mestre, ela aparece na foto.
- **Quando está pronto:** o chão responde se ainda carrega, calcula ou compila algo; a foto sai depois de 0,9 s sem nenhum desenho novo.
- **Janela coberta ou minimizada:** é o caso comum (o mestre está no programa de IA), e o navegador para os quadros da página escondida. No quadro da foto eles andam pelo relógio de um Worker.
- **Luz:** dia ao ar livre, qualquer que seja a hora da mesa (de noite a prévia sairia quase preta); cena fechada, escura como no jogo. Com `light`, a IA pede dia ou noite.
- **Sem foto:** sem página do mestre aberta, com a página falhando ou passando de 45 s, vem só a planta e o motivo. **Em combate não se fotografa**, para não pesar na tela do mestre.
- **Quem fotografa:** a última página de computador em que o mestre entrou; o servidor confere o papel a cada pedido e só aceita JPEG de até ~4,5 MB.
- **Link da prévia:** mostra a última foto da cena inteira até a cena mudar; aí volta à planta até o próximo `view_scene`.

**Medido na placa alvo** (integrada, cena de 60 × 40 casas com ~400 objetos): 3 s por foto; 28 s na primeira de um computador, que compila os desenhos. A página do mestre trava uma vez, por ~0,7 s, para montar a cena (o mesmo de abri-la). Os jogadores não sentem. O quadro fecha 90 s depois da última foto.

### A prévia fica na conversa

O pedido do dono: a IA monta um protótipo, o mestre vê **no próprio programa de IA** (Claude, Codex...) e vai ajustando ("um pouco mais para cá", "uma casinha no meio", "uma pilha de ouro ali"). O app não ganha janela nova: a cena só aparece nele na lista de cenas, para o mestre abrir.

Toda ferramenta que cria ou muda a cena devolve a planta junto com o texto (dá para pedir sem, com `image: false`). A IA e o mestre olham o mesmo desenho, com a mesma numeração das casas.

O problema é que o protocolo entrega a imagem **à IA**; mostrar ao usuário é escolha de cada programa, e varia:

| Programa | O que se sabe hoje |
|---|---|
| Claude Desktop | Há relatos de imagem recolhida dentro da chamada da ferramenta ou não mostrada. Aceita **MCP Apps** (a ferramenta traz uma pequena página, desenhada dentro da conversa) |
| VS Code (Copilot) | Aceita MCP Apps, como experimental |
| Claude Code | A documentação diz que a IA vê a imagem e que o original é salvo num arquivo, com o caminho dado a ela; não promete mostrar ao usuário |
| Codex | Não achei página oficial que diga; há relatos de que o terminal só avisa que veio uma imagem |

Por isso, três caminhos, do melhor para o mais simples, sempre com o mesmo desenho:

1. **MCP Apps** (fase 3), onde o programa aceita: a prévia aparece na conversa. Quem não aceita ignora e usa a resposta comum. Só `view_scene` traz a página, e o roteiro manda chamá-la ao fim de cada rodada: com todas as ferramentas, cada passo intermediário viraria uma prévia.
2. **Imagem comum** no resultado (fase 1).
3. **Link da prévia** (fase 3): um endereço local que abre a imagem no navegador, para programa de terminal. Leva um código sorteado por cena, só mostra aquele desenho e não dá acesso a mais nada. A página se atualiza sozinha quando a IA muda a cena.

A página foi conferida num programa simulado, com o isolamento que o protocolo pede; falta ver em cada programa de verdade. Com a mesa do mestre aberta, a prévia mostra a foto do mapa no lugar da planta (acima).

### Foto do mestre como inspiração

O mestre anexa uma foto ou desenho na conversa, no programa de IA dele, e pede "faz parecido". Quem olha a imagem é a própria IA; ela não passa pelo app e não precisa de ferramenta. O que o app oferece é a orientação, no `guide`: dividir a foto em grade, tirar dela as formas grandes (água, relevo, construções), escolher os itens do catálogo e conferir com a planta. O resultado é inspirado, não uma cópia. Só funciona em programa e modelo que aceitam imagem.

## 6. Como a IA conhece o catálogo

1. **Listas fechadas no esquema.** `kind` só aceita os 77 objetos, `material` só os terrenos e pisos que existem. As listas saem das constantes de `shared/`, então objeto novo aparece sozinho. É o que impede inventar: "waterfall" é recusado antes de rodar.
2. **`guide` sob demanda.** Objetos por categoria (B-76) com nome em português, tamanho, se fica acima dos tokens e se tapa a visão. Medido: os 77 objetos com nomes dão cerca de 1.750 letras; terrenos, pisos, paredes, casas, luzes, climas e tipos do gerador, mais 950. Cabe numa resposta curta.
3. **O que não existe, dito.** O guia lista faltas conhecidas e o que usar no lugar, para a IA avisar em vez de fingir.

`PROP_CATEGORY` está em `client/`; o dado puro vai para `shared/`, e o client continua importando.

## 7. O plugin e a distribuição

O **roteiro** ensina a IA a: perguntar pouco (tamanho, clima, se dá para entrar nas casas, onde é a luta) e propor padrões; partir do gerador quando houver tipo parecido; trabalhar do grande para o pequeno (terreno, água, construções, vegetação, detalhes); olhar a planta depois de cada bloco; deixar espaço para lutar; dizer o que não existe; avisar o mestre quando a cena estiver pronta para abrir.

| Onde pôr o roteiro | |
|---|---|
| Só num plugin do Claude | Não vale para os outros clientes |
| Skills servidas pelo MCP | Extensão oficial, mas no SDK ainda é experimental e o suporte varia por cliente |
| **No app (recomendada)** | O começo vai nas `instructions` do servidor (o Codex pede que os primeiros 512 caracteres bastem sozinhos) e o resto em `guide`. Vale em qualquer cliente e acompanha a versão do app |

O que se instala é só a conexão:

- **Tela *Conectar uma IA*** nas configurações do mestre: liga, desliga, troca a chave e copia a configuração pronta de cada cliente. A chave é mostrada só ali, e só para o mestre.
- **Extensão `.mcpb` para o Claude Desktop**, junto dos arquivos da versão: uma ponte pequena entre o Claude Desktop e a porta local. O Claude Desktop já traz o Node, então o mestre arrasta o arquivo e confirma. Ela lê porta e chave da pasta do app (`ia.json`) a cada pedido, então trocar a chave não pede reinstalar. Como o Claude Desktop costuma abrir antes do app, a ponte leva uma cópia da apresentação e da lista de ferramentas: aparece como conectada e só avisa, na hora de montar, que falta abrir o app. É gerada no build e baixada pela própria tela, sempre na versão do app. Testada como processo separado, com o cliente oficial; **a instalação no Claude Desktop ainda não foi testada.**
- **Plugin do Claude Code**, com a conexão e o atalho `/jamals-tabletop:montar-cena`. O app do mestre grava a pasta `claude-code` ao lado do `ia.json` (`mcp/plugin.ts`), e a tela dá dois comandos: um registra a pasta, o outro instala. O Claude Code lê a pasta no próprio lugar, sem cópia, então chave trocada e versão nova do app valem na conversa seguinte, sem reinstalar. O atalho só aponta para o `guide`: o roteiro continua num lugar só.
  - *Por que não baixar do app:* o Claude Code recusa pacote vindo de `localhost`. *Por que não pelo GitHub:* a chave teria de ser colada à mão. *Por que não a ponte do `.mcpb`:* ela precisa de Node, que nem todo usuário do Claude Code tem.
  - Sem o app do mestre (Docker, linha de comando) ou com `MCP_KEY`, a tela dá o comando `claude mcp add`, com a chave.
  - Limite: com o app fechado ao começar a conversa, é preciso reconectar em `/mcp` depois de abri-lo.

**A chave na tela:** aparece como `••••`, com um botão para mostrar, porque a tela do mestre costuma estar numa chamada ou live. *Copiar* leva a chave de verdade. Ela não expira: muda só em *Trocar a chave*, para não obrigar a configurar o programa a cada abertura.

## 8. Dependências e peso

| | Medido |
|---|---|
| Servidor compilado hoje | 4.000 KB (814 KB comprimido) |
| Só o MCP: `@modelcontextprotocol/server` 2.6.0, `@modelcontextprotocol/node` 2.1.3 e `zod` 4 | 938 KB (190 KB comprimido) |

O app do mestre tem mais de 100 MB, então o acréscimo fica abaixo de 1%. Nada nativo; nada entra no client dos jogadores.

- **SDK v1** (1.32.3): traz outra cópia do Express e mais pacotes, e não é a linha da revisão atual.
- **Escrever o protocolo à mão:** sem dependência, mas teríamos de acompanhar duas gerações dele.

O `zod` fica só no MCP. As ações continuam validando com `validate.ts`, que é a regra que vale.

## 9. Conversa de exemplo

Escrita antes das ferramentas: os nomes dos campos são os do desenho (os de verdade estão na seção 4) e os números são só exemplo. A mesma cena é montada por um cliente MCP em `server/test/mcp-edit.test.ts`.

> **Mestre:** Quero um mapa grande com uma cachoeira, duas casinhas e floresta.

A IA chama `guide({ topic: "interview" })` e responde:

> **IA:** Três perguntas: os personagens vão **entrar** nas casinhas ou elas são cenário? Algum clima? Onde você imagina a luta? Penso em pôr um penhasco ao norte, com o rio caindo dele num poço no meio da mata.
>
> **Mestre:** Só cenário. Outono, folhas ao vento. A luta é perto do poço.

```text
create_scene { name: "Cachoeira do Outono",
               generator: { kind: "forest", size: "large", levels: { trees: "normal", clutter: "normal" } } }
  → cena c1, 60 × 40, 411 objetos, semente 77

paint { scene: "c1", strokes: [
  { layer: "relief", level: 2, edge: "cliff", polygon: [[0,0],[60,0],[60,11],[30,9],[0,11]] },
  { layer: "terrain", material: "water", path: [[30,0],[30,12],[32,23],[44,33],[47,40]], width: 3.4,
    flows: true, clearProps: true },
  { layer: "terrain", material: "water", ellipse: { center: [30.5,16], radius: [5,5] }, clearProps: true } ] }
  → rio com correnteza; poço; 65 objetos retirados do leito; cachoeira de 3,5 casas em (29.88, 9)

place { scene: "c1", items: [
  { type: "house", model: "house", cover: "thatch", at: [14,26], rotation: 15, clearProps: true },
  { type: "house", model: "hut", cover: "shingle", at: [23,32], rotation: 340, clearProps: true } ] }
  → 2 casas de telhado

paint { scene: "c1", strokes: [
  { layer: "terrain", material: "packedEarth", path: [[14,29],[23,35],[34,40]], width: 1.8 } ] }

set_weather { scene: "c1", weather: "leaves", intensity: 0.4 }

view_scene { scene: "c1" }
  → planta + "346 objetos. Aviso: a trilha antiga entra na água em (33, 20)."

paint { ... }  → cobre com grama o trecho da trilha dentro do rio
```

> **IA:** Pronta: **Cachoeira do Outono**, na lista de cenas. Rio do norte ao sudeste, poço no centro com espaço para a luta, duas casinhas a sudoeste. A mesa não mudou; abra quando quiser. Se for à noite, acerte a hora no relógio, que vale para todas as cenas.
>
> **Mestre:** Mais fechada a leste.

```text
scatter { scene: "c1", area: { rect: [44,12,60,32] }, kinds: { pine: 3, tree: 2, bush: 2 }, amount: 35, avoid: ["water","houses"] }
  → 31 de 35 couberam
```

**O que falta no app para este pedido:**

- **Cachoeira:** feita no B-79 ([cachoeira.md](cachoeira.md)). A queda aparece sozinha onde a água cruza um penhasco; não há ferramenta nem material para ela, e o `guide` explica como conseguir uma.
- **Casinha em que se entra**, fora do gerador: feita com `build` desde a fase 4; `place` põe a de telhado. O B-77 pode mudar o que o telhado tapa; `place` acompanha a ação `house:add`.

## 10. O que o protótipo mostrou

Temporário, fora do commit. As ações rodaram direto pelo código; as ferramentas da seção 4 ainda não existem.

| Dúvida | Resultado |
|---|---|
| Dá para montar cena fechada com as ações reais? | Sim. Com um combate ativo na mesa, a cena foi criada e alterada e o estado da mesa ficou idêntico |
| Tudo ou nada funciona? | Sim: um objeto inexistente no segundo passo descartou o primeiro |
| Quanto custa? | Gerar a floresta grande, 0,4 a 0,7 s; dez ajustes, cerca de 0,1 s; planta de 960 × 640, 0,3 a 0,6 s e 65 KB, sem otimizar |
| O SDK v2 convive com o servidor? | Sim, no Express e também compilado pelo `esbuild` no formato que usamos. Atendeu cliente novo (2026-07-28) e antigo (2025-11-25) |
| As conferências barram? | `Origin` de fora, `Host` de fora e a consulta prévia do navegador deram 403; sem chave, 401. Testado mandando os cabeçalhos, não com um site num navegador real |
| A imagem ajuda? | Sim: foi pela planta que o rio em poças apareceu |

**Cuidado para a fase 1:** gerar uma cena grande ocupa o servidor por cerca de meio segundo e trava as ações da mesa nesse tempo, como já acontece no botão *Gerar cena*. As chamadas da IA rodam uma por vez, e a planta precisava ficar mais rápida (feita: ~0,11 s na cena grande).

**Não testado:** instalação nos clientes, a ponte `.mcpb`, uma IA de verdade usando as ferramentas e o custo em tokens de uma conversa.

## 11. Fases

Todas na 2.20 (decisão do dono), com parada para ele validar entre uma e outra.

| Fase | O quê | Tamanho |
|---|---|---|
| 1 | Base: porta local, chave, conferências, cena de rascunho; `guide`, `list_scenes`, `create_scene`, `view_scene` com planta | M |
| 2 | Ao ar livre: `paint` (terreno, água, relevo, dunas, piso, píer), `place` (objetos, casas de telhado, luzes), `scatter`, `remove`, `set_weather`, `undo`; a conversa de exemplo de ponta a ponta | M |
| 3 | Usar sem terminal: tela *Conectar uma IA*, prévia na conversa (MCP Apps e link), `.mcpb`, README, roteiro ajustado com uma IA real (inclui foto de inspiração) | G |
| 4 (feita) | O resto da criação: paredes, portas, janelas, cômodos, escadas, pontes, navios, baús, efeitos | M |
| 5 (feita) | Desenho de verdade: foto da cena na prévia da conversa | M |
| 6 (feita) | Plugin do Claude Code com o atalho de criar cena | P |

**Fora da 2.20:** mexer na partida em jogo, monstros e o mapa do mundo pelo MCP.

**Testes:** cada ferramenta vira ações validadas (unitário); jogador, origem, host e chave errados recusados; cena do mestre e cena em combate intocadas; desfazer; nenhum dado de jogador na saída; e um cliente MCP real montando a cena do exemplo, no `npm test`.

## 12. Decisões do dono (2026-12-23)

1. **Alcance:** só o mapa, e só em cenas da IA ou em cópias. **Sim.** Monstros, talvez no futuro.
2. **Chave guardada:** exceção ao ADR-04 para o app lembrar a chave da IA. **Sim.**
3. **Cena da IA já aberta:** ela continua ajustando, fora de combate. **Sim.**
4. **Imagem:** começar pela planta. **Sim**, com a foto também na 2.20 (fase 5).
5. **2.20:** **todas as fases**, com todos os itens de criação do mapa.
6. **Cachoeira:** item próprio no backlog. **Sim** (B-79, feito na 2.20).

Acrescentado pelo dono: prévia na conversa, no programa de IA dele (não no app), e foto como inspiração (seção 5).

## Fontes

Protocolo e SDK:
- Revisão 2026-07-28: [Streamable HTTP](https://modelcontextprotocol.io/specification/2026-07-28/basic/transports/streamable-http), [mudanças](https://modelcontextprotocol.io/specification/2026-07-28/changelog), [autorização](https://modelcontextprotocol.io/specification/2026-07-28/basic/authorization), [ferramentas e imagens no resultado](https://modelcontextprotocol.io/specification/2026-07-28/server/tools)
- [Extensão de skills](https://modelcontextprotocol.io/extensions/skills/overview)
- SDK TypeScript v2: [HTTP](https://ts.sdk.modelcontextprotocol.io/v2/serving/http), [Express](https://ts.sdk.modelcontextprotocol.io/v2/serving/express), [clientes antigos](https://ts.sdk.modelcontextprotocol.io/v2/serving/legacy-clients), [skills](https://ts.sdk.modelcontextprotocol.io/v2/servers/skills); versões no registro do npm

- Prévia na conversa: [MCP Apps](https://modelcontextprotocol.io/extensions/apps/overview), [quem aceita cada extensão](https://modelcontextprotocol.io/extensions/client-matrix), [imagens no Claude Code](https://code.claude.com/docs/en/mcp); relatos de usuários, não oficiais: [Claude Desktop](https://github.com/anthropics/claude-code/issues/53256), [Codex](https://github.com/openai/codex/issues/1619)

Clientes:
- [Claude Code](https://code.claude.com/docs/en/mcp) e [plugins](https://code.claude.com/docs/en/plugin-marketplaces)
- Claude Desktop: [conectores e extensões](https://claude.com/docs/connectors/custom/add-unlisted), [formato MCPB](https://github.com/modelcontextprotocol/mcpb)
- [Codex e ChatGPT](https://developers.openai.com/codex/mcp)
- [VS Code](https://code.visualstudio.com/docs/agent-customization/mcp-servers), [Cursor](https://cursor.com/docs/mcp), [Gemini CLI](https://github.com/google-gemini/gemini-cli/blob/main/docs/tools/mcp-server.md)
