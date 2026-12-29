# QA: uma sessão inteira, com a cena em andares (2026-12-29)

Código da branch da 2.26 (`d631d3d`; a tela ainda mostra 2.25.0), build de produção. Um agente sem acesso ao código jogou como mestre e dois jogadores, a 1280 × 800. Depois, a sessão principal conferiu os bugs. Serve de fechamento da fase 1 do B-88 ([design/andares.md](../../design/andares.md)): com um andar só, nada podia mudar para quem joga.

As fotos ficam em `.dev/qa/2026-12-29-sessao-inteira/` (fora do Git).

## Resumo

- **Nenhum problema veio dos andares.** Os 11 passos fecharam, sem travar e sem erro no console.
- **Trocar de cena:** ao voltar à vila e à masmorra, personagens, criaturas, efeitos, porta, noite e chuva estavam como antes. A vila duplicada trouxe a NPC, os móveis e os baús.
- **Sigilo:** o agente não viu vida de inimigo, inimigo oculto nem nota secreta nas telas dos jogadores.
- **Bugs:** 2 relatados. 1 confirmado, anterior aos andares; 1 descartado.
- **Fluxos confusos:** 9. **Melhorias:** 11.
- **Gasto do agente:** 25 minutos, 207 usos de ferramenta, 216 mil tokens.

**Não testado pelo agente:** salvar a sessão pela tela (baixa um arquivo), arrastar da lista para o mapa (a ferramenta dele não conseguiu), fim da duração do lobo e da Teia, pincel da névoa, lentidão.

**Completado na conferência:** a sessão jogada foi salva pelo servidor, aberta e salva de novo, e saiu igual; cada criatura no mapa estava no andar da própria cena.

## Bug confirmado

### 1. *Pôr no mapa* do catálogo não põe no mapa, quando aberto pelo *+* do painel *Mobs* · atrapalha

- **Passos:** *Jogar* › *Mobs* › *+* › *Catálogo* › abrir um monstro › *Pôr no mapa*.
- **Esperado:** clicar no mapa para pôr cada um, como diz a dica do botão.
- **Aconteceu:** a janela fecha, os mobs são criados e ficam "fora do mapa".
- **Repetiu:** 2 de 2, com o agente. A conferência foi no código, sem refazer na tela.
- **Causa (certa, no código):** o defeito foi corrigido na 2.22 só para o painel *Bestiário*. A janela aberta pelo *Mobs* recebe os mobs criados e, sem uma casa escolhida antes, só fecha (`added`, em `BestiaryModal`, `client/src/components/BestiaryPanel.tsx`).

## Fluxos confusos

1. **Curar pelo painel *Dados*:** com o valor digitado, Enter rola como **dano**; a cura só sai pelo coração. A jogadora mirou no aliado caído e saiu "Dano 6", com *Inteiro* pronto para tirar vida dele.
2. **Masmorra no breu:** com *Começar coberta pela névoa*, os jogadores não veem nada até o mestre achar *Névoa* › *Visão dos personagens*. Nada indica isso ao abrir.
3. **Personagem caído:** o jogador não vê nada sobre o teste contra a morte enquanto não seleciona o próprio personagem. O resultado do dado não se marca sozinho.
4. **Arma ganha no baú:** a aba *Ataques* fica vazia sem dizer que é preciso *Empunhar* na aba *Itens*.
5. **Pôr personagem ou mob no mapa:** *Colocar no mapa* fica dentro de *Mais*.
6. **Gerar uma vila:** não está na lista; é *Cidade* › *Pequeno*.
7. **Mapa do mundo:** o marcador do grupo nasce *Só eu*, e liberar o mapa só acende um ícone para o jogador.
8. **Painel *Selecionado* fora da vista:** depois de usar o log, a coluna fica rolada e selecionar um token parece não fazer nada.
9. **Botões mudam de lugar** quando um aviso entra na coluna (já apontado no [mesmo circuito, em 2026-12-26](2026-12-26-sessao-inteira.md)).

O mestre parou cerca de 8 vezes para procurar algo (foram 7 em 2026-12-26).

## Melhorias

- Ao iniciar o combate, avisar quem ainda não rolou iniciativa.
- Aviso claro ao jogador quando o personagem dele cai.
- Atalho para criar espólio a partir dos abatidos.
- *Oculto* também no catálogo do modo *Jogar*.
- Distinguir melhor, para o mestre, o token oculto e os tokens no escuro.
- O descanso longo avisar que a hora não anda e que as condições continuam.
- Criatura única sem o "1" no fim do nome.
- Ao desfazer a virada de fase, o log ficar só com a que valeu.
- O mestre falar no chat como o NPC selecionado.
- O aviso de personagem criado não cobrir a caixa *Primeira vez?*.
- Tirar os abatidos da lista *Sem iniciativa* depois de encerrar.

## Para olhar se voltar

- **Área central deslocada para a esquerda**, com uma faixa vazia à direita até recarregar: 3 vezes, sempre depois de um clique da ferramenta do agente que rola o elemento para a vista. Não conferido; pode ser só da ferramenta.

## Descartado

- **Baú que some na tela de um jogador ao recarregar:** ampliando as fotos do agente, o baú está em todas. É o baú aberto e vazio, pequeno e marrom, sobre pedra marrom, à noite e com o mapa inteiro na tela (`bau-ampliado.png`).
