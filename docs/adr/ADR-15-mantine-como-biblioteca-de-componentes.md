# ADR-15 — Mantine como biblioteca de componentes

- **Contexto:** a interface foi feita com CSS próprio; textos vazam dos painéis, faltam tooltips e cada painel tem um jeito. Antes de adicionar mais telas (NPCs, condições, dados, mapa), é preciso uma base comum.
- **Decisão:** adotar **Mantine** (componentes + tema) com tokens próprios: tema escuro, cor de destaque dourada atual, escala de espaçamento em múltiplos de 4 px, escala tipográfica 12/14/16/20/24, **Inter** para interface e uma fonte de fantasia (ex.: Cinzel) **só em títulos**.
- **Alternativas:** MUI (completa, mas visual Material difícil de descaracterizar e mais pesada de customizar); shadcn/ui (Radix + Tailwind, máximo controle, mais montagem).
- **Consequências:** o E14 migra os componentes existentes; os entregáveis seguintes já nascem com Mantine. O mapa continua em Konva (fora do Mantine).
