# Catálogo de magias (B-90)

**Situação (2026-12-27):** comportamento aprovado pelo dono (as três recomendações). As quatro etapas estão feitas, na branch da 2.24. Receita igual à do [catálogo de monstros](catalogo-srd.md).

## Objetivo

O jogador abre a aba *Magia* da ficha, procura uma magia do SRD 5.1, lê no próprio idioma e a põe na ficha sem digitar. A magia da ficha é uma cópia: ele edita à vontade, e o catálogo nunca muda.

## Decidido

1. **Onde abre:** uma janela, pelo botão *Catálogo* na aba *Magia*; em tela cheia no celular.
2. **Área:** a magia que tem área ganha um botão na linha da ficha, que abre a ferramenta *Área* já na forma e no tamanho. Para o mapa ficar à vista, a ficha fecha (com algo não salvo, pergunta antes); no celular, vai para a aba *Mapa*. Cone, linha e cubo saem do token de quem conjura.
3. **Concentração:** um selo **C** na linha; clicar nele põe a condição *Concentração* em quem conjura. Nada é marcado sozinho. Com o personagem já concentrado, os selos ficam cheios e o clique só avisa: trocar de magia é tirar a condição antes, porque isso encerra os efeitos presos a ela no mapa. O app não guarda em qual magia ele se concentra.

## Como funciona

- **Busca** por nome, com filtros de círculo, escola e classe. As que já estão na ficha aparecem com um visto; adicionar de novo é recusado (para uma segunda cópia, *Adicionar* à mão).
- **Antes de adicionar**, a pessoa ajusta o acerto e o dano. O acerto vem com o de outra magia da ficha, porque o app não sabe o bônus do personagem. Dano apagado = sem dano.
- **O texto não vai para a ficha:** a nota tem 200 caracteres, e só 16 magias caberiam. A ficha guarda a origem (`source: "srd:fireball"`), e clicar no nome abre o texto do catálogo.
- **De que sistema é (B-99):** o cabeçalho da janela diz *Compatível com 5E · SRD 5.1 (2014)*, à vista também com a magia aberta no celular; embaixo dos filtros, que usar é opcional. Sem "D&D" na tela: o motivo está no [catálogo de monstros](catalogo-srd.md), parte 6.
- **Quem vê:** todos na mesa leem o catálogo (é o SRD, sem segredo). As magias da ficha de cada um continuam só dele e do mestre.
- **Fora (ADR-06):** gastar espaço de magia, aumentar o dano por círculo ou nível e calcular a CD. O texto explica, e a pessoa digita.

## Dados

- `Spell` ganha `source`, `concentration` e `area` (forma e pés), opcionais e guardados no arquivo de sessão. Editar a magia não os perde.
- Ação `spell:addFromCatalog`; pedidos `catalog:spells` (a lista, 62 KB, uma vez por página) e `catalog:spell` (o texto de uma). Nada disso vai no estado da mesa.
- Gerados por `node scripts/srd51/spells.mjs <pasta com Spell.json>`: `srd51-spells.ts` e `srd51-spell-details.ts`, em `server/src/catalog/`.

## Fonte e o que ela erra

Open5e (`data/v2/wizards-of-the-coast/srd-2014/Spell.json`), SRD 5.1 em CC BY 4.0: 319 magias. Comparada campo a campo com a 5e-database e com as listas de classe do próprio SRD, só para conferir.

- **Classes:** as da Open5e não servem (falta o paladino e entram magias de subclasse, em 99 das 319). Usamos as listas do SRD, em `spell-classes.mjs`. As poucas magias que o documento esquece de listar (*Raio de Fogo*, *Contramágica*…) vêm da 5e-database.
- **Área:** a fonte só traz 51, e em algumas o número é o da luz ou o da altura. A tabela `AREAS` do gerador completa e corrige. Quadrado no chão vira cubo; muralha vira linha.
- **Dano:** a tabela `DAMAGE` completa o que vinha pela metade (*Chuva de Meteoros*, 40d6) e tira o que é acidente, e não efeito da magia (*Teletransporte*). *Mísseis Mágicos* e *Raio Ardente* trazem o dano de um dardo ou raio.
- **Texto em inglês:** comparado palavra por palavra com o da 5e-database. As correções ficam em `spell-source.mjs`: as tabelas perdidas do *Teletransporte* e do *Controlar o Clima*, um pedaço de *Controlar Água*, três materiais e alguns erros de digitação. Tabela vira lista, porque a janela só mostra parágrafo, lista e negrito.

## Etapas

1. **Dados e servidor** (feita): 319 magias com nomes em pt-BR, en e es; 10 com o texto traduzido, para dar o tom (`scripts/srd51/spells/lote-00.mjs`).
2. **Tela** (feita): a janela, com a lista de um lado e a magia do outro (no celular, uma de cada vez), e o nome da magia na ficha abrindo o texto.
3. **Área e concentração** (feita) na linha da ficha.
4. **Tradução do resto** (feita): `lote-01.mjs` a `lote-08.mjs`. Um teste compara números, listas e negritos de cada texto com o inglês. Para corrigir uma tradução, mude o lote e rode o gerador.

Distâncias ficam em ft nos três idiomas, como no mapa e nos monstros. A tradução é nossa, do texto do SRD; os livros oficiais não se copiam.
