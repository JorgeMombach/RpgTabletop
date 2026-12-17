# ADR-15 — Mantine como biblioteca de componentes

- **Contexto:** a interface foi feita com CSS próprio; textos vazam dos painéis, faltam tooltips e cada painel tem um jeito. Antes de adicionar mais telas (NPCs, condições, dados, mapa), é preciso uma base comum.
- **Decisão:** adotar **Mantine** (componentes + tema) com tokens próprios: tema escuro, escala de espaçamento em múltiplos de 4 px, escala tipográfica 12/14/16/20/24 e uma fonte de fantasia **só em títulos**. Desde o E20 a identidade é o tema *Grimório sombrio* (`client/src/theme.ts`, [guia-visual.md](../design/guia-visual.md)): destaque em bronze, **Alegreya Sans** na interface e **Cinzel** nos títulos (a proposta inicial era dourado e Inter).
- **Alternativas:** MUI (completa, mas visual Material difícil de descaracterizar e mais pesada de customizar); shadcn/ui (Radix + Tailwind, máximo controle, mais montagem).
- **Consequências:** o E14 migra os componentes existentes; os entregáveis seguintes já nascem com Mantine. O mapa fica fora do Mantine (Konva e placa de vídeo, ADR-08 e ADR-19). Padrões de uso: skill `interface`.
