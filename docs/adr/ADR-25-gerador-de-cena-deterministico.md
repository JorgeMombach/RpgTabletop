# ADR-25 — Gerador de cena determinístico, no shared, sempre em cena nova

- **Contexto:** o B-35 pede uma cena de batalha pronta em segundos, a partir de poucas escolhas (tipo, tamanho, densidade), com prévia antes de criar e editável depois como um mapa pintado à mão ([docs/design/gerador.md](../design/gerador.md)). A prévia precisa ser exatamente a cena que o servidor cria, e o gerador precisa ser testável no Node.
- **Decisão (2.18, B-35):** o gerador é uma função pura no `shared/` (`generateScene`, em `shared/src/sceneGen/`). Ele usa sorteio próprio com semente (mulberry32, sem `Math.random`) e escreve terreno e piso pelas mesmas funções dos pincéis. O cliente roda a função para a prévia. A ação `scene:generate` leva só as opções e a semente; o servidor valida, **refaz a geração** e guarda o resultado como uma **cena nova**, que nunca substitui a aberta. A garantia "mesma semente, mesmo mapa" vale dentro da mesma versão do app.
- **Alternativas:**
  - Gerar por cima da cena aberta: exigiria um desfazer novo de todas as camadas de uma vez e uma confirmação, porque apaga o que existe.
  - O cliente gerar e mandar a cena pronta, como na importação de arquivo: mensagem grande e validação da cena inteira, e a prévia deixaria de ser garantida pelo servidor.
  - Semente visível e estável entre versões: travaria as receitas e pediria versão do gerador; o dono não precisa repetir mapas entre versões.
- **Consequências:** a prévia é a cena criada (há teste que compara). Não há desfazer novo: apagar a cena desfaz. As receitas podem mudar livremente entre versões. O gerador respeita 70% de cada limite do mapa, para sobrar espaço para o mestre polir. Tipos novos entram em `SCENE_KINDS` e `KIND_LEVELS`, e o B-36 (gerador de mundo) segue o mesmo jeito.
