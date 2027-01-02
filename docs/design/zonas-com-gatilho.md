# Zonas com gatilho (B-93)

**Situação (2026-12-27):** comportamento aprovado pelo dono (as três recomendações). Feito na branch da 2.24, com a medição.

## Objetivo

Armadilha, emboscada e teletransporte sem o mestre ter que lembrar. O mestre marca uma área que só ele vê; quando um personagem entra, ele recebe um cartão com os botões que preparou. **O app avisa e o mestre dispara:** nada acontece sozinho (ADR-06).

## A zona

| Campo | O quê |
|---|---|
| casas | retângulo ou casas pintadas, para um corredor torto |
| nome e nota | só do mestre; vazio, "Zona" |
| avisar sempre | desligado, avisa uma vez e fica apagada até *Armar de novo* |
| revelar | mobs e NPCs ocultos |
| som | um efeito sonoro (os mesmos do painel *Som*) |
| mostrar | título, texto e/ou imagem, no *Mostrar para a mesa* |
| levar a | uma casa da mesma cena |

## O que conta como entrar

- **Só aliados** disparam, com os invocados deles (dono, 2026-12-27). Vale quem quer que mova o token, dentro e fora de combate.
- Atravessar conta, mesmo parando do outro lado. Sem caminho (Ctrl ao soltar), só a chegada.
- Não conta: andar dentro da zona, pôr o token no mapa, abrir a cena, ser levado por um cartão, nem desenhar ou armar a zona em cima de alguém.
- **Uma vez** por padrão (dono, 2026-12-27). Um grupo que entra junto dá um cartão só. Com *avisar sempre*, quem entra com o cartão ainda aberto se junta a ele.
- A mesa **não pausa** sozinha (dono, 2026-12-27): entregaria a armadilha antes de o mestre decidir.

## O cartão

- Diz quem entrou, mostra a nota e os botões do que foi preparado. Fica aberto até *Dispensar*: dá para usar mais de um botão.
- *Parar na entrada* devolve cada um à primeira casa em que tocou a zona e desconta do andado da vez os passos a mais, se ele não saiu de onde tinha chegado.
- *Levar* põe quem entrou na casa escolhida, ou na livre mais perto.
- *Armar de novo* também fica no cartão. O botão já usado ganha um visto e pode ser usado outra vez; entrando mais alguém, os vistos somem.
- Aparece no alto do mapa, à esquerda, sem tirar o foco nem fechar com Esc. A zona fica dourada enquanto o cartão estiver aberto, e *Ver no mapa* leva a câmera até ela.
- Trocar de cena, limpar o campo ou carregar um arquivo fecha os cartões.

## Segredo

O jogador e o telão recebem as listas de zonas e de cartões sempre vazias, sem linha no log, e a resposta ao mover é a mesma com e sem zona. O filtro é no servidor (`view.ts`), com teste. Quem ainda não foi visto continua regido pela névoa e pelo *Oculto*.

## Servidor

- Tipos em `shared/src/zone.ts`; lista `zones` no conteúdo da cena (`SceneContent`), que some no *Limpar campo* e vai no arquivo. Arquivo antigo abre sem nenhuma.
- A entrada é percebida em `server/src/zones.ts`, chamada pelo `token:move` e pelo `group:move`. Os cartões ficam no `Store`, fora do arquivo.
- Ações, só do mestre (`server/src/actions/zones.ts`): `zone:put`, `zone:remove`, `zone:arm`, `zone:show`, `zone:send` (à casa escolhida ou à entrada) e `zone:dismiss`. Revelar e tocar usam o que já existe: `group:hidden` e `sound:sfx`.
- **Imagem:** o estado da cena vai inteiro a cada ação (ADR-05), então a imagem fica no servidor e o mestre recebe só `hasImage`. `zone:put` sem `image` mantém a que havia; `null` tira.
- Apagar guarda a zona no `Store`, para o *Desfazer* trazer de volta com a imagem e o estado de armada.
- Limites: 30 zonas por cena, 1.500 casas e 30 criaturas a revelar por zona, imagem de 1 milhão de caracteres (o arquivo de sessão inteiro tem que caber em 250 MB).
- Cena duplicada ou importada: as zonas voltam armadas, e *revelar* aponta para as criaturas da cópia.
- A IA do mestre (MCP) não lê nem muda zonas.

## Fora desta versão

Levar a outra cena, dano automático, zonas nos *Conjuntos* e gatilho por tempo ou por porta.

## Fases

1. Servidor: contrato, entrada, ações, filtro, arquivo de sessão e testes.
2. Mapa e editor: desenhar, editar e ver as zonas, com foto para aprovar.
3. O cartão e as ações, em três idiomas.
4. Medição de desempenho, documentação e roteiro de teste.

## Desempenho

Medido em 2026-12-27 no notebook de referência, no build, a 1600 × 900, na cena pesada, com o limite de 30 zonas cobrindo o mapa inteiro. Parada, com a vez pulsando e no arraste do mapa, fica em ~60 fps, como sem zona. **O zoom e o arraste de token custam um pouco:** no zoom, média de 58,1 fps em quatro voltas (57,7, 59,9, 59 e 55,9), contra 59,3 sem zona; no arraste de token, 58,3 (59, 59,5, 56,7 e 57,8), contra 59,1. Em cada um, duas voltas ficaram abaixo da meta de 58 fps, uma delas com p95 de 33 ms. Com 8 zonas pequenas, o zoom deu 59,1 e 57,7.

Antes eram 56,6 fps em média no zoom: cada zona se desenhava sozinha e o tracejado era refeito inteiro, até fora da tela. Agora é um desenho só, linha por linha, cortado na borda da tela, com as etiquetas prontas. Números em [2026-12-27-b93-zonas.json](../desempenho/2026-12-27-b93-zonas.json). As 30 zonas somam 16 KB ao estado que o mestre recebe a cada ação. Não medido: celular, tela de 2560 × 1440 e 30 zonas do tamanho máximo (1.500 casas).
