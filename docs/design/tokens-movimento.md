# Pegar, arrastar e largar o token

Desenho do B-29, começado em 2026-12-14 na branch `feat/ajustes-2.18`. Página de teste: [token-mover-teste.html](token-mover-teste.html). O desenho fica em [token-mover-fx.js](token-mover-fx.js), no formato que vai para o app. **Status: aprovado pelo dono em 2026-12-14; no app (fases 2 e 3) e medido (fase 4, [2026-12-14-b29.json](../desempenho/2026-12-14-b29.json)).**

## Por quê

Hoje o token não reage ao ser movido. Para quem arrasta, ele segue o ponteiro e encaixa na casa. Para os outros jogadores, ele some de uma casa e aparece na outra. O dono quer que mover, arrastar e largar tenham peso.

## O que é

- **Pegar:** o token sobe. Cresce até 9% e ganha uma sombra macia no chão, embaixo dele, saindo um pouco para baixo e à direita (a mesma direção da sombra de quem voa). A subida leva ~0,09 s.
- **Arrastar:** a sombra vai junto, solta, sem encaixar no grid, e o token se inclina de leve para o lado do movimento. Nada mais. Duas ideias foram testadas e descartadas pelo dono em 2026-12-14: um rastro de poeira seguindo o token (ruído) e uma marca com contorno claro na casa de destino (o contorno destoava, e com o token no canto entre quatro casas a marca pulava de uma para outra).
- **Largar:** o token desce até o centro da casa em 0,12 s. No toque, o chão reage e o token dá um quique curto (amassa e volta, ~0,35 s).
  - Terra: anel de poeira.
  - Areia: poeira clara e grãos.
  - Grama: pouca poeira e fiapos.
  - Água: ondas e gotas.
  - Piso: nada.
- **Outro jogador:** não vê o arraste. Quando o token é largado, vê ele deslizar já no alto da casa antiga até a nova, com a mesma sombra e o mesmo pouso. A duração vai de 0,22 a 0,52 s, conforme a distância.
- **Reduzir efeitos:** fica como hoje (sem subir, sem sombra de erguido, sem quique; o outro jogador vê o token saltar).

## Desempenho

- As partículas são sprites prontos (um gradiente por cor, feito uma vez), desenhados com `drawImage`, sem `filter: blur`.
- Só existem no pouso: até ~40 por pouso, vivas por menos de 1 s. O teto é 160.
- A sombra de erguido é um sprite por contorno de token (feito uma vez), desenhado só enquanto o token está erguido.
- Medido no app (notebook, cena pesada, cenários novos `tokenDrag` e `tokenSlide` do `?bench`): arrastar e largar, p95 33 ms antes e depois; deslize, p95 17 ms antes e depois. Os 33 ms do arraste já existiam; a causa provável é a mesma do deslize descartado (o chão redesenha a sombra do token a cada passo do arraste), não conferida.

## Como entrou no app

- `client/src/map/tokenMove.ts`: o conteúdo de `token-mover-fx.js` em TypeScript, mais a escolha do chão (`landingGroundAt`: ponte, piso e pedra não levantam nada; a neve ganhou poeira branca).
- `Token.tsx`: subir, inclinar e quicar no `Group` do corpo, numa `Konva.Animation` que só roda enquanto o token está erguido ou assentando; a sombra num `Shape` antes do corpo; o pouso no `handleDragEnd`, que continua encaixando na casa na hora (a descida é só a escala).
- `LandingDust.tsx`: as partículas de todos os tokens numa forma só, na camada da aura (embaixo dos tokens; sem camada nova), que anima só enquanto houver alguma.
- Diferença da página de teste: no app a sombra tem o **contorno do próprio token** (redondo, quadrado, chefe), desfocado uma vez e guardado, e fica mais longe e mais forte. Com a sombra redonda da página, o token quadrado a escondia, e embaixo dele ficam a barra de vida e a placa do nome.
- Deslize (fase 3), no `Token.tsx`: quando `c.pos` muda, o render guarda onde o token estava desenhado (antes de o Konva pôr a posição nova); o efeito de layout o devolve para lá e anda até a casa nova (`slideAt`). Quem largou o token aqui já está na casa nova e não desliza. Vale para qualquer mudança que não seja o próprio arraste: outro jogador, setas, painel, desfazer. Nova casa no meio do deslize: parte de onde está. Troca de cena não desliza (os personagens dos jogadores passam de uma cena para outra com outra casa).
- Quem segue o token (sombra pela luz, aura, tocha, efeito fixo) fica na casa antiga durante o deslize e passa para a nova no pouso, pelo mesmo caminho do arraste (`dragFollow`). Acompanhar quadro a quadro foi medido e descartado: cada passo redesenha o chão, e na cena pesada o deslize caía para 30 quadros por segundo no notebook (p95 de 17 para 33 ms). Esse caminho tem um token só: se outro está sendo arrastado, os seguidores do que desliza ficam na casa nova.

## Setas do teclado (B-65, 2026-12-22)

- Com um token escolhido, cada seta anda uma casa: soma 1 na coluna ou na linha e manda o mesmo `token:move` do arraste (o servidor valida a permissão; o token desliza para os outros como em qualquer mudança de casa). Quem pode: o mestre, qualquer token; o jogador, os próprios aliados, fora da pausa (o servidor recusa) e, em combate com a regra *Movimento só na sua vez*, só na vez dele. Segurando a seta, ele anda uma casa por vez, no tempo do deslize (B-82, `heldSteps.ts`).
- **Hex, decidido com o dono em 2026-12-22:** fica o zigue-zague. No *Hex ↕* (pontas para cima), ← e → andam reto para os lados, e ↑ e ↓ trocam de fileira alternando entre as duas diagonais (dois passos voltam ao mesmo eixo, sem desviar para um lado). No *Hex ↔* é o mesmo girado. As outras opções (Shift escolhe a diagonal; teclas para as 6 direções) ficaram de fora: mais teclas para lembrar, e o arraste já alcança qualquer hex.
- As setas não valem com o foco num campo de texto, numa janela aberta, nem numa peça que já anda com as setas (aba, controle deslizante, borda entre a coluna e o mapa, lista, menu): `typingOrDialog` em `client/src/components/Shortcuts.tsx`. O atalho fica no `BattleMap.tsx`, junto dos outros do token.
