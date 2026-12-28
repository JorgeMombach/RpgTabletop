# Seleção múltipla de tokens

Desenho do B-86, para a 2.24 (branch `feat/ajustes-2.24`). **Status: aprovado pelo dono em 2026-12-27; as 5 fases feitas, e a fase 2 do B-87 (no fim) também.**

## Por quê

O mestre conduz grupos ("os seis goblins avançam", "todos ficam caídos"), e hoje repete o gesto em cada token, porque só um pode ficar selecionado.

## Como é hoje

- Um token selecionado por vez (`selectedId`). A ficha, o painel *Selecionado*, o *Rolar como*, as setas e a origem da área partem dele.
- **Shift** + arrastar é a régua, então não serve para o laço. **Ctrl** ao soltar um token pula o caminho. Arrastar o fundo move a visão.
- Cada ação de vida, condição, ocultar e mover vale para um combatente, com a permissão conferida no servidor.

## O que é

- **Escolher:** **Ctrl + clique** num token põe ou tira do grupo; **Ctrl + arrastar** o fundo desenha um laço retangular. No Mac, Cmd. Clique simples volta a um só; clique no fundo ou Esc solta todos. Só com a ferramenta *Mover*.
- **O principal:** o último token clicado continua sendo o `selectedId`. Tudo o que depende de um só (ficha, *Rolar como*, área) segue igual.
- **Ver:** todos do grupo ganham o contorno de seleção. O painel *Selecionado* troca para "6 selecionados", com a lista (clicar num nome tira do grupo) e as ações em lote.
- **Agir:** pelo painel ou pelo botão direito em qualquer um do grupo.

| Ação | Mestre | Jogador |
|---|---|---|
| Mover juntos (arrastar um leva todos) | todos | os próprios aliados |
| Dano e cura do mesmo valor | todos | os próprios aliados |
| Pôr e tirar condição | todos | os próprios aliados |
| Ocultar e revelar | mobs e NPCs | não |
| Tirar do mapa | todos | os próprios aliados |
| Remover, com *Desfazer* | mobs e NPCs | não |

O laço do jogador só pega os próprios aliados. O do mestre pega todos os tokens que tocar, inclusive ocultos.

### Agir no grupo (fase 3)

- **Teclas:** com um grupo, X (dano), C (cura), K (condições), H (ocultar), Delete (remover) e Enter (menu) valem para o grupo todo, e os mesmos comandos do Ctrl+K também. Tocha, altura, direção e setas continuam só no principal.
- **Botão direito** em alguém do grupo abre o menu do grupo; em quem está fora, o menu daquele token, e o grupo continua.
- **Grupo com aliado:** *Ocultar* e *Remover* ficam apagados, com o motivo; a tecla avisa e não faz nada. Nunca age só em parte do grupo.
- **Ocultar ou revelar:** se alguém está visível, oculta todos; se todos estão ocultos, revela.
- **Condição:** acesa quando todos têm, meio acesa quando só alguns têm. Clicar põe em quem falta, sem mexer na duração de quem já tem; com todos, tira de todos. As escritas à mão que alguém do grupo tem entram na grade, para sair de todos também. Uma nova com rodadas vai para todos; sem rodadas, só para quem não tem.
- **Desfazer:** a vida, por um botão no painel, como em um só; a remoção, pelo aviso, um só para todos.

### Mover o grupo

O grupo anda mantendo a formação. O contador soma o andado de cada um, em linha reta da saída à chegada, e o aviso de efeito com dano vale para cada um. As regras *Movimento só na sua vez* e *Pausa* continuam valendo.

**Quem não cabe** (parede de tokens, fora da moldura) **vai para a casa livre mais perto.** O grupo sempre anda; a formação pode se desfazer num corredor. O servidor já faz isso ao reunir o grupo e ao invocar. Recusar o movimento inteiro manteria a formação, mas travaria o gesto em lugar apertado: descartado.

**No arraste (fase 4):**

- Arrastar **alguém do grupo** leva todos; arrastar **quem está fora** move só ele, e o grupo continua.
- Durante o arraste, todos andam com a mão, com o que os segue (tocha, aura, sombra, efeito fixo). O fio e a plaquinha são só do que está na mão, em linha reta da saída até ele, que é o que o servidor soma.
- **Ctrl ao soltar** vai direto, sem somar o andado; o aviso de efeito com dano vale só para a casa de chegada, como em um token só.
- **Quem está fora do mapa** não entra pelo arraste do grupo.
- **Recusado** (pausa, sem lugar, vez de outro), todos voltam para onde estavam.

### Detalhes do servidor (fase 1)

- **Desfazer a vida** vale para o último dano ou cura em lote, não para mudanças feitas uma a uma. Se a vida de alguém mudou depois, recusa inteiro; o *Desfazer* de cada um continua valendo.
- **Quem estava fora do mapa** entra na casa livre mais perto do destino, por último, sem somar andado nem disparar aviso.
- **Sem lugar para alguém** (moldura cheia), o movimento inteiro é recusado, sem dizer quem ocupa.
- **Revelar em lote** com a iniciativa rolada rola uma para cada um, como revelar um a um.
- **Remover um invocador** leva os invocados dele, e o *Desfazer* devolve todos ao mesmo lugar da lista e da iniciativa.

### Não metas

- Setas andando com o grupo; grupo salvo com nome; seleção no celular.
- Rolar dado para o grupo. O dano em área de uma rolagem é o B-87.

### Anti-metas

- Um jogador descobrir um oculto pela seleção ou pela recusa do servidor.
- Metade do grupo receber a ação e a outra metade não.
- O arraste de um token só ficar mais pesado.

## Caminhos considerados

1. **Ações em lote no servidor (escolhido).** Uma ação recebe a lista, confere todos e só então aplica. É a única que garante tudo ou nada e um *Desfazer* só.
2. **O client chama a ação de hoje uma vez por token.** Quase sem servidor novo, mas pode parar no meio, e mover o grupo esbarra nele mesmo: o da frente ainda ocupa a casa do de trás.
3. **Aceitar lista em todas as ações que existem.** Muda o contrato de muitos lugares sem ganho.

## Fases

1. **Servidor:** ações em lote, com permissão, tudo ou nada, colisão ignorando o próprio grupo e testes.
2. **Escolher e ver:** Ctrl + clique, laço, contorno e painel com a lista.
3. **Agir:** vida, condição, ocultar, tirar do mapa e remover, no painel e no menu.
4. **Mover juntos:** arraste do grupo, contador e avisos; medição de desempenho antes e depois.
5. **Fechamento:** atalhos (`?`), Ctrl+K, README, CHANGELOG, roteiro e fotos.

## Dano em área pelo log (fase 2 do B-87)

Antes dava para mirar uma área, mas a linha do log ficava sem alvos, então não havia o que aplicar.

**Decidido:** ao rolar o dano numa área, todos os tokens dentro dela viram alvos, aliados inclusive. O mestre marca *Nada* em quem não deve levar. O app não escolhe quem merece o dano, só lista quem está lá (ADR-06). Na área, o limite sobe de 8 para 30; a mira token a token continua em 8.

**Na construção (2026-12-27):** passou de 30, os que sobram ficam de fora e só o mestre é avisado. Com mais de 8 alvos, o log mostra 8 e abre o resto num botão, e no mapa cada token só acende, sem tremer.

**Área só marcada (2026-12-28, B-97):** o QA marcou a área, rolou o dano e não viu alvo nenhum, porque só a área fixada **e** mirada listava. O dono decidiu que a área marcada com a ferramenta *Área* também lista, sem outro passo. Vale a de quem rola, só no dano, e soma com a mira. O painel *Dados* avisa e conta só quem a pessoa vê; quem monta a lista é o servidor, que inclui os escondidos sem contar ao jogador.

## Decisões do dono (2026-12-27)

1. Escolher com **Ctrl + clique** e **Ctrl + arrastar**.
2. Quem não cabe vai para a **casa livre mais perto**.
3. A área lista **todos os que estão dentro**, aliados também, com limite de 30.
4. Com um grupo escolhido, **as teclas valem para o grupo todo**.
