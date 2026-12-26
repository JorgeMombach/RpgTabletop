# QA: primeira sessão e convite (2026-12-26)

Versão 2.21.0, build de produção, com um mestre e dois jogadores em primeira visita. Desenho do QA: [design/qa.md](../../design/qa.md).

**Como foi conferido:** o agente repetiu cada bug na tela; a sessão principal achou a causa no código. Os passos **não** foram refeitos na tela pela segunda sessão, ao contrário do piloto. As fotos ficam em `.dev/qa/2026-12-26-primeira-sessao/` (fora do Git).

## Resumo

- **Bugs:** 11 relatados. **9 novos confirmados** no código e 2 já conhecidos do combate (dica do *Mais* e barra na janela de atalhos).
- **Fluxos confusos:** 6. **Melhorias:** 7.
- **Alarmes falsos:** nenhum. O passo *Convidar jogadores* já marcado veio de um visitante que sobrou da preparação do teste.
- **Funcionou bem:** sussurro para o mestre não chega ao outro jogador; HTML vira texto; sair e voltar recupera o personagem; duas abas contam como uma pessoa; as configurações de um não mudam as do outro; sair do tutorial pelo X limpa tudo.
- **Gasto do agente:** 344 mil tokens, cerca de 16 minutos.

**Não testado:** lista de convite com endereços reais; efeito da regra de movimento em combate; quatro tutoriais (*Na sua vez*, *Construir o mapa*, *Achar qualquer coisa*, *Salvar e continuar*); ligar *Sua IA*; o mesmo jogador em outro aparelho; celular; lentidão e animação.

## Bugs confirmados

### 1. Recarregar no meio de um tutorial com cena de exemplo prende a mesa nela · atrapalha

- **Passos:** 1. Com jogadores na mesa, o mestre abre *Tutoriais* > *Conduzir um combate*. 2. Recarrega a página.
- **Esperado:** retomar o tutorial, ou limpar e voltar à cena de antes, como faz o X.
- **Aconteceu:** o tutorial some e a mesa inteira fica na cena "Tutorial". Cada recarga deixa mais uma cena e mais um aliado "Herói", que os jogadores também veem. A cena original volta intacta.
- **Repetiu:** 2 de 2, só neste tutorial. Pelo código, vale para todo tutorial que abre a cena de exemplo.
- **Causa provável:** a cena criada, a anterior e os aliados ficam só na memória da página (`client/src/tour/runTrail.ts`).

### 2. *Pôr no mapa* do catálogo não põe no mapa · atrapalha

- **Passos:** *Bestiário* > *Catálogo* > abrir um monstro > *Pôr no mapa*.
- **Aconteceu:** ele vai para a lista *Mobs* como "fora do mapa", e o próprio aviso diz isso. Pelo botão direito no chão, o mesmo botão põe no mapa.
- **Repetiu:** 2 de 2.
- **Causa provável:** `CatalogTab.tsx` cria os mobs sem posição; só o caminho do botão direito dá a casa. O desenho do catálogo pede "já criar o mob", então talvez baste mudar o nome do botão.

### 3. Trocar o idioma deixa o painel *Dados* no idioma antigo · atrapalha

- **Passos:** *Configurações* > *Idioma* > outro idioma.
- **Aconteceu:** o título muda, mas *Ataque*, *Dano*, *Crítico*, *Dados livres* e os botões ficam no idioma antigo até recarregar.
- **Repetiu:** 4 de 4.
- **Causa provável:** os formulários ficam guardados (`useMemo` em `DicePanel.tsx`, da B-70) e o idioma não está entre o que os refaz.

### 4. *Pedir rolagem* a todos espera quem está offline · atrapalha

- **Passos:** 1. Um jogador sai. 2. O mestre pede uma rolagem a todos. 3. Os presentes rolam.
- **Aconteceu:** o pedido continua aberto, esperando quem saiu, até o mestre cancelar.
- **Repetiu:** 2 de 2 na inclusão de quem está offline; o pedido preso, 1 vez.
- **Causa provável:** `roll:request` (`server/src/actions/dice.ts`) usa todos os jogadores da sessão, sem olhar quem está conectado.

### 5. Mudar as rolagens fora de combate não avisa a mesa · atrapalha

- **Passos:** *Configurações* > *Mesa* > trocar *Livres* por *Travadas*.
- **Esperado:** aviso no log. A própria tela diz que "o log avisa a mesa quando mudam", e as outras regras avisam.
- **Aconteceu:** a regra vale, mas sem aviso nem linha no log.
- **Repetiu:** 2 de 2.
- **Causa provável:** `roll:outside` (`server/src/actions/dice.ts`) muda a regra e não escreve no log.

### 6. O chat apaga o que se digita enquanto a mensagem anterior vai · atrapalha

- **Passos:** mandar várias mensagens em sequência rápida.
- **Aconteceu:** o campo esvazia, mas uma das mensagens não chega a ninguém.
- **Repetiu:** 2 de 2 rajadas, uma perdida em cada. Foi em velocidade de automação, com o servidor na mesma máquina. Com internet lenta o intervalo cresce, e uma pessoa digitando rápido deve perder texto.
- **Causa provável:** `ChatBar.tsx` ignora o envio enquanto o anterior não voltou e, quando ele volta, limpa o campo, já com o texto novo.

### 7. A carta fechada reabre a cada recarga · detalhe

- **Passos:** 1. O mestre mostra um texto. 2. O jogador fecha. 3. Recarrega.
- **Repetiu:** mais de 5 vezes.
- **Causa provável:** o "já fechei" fica só na memória da página (`handoutDismissed`).

### 8. *Cancelar* sem tradução nas confirmações · detalhe

- **Aconteceu:** em inglês, "Cancelar" ao lado de "Open" ou "Delete scene".
- **Repetiu:** 2 de 2 janelas. Pelo código, vale para todas as confirmações e também em espanhol.
- **Causa provável:** o texto está fixo em `client/src/confirm.tsx`, assim como o "Confirmar" padrão.

### 9. Palavra comprida vaza do chat, e o texto longo é cortado sem aviso · detalhe

- **Passos:** mandar uns 590 caracteres com uma palavra enorme no meio.
- **Aconteceu:** a palavra passa da borda do painel. O que passa de 500 caracteres some sem contador nem aviso.
- **Repetiu:** 1 envio, visto em duas telas.
- **Causa provável:** o texto do log não quebra palavra (`RollLog.tsx`), e o campo corta no limite.

## Fluxos confusos

1. **Mestre achar como convidar** (uns 6 cliques). Procurou no menu do nome e em *Na sessão*; está em *Preparar* > *Mesa*, no fim da coluna, com o título cortado. Caminho mais curto: Ctrl+K > "convidar".
2. **Convidar sem endereço detectado.** A tela só orienta quem usa Docker, e o único link para copiar é o **de mestre**. O tutorial *Chamar os jogadores* trava no passo de copiar e termina dizendo "É só mandar o link": empurra a pessoa a dar a chave de mestre. Foto: `f2-convite-sem-endereco.jpg`.
3. **Achar o chat e perceber mensagem nova.** Ele fica sem título, no fim do painel *Dados*, fora da tela. Mensagem para todos não gera aviso, e o Ctrl+K não acha "chat". Foto: `f3-chat-sem-aviso.jpg`.
4. **Duas pessoas com o mesmo nome** ficam idênticas em *Na sessão* e no pedido de rolagem.
5. **O tutorial escurece o que pede para usar:** a lista *Aliados* e o *Mais* no passo de colocar no mapa; o mapa nos passos da régua e do ping. Em *Pôr mob aqui*, o botão em destaque é o errado.
6. **Tutorial do mestre com jogadores na mesa:** todos são levados para outra cena, sem explicação na tela deles.

## Melhorias

- Ctrl+K achar também "chat", "sussurro", "idioma" e "regras".
- Ao terminar *Criar o personagem*, oferecer a trilha seguinte.
- Cor diferente por personagem (o combate também pediu).
- Tirar o "Suba a imagem do mapa… ou use só o grid" depois de escolher *Usar só o grid*.
- Corrigir "1 foram para a lista Mobs".
- Na dica da engrenagem do jogador, tirar "regras da mesa", que ele não tem.
- Mostrar "offline" também quando é o mestre que sai.

## Dúvidas respondidas

- **O mestre lê os sussurros entre jogadores:** decisão do dono (SPEC, B-66). O agente não viu nada na tela que avise os jogadores disso.
- **Visitante antigo não sai da lista *Na sessão*:** não há ação para remover uma pessoa. O dono decide se deveria haver.
