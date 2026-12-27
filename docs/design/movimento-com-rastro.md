# Arraste com rastro e contador de movimento

Desenho do B-85, começado em 2026-12-26. **Status: aprovado pelo dono em 2026-12-26; fase 1 (regras) feita no mesmo dia, nada na tela ainda; fase 2 (página de teste): o dono escolheu a linha com o acabamento *fio de bronze*; fase 3 (no app) e fase 4 (setas) feitas.** Os detalhes marcados como *proposta* são do agente e foram aprovados junto.

## Por quê

- Token arrastado por cima de uma nuvem tóxica não recebe o aviso de dano: o servidor só conhece a casa de saída e a de chegada. Com as setas recebe, porque cada casa é um movimento.
- O número do arraste é a linha reta entre as duas casas. Quem anda um pouco para a frente, um pouco para o lado e depois na diagonal não sabe quanto andou.
- As setas não andam na diagonal.

## O que não muda

- O app não diz quanto cada um pode andar, não trava e não avisa que "passou do limite" (ADR-06). O contador só soma o que foi andado, como a régua mede.
- O dano do efeito continua sendo um aviso, uma vez por turno por efeito, só em combate. A mesa decide aplicar.

## Como fica

### O rastro

- Ao arrastar, as casas por onde o token passa ficam marcadas, da saída até a mão. Ao soltar, a marca some.
- Voltar por cima do rastro apaga o trecho: passou por engano na nuvem, é só recuar.
- Rastro que encosta num efeito com dano muda de cor naquelas casas, antes de soltar (*proposta*).
- **Diagonal é um passo só.** A mão nunca anda numa diagonal perfeita e raspa nas casas do lado. Só conta a casa em que o meio do token sai das quinas (um losango de lado a lado da casa); raspar na quina não conta. Assim, reto conta em qualquer altura da casa, e na diagonal a mão pode sair ~1/3 de casa da linha.
- Arraste rápido, que pula casas entre dois movimentos do mouse: as que faltam são ligadas pelo caminho mais curto.
- No dedo, funciona igual.
- Os outros jogadores não veem o rastro; veem o token deslizar, como hoje (*proposta*).

### O contador

- **No arraste:** o número em cima do token passa a ser o do rastro, no lugar da linha reta.
- **No turno:** em combate, quem está na vez soma o que anda, por arraste ou setas. No arraste aparecem os dois: `15 ft · turno 25 ft`. Parado, o total fica no painel *Selecionado*.
- Zera no começo da vez de cada um. Movimento fora da própria vez (empurrão, reação) conta no arraste, mas não entra no total (*proposta*).
- **Zerar:** um botão ao lado do total, para quem andou errado e voltou. Pode quem pode mover o token (*proposta*).
- Cada casa vale o tamanho da casa do mapa (5 ft), inclusive na diagonal, como a régua. Terreno difícil não entra na conta.
- O total de mob e NPC só vai para o mestre (*proposta*).

### Largar sem caminho

- **Ctrl segurado ao soltar:** o token vai direto para a casa. Não passa por nada e não soma no contador; só vale a regra de hoje, saída e chegada (*proposta*). Serve para teleporte e para o mestre ajeitar a cena. Shift e Alt já têm uso no mapa (régua e ping).

### As setas

- Duas setas juntas andam na diagonal; uma só anda reto, como hoje. No hexagonal, continua como hoje.
- Cada passo conta no contador do turno. Voltar com a seta soma de novo: cada passo já é um movimento feito, diferente do arraste, que só vale ao soltar.
- Duas teclas nunca descem no mesmo instante: o passo espera até 60 ms pela segunda (solta antes, sai na hora). Ao soltar as duas, a mesma espera evita um passo reto sobrando.

## Por dentro

- `token:move` ganha um campo opcional com as casas do caminho. O servidor confere: começa na casa atual do token, termina no destino, cada passo é entre vizinhas, com um limite de casas. Caminho que não fecha (alguém moveu o token no meio) é recusado como um movimento inválido. Sem o campo, vale a regra de hoje.
- O aviso de dano passa a olhar passo a passo: de fora para dentro em qualquer passo conta como entrar. Criatura grande usa todas as casas que ocupa.
- As casas do meio do caminho não checam token nem parede: o movimento é livre.
- O total do turno fica no combatente (`walked`, em casas), ao lado das ações gastas na vez (`turnUsed`), e segue o mesmo ciclo: zera no começo da vez, volta certo no *Voltar turno* e no atrasar, e vai no arquivo de sessão. O desenho dizia estado do combate, fora do arquivo; mudou na fase 1 por isso. Mob e NPC: filtrado em `view.ts`, com teste.
- Sem o caminho no `token:move`, nada soma: é assim que o *largar sem caminho* funciona. Setas e arraste mandam sempre o caminho.
- Efeito que anda com o próprio token não avisa ao mover: ninguém entra na própria aura.
- O cálculo do rastro é código puro em `shared/`, com teste, separado do desenho.
- O desenho fica na camada das réguas, acima da luz, para ler à noite, com um buraco na forma do token. O fio só é refeito quando muda de casa; a cada movimento, só se redesenha o pedaço até a mão e a plaquinha. Medido com `tokenDrag` e `torchTokenDrag`: igual com e sem o rastro (p95 de 17 ms no notebook).
- Caminho acima do limite do servidor (1.000 casas) vai como *largar sem caminho*, em vez de ser recusado.

## Caminhos considerados

1. **Arraste com rastro (escolhido).** O caminho é o que a mão fez, e dá para ver e corrigir antes de soltar.
2. **Linha reta com pontos de curva** (como Roll20 e Foundry). Mais simples, mas contornar exige uma tecla, ruim no celular.
3. **Clicar no token e na casa.** Um clique errado move o token, e ainda faltaria decidir por onde ele anda.

Em 2026-12-14 (B-29) o dono recusou um rastro de poeira e um contorno na casa de destino, por ruído. Este rastro tem função, mas o desenho precisa ser discreto: por isso a página de teste antes.

## Página de teste

[rastro-teste.html](rastro-teste.html) (`npm run paginas`), de 2026-12-26. Usa o cálculo do app (`shared/src/moveTrail.ts`); o desenho está em [rastro-desenho.ts](rastro-desenho.ts), para passar ao app. Entre casas tingidas, linha e pegadas, o dono escolheu a **linha** pelo meio das casas, com o pedido de um traço mais delicado e no estilo do app ("parece desenho de Paint"). Acabamentos, com as cores do [guia visual](guia-visual.md):

- **A. Fio de bronze (escolhido):** filete fino com relevo e um losango por casa, como nas placas do app.
- **B. Rota de mapa:** tracejado de pergaminho, como em mapa antigo.
- **C. Fio de luz:** brilho fino na cor do token, mais forte perto dele.

Em todos, o trecho dentro de um efeito com dano fica **sangue**, com um losango maior em cada casa (a forma também muda, porque o token pode ser vermelho). Não usa a cor do efeito: verde na nuvem verde sumia. O contador vira uma plaquinha de couro com aro de bronze: o caminho de agora em destaque, o total do turno menor ao lado.

## Fases

1. **Regras:** cálculo do rastro, caminho no `token:move`, aviso ao atravessar e total do turno, com testes. Nada na tela.
2. **Página de teste** do rastro (ADR-22): arrastar de verdade, com duas ou três aparências, para o dono escolher e sentir a diagonal.
3. **No app:** rastro, contador, *Zerar* e Ctrl; mestre, jogador e celular; medição.
4. **Setas na diagonal**, ajuda de teclas, textos nos três idiomas, ADR-06, SPEC, CHANGELOG e roteiro.
