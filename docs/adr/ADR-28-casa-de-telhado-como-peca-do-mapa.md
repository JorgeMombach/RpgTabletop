# ADR-28 — Casa de telhado como peça do mapa

- **Contexto:** o B-68 pede ruas cheias de casas em que não se entra, vistas de cima ([docs/design/gerador.md](../design/gerador.md)). Uma casa construída por dentro custa paredes, portas, pisos, mobília e luzes. As de telhado têm de 4 a 10 casas do grid, grandes demais para o atlas dos objetos (até 3,4), e uma cidade tem dezenas delas.
- **Decisão (2.20, B-68, aprovada pelo dono em 2026-12-23):** a casa de telhado segue o caminho do navio (ADR-26): lista própria por cena (`houses`), ações `house:add`, `house:update` e `house:remove`, só do mestre, e desenho no chão, embaixo do grid. O telhado é assado uma vez, com a cor pronta, e **as casas iguais dividem a mesma textura**: seis formatos, quatro coberturas e três versões das telhas. O tom de cada casa entra só no desenho.
- **Alternativas:**
  - Objeto do atlas: borra acima de 3 casas.
  - Uma textura por casa, como o navio: a memória cresce com a cidade.
  - Telhado desenhado sobre uma casa construída (que some ao entrar): é outra coisa, com paredes e visão, e não economiza nada.
- **Visão (2.20, B-77, aprovada pelo dono em 2026-12-23):** a casa tapa a visão como um **volume**, o lote dela girado (dois retângulos no L, três na estalagem), com o comportamento da muralha: ela se vê, mas não se vê através dela. Com um lado à vista, o telhado aparece inteiro; quem está em cima dele vê os dois lados. *Atrapalha a visão* (`blocks`) é de cada casa e vem ligado. Os objetos que atrapalham a visão entram na mesma conta, como círculos. Desenho e medição em [nevoa.md](../design/nevoa.md#casa-de-telhado-como-volume-b-77).
  - *Paredes escondidas embaixo do telhado:* descartado. Deixaria a conta da visão mais lenta que hoje e apareceria na beira da casa.
- **Consequências:** a casa faz sombra, recebe neve e tapa a visão, mas não segura o token (ADR-06). A lista de casas vai inteira para os jogadores, como pontes e navios: quem esconde o telhado não visto é a névoa. O limite é de 80 por cena. As formas guardadas têm teto de memória (96 MB): passou dele, saem as que não aparecem há mais tempo.
