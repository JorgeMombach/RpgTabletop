# Spec — Jamal's Tabletop (antes: Simulador de Encontros)

## 1. Objetivo
Ferramenta para conduzir **combates** de RPG de mesa (base D&D 5e) entre o mestre e os jogadores, cada um na sua máquina. O sistema é um **registro compartilhado**, não um motor de regras: ele guarda vida, iniciativa, slots de magia, mapa e posição dos tokens. **Todo cálculo (dano, cura, movimento, alcance) é feito pelas pessoas**, conforme as fichas manuais.

O estado vive na memória do servidor e some quando ele é desligado; para continuar outro dia, o mestre salva e carrega um arquivo de sessão (ADR-17). O app do mestre também salva sozinho, a cada 5 minutos e ao fechar, e ao abrir oferece continuar (ADR-37).

**Fora de escopo:** cálculo de ataque/dano, validação de movimento, login/senha, banco de dados, hospedagem dedicada (por ora; ver B-04 no backlog). *(Na Fase 1 também ficavam de fora ficha, CA e névoa de guerra; vieram depois, sempre como registro: a mesa decide, o app guarda.)*

## 2. Conceitos
- **Sessão:** o servidor rodando na máquina do mestre. Jogadores entram e ficam conectados enquanto ele estiver de pé — atravessa várias batalhas.
- **Batalha (campo de batalha):** mapa + mobs + iniciativa. O mestre monta, conduz e **limpa** ao final para montar a próxima, sem derrubar ninguém da sessão.
- **Aliado:** personagem de um jogador. Pertence à sessão, não à batalha — sobrevive à limpeza do campo.
- **Mob:** inimigo criado pelo mestre. Pertence à batalha.
- **Template:** "modelo" de mob (bestiário da sessão) usado para gerar N mobs iguais.

## 3. Papéis e permissões
- **Mestre = quem hospeda.** É a pessoa que roda o servidor. O papel é atribuído automaticamente a quem acessa pela **própria máquina do servidor** (`localhost` / `127.0.0.1` / `::1`) **ou a quem entra com a chave de mestre** (`?gm=`, ADR-12; no Docker só a chave vale). Não existe escolha de papel na tela de entrada.
- **Jogadores = todos que se conectam de outra máquina.** Informam apenas o **nome**.
- **Capacidade:** 1 mestre + **até 6 jogadores** (o uso esperado é de 4 a 5; o limite é configurável por `MAX_PLAYERS`, padrão 6). Quem passar do limite recebe "sala cheia".

| Ação | Mestre | Jogador |
|---|---|---|
| Montar/limpar campo de batalha, mapa e grid | ✅ | ❌ |
| Criar templates e mobs | ✅ | ❌ |
| Ver e alterar vida dos mobs | ✅ | ❌ (não recebe HP de mob) |
| Remover mob | ✅ | ❌ |
| Mover tokens | todos | só o próprio |
| Criar o próprio aliado | ✅ | ✅ |
| Alterar vida / slots / magias de aliado | todos | só o próprio (controle total) |
| Controlar iniciativa e turnos | ✅ | rola/informa a própria iniciativa |
| Rolar dados | ✅ (pode rolar oculto) | ✅ |

Permissões são **validadas no servidor**; o estado enviado a cada cliente é **filtrado pelo papel**.

## 4. Modelo de dados (em memória, no servidor)

> Retrato da Fase 1 (com acréscimos até o E19), guardado para o porquê das regras. O modelo atual, bem maior (cenas, terreno, relevo, piso, paredes, objetos, névoa, clima, diário, fichas…), está em `shared/src/types.ts` (`GameState`, `ClientState`).

```ts
type State = {
  players: { id; name; role: "gm" | "player"; connected: boolean }[];
  templates: { id; name; hpMax; dexMod; avatar?; notes? }[];
  allies: Combatant[];                 // da sessão
  battle: {
    map: { image: string | null; showGrid: boolean; cellPx: number;
           offsetX: number; offsetY: number; feetPerCell: 5;
           rotation: 0 | 90 | 180 | 270; imageScale: number }; // E17: só a imagem gira/escala
    mobs: Combatant[];                 // da batalha
    npcs: Combatant[];                 // da batalha, neutros (E15)
    effects: MapEffect[];              // E19: { name, preset, color, area, ownerId, casterId, rounds, concentration, active }
    combat: { active: boolean; round: number; turnIndex: number; order: string[] };
  };
  log: { ts; author; text; hidden?: boolean; system?: boolean }[]; // system = aviso da mesa (E15)
};

type Combatant = {
  id; name; type: "ally" | "mob" | "npc";
  ownerId?: string;                    // jogador dono (aliado)
  templateId?: string;
  hp: number; hpMax: number;           // vida é só um número
  dexMod: number;                      // usado só na iniciativa
  avatar?: string; color: string;
  pos: { col: number; row: number } | null;
  initiative: number | null; initRoll: number | null;
  spellSlots?: Record<1|2|3|4|5|6|7|8|9, { max: number; used: number }>; // aliado
  spells?: { name: string; level: number; note?: string }[];             // aliado
  conditions: { id; name: string; rounds: number | null }[];             // E15
};
```

## 5. Funcionalidades

### F1 — Sessão e conexão
- Mestre abre o **app do mestre** (ADR-18), que sobe o servidor e mostra a mesa numa janela própria em `localhost`; os endereços para os jogadores (IPs da LAN e da VPN, ex.: `http://100.x.x.x:3000`) aparecem no painel. Pelo código (`npm start`) ou no Docker, o mestre usa o navegador (no Docker, com a chave de mestre).
- Jogadores acessam pelo endereço do mestre (LAN ou VPN).
- O papel vem da origem da conexão: loopback → mestre; qualquer outra → jogador. Entrada pede só o nome.
- Lista de conectados visível (mestre destacado, jogadores com status online/offline).
- **Reconexão:** o cliente guarda um `sessionToken` no `localStorage`; ao recarregar a página ou cair a conexão, volta como o mesmo jogador e com o mesmo personagem.

### F2 — Mobs (mestre)
- **Templates:** nome, HP máx, mod DES, avatar, notas.
- **"Adicionar à batalha" com quantidade N** → "Goblin 1"…"Goblin N", HP cheio. Mob avulso também possível.
- **Vida:** campo numérico editável + botões **− (dano)** e **+ (cura)** com um campo de valor. O mestre calcula o dano; o sistema só subtrai/soma.
- HP chegou a 0 → token fica marcado como abatido (cinza/✕) **apenas para o mestre**; o sistema **não remove sozinho**.
- **Remover mob:** botão do mestre → sai do mapa, da iniciativa e da lista. Confirmação simples ou "Desfazer" por alguns segundos.

### F3 — Aliados (jogadores)
O jogador é **dono e único gestor** do estado do próprio personagem. O sistema não pede aprovação do mestre nem valida nada: o que o jogador define é o que vale (a mesa confia na ficha).

- Jogador cria o próprio personagem: nome, HP máx, mod DES, avatar. **Tudo editável a qualquer momento** (inclusive HP máx e slots máximos — subiu de nível, muda ali).
- **Vida:** −/+ e edição direta do número.
  - Botão **"Vida cheia"** → `hp = hpMax`.
- HP 0 → aparece como "caído" (só visual); continua na iniciativa.
- **Slots de magia:** níveis 1–9, `max` editável e checkboxes de usados.
  - Marcar/desmarcar qualquer slot livremente (gastar ou recuperar um slot específico).
  - Botão **"Recuperar slots"** → zera os usados de todos os níveis.
- Botão **"Restaurar tudo"** → vida cheia + todos os slots recuperados (equivale a um descanso longo, mas o app não impõe a regra — é decisão do jogador).
- Como aliados pertencem à **sessão**, vida e slots atravessam as batalhas até o próprio jogador restaurar.
- **Lista de magias:** lista livre (nome, nível, nota), só referência.
- Atributos e o restante do personagem ficam na **ficha manual**, fora do app.

### F4 — Mapa, grid e tokens
- Mestre faz upload da imagem do mapa (PNG/JPG/WebP). Sem imagem → fundo liso.
- **Grid** opcional (mostrar/ocultar), com escala **1 quadrado = 5 pés**.
- **Calibração:** mestre ajusta tamanho da célula e offset (sliders) ou arrasta um retângulo sobre 1 quadrado (ou N quadrados informando N) e o app calcula a escala.
- Zoom (scroll) e pan.
- **Tokens:** avatar circular (upload redimensionado no cliente para ~128px) ou círculo colorido com iniciais. Borda diferencia aliado/mob; token do turno atual destacado.
- **Movimento livre:** arrastar com snap no grid e sincronizar. **Sem limite nem contagem de deslocamento** — cada um respeita a própria ficha. Com a regra da mesa *Movimento só na sua vez* ligada pelo mestre, em combate o jogador só move os próprios tokens na sua vez (ainda sem contar deslocamento).
- **Régua (só medição, sem validação):** clicar e arrastar mostra a distância em pés para todos; serve para conferir alcance de magia/ataque e quanto andou. Diagonal pela regra padrão do 5e (5 pés).

### F5 — Iniciativa e turnos
- Iniciativa = **d20 + mod DES**.
- Mestre: "Rolar iniciativa dos mobs" (opção de uma rolagem por template).
- Jogador: "Rolar" no próprio personagem **ou** digita o valor (dado físico).
- Ordem: total desc → empate por mod DES desc → empate restante por ordem manual (arrastar).
- **Iniciar combate** (round 1) → **Próximo / Anterior** turno; virar o último incrementa o round.
- Mob/aliado que entra no meio do combate é inserido na posição certa sem resetar o turno. Mob removido sai da ordem.

### F6 — Dados
- Botões **d4, d6, d8, d10, d12, d20, d100**, com quantidade e modificador.
- Expressão livre: `1d20+5`, `2d6+1d4+3`.
- **Vantagem / Desvantagem** no d20.
- Mostra cada dado + total; destaque para 20 e 1 naturais.
- Rolagem feita no servidor; **log compartilhado** com autor e horário; mestre pode rolar oculto.

### F7 — Ciclo da batalha (encerrar e limpar)
- **Encerrar combate:** para a iniciativa (zera round/ordem), mantém mapa e mobs — útil se a luta "pausa".
- **Limpar campo de batalha** (mestre, com confirmação):
  - **Remove:** tudo o que é da cena aberta: imagem do mapa; mobs e NPCs; terreno, relevo, pisos e correntezas; paredes, casas, pontes, escadas e navios; objetos, tochas e baús (com o conteúdo); efeitos, desenhos e marcadores; clima e névoa; posições dos personagens. E ainda os conjurados (até os dos jogadores), a iniciativa e as rodadas.
  - **Mantém:** jogadores conectados, aliados com vida/slots/magias atuais, configuração do grid, log de dados, as outras cenas, o diário e o mapa do mundo.
  - **Não tem desfazer.** O aviso diz isso e lista tudo o que sai; a lista (`client/src/sceneLosses.ts`) é a mesma do aviso de apagar cena, e campo novo na cena sem linha nela não compila.
  - Checkbox **"Manter bestiário (templates)"** — marcado por padrão, para reaproveitar mobs na próxima luta.
- Após limpar, o mestre já pode subir novo mapa e novos mobs; aliados reaparecem no mapa quando posicionados de novo.

## 6. Eventos Socket.IO

> Retrato até o E19. A lista atual das ações (`ActionPayloads`, `LIMITS`) e dos eventos servidor → cliente (`ServerToClientEvents`: também `journal`, `terrain`, `relief`, `floors`, `handout`, `ping`, `sound:sfx`, `fx:hp`, `view:preview`) está em `shared/src/events.ts`.

Cliente → servidor:
`session:join {name, sessionToken?}` (papel definido pelo servidor),
`session:export` e `session:import {arquivo}` (mestre, E18; o app carrega por HTTP, `POST /sessao`, porque a sessão passa do limite de mensagem do socket),
`battle:setMap {image | null}`, `battle:grid {showGrid?, cellPx?, offsetX?, offsetY?}`, `battle:clear {keepTemplates}`,
`template:upsert|remove`, `mob:addFromTemplate {templateId, qty}`, `mob:add`, `mob:remove`, `mob:restore` (mob ou NPC),
`npc:add`, `npc:addFromTemplate {templateId}`, `condition:add {id, name, rounds?}`, `condition:remove {id, conditionId}`,
`effect:add {name, preset, color?, area, casterId?, rounds?, concentration?}`, `effect:toggle {id, active}`, `effect:remove {id}` (E19),
`ally:create`, `ally:remove`, `combatant:update {id, ...campos}`, `hp:change {id, delta}`, `hp:set {id, value}`, `hp:full {id}`,
`token:move {id, pos}` (recusa casa ocupada), `ruler:update` e `area:update {kind, origin, angle, feet}` (efêmeros),
`slot:set {id, level, used|max}`, `slots:restore {id}`, `ally:restoreAll {id}`, `spell:add|remove`,
`init:roll {id}`, `init:rollMobs {grouped?}`, `init:set {id, value | null}`, `init:move {id, toIndex}`, `init:rerollAll {grouped?}`, `combat:start|next|prev|end`,
`dice:roll {expr, mode?: "adv"|"dis", hidden?, asId?, kind?: "attack"|"damage", crit?}`, `roll:request {label, playerIds}`, `roll:cancel`, `reaction:use` (E16).

Toda ação responde por ack com `{ ok: true, ids? }` ou `{ ok: false, error }` (mensagem pronta para o usuário).

Servidor → cliente:
`state:full` (filtrado por papel), `map:image` (só quando a imagem muda, ou quando o cliente pede de novo com `map:imageRequest` por ter ficado com a versão velha), `ruler:update`, `area`, `toast`, `error`.

## 7. Layout
```
┌──────────────┬─────────────────────────────┬──────────────┐
│ Iniciativa   │                             │ Selecionado  │
│ round/turno  │            MAPA             │ vida −/+     │
│ [◀] [▶]      │      (tokens + régua)       │ slots/magias │
├──────────────┤                             ├──────────────┤
│ Bestiário/   │                             │ Dados + log  │
│ Mobs (mestre)│                             │              │
│ Aliados      │                             │              │
└──────────────┴─────────────────────────────┴──────────────┘
[Encerrar combate] (Iniciativa) · [Limpar campo] (Iniciativa; desde a 0.31)
```

---

## 8. ADRs

- [ADR-01 — Topologia: mestre como host (cliente-servidor)](docs/adr/ADR-01-topologia-mestre-como-host.md)
- [ADR-02 — Conectividade remota via VPN mesh](docs/adr/ADR-02-conectividade-remota-via-vpn-mesh.md)
- [ADR-03 — Stack: TypeScript, Node + Express + Socket.IO, Vite + React](docs/adr/ADR-03-stack-typescript-node-express-socket-io.md)
- [ADR-04 — Estado em memória, sem persistência](docs/adr/ADR-04-estado-em-memoria-sem-persistencia.md)
- [ADR-05 — Sincronização por estado completo filtrado por papel](docs/adr/ADR-05-sincronizacao-por-estado-completo-filtrado-por.md)
- [ADR-06 — Sistema como registro, sem motor de regras](docs/adr/ADR-06-sistema-como-registro-sem-motor-de.md)
- [ADR-07 — Rolagem de dados no servidor](docs/adr/ADR-07-rolagem-de-dados-no-servidor.md)
- [ADR-08 — Mapa com Konva (react-konva)](docs/adr/ADR-08-mapa-com-konva.md)
- [ADR-09 — Identidade sem autenticação; mestre definido por ser o host](docs/adr/ADR-09-identidade-sem-autenticacao-mestre-definido-por.md)
- [ADR-10 — Capacidade: 1 mestre + até 6 jogadores](docs/adr/ADR-10-capacidade-1-mestre-ate-6-jogadores.md)

Cada ADR tem o próprio arquivo em [docs/adr/](docs/adr/README.md); os da Fase 2 e 3 estão nas seções 12 e 14, e os seguintes só lá:

- [ADR-19 — Mapa desenhado na placa de vídeo (WebGL2), dentro do palco Konva](docs/adr/ADR-19-mapa-desenhado-na-placa-de-video.md)
- [ADR-20 — Alterações não salvas contadas no servidor](docs/adr/ADR-20-alteracoes-nao-salvas-contadas-no-servidor.md)
- [ADR-21 — Resolução dinâmica e qualidade do mapa para computador fraco](docs/adr/ADR-21-resolucao-dinamica-e-qualidade-do-mapa.md)
- [ADR-22 — Desenho novo aprovado em página de teste antes de entrar no app](docs/adr/ADR-22-desenho-novo-aprovado-em-pagina-de-teste.md)
- [ADR-23 — Contexto para agentes: núcleo pequeno, passo a passo sob demanda](docs/adr/ADR-23-contexto-para-agentes.md)
- [ADR-24 — Saídas do mapa em blocos apresentados direto da placa](docs/adr/ADR-24-saidas-do-mapa-em-blocos.md)
- [ADR-25 — Gerador de cena determinístico, no shared, sempre em cena nova](docs/adr/ADR-25-gerador-de-cena-deterministico.md)
- [ADR-26 — Navio como peça do mapa, com o convés no chão](docs/adr/ADR-26-navio-como-peca-do-mapa.md)
- [ADR-27 — Mundo como fundo de cena, guardado em dados e com desenho próprio](docs/adr/ADR-27-mundo-como-fundo-de-cena.md) (revisto: o mundo saiu das cenas)
- [ADR-28 — Casa de telhado como peça do mapa](docs/adr/ADR-28-casa-de-telhado-como-peca-do-mapa.md)
- [ADR-29 — MCP dentro do servidor do mestre, só para montar cenas](docs/adr/ADR-29-mcp-dentro-do-servidor-do-mestre.md)
- [ADR-30 — Andares dentro da cena, e cada pessoa recebe só o dela](docs/adr/ADR-30-andares-dentro-da-cena.md)
- [ADR-31 — Git Flow, e publicação por ambiente (dev e prod)](docs/adr/ADR-31-git-flow-e-cd-por-ambiente.md)
- [ADR-32 — Disposição da tela: colunas ou mapa aberto](docs/adr/ADR-32-disposicao-da-tela.md)
- [ADR-33 — Temas da interface por variáveis de CSS](docs/adr/ADR-33-temas-por-variaveis-de-css.md)
- [ADR-34 — Numeração 0.x até o app começar a ser vendido](docs/adr/ADR-34-numeracao-0-x-ate-comecar-a-vender.md)
- [ADR-35 — Repositório público só para os downloads](docs/adr/ADR-35-repositorio-publico-so-para-os-downloads.md)
- [ADR-36 — Instalador do Windows que se atualiza](docs/adr/ADR-36-instalador-do-windows-que-se-atualiza.md)
- [ADR-37 — Salvamento automático da mesa no app do mestre](docs/adr/ADR-37-copias-automaticas-da-mesa.md)

---

## 9. Entregáveis

Estimativa total: **~2 a 3 semanas** para 1 dev em ritmo normal.

### E1 — Fundação e sessão  *(~2–3 dias)*
Monorepo TS (shared/server/client), Express + Socket.IO + Vite/React, papel por origem da conexão (loopback = mestre), entrada só com nome, limite de jogadores, lista de conectados, reconexão por `sessionToken`, filtro de estado por papel, validação de permissões no servidor, endereços de acesso impressos no console.

**Pronto quando:**
- `npm run build && npm start` sobe tudo na porta 3000, abre o navegador do mestre e lista os endereços para os jogadores.
- Quem acessa por `localhost` é mestre; quem acessa de outra máquina é jogador, sem opção de escolher.
- Mestre + 5 jogadores em máquinas diferentes (LAN **e** via Tailscale) entram simultaneamente e veem a lista de conectados.
- O 7º jogador recebe "sala cheia" (com limite padrão 6).
- Recarregar a página mantém o jogador com a mesma identidade e personagem.

### E2 — Combatentes e vida  *(~2–3 dias)*
Templates, adicionar N mobs, mob avulso, aliados, −/+ e edição direta de vida, marcação de 0 HP, remoção manual de mob com desfazer.

**Pronto quando:**
- Template "Goblin" × 4 gera Goblin 1–4 com HP cheio.
- Mestre altera vida de mob; jogador **não recebe** HP de mob em nenhum payload (conferido no DevTools).
- Jogador altera a vida do próprio aliado e não consegue alterar a de outro (rejeitado pelo servidor).
- "Vida cheia" leva o HP ao máximo; jogador edita o próprio HP máx livremente.
- Mob com 0 HP fica marcado e só sai quando o mestre remove; desfazer restaura.

### E3 — Dados  *(~1–2 dias)*
Botões d4–d100 com quantidade e modificador, expressão livre, vantagem/desvantagem, log compartilhado, rolagem oculta do mestre.

**Pronto quando:**
- `2d6+1d4+3` mostra cada dado e o total correto.
- Vantagem rola 2d20 e usa o maior; desvantagem, o menor.
- Rolagem aparece no log de todos com autor e horário; rolagem oculta aparece só para o mestre.

### E4 — Mapa e tokens  *(~3–4 dias)*
Upload de mapa, grid opcional, calibração, zoom/pan, upload de avatar, tokens com drag + snap, permissões de movimento, régua sincronizada.

**Pronto quando:**
- Mestre sobe um mapa e ele aparece para todos.
- Calibrando sobre um quadrado do mapa, o grid se alinha à imagem.
- Jogador arrasta só o próprio token; o movimento aparece nos outros em < 1 s.
- Régua sobre 6 quadrados em linha reta mostra 30 pés, visível para todos.
- Token sem avatar mostra iniciais; aliado e mob são distinguíveis.

### E5 — Iniciativa e turnos  *(~2 dias)*
Rolagem (mobs em lote, opção por template), valor manual, ordenação e desempate, reordenação manual, iniciar/próximo/anterior/encerrar, rounds, entrada no meio do combate, destaque do turno no mapa e na lista.

**Pronto quando:**
- Ordem respeita total e desempata por mod DES.
- Virar o último turno incrementa o round.
- Mob adicionado no meio do combate entra na posição correta sem mudar o turno atual; mob removido sai da ordem.
- Token do turno atual fica destacado para todos.

### E6 — Magias  *(~1–2 dias)*
Slots 1–9 com máximo e usados, recuperar slots, restaurar tudo, lista de magias de referência.

**Pronto quando:**
- Jogador define slots máximos e marca/desmarca usados livremente; todos veem a atualização.
- "Recuperar slots" zera os usados de todos os níveis.
- "Restaurar tudo" deixa vida cheia e todos os slots disponíveis num clique.
- Vida e slots se mantêm após "Limpar campo de batalha" até o jogador restaurar.
- Magias podem ser adicionadas/removidas e aparecem para o dono e o mestre.

### E7 — Ciclo da batalha e acabamento  *(~1–2 dias)*
Encerrar combate, limpar campo de batalha (com opção de manter bestiário), confirmação, ajustes de layout e usabilidade, README de como rodar (incluindo Tailscale e liberação de porta no firewall).

**Pronto quando:**
- "Limpar campo" remove mapa, mobs, iniciativa e posições; jogadores **continuam conectados** e aliados mantêm vida/slots/magias.
- Com "manter bestiário" marcado, templates continuam disponíveis; desmarcado, somem.
- Logo em seguida o mestre monta uma nova batalha (novo mapa + mobs) sem reiniciar nada.
- README permite a outra pessoa rodar o servidor do zero.

### Definição de pronto (vale para todos)
- Funciona com 1 mestre + 5 jogadores simultâneos em máquinas diferentes, com atualizações chegando em < 1 s.
- Permissões validadas no servidor, não só escondidas na UI.
- Sem erros no console em uso normal.
- Tipos de eventos definidos em `/shared`.

## 10. Em aberto
- ~~Iniciativa em grupo por template~~ — decidido no E5: opção no painel, desligada por padrão.
- Jogadores veem algum indicador vago do estado do mob ("ferido") ou nada? — **hoje: nada** (só o ✕ é do mestre). Fácil de adicionar se a mesa quiser.
- ~~Tokens maiores que 1 quadrado (Grande 2×2)~~ — feito depois: tamanho por combatente (`size`, de miúdo a imenso).
- ~~Limpar campo também limpa o log de dados?~~ — decidido no E7: **não**, o log continua.

---

# Fase 2 — Distribuição

Objetivo: quem desenvolve gera os pacotes; **quem mestra só baixa e dá dois cliques**. Nada de instalar Node, rodar `npm` ou abrir terminal. A conectividade remota continua sendo a VPN (ADR-02): o executável sobe o servidor, não a rede.

## 11. Fluxo de versionamento

*Trocado depois da 2.27.0 pelo Git Flow do [ADR-31](docs/adr/ADR-31-git-flow-e-cd-por-ambiente.md); como se faz hoje está em [docs/git-flow.md](docs/git-flow.md). O texto abaixo é o da Fase 2.*

- `master` = sempre jogável. O estado atual (E1–E7) entra direto na `master` e recebe a tag **`v1.0.0`**.
- Daqui pra frente: uma branch por entregável (`feat/e8-preparacao`, `feat/e9-docker`…), merge na `master` via PR.
- Versões em **semver**: `vMAJOR.MINOR.PATCH`. Cada tag na `master` gera uma release (E11).

## 12. ADRs da Fase 2

- [ADR-11 — Executável com Node SEA (Single Executable Application) — *substituído pelo ADR-18 na 2.0*](docs/adr/ADR-11-executavel-com-node-sea.md)
- [ADR-12 — Chave de mestre como alternativa ao loopback](docs/adr/ADR-12-chave-de-mestre-como-alternativa-ao.md)
- [ADR-13 — Docker como forma secundária de rodar](docs/adr/ADR-13-docker-como-forma-secundaria-de-rodar.md)
- [ADR-14 — CI/CD no GitHub Actions — *publicação substituída pelo ADR-31*](docs/adr/ADR-14-ci-cd-no-github-actions.md)
## 13. Entregáveis da Fase 2

Estimativa total: **~1 a 1,5 semana** para 1 dev.

### E8 — Preparação para distribuição  *(~1–2 dias)*
Ajustes no código que o Docker e o executável precisam.
- `version` no `package.json` (1.0.0) exibida na UI (rodapé/tela de entrada) e no console.
- **Chave de mestre** (ADR-12): geração/`GM_KEY`, link no console, `?gm=` na entrada, guardada no `localStorage`; flag `GM_LOOPBACK`.
- Configuração única por variáveis de ambiente **e** argumentos (`--port`, `--max-players`, `--no-open`).
- **Porta ocupada:** em vez de encerrar, tenta a próxima livre (3001, 3002…) e avisa qual usou.
- `PUBLIC_URLS` para sobrescrever os endereços de convite.
- `GET /healthz` (para o healthcheck do Docker).
- Encerramento limpo (`Ctrl+C`/`SIGTERM` fecha sockets e sai).
- Build do servidor com **esbuild** num único arquivo (`dist/server.cjs`), sem depender do `tsx` em produção.

**Pronto quando:**
- `node dist/server.cjs` sobe o app completo sem `node_modules` do servidor.
- Abrir `/?gm=<chave>` de outra máquina entra como mestre; chave errada entra como jogador.
- Com a 3000 ocupada, o app sobe na 3001 e mostra os endereços certos.
- Testes antigos + novos (chave de mestre, porta, healthz) passando.

### E9 — Imagem Docker  *(~1 dia)*
- `Dockerfile` multi-stage: estágio de build (instala, testa, compila client + bundle do servidor) e estágio final mínimo (`node:22-alpine`, só `server.cjs` + client), rodando como usuário não-root.
- `.dockerignore`, `HEALTHCHECK` usando `/healthz`, `GM_LOOPBACK=0` por padrão na imagem.
- `docker-compose.yml` de exemplo com porta, `GM_KEY` e `PUBLIC_URLS`.
- Seção no README: rodar com Docker, achar o link do mestre nos logs.

**Pronto quando:**
- `docker build` gera imagem < 200 MB e `docker run -p 3000:3000` sobe o app.
- Mestre entra pelo link com chave; jogadores de outra máquina entram pela LAN/VPN.
- Container fica "healthy" e para em < 5 s com `docker stop`.

### E10 — Executável  *(~2 dias)*
- Script `npm run package` que gera, via Node SEA (ADR-11), `simulador-encontros-<versao>-win-x64.exe` (e `linux-x64`, `macos-arm64`).
- Client compilado embutido no executável (servido da memória, sem pasta extra).
- Ao abrir: janela de console com nome/versão, endereços para os jogadores, link do mestre e "feche esta janela para encerrar a sessão"; navegador do mestre abre sozinho.
- Ícone e metadados do executável no Windows (nome, versão).
- README: "Para quem vai mestrar" — baixar, dois cliques, aviso do SmartScreen, liberar firewall, Tailscale.

**Pronto quando:**
- Numa máquina Windows **sem Node instalado**, dois cliques no `.exe` sobem a sessão e o navegador abre como mestre.
- Jogadores em outra máquina (LAN e Tailscale) conectam normalmente.
- Fechar a janela encerra o servidor.
- Executável ≤ 150 MB. (Revisto no E11: o Windows fica em ~93 MB, mas o executável Linux deu 123 MB — ~120 MB são o próprio binário do Node para Linux; o app soma só ~3 MB.)

### E11 — CI/CD e releases  *(~1 dia)*
*A publicação por tag deu lugar à publicação por versão nova na `master` ([ADR-31](docs/adr/ADR-31-git-flow-e-cd-por-ambiente.md)).*
- Workflow de **PR**: `npm ci`, typecheck, testes, build.
- Workflow de **release** (tag `v*`): matriz Windows/Linux/macOS gerando os executáveis → anexados à GitHub Release com notas; build e push da imagem para `ghcr.io/<usuario>/<repo>` com tags `vX.Y.Z` e `latest`.
- `CHANGELOG.md` e proteção da `master` (merge só com CI verde).

**Pronto quando:**
- Abrir um PR mostra o check verde/vermelho.
- Criar a tag `v1.1.0` produz a release com os 3 executáveis e a imagem no GHCR, sem nenhum passo manual.

### E12 — (Opcional) Launcher com janela própria
Só se a janela de console incomodar: um launcher com botão iniciar/parar, endereços com "copiar", QR code para o celular e ícone na bandeja. Candidatos: Tauri com o executável do E10 como *sidecar*, ou uma página local servida pelo próprio app. Decidir depois de usar o E10 em sessões reais.

### Ordem sugerida
`E8 → E9 → E10 → E11`. O E8 destrava os outros dois; E9 e E10 são independentes entre si; o E11 automatiza o que E9 e E10 já fazem à mão.

---

# Fase 3 — Refinamento, UX e novas features

Objetivo: depois das primeiras sessões reais, corrigir o que incomodou, padronizar a interface e adicionar o que a mesa pediu. O app continua sendo um **registro, não um motor de regras** (ADR-06): nada abaixo calcula dano, acerto ou efeito de condição.

## 14. Decisões da Fase 3

- [ADR-15 — Mantine como biblioteca de componentes](docs/adr/ADR-15-mantine-como-biblioteca-de-componentes.md)
- [ADR-16 — Nome do produto: Jamal's Tabletop](docs/adr/ADR-16-nome-do-produto-jamal-s-tabletop.md)
- [ADR-17 — Salvar/carregar por arquivo (evolução do ADR-04)](docs/adr/ADR-17-salvar-carregar-por-arquivo.md)
- [ADR-18 — App do mestre com Electron (substitui o ADR-11)](docs/adr/ADR-18-app-do-mestre-com-electron.md)
### Regras definidas para as novas features
- **NPCs neutros:** terceiro tipo de combatente. Só o mestre cria, move e controla; **jogadores não veem a vida** (como mobs). Podem entrar na iniciativa.
  - Detalhes (E15): lista própria (`battle.npcs`); token em hexágono; criados avulsos ou a partir de um template (um NPC, sem número no nome, na paleta de cores neutra); *Rolar mobs* rola também para os NPCs (até a 2.0; desde o E21, NPCs rolam um a um); remover tem o mesmo *Desfazer* dos mobs.
- **Condições:** qualquer combatente pode ter condições (concentração, atordoado, caído…), com **duração opcional em rounds**, que **desconta 1 no início do turno de quem tem a condição**; ao chegar a 0, ela sai e aparece um aviso. Sem duração = fica até alguém tirar. O app não aplica efeito nenhum (ADR-06).
  - Detalhes (E15): iniciar o combate conta como início do turno de quem age primeiro; *voltar turno* não devolve rounds, e avançar de novo não desconta outra vez (B-84); pôr de novo uma condição que já existe só troca a duração; condições não são segredo (jogadores veem as de mobs e NPCs); o jogador mexe só nas do próprio personagem.
- **Efeitos no mapa (E19):** áreas persistentes com duração em rounds contada no turno de quem conjurou; efeitos de concentração somem quando o conjurador perde a condição *Concentração*.
- **Dados no combate:** com combate ativo, **jogador só rola na própria vez**; o mestre rola sempre e a rolagem fica **atribuída ao mob/NPC da vez** ("Goblin 2"), não ao nome do mestre. Fora de combate, todos rolam livremente.

## 15. Entregáveis da Fase 3

Ordem: **E13 → E14 → (E15, E16, E17 em qualquer ordem) → E19 → E18 → E20 → E12 → release 2.0.0**. O E20 (identidade visual) entrou antes do launcher para ele já nascer com a cara nova. O E19 (efeitos no mapa) vem antes do E18 para o arquivo salvo já incluir os efeitos. O E14 vem antes das features de interface para elas não serem feitas duas vezes.

### E13 — Correções e identidade
- **Bug:** slider de deslocamento X/Y no final volta o grid ao início (o valor máximo é igual ao tamanho do quadrado, que o servidor normaliza para 0). O slider deve ir só até um passo antes.
- **Bug:** contorno de seleção/turno **deslocado** nos tokens de inimigo (parece borda maior). Causa: o contorno é feito aumentando a forma; o círculo dos aliados cresce a partir do centro, mas o quadrado dos mobs cresce a partir do canto superior esquerdo. Desenhar o contorno com posição e tamanho calculados.
- **Bug:** textos e botões cortados nos painéis (ex.: iniciativa — "🎲 Rolar" e "Iniciar combate" cortados, texto do checkbox vazando). Causa: linhas com mais itens do que cabem nos ~280 px da coluna, que corta o excesso. Linhas compactas (🎲 só ícone com tooltip, campo estreito), botões que quebram linha e reticências em textos longos.
- Tooltips em toda abreviação (DES, ft, PV, d20, níveis de slot…).
- **Jogador cria só 1 personagem** (validado no servidor); o mestre continua criando aliados NPC à vontade.
- Botão **Editar** do personagem visível (já existe, mas está escondido): nome, vida máx., mod. DES, cor, avatar.
- Botão **Sair / trocar nome** (hoje o navegador lembra o nome e entra sozinho).
- Renomear para **Jamal's Tabletop** (ADR-16) e fabricante "Jorge Mombach" nos metadados do `.exe`.
- Documentação do que faltou na primeira sessão real: no aviso do Firewall do Windows a interface do **Tailscale é Privada** (marcar *Redes privadas* mesmo quando a rede de casa é Pública); o convidado precisa **trocar para a rede do mestre** no aplicativo do Tailscale; sintoma "fica carregando infinitamente" em *Problemas comuns*.

**Pronto quando:**
- Arrastar o deslocamento até o fim não faz o grid pular; a borda de mobs e aliados tem a mesma espessura.
- Nomes de 32 caracteres e a coluna lateral mais estreita não vazam em nenhum painel.
- Toda abreviação tem tooltip.
- Segundo `ally:create` de um jogador é recusado com mensagem clara (teste no servidor).
- Nome "Jamal's Tabletop" em interface, título da aba, console, `--help`, executável, release e README; CI e release verdes com os novos nomes de arquivo.

### E14 — Base de UX (Mantine)
- Mantine + tema (ADR-15): cores, tipografia, espaçamentos e componentes (botões, campos numéricos, modais, tooltips, notificações) padronizados em todo o app.
- **Painéis laterais redimensionáveis** (arrastar a borda), lembrando a largura por navegador.
- **Tela de entrada com arte** (imagem de fundo/ilustração com o nome do app).
- Guia curto de padrões de UI no `CLAUDE.md` (quais componentes usar para quê).

**Pronto quando:**
- Nenhum componente visual fora do tema (sem botões/campos "soltos" com CSS próprio).
- Painéis redimensionam entre um mínimo e um máximo sem quebrar o layout.
- Funciona em 1280 px e em janelas estreitas (≥ 1024 px) sem vazamento.

### E15 — NPCs neutros e condições
- Seção **NPCs** (mestre): criar avulso ou a partir do bestiário, vida, token com estilo próprio (nem círculo de aliado, nem quadrado de mob), entrada na iniciativa.
- **Condições** em qualquer combatente: lista de condições do 5e + texto livre, duração opcional em rounds, contagem regressiva no turno de quem tem (§14), aviso ao expirar. Aparecem no painel *Selecionado*, na iniciativa e como ícone/etiqueta no token.

**Pronto quando:**
- Jogador vê NPCs no mapa e na iniciativa, mas não recebe a vida deles (teste no servidor).
- "Atordoado (2)" passa a 1 e depois some nos turnos do combatente; condições sem duração não mudam.
- Limpar o campo remove NPCs (como mobs) e as condições dos que saem.

### E16 — Dados no combate
- **Trava por turno** (§14): com combate ativo, jogador fora da vez não rola (botões desabilitados + recusa no servidor); mestre rola sempre.
- **"Rolar como"**: rolagens do mestre ficam atribuídas ao combatente da vez (mob/NPC); o mestre pode trocar para outro ou para "Mestre".
- **Ataque e dano separados**: dois blocos na tela — *Ataque* (d20 + modificador, vantagem/desvantagem) e *Dano* (expressão) — e o log agrupa as rolagens por turno ("Goblin 2 — Ataque 17 · Dano 6").
- "Rolar iniciativa de novo para todos" (regra opcional de algumas mesas).

**Pronto quando:**
- Jogador fora da vez recebe recusa do servidor ao tentar rolar (teste) e vê o motivo na tela.
- Rolagem do mestre no turno do "Goblin 2" aparece no log como "Goblin 2".
- Ataque e dano de um mesmo turno aparecem juntos no log.

**Decidido (fora da vez e detalhes):**
- **Resistência = pedido do mestre:** *Pedir rolagem* com rótulo ("Resistência DES") para todos (os conectados) ou jogadores escolhidos; cada um rola **uma vez**. Quem está na vez também responde, com um teste (atacar não conta). O pedido some quando todos rolaram, quando o mestre cancela ou quando o turno muda. Fora disso, o jogador fora da vez não rola (nem os dados livres).
- **Reação = do jogador:** botão *Reação*, **1 por round** (como no 5e), libera a rolagem até o próximo turno; o log marca "Reação".
- **Rolagens do mestre ocultas por padrão** (ele desmarca para mostrar). A rolagem oculta continua só para o mestre.
- **Crítico:** 20 natural no ataque aparece destacado ("Crítico!") e o bloco de Dano vem com *Crítico* marcado, que dobra só a quantidade de dados (2d6+3 → 4d6+3); dá para desmarcar.
- **Rolar iniciativa de novo:** zera todas as iniciativas, rola mobs/NPCs na hora; jogadores rolam ou digitam de novo.
- Modificador do ataque digitado na hora (o navegador lembra o último); sem ataques salvos. O log agrupa por turno ("Round 2 · Goblin 2"); fora de combate as rolagens ficam soltas. "Rolar como" começa no combatente da vez se for do mestre (mob, NPC ou aliado dele); na vez de um jogador, "Mestre".

### E17 — Mapa: rotação, escala e áreas de magia
- **Rotacionar** a imagem do mapa em passos de 90°.
- **Redimensionar** a imagem (escala) independentemente do grid.
- **Formas de área** junto da régua, visíveis para todos como ela: **cone, esfera/círculo (raio), cilindro, linha e cubo** (as formas do D&D 5e), com tamanho em pés.

**Pronto quando:**
- Mapa girado 90° mantém o grid alinhado após recalibrar; escala muda o tamanho da imagem sem mexer nos tokens.
- Cone de 15 ft, esfera de 20 ft, linha de 30 ft e cubo de 10 ft aparecem com o tamanho certo no grid para todos.

**Decidido (E17):** rotação e escala mudam só a imagem (grid e tokens ficam); imagem nova ou campo limpo voltam a 0° e 100%. A área fica no mapa depois de soltar o mouse, até trocar de ferramenta ou apertar Esc; origem com precisão de meio quadrado (centro ou canto); cone com a largura igual à distância da origem, linha de 5 ft de largura, cubo com a origem no meio de uma face, cilindro desenhado como círculo tracejado (vista de cima). Junto: **dois tokens não ocupam a mesma casa** (o servidor recusa; soltar da lista numa casa ocupada vai para a livre mais perto).

### E19 — Efeitos persistentes no mapa
Áreas que **ficam** no mapa (Graxa, Teia, Névoa, Fogo, Água…), em vez de sumirem como as do E17. Vem antes do E18 para o arquivo salvo já nascer com os efeitos.
- **Criar:** na ferramenta *Área*, depois de posicionar, *Fixar como efeito*: nome, cor e duração opcional em rounds. Fica no estado do jogo, visível para todos.
- **Duração:** desconta 1 no **início do turno de quem conjurou** (como as magias do 5e); ao chegar a 0 o efeito some e todos recebem um aviso ("Teia de Ana acabou"). Sem duração = fica até alguém tirar.
- **Concentração:** o efeito pode ser marcado como de concentração. Se o conjurador perder a condição *Concentração* (ex.: falhou na resistência e alguém a tirou), o efeito some junto, com aviso. Ao criar um efeito de concentração, o conjurador ganha a condição se ainda não tiver.
- **Ligar/desligar:** o efeito pode ficar desligado sem ser apagado (ex.: a graxa antes de pegar fogo; um "Fogo" preparado que o mestre liga depois). Desligado aparece apagado para o mestre e para quem o criou (que pode religar) e some para os outros jogadores (B-84).
- **Quem vê (B-84):** com a névoa, o jogador recebe o efeito se alguma casa da área já foi vista, e sempre os que ele criou; o que anda com alguém que ele não vê, só se o centro foi visto.
- **Permissões:** mestre cria, liga/desliga e remove qualquer efeito (inclusive os de inimigos); jogador só os que criou, em nome do próprio personagem.
- **Painel de efeitos:** lista com nome, quem conjurou, rounds restantes e ações (ligar/desligar, remover).
- O app só desenha (ADR-06): não calcula quem está dentro nem aplica terreno difícil ou dano.
- *Limpar campo* remove todos os efeitos.
- **Visual (decidido na implementação):** efeitos predefinidos com textura própria desenhada pelo app (sem arquivos de imagem, funciona offline): Fogo, Água, Graxa, Teia, Plantas, Raízes, Névoa, Gelo e Escuridão; Fogo, Água e Névoa são animados. *Personalizado* = só uma cor. A lista cresce acrescentando um desenho em `client/src/map/effectTextures.ts` e uma entrada em `EFFECT_PRESETS`. Os efeitos ficam numa camada semitransparente **entre o mapa e os tokens**.
- Efeito sem conjurador (ambiente, só o mestre) conta no início de cada round. Combatente que sai da batalha perde a concentração (os efeitos de concentração dele somem).

**Pronto quando:**
- "Teia (3)" de Ana passa a 2, 1 e some no início dos turnos de Ana, com aviso para todos; efeitos sem duração não mudam.
- Tirar a *Concentração* de Ana remove os efeitos de concentração dela, e só esses.
- Jogador não remove nem desliga efeito de outra pessoa (recusa no servidor, com teste); efeito desligado só chega a quem o criou.

### E18 — Salvar e carregar sessão
- **Exportar** (mestre): baixa um `.json` com personagens, bestiário, mobs/NPCs, mapa (imagem inclusa), grid e condições. O log não vai (B-54, 2.19): cada sessão de jogo começa com o log vazio.
- **Importar** (mestre): carrega um arquivo, valida, mostra o resumo e substitui o estado atual após confirmação. Jogadores reconectam e reencontram os personagens (ligados pelo nome).

**Pronto quando:**
- Exportar → fechar o app → abrir → importar recupera o estado completo.
- Arquivo inválido ou de formato futuro é recusado com mensagem clara (teste).

**Decidido (E18):** arquivo `.json` com `app: "jamals-tabletop"`, `format` (hoje 1), versão do app, data, jogadores (só id, nome e papel: **sem tokens de sessão nem chave de mestre**), numeração dos mobs e o estado do jogo inteiro (combate em andamento incluído; pedido de rolagem e reações não, porque valem só para o turno; o log também não, desde a 2.19: as rolagens são da noite de jogo, não da mesa, e o campo vai vazio para versões anteriores continuarem abrindo. Arquivo antigo que traz o log abre normalmente, e o log fica de fora sem ser lido). O servidor valida e copia campo por campo antes de trocar qualquer coisa: arquivo com erro não altera nada. Religação pelo nome (sem diferenciar maiúsculas): mestre do arquivo → mestre atual; jogador já conectado com o mesmo nome → religado na hora; os demais voltam offline e o **primeiro** que entrar com aquele nome assume o personagem. Exportar vai pelo socket (limite de mensagem de 50 MB, que só vale para o que o servidor recebe). Carregar vai por HTTP (`POST /sessao`): só o mestre, pela mesma regra do socket (loopback ou chave, página da própria mesa), conferido antes de ler o arquivo. O limite é de 250 MB (`LIMITS.sessionFileBytes`), igual ao salvar e ao carregar: acima dele o app não salva e diz o que fazer (o salvamento automático do app do mestre continua, ADR-37).

**Fichas em arquivo (2.13, [docs/design/salvar-importar.md](docs/design/salvar-importar.md)):** além da sessão inteira, personagens e monstros vão e voltam um por um (ou em lote) num arquivo `kind: "characters" | "monsters"`, só com a ficha (sem estado de batalha). Importar compara pelo id com a mesa e pergunta, com as diferenças à vista, se substitui, duplica ou pula; validado no servidor como o arquivo de sessão, com as permissões de sempre (jogador só mexe no que é dele, um personagem por jogador). A ficha anterior a uma troca feita por jogador fica só em memória, para o mestre desfazer.
- **Lembrete de salvar:** o menu do jogo (B-110) e o botão *Salvar* do topo mostram "Não salvo" quando algo mudou desde o último salvamento (jogadores entrando e saindo não contam). Fechar a aba do mestre nesse estado dispara o aviso do navegador; o texto desse aviso é do navegador e não pode ser personalizado nem ter botão "Salvar" — isso fica para o launcher (E12).

### E20 — Identidade visual "Grimório sombrio"
Repaginada da interface, que parecia genérica ("feita por IA"). Decidida num brainstorm com guia visual aprovado antes do código; a referência completa está em [docs/design/guia-visual.md](docs/design/guia-visual.md).
- **Clima** taverna/grimório, intensidade equilibrada: clima nas bordas, títulos e ícones; conteúdo limpo e legível.
- **Paleta** Grimório sombrio: tinta e couro escuros, bronze (ação principal e destaque), verde-cobre (secundária), sangue (perigo), texto em tons de pergaminho. Cores de combatentes e texturas de efeitos não mudam.
- **Tipografia:** Cinzel só em títulos (marca, títulos de painel e de janela); Alegreya Sans no resto (substitui a Inter). Desde o B-106 cada tema tem a sua fonte de título (ADR-33).
- **Componentes:** painel como "placa" de couro com cantoneiras de bronze e título em Cinzel com losango e filete; botões, selos, campos, barras de vida, condições, avisos e barras do topo e do mapa no novo estilo.
- **Ícones:** biblioteca Tabler (embutida) no lugar de todos os emoji.
- Mantidos: a marca do topo (agora com o d20 em bronze) e a tela de entrada.

**Pronto quando:** nenhuma tela usa emoji como ícone; paleta, fontes e placas seguem o guia; nada vaza com as colunas na largura mínima (260 px).

### E12 — App do mestre com janela própria (Electron, ADR-18)
- **Abrir:** dois cliques; tela de abertura (d20, nome, "Iniciando a mesa…"); o servidor sobe sozinho e a janela mostra a mesa como mestre. Sem botão Iniciar. Erro ao subir (porta bloqueada…): a tela de abertura mostra o motivo e **Tentar de novo**.
- **Convite:** o painel *Convidar jogadores* ganha **QR code** por endereço (vale também fora do app: Docker, código).
- **Fechar com alterações não salvas** (pedido na revisão do E18): modal do próprio app — "Você tem alterações não salvas. **Salvar e sair** / Sair sem salvar / Cancelar". *Salvar e sair* abre o "Salvar como" do sistema na pasta *Documentos/Jamal's Tabletop* com o nome de arquivo do E18 e fecha depois de gravar. Sem alterações: fecha direto.
- **Opções:** as mesmas da linha de comando/ambiente (porta, PUBLIC_URLS…); `--server-only` sobe sem janela (teste de fumaça da CI).
- **Distribuição:** Windows `.exe` portátil, macOS `.dmg` (arm64), Linux `.AppImage` (x64), nomes `jamals-tabletop-<versão>-<sistema>-<arch>`; Docker não muda. Checks da CI com os mesmos nomes (`Executáveis / win-x64`…).

**Pronto quando:**
- Abrir o app sobe a mesa sem terminal nem navegador; jogadores entram pelo endereço ou pelo QR code.
- Fechar com alterações não salvas mostra o modal; *Salvar e sair* grava o `.json` e fecha.
- A CI gera os três pacotes e o teste de fumaça (`--server-only`) passa nos três.

## 16. Fora do código (configuração e conhecimento)

- **Assinatura do executável:** sem certificado, o SmartScreen sempre mostra "Editor desconhecido"; os metadados do arquivo não mudam isso. Caminhos possíveis: **SignPath Foundation** (gratuito para projetos open source; exige licença open source no repositório) ou assinatura paga (ex.: Microsoft Trusted Signing). Mesmo assinado, o aviso só some com reputação de downloads.
- **Proteção do repositório público:** ruleset da `master` com *Require approvals: 1*, bypass só para **Repository admin** no modo *For pull requests only*; em *Settings → Actions*, exigir aprovação para workflows de PRs de contribuidores externos. Na `master`, só o dono dispensa a aprovação; desde o [ADR-31](docs/adr/ADR-31-git-flow-e-cd-por-ambiente.md), o trabalho entra pela `develop`, que é livre.
- **Aleatoriedade dos dados:** `crypto.randomInt` do Node no servidor (gerador criptográfico, uniforme), sem biblioteca externa (ADR-07).

# Fase 4 — Melhorias incrementais

Objetivo: depois de jogar com a 2.0, ir somando melhorias pequenas, **uma versão por entregável**, em vez de juntar tudo numa release grande. O ADR-06 continua valendo: o app registra, não aplica regras.

## 17. Versões da Fase 4

*Depois da 2.28.0 a numeração voltou para 0.x: a versão seguinte é a **0.29.0**, e a 1.0.0 fica para quando o app começar a ser vendido ([ADR-34](docs/adr/ADR-34-numeracao-0-x-ate-comecar-a-vender.md)). Novidade sobe o número do meio; correção, o último. A regra do MAJOR abaixo valeu até a 2.28.0.*

- **Correção** sobe o PATCH (2.0.1, 2.0.2…). **Entregável novo** sobe o MINOR (2.1.0, 2.2.0…; depois da 2.9.0 vem a 2.10.0). MAJOR (3.0.0) só se quebrar compatibilidade (ex.: arquivo de sessão antigo que deixa de abrir).
- O PR que fecha o entregável já leva a versão no `package.json` e a seção datada no CHANGELOG: o merge na `master` publica sozinho e cria a tag ([ADR-31](docs/adr/ADR-31-git-flow-e-cd-por-ambiente.md); passo a passo em [docs/git-flow.md](docs/git-flow.md)). Até a 2.27.0, quem publicava era a tag criada à mão.
- **Depois da 2.7.0:** as melhorias passam a entrar aos poucos numa branch contínua (`feat/melhorias-da-mesa`), com a lista viva em [docs/backlog.md](docs/backlog.md), e saem em versões que juntam vários itens quando o pacote fica bom (2.8.0 = blocos A–D do backlog; 2.9.0 = E–K; 2.10.0 = L–M; 2.11.0 = N; 2.12.0 = fases 0, 2, 3, 5 e 6 do plano de depois da 2.11). Desde a 2.16, uma branch por versão (`feat/ajustes-2.16`, `feat/ajustes-2.17`…), com os itens numerados `B-NN` no backlog; os feitos vão para `docs/historico/` no fechamento.

## 18. Entregáveis da Fase 4

Ordem: **2.0.1 → E21 → E22 → E24 → E25 → E26 → E23**. Regras de combate primeiro (mexem no jogo); depois a visibilidade dos dados (reclamação mais concreta); animações e som antes do celular (revisto depois da 2.2.0: o E23 é o maior e atende menos gente, e quem joga pelo celular já consegue jogar). Os detalhes de cada um são fechados no início do entregável. O E26 entrou depois da 2.4.0: melhorias que apareceram jogando, antes do celular.

### 2.0.1 — Correções do app
- **macOS:** o `executableName` (sem apóstrofo) também renomeava o pacote para `jamals-tabletop.app`; agora vale só para Windows e Linux, e o Mac fica com `Jamal's Tabletop.app` (o que o README manda liberar com `xattr`). Disco do `.dmg` e pasta de dados do app com o nome do produto.
- **Windows:** abrir o `.exe` portátil de novo com o app aberto apagava os arquivos da mesa em uso (ver ADR-18). Front dentro do `app.asar` e tela de abertura no `.exe`.

### E21 — Quem está na luta  *(2.1.0)*
- **Iniciativa:** a rolagem automática do mestre (*Rolar mobs*) só inclui quem está **no mapa** e **visível**. NPCs (aliados ou neutros) entram quando o mestre quiser: ele rola a iniciativa de cada um, como já faz hoje.
- **Mobs ocultos** (furtividade, sala escura): ficam no mapa só para o mestre; o **servidor não os envia** aos jogadores (filtro em `view.ts`, com teste). Fora da iniciativa até o mestre revelar; ao revelar, rolam iniciativa e entram na ordem.
- **Animais:** não são um tipo novo. São NPCs (neutros) ou mobs (hostis) com a marca *animal*: ícone de pata no token e na lista. O formato continua dizendo o lado (círculo aliado, quadrado inimigo, hexágono neutro).
- Detalhes (E21):
  - *Rolar mobs em campo*: só mobs de pé, com posição no mapa e visíveis; sem nenhum, recusa com o motivo. *Iniciativa de novo* rola esses mobs e os NPCs que já tinham iniciativa.
  - **Mob abatido** (vida 0) fica na ordem até o mestre remover, mas a vez passa por ele (B-84); as durações dele continuam contando. Personagem e NPC caídos continuam recebendo a vez.
  - Quem sai da ordem na própria vez passa a vez como no *Próximo turno* (vira a rodada no fim da lista); o *Desfazer* da remoção devolve a vez, se ninguém a passou.
  - Ocultar tira da ordem (se era a vez dele, passa ao próximo) e zera a iniciativa; oculto não rola nem recebe valor. Revelar com combate ativo ou ordem já montada rola d20 + DES (log oculto, "(revelado)") e entra sem mudar a vez; senão só aparece. Dá para criar já oculto (mob avulso, NPC, *Adicionar ocultos* no template).
  - Para o jogador, um oculto não ocupa a casa (a recusa entregaria que há alguém ali); para o mestre, ocupa.
  - A marca *animal* vale para qualquer combatente (inclusive o companheiro de um jogador) e vem do template; não é segredo.
  - Arquivo de sessão guarda as duas marcas; arquivos da 2.0 abrem normalmente (sem marca). Oculto na ordem de iniciativa = arquivo inválido.
- **Conjurados** (pedido durante o E21): familiar, esqueletos, animais conjurados… Combatente comum do **mesmo tipo** de quem conjurou (`summonerId`), com o mesmo controle: conjurado de aliado é do jogador dono; de mob/NPC, do mestre.
  - Token no formato do lado, menor e com selo de varinha (o formato continua dizendo o lado). Na lista, "· de <conjurador>".
  - Conjurar: painel *Selecionado* → *Conjurar*: nome, vida, DES, cor, avatar, animal, quantidade ("Esqueleto 1…N") e *Depende de concentração*; o mestre pode preencher a partir de um template. Onde nascem: *Ao lado* (casas livres mais perto do conjurador, se ele estiver no mapa) ou *Escolher no mapa* (cada clique põe o próximo; a régua mostra os pés até o conjurador; o app **não limita o alcance**, a mesa confere; Esc deixa o resto fora do mapa). Nascem ocultos se o conjurador estiver oculto. Conjurado não conjura.
  - **Duração opcional** em rounds (1–100): conta no início do turno de quem conjurou, como os efeitos do E19; ao zerar, o conjurado some com aviso no log. Vazio = sem duração.
  - **Iniciativa própria**, como qualquer combatente (mobs conjurados entram no *Rolar mobs em campo*).
  - Remover o conjurador leva os conjurados; o *Desfazer* traz todos. Remover o personagem do jogador leva os dele (sem desfazer). *Limpar campo* tira todos os conjurados, até os dos jogadores. Conjurado não conta como "o personagem" do jogador.
  - *Depende de concentração*: o conjurador ganha a condição *Concentração*; ao perdê-la, os conjurados marcados somem (com aviso no log), como os efeitos do E19.

### E22 — Dados à vista  *(2.2.0)*
- **Log de rolagens destacável:** janela flutuante que dá para arrastar; minimizada, volta para o painel da direita.
- **Rolagem animada no centro da tela**, com biblioteca de dados (3D ou similar). A animação **termina no resultado que o servidor sorteou** (ADR-07); rolagens ocultas do mestre só animam na tela dele. Dá para desligar a animação.
- Detalhes (E22):
  - Biblioteca: **@3d-dice/dice-box-threejs** (MIT; three.js + cannon-es embutidos), por ser a que aceita **resultado predeterminado** ("2d6@4,1"): a física é só visual e os dados param no valor do servidor. Alternativas: @3d-dice/dice-box (Babylon, mais nova, sem resultado predeterminado); animação 2D própria (leve, sem o efeito de mesa). Carregada sob demanda (pedaço separado, ~145 KB comprimidos), pré-carregada 2 s depois de abrir a mesa.
  - Anima toda rolagem nova que a pessoa recebe no log (o filtro do servidor já decide quem vê). O histórico ao entrar/reconectar não anima. Fila: com várias rolagens juntas, ficam só as 3 mais recentes; aba em segundo plano não anima.
  - Faces desenhadas: d4, d6, d8, d10, d12, d20 e d100 (par dezenas + d10, como na mesa). Outras faces ou mais de 20 dados (contando o d100 como 2): só a faixa com o resultado.
  - **Cor dos dados** = cor do token de quem rolou, gravada no log pelo servidor (`color`): jogador → o combatente dele na vez (pode ser um conjurado) ou o personagem; mestre com *Rolar como* → aquele combatente; iniciativa → o combatente; mestre sem *Rolar como* → bronze. Número preto ou branco pelo contraste. Textura importada não (a biblioteca só tem a lista própria).
  - Faixa por cima: quem rolou (ou o combatente, "Rolar como"), o rótulo, o total em destaque, a expressão e 20/1 natural.
  - *Animar rolagens* e *log destacado* (posição e tamanho) ficam no navegador de cada um (localStorage).

### E24 — Animações do campo e mudança de estado  *(2.3.0)*
- Efeitos (fogo, água, névoa…) mais vivos, alinhados ao zoom e à rotação. Começa com um teste técnico antes de fechar a abordagem.
- Detalhes (E24):
  - **Sem biblioteca nova:** desenho por quadro no canvas do Konva (camada dos efeitos, abaixo dos tokens), com **camadas de ruído** periódico gerado por código andando em direções e velocidades diferentes e **partículas** com brilho aditivo (chamas, fagulhas, brilhos, ondulações, raios, baforadas). PixiJS foi considerado (filtros WebGL), mas exigiria outro canvas sincronizado com zoom, arrasto e rotação entre as camadas do Konva. Partículas proporcionais à área, com teto; só a camada dos efeitos redesenha a cada quadro.
  - **Borda difusa:** cada efeito é desenhado numa camada própria e recortado por uma máscara borrada do formato da área (refeita só quando a área, o grid ou o zoom mudam). Fica uma linha bem fraca no limite exato da área. Navegador sem filtro de canvas: borda nítida.
  - Todos os tipos animados: Fogo (calor subindo, chamas, fagulhas, fumaça), Água (lago: profundidade, ondas, reflexos, ondulações), **Solo molhado** (piso escurecido, poças que refletem, pingos), **Eletrificado** (raios que estalam), **Vapor** (névoa branca subindo), **Lama** (marrom úmido com bolhas), **Chão chamuscado** (fuligem, brasas fracas e cinza ao vento), **Gás tóxico** (névoa verde com bolhas), **Ácido** (E25), Névoa, Graxa (brilho de óleo), Teia (fios balançando, orvalho), Plantas (folhas ao vento), Raízes, Gelo (cintilação e brilho que atravessa), Escuridão (sombra girando) e Personalizado (cor com ondulação). Desligado continua parado e tracejado (só o mestre vê).
  - **Transformar** (mudança de estado): mesma área, outro tipo, nome, conjurador, duração e concentração. Sugestões primeiro (`EFFECT_TRANSITIONS`: graxa/teia/plantas/raízes → fogo; gelo → solo molhado/água; água e solo molhado → eletrificado/gelo/vapor; água e solo molhado → lama; lama → solo molhado/gelo; fogo → chão chamuscado/vapor/solo molhado; gás tóxico → névoa…), mas qualquer tipo vale (ADR-06). **Qualquer um** transforma um efeito ligado (é a magia de quem transforma: o feiticeiro eletrifica a água do clérigo); jogador com o próprio personagem como conjurador; quem transforma passa a controlar o efeito, menos o do mestre, que continua dele (B-84); o log registra ("Lia transformou Lago em Água eletrificada").
  - **"Quando acabar, volta a ser o anterior"** (exige duração ou concentração): ao acabar, o efeito volta ao estado de antes (`revertTo`) em vez de sumir, com aviso no log. Transformar de novo um estado temporário guarda o original, não o intermediário. Sem a opção, o efeito some quando o novo estado acaba (graxa que pegou fogo).
  - Arquivo de sessão guarda `revertTo`; arquivos anteriores abrem normalmente.

### E25 — Som  *(2.4.0)*
- Música ambiente e efeitos sonoros (trovão…) escolhidos pelo mestre e **tocados no navegador de todos** (a mesa joga cada um em casa). O servidor transmite o comando (tocar, parar, volume) e os arquivos; os navegadores pedem um clique antes de liberar áudio.
- Detalhes (E25):
  - **Fontes:** arquivos do mestre numa **pasta de sons** (`--sounds-dir` / `SOUNDS_DIR`; no app do mestre, *Documentos/Jamal's Tabletop/Sons* por padrão) e **sons gerados pelo app** com Web Audio (ruído filtrado, osciladores, eco gerado), sem arquivo nem licença: 10 ambientes (chuva, tempestade, vento, fogueira, caverna, mar, riacho, noite, masmorra, batimento) e 10 efeitos (trovão, explosão, espada, sino, gongo, tambores, flecha, magia, raio, moedas). Níveis medidos e igualados por som; limitador na saída.
  - **YouTube não** (por enquanto): os termos do player embutido proíbem esconder o vídeo/tocar só o áudio, anúncios diferentes por jogador quebram a sincronia, vídeos podem bloquear a incorporação e tudo dependeria de internet.
  - A pasta é do mestre: o app lista os arquivos de áudio dela e grava só o que o mestre adiciona pelo painel (nome seguro, sem sobrescrever; até 40 MB por arquivo, via socket). Nada do jogo vai para o disco (ADR-04). A lista vai só para o mestre; os arquivos saem em `/sons/<nome>` só para quem tem o token da sessão.
  - **Canais:** *Música* e *Ambiente* em loop (estado com a hora de início: quem entra depois começa no mesmo ponto; troca com fade de 1,5 s) e *Efeitos* de uma vez (evento `sound:sfx`, fora do estado). O som não vai no arquivo de sessão e não muda ao limpar o campo.
  - **Volumes:** o mestre define o volume de cada canal para a mesa; cada pessoa tem o próprio **volume geral e mudo** (alto-falante na barra do topo, guardado no navegador), aplicado depois do volume do mestre.
  - **Só o mestre** toca, para, ajusta volume e adiciona arquivos (validado no servidor); jogadores só ouvem.
  - Navegador com áudio bloqueado até um clique: com algo tocando, aparece *Ativar som da mesa* (qualquer clique na página também libera).
  - **Revisto depois da 2.6.0:** trovão, explosão, espada, flecha, magia, raio e moedas passaram a ser calculados amostra por amostra (ruído com filtros que mudam no tempo, ressonâncias de metal, estalos espalhados), gerados com o navegador ocioso para tocar sem espera. Tempestade com trovões a cada 12–30 s, a distâncias sorteadas. **Barulho dos dados 3D:** gravações que vêm com a biblioteca dos dados (MIT; dado de plástico em mesa de madeira, em `client/public/dados/`), tocadas a cada batida da física, no volume de efeitos × volume geral da pessoa.
- **Ácido** (pedido no fim do E24): poça verde-amarelada corroendo o chão, com bolhas e fumaça; transformações sugeridas: Ácido → Gás tóxico (evapora) / Solo molhado (diluído).

### E26 — Melhorias da mesa e clima  *(2.5.0)*
- **Nomes no mapa:** o token com o mouse em cima (e o selecionado) é desenhado por último, então o nome dele nunca fica atrás do token vizinho.
- **Quem rolou, sempre no mesmo padrão:** "Personagem (jogador)". Jogador → o combatente dele na vez (pode ser um conjurado) ou o personagem; sem personagem, só o nome. Mestre → "Goblin 2 (Mestre)" com *Rolar como*, "Mestre" sem. Vale para o log, a faixa dos dados 3D, a iniciativa, os avisos ("Thorin (Jorge) usou a reação") e réguas/áreas.
- **Rolar como** segue o mapa: combatente do lado do mestre **selecionado** → senão o da vez (se for do mestre) → senão "Mestre". A troca manual vale até a seleção ou o turno mudar. As rolagens do mestre continuam ocultas por padrão; o padrão serve para o log dele e para quando ele mostra a rolagem.
- **Log sincronizado com os dados 3D:** cada navegador mostra "Rolando…" na entrada até os dados pararem na tela dele; fila como no E22 (mais de 3 esperando, as antigas pulam a animação e aparecem na hora). Só apresentação: o resultado continua vindo do servidor. Sem animação, aparece na hora.
- **Rolagens fora de combate** (mestre, painel *Dados*): **Livres** (padrão), **Só com pedido** (o *Pedir rolagem* passa a valer fora de combate: cada jogador pedido rola uma vez) ou **Travadas** (só o mestre). Em combate vale a trava por turno de sempre; o modo continua depois do combate e vai no arquivo de sessão.
- **Antispam:** o jogador espera os próprios dados pararem para rolar de novo (no navegador) e o servidor recusa rolagens do mesmo jogador com menos de 1,5 s entre elas. O mestre não tem limite.
- **Clima no mapa** (só o mestre muda; todos veem igual): chuva, chuva forte, tempestade (relâmpagos), granizo, neve, nevasca, névoa, vento com folhas, tempestade de areia, cinzas, brasas, calor (miragem), vagalumes, luzes mágicas, esporos, pétalas e chuva de sangue; **intensidade** (20–100%) e **vento** (−60° a 60°). **Luz** à parte: dia, entardecer, noite, luar (cor multiplicada sobre o mapa e vinheta).
  - Desenhado por cima do mapa e dos tokens, em pixels da tela (o clima não anda ao arrastar o mapa), sem receber cliques. A luz escurece chuva, névoa e neve junto com o mapa; o que brilha sozinho (brasas, vagalumes, luzes mágicas) fica por cima dela.
  - **Relâmpagos com hora marcada:** a semente é a hora em que o clima começou (`startedAt`); todos os navegadores calculam os mesmos instantes, sem evento extra. O trovão (som gerado do E25, canal de efeitos) vem um pouco depois do clarão. Por isso Tempestade e Granizo sugerem o ambiente *Chuva*, não *Tempestade* (que tem trovões próprios, fora de sincronia).
  - O painel sugere o ambiente sonoro que combina (*Tocar ambiente: …*), sem ligar sozinho.
  - **Reduzir o clima** (barra do mapa, por navegador): cerca de 1/3 das partículas, 30 quadros por segundo, clarão fraco e sem miragem. Prepara o terreno para o E23.
  - Vai no arquivo de sessão (arquivo antigo abre sem clima). *Limpar campo* volta para sem clima, de dia.

### E23 — Celular e tablet  *(2.6.0)*
- Layout próprio para **jogadores** em telas pequenas (abas como Mapa, Ficha, Dados, Iniciativa). O mestre continua no app do computador; a tela mínima de 1024 × 640 vale para ele.
- Detalhes (E23):
  - **Quando:** jogador numa tela que não comporta 1024 × 640 (largura < 1024 ou altura < 560: celular, tablet em pé, celular deitado). Tablet deitado (≥ 1024) fica com a tela de computador. A pessoa pode forçar uma ou outra no menu (guardado no navegador); o mestre usa sempre a de computador. Sem servidor novo: é só o client.
  - **Abas embaixo** (alcance do polegar): **Mapa**, **Ficha** (o selecionado; sem seleção, abre o próprio personagem; lista de aliados para criar/escolher), **Dados** (o log fica sempre no painel, sem janela flutuante) e **Combate** (iniciativa, efeitos, jogadores). O mapa fica montado ao trocar de aba (guarda zoom e posição). Os dados 3D aparecem por cima de qualquer aba.
  - **Topo compacto:** "Sua vez!" (ou "Round 2 · vez de…"), reconectando, volume e menu (trocar para a tela de computador, Sair). Na vez do jogador ou com pedido de rolagem, marca na aba Dados.
  - **Mapa no toque:** dois dedos aproximam/afastam e arrastam a visão (pinça ouvida antes do Konva, que engole o toque enquanto arrasta a visão); se a pinça começar em cima de um token, o token volta para a casa e não anda. Régua e área com o dedo (eventos de ponteiro, valem para mouse também). Barra só com ícones; sem +/− (é a pinça). A pinça também funciona na tela de computador (tablet deitado).
  - **Celular deitado:** abas numa coluna à esquerda e topo menor. **Tablet em pé:** painéis com no máximo 640 px de largura, centralizados.
  - Detalhes de toque: sem dicas flutuantes em aparelho só de toque (grudam depois do toque; os botões têm texto ou `aria-label`); atalhos de teclado escondidos; áreas seguras do iPhone (`viewport-fit=cover`, `env(safe-area-inset-*)`); altura com `dvh` (a barra do navegador não corta as abas); som liberado também no `touchend` (iPhone).

### 2.8.0 — Melhorias da mesa (backlog A–D)
Os itens e o detalhe de cada um estão em [docs/historico/backlog-ate-2.16.md](docs/historico/backlog-ate-2.16.md) e no CHANGELOG. Decisões que valem daqui em diante:
- **Proteção do arquivo de sessão:** `server/test/save-guard.test.ts` monta um jogo com todos os campos (`Required<…>`), salva, carrega e compara. Campo novo esquecido no teste quebra o typecheck; esquecido no arquivo de sessão, quebra o teste.
- **Formato do arquivo 2:** as cenas guardadas entram no arquivo; a 2.7 recusaria em silêncio o que não conhece (perderia as outras cenas), então o formato sobe e versões antigas pedem para atualizar. Arquivos de formato 1 continuam abrindo (uma cena só, sem desenhos nem paredes).
- **i18n (base):** catálogo em `client/src/i18n/` (pt-BR é a fonte; en e es por cima, o que faltar aparece em português), idioma do navegador por padrão e escolhido por pessoa. Texto novo de interface já nasce no catálogo; o antigo e as mensagens do servidor migram no backlog F.
- **Ficha:** bônus de iniciativa e vida são obrigatórios; CA e atributos opcionais (a CA deixou de ser obrigatória em 2026-11-03: há sistemas sem CA), com modificador calculado e DES puxando a iniciativa. CA, atributos, vida temporária e a ficha pessoal (recursos, ataques, itens, moedas) de mob/NPC não vão para os jogadores (`view.ts`, com teste).
- **Tamanho:** `pos` é a casa de cima à esquerda; o servidor confere todas as casas ocupadas (Miúdo divide a casa). A régua mede da borda.
- **Registro, não regra (ADR-06):** o lembrete de Concentração só avisa a CD; testes contra a morte só marcam; ações do turno só marcam; alcance/aura, paredes e portas são só visuais (não bloqueiam movimento nem calculam quem está dentro). A recarga no d6 é a única rolagem automática nova, sempre no log (oculta para mob/NPC).
- **Vez em grupo:** mobs do mesmo template com a mesma iniciativa e o mesmo d20, lado a lado na ordem, são um grupo (`shared/src/initiative.ts`): uma linha, uma vez; o começo da vez roda para cada um e *Atrasar* leva o grupo.
- **Ping** é efêmero (como a régua), com limite de frequência por conexão. **Desenhos** ficam em pixels do mapa (acompanham a imagem, não o grid); os ocultos não vão para os jogadores. **Porta secreta** vai para eles como parede comum, sem nada que a diferencie, até o mestre revelar.
- **Cenas:** a ativa vive em `battle`; as outras guardam o conteúdo do mapa (`SceneContent`) e as posições dos aliados. Trocar só fora de combate e zera a iniciativa; bestiário, personagens, log e som são da mesa. A lista de cenas é só do mestre.

### 2.9.0 — Mesa do mestre, névoa de guerra e tradução completa (backlog E–K)
Os itens e o detalhe de cada um estão em [docs/historico/backlog-ate-2.16.md](docs/historico/backlog-ate-2.16.md) e no CHANGELOG. Decisões que valem daqui em diante:
- **Regras da mesa** (`game.rules`, valem para todas as cenas): opções que o mestre liga, desligadas por padrão. *Movimento só na sua vez* trava **quando** mover, nunca **quanto** (ADR-06 continua: desde a 2.23 o app soma e mostra quanto o token andou na vez, mas não limita). A trava é conferida no servidor; o mestre nunca é travado.
- **Névoa de guerra** (uma por cena, `battle.fog`): casas guardadas por linha em intervalos de colunas (leve para ir em todo envio). O jogador **não recebe** mobs, NPCs, efeitos, desenhos nem paredes que estejam inteiros na parte coberta (`view.ts`, com teste); a imagem do mapa vai inteira e a névoa é desenhada por cima (limite aceito: quem abrir as ferramentas do navegador vê o desenho do mapa, nunca os inimigos).
  - **Revelado pelo mestre** (pincel, retângulo, cômodo) é visível de verdade. *Cômodo* cresce casa a casa até paredes e portas fechadas; área que não fecha é recusada.
  - **Visão dos personagens:** compartilhada pela mesa (o que um vê, todos veem); linha de visão calculada no servidor (`server/src/sight.ts`), refeita só quando aliados, tochas, paredes, portas, luz ou escala mudam. Raio pela luz do clima (dia 120 ft, entardecer 60, luar 30, noite 20; visão no escuro 60; tocha 40). O que já foi visto fica **explorado**: mapa, paredes e efeitos à mostra, escurecidos, **sem os inimigos de agora**.
  - **Tochas** iluminam para quem tem linha de visão até a luz (mob oculto não ilumina). **Visto por último aqui:** inimigo que sai da vista deixa uma marca até alguém ver o lugar de novo.
  - Visual: textura e máscara da névoa geradas no cliente (`fogRender.ts`), borda esfumaçada estável (ruído preso às coordenadas do mapa); *Reduzir o clima* para as animações.
- **Chefe com fases:** as próximas fases (vida, nome e CA) ficam no combatente e nunca vão para os jogadores; zerar a vida começa a próxima com vida cheia (o dano que sobra não passa).
- **Efeito que anda com o token** (`followId`): a área anda a mesma distância que o token; tirar do mapa e voltar não leva junto.
- **Mostrar para a mesa** viaja num evento próprio (como a imagem do mapa) e **não** vai no arquivo de sessão: é do momento.
- **Tradução completa (en, es):** interface no catálogo do cliente; **textos do servidor** (recusas e avisos do log) continuam escritos em português, mas como **modelo com valores** (`fail("… {name}.", { name })`, `logSystem(store, "…", { … })`), e o cliente traduz com `client/src/i18n/serverText.ts`. `server/test/server-text.test.ts` falha se um texto novo do servidor ficar sem tradução. O que a mesa digita fica como foi escrito.
- **Arquivo de sessão:** continua no formato 2; os campos novos (névoa, regras, tochas, fases, modelos do log) são opcionais, então arquivos da 2.8 abrem normalmente. Uma versão 2.8 abrindo arquivo da 2.9 ignora esses campos.

### 2.10.0 — Cara de jogo e correções da mesa (backlog L e M)
Release de interface e fluxo sobre a base do guia visual (tema, fontes e componentes ficam). Itens em [docs/historico/backlog-ate-2.16.md](docs/historico/backlog-ate-2.16.md). Decisões até aqui:
- **Arte desenhada no código, aprovada em protótipo antes de entrar no app**. Nada de imagens soltas: o kit visual (`client/src/map/tokenArt.ts`) desenha metal, ouro, rebites e rubis no canvas, como a névoa.
- **Tokens:** moldura "bronze forjado" para todos (bronze no aliado, ferro no mob, prata no NPC; a cor do token vira uma faixa por dentro). Cada token pronto vira uma imagem guardada, refeita só quando muda o que aparece nela (avatar, cor, tamanho na tela em degraus de 2^¼, caído); o que anima (halo e contorno da vez, tracejado da seleção) é desenhado ao vivo e para com *Reduzir efeitos*.
- **Chefe** é uma marca própria do mob/NPC (e do template), **pública**: todos veem a moldura de chefe (estilo carta de jogo, sempre quadrada). As fases continuam só com o mestre; por isso o brasão não depende delas. Vai no arquivo de sessão (formato 2, campo opcional).
- **Ícones de jogo:** exceção ao "só Tabler" para ornamentos e ícones desenhados no mapa: game-icons.net (CC BY 3.0), só os caminhos usados, em `client/src/map/gameIcons.ts`, com crédito na tela *Sobre*.
- **Paredes livres:** as pontas da parede são posições em casas do grid, inteiras (cantos) ou fracionadas (traço livre), guardadas em centésimos. A névoa já calculava por cruzamento de linhas, então nada muda nela; o arquivo de sessão continua no formato 2. O *Desfazer* das paredes é do cliente (histórico do navegador do mestre): coloca e tira paredes pelas ações de sempre.
- **Estilo das paredes por cena** (`map.wallStyle`: pedra lavrada, rocha bruta ou madeira; ausente = pedra): campo opcional da cena, no arquivo de sessão. **Porta dupla** não é um dado: o cliente reconhece duas portas em linha que se encostam e desenha as folhas abrindo para o mesmo lado. Parede comum vira imagem guardada (como os tokens); porta é desenhada ao vivo.
- **Espessura da parede** (`wall.thickness`, 0,1 a 1 casa; ausente = 0,18): só o desenho. Bloqueio (névoa, cômodo, visão) continua pela linha do meio, para a conta não mudar.
- **Mesa em volta do mapa** (`map.tableStyle`: madeira, couro ou ardósia; ausente = madeira): ladrilho gerado no cliente, tamanho em casas (acompanha o zoom). Vinheta é uma camada da página (não do canvas), sem custo no mapa.
- **Números de dano e cura** (`fx:hp`): o servidor compara a vida (com a temporária) de cada combatente entre um envio e outro e manda só o quanto mudou, a cada um só dos tokens que ele enxerga (o mesmo filtro do estado). Nunca a vida nem a máxima de mob. Troca de fase de chefe e mudanças em massa (mais de 20 de uma vez: arquivo, cena, descanso geral) não geram números. É do momento: não vai no arquivo de sessão.
- **Alcance da visão por cena** (`fog.range`, pés; `null` = pela luz do clima): igual para todos e sem luz, visão no escuro nem tocha. Campo opcional da névoa no arquivo de sessão. Mexer na névoa (cobrir, cobrir tudo, mudar o alcance) não deixa marca de "visto por último": quem some por ação do mestre não foi "perdido de vista".
- **Caído para os jogadores:** mob/NPC com vida zerada chega ao jogador com `down: true` (`view.ts`), sem a vida.
- **Imagem do mapa atrasada:** o estado leva `imageVersion`; o cliente que estiver com outra versão pede de novo (`map:imageRequest`, só para quem entrou na sessão).
- **Iniciativa nos dados:** a rolagem de iniciativa no log guarda de quem é (`subjectId`); o cliente esconde o número enquanto os dados 3D dela rolam.
- **Setas dos jogadores:** o jogador só desenha setas, sempre à vista; o servidor marca o autor (`authorId`, religado ao carregar a sessão, como os donos) e aceita apagar só as dele; no máximo 10 por jogador (a mais antiga sai).
- **Borracha** (`draw:erase`, `wall:erase`): o cliente manda o caminho em pedaços enquanto arrasta e o servidor corta (traço livre e parede) ou apaga inteiro (seta, círculo, porta). Pedaços ganham ids novos; o *Desfazer* das paredes guarda a passada inteira (paredes de antes e de depois).

### 2.11.0 — Tochas fixas e correções vindas do jogo (backlog N)
- **Tochas fixas** (`battle.torches`): ponto livre em casas (centésimos, como as paredes livres) e desenho (`stick`, `iron`, `brazier`); só o mestre mexe. Mesma luz da tocha dos tokens (brilho, furo na noite e conta da visão); na parte coberta pela névoa não vão para os jogadores. Campo opcional da cena no arquivo de sessão.
- **NPC encontrado** (`fog.foundNpcs`): com a visão ligada, NPC visto uma vez continua indo para os jogadores, na posição atual e sem marca de "visto por último"; cobrir o lugar ou *Cobrir tudo* o esquece.
- **Estado reaproveitado:** o cliente mantém como o mesmo objeto o que não mudou entre dois envios (`shareEqual`); os painéis laterais não redesenham quando só muda o que é do mapa (`samePanelProps`) e a máscara da névoa só é refeita quando o que se vê muda. A interface continua recebendo o estado inteiro (ADR-05).
- **Tela do mapa ancorada:** o canvas começa embaixo da coluna da esquerda (`--map-left`), que só o cobre; `view` continua contando a partir da área visível.
- **Sons dos dados** nunca seguram a caixa 3D: esperam no máximo 3 s (a biblioteca esperaria para sempre).

### 2.12.0 — Configurações, baús, ficha em janela e pincel de efeitos (fases 0, 2, 3, 5 e 6 do backlog)
- **Configurações** (no menu do jogo; no celular, engrenagem no topo): *Mesa* só para o mestre (regras da mesa, rolagens fora de combate, o que os jogadores veem, tempo do loot) e *Este dispositivo* para todos (idioma, volume, dados, efeitos, câmera). Regra nova `hideFoeHits`: os números de dano e cura dos mobs e NPCs não vão para os jogadores (filtro em `view.ts`).
- **Baús** (`battle.chests`, por cena, no arquivo de sessão): desenho, nome, trancado, invisível e loot (moedas, itens, armas). O jogador não recebe baú invisível nem coberto pela névoa, nem o loot antes da primeira abertura (`chestsFor`). A disputa (`lootCount`/`lootResults`) fica só na memória do servidor: contagem com `store.schedule`, d20 automático (`resolveLoot`: empate rola de novo só entre os empatados; pilha em rodízio pela ordem; moedas iguais, a sobra para o maior). Desenho em [docs/design/baus.md](docs/design/baus.md).
- **Armas no inventário:** item com bônus e/ou dano; empunhado (`wielded`), entra nos ataques (`attacksOf` no cliente).
- **Ficha completa em janela** (só no computador): o painel *Selecionado* vira um cartão de combate; dois cliques no token, na lista ou na iniciativa abrem o modal (`sheetId`; jogador só os próprios, `canOpenSheet`). Nada muda no servidor.
- **Magia com acerto** (`Spell.bonus`): no painel *Dados*, ataques e magias se escolhem com busca; com bônus, rola o d20; sem ele, só prepara o dano. **CA opcional** em todo combatente e template (o servidor já aceitava; a ficha esconde a caixinha sem CA).
- **Nome dos efeitos:** sem nome próprio, o efeito guarda `name` vazio e cada tela mostra o tipo no idioma dela (`effectLabel`; nomes antigos iguais ao tipo em português contam como vazios); o log manda o nome do tipo em português e o cliente traduz (`SERVER_TEXT`). No mapa, o nome só aparece ao passar o mouse (`EffectTipLayer`).
- **Pincel de efeitos** (`effect:paint`, só o mestre): a pintura é um `MapEffect` com `cells` (casas achatadas: col, row…); `area` só marca a primeira casa. Pintar junta na pintura ligada do mesmo tipo e cor; apagar tira as casas (de todas, ou só de um tipo) e a pintura vazia some. Sem conjurador nem duração, não anda com token; liga, transforma e remove como qualquer efeito. Na névoa, vai para o jogador se alguma casa já foi vista. Desfazer no cliente (`mapHistory`, escopo `paint`).

### 2.13.0 — Cenário e mesa completa (backlog: Cenário e passos 1 a 13 e 15 da Mesa completa)
- **Cenário:** objetos no mapa (`battle.props`), pincel de espalhar, paredes novas com desenho por parede e o painel *Construir* (detalhes em [docs/design/cenario.md](docs/design/cenario.md)).
- **Fichas em arquivo** (`kind: "characters" | "monsters"`, [docs/design/salvar-importar.md](docs/design/salvar-importar.md)): comparação pelo id, *Substituir* / *Importar como cópia* / *Pular*, desfazer só em memória.
- **Mesa:** dados de outros sistemas (`kh`/`kl`, `!`, `dF`), chat e sussurro (`LogEntry.chat`/`whisper`, filtrados em `visibleEntry`), rolagem secreta do jogador (stub com `terms` vazio para quem rolou), pausa (`store.pause`, fora do arquivo), "olhem aqui" no ping, rolagens salvas (`Combatant.rolls`), importação Universal VTT, altura e direção do token (só visual) e "ver como jogador" (`view:as`, prévia só para o mestre).
- **Catálogo SRD 5.1** (CC BY 4.0, [docs/design/catalogo-srd.md](docs/design/catalogo-srd.md)): 323 monstros embutidos, separados do bestiário (`catalog:list`/`catalog:details`, só o mestre); copiar vira modelo editável com `source`; o texto das habilidades não vai no estado do jogo.
- **Catálogo de magias do SRD 5.1** (B-90, 2.24, [docs/design/catalogo-magias.md](docs/design/catalogo-magias.md)): 319 magias, abertas a todos na mesa (`catalog:spells`/`catalog:spell`); `spell:addFromCatalog` copia para a ficha, com `source`, `concentration` e `area`. O texto se lê do catálogo e não vai no estado.
- **Catálogo de itens do SRD 5.1** (B-100, [docs/design/catalogo-itens.md](docs/design/catalogo-itens.md)): 245 itens comuns e 240 mágicos, abertos a todos na mesa (`catalog:items`/`catalog:item`); o mágico com versões é uma linha só, e a versão escolhida tem id próprio (`srd:weapon-plus/2/longsword`, `shared/src/itemVersions.ts`); `item:addFromCatalog` copia para a ficha com `source`, dano, `ac`, `weight` e `price`, que o app só mostra (ADR-06). O loot do baú (`LootEntry`) guarda os mesmos campos e o efeito do ataque, e os entrega à ficha; `sameItemFields` diz quando dois itens se juntam. As tabelas de loot ficam fora. **Não identificado:** o mestre marca no baú o que os jogadores veem; os campos do item guardam a aparência, e os dados reais vão em `secret` (`ItemSecret`), que só o mestre recebe (`view.ts` e `characterSheet`, com teste) e que não some se o jogador importar a própria ficha. `item:identify` (só mestre, sem volta) troca a aparência pelo real, com aviso ao mestre e ao dono.
- **Tabelas aleatórias** (`game.tables`, só o mestre recebe; [docs/design/tabelas.md](docs/design/tabelas.md)): peso por linha, dados e `[outra tabela]` no texto, rolagem oculta por padrão (`LogEntry.table`); `table:rollLoot` devolve o loot para a janela do baú, que só muda ao salvar.
- **Hora do jogo** (`game.clock`, `null` = desligada): dia e minutos, avanço por descanso ou viagem com aviso no log; com `lightFollows`, a luz da cena segue a hora (também ao trocar de cena). Só registro (ADR-06).
- Ficam para depois: diário da campanha (Passo 14) e grid hexagonal (Passo 16).

### 2.14.0 — Diário da campanha, grid hexagonal e terreno pintado (backlog: Passos 14 e 16 e Criação de mapa, branch `feat/campanha`)
- **Diário da campanha** (`game.journal`, da campanha e não da cena; [docs/design/diario.md](docs/design/diario.md)): entradas livres com etiqueta (`session`, `quest`, `npc`, `place`, `other`), texto, nota secreta (`note`), dia do jogo, `done` só em missão e `shared` para liberar aos jogadores. Só o mestre cria, edita, libera e apaga (`journal:upsert`, `journal:share`, `journal:remove`). Vai no arquivo de sessão (formato 2, campo opcional; arquivo antigo abre vazio); *Limpar campo* não mexe nele.
- **Canal próprio** (exceção ao ADR-05 pelo tamanho): o diário cresce com a campanha e não vai no `state:full`. Segue o padrão do `handout`: `store.journalVersion` sobe a cada mudança e o servidor manda o evento `journal` a cada socket, já filtrado por `journalFor` (`view.ts`): o mestre recebe tudo; o jogador só as liberadas, montadas de novo sem `note`. Vai também ao entrar e reconectar (lista vazia inclusive) e ao carregar arquivo. No cliente, o diário fica no `useApp`, fora do `ClientState`, e entra na conta do *Não salvo*.
- **Grid hexagonal, fase 1** (Passo 16; [docs/design/grid-hex.md](docs/design/grid-hex.md)): `map.grid` por cena (`hexRows` = pontas para cima, linhas ímpares deslocadas; `hexCols` = lado reto em cima, colunas ímpares deslocadas; ausente = quadrado, formato 2). Decisões: a geometria das três grades fica no `shared` (`gridGeometry.ts`, mesma interface; o quadrado repassa para `grid.ts`) e servidor e cliente perguntam a ela; posições continuam `{ col, row }` (coordenadas offset no hex); o que tem posição livre (paredes, tochas, objetos, desenhos, pings) não muda de formato; `cellPx` no hex é a distância entre centros vizinhos. Grande ocupa 3 hexes em triângulo, Enorme 7 e Imenso 19, e o servidor confere a forma inteira. Trocar o grid apaga paredes, pinturas e névoa (e desliga névoa e visão) e mantém tokens e baús; o deslocamento é normalizado pelo período do desenho. Na fase 1, paredes, névoa e visão ficaram desligadas no hex (liberadas na fase 3). Importar Universal VTT volta a cena para quadrado.
- **Grid hexagonal, fase 2:** áreas, fixar efeito, efeito que anda com o token e os pincéis valem no hex. A origem da área encaixa no centro ou num vértice do hex (`areaAnchor`); no hex o servidor aceita a origem em centésimos (`validArea` com o grid da cena, também ao ler o arquivo), no quadrado continua a meia casa. *(B-60, 2.19: a origem passou a ser livre nos dois grids, em centésimos; o encaixe de `areaAnchor` fica só com Shift, no cliente, e `validArea` não depende mais do grid. Efeito posto se move pela alça, ação `effect:move`, menos névoa, pintura e o que anda com o token, `effectMovable`; levar um efeito com dano para cima de um token avisa como entrar.)* A área presa ao token anda a distância entre os centros das casas (`moveFollowers`). Pincéis por `brushCells` (no hex, raio `floor(tamanho / 2)`: 1, 7, 19 ou 61 hexes) e objetos espalhados com `randomPointIn` (dentro do hexágono). Trocar o grid solta o efeito que segue (a posição em relação ao token não vale na outra geometria).
- **Grid hexagonal, fase 3:** paredes, névoa e visão valem no hex, e nada mais fica desligado (`requireSquareGrid` saiu). As paredes continuam com pontas livres em centésimos; no hex a ponta encaixa no vértice ou no meio do lado (`wallAnchor`). As funções da névoa recebem o grid (`canPass`, `roomCells`, `sightCells`): no hex os centros e os 6 vizinhos vêm da geometria, quem vê olha do meio da forma (a tocha fixa, do ponto exato, `Viewer.point`), e o alvo leva um empurrão diferente do de quem vê, para a linha nunca passar exata por um vértice. A névoa continua em linhas com intervalos de colunas (coordenadas offset). O filtro do jogador (`inSight`, `view.ts`) usa a forma da geometria para combatentes, `cellsAroundPointIn` para origens de área e objetos e `cellAt` para desenhos e tochas; a marca de "visto por último" guarda só o lado e volta ao tamanho por `sizeOfSpan`. No cliente, a máscara da névoa no hex é desenhada em hexágonos num canvas auxiliar e passa pelo mesmo desfoque do quadrado; o retângulo e *Revelar o mapa* usam as casas com centro dentro (`cellsWithCenterIn`).
- **Terreno pintado** (criação de mapa, entrega 1; [docs/design/terreno.md](docs/design/terreno.md)): o chão é uma grade fina com 4 pontos por casa, a partir do canto do grid e em unidades de casa (acompanha o grid, quadrado ou hex), com um byte por terreno em cada ponto (a soma nunca passa de 255). Guarda só os pedaços pintados, de 8 × 8 casas, em `battle.terrain` (por cena, no arquivo de sessão), cada um com os terrenos presentes em base64; até 400 pedaços por cena. As contas do pincel são uma função pura no `shared` (`paintTerrain`): o servidor aplica as passadas (`terrain:paint`, só o mestre, até 2000 pontos) e o cliente mostra a prévia com a mesma função. **Canal próprio**, como o diário: o terreno não vai no `state:full`; o evento `terrain` manda só os pedaços que mudaram (`reset: true` ao entrar, trocar de cena, carregar arquivo e apagar tudo). Desfazer é do navegador do mestre (`terrain:restore` com os pedaços de antes, só onde o pedaço ainda está como a passada deixou). No cliente, cada pedaço vira uma imagem pronta (aquarela CC0 com ajuste de cor, detalhe desenhado em canvas com semente pela posição, borda irregular por ruído), refeita só quando o pedaço ou o vizinho de baixo/direita muda; a camada fica acima da imagem do mapa e abaixo do grid. Arrastando o pincel, a prévia sai com metade dos pixels.
- **Vento nas plantas** (criação de mapa, mapa vivo parte 1; [docs/design/vento.md](docs/design/vento.md)): árvore, arbusto, flores e os objetos novos `pine`, `palm` e `tallGrass` balançam. Só no cliente: cada tela calcula pelo próprio relógio (`shared/src/wind.ts`: `windOf` pela força e direção do clima, `gust` com a rajada que atravessa o mapa a 8 casas/s, `FrameWatch` que desliga o vento no aparelho que fica abaixo de 20 quadros por segundo); nada vai pela rede. O desenho de cada planta pinta em camadas (`PlantTargets`: sombra e copa de baixo, copa de cima); parada, as camadas são o mesmo canvas e o desenho sai idêntico ao de antes. No mapa, cada planta vira um grupo de imagens mexido por um `Konva.Animation` por camada de objetos, a no máximo 30 quadros por segundo e só no que está na tela; com a ferramenta Objetos, *Reduzir efeitos* ou o detector, volta a ser a imagem parada. Conjunto *Campo* no pincel.
- **Água animada** (criação de mapa, mapa vivo parte 2; [docs/design/agua.md](docs/design/agua.md)): a água pintada no terreno é desenhada por um shader WebGL 2 numa `Layer` própria entre o terreno e o grid (o grid foi para uma `Layer` acima; com WebGL, o terreno deixa a aquarela da água de fora). Contas puras em `shared/src/water.ts` (grupos de água com folga, máscara pela soma de `water` + `waterDark`, distância com sinal exata, coordenadas do rio: ao longo, de que lado e força), rodadas num Web Worker só quando a água, as linhas ou as pedras mudam, e entregues em meia precisão. O renderizador (`client/src/map/water/WaterRenderer.ts`) não depende do Konva: assa por grupo o barranco, o fundo, a luz, a sombra e a profundidade quando a água muda, e a cada quadro (até 30 por segundo, só com água na tela) só calcula a superfície. O barranco entra na água pintada (a crista fica na borda pintada; nada fora dela é coberto). Linhas de correnteza (`battle.currents`, `WaterCurrent = { id, points }` em casas; até 60 por cena e 200 pontos por linha) só do mestre (`current:add`, `current:remove`), por cena e no arquivo de sessão; todos recebem (a água corre igual em cada tela), a linha só aparece para o mestre com a ferramenta. Parada com *Reduzir efeitos* e pelo mesmo detector de aparelho lento do vento.
- **Renderizador do chão** ([docs/design/renderizador-chao.md](docs/design/renderizador-chao.md)): terreno e água num contexto WebGL 2 só (`client/src/map/ground/`, sem Konva nem React; a semente do motor novo do mapa), numa `Layer` entre a mesa/imagem e o grid. Os pesos dos 8 terrenos vão em duas texturas RGBA8, um texel por ponto fino, com um texel vazio de borda (`terrainWeights`/`terrainBounds` no `shared`); sobe só o pedaço que mudou. O shader do terreno faz a mesma mistura de `renderChunk.ts` (mesmo sorteio do ruído da borda); aquarela repete a cada 8 casas, detalhe a cada 16 (`detailTile`, sorteio pela casa módulo 16, lajes de 16/17 × 16/22 casa). O terreno é desenhado numa textura do tamanho da tela só quando a visão, o terreno ou a passada mudam; a água é um passo por cima (`waterPass.ts`). A aquarela da água só entra durante a passada do pincel. Sem WebGL 2, com o contexto perdido ou com o terreno maior que o limite de textura do aparelho, o mapa usa o desenho de antes (`TerrainLayer`, no processador). Roteiro: depois vem a luz (dia e noite, tochas, sombra das paredes), depois estruturas e relevo; névoa, efeitos, clima, plantas e objetos ficam para a troca de motor.
- **Luz** ([docs/design/luz.md](docs/design/luz.md)): um passo de luz no renderizador do chão, aplicado ao mapa inteiro numa `Layer` com `mix-blend-mode: multiply` (acima das copas, abaixo da interface), no lugar do véu de cor do clima. Geometria pura em `shared/src/light.ts` (`lightBlockers`, `lightPolygon` com recorte por paredes, `sunShadows`): portas abertas não barram, paredes de ver através (janela) não barram a tocha e fazem sombra curta. O mapa de luz é ambiente + sol fora da sombra (5 sombras deslocadas = borda macia) + tochas (recorte de 4 origens próximas, queda `(1−d/r)^1,7`, tremulação e cor), guardado pela metade, em meia resolução, RGBA16F quando houver. Recorte de cada tocha em cache, só com paredes ao alcance. Chamas e brilho somados numa camada `screen` no lugar do brilho das tochas (abaixo da névoa); a tocha fixa perde a chama do Konva, o selo do token ganha a chama nova. Mestre com piso de luz igual ao ambiente do luar; *Ver como jogador* sem piso. O resto do clima escurece com `brightness`. Sem WebGL 2, véu e brilho de antes.
- **Paredes emendadas e janelas** ([docs/design/paredes.md](docs/design/paredes.md)): conta pura em `shared/src/wallJoin.ts` (`wallChains`: corta nos encontros, nós a 0,001 casa, pares de mesmo desenho e espessura continuam, em nó de 3+ os mais alinhados; `wallRooms`: faces do grafo com portas e janelas, sem vazadas). Desenho por cadeia (`client/src/map/wallChainArt.ts`, `WallChains.tsx`): tinta+sombra e corpo em imagens guardadas, todas as tintas antes de todos os corpos, só o que está na tela; cada parede guardada mantém o seu clique. `Wall.window` (`closed` = persiana); `wall:add` com porta/janela corta as paredes alinhadas (`cutUnder`, folga 0,05) e devolve os ids dos pedaços; `window:set` só o mestre; `blocks`/`lightBlockers` só com a persiana fechada; `roomCells` para em qualquer janela; o cache de visão conta a persiana. Luz: máscara de telhado (cômodos em leque invertido, sol da janela por cima com `windowSunPatches`), dentro = ambiente + `INDOOR_SUN` (0,45) × sol, sem sombra. Etapa 2: texturas por lotes com teste do dono.
- **Relevo, etapa 1** ([docs/design/relevo.md](docs/design/relevo.md)): níveis −2..+3 e borda (escarpa/suave) por ponto na grade fina do terreno (`shared/src/relief.ts`, um byte por ponto, canal `relief` como o terreno; `relief:paint/restore/clear`, só o mestre; arquivo de sessão, cenas, *Limpar campo*). Altura por pedaço com margem de 12 casas (a sombra do entardecer cabe; antes 8) a 8 pontos por casa (`reliefHeights`/`reliefFields`: distância exata de Felzenszwalb na grade fina; escarpa `(d/1,15)^0,85` do lado de baixo; suave `smoothstep` de 2,5 casas centrada na borda e suavizada), num Worker (`reliefWorker.ts`). Na placa (`reliefPass.ts`): campos guardados num atlas 2048² (A: altura 16 bits, rocha, suave; B: normal, inclinação) a 32/16/8 px por casa conforme a quantidade, e sombra por luz da cena (um nível = `shadowCells × 1,6` casas; troca misturada em 0,5 s). Desenho: camada do tamanho da tela guardada, por cima da água (rocha do teste aprovado com o detalhe refeito por pixel; luz relativa da encosta), e a sombra na máscara do passo da luz. Etapas 2 (paredes na placa) e 3 (chão, água, areia e dunas) com planos próprios.
- **Pisos** (estruturas, parte 1; [docs/design/pisos.md](docs/design/pisos.md), teste aprovado em [docs/design/pisos-teste.html](docs/design/pisos-teste.html)): um byte por ponto na grade fina do terreno (`shared/src/floor.ts`; material 1–6 nos 4 bits de baixo, bit 16 = tábuas na vertical, 32/64/128 reservados), em pedaços de 8 × 8 casas como o relevo. `floor:paint` (pincel, retângulo ou cômodo; `paintFloor` devolve os pedaços mudados) / `floor:restore` / `floor:clear`, só o mestre; evento `floors` só com os pedaços que mudaram. *Cômodo* usa `wallRooms(…, { allStyles: true })`: a menor face que contém o clique, faces de dentro viram buracos. Cenas, *Limpar campo*, troca de grid (apaga) e arquivo de sessão. Desenho na placa (`floorPass.ts`/`floorShader.ts`): textura R8UI com borda, um programa por material presente (compilação em paralelo), cobertura bilinear cortada em 0,5 com AA por `fwidth`, partilha entre materiais vizinhos sem emenda, distância à borda para a sujeira e a barra do tapete, medalhão pelas caixas dos tapetes (`floorCarpetBoxes`, até 32). A camada vai entre a água e o relevo. Sem WebGL 2: cores chapadas (`FloorLayer`). No hex, o desenho segue a grade quadrada da grade fina. Depois: pontes e píer, depois escadas, cada um com teste próprio.
- **Pontes e píer** (estruturas, parte 2; [docs/design/pontes.md](docs/design/pontes.md), teste aprovado em [docs/design/pontes-teste.html](docs/design/pontes-teste.html)): `bridges: Bridge[]` por cena (`shared/src/bridge.ts`: pontas em casas, largura 1–3, tipo `plank`/`stone`/`rope`; até 64 por cena, 1 a 40 casas). `bridge:add/update/remove`, só o mestre; cenas, arquivo de sessão, *Limpar campo* (apaga), troca de grid (mantém); `MAP_ONLY`. Altura (`bridgeDeckHeight`): rampa entre os níveis do relevo nas pontas menos o chão, nunca negativa, mais a folga sobre a água; em níveis, a sombra segue a do penhasco (`shadowCells × 1,6` por nível). Na placa (`bridgePass.ts`/`bridgeShader.ts`): lista em uniforms, um programa por tipo, lê a água dos pesos do terreno e a altura do atlas do relevo (`ReliefPass.bindSample`); camada entre o relevo e as paredes. Píer no passo do piso: tábuas sobre a água (≥ metade de água) ganham estacas na borda (grade de 1 casa), espuma, água escura e sombra curta; laje, ladrilho e mosaico, borda de cais. Ferramenta *Ponte* (U) com alças; sem WebGL 2, desenho chapado no Konva. Depois: escadas.
- **Escadas** (estruturas, parte 3, a última; [docs/design/escadas.md](docs/design/escadas.md), teste aprovado em [docs/design/escadas-teste.html](docs/design/escadas-teste.html)): `stairs: Stair[]` por cena (`shared/src/stair.ts`: `shape` `path`/`spiral`/`ladder`, pontos em casas, largura 1–3 (diâmetro no caracol), `stone`/`wood`, `exit` `up`/`down`; até 64 por cena; caminho de 2 a 16 pontos e 1 a 40 casas; de mão de 1 a 4 casas, sempre madeira e largura 1). `stair:add/update/remove`, só o mestre; cenas, arquivo de sessão, *Limpar campo* (apaga), troca de grid (mantém); `MAP_ONLY`. Contas puras com teste: `stairPath` (retas e arcos de raio 0,9, cortado a 45% do trecho), `stairProfile` (amostra o chão a cada 0,02 casa; trecho inclinado num sentido só vira lance de 10 degraus por nível e pelo menos 2,2 casas por nível; lance com degrau de mais de 0,45 casa, na encosta suave, vira grupos de ~3 degraus de 0,35 casa com patamar entre eles, cada grupo onde o chão passa pela altura do meio dele (B-16); o resto, patamar), `stairLoose` (variação < 0,25 nível: um lance de ±1), `stairAt` (ordem do desenho), `reliefSampler` (altura bilinear do mesmo campo do relevo). Na placa (`stairPass.ts`/`stairShader.ts`): caminho e perfil calculados no processador numa textura de dados RGBA32F (uma linha por escada), um programa por formato; chão ao lado pelo atlas do relevo (parede cavada de rocha, barranco ou alvenaria; lateral construída; largura `Δ × 0,6`); sombra das pontes (`shadowCells × 1,6` por nível; caracol por marcha no raio do sol); desenhada na imagem das pontes, depois delas. Ferramenta *Escada* (Y): clique a clique (caminho) ou arrastar (caracol, de mão), alças, acrescentar/tirar ponto; sem WebGL 2, chapada no Konva. Fecha o projeto de estruturas (pisos, pontes e píer, escadas).
- **Ajustes de ponte, escadas e rios** (bloco 3 de 2026-11-24; [docs/design/estruturas-ajustes.md](docs/design/estruturas-ajustes.md), testes aprovados em [ponte-pedra-teste.html](docs/design/ponte-pedra-teste.html), [escadas-relevo-teste.html](docs/design/escadas-relevo-teste.html) e [rios-teste.html](docs/design/rios-teste.html)): cabeceira de pedra com pilares (`bridgeShader.ts`); escadas legíveis (`stairShader.ts`, `LEGIBLE` 0,6, tom pela altura desde o pé); margem suave: o Worker da água manda a meia largura da água em volta (`waterHalfWidth`, máximo da distância num raio de 2 casas, em casas) no canal B do campo (RGBA16F), e o barranco fica com no máximo 40% dela, altura `BANK × clamp(meia largura / 1,5; 0,4; 1) × 0,65` e menos contraste.
- **Moldura da cena e terrenos novos** (bloco 4 de 2026-11-24; [docs/design/moldura.md](docs/design/moldura.md), teste aprovado em [moldura-teste.html](docs/design/moldura-teste.html)): terrenos `packedEarth` e `snow` no fim de `TERRAINS` (11 dos 12 canais dos pesos). `MapConfig.frame?: { cols, rows, style }` (4 a 200 casas, `FRAME_STYLES` madeira/bronze/ferro/pedra) por `battle:grid` (`frame: null` tira), no arquivo de sessão. Regra no servidor (`server/src/actions/frameRule.ts`, contas em `shared/src/frame.ts`): `token:move` (o token inteiro), `allies:gather`, objetos, tochas, baús, paredes, pontes, escadas, correntezas, `effect:add` (origem) e `draw:add` recusam fora ("Fora da moldura."); `paintTerrain`/`paintRelief`/`paintFloor` recebem o recorte e `effect:paint` descarta as casas de fora; nada é apagado ao ligar. Desenho (`framePass.ts`/`frameShader.ts`, gerado da página): mesa de fora (o ladrilho de `tableArt.ts`), moldura por pixel (0,75 casa, perfil, meia-esquadria, ornamento nos cantos) e sombra, numa saída do chão abaixo da luz da cena; sem WebGL 2, recorte e faixa simples no Konva.
- **Mar** (bloco 5 de 2026-11-25; [docs/design/mar.md](docs/design/mar.md), teste aprovado em [mar-teste.html](docs/design/mar-teste.html)): terreno `sea` no fim de `TERRAINS` (12 dos 12 canais), água como `water`/`waterDark` (`isWaterTerrain`). No campo da água (`shared/src/water.ts`): parte de mar por pixel (canal A de `sdfDeep`), **borda aberta** (pontos sem pintura nenhuma a até 2 casas do mar viram mar, até a beira do campo) e **tipo de costa** (`SHORE_*`: praia = areia/terra batida, pedra = pedra/pedra clara ou relevo acima de 0, margem = o resto; espalhado no mar até 2 casas, pedra > praia > margem), numa textura R8 (`uShore`). O relevo só vai ao Worker com mar na cena, 600 ms depois do último traço. Shader (`waterShader.ts`): margem por tipo de costa (praia 1 casa rasa de areia, pedra 0,15 casa funda e cinza, margem 0,4), distância à costa lida do campo (meia precisão), ondulação aberta + frentes paralelas à costa, cor pela profundidade (até 7 casas), carneirinhos, renda, lâmina na praia, arrebentação na pedra, sumiço nas últimas 1,5 casa do campo. Píer (`floorShader.ts`) e pontes (`bridgeShader.ts`) somam o canal do mar aos de `water`/`waterDark` em `waterAt`; o mar da borda aberta (sem pintura) não conta para eles.
- **Fontes de luz** (bloco 6 de 2026-11-25; [docs/design/luzes.md](docs/design/luzes.md), teste aprovado em [luzes-teste.html](docs/design/luzes-teste.html)): `MAP_TORCH_STYLES` com 10 modelos (os 3 de antes + `sconce`, `campfire`, `lantern`, `candles`, `candelabra`, `oilLamp`, `orb`) e `MAP_TORCH_COLORS` (`flame` sem campo); `MapTorch.color?` e `facing?` (arandela, graus), no arquivo de sessão. Servidor: arandela precisa de parede a até `SCONCE_REACH` 0,3 casa ("A arandela precisa de uma parede."), as outras seguem recusando parede; depois de qualquer ação que troca `battle.walls` na mesma cena, `dropLooseSconces` tira as arandelas soltas (`server/src/app.ts`). Cliente: `snapSconce` (parede mais perto até 0,75 casa, base a 0,12 dela, virada para o ponteiro) ao pôr e ao arrastar; `torchModels.ts` (alcance em pés, tremor, ponto da luz, RGB das cores); desenho por pixel em `torchPass.ts`/`torchShader.ts` (gerado da página, um programa por modelo): corpo numa saída própria (`torches`, mistura normal) abaixo das chamas, brilho na saída das chamas; luz no chão com `uColor`/`uFlicker` no `TORCH_FRAGMENT`. Nenhuma fonte passa de 1,6 de altura (a copa começa em 1,7). Ícones do painel pelo mesmo shader (`torchIcons.ts`). Sem WebGL 2, o canvas de antes.
- **Novidade do jogador:** só no cliente: a marca de "já li" (`journal.seenAt`) fica no navegador; o botão do topo ganha bolinha e chega um aviso quando uma entrada liberada é nova ou mudou; a primeira chegada da conexão não avisa.

### 2.15.0 — Troca de motor do mapa (branch `feat/objetos`)
Decidido em 2026-11-21: levar todo o visual do mapa para a placa de vídeo, no padrão de nitidez do chão, em quatro etapas que saem juntas numa versão só: **1. objetos e plantas** (é também a Entrega 2 da *Criação de mapa*); 2. sombra por objeto (tochas, tokens, objeto sobre objeto); 3. névoa de guerra; 4. efeitos e clima.
- **Objetos na placa de vídeo** (etapa 1; [docs/design/objetos.md](docs/design/objetos.md), testes aprovados em [docs/design/objetos-teste.html](docs/design/objetos-teste.html) e [docs/design/objetos-catalogo-teste.html](docs/design/objetos-catalogo-teste.html)): os 28 tipos (`PROP_KINDS`) num passo novo do renderizador do chão (`client/src/map/props/`). A forma de cada tipo e semente é assada uma vez num atlas `TEXTURE_2D_ARRAY` (3 camadas de 2048², lugares pequenos e grandes, 48 ou 24 pontos por casa conforme a quantidade na tela, o menos usado sai; `PropAtlas`): forma (distância até a borda, altura, distância até a borda da parte de cima, material e tom em 4 + 4 bits) e inclinação (normal). A cada desenho, um retângulo instanciado por objeto lê o atlas, aplica o vento (`windOf`; árvore, arbusto, pinheiro, palmeira, grama alta, flores) e calcula na hora o detalhe fino (folhinhas, veio, agulhas, trama) e a luz relativa das paredes (`faceLight`). Duas saídas novas (objetos de baixo e de cima dos tokens), copiadas do canvas WebGL como as outras, só refeitas quando algo muda ou com planta balançando. Sombra na máscara do passo da luz (`PROP_CAST` por tipo × tamanho × `shadowCells`): a dos maciços (`PROP_SOLID`) varre do pé até a ponta, só pela parte alta o bastante; árvore e pinheiro ligam a copa ao pé pelo tronco; nada dentro da própria silhueta. Base no relevo guardada por objeto (para a etapa 2). Edição pelo Konva com nós invisíveis (clique, arrasto, alças); o arrasto manda a posição provisória ao passo (`usePropDrag`). Ícones do painel feitos pela placa. `MapProp` não mudou (nem arquivo de sessão nem servidor). Sem WebGL 2 (ou `groundFailed`): o desenho de antes, com o vento de `PlantWind.tsx`. A sombra do entardecer ficou mais curta (`shadowCells` 100/48) para tudo.
- **Sombra por objeto** (etapa 2; [docs/design/sombras.md](docs/design/sombras.md), teste aprovado em [docs/design/sombras-teste.html](docs/design/sombras-teste.html)): um mapa de alturas na meia resolução da luz, refeito a cada desenho da luz (`client/src/map/ground/heightPass.ts`; RGBA8, altura/4 em R, pela maior), cobrindo a tela e uma faixa em volta (a sombra mais comprida ou o alcance de uma tocha, até 3/4 da tela por lado e 2048 px). Entram os objetos (altura da forma guardada no atlas, com o vento) e os tokens (disco no centro, altura pelo tamanho: `TOKEN_HEIGHT`, de 0,5 a 4; o arrastado já na posição do arrasto). Sol e lua: 32 passos no mapa até `2,6 × shadowCells`, na máscara de sombra junto das paredes e do relevo (sai a sombra por silhueta da etapa 1). Tochas: cada pixel do recorte anda até a chama (16 passos em cada uma das 4 origens macias), com a altura da chama (`TORCH_HEIGHT`: fincada 1,2, de ferro 1,6, braseiro 0,6; do token, a altura dele + 0,3, no centro) e ignorando o portador; a força segue a luz da cena (dia 0,12). Começo dos passos variado por pixel (borda macia). Os tokens perdem a sombrinha fixa da arte com o chão na placa (`tokenGroundShadow`). Token voando faz sombra como no chão; o relevo não entra no mapa de alturas (fica com a máscara dele).
- **Névoa na placa de vídeo** (etapa 3; [docs/design/nevoa.md](docs/design/nevoa.md), teste aprovado em [docs/design/nevoa-teste.html](docs/design/nevoa-teste.html)): a regra da visão não muda (o servidor decide por casa, `sightCells`/`updateSight`, e filtra por elas); a placa só desenha. Duas máscaras na metade da tela, refeitas quando a visão ou a tela mudam (`client/src/map/ground/fogPass.ts`): as casas (agora, explorado, revelado; a pincelada "cobrir" apagada), em triângulos por trecho de linha (no hex, o polígono de cada casa), e a linha de visão de cada aliado (`lightPolygon` com as paredes que o cliente tem e os objetos que bloqueiam; e o círculo sem paredes), com o alcance encolhido meia casa (`FOG_CELL_INSET`) para cair inteiro nas casas que o servidor manda (`fogGeometry.ts`, testado). À noite (sem alcance da cena), a luz de tochas além da visão: o leque longo de quem vê (alcance do dia) cortado pela área acesa de cada tocha que o cliente conhece (fixas e de quem a carrega à vista; `fogLit`). Limpo = linha de visão ∩ casas, mais o revelado. Borda: firme rente às paredes, fiapos (até ~1,5 casa) só fora do círculo do alcance; explorado só se espalha para o nunca visto. Fumaça por um ruído pronto (256², duas nuvens), saída pré-multiplicada; o explorado do jogador perde a cor por uma camada à parte com mistura "saturação"; as copas (`propsAbove`) somem no nunca visto e escurecem no explorado. A fumaça anda num laço próprio (só a névoa é refeita). Sem WebGL 2 (ou com o chão desligado), `FogLayer` de antes.
- **Efeitos de área na placa de vídeo** (etapa 4, parte 1; [docs/design/efeitos.md](docs/design/efeitos.md), teste aprovado em [docs/design/efeitos-teste.html](docs/design/efeitos-teste.html)): `client/src/map/effects/`. Cada efeito tem uma máscara (8 px por casa, 6 casas de folga, níveis menores), feita quando a forma muda (`effectTriangles`: círculo, polígono do 5e por `areaPolygonCells`, casas pintadas no quadrado ou no hex). Um programa por tipo (corpos gerados da página aprovada), desenhado na caixa da forma mais 1,5 casa, com as partículas no shader; a cor trocada tinge (`effectTint`), o desligado fica parado a 30%. Saída `effects` no lugar da camada dos efeitos (o `EffectShape` fica só com a borda). Luz (`effectLook`): fogo, sagrada e eletricidade acendem (5, 5 e 4 casas em volta), tóxico e ácido brilham fraco (2), a escuridão multiplica a luz por 1 − 0,93 × área; o leque é `lightPolygon` do meio da área, com a sombra pela marcha da tocha (`HEIGHT_SHADE`, chama a 1 casa, a área como portador). Sem WebGL 2, `EffectShape` de antes.
- **Clima vivendo no mapa** (etapa 4, parte 2; [docs/design/clima.md](docs/design/clima.md), teste aprovado em [docs/design/clima-teste.html](docs/design/clima-teste.html)): `client/src/map/weather/`. Três desenhos de tela cheia (shaders gerados da página aprovada, `WEATHER_SHADER_INDEX`): a cobertura do chão (logo acima do chão), o que anda no ar (acima das copas, abaixo da luz) e o que brilha sozinho com o clarão do relâmpago (acima da luz). Acúmulo e relâmpagos pelo `startedAt` (`weatherClock`: máximo em 120 s, vezes a intensidade; `LightningClock` e `flash` de hoje). Telhado: os cômodos fechados da luz (`wallRooms`, as paredes que cada um tem) numa textura de 8 px por casa (`roofArea`, teto de 2048 px). Vento: `tan` do ângulo do clima, o mesmo das plantas. Reduzir efeitos: metade das partículas e sem clarão. `WeatherOverlay` fica só com o som (`soundOnly`); sem WebGL 2, a película de antes.

### 2.16.0 — Ajustes do mapa e desempenho em computador fraco (branch `feat/ajustes-2.16`)
Pedido do dono em 2026-11-25, em quatro blocos:
- **Moldura, nomes e objetos:** *Pincel* virou *Pintar efeitos*; a ponte de tábuas saiu do painel *Objetos* (a ferramenta *Ponte* já faz as três); o mar vai até a moldura e o mar aberto só tem costa junto à terra pintada; fora da moldura fica só a luz geral (sem sombra do relevo nem poça de tocha); clima não se acumula sobre a água; o aviso de não salvo passa a ser contado no servidor (`revision` / `savedRevision` no `Store`, `unsaved` no estado do mestre, `session:saved` depois de gravar o arquivo), valendo para qualquer ação que muda o arquivo de sessão.
- **Desempenho em placa de vídeo integrada** ([docs/design/desempenho.md](docs/design/desempenho.md)): medidor de fps (*Configurações*); arrastar o mapa só no palco, com o chão desenhado com folga e a visão no React a cada 15% da tela; relevo empacotado no Worker; resolução dinâmica do chão (`ResolutionGovernor` em `shared/src/resolution.ts`: 100, 85, 70 ou 60% dos pixels, pelos quadros perdidos enquanto anima); qualidade do mapa por aparelho (*Automática*, *Nítida*, *Leve*).
- **Ponte e sombras:** o tabuleiro e as cabeceiras da ponte escondem os objetos de baixo (máscara na segunda saída do desenho das pontes); os marcados *Acima dos tokens* continuam por cima. A máscara da sombra do sol é desfocada em 0,18 casa.
- **Objetos redesenhados** (teste aprovado em [docs/design/objetos-2-16-teste.html](docs/design/objetos-2-16-teste.html)): flores, grama alta, cogumelos, ossos e tronco caído; material de osso novo e casca de madeira morta (só no tronco caído).

### 2.17.0 — Mapa mais leve e terreno redesenhado (branch `feat/ajustes-2.17`)
Pedido do dono em 2026-12-01, do teste da 2.16 ("difícil de publicar do jeito que está"); itens B-06 a B-22 do backlog (histórico em [docs/historico/backlog-2.17.md](docs/historico/backlog-2.17.md)):
- **Placa de vídeo:** os contextos WebGL pedem `powerPreference: "high-performance"` e o app do mestre liga `force_high_performance_gpu`; o medidor de fps e o relatório do teste mostram a placa que desenha (no Chromium do Windows o `powerPreference` não troca o adaptador: no navegador vale a configuração de Gráficos do Windows, no README).
- **Desempenho do mapa** ([docs/design/desempenho.md](docs/design/desempenho.md)): W A S D pelo caminho do arraste; na *Automática* e na *Leve*, o desenho do meio do gesto sai com os pixels da *Leve*, num canto do canvas, sem mudar o tamanho dele; névoa, véu, cobertura do clima e névoa nas copas em meia resolução; sombra pela luz das tochas só com objeto ou token ao alcance; pincéis de relevo, terreno e piso sem redesenhar o mapa no React (o terreno refaz só o retângulo em volta do pincel). **Régua de desempenho (2026-12-02):** o notebook de desenvolvimento, na *Automática*, arrastar e dar zoom com água animando a ≥ 58 fps e p95 ≤ 17 ms, e desenho completo do chão em 100% ≤ 33 ms; o PC de mesa saiu da régua.
- **Saídas em blocos** ([ADR-24](docs/adr/ADR-24-saidas-do-mapa-em-blocos.md), [docs/design/saidas.md](docs/design/saidas.md)): o canvas do chão é um `OffscreenCanvas` sem `preserveDrawingBuffer`; as saídas são guardadas em texturas e montadas na placa em 7 blocos, entregues por `transferToImageBitmap` a telas `bitmaprenderer` encaixadas entre as camadas do Konva; o grid é desenhado pela placa. Camadas Konva 25 → 19, telas do mapa ~244 → ~118 MB.
- **Animação no gesto:** água, tochas, vento, névoa e clima continuam no arraste e no zoom, refazendo o último desenho do gesto na mesma visão e no mesmo tamanho; o nítido vem ao soltar. As camadas paradas em texturas (B-21) foram medidas e não pagaram com o terreno de hoje: ficaram em espera.
- **Terreno redesenhado** (teste aprovado na página do B-19): borda entre terrenos por disputa (tufos de grama e pedra sobre areia e terra, areia nas juntas), sombra curta do mais alto no mais baixo, manchas grandes de cor contra a repetição, areia e terra molhadas perto da água; a qualidade muda o terreno (*Leve* sem relevo nem sombra, *Nítida* com grão e brilhos).
- **Construção:** ponteiro por ferramenta; prévia de verdade, meio transparente, de ponte, escada, área (mirada antes de pôr, girada por Q/E), objeto, baú e tocha; amostras do painel *Construir* desenhadas pela placa; tamanho padrão por tipo de objeto; botão *Píer* no painel *Ponte*; sombra do relevo calculada na altura de pontes e escadas, e degraus em grupos na encosta suave.
- **Teste de desempenho no app:** em *Configurações → Este dispositivo* (só mestre, roda no executável), com relatório copiável.

### 2.18.0 — Fluxos mais simples, tutoriais e gerador de cenas travado (branch `feat/ajustes-2.18`)
Pedido do dono em 2026-12-09 (achados no notebook, no app baixado): correções e melhorias juntas numa versão só; itens B-23 a B-35 e B-38 a B-44 do backlog (histórico em [docs/historico/backlog-2.18.md](docs/historico/backlog-2.18.md)):
- **Menos botões, menos carga** ([docs/design/fluxos.md](docs/design/fluxos.md)): modos *Preparar* e *Jogar* do mestre, *Construir* como barra na borda do mapa, busca de ações (Ctrl+K) e menu do botão direito no chão e nos objetos; tutoriais guiados para mestre e jogador.
- **Hora e clima num controle só:** relógio do céu no canto do mapa com intensidade, vento e som do clima.
- **Efeitos:** ataque de um token no outro, efeito no chão que avisa o mestre e rola o dano (o app continua só registrando, ADR-06), peso ao pegar e largar o token.
- **Desempenho:** mudanças no jogo, chuva à noite e o relógio do céu não derrubam mais o fps; sombras das tochas lisas.
- **Gerador de cenas** ([ADR-25](docs/adr/ADR-25-gerador-de-cena-deterministico.md), [docs/design/gerador.md](docs/design/gerador.md)): nove tipos, prévia no cliente com a mesma função e semente que o servidor roda. Saiu travado na 2.18 (a entrada só aparecia com `--gerador` no app do mestre ou `?gerador=liberar` no navegador); desde a 2.19 (B-50) aparece para todo mestre.
- **Tamanho GG no backlog:** item muito maior que um G comum (mais de quatro fases), como o B-35.

### 2.18.1 — Objetos sem piscar no zoom (branch `fix/b46-arvores-piscando`)
Correção do B-46 (histórico em [docs/historico/backlog-2.18.md](docs/historico/backlog-2.18.md)): na troca de resolução do atlas das formas dos objetos ([docs/design/objetos.md](docs/design/objetos.md)), as formas da resolução anterior ficam no atlas e seguem desenhadas (cor e sombra) até a nova ficar pronta; o lugar novo é escolhido para não apagar forma antiga ainda na tela. Os lugares de cada resolução encaixam exatamente nos da anterior (328, 164 e 82 px nos grandes; 192, 96 e 48 nos pequenos), e o alcance da forma no lugar é o mesmo em toda resolução.

### 2.19.0 — Correções da sessão de jogo, desempenho, cura e taverna (branch `feat/ajustes-2.19`)
Itens no histórico em [docs/historico/backlog-2.19.md](docs/historico/backlog-2.19.md); roteiro de teste em [docs/testes/2.19.md](docs/testes/2.19.md).
- **Correções da sessão de jogo de 2026-12-19 (B-52 a B-61):** relógio do céu e som do clima, log fora do arquivo de sessão, log em janela própria no app do mestre, zoom sem ir e voltar, ficha de outro jogador, aviso de token dentro de efeito, efeito de área livre e ping na cor do personagem.
- **Arquivo de sessão sem o log (B-54):** salvar guarda a mesa (personagens, fichas, mobs, cenas, mapa), não as rolagens nem as mensagens; cada sessão de jogo começa com o log vazio.
- **Área e efeito em posição livre (B-60):** a área fica onde o mouse está; **Shift** prende na casa (centro ou vértice no hex). Efeito já posto se move pela alça no meio.
- **Regras do B-84 (2026-12-26):** o mestre tira da lista *Na sessão* quem já saiu (`player:remove`; o personagem fica sem dono); o descanso longo tira a *Concentração* e o que dependia dela; a rolagem aberta de quem os jogadores não veem chega a eles sem o nome (`LogEntry.unseen`); cidade e nome novos no mundo nascem *Só eu*.
- **Sussurro entre jogadores (B-66):** o jogador pode sussurrar para outro jogador; o mestre também recebe (decisão do dono), e a tela avisa quem escreve (B-84). Passa pelo filtro por papel de `server/src/view.ts`.
- **Passar personagem (B-64):** só o mestre, para um jogador conectado; o personagem vai inteiro.
- **Cura e itens de cura (B-67, [docs/design/cura.md](docs/design/cura.md)):** o app continua um registro (ADR-06): a cura rola e aparece no log com *Aplicar* por alvo; quem aplica é o dono do alvo ou o mestre, uma vez, e a vida sobe até o máximo. O dano com alvo tem o mesmo *Aplicar* no log (B-84). Usar um item de cura gasta uma unidade na hora.
- **Desempenho:** primeira água e ponte de pedra sem travar (B-45: programas com duas saídas viram programas de uma saída, regra em `glKit.ts`); arraste em tela grande (B-63: camada que não escuta clique não refaz o canvas de clique); programas do mapa aquecidos um por vez (B-49); ações que chegam juntas mandam o estado uma vez só e os painéis só redesenham quando muda o que mostram (B-70, revisão do [ADR-05](docs/adr/ADR-05-sincronizacao-por-estado-completo-filtrado-por.md)).
- **Gerador de cenas liberado (B-50):** sem a trava da 2.18; só o mestre vê. A taverna ganhou planta com forma e pátio (B-48), janelas e luz de fora pela hora (B-47) e mobília própria (B-49).
- **Formatação com Prettier (B-51):** largura 160, LF; `npm run format` antes de commitar e `format:check` no CI.
- **Adiado:** desempenho no celular (B-62), porque ninguém joga pelo celular por enquanto. O restante do backlog (itens G e GG: geradores novos, mapa de continentes, navio, MCP) vai para a 2.20.

### 2.20.0 — Mapa do mundo, cenários novos, navio, cachoeira, busca e cenas com a IA (branch `feat/ajustes-2.20`)
Itens no histórico em [docs/historico/backlog-2.20.md](docs/historico/backlog-2.20.md); roteiro de teste, para depois do lançamento, em [docs/testes/2.20.md](docs/testes/2.20.md).
- **Busca pelos nomes do jogo (B-72):** Ctrl+K acha também objetos, terrenos, pisos, efeitos da cena, bestiário, diário, itens e magias. Lê só o estado que o servidor já filtrou por papel.
- **Objetos por categoria (B-76, [docs/design/objetos.md](docs/design/objetos.md)):** o painel *Objetos* tem sete categorias, busca e *Usados há pouco*, guardados no navegador; todo tipo de objeto tem categoria obrigatória. Objetos no mapa e arquivos de sessão não mudam.
- **Gerador: deserto, fazenda, portões da cidade e cidade (B-68, [docs/design/gerador.md](docs/design/gerador.md)):** o gerador passa a treze tipos de cena, com dezessete objetos novos, dois calçamentos e a parede de ameias. Os cenários dividem as peças comuns: prédios (`building.ts`, `cottage.ts`), muralha (`cityWall.ts`) e ruas (`town.ts`).
- **Casas só de telhado (B-68, [ADR-28](docs/adr/ADR-28-casa-de-telhado-como-peca-do-mapa.md)):** peça do mapa com lista própria por cena (até 80), posta pelo mestre com a ferramenta *Casa* ou pelo gerador. Tapa a visão, a névoa e a luz como um volume (B-77, [docs/design/nevoa.md](docs/design/nevoa.md)), com *Atrapalha a visão* por casa; os objetos que atrapalham a visão contam como círculo. Não segura o movimento (ADR-06).
- **Redesenho do chão em faixas (B-68, [docs/design/desempenho.md](docs/design/desempenho.md)):** ao arrastar, o próximo desenho do chão é preparado aos poucos, com o anterior na tela. Vale para todos os mapas.
- **Preparo dos objetos numa saída só (B-68):** a regra do B-45 vale também para o atlas dos objetos; abrir a página numa cena com muitos tipos deles trava bem menos.
- **Mapa do mundo (B-36, B-78, B-74, [ADR-27](docs/adr/ADR-27-mundo-como-fundo-de-cena.md), [docs/design/mundo.md](docs/design/mundo.md)):** recurso à parte, só na janela *Mapa do mundo*, fora das cenas e da mesa. Continentes gerados pela semente ou a imagem do mestre, que pode ser trocada sem perder o que está no mapa; até 10 por sessão. Nomes, lugares e marcadores editáveis, ligados às cenas e ao diário. O jogador abre o mundo liberado a qualquer hora, filtrado no servidor. O pincel do mundo (B-75) fica no backlog.
- **Navio (B-37, [ADR-26](docs/adr/ADR-26-navio-como-peca-do-mapa.md), [docs/design/navio.md](docs/design/navio.md)):** escuna de 14 ou 8 casas e galeão de 24, peça do mapa com lista própria por cena (até 4), posta pelo mestre com a ferramenta *Navio*; o convés funciona como chão, com a altura de cada andar do galeão.
- **Cenas com a IA do mestre (B-69, [ADR-29](docs/adr/ADR-29-mcp-dentro-do-servidor-do-mestre.md), [docs/design/mcp.md](docs/design/mcp.md)):** servidor MCP numa porta própria, só nesta máquina, desligado até o mestre ligar e com chave separada da chave de mestre. Cobre toda a criação de mapa, em cenas que a IA criou ou copiou e fora de combate; loot, magias em campo, névoa e abrir cena continuam do mestre. Falta o teste com uma IA de verdade.
- **Só a página da mesa conecta ([ADR-09](docs/adr/ADR-09-identidade-sem-autenticacao-mestre-definido-por.md)):** o servidor recusa conexão vinda de página de outro site, e ser mestre sem a chave exige abrir por um endereço desta máquina.
- **Cachoeira (B-79, [docs/design/cachoeira.md](docs/design/cachoeira.md)):** água que cruza uma escarpa vira cachoeira automaticamente, sem peça e sem dado novo no arquivo de sessão. A IA do mestre a vê na planta e no resumo.
- **Adiado:** menus mais simples (B-71) para a 2.21, com exemplos do dono; desempenho no celular (B-62) sem versão definida.

### 2.21.0 — Correções da 2.20: primeira abertura mais rápida e setas (branch `feat/ajustes-2.21`)
Itens no histórico em [docs/historico/backlog-2.21.md](docs/historico/backlog-2.21.md); roteiro de teste, para depois do lançamento, em [docs/testes/2.21.md](docs/testes/2.21.md).
- **Miniaturas do *Construir*:** o painel aberto passa na frente do preparo dos outros, e as da *Casa* ficam guardadas entre aberturas.
- **Escada (B-80):** o programa da placa compila em uns 4 s em vez de 30, com o mesmo desenho.
- **Cena gerada (B-81):** o que a cena na tela precisa compila antes de tudo e em paralelo (até 6 programas); enquanto falta uma parte, o mapa avisa *Carregando a cena…*, também para os jogadores. O preparo em segundo plano segue um por vez.
- **Andar com as setas (B-82):** um passo por vez, no tempo do deslize; a repetição do teclado só diz que a tecla ficou segurada. A pausa antes do segundo passo é a do teclado (decisão do dono).
- **Régua e área com mais de uma conexão:** só somem quando cai a última conexão da pessoa, ou quando a mesa é fechada.
- **Adiado:** menus mais simples (B-71) para a 2.22, com exemplos do dono.

### 2.22.0 — Correções do QA e celular mais leve (branch `fix/perda-de-dados`)
Itens no histórico em [docs/historico/backlog-2.22.md](docs/historico/backlog-2.22.md); roteiro de teste, para depois do lançamento, em [docs/testes/2.22.md](docs/testes/2.22.md).
- **QA que joga (B-83):** um agente sem acesso ao código joga no app de produção, como mestre e como jogador ([docs/design/qa.md](docs/design/qa.md)). Os nove circuitos rodaram na 2.21.0, e os achados viraram o B-84.
- **Edição simultânea:** ficha, magia, ataque, item e diário comparam três versões (a de quando abriu, a digitada e a da mesa), juntam o que não conflita e perguntam o resto. Tudo no client.
- **Sigilo:** para o jogador, a porta secreta é parede comum até o mestre revelar, mesmo aberta; o log não diz o nome de quem ele não vê; cena gerada nasce com névoa e pode ser criada sem abrir.
- **Combate:** mob abatido não recebe a vez; sair da ordem passa a vez de verdade; voltar e avançar o turno não desconta duração duas vezes; o descanso longo tira a *Concentração*. Aplicar dano ou cura do log continua sendo um clique da pessoa (ADR-06).
- **Desempenho:** a sombra e a luz do token arrastado vão no desenho da animação; o mapa parado não redesenha mais por causa das amostras do *Construir*.
- **Celular (B-62):** fora da aba *Mapa*, o mapa não desenha; no telefone, camadas do Konva a no máximo 2 × e *Automática* com teto de 70%. Falta o dono conferir o calor no iPhone.
- **Adiado:** menus mais simples (B-71) para a 2.23, com exemplos do dono.

### 2.23.0 — Arraste com rastro, ruas à mão e moldura no começo da cena (branch `fix/movimento-e-layout`)
Itens no histórico em [docs/historico/backlog-2.23.md](docs/historico/backlog-2.23.md); roteiro de teste, para depois do lançamento, em [docs/testes/2.23.md](docs/testes/2.23.md).
- **Arraste com rastro (B-85, [docs/design/movimento-com-rastro.md](docs/design/movimento-com-rastro.md)):** o caminho é o que a mão fez, mostrado num fio de bronze; voltar por cima apaga. `token:move` leva as casas do caminho e o servidor confere que ele começa no token, termina no destino e passa só por casas vizinhas. Ctrl ao soltar põe o token direto, sem caminho.
- **Dano ao atravessar:** em combate, passar por dentro de um efeito com dano avisa, mesmo parando do outro lado. Continua sendo só aviso (ADR-06).
- **Contador:** quanto o token andou na vez (`walked`, em casas), por arraste ou setas, sem limite e com *Zerar*. Vai no arquivo de sessão.
- **Setas na diagonal:** duas setas juntas, no quadrado. No hexagonal, vale a última apertada.
- **Moldura no começo da cena ([docs/design/moldura.md](docs/design/moldura.md)):** oferecida no mapa vazio e no *+ Cena*, primeira do *Construir*, com explicação, miniaturas e tamanhos prontos. Continua opcional.
- **Menus mais simples (B-71):** vira item contínuo, caso a caso; não fecha com uma versão.
- **Ruas à mão ([docs/design/pisos.md](docs/design/pisos.md)):** o calçamento (paralelepípedo e pedra redonda) fica na ferramenta *Terreno*, mas por dentro continua piso. Pintar outro terreno por cima tira as pedras. O traço dos pincéis de terreno, piso e relevo sai contínuo com o mouse rápido.

### 2.24.0 — Combate em lote, telão, zonas com gatilho e catálogo de magias (branch `feat/ajustes-2.24`)
Itens no histórico em [docs/historico/backlog-2.24.md](docs/historico/backlog-2.24.md); roteiro de teste, para depois do lançamento, em [docs/testes/2.24.md](docs/testes/2.24.md).
- **Seleção múltipla (B-86, [docs/design/selecao-multipla.md](docs/design/selecao-multipla.md)):** escolher vários tokens com Ctrl e, de uma vez, mover, dar dano ou cura, pôr e tirar condição, ocultar, tirar do mapa e remover. As ações `group:*` conferem todos no servidor e só então aplicam (tudo ou nada). O jogador age só nos próprios aliados.
- **Dano em área pelo log (B-87):** *Inteiro*, *Metade* ou *Nada* em cada alvo, ou em todos os que faltam. O dano lista todos os que estão na área, até 30 (`LIMITS.areaTargets`): a mirada ou a só marcada com a ferramenta *Área* (B-97). A mesa decide quem passou no teste (ADR-06).
- **Mostrar só para alguns (B-92):** o cartão e a linha do log saem do servidor só para o mestre e os escolhidos; o escolhido não recebe a lista de quem mais viu.
- **Tempo por turno (B-96):** opção da mesa em segundos (0 = desligado, o padrão), só nos turnos dos jogadores. Só avisa: cor para todos, toque para quem está na vez e para o mestre; nunca passa a vez (ADR-06). Para com a *Pausa*. O relógio em andamento não vai no arquivo de sessão.
- **Marcadores na cena (B-91;** [docs/design/marcadores-cena.md](docs/design/marcadores-cena.md)**):** anotação do mestre num ponto do mapa (`battle.markers`, até 60 por cena, no arquivo de sessão). Só o mestre mexe. O jogador recebe só os liberados e já descobertos, sem a nota do mestre, e a ligação com o diário só com a entrada liberada. A IA do mestre não os lê nem muda.
- **Resumo da sessão (B-95;** [docs/design/resumo-da-sessao.md](docs/design/resumo-da-sessao.md)**):** o servidor anota os momentos do jogo (`game.moments`, até 400, no arquivo de sessão) e só o mestre os recebe, quando pede (`journal:recap`). O client monta uma entrada do diário não liberada: no texto, só o que os jogadores viam na hora; o resto, na nota secreta. Salvar gasta os momentos usados (`recapUpTo`); descartar, não. Registra, não pontua ninguém (ADR-06), e o log continua fora do arquivo (B-54).
- **Biblioteca de cenas e conjuntos (B-89;** [docs/design/biblioteca-de-cenas.md](docs/design/biblioteca-de-cenas.md)**):** só o mestre. Duplicar cena e cena em arquivo próprio (entra como cena nova, com a mesma conferência do arquivo de sessão); a cópia é preparo para jogar de novo, não o retrato da luta. Conjuntos (`game.kits`, até 40, no arquivo de sessão): peças inteiras de um retângulo da cena, sem o chão pintado, postas em qualquer cena do mesmo tipo de grid, tudo ou nada, com um desfazer só. Nada é gravado sozinho (ADR-04). Fora desta versão: girar ao pôr e conjuntos de fábrica.
- **Zonas com gatilho (B-93;** [docs/design/zonas-com-gatilho.md](docs/design/zonas-com-gatilho.md)**):** área que só o mestre vê (`battle.zones`, até 30 por cena, no arquivo de sessão). Quando um aliado entra ou atravessa, o servidor abre um cartão para o mestre, uma vez, e ele dispara o que preparou: revelar, tocar, mostrar, levar a outro ponto ou parar na entrada. Nada acontece sozinho (ADR-06), e o jogador não recebe nada que mostre que a zona existe.
- **Modo telão (B-94;** [docs/design/telao.md](docs/design/telao.md)**):** a mesa numa TV ou projetor, só para olhar (`?janela=telao`, até 2, `LIMITS.screens`). Entra pelo evento `screen:join`, sem chave e à parte dos jogadores: o servidor recusa qualquer ação dele, e ele nunca vira mestre, nem em `localhost` (a exceção à ADR-09 é de propósito). Recebe menos que um jogador sem personagem. A câmera é dele, não a do mestre. No computador da mesa, é o telão que cede qualidade primeiro. Fora desta versão: escala real para miniaturas e controle remoto da câmera.
- **Catálogo de magias (B-90;** [docs/design/catalogo-magias.md](docs/design/catalogo-magias.md)**):** as 319 magias do SRD 5.1 em três idiomas, abertas a todos na mesa. *Adicionar à ficha* põe uma cópia independente; a área e a concentração são atalhos que a pessoa clica (ADR-06).
- **Inimigo oculto e numeração (B-97):** entre os mobs e NPCs de mesmo nome, os ocultos ficam com os últimos números, para o salto não os entregar. Com a iniciativa em andamento, ocultar não muda nome. Não cobre a névoa.
- **Adiado:** andares na mesma cena (B-88), só com o desenho ([docs/design/andares.md](docs/design/andares.md)) e o [ADR-30](docs/adr/ADR-30-andares-dentro-da-cena.md).

### 2.25.0 — Catálogo de itens, busca completa e sobras do QA (branch `feat/catalogos-sistema`)
Itens no histórico em [docs/historico/backlog-2.25.md](docs/historico/backlog-2.25.md); roteiro de teste, para depois do lançamento, em [docs/testes/2.25.md](docs/testes/2.25.md).
- **Catálogo de itens (B-100;** [docs/design/catalogo-itens.md](docs/design/catalogo-itens.md)**):** 245 itens comuns e 240 mágicos do SRD 5.1 em três idiomas, abertos a todos na mesa, para a ficha e para os baús. O que se adiciona é uma cópia independente. CA, peso e preço são só informação: o app não soma nada na ficha (ADR-06).
- **Item não identificado (B-100):** o mestre escreve o que os jogadores veem; os dados reais ficam no servidor e só ele os recebe, também na ficha em arquivo. *Identificar* é decisão do mestre.
- **Sistema dos catálogos (B-99):** dizem que são compatíveis com 5E (SRD 5.1, de 2014) e que usar é opcional. Um segundo sistema fica para depois.
- **Ctrl+K acha tudo (B-101;** [docs/design/fluxos.md](docs/design/fluxos.md)**):** toda lista de opções do app entra na busca ou numa lista de exceções com o motivo, e um teste cobra isso. O que mudaria a cena de todos na hora só leva ao lugar.
- **Voltar atrás no log (B-98;** [docs/design/sobras-qa-2-24.md](docs/design/sobras-qa-2-24.md)**):** desfazer a vida reabre a linha da rolagem que a mudou, e cada selo tem o próprio desfazer (`roll:reopen`), com a permissão de quem aplica. Se a vida mudou depois, recusa. O que dá para desfazer não vai no arquivo de sessão.
- **Adiado:** a fase 4 do B-98 (esconder a iniciativa dos inimigos, nome da magia na área e quadro do telão), já decidida, e os andares na mesma cena (B-88).

### 2.26.0 — Andares na mesma cena e o que a mesa vê (branch `feat/ajustes-2.26`)
Itens no histórico em [docs/historico/backlog-2.26.md](docs/historico/backlog-2.26.md); roteiro de teste, para depois do lançamento, em [docs/testes/2.26.md](docs/testes/2.26.md).
- **Andares na mesma cena (B-88;** [docs/design/andares.md](docs/design/andares.md), [ADR-30](docs/adr/ADR-30-andares-dentro-da-cena.md)**):** até 5 por cena, todos com o mesmo grid. Cada jogador recebe só o andar do próprio personagem, e o servidor não envia nada do que há nos outros; das outras pessoas, só em que andar estão. O mestre escolhe qual vê. Iniciativa, rolagens, hora e clima continuam da cena.
- **Trocar de andar (B-88):** o mestre leva quem quiser; o jogador usa sozinho as escadas que o mestre liberou, por um botão. Nada acontece só por pisar (ADR-06).
- **Lugar fechado (B-88):** passou a ser de cada andar, sem luz do dia nem clima. O andar criado abaixo da entrada do grupo já nasce assim.
- **Construir no escuro (B-103):** com uma ferramenta do *Construir* na mão, o mapa clareia só na tela do mestre. O contorno do andar vizinho também só vai a ele.
- **Arquivos:** sessão e cena salvas na 2.26 não abrem nas versões anteriores; as antigas abrem aqui.
- **O que a mesa vê (B-98, fase 4;** [docs/design/sobras-qa-2-24.md](docs/design/sobras-qa-2-24.md)**):** a iniciativa de mobs e NPCs pode ser escondida por regra da mesa (`hideFoeInitiative`, começa desligada); o número não sai do servidor. O nome da magia vai com a área do jogador; o da magia do mestre o servidor corta. O telão abre o quadro para os adversários a até 12 casas e a área marcada, sem passar de 24 casas de altura.
- **Adiado:** as outras sobras do QA dos andares (B-103), como seguir a vez entre andares, e as do QA da sessão inteira (B-102).

### 2.27.0 — Sobras dos andares e da sessão inteira (branch `feat/ajustes-2.27`)
Itens no histórico em [docs/historico/backlog-2.27.md](docs/historico/backlog-2.27.md); roteiro de teste, para depois do lançamento, em [docs/testes/2.27.md](docs/testes/2.27.md).
- **Entre andares (B-103 e B-104;** [docs/design/andares.md](docs/design/andares.md)**):** clicar em quem está em outro andar leva até lá; *Levar ao andar…* pede o clique da chegada; a escada sugere o andar vizinho, mas só liga com um clique, porque há escada só de enfeite. A mira continua valendo só no andar à vista.
- **Lugar fechado:** um pouco mais claro só na tela do mestre; jogadores, telão e *Ver como jogador* seguem no escuro.
- **Nomes de andar:** não se repetem na mesma cena; sessões antigas com repetidos abrem como antes.
- **Dados e personagem caído (B-102):** *Dano* ou *Cura* é uma escolha à vista. O jogador é avisado quando o personagem cai; o app não rola nem decide nada por ele (ADR-06).
- **Sobras do QA (B-105):** a mira vale também pelas listas e não leva o alvo do ataque para a cura; o dano por aplicar avisa como a cura; quem procura casa livre não atravessa parede. Os avisos sugerem, a pessoa decide (ADR-06).
- **Aura com dano:** quando o dono anda, quem ela alcança recebe o aviso, uma vez por turno, como ao arrastar o efeito.
- **Arquivos:** o formato de sessão e de cena não mudou.

### 2.27.1 — Publicação por ambiente (branch `release/2.27.1`)
Primeira versão publicada pelo CD de prod; roteiro em [docs/testes/2.27.1.md](docs/testes/2.27.1.md).
- **Git Flow e CD de prod e de dev ([ADR-31](docs/adr/ADR-31-git-flow-e-cd-por-ambiente.md)):** versão nova na `master` publica sozinha; o app de teste sai pelo botão, com identidade DEV.
- **No app de produção:** nada muda. A identidade DEV só aparece no que o CD de dev gera.
- **Arquivos:** o formato de sessão e de cena não mudou.

### 2.28.0 — Temas, menus mais claros e entrada mais rápida (branch `release/2.28.0`)
Itens no histórico em [docs/historico/backlog-2.28.md](docs/historico/backlog-2.28.md); roteiro de teste, para depois do lançamento, em [docs/testes/2.28.md](docs/testes/2.28.md).
- **Temas (B-106;** [docs/design/lapidacao.md](docs/design/lapidacao.md), [ADR-33](docs/adr/ADR-33-temas-por-variaveis-de-css.md)**):** Forja (padrão), Astrolábio, Biombo do mestre e Grimório, o visual do E20. A escolha é de cada aparelho; o mapa e os tokens não mudam.
- **Disposição da tela (B-106;** [ADR-32](docs/adr/ADR-32-disposicao-da-tela.md)**):** no computador, *Colunas* (padrão) ou *Mapa aberto*, com o mapa na tela toda e os painéis por cima. Também é escolha de cada aparelho; nenhuma função existe só em uma das duas.
- **Menus (B-106):** uma ação principal por painel e o resto em menus de três pontos; coluna da direita em duas abas; zoom no canto do mapa. Nenhuma função saiu.
- **Próximo passo à vista (B-71, casos 1 a 15):** o app oferece o dano depois do ataque, sem dizer se acertou (ADR-06); lembra quem falta pôr no mapa e a iniciativa que falta rolar; e o mestre confere a visão de *Um jogador qualquer* sem ninguém na mesa, com os mesmos filtros do servidor.
- **Avaliação de UX (B-108;** [docs/design/ux.md](docs/design/ux.md)**):** um agente usa o app como quem nunca o viu. Ele e o QA só rodam com o sim do dono.
- **Mapa maior que Full HD (B-106;** [docs/design/desempenho.md](docs/design/desempenho.md)**):** com a placa no limite, o arraste perde um pouco de nitidez, e a água e o clima param durante o zoom.
- **Entrar e abrir mais rápido (B-107):** os textos do client vão em gzip pronto do build; o `.exe` portátil vai em zip, abre em metade do tempo e pesa cerca de 165 MB.
- **Arquivos:** o formato de sessão e de cena não mudou.

### 0.29.0 — Aviso de versão nova e instalador de teste (branch `release/0.29.0`)
Mais nova que a 2.28.0: a numeração voltou para 0.x ([ADR-34](docs/adr/ADR-34-numeracao-0-x-ate-comecar-a-vender.md)). Fases 1 a 5 do B-03 ([docs/design/instalador.md](docs/design/instalador.md)); roteiro de teste, para depois do lançamento, em [docs/testes/0.29.md](docs/testes/0.29.md).
- **Aviso de versão nova:** só no app do mestre, fora de combate, com link para baixar. O portátil avisa, mas não se troca sozinho.
- **Repositório público só para os downloads ([ADR-35](docs/adr/ADR-35-repositorio-publico-so-para-os-downloads.md)):** recebe cada versão depois do CD de prod, sem código.
- **Instalador do Windows que se atualiza ([ADR-36](docs/adr/ADR-36-instalador-do-windows-que-se-atualiza.md)):** por enquanto só o DEV, por um fluxo próprio. O de produção depende do teste do dono.
- **Configurações do mestre:** ficam num arquivo do app, e não mais presas à porta em que ele abriu.
- **Código compactado:** o servidor e o app vão compactados no pacote; `scripts/traduzir-erro.mjs` traduz os erros.
- **Arquivos:** o formato de sessão e de cena não mudou.

### 0.30.0 — Instalador do Windows e salvamento automático (branch `release/0.30.0`)
Itens no histórico em [docs/historico/backlog-0.30.md](docs/historico/backlog-0.30.md); roteiro de teste, para depois do lançamento, em [docs/testes/0.30.md](docs/testes/0.30.md).
- **Instalador do Windows em produção ([ADR-36](docs/adr/ADR-36-instalador-do-windows-que-se-atualiza.md)):** passo a passo com escolha da pasta, sem administrador. Sai a cada versão, junto com os três executáveis, e se atualiza ao fechar. O portátil continua.
- **Salvamento automático ([ADR-37](docs/adr/ADR-37-copias-automaticas-da-mesa.md)):** só no app do mestre, a cada 5 minutos e ao fechar; ao abrir, oferece continuar.
- **Sessão grande (B-109):** carregar vai por rota HTTP só do mestre, com limite de 250 MB por arquivo.
- **Arquivos:** o formato de sessão e de cena não mudou.
