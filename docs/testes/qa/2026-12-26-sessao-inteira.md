# QA: uma sessão inteira (2026-12-26)

Versão 2.21.0, build de produção, com um mestre e dois jogadores. Desenho do QA: [design/qa.md](../../design/qa.md).

**Como foi conferido:** o agente jogou na tela; a sessão principal procurou as causas no código e abriu parte das fotos, sem refazer os passos. As fotos ficam em `.dev/qa/2026-12-26-sessao-inteira/` (fora do Git), com o número do bug no nome.

## Resumo

- **A noite inteira funcionou:** os onze passos foram percorridos, com duas lutas, e as três telas contaram a mesma história. A vila voltou como ficou. Só faltou baixar o arquivo da sessão.
- **Sigilo:** nas telas conferidas, os jogadores não viram vida de inimigo, bandido oculto, chefe oculto nem a nota secreta do diário.
- **Bugs:** 9 relatados. 6 novos (1 a 7, menos o 2, que piorou um achado antigo), nenhum com perda de dados. O 8 já era conhecido e o 9 junta acabamentos.
- **O que mais apareceu com tudo junto:** inimigo abatido continua dando trabalho, e o mestre parou o jogo 7 vezes para procurar algo.
- **Gasto do agente:** 143 ações, cerca de 19 minutos.

**Não testado:** salvar o arquivo pela tela (o agente não baixa arquivos; carregar foi testado no [circuito 7](2026-12-26-salvar.md)), teste contra a morte, vez e ataque de criatura invocada, fim da Teia e perda da concentração, lentidão. O console foi lido só no fim, sem erros.

## Bugs

### 1. *Cancelar* a chegada do grupo leva o grupo para baixo do botão · atrapalha

- **Passos:** 1. Marcar *Levar o grupo ao abrir* e abrir outra cena. 2. No aviso "Clique no mapa onde o grupo chega", clicar em *Cancelar*.
- **Esperado:** os personagens ficam onde estavam, como o aviso diz.
- **Aconteceu:** o grupo inteiro vai para o ponto atrás do botão e perde a posição. Na masmorra, caiu na rocha. Se ali não é mapa, aparece "Fora da moldura." e o aviso continua aberto. Esc cancela certo.
- **Repetiu:** 2 de 2 em cada caso.
- **Causa (certa):** a placa do aviso não recebe cliques (`.map-hint` em `styles.css`), e o botão herda isso: o clique atravessa. **No celular é pior:** não há Esc, e o *Cancelar* de colocar um token usa a mesma placa. O do celular foi visto só no código.

### 2. Cena gerada abre para todos na hora, sem névoa · atrapalha

- **Aconteceu:** o mestre gerou a masmorra no meio da sessão e a jogadora viu a planta inteira até ele ligar a névoa. Não é um instante, como na troca de cena (ambiente 2): dura até o mestre agir.
- **Repetiu:** planta à vista 1 de 1; abrir na hora 2 de 2.
- **Causa:** o gerador troca de cena logo depois de criar (`openCreatedScene.ts`), e a cena nasce com a névoa desligada. Só durante o combate ele cria sem abrir.

### 3. Botões mudam de lugar quando outra pessoa age · atrapalha

- **Aconteceu:** o clique caiu em outra coisa em quatro lugares: *Criar* personagem, *Quero* do baú, dado de iniciativa e lixeira de inimigo, que passou a ser a da NPC.
- **Repetiu:** uma vez cada.
- **Ressalva:** o agente clica pela posição de uma foto tirada antes, o que aumenta o problema. Para uma pessoa, o risco real é a lixeira em cliques seguidos (há *Desfazer*). Mesma família do clique duplo (jogador 6).

### 4. *Levar o grupo ao abrir* não vale para a cena recém-gerada · atrapalha

- **Aconteceu:** com a opção marcada, a masmorra abriu com o grupo fora do mapa. Foi preciso abrir outra cena e voltar.
- **Repetiu:** 1 de 1, confirmado no código.
- **Causa:** a opção vive só no painel *Cenas* e só o botão *Abrir* dali a usa (`ScenesPanel.tsx`). Pelo mesmo motivo ela se desmarca ao sair de *Preparar*.

### 5. Inimigo abatido recebe iniciativa · atrapalha

- **Passos:** 1. Derrubar os inimigos a 0. 2. Encerrar. 3. *Rolar mobs em campo*.
- **Aconteceu:** os três mortos entraram na ordem. Na luta, a vez também para em cada um.
- **Repetiu:** 1 de 1, confirmado no código.
- **Causa:** a rolagem só tira os ocultos e os fora do mapa (`inField`, em `initiative.ts`). A SPEC diz que o app não *remove* o abatido, mas não fala da iniciativa. A parada na vez já estava nas melhorias do combate.

### 6. Resultado do baú ilegível · atrapalha

- **Aconteceu:** texto marrom-escuro em fundo escuro; só os números dos d20 aparecem.
- **Repetiu:** 2 de 2, e a foto confirma.
- **Causa (certa):** o quadro foi desenhado em pergaminho claro, mas o tema dá fundo escuro a todo quadro e vence o estilo dele (`theme.ts`, `Paper` com `bg`). Ao corrigir, procurar outros quadros com o mesmo problema.

### 7. Bônus de ataque sobra de uma criatura para outra · atrapalha

- **Aconteceu:** o +3 do bandido continuou no campo com o chefe selecionado e com "Mestre" escolhido, até o fim da segunda luta.
- **Repetiu:** visto em todas as seleções seguintes, sem refazer do zero.
- **Causa:** o campo só muda ao escolher uma arma ou digitar (`DicePanel.tsx`); trocar de criatura não mexe nele.

### 8. Cena gerada conta como "sem mapa" · já conhecido

### 9. Acabamentos · detalhe

- Moedas divididas igual mostram um dado que não decidiu nada. O dado só vale para a sobra da divisão.
- O texto do baú manda ir à aba *Mesa*, que só existe em *Preparar*; em *Jogar*, as tabelas ficam em *Cena*.
- Balões de ajuda cobrem o que se acabou de abrir, também em *Névoa* e *Preparar/Jogar*.
- O diário vazio diz "Nada encontrado.", como se fosse uma busca.

## Linha do tempo

| Passo | Situação | Telas iguais? |
|---|---|---|
| 1. Entrar, criar, conversar | feito | sim |
| 2. Vila, mundo, tarde | feito | sim |
| 3. Porta, NPC, baú | feito | sim |
| 4. Noite, chuva, bandido oculto | feito | sim |
| 5. Primeira luta | feito | sim |
| 6. Limpar, descansar, espólio | feito, com baú criado à mão | sim |
| 7. Masmorra com névoa | feito, com contorno | sim, mas a jogadora viu demais (bug 2) |
| 8. Explorar e achar o chefe | feito, duas salas sem visitar | sim |
| 9. Segunda luta | feito | sim |
| 10. Voltar à vila | feito | sim |
| 11. Diário e salvar | diário feito, arquivo não baixado | sim |

**Improvisos:** voltar o turno depois de passar a vez sem atacar (funcionou) e ir e voltar entre as cenas (foi assim que apareceu o bug 1).

**O que sobrou da primeira luta:** a condição (decisão conhecida), o bônus do bandido (bug 7) e a mira de um jogador no bandido morto, até ele ser removido. Iniciativa e efeitos começaram limpos.

**Onde o mestre parou para procurar (7):** tipo "Vila" no gerador, pôr criaturas no mapa, aplicar dano, limpar corpos, onde gerar cena, levar o grupo, onde salvar.

**O que mais incomodou o mestre:** o *Cancelar* que move o grupo; a masmorra revelada; os cliques com inimigos mortos.
**O que mais incomodou o jogador:** não ler o resultado do baú; botão que sai do lugar; todos são bolinhas azuis iguais.

## Fluxos confusos

1. **Limpar os corpos:** 2 cliques por corpo, e a busca não acha "corpo", "abatido" nem "limpar".
2. **Aplicar dano:** a cura tem *Aplicar* no log e o dano não. Já nas melhorias (combate).
3. **Gerar ou abrir cena no meio do jogo:** procurou em *Jogar* > *Cena*, mas fica em *Preparar* > *Cenas e mapa*.
4. **Gerar uma vila:** não há esse tipo; é "Cidade pequena".
5. **Pôr criaturas no mapa** e **salvar:** já conhecidos.

## Melhorias

- Remover todos os abatidos de uma vez.
- Ao encerrar a luta, mostrar o que continua ativo: condições, concentração, efeitos e invocações.
- Montar o baú a partir dos inimigos derrotados.
- Pular abatidos, aplicar dano pelo log e cores diferentes por personagem: já pedidos em outros circuitos.

## Dúvidas

- **Concentração** continua em quem mudou de cena, embora o efeito tenha ficado na outra. Vai para as regras a decidir.
- **Descanso longo** não tira condição nem anda o relógio. A parte da condição já está nas regras a decidir (fichas).
- **Faixa escura à direita do mapa**, uma vez; recarregar resolveu. O agente acha que foi a ferramenta de teste. Causa não procurada (`duvida-faixa-escura.jpg`).
