# ADR-30 — Andares dentro da cena, e cada pessoa recebe só o dela

- **Status:** aceito pelo dono em 2026-12-27; ainda sem código (depois da 2.24).
- **Contexto:** o B-88 pede térreo e porão na mesma cena, com o grupo dividido ([docs/design/andares.md](../design/andares.md)). O servidor trabalha com uma cena aberta por vez, igual para a mesa toda, e trocar de cena zera a iniciativa e é recusado em combate.
- **Decisão:**
  - **Estrutura:** a cena passa a ter andares. Cada andar tem o próprio mapa, peças e névoa; a cena guarda o que é comum (iniciativa, rolagens, hora, clima e grid). Mobs, NPCs e aliados ficam numa lista só e sabem em que andar estão.
  - **Envio:** cada pessoa recebe um andar por vez, o do personagem dela; o mestre escolhe qual vê. O filtro continua no servidor (`view.ts`) e o estado continua indo inteiro (ADR-05), agora de um andar.
  - **Escada:** o jogador troca de andar por um botão, nas escadas ligadas e liberadas pelo mestre. Nada acontece só por pisar (ADR-06).
  - **Nada do andar de baixo aparece** para quem está em cima.
- **Alternativas:**
  - Cenas ligadas, com a mesa toda trocando junto: bem mais barato, mas o grupo não se divide.
  - Um mapa só, com cada peça marcada com o andar: todos os andares dividem os limites da cena e pesam no envio e no desenho.
  - Mostrar o andar de baixo escurecido: desenha dois mapas por quadro e pode entregar segredos.
- **Consequências:** mexe em quase todo o servidor (cerca de 215 usos de `battle`), por isso começa por uma separação sem mudança de comportamento. O que hoje é enviado à mesa toda (imagem, chão, ping, régua) passa a ser por andar. *Os jogadores veem isto?* deixa de ter uma resposta só, e cada uso precisa de teste. Arquivo antigo abre com um andar. Trocar de andar refaz o chão, com custo a medir.
