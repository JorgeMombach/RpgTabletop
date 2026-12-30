---
name: interface
description: Padrões de interface do Jamal's Tabletop (Mantine, tema Grimório sombrio, ícones Tabler, painéis, campos, confirmação, avisos, tamanho mínimo e celular). Use antes de criar ou mudar qualquer tela, painel, botão, campo ou componente do client.
---

# Padrões de interface (Mantine, ADR-15)

Toda tela nova usa os componentes do **Mantine** e o tema em `client/src/theme.ts`, na identidade **Grimório sombrio** do [guia visual](../../../docs/design/guia-visual.md) (E20). Não criar botões, campos ou caixas com HTML/CSS próprio.

- **Tema:** `bronze` = destaque e ação principal; `copper` = secundária/sucesso; `red` = sangue/perigo; `player` = aliados; `dark.*` = tinta, couro e pergaminho (tabela no guia visual). Fontes: **Alegreya Sans** na interface; **Cinzel só em títulos** (`ff="heading"` ou `Title`). Tamanhos 12/14/16/20/24; espaçamentos em múltiplos de 4 px. Componentes já pequenos por padrão. Cores fixas (Konva, SVG) usam os valores do guia.
- **Temas (ADR-33):** Forja (padrão), Astrolábio, Biombo do mestre (claro) e Grimório, em `client/src/themes/`. Cor sempre por variável (`--mantine-color-*` ou as de `themes.css`), nunca fixa; nenhum componente pergunta o tema. Conferir tela nova no Biombo e em mais um. Título usa a fonte do tema (`ff="heading"`, ou a classe `heading-caps` no pequeno), nunca `tt="uppercase"` nele. Escala da letra: 13/15/17/20/24.
- **Duas disposições no computador (ADR-32):** *Colunas* (padrão) e *Mapa aberto* (`components/open/`, `open.css`). Painel novo precisa de lugar e conferência nas duas; o que flutua no mapa respeita `--open-left`, `--open-right` e `--foot`.
- **Dado na tela:** `DieIcon` com a forma do dado (`mainDie(fórmula)`), não o `IconDice5`.
- **Painel lateral:** sempre `Panel` (`components/Panel.tsx`): placa com cantoneiras de bronze, título em Cinzel recolhível, `aside` para ações à direita.
- **Ícones:** só **Tabler** (`@tabler/icons-react`, contorno), na cor do texto ao redor. **Nada de emoji.** Exceção: ornamentos e ícones de jogo desenhados no mapa vêm do **game-icons.net** (CC BY 3.0): copiar só o caminho SVG para `client/src/map/gameIcons.ts`, com o autor, e creditar na tela *Sobre* se o autor for novo.
- **Ações:** `Button` (`variant="default"` para secundárias; padrão = primária em bronze, uma por painel; `color="red"` para destrutivas). Ícone sozinho: `ActionIcon` **com `Tooltip` e `aria-label`**. Tooltips em pergaminho pelo tema (`.game-tip`); dica com nome e tecla (ferramentas do mapa) usa `TipTitle` no `label`.
- **Campos:** `TextInput`, `NumberInput` (sem setas; `allowDecimal={false}` para inteiros), `Select`, `Checkbox`, `SegmentedControl`, `Slider`, `ColorInput`, `FileButton`.
- **Abreviação** (DES, ft, Qtd.…): `Abbr`. **Texto longo:** `Text truncate` + `title`.
- **Confirmação:** `confirmAction()` (`client/src/confirm.tsx`), nunca `window.confirm`. **Aviso rápido:** `toast()` (`client/src/notify.tsx`), `kind` `info`/`success`/`error`, com `action` para "Desfazer".
- **Painel ou lista vazia:** `EmptyState` (`components/EmptyState.tsx`) com ícone do assunto; `compact` em listas pequenas.
- **Combatente:** `CombatantAvatar` (anel na cor do token; círculo = aliado, quadrado = mob, hexágono = NPC) e `CombatantRow`.
- **Preferência de cada aparelho** (animação, efeitos, fps, qualidade do mapa): em `DicePrefs` (`client/src/store.ts`, `localStorage`), com leitura validada, e um `Switch`/`SegmentedControl` em `DeviceSettings` (`components/Settings.tsx`).
- **CSS próprio** (`styles.css`) só para layout da tela, mapa e peças sem equivalente no Mantine. Usar as variáveis `--mantine-*`.
- **Desempenho dos painéis:** o estado chega inteiro a cada envio; `shareEqual` (`shared/src/shareState.ts`) mantém o que não mudou como o mesmo objeto, e os painéis usam `memo` com `samePanelProps` (`Memo` em `components/Shell.tsx`), que ignora `walls`, `torches`, `drawings`, `fog` e `sight`. Painel que ler um desses não pode usar `samePanelProps`.
- **Tamanho mínimo:** 1024 × 640 px (`LAYOUT` em `components/ColumnResizer.tsx`); menor, a página rola. O mapa nunca fica com menos de 480 px; as colunas (260–520 px) cedem. Verificar telas novas com as colunas na largura mínima.
- **Celular e tablet (E23):** jogador em tela pequena usa `MobileShell` (abas; `client/src/layout.ts`). Painel novo de jogador precisa caber em 375 px; testar em `MobileShell` entrando como jogador pelo IP da rede (não `localhost`, que vira mestre).
