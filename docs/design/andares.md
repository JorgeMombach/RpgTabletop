# Andares na mesma cena (B-88)

**Situação (2026-12-27):** as três decisões principais são do dono; o resto do desenho espera a leitura dele. Nenhum código. Fica para a versão seguinte à 2.24. Decisão de estrutura no [ADR-30](../adr/ADR-30-andares-dentro-da-cena.md).

O que está marcado com *(minha)* é escolha de quem escreveu, para o dono confirmar ou trocar.

## Objetivo

Taverna com térreo e porão, torre, navio com convés inferior, tudo na mesma cena. O grupo pode se dividir: dois descem ao porão e os outros ficam no salão, no mesmo combate.

Hoje cada andar é outra cena. Trocar de cena leva a mesa inteira, zera a iniciativa e é recusado durante o combate.

## Decidido pelo dono (2026-12-27)

1. **O grupo pode se dividir:** cada pessoa vê o andar em que o personagem dela está.
2. **Nada aparece do andar de baixo:** fora do piso, o andar de cima fica vazio.
3. **O jogador usa a escada sozinho**, por um botão, nas escadas que o mestre liberou.

O código começa depois que a 2.24 sair.

## O que é de cada um

| Do andar | Da cena |
|---|---|
| nome e ordem | iniciativa, rodada e tempo por turno |
| imagem do mapa e moldura | rolagens e log |
| chão pintado, relevo e piso | hora, lua e clima |
| paredes, portas, escadas, pontes, navios, casas e objetos | tipo, tamanho e posição do grid, pés por casa |
| tochas, baús, marcadores e zonas | lista de mobs e NPCs (cada um sabe em que andar está) |
| efeitos e desenhos | |
| névoa, explorado e "visto por último" | |
| se é fechado | |

- **Mesmo grid em todos:** a casa 5, 8 do porão fica embaixo da casa 5, 8 do salão. É o que faz as escadas casarem.
- **Andar fechado:** a luz é a da cena fechada de hoje (noite sem lua) e o clima não aparece *(minha)*. O andar aberto segue como hoje, com telhado nos cômodos fechados.
- **Limites** *(minha)*: até 5 andares por cena. Os limites de peças de hoje valem para cada andar.
- **Andar de entrada** *(minha)*: o primeiro criado, até o mestre escolher outro. É o que vê quem está sem personagem no mapa.

## Mestre

- Um seletor de andares no mapa, com o nome e quantos personagens há em cada um. O mestre vê e edita qualquer andar.
- Criar vazio, duplicar, renomear, reordenar e apagar. Apagar é recusado no último andar e enquanto houver alguém nele *(minha)*.
- **Contorno do andar de baixo:** liga e desliga, só na tela do mestre, para alinhar as paredes.
- **Levar ao andar…** no menu do token, também para o grupo selecionado. Cai na mesma casa ou na livre mais perto. O grupo vai inteiro ou não vai.
- Trocar o andar à vista limpa a seleção *(minha)*.

## Jogador

- Vê o andar do personagem. Com aliados em mais de um andar, alterna só entre esses.
- Os colegas de outro andar continuam na lista, com a etiqueta do andar (*Porão*). A posição deles não chega *(minha)*: o nome do andar basta.
- O nome de um andar em que nenhum personagem esteve só chega por uma escada liberada *(minha)*.
- Ping, régua, área e animações de ataque só aparecem para quem vê o mesmo andar. Som, pausa e *Mostrar para a mesa* continuam para todos.

## Escada

- O mestre liga a escada a um andar e a um ponto de chegada. O painel oferece criar a escada de volta, já ligada *(minha)*.
- **Liberada** ou não. Sem liberar, o jogador recebe a escada como hoje, só o desenho: nem o destino nem o botão.
- Com o token na escada, o dono dele vê *Descer para o porão* ou *Subir para o sótão*. Pisar nela não faz nada sozinho (ADR-06).
- Em combate, a regra *Só mover na própria vez* vale para o botão. Subir ou descer não soma ao andado *(minha)*.
- Chegar por uma escada em cima de uma zona com gatilho conta como entrar; ser levado pelo mestre, não *(minha)*.

## Combate

- Uma ordem de iniciativa para a cena. Quem está em outro andar e não é visto segue a regra que a névoa usa hoje.
- Na vez de alguém de outro andar, a câmera do jogador não sai do lugar. A do mestre vai até o andar de quem está na vez, se o acompanhamento estiver ligado *(minha)*.

## Telão

Em combate, o andar de quem está na vez, se a mesa puder ver essa pessoa; se não, fica onde estava. Fora de combate, o andar com mais personagens; no empate, não troca *(minha)*.

## Segredo

É o maior risco do item. O filtro continua no servidor (`view.ts`), com teste para cada linha:

- Mob, NPC, peça, efeito, baú, marcador, chão, imagem e névoa de outro andar não chegam ao jogador. Pontes, navios, casas e escadas, que hoje vão para todos, passam a ir só para quem está no andar.
- Imagem do mapa, terreno, relevo e piso saem hoje em envios para a mesa toda; passam a ser por andar.
- *Alguém vê este mob?* é hoje uma pergunta só para a mesa (`seenByPlayers`). Cada uso dela precisa ser revisto. O texto do log continua da mesa: o nome aparece se algum jogador vê o mob *(minha)*. Alvos e animações são filtrados pela pessoa.
- A visão de cada andar conta só os aliados que estão nele.
- NPC já encontrado que troca de andar volta a ser desconhecido. O mob que troca some da marca "visto por último" *(minha)*.
- A resposta de erro de uma escada não liberada é a mesma de uma escada sem destino.

## Como fazer (para quem for programar)

- **Nome no código:** `storey`. `floors` já é o *Piso* e `level` já é o nível de magia e do relevo.
- **Tipos** (`shared/src/types.ts`): `SceneContent` se divide entre o conteúdo do andar e o da cena; a cena passa a ter `storeys`. O combatente ganha `storeyId` ao lado de `pos`.
- **Quem está em que andar:** o servidor guarda o andar que cada pessoa vê, trocado por uma ação própria. Ação que cria algo vale nesse andar ou no `storeyId` que vier nela; o *Desfazer* manda sempre o `storeyId`, porque o mestre pode já ter trocado. Ação sobre algo que existe acha a peça pelo id, em qualquer andar.
- **Alcance:** cerca de 215 usos de `battle` em `server/src`. Primeiro uma troca sem mudança de comportamento, com todos os testes de hoje passando com um andar só; depois, os andares.
- **Envio:** cada pessoa recebe um andar, então o estado do jogador deve ter o tamanho de hoje. O mestre recebe o andar à vista e um resumo dos outros.
- **Desenho:** um andar por vez, com o mesmo renderizador. Trocar de andar refaz o chão, como trocar de cena.
- **Arquivo de sessão:** arquivo antigo abre com um andar só, igual ao que era. Baixar, abrir e duplicar cena levam todos os andares. O teto do arquivo continua em 50 MB.
- **Conjuntos** (B-89): entram no andar à vista.
- **IA do mestre** (MCP): na primeira versão, só o andar de entrada *(minha)*.

## Fora da primeira versão

Ver o salão do alto do mezanino, ataque entre andares, zona que leva a outro andar, gerador de cena com vários andares, porão pronto para o navio.

## Fases

1. **Base:** separar andar e cena no servidor e no arquivo, sem mudar nada na tela.
2. **Servidor:** vários andares, visão por pessoa, escada ligada, ações e testes de segredo.
3. **Mestre:** seletor, contorno do andar de baixo, *Levar ao andar…* e painel da escada, com fotos.
4. **Jogador:** botão da escada, etiquetas, celular e telão, com fotos.
5. **Fechamento:** medição, três idiomas conferidos, documentação e roteiro.

A fase 1 vai sozinha porque mexe em quase tudo: com um andar só, nada pode mudar para quem joga.

## Desempenho

Nada medido ainda. A medir no notebook de referência, no build:

- cena de um andar só: igual à de hoje, em fps e no envio;
- cena com 5 andares pesados: arraste e zoom nas metas de sempre (≥ 58 fps, p95 ≤ 17 ms);
- trocar de andar: o tempo até o chão aparecer, comparado ao de trocar de cena hoje. Se incomodar, guardar no aparelho o chão dos andares já vistos;
- cálculo da visão com o grupo em três andares.

## Testes

Arquivo antigo abre igual; ida e volta com vários andares; cada item de *Segredo* visto por um jogador de outro andar; escada (não liberada, token fora dela, token alheio, fora da vez, chegada ocupada); levar em grupo, tudo ou nada; iniciativa única com o grupo dividido; troca de andar com *Desfazer* pendente.
