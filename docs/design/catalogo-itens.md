# Catálogo de itens (B-100)

**Situação (2026-12-28):** aprovado pelo dono. **As cinco fases feitas** (dados e servidor, [plano](../superpowers/plans/2026-12-28-catalogo-itens-fase-1.md); janela, ficha e Ctrl+K, [plano](../superpowers/plans/2026-12-28-catalogo-itens-fase-2.md); baús, [plano](../superpowers/plans/2026-12-28-catalogo-itens-fase-3.md); itens mágicos, [plano](../superpowers/plans/2026-12-28-catalogo-itens-fase-4.md); *Não identificado*, [plano](../superpowers/plans/2026-12-28-catalogo-itens-fase-5.md)). Mudou na fase 2: o bônus e o dano sugeridos vêm da cópia que já está na ficha, há o filtro *Mercadoria*, e a poção de cura ficou para a fase 4. Na fase 3, a CA, o peso e o preço são só leitura no editor do baú, e o item entra sem bônus de ataque e com o nome no idioma do mestre. Na fase 4, os mágicos ficaram em 240 linhas, uma por título do SRD, com a versão escolhida na janela. Os dados saem de `node scripts/srd51/items.mjs <pasta com items.json e srd-magic-items.json>`; nomes e textos se corrigem em `scripts/srd51/item-names.mjs` e `scripts/srd51/items/`, nunca nos arquivos gerados. Receita parecida com a do [catálogo de magias](catalogo-magias.md).

## Objetivo

O jogador acha a espada grande, vê dano, peso e preço no próprio idioma e a põe na ficha sem digitar. O mestre usa a mesma lista para encher um baú. O item da ficha é uma cópia: editar não muda o catálogo.

**Já decidido pelo dono (2026-12-28):** itens mágicos entram junto; a mesma lista serve aos baús; a CA tem campo próprio, só informação; peso e preço entram.

**Não faz (ADR-06):** não soma CA, peso nem preço, não calcula o bônus de ataque, não confere força mínima nem sintonização, não gasta carga.

## O que a pessoa vê

Uma janela, *Catálogo de itens*, em tela cheia no celular: busca e filtros de um lado, o item do outro. O cabeçalho diz *Compatível com 5E · SRD 5.1 (2014)*, e embaixo dos filtros, que usar é opcional (B-99).

```
 Buscar…            [Tipo ▾] [Raridade ▾]
 ARMAS                          │ Espada Grande
  Espada Grande   2d6 corte     │ Arma marcial · Pesada, duas mãos
  Espada Longa    1d8 corte     │ Dano 2d6 cortante · 6 lb · 50 po
 ARMADURAS                      │
  Escudo          CA +2         │ Dano [2d6]  Bônus [  ]  Qtd. [1]
  Peitoral        CA 14 + DES…  │ [ Adicionar à ficha de Lia ]
```

- **Onde abre:** botão *Catálogo* na lista de itens da ficha; botão *Do catálogo* ao editar um baú; e na busca Ctrl+K, onde os itens entram pelo nome.
- **Filtros:** arma, armadura e escudo, equipamento, ferramenta, veneno, veículo e item mágico (com raridade).
- **Arma versátil:** escolhe *uma mão* ou *duas mãos*, e o dano acompanha.
- **Bônus de ataque:** vem vazio, com a dica de que depende do personagem. Na arma mágica +1, o dano já vem com o +1; o bônus continua com a pessoa.
- **Poção de cura:** vem com o dado e o efeito *Cura*, e o botão *Usar* que já existe funciona.
- **Repetir:** adicionar de novo soma na quantidade, se a cópia não foi editada. Nas magias é recusado, mas duas adagas são normais.
- **Na ficha:** a linha mostra dano ou CA; clicar no nome abre o texto do catálogo.

## Decidido com o dono (2026-12-28)

1. **CA:** um texto curto e editável, porque não é um número só: *14 + DES (máx. 2)*, *18*, *+2*. Como o app não soma, texto basta e serve a qualquer sistema.
2. **Peso e preço:** campos do item, editáveis, também nos itens feitos à mão. Peso em lb nos três idiomas, como as distâncias em ft. Preço em número e moeda. Sem total de carga.
3. **Item mágico não identificado:** o mestre marca *Não identificado* no item do baú e escreve o que se vê (*Espada com runas*). O jogador recebe só isso, no baú e na ficha, até o mestre clicar em *Identificar*. Sem a marca, tudo aparece. É a parte mais arriscada, por ser dado secreto, e fica numa fase só dela.

## Dados

**Fonte:** Open5e, SRD 5.1, CC BY 4.0, a mesma dos monstros e das magias. Consultada e cruzada com a 5e-database em 2026-12-28.

| O que | Quantos | Observação |
|---|---|---|
| Itens comuns | 237 | Já incluem as 37 armas, as 12 armaduras e o escudo, com peso e preço. Dano e CA vêm das outras duas listas. |
| Itens mágicos | 499 | Só 259 textos diferentes: a *Arma +1, +2, +3* sozinha são 111 linhas. |

- **Confere:** nos 190 itens comuns que existem nas duas fontes, dano, tipo de dano e propriedades das armas batem. As diferenças de preço e peso em flechas, virotes, estrepes e cravos são de unidade (um ou o maço).
- **Para arrumar:** *Ácido* repetido; moedas listadas como mercadoria, que saem (a ficha tem moedas); peso do bastão zerado; o texto da arma +N diz só que o bônus depende da raridade.
- **Falta na Open5e e existe na 5e-database:** os 7 pacotes (do explorador, do ladrão…), selas, arreios e bardas, montarias e o *Machado do Berserker*. Entram os pacotes, as selas e arreios e o machado. Montaria é criatura, e barda fica fora.
- **Tradução:** 27 mil caracteres dos itens comuns, quase tudo de uma linha, e 207 mil dos mágicos. As magias tinham 249 mil. Vezes dois idiomas.

**No jogo:** `InventoryItem` e o loot (`LootEntry`, tipos `item` e `weapon`) ganham `source`, `ac`, `weight` e `price`, todos opcionais e guardados no arquivo de sessão. O loot ganha também o efeito do ataque, que hoje se perde do baú para a ficha. Arquivo antigo abre igual.

**Pedidos:** `catalog:items` (a lista, uma vez por página) e `catalog:item` (o texto de um), fora do estado da mesa. Ação `item:addFromCatalog`. O baú continua salvo pelo `chest:update`.

## Caminhos considerados

- **A. Itens mágicos agrupados, com escolha da versão** (escolhido): *Língua de Fogo* aparece uma vez, e a pessoa escolhe a espada; *Arma +1, +2, +3* aparece uma vez, com arma e bônus. Lista curta. Custa montar os grupos no gerador e uma escolha a mais na janela.
- **B. As 499 linhas da fonte:** mais simples de programar, mas buscar *machado* traz dezenas de linhas quase iguais, e o Ctrl+K fica poluído.
- **C. Só itens comuns agora, mágicos depois:** entrega mais cedo, mas contraria o que já foi decidido. As fases abaixo dão quase o mesmo ganho.

## Fases

Cada uma cabe numa sessão, menos a 4, e para para o dono conferir.

1. **Dados e servidor dos itens comuns:** gerador, nomes e textos nos três idiomas, campos novos, ação, pedidos, arquivo de sessão. Testes: dados completos, cópia independente, permissão, limite de 100 itens, arquivo antigo.
2. **Janela e ficha:** o catálogo na ficha, os campos CA, peso e preço ao editar um item, e o Ctrl+K. Com fotos, no computador e no celular. **Daqui já dá para lançar.**
3. **Baús:** *Do catálogo* ao editar o baú, e tudo chega à ficha de quem leva. Itens iguais só se juntam se todos os campos forem iguais. As tabelas de loot ficam fora, porque aceitam dado no lugar do número; se fizer falta, vira item novo.
4. **Itens mágicos:** grupos com versão, raridade e sintonização no texto, tradução em lotes, com o teste que compara números e listas com o inglês. Duas ou três sessões; pode ir para um modelo mais barato depois do primeiro lote aprovado.
5. **Não identificado:** a marca, o filtro em `view.ts` e o *Identificar*. Testes: o jogador não recebe nome, texto, origem, dano, CA nem preço reais pelo baú, pela ficha, pelo log ou pela disputa.

## Como ficou o *Não identificado* (aprovado pelo dono, 2026-12-28)

- **O item guarda a aparência nos campos de sempre e os dados reais em `secret`.** Quem lê o nome (log, disputa, resumo da sessão) mostra a aparência sem saber do segredo, e o servidor só tira um campo do que manda ao jogador.
- **O jogador não é avisado de que há algo escondido.** Quem quiser avisar escreve na aparência: *Anel de prata (algo mágico)*.
- **Arma chega sem dado, e poção de cura, sem *Usar*,** porque os números entregariam o item. O jogador pode digitar 1d8 enquanto isso.
- **Vale para qualquer item ou arma do baú,** não só os mágicos. A marca se põe no baú; na ficha só dá para *Identificar*, sem volta.
- **Ao identificar,** ficam a quantidade, a observação e o bônus de ataque que o jogador anotou. Só o mestre e o dono do personagem são avisados.
- **Ficha em arquivo:** a do jogador não leva o segredo, e importá-la de volta não apaga o da mesa. A do mestre leva.
- ***Ver como jogador* só troca o mapa:** ficha e loot abertos pelo mestre continuam mostrando o nome real.
