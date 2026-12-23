# ADR-28 — Casa de telhado como peça do mapa

- **Contexto:** o B-68 pede ruas cheias de casas em que não se entra, vistas de cima ([docs/design/gerador.md](../design/gerador.md)). Uma casa construída por dentro custa paredes, portas, pisos, mobília e luzes. As de telhado têm de 4 a 10 casas do grid, grandes demais para o atlas dos objetos (até 3,4), e uma cidade tem dezenas delas.
- **Decisão (2.20, B-68, aprovada pelo dono em 2026-12-23):** a casa de telhado segue o caminho do navio (ADR-26): lista própria por cena (`houses`), ações `house:add`, `house:update` e `house:remove`, só do mestre, e desenho no chão, embaixo do grid. O telhado é assado uma vez, com a cor pronta, e **as casas iguais dividem a mesma textura**: seis formatos, quatro coberturas e três versões das telhas. O tom de cada casa entra só no desenho.
- **Alternativas:**
  - Objeto do atlas: borra acima de 3 casas.
  - Uma textura por casa, como o navio: a memória cresce com a cidade.
  - Telhado desenhado sobre uma casa construída (que some ao entrar): é outra coisa, com paredes e visão, e não economiza nada.
- **Consequências:** a casa é só desenho. Faz sombra e recebe neve, mas não bloqueia a visão nem o caminho (ADR-06); quem quiser isso põe paredes. O limite é de 80 por cena. As formas guardadas têm teto de memória (96 MB): passou dele, saem as que não aparecem há mais tempo.
