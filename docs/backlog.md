# Backlog

A fila do que fazer. Uma sessão de agente (ou uma pessoa) pega **o primeiro item "pronto para fazer"** de cima para baixo, faz numa branch própria e, ao parar, atualiza o item. Itens feitos saem daqui no fechamento da versão (o histórico até a 2.16 está em [historico/backlog-ate-2.16.md](historico/backlog-ate-2.16.md); os da 2.17, em [historico/backlog-2.17.md](historico/backlog-2.17.md)); o que o usuário percebe vai para o CHANGELOG.

## Como usar

- **Pedido novo do dono** vira um item no fim de *Fila* (ou onde ele mandar), com o número seguinte (`B-NN`). Ideia solta, sem decisão, vai para *Ideias*.
- **Antes de começar:** ler só o item, os documentos e ADRs que ele cita e as skills do assunto (tabela no `CLAUDE.md`). Item grande ou com escolha do dono: propor o plano em fases e esperar o "segue".
- **Pronto** é o do `CLAUDE.md` (typecheck, testes, teste em tela com antes/depois quando aparece, medição quando pesa, CHANGELOG e roteiro de teste) mais o *Pronto quando* do item.
- **Ao parar** (terminou, sessão acabou ou mudou de assunto): atualizar o status e as *Notas* (o que foi feito, o que falta, decisões e o porquê). É isso que a próxima sessão lê; a conversa não vai junto.
- **Decisão que muda como o projeto é feito** vira um ADR em [adr/](adr/README.md).
- **Defeito pequeno achado no caminho** (não quebra o uso): uma linha em [pendencias.md](pendencias.md), na área dele.

### Formato do item

```markdown
### B-NN — Título curto (P | M | G | GG) · status
- **Por quê:** o que o dono quer e para quê (palavras dele quando der).
- **Pronto quando:** o que dá para conferir no fim.
- **Testes:** unitário (qual arquivo/caso), em tela (cena e o que comparar), desempenho (quais cenários), ou "não se aplica" com o motivo.
- **Onde mexer:** caminhos prováveis e documentos/ADRs de referência.
- **Notas:** (a sessão escreve ao parar) feito, falta, decisões.
```

Tamanho: P = uma sessão curta; M = uma sessão; G = dividir em fases (cada fase cabe numa sessão); GG = muito maior que um G comum (muitas fases, vários dias; ex.: o B-35, com nove tipos de cena). Na dúvida entre G e GG, contar as fases: mais de quatro é GG. Status: `ideia` → `pronto para fazer` → `em andamento (branch)` → `feito (vX.Y.Z)` ou `em espera (motivo)`.

## Fila

**Próxima versão: 2.25**, depois da 2.24.0, fechada em 2026-12-28 (itens em [historico/backlog-2.24.md](historico/backlog-2.24.md)). Entram nela as correções que saírem do teste do dono na 2.24, na 2.23 e na 2.22 ([testes/2.24.md](testes/2.24.md), [testes/2.23.md](testes/2.23.md), [testes/2.22.md](testes/2.22.md)), com o celular no iPhone entre elas, os andares (B-88), já desenhados, e os casos da B-71 (menus mais simples) que ele for trazendo. A B-73 (salvamento automático) espera o instalador (B-03). **A ordem no arquivo é a prioridade**, não o número.

### B-71 — Experiência de uso: menus mais simples (G) · em andamento, contínuo (caso a caso, conforme o dono encontra; não fecha com uma versão)
- **Por quê (dono, 2026-12-22):** "nossa UI tá muito legal, mas a UX nem tanto: os menus seguem confusos e muito complexos". O visual fica; o que muda é achar e entender as coisas.
- **De onde parte:** o B-32 (2.18) já levantou os fluxos e fez os modos *Preparar* e *Jogar*, a busca Ctrl+K, as linhas limpas e o relógio único ([design/fluxos.md](design/fluxos.md)). O dono recusou a barra flutuante no clique do token e a barra de ação do personagem: não propor de novo sem motivo novo.
- **Como anda (dono, 2026-12-27):** feito aos poucos, ao longo do tempo, conforme aparece um fluxo para arrumar. Cada caso é um ajuste próprio: ver o caminho de hoje na tela, propor (o pequeno vai direto; o maior, com opções para o dono escolher), fazer e anotar na lista de *Casos*. Quem procura o próximo item da fila pula este, a não ser que haja caso aberto aqui.
- **Pronto quando (cada caso):** caminho mais curto ou mais claro no app, com antes e depois aprovados pelo dono. O item só fecha quando ele disser.
- **Testes:** em tela (mestre, jogador, celular e tamanho mínimo, antes e depois); `server/test/command-palette.test.ts` se mudar comando; tutoriais (B-34) conferidos, porque apontam para botões da tela.
- **Onde mexer:** `client/src/components/` (`GmTabs.tsx`, `gmLayout.ts`, `BuildPanel.tsx`, `SelectedPanel.tsx`, `DicePanel.tsx`, `Settings.tsx`), menus do mapa em `client/src/map/`; skill `interface`.
- **Notas:** 2026-12-26: o dono não lembra dos casos ("são muitos fluxos, esqueci de anotar"); um amigo também achou complexo, sem dizer onde, e os tutoriais ajudaram só um pouco. Não esperar uma lista dele: levantar os casos observando alguém usar.
- **Casos resolvidos na 2.23.0:**
  - *Mapa do mundo* sem mapa abria uma janela enorme e vazia: agora abre pequena.
  - Pedras de rua no *Piso*, que abre em *Cômodo* e pede parede: foram para o *Terreno*, com pincel ([design/pisos.md](design/pisos.md)).
  - *Moldura* escondida entre as peças e sem explicação: aparece no mapa vazio, no *+ Cena* e no topo do *Construir* ([design/moldura.md](design/moldura.md)).
- **Casos abertos:** nenhum; o dono segue testando.

### B-88 — Andares na mesma cena (GG) · em espera (depois da 2.24)
- **Por quê (brainstorm com o dono, 2026-12-27):** taverna com térreo e porão, torre, navio com convés inferior. Hoje cada andar é outra cena, e o grupo não pode se dividir; as escadas e os alçapões são só desenho. É o destaque do Foundry 14 (*Scene Levels*).
- **Decidido (dono, 2026-12-27):** o grupo pode se dividir, e cada um vê só o andar do próprio personagem; nada aparece do andar de baixo; o jogador usa sozinho as escadas que o mestre liberou. Desenho em [design/andares.md](design/andares.md), em 5 fases; estrutura no [ADR-30](adr/ADR-30-andares-dentro-da-cena.md).
- **Pronto quando:** dois personagens lutam no porão e dois no salão, no mesmo combate, cada jogador vendo só o seu andar; o jogador desce por uma escada liberada; uma sessão antiga abre igual.
- **Testes:** os do desenho (*Testes* e *Segredo*); em tela, mestre, jogador, celular e telão; desempenho obrigatório (skill `desempenho`).
- **Onde mexer:** `shared/src/types.ts` (`SceneContent`, `Scene`, `StoredScene`), `server/src/view.ts`, `sight.ts`, `app.ts` (envios do chão e da imagem), `session-file.ts`, `server/src/actions/`, `client/src/map/`.
- **Notas:** 2026-12-27: desenho e ADR escritos, sem código. O dono ainda não leu as escolhas marcadas com *(minha)* no desenho: confirmar antes da fase 1. Armadilha: no código, `floors` já é o *Piso*; o andar se chama `storey`.

### B-99 — Catálogos dizem de que sistema são (P) · parte 1 feita, na branch `feat/catalogos-sistema`; parte 2 em espera (segundo sistema)
- **Por quê (dono, 2026-12-28):** o catálogo de magias é todo de D&D (classes, níveis, escolas), mas a tela não diz isso, nem que usar é opcional. O app não é só para D&D: um dia pode ter magias e inimigos de outros sistemas, e eles não devem ficar misturados.
- **De qual D&D:** 5e de 2014. Os dois catálogos (monstros e magias) vêm do SRD 5.1; o 5.5e (2024) é o SRD 5.2, que o app não tem.
- **Parte 1 (agora):**
  - a janela *Catálogo de magias* e a aba *Catálogo* do bestiário dizem o sistema e a edição (D&D 5e, SRD 5.1), à vista e não só numa dica;
  - um texto curto diz que é opcional: serve de atalho, e dá para escrever a própria magia ou o próprio monstro, de qualquer sistema.
- **Parte 2 (só quando houver um segundo sistema):** cada catálogo fica separado por sistema, com escolha ou filtro; classes, níveis e escolas são do sistema escolhido, não gerais.
- **Pronto quando (parte 1):** quem abre qualquer um dos dois catálogos sabe de que sistema e edição ele é e que não precisa usá-lo, em pt-BR, en e es, também no celular.
- **Testes:** em tela, mestre e jogador, computador e celular (375 px), nos três idiomas, com antes e depois. A parte 2 ganha testes quando for desenhada.
- **Onde mexer:** `client/src/components/SpellCatalogWindow.tsx` e `CatalogTab.tsx`, textos em `client/src/i18n/`; [design/catalogo-magias.md](design/catalogo-magias.md) e [design/catalogo-srd.md](design/catalogo-srd.md). Parte 2: `shared/src/catalog.ts` e `server/src/catalog/`.
- **Notas:** os monstros já vêm em coleções com nome (`CatalogCollection`), que hoje só aparece ao lado da contagem; as magias são uma lista única (`catalog:spells`), sem coleção. O id já traz a origem (`srd:fireball`).
  - 2026-12-28, parte 1: o texto do SRD 5.1 só autoriza "compatible with fifth edition" ou "5E compatible", então a tela diz *Compatível com 5E · SRD 5.1 (2014)*, sem "D&D" ([design/catalogo-srd.md](design/catalogo-srd.md), parte 6). O sistema fica no cabeçalho da janela de magias e no topo da aba *Catálogo*; o "opcional" aponta para *+ Magia* e *Meus modelos*. O nome da coleção saiu do lado da contagem, porque repetia.
  - Para a parte 2: `catalog.system` é um texto fixo, igual para os dois catálogos; com um segundo sistema, ele passa a vir da coleção.

### B-101 — Ctrl+K acha tudo o que existe no app (M) · feito, na branch feat/catalogos-sistema (aprovado pelo dono em 2026-12-28)
- **Por quê (dono, 2026-12-28):** buscar *fogo* não traz a área nem o efeito de fogo, e *galeão* não acha nada. Se umas coisas aparecem e outras não, a busca não é confiável: não dá para saber se a coisa não existe ou só não foi mapeada.
- **Causa:** a busca lista os comandos e alguns nomes (fichas, efeitos já no mapa, itens e magias das fichas, bestiário, objetos, terrenos, pisos, cenas, tabelas, sons, clima). As **opções dentro das ferramentas** ficam de fora. O teste de cobertura confere ações, painéis e ferramentas, não as opções; por isso nada avisou.
- **O que falta (visto no código em 2026-12-28; completar no levantamento):**
  - efeitos e elementos de *Área* e de *Pintar* (fogo, gelo, graxa…), as formas de área e a área livre;
  - navios (escuna, galeão), casas, pontes, escadas, paredes, portas e janelas, tochas, baús;
  - tipos do gerador de cenas pelo nome (hoje só algumas palavras soltas levam à janela), grid, molduras e mesa;
  - catálogos de monstros e de magias (hoje só o que já foi copiado para o bestiário ou para a ficha) e, quando existir, o de itens (B-100);
  - opções das configurações.
- **O que faz:** escolher o resultado abre a ferramenta já com aquela opção marcada (*Galeão* abre *Navio* no galeão). O resultado diz onde a coisa mora (*Fogo · Pintar efeito*), para separar nomes iguais. O jogador só acha o que ele pode usar.
- **Regra para continuar confiável:** cada lista de opções do app entra na busca ou numa lista de exceções com o motivo, e um teste falha quando aparece uma opção nova sem isso (como já é com as ações).
- **Pronto quando:** *fogo*, *galeão*, *área livre* e um exemplo de cada família acima aparecem e levam ao lugar certo, nos três idiomas; o teste de cobertura das opções existe e falha sem elas; sem resultado, a busca não deixa dúvida de que aquilo não existe.
- **Testes:** `server/test/command-palette.test.ts` (cobertura das opções, papel do jogador, ordem com muitos resultados); em tela, mestre e jogador; conferir que digitar segue leve com os catálogos na lista.
- **Onde mexer:** `client/src/palette/gameNames.ts`, `runCommand.ts`, `commandList.ts` e `search.ts`; as listas em `shared/src/` (`ship.ts`, `house.ts`, `bridge.ts`, `stair.ts`, `types.ts`, `sceneGen/options.ts`); [design/fluxos.md](design/fluxos.md), direção D.
- **Notas:** objetos e terrenos já abrem a ferramenta com a opção marcada (`goToName` em `runCommand.ts`): é o modelo a repetir. Inclui o achado do QA de *armadilha* não achar a zona com gatilho (B-98).
  - **Feito (2026-12-28):** opções em `client/src/palette/toolOptions.ts` (famílias e exceções com motivo); nomes das opções em `client/src/optionLabels.ts`, só dado, usados pela tela e pela busca; catálogos em `client/src/catalogs.ts`, pedidos uma vez, quando a busca abre.
  - **Decisões:** moldura, mesa, grid, hora e regras só levam ao lugar, porque marcar ali já muda a cena de todos. *Área livre* é o B-60: palavra que acha a ferramenta *Área*. A magia do catálogo abre para o aliado escolhido ou, sem ele, o primeiro que a pessoa controla; o botão diz o nome.
  - **Cobertura:** `server/test/palette-options.test.ts` lê os seletores das telas e as listas de `shared/`. Não vê botões e caixas soltos fora das Configurações, nem lista desenhada à mão sem `role="radiogroup"` e sem lista em `shared/`.
  - **Medição (Chrome sem placa de vídeo):** 1.021 nomes; montar a lista, 0,6 ms; cada tecla, 4 a 5 ms.
  - **Para o B-100:** pôr os itens em `catalogs.ts` e `gameNames`.

### B-100 — Catálogo de itens do SRD: armas, armaduras, equipamento e itens mágicos (GG) · feito, na branch `feat/catalogos-sistema` (sai na 2.25)
- **Por quê (dono, 2026-12-28):** já há monstros e magias de D&D prontos; falta uma lista de itens. A espada grande já vem com o dano e o tipo, e o escudo diz quanto dá de CA. É uma adição ao que a ficha já tem (itens e ataques): não muda regra nenhuma.
- **O que faz:** um catálogo como o de magias, com busca e filtros, em pt-BR, en e es. *Adicionar à ficha* põe uma cópia no inventário; a arma já vem com o dano e o efeito, e empunhada aparece nos ataques, como hoje.
- **Não faz (ADR-06):** não soma a CA do escudo ou da armadura, não calcula o bônus de ataque (depende dos atributos e da proficiência) nem confere força mínima. Mostra a informação, e a pessoa preenche.
- **Fonte:** SRD 5.1 (D&D 5e de 2014), de graça e com licença CC BY 4.0, a mesma origem dos monstros e das magias (Open5e). Consultado em 2026-12-28: 37 armas, 12 armaduras, 237 itens de equipamento e 499 itens mágicos. O que só existe nos livros pagos não entra.
- **Decidido (dono, 2026-12-28):**
  - os itens mágicos entram junto, mesmo sendo a maior parte da tradução;
  - o mestre usa a mesma lista para montar o loot dos baús;
  - a CA ganha um campo próprio no item (só informação, não soma na ficha);
  - peso e preço entram.
- **Perguntas para o desenho:** a CA da armadura não é um número só (14 + DES até 2; o escudo é +2): como mostrar e editar; peso e preço viram campos do item ou só texto do catálogo; a raridade e a sintonização do item mágico aparecem para o jogador antes de o mestre identificar?
- **Pronto quando:** o jogador acha um item, vê dano ou CA, peso e preço no próprio idioma e o põe na ficha sem digitar; o mestre põe itens da lista num baú, e quem os leva recebe tudo (dano, CA, peso e preço); editar a cópia não muda o catálogo; a tela diz que é de D&D 5e e opcional (B-99).
- **Testes:** unitário (dados completos nos três idiomas; cópia independente; permissão; limite de itens da ficha; do baú para a ficha sem perder campo; arquivo de sessão, inclusive antigo); em tela, mestre e jogador, computador e celular.
- **Onde mexer:** `scripts/srd51/`, `server/src/catalog/`, `shared/src/catalog.ts`, `server/src/actions/`, `shared/src/types.ts` (`InventoryItem`), `server/src/session-file.ts`, `client/src/components/SheetTabs.tsx` (itens), `client/src/map/MapChests.tsx` e `server/src/loot.ts` (baús), `SpellCatalogWindow.tsx` como modelo; [design/catalogo-magias.md](design/catalogo-magias.md); skills `acao-nova` e `interface`.
- **Notas:** o item da ficha já guarda dano, bônus e efeito (`InventoryItem`), mas não tem campo de CA. Na Open5e, dano e CA vêm em listas separadas do peso e do preço: é preciso juntar. **Desenho em [design/catalogo-itens.md](design/catalogo-itens.md) (2026-12-28), em 5 fases, aprovado pelo dono:** responde às perguntas acima (CA em texto, peso e preço em campos, *Não identificado* na fase 5, mágicos agrupados). **Plano da fase 1:** [catalogo-itens-fase-1](superpowers/plans/2026-12-28-catalogo-itens-fase-1.md). Conferido na fonte: o escudo está nos 237 itens comuns, que já trazem peso e preço das armas e armaduras; falta juntar só o dano e a CA. Fazer depois do B-99 ou junto, para já nascer separado por sistema.
  - **Fase 1 feita (2026-12-28), sem nada na tela:** o item da ficha guarda `ac`, `weight`, `price` e `source`; 245 itens comuns nos três idiomas (gerador `scripts/srd51/items.mjs`), 79 deles sem texto porque a fonte só repetia o nome; pedidos `catalog:items` e `catalog:item`, abertos a quem está na mesa; ação `item:addFromCatalog`, que soma na quantidade quando a cópia da ficha não foi editada. Testes em `server/test/item-catalog.test.ts`.
  - **Medido:** `dist/server.cjs` cresceu 165 KB (2,7%). Uma sessão salva pelo código da 2.24 abre com itens, moedas e baús iguais.
  - **Fase 2 feita (2026-12-28), já dá para lançar:** [plano](superpowers/plans/2026-12-28-catalogo-itens-fase-2.md). Janela `ItemCatalogWindow.tsx`, com a moldura `CatalogWindow.tsx` dividida com as magias; busca e textos curtos em `itemSearch.ts` e `itemFacts.ts`; CA, peso e preço no formulário do item, nos conflitos e na comparação de fichas; itens no Ctrl+K (`palette/gameNames.ts`), onde o nome igual não passa na frente de ferramenta (`yields`: *tocha* continua levando a *Tochas*). O bônus de ataque conta como edição: a mesma arma com e sem bônus vira duas linhas, por isso a janela sugere o da cópia que já está na ficha.
  - **Armadilha:** `integerFields.ts` corta a vírgula de todo campo numérico; o que aceita fração leva `data-decimal`.
  - **Fase 3 feita (2026-12-28), já dá para lançar:** [plano](superpowers/plans/2026-12-28-catalogo-itens-fase-3.md). O loot guarda e entrega efeito, origem, CA, peso e preço; `sameItemFields` (`shared/src/catalog.ts`) diz quando dois itens se juntam, na ficha e no baú, e cobra todo campo novo do item. Linhas do editor em `client/src/lootRows.ts`; o catálogo por cima do editor em `ChestCatalog.tsx`, com a parte comum `ItemCatalog`. Sem aviso flutuante ao pôr no baú: vários seguidos cobriam os botões do editor, então o lembrete de salvar fica na janela.
  - **Fase 4 feita (2026-12-28), já dá para lançar:** [plano](superpowers/plans/2026-12-28-catalogo-itens-fase-4.md). 240 itens mágicos com texto nos três idiomas, raridade, sintonização e escolha da versão (`shared/src/itemVersions.ts`). O gerador para se faltar um texto, e `server/test/magic-items.test.ts` confere os 240: números, listas, negritos e nomes de magias iguais aos do inglês. As versões se acham na busca da janela, não no Ctrl+K, que mostra só o grupo.
  - **Medido na fase 4:** `dist/server.cjs` foi de 6.366 KB para 7.002 KB (+636 KB, 10%), quase tudo texto. A lista de `catalog:items`, pedida uma vez por página, foi de 42 KB para 103 KB (8 KB para 19 KB com gzip; o texto de cada item só vem ao abrir). Rolar os 485 itens deu os mesmos tempos de quadro que rolar 25 (mediana de 33 ms, no painel do navegador do Claude): o tamanho da lista não pesa. Falta conferir no notebook.
  - **Fase 5 feita (2026-12-28), fecha o item:** [plano](superpowers/plans/2026-12-28-catalogo-itens-fase-5.md). *Não identificado*: os campos do item guardam a aparência, e os dados reais, um campo `secret` (`ItemSecret`), que o servidor tira do que manda ao jogador em `view.ts` (baú e ficha) e em `characterSheet` (ficha em arquivo). `item:identify` em `server/src/actions/sheet.ts`; linhas do editor em `client/src/lootRows.ts` (`appearance`). `server/test/unidentified-items.test.ts` procura os dados reais em tudo o que os jogadores recebem.
  - **Armadilha da fase 5:** a ficha em arquivo é o caminho mais fácil de esquecer: dizer que ela é *diferente* já entregaria o segredo, e substituir o apagaria. Campo secreto novo passa pelos três lugares acima.
  - **Regressão ao fechar (2026-12-28):** sessões da 2.24, da fase 3 e da fase 4 abrem com itens, moedas e baús iguais; em tela, *Armas dos abatidos*, tabela de loot, escudo comum, poção identificada com *Usar*, ficha baixada e importada. Falta o dono testar (roteiro da 2.25) e conferir a rolagem da lista no notebook.

### B-98 — Sobras do QA da 2.24 (P) · em andamento (`feat/catalogos-sistema`; fases 1 a 3 de 4 feitas, [desenho](design/sobras-qa-2-24.md))
- **Por quê:** o QA de 2026-12-28 trouxe também fluxos confusos e melhorias, que não entraram com os bugs do B-97. Lista em [testes/qa/2026-12-28-emboscada.md](testes/qa/2026-12-28-emboscada.md).
- **Decidido (dono, 2026-12-28):** entra tudo, em 4 fases. Iniciativa dos inimigos vira opção da mesa, começando como hoje; o nome da magia na área aparece para todos se for de jogador, e só para o mestre se for dele; o telão abre mais o quadro, com limite.
- **Pronto quando:** cada escolhido está no app, com antes e depois.
- **Testes:** conforme o que entrar.
- **Onde mexer:** conforme o que entrar; iniciativa para o jogador em `server/src/view.ts` e `client/src/components/InitiativePanel.tsx`.
- **Notas:** 2026-12-28: o dono pediu todos os pontos, em fases. Fases 1 e 2 só mexem na tela; a 3 (desfazer reabre a linha do log) e a 4 mudam o servidor. **Fases 1 a 3 feitas**, com o que apareceu no caminho no desenho. Fase 3 (2026-12-29): `lastHpChange` e `lastBatchHp` guardam o `logId`, `reopenRoll` em `server/src/actions/combatants.ts`, ação `roll:reopen`, testes em `server/test/roll-reopen.test.ts`. **Falta:** fase 4, depois da 2.25.

### B-75 — Pincel do mundo: mudar as terras do mapa gerado (G) · ideia (falta desenho)
- **Por quê (dono, 2026-12-23):** fase 5 do desenho do B-36 ([design/mundo.md](design/mundo.md)), separada dele. Hoje o mestre edita nomes, lugares e marcadores, mas a terra sai do gerador e só muda gerando outro mundo.
- **O que faz:** levantar terra, abrir mar, erguer serra e mudar o clima com um pincel; os rios se refazem.
- **Perguntas para o desenho:** onde fica (na janela *Mapa do mundo*?); tamanhos e força do pincel; se os rios se refazem ao soltar ou num botão; o que fazer com cidade que ficou no mar; como o *Desfazer* guarda a terra, que é pesada. Mundo feito de imagem fica de fora: não tem terra para mudar.
- **Pronto quando:** página de teste aprovada (ADR-22); no app, o mestre muda a costa, uma serra e o clima, os rios continuam descendo até o mar, *Desfazer* volta tudo e o arquivo de sessão guarda o resultado.
- **Testes:** unitário (rio até o mar depois de editar; mesma edição dá o mesmo mundo; só o mestre); em tela nos dois estilos; desempenho ao pintar e ao refazer os rios (skill `desempenho`).
- **Onde mexer:** `shared/src/worldGen/` (`rivers.ts`, `climate.ts`, `ground.ts`), `server/src/actions/world.ts`, `client/src/map/world/` (`prepareWorld.ts`, `worldWorker.ts`, `useWorldEdit.ts`), `client/src/components/WorldEditor.tsx`.
- **Notas:** gerar o mundo inteiro leva uns 0,43 s no servidor; refazer tudo a cada pincelada não cabe.

### B-21 — Camadas paradas guardadas em texturas (G) · em espera (fase 1 medida e desfeita em 2026-12-02: não pagou; ver Notas)
- **Por quê:** fase 3 do plano do B-08. Hoje todo desenho completo refaz o chão inteiro na tela (terreno, relevo, pisos, paredes, objetos parados); guardando o que não muda em texturas em blocos, arrastar e dar zoom só movem e escalam essas texturas, e por quadro só se desenha o que anima. É o que deixa a animação continuar durante o gesto (B-09) e a arte mais rica do terreno sair de graça ao mover a tela (B-19).
- **Pronto quando:** desenho aprovado (ADR); arraste e zoom com água animando no notebook dentro da régua de 2026-12-02 (≥ 58 fps, p95 ≤ 17 ms na *Automática*; o PC de mesa saiu da régua, ver B-19); visual parado igual.
- **Testes:** teste de desempenho do app no notebook (arraste, zoom, parado com animação); fotos de antes/depois.
- **Onde mexer:** `client/src/map/ground/GroundRenderer.ts`, `GroundLayer.tsx`; [design/renderizador-chao.md](design/renderizador-chao.md), [design/desempenho.md](design/desempenho.md).
- **Notas:** fase 1 tentada em 2026-12-02 e **desfeita por decisão do dono** (o código não ficou; a cena `rpgDev.cena("terreno")` ficou): só o terreno em blocos presos ao mapa. `shared/src/groundTiles.ts` (degraus de √2 em pixels por casa, faixas de blocos; teste `server/test/groundTiles.test.ts`), `client/src/map/ground/terrainTiles.ts` (blocos de 256 px com borda de 1 px, teto 160, 6 blocos por desenho quando outro degrau cobre o lugar), `drawTerrain` no `GroundRenderer` montando a imagem do terreno com eles; chave `groundDiagnostics.skipTiles` (desenho antigo) e cena `rpgDev.cena("terreno")`. Visual igual (diferença média 0,37 e 0,18 em 255, sem emenda). **Medição A/B** (`docs/desempenho/2026-12-02-b21-fase1-ab.json`, notebook, cena pesada): zoom repetido, antigo p95 17 em 8 de 8; blocos p95 33 em 3 de 8. Arraste igual (p95 17 nos dois). Leitura: na cena pesada cada quadro animado já gasta quase todo o tempo da placa (água, luz, névoa, objetos, cópias), então espalhar os blocos novos depois do zoom empurra esses quadros para 33 ms; o desenho completo do terreno de hoje é um tranco só e cabe; e o arraste já era barato (gesto com menos pixels e o palco andando por CSS). Os blocos não pagam com o terreno de hoje; o gargalo por quadro é o do B-20. Se voltar: desenhar todos os blocos do degrau novo de uma vez (sem espalhar) ainda custa mais que o desenho de hoje (área com sobra e até 1,4× os pixels); só vale quando os passos por quadro (B-20) deixarem folga, ou para animar durante o gesto (B-09).

### B-03 — Instalador com atualização (G) · em espera (custo, desde 2026-11-04)
- **Por quê:** trocar o executável portátil por instalador com atualização automática ou opcional.
- **Pronto quando:** a definir quando sair da espera. Sem certificado pago o Windows mostra aviso; no Mac, sem assinatura, a atualização automática provavelmente não funciona.
- **Testes:** a definir (empacotamento: `npm run package`, checks de executáveis da CI).
- **Onde mexer:** `scripts/package.mjs`, `desktop/`; skill `publicar-versao`; [adr/ADR-18-app-do-mestre-com-electron.md](adr/ADR-18-app-do-mestre-com-electron.md).
- **Notas:** —

### B-73 — Salvamento automático a cada 5 minutos (e talvez login simples) (M) · em espera (depende do B-03)
- **Por quê (dono, 2026-12-22):** "quando houver instalador, seguir com autosave (a cada 5 min). Talvez login (simplificado por ora?)".
- **Perguntas para o desenho:**
  - **Salvamento:** precisa mesmo esperar o instalador? O app do mestre já grava o arquivo de sessão em disco quando o mestre salva, então a parte técnica não depende dele. Quantas cópias guardar, onde, e como oferecer a última ao abrir. No navegador e no Docker: fica de fora?
  - **Login:** para quê (recuperar o personagem em outro aparelho, guardar sessões por pessoa, impedir que alguém entre com o nome de outro)? Hoje a entrada é só pelo nome (ADR-09) e login está fora do escopo na SPEC. Se for adiante, vira item próprio.
- **Pronto quando:** com alteração não salva, o app do mestre grava uma cópia a cada 5 minutos sem travar o jogo e sem sobrescrever o arquivo que o mestre salvou; depois de uma queda, dá para abrir a última cópia.
- **Testes:** unitário (só grava se houve alteração; guarda o número certo de cópias; a cópia não conta como sessão salva pelo mestre); no app do mestre, fechar à força e recuperar; desempenho de exportar numa cena pesada.
- **Onde mexer:** `desktop/src/main.ts` e `preload.ts`, `client/src/sessionFile.ts`, contagem de alterações ([ADR-20](adr/ADR-20-alteracoes-nao-salvas-contadas-no-servidor.md)). Muda o [ADR-04](adr/ADR-04-estado-em-memoria-sem-persistencia.md) e o [ADR-17](adr/ADR-17-salvar-carregar-por-arquivo.md) (hoje nada é gravado sozinho): ADR novo e SPEC no mesmo PR.
- **Notas:** —

### B-04 — Hospedagem sob demanda, sem VPN (G) · em espera (custo)
- **Por quê:** a VPN incomoda, mas dá para jogar. Decisão já tomada: servidor ligado só durante a sessão (umas 5 horas), sem previsão de comercializar; o mestre salva o arquivo no fim e carrega na próxima, como hoje.
- **Pronto quando:** a definir. Antes: comparar máquina paga por hora, planos gratuitos com conexão em tempo real e túnel a partir do PC do mestre, sem instalar nada nos jogadores; medir envio dos mapas e estabilidade contra a VPN; pesquisar preços na hora.
- **Testes:** a definir.
- **Onde mexer:** imagem Docker e chave de mestre já existem ([adr/ADR-13-docker-como-forma-secundaria-de-rodar.md](adr/ADR-13-docker-como-forma-secundaria-de-rodar.md), [adr/ADR-12-chave-de-mestre-como-alternativa-ao.md](adr/ADR-12-chave-de-mestre-como-alternativa-ao.md)).
- **Notas:** junto com isto: permissão de mestre e jogadores escolhida ao criar a sala.

### B-05 — Assinatura dos executáveis (P) · em espera (certificados pagos)
- **Por quê:** tirar o aviso do SmartScreen no Windows e do Gatekeeper no Mac.
- **Pronto quando:** a definir quando houver certificado.
- **Testes:** release na CI com os executáveis assinados.
- **Onde mexer:** workflow de release, `scripts/package.mjs`; skill `publicar-versao`.
- **Notas:** —

## Ideias

(soltas, sem decisão; sobem para a *Fila* quando o dono decidir)

- **Sombra pela luz das tochas decidida por direção** (do B-08): hoje a marcha no mapa de alturas liga por tocha inteira quando há objeto ou token ao alcance; decidindo por intervalo de ângulo e distância visto da tocha, o pixel fora de todos os intervalos pula a marcha. No PC de mesa o mapa das tochas custa 8,3 ms na cena pesada; ganho estimado de ~4 ms nessa cena (~8% do desenho), só em cena noturna com tochas perto de objetos.
