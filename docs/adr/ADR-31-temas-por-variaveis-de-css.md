# ADR-31 — Temas da interface por variáveis de CSS

- **Status:** proposto em 2026-12-29 (B-106) por jpprestes1, que escolheu os temas a partir do [protótipo](../design/lapidacao-teste.html). Falta o aceite do dono, também para a Forja como tema padrão.
- **Contexto:** o app tinha um visual só, o *Grimório sombrio* (E20). O pedido foi por temas mais marcados, com o de hoje mantido como opção. Um deles, o *Biombo do mestre*, é claro e tem partes escuras na mesma tela.
- **Decisão:**
  - **Um tema é um bloco de variáveis** em `client/src/themes/themes.css`, ligado pelo `data-theme` do `<html>`. As cores do Mantine (`--mantine-color-*`) são trocadas ali; nenhum componente pergunta qual é o tema.
  - **A exceção é o medalhão** de quem não tem retrato: é desenho, não cor, e sai de uma tabela por tema (`themes/medals.tsx`).
  - **Quatro temas:** Forja (padrão), Astrolábio, Biombo do mestre e Grimório.
  - **Preferência de cada aparelho**, no navegador, como o volume e a qualidade do mapa. Não vai ao servidor nem à sessão.
  - **O mapa e os tokens não mudam**: a mesa toda vê a mesma cena.
  - **O esquema do Mantine continua escuro** (`forceColorScheme="dark"`); o Biombo troca os valores da paleta escura por papel, e devolve o couro nas barras.
- **Alternativas:**
  - Um objeto de tema do Mantine por tema: refaz a árvore React na troca e não alcança o CSS próprio.
  - Um arquivo de CSS por tema, carregado ao escolher: pisca na troca; o ganho é pequeno, porque as texturas são SVG de poucos KB.
  - Esquema claro do Mantine para o Biombo: as barras em couro precisariam do escuro na mesma tela.
- **Consequências:** cor fixa em tela nova quebra os outros temas; use as variáveis. Toda tela nova se confere no Biombo (o claro) e em mais um. Tema novo é um nome, os textos e um bloco de CSS.
