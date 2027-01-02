# Changelog

Mudanças de cada versão do Jamal's Tabletop (antes chamado Simulador de Encontros). Formato baseado em [Keep a Changelog](https://keepachangelog.com/pt-BR/1.1.0/); versões seguem [SemVer](https://semver.org/lang/pt-BR/).

**A numeração voltou para 0.x:** depois da 2.28.0 vem a 0.29.0, porque o app ainda está em alfa. As versões 1.x e 2.x, mais abaixo, são as mais antigas.

A seção da versão vira o texto da GitHub Release. Escreva as mudanças em *Não lançado*; quem as move para a versão nova é o comando `npm run versao` ([docs/git-flow.md](docs/git-flow.md)).

## [Não lançado]

### Adicionado

- **Menu do jogo:** Esc, ou um clique no seu nome (no celular, o botão ☰), abre um menu com *Salvar*, *Carregar*, *Convidar jogadores*, *Configurações*, *Tutoriais*, *Atalhos de teclado*, *Sobre* e *Sair da mesa*. No app do mestre, também os *Salvamentos automáticos*. O jogador vê só o que é dele. Se você estiver com uma ferramenta ou alguém selecionado, o Esc cancela isso primeiro. O jogo não para para os outros.

### Alterado

- **Salvar, carregar e convidar jogadores** ficam só no menu do jogo: os painéis *Sessão* e *Convidar jogadores* saíram da aba *Mesa*. O botão *Salvar* do topo continua.
- **Configurações:** a engrenagem do topo saiu. Elas ficam no menu do jogo.
- **Limpar campo** foi para o painel *Iniciativa*. Durante o combate, fica nos três pontos.

### Corrigido

- **Setas do teclado:** depois de clicar num seletor (como *Normal*, *Vantagem* e *Desvantagem*), as setas voltam a andar com o token escolhido, em vez de trocar a opção.
- **Token voando:** não faz mais a sombra comprida de quem está no chão. Fica só a mancha embaixo dele.
- **Rio que chega ao mar:** a margem vai inteira até a foz, sem a faixa solta com corte reto ao lado.
- **Grade de ferro:** aparece de longe e ficou mais fácil de ver de perto.
- **Porta secreta:** para o mestre, fechada, tem a espessura da parede, e é de madeira nas paredes de madeira.
- **Penhasco:** de perto, os grãos da pedra não viram mais quadradinhos.

## [0.30.0] - 2027-01-02

### Adicionado

- **Salvamento automático:** o app do mestre salva a mesa sozinho a cada 5 minutos e ao fechar. Ao abrir, *Continuar de onde parou?* traz a mesa de volta, inclusive depois de uma queda. Os salvamentos anteriores ficam em *Salvamentos automáticos*, no painel *Sessão*.
- **Instalador para Windows:** `jamals-tabletop.exe` instala o app na pasta que você escolher, sem senha de administrador. Ele abre mais rápido que o portátil e se atualiza sozinho: você clica em *Atualizar*, continua jogando, e a versão nova entra quando você fecha. Usa as mesmas configurações e salvamentos do portátil, que continua disponível.

### Alterado

- **Fechar o app do mestre:** não pergunta mais se você quer salvar, porque já salva. Pergunta só se não conseguir, se houver jogador na mesa ou se uma atualização estiver baixando. O botão *Salvar* continua igual, para guardar uma versão sua ou levar a mesa para outro computador.

### Corrigido

- **Mapa no *Preparar*:** o convite para o tutorial e o aviso de versão nova não cobrem mais os últimos botões da barra de construção.
- **Sessão grande:** um arquivo acima de 50 MB (umas 7 cenas com imagem de mapa pesada) era salvo, mas não carregava depois. Agora carrega, e os arquivos já salvos também abrem. O limite passou a ser de 250 MB, e o app avisa ao salvar e ao carregar se a sessão passar disso.

## [0.29.0] - 2027-01-01

### Adicionado

- **Aviso de versão nova:** ao abrir, o app do mestre diz se saiu uma versão mais nova, com *O que mudou* e *Baixar*. Só o mestre vê, nunca durante um combate, e *Agora não* esconde até a próxima; ela continua no menu do seu nome. Sem internet, nada aparece.

### Alterado

- **Número da versão:** o app volta para 0.x enquanto está em alfa. Esta versão é mais nova que a 2.28.0, e os arquivos salvos nas anteriores continuam abrindo.
- **Nome mais curto nos arquivos para baixar:** `jamals-tabletop-0.29.0.exe` no Windows, `.AppImage` no Linux e `.dmg` no Mac, sem o sistema no nome.

### Corrigido

- **App do mestre:** tema, disposição da tela, colunas, volume, nome e tutoriais vistos não aparecem mais zerados quando a porta 3000 está ocupada e o app abre em outra. As suas escolhas de hoje continuam valendo.
- **Mapa vazio:** o convite para o tutorial não cobre mais o botão *Montar com moldura*.

## [2.28.0] - 2026-12-31

### Adicionado

- **Temas:** *Configurações*, *Este dispositivo*, *Tema*. São quatro: **Forja** (ferro, bronze e brasa), **Astrolábio** (noite azul e latão), **Biombo do mestre** (papel e couro, claro) e **Grimório** (o visual de sempre). Cada um escolhe o seu, e o mapa e os tokens não mudam. O app abre na Forja.
- Quem não tem retrato ganha um medalhão no estilo do tema, na cor e na forma do token.
- Ataques da ficha à vista no painel *Dados*, com um botão para o acerto e outro para o dano: um clique rola.
- **Cada dado com a sua forma** (d4, d6, d8, d10, d12, d20 e d100), na cor do tema: nos dados livres, nos botões de ataque e dano, na iniciativa e no log, onde o número que saiu aparece na face.
- **Mapa aberto:** *Configurações*, *Este dispositivo*, *Disposição da tela*. O mapa ocupa a tela toda; a iniciativa vira estandartes no topo; a barra de baixo tem os ataques, os dados e as ações de quem está na vez; a ficha abre quando você escolhe alguém, e os outros painéis abrem pelas abas do topo. Vale para o mestre e para o jogador no computador. As *Colunas* continuam sendo o padrão.

### Alterado

- A primeira abertura da mesa ficou mais rápida para os jogadores, principalmente no celular: a página chega comprimida, com cerca de um terço do tamanho.
- **App do mestre no Windows** abre em cerca de metade do tempo. Em troca, o arquivo para baixar fica maior (de 114 para 165 MB).
- **Windows:** abrir o `.exe` com o app já aberto traz a mesa para a frente, em menos de 1 segundo; antes, um aviso pedia para fechar o app.
- **Abas das colunas** redesenhadas: a escolhida acende na cor do tema.
- **Coluna da direita** em duas abas: *Selecionado e dados* e *Chat e log*. Um ponto avisa quando chega algo no log.
- **Iniciativa:** *Próximo turno* é o botão principal. *Turno anterior*, *Atrasar*, *Iniciativa de novo* e *Encerrar o combate* foram para o menu de três pontos ao lado; o de cada linha guarda rolar de novo, subir e descer.
- **Letra:** maior nos painéis e nas janelas, com os algarismos alinhados, e uma fonte de título para cada tema.
- **Botões** desenhados no estilo do tema: ferro chanfrado e lingote na Forja, latão com estrelas no Astrolábio, papel e couro com filete a ouro no Biombo.
- **Log:** o total de cada rolagem numa placa grande, na cor do que foi rolado (ataque, dano ou cura), e menos linhas por rolagem.
- **Ficha:** vida em número grande com o coração, dano em vermelho e cura em verde, a CA num escudo, e cada ataque numa placa que diz o que é acerto e o que é dano. As condições têm ícone.
- **Iniciativa:** cada linha mostra o retrato (ou o medalhão) e o valor dentro de um d20.
- **Vida:** dano e cura ficam à mão; vida temporária, desfazer e vida cheia, no menu de três pontos.
- **Dados:** quantidade, modificador e fórmula ficam em *Mais opções*. *Pedir rolagem* foi para o título do painel.
- **Topo:** em combate, a rodada e a vez ficam só na iniciativa, sem repetir na barra do topo.
- **Topo:** os botões mostram o nome quando há espaço. *Tutoriais*, *Atalhos de teclado* e *Sobre* foram para o menu do seu nome.
- **Campos e caixas de marcar** com contorno que se vê em todos os temas, explicações em letra maior (12 px) e a linha inteira da caixa como alvo do clique.
- **Celular:** botões, campos, menus e janelas com tamanho de dedo; a busca mostra o nome inteiro da ação, sem as teclas; a letra dos campos não faz mais o iPhone aproximar a página.
- Barras de rolagem das janelas na cor do tema, e o botão de fechar das janelas e avisos com nome para o leitor de tela.
- **Criar personagem, mestre:** o passo *Convidar jogadores* e o painel *Convidar* têm *Ou crie você um personagem*, que abre o cadastro.
- **Colocar no mapa:** o aviso de personagem criado traz *Colocar no mapa* ao lado de *Pôr ataques*, e quem está fora do mapa tem o botão à vista em *Selecionado* e na ficha, não mais dentro de *Mais*. O clique seguinte no mapa diz onde a pessoa aparece.
- Nas listas, *fora do mapa* ganhou uma linha própria e não é mais cortado.
- **Do ataque ao dano:** depois do ataque, um aviso traz *Rolar dano* e, com alguém na mira, *Errou*. O dano sai com o mesmo alvo e, num 20 natural, já dobrado. O aviso some se a vez passar ou se você rolar outra coisa.
- **Mirar:** o botão tem nome, fica ao lado dos ataques da ficha e mostra quem está na mira. Com a mira ligada, o mapa diz o que fazer, também no computador.
- **Construir:** a seta recolhe as opções sem largar a ferramenta, para pintar o mapa embaixo delas. No *Mapa aberto*, as opções ficam na frente dos estandartes.
- **Convidar:** cada endereço diz para quem serve (a mesma rede ou a mesma VPN). Sem uma VPN, o painel explica como jogar com quem está em outra casa.
- **Mapa:** o zoom saiu da barra de ferramentas e foi para o canto de baixo, à esquerda.
- Letras de pelo menos 12 px nos painéis, e botões maiores no celular.
- **Celular, jogador:** uma faixa no topo diz o que falta e já traz o botão: *Rolar iniciativa*, em qualquer aba e mesmo antes de o combate começar, e *Colocar no mapa*, enquanto o personagem está fora dele.
- **Celular, na sua vez:** *Atacar* e *Passar a vez* no pé do mapa.
- **Rolar ataque** já vem com o primeiro ataque da ficha, bônus incluído, e o botão diz qual é: *Atacar com Arco curto*. Outro bônus digitado volta a ser uma rolagem solta.
- **Dados livres:** com quantidade ou modificador ligados, o próprio botão diz o que vai rolar: *3d20+5*.
- **Pedir rolagem** está na busca (Ctrl+K), nas duas disposições.
- **Reforços e emboscadas:** enquanto houver inimigo fora do mapa, *Iniciativa* e *Bestiário* mostram *Colocar no mapa* com quantos faltam e quantos são ocultos; cada clique no mapa põe um. O aviso de criados também diz quando são ocultos.
- **Ver como jogador** funciona com a mesa vazia, para conferir a cena antes da sessão: em *Convidar*, na *Névoa* e na busca. Com gente na mesa, dá para escolher também *Um jogador qualquer*.
- **À noite,** o mapa clareia para o mestre também enquanto ele põe alguém no mapa.
- **Relógio do céu:** tem um X e sai da frente quando você pega uma ferramenta ou vai pôr alguém no mapa.
- **Mapa aberto:** numa ordem comprida, cada ponta dos estandartes diz quantos ficaram de fora, e o clique leva até eles.
- O mapa se enquadra de novo quando a janela muda de tamanho, se você não tiver mexido nele.
- **Celular:** ataques, valor da iniciativa e *Ação*, *Movimento* e *Reação* do tamanho do dedo; a ficha abre no começo depois de criar o personagem.
- No cadastro, tocar no bônus de iniciativa seleciona o zero, e digitar 2 não vira mais 02.

### Corrigido

- **Inimigos iguais:** com o primeiro do grupo caído, a ordem e a vez passam para o seguinte de pé. Escolher um do grupo no mapa faz ele agir.
- **Mapa grande em computador simples:** arrastar e dar zoom ficou liso em tela maior que Full HD. Quando a placa está no limite, o mapa fica um pouco menos nítido enquanto você arrasta, e a água e o clima param durante o zoom.
- **Espalhar objetos** rente à moldura põe o que cabe; antes, uma árvore fora da borda descartava a pincelada inteira.
- O aviso *O mestre pediu…* some quando você rola ou quando o mestre cancela o pedido.
- Esc com um menu ou o relógio aberto fecha só ele: a pessoa escolhida no mapa continua escolhida.
- A lista de *Andares* recolhida e as paredes do andar vizinho escondidas continuam assim depois de recarregar a página.

## [2.27.1] - 2026-12-30

### Alterado

- Versão de manutenção: muda só a forma como o app é gerado e publicado. Nada muda no jogo, e as sessões salvas abrem como antes.

## [2.27.0] - 2026-12-29

### Adicionado

- **Ir até quem está em outro andar:** na faixa da iniciativa, no topo do mapa, clicar em alguém de outro andar leva a tela até lá. Em *Iniciativa*, *Mobs*, *NPCs* e *Aliados*, o nome do andar embaixo da pessoa faz o mesmo; o resto da linha só escolhe, como antes. O jogador só vai aos andares onde tem aliado dele.
- O jogador lê um aviso quando o mestre leva o personagem dele, ou um invocado, a outro andar.
- Apagar um andar diz quantas escadas levam a ele; elas ficam no mapa só como desenho.
- O jogador que clica de longe numa escada liberada lê que precisa pôr o personagem nela para subir ou descer.
- **Personagem caído:** o jogador é avisado quando o personagem dele cai e quando a vez dele chega, com um botão que leva ao teste contra a morte.
- Na aba *Ataques*, a arma guardada na bolsa aparece com o botão *Empunhar*. A que vinha de um baú não aparecia ali, sem explicação.
- *Gerar cena* tem *Visão dos personagens*, já marcada: numa masmorra coberta pela névoa, cada jogador vê em volta do personagem dele assim que entra no mapa.
- A escada escolhida oferece ligar ao andar vizinho com um clique: o de baixo se ela desce, o de cima se ela sobe (mestre).
- No Ctrl+K: *Ver como jogador*, também pelo nome do jogador, e o andar em que você já está, com "Você está aqui" (mestre).
- Dois cliques no nome de um andar abrem o campo para renomear, e o campo avisa quando o nome chega ao limite de letras.
- Em *Iniciativa*, clicar em alguém de *Sem iniciativa* escolhe a pessoa, como nas outras listas.
- **Mirar pelas listas:** com a mira ligada, clicar num nome das listas ou na faixa da iniciativa põe a pessoa na mira, ou tira, como no mapa. No grupo de mobs iguais, marca todos.
- **Dano que falta aplicar:** quem pode aplicar (o mestre, nos mobs; cada jogador, no próprio personagem) lê um aviso com o botão *Aplicar*, como já era na cura. Com vários alvos, o aviso leva ao log.
- Quando um personagem cai, os outros jogadores também são avisados.
- O jogador que chega a um lugar fechado sem luz nenhuma lê por que a tela escureceu, com o botão *Acender tocha*.
- As escadas embaixo da névoa aparecem na tela do mestre. Para os jogadores, nada muda.

### Alterado

- *Levar a visão de todos*, no *Ping*: o aviso ao mestre diz o nome de quem está em outro andar e não viu, em vez de só quantos.
- *Câmera segue a vez* explica ao mestre que a tela dele troca de andar junto.
- Em *Iniciativa*, o grupo de mobs iguais fechado também mostra o andar.
- Renomear um andar com o nome de outro é recusado: em *Levar ao andar…* e no Ctrl+K os dois ficavam iguais. Sessões antigas com nomes repetidos abrem como antes.
- No painel *Dados*, um seletor *Dano* | *Cura* diz o que o campo rola, no botão e no Enter. Antes, o Enter sempre rolava dano, e a cura só saía pelo coração.
- *Levar ao andar…* mostra o andar escolhido e espera o clique onde a pessoa chega; o grupo mantém a formação em volta do primeiro. *Na mesma casa* faz como antes, e Esc desiste.
- Andar ou cena marcados como *Lugar fechado* ficam um pouco mais claros na tela do mestre, mesmo sem construir. Para os jogadores, nada muda.
- Com a mira ligada, clicar nas listas em quem está em outro andar explica que a mira só marca quem está no andar à vista.
- Curar quem já está com a vida cheia avisa isso, em vez de *Falta aplicar*.
- *Levar ao andar…* diz quando a casa escolhida estava ocupada, e apagar o nome de um andar diz que ele continua com o de antes.
- *Selecionado*, vazio, conta ao mestre que Ctrl + clique (Cmd no Mac) no mapa escolhe vários.

### Corrigido

- Escada de mão com as pontas nas linhas do grid: *Criar a de volta* fazia uma cópia a cada clique, e a de volta do caracol nascia uma casa ao lado. Agora nasce uma só, no mesmo lugar da primeira.
- O mapa podia ficar na luz antiga (escuro de dia, por exemplo) quando o andar, a cena ou a hora mudava com a aba do navegador escondida.
- Em tela baixa, a lista de andares cobria o fim da ordem de iniciativa aberta no "+N".
- *Pôr no mapa* do catálogo, aberto pelo *+* do painel *Mobs*, criava os mobs e não pedia onde pôr.
- O painel da *Escada* abria por cima da escada escolhida: agora vai para o lado do mapa que a tapa menos. O cartão das zonas segue a mesma conta.
- O aviso do rodapé cobria o fim do menu de um andar.
- Pausar com um token na mão o deixava desenhado fora da casa.
- Movimento recusado, porque outra pessoa moveu o token durante o arraste, o desenhava na casa antiga em vez da atual.
- Aura com dano presa a um personagem não avisava quem ela alcançava quando o dono andava: agora avisa na hora, como ao arrastar o efeito.
- O aviso *Falta aplicar* da cura continuava na tela depois de a cura ser aplicada no log.
- O log em outra janela podia voltar sozinho ao painel num computador lento, com a janela ainda carregando; e, quando a mesa desiste dela, a janela agora fecha.
- A moldura dos tokens tinha uma sombra fixa por baixo da sombra que segue a luz da cena.
- **Cura no inimigo:** quem tinha sido atacado continuava na mira ao trocar para *Cura* e era curado junto. Agora sai da mira; e quem foi curado sai ao voltar ao *Dano*.
- Com a casa ocupada, colocar no mapa, invocar, *Levar o grupo para cá* e *Levar ao andar…* podiam pôr a pessoa do outro lado da parede. Agora ela fica do mesmo lado, se houver lugar.
- No mestre, a faixa de jogo pausado cobria parte da lista de andares.

## [2.26.0] - 2026-12-29

### Adicionado

- **Andares na mesma cena** (mestre): o botão *Andares*, no canto do mapa, cria porão, sótão e o que mais o prédio tiver. A lista mostra quem está em cada andar e, em combate, onde está a vez. Dá para renomear, duplicar, mudar a ordem, escolher por onde o grupo entra e apagar. **Shift + Page Up / Page Down** troca de andar.
- *Acima* e *Abaixo* criam o andar em relação ao que está à vista. Abaixo da entrada do grupo ele já nasce *Porão*, marcado como *Lugar fechado*.
- No escuro (noite, luar ou *Lugar fechado*), o mapa clareia na tela do mestre enquanto uma ferramenta do *Construir* está na mão. Os jogadores continuam no escuro.
- As paredes do andar vizinho (no porão e no andar de cima, as do térreo) aparecem apagadas, só para o mestre, para alinhar as deste. Um botão na lista liga e desliga.
- *Levar ao andar…* (mestre), no menu do token, no do grupo e no painel *Selecionado*: leva quem está escolhido a outro andar, na mesma casa ou na livre mais perto.
- A escada pode levar a outro andar (mestre): no painel dela, escolha o destino e a casa de chegada, crie a escada de volta com um clique e diga se os jogadores podem usar.
- O jogador com o personagem numa escada liberada ganha o botão *Descer* ou *Subir*, no mapa, no menu do token e no Ctrl+K. A tela dele vai junto.
- Jogador com o personagem num andar e o invocado em outro alterna entre os dois, no canto do mapa ou com **Shift + Page Up / Page Down**.
- O telão diz em que andar está, quando a cena tem mais de um, e troca de andar com um corte. *Ver como jogador* diz o andar do jogador.
- As listas de aliados, mobs e iniciativa dizem em que andar está quem não está no seu.
- Ping com *Levar a visão de todos até o ping*, com o grupo dividido: chama só quem está naquele andar, e o mestre lê quantos jogadores não viram.
- O tutorial *Construir o mapa* mostra onde ficam os andares.
- *Levar o grupo para cá* com o grupo dividido diz quantos ficaram em outro andar e oferece trazê-los.
- *Lugar fechado* num andar: fica escuro como masmorra, sem chuva nem neve, enquanto os outros seguem ao ar livre.
- *Esconder a iniciativa dos inimigos* (mestre, *Configurações*, *Mesa*): os jogadores e o telão veem a ordem, mas não o número nem o d20 dos mobs e NPCs. Começa desligada.
- A área aberta pelo botão da magia mostra o nome dela no mapa (*Bola de Fogo · Esfera 20 ft*), para todos. O nome da magia do mestre só ele lê.

### Alterado

- **Telão:** na vez de alguém, a câmera enquadra também os adversários à vista por perto e a área que está sendo marcada, até um limite. Quem está na vez não fica mais embaixo da faixa da iniciativa.
- *Cena fechada*, no relógio do céu, agora se chama *Lugar fechado*.
- Sessão e cena salvas nesta versão não abrem na 2.25 nem nas anteriores. As antigas abrem aqui normalmente.

### Corrigido

- Na vez de um inimigo que o jogador não vê (oculto ou na névoa), a trilha do mapa destacava o próximo aliado como se fosse a vez dele. Agora ninguém fica destacado.
- Sessão com uma cena gerada de campo ou de deserto não abria de novo (*Estilo de parede inválido*), desde a 2.18. Os arquivos já salvos abrem nesta versão.

## [2.25.0] - 2026-12-29

### Adicionado

- A busca **Ctrl+K** acha também as opções de dentro das ferramentas, das janelas e das configurações: *galeão* abre *Navio* já no galeão, *fogo* leva ao pincel ou à área que vira fogo, *caverna* abre *Gerar cena* nesse tipo. À direita do nome, onde a coisa mora. O que mudaria a cena de todos na hora (moldura, mesa, grid, regras) só é mostrado no lugar, sem mudar nada. O jogador só acha o que pode usar.
- Os catálogos de monstros (mestre), de itens e de magias entram na busca, pelo nome no seu idioma ou em inglês, e abrem já no lugar certo.
- *Catálogo de itens*: na aba *Itens* da ficha, *Catálogo* abre 245 armas, armaduras, equipamentos, ferramentas, veículos e mercadorias do SRD 5.1 em português, inglês e espanhol, com busca e filtro por tipo. *Adicionar à ficha* leva o item com dano, CA, peso e preço; antes, dá para ajustar a quantidade, o dano e o bônus, e escolher uma ou duas mãos na arma versátil. Pôr o mesmo item de novo soma na quantidade. O nome na ficha abre o texto dele.
- Todo item da ficha pode ter **CA**, **peso** (em lb) e **preço**, também os feitos à mão. A CA aparece na linha do item. É só informação: o app não soma nada na ficha.
- Itens do catálogo nos **baús**: ao editar um baú, *Do catálogo* põe armas, armaduras e equipamentos na lista sem digitar. Quem leva recebe na ficha o dano, o tipo de dano, a CA, o peso e o preço, e o nome do item abre o texto. A janela do loot mostra a CA para quem está escolhendo.
- **Itens mágicos** no *Catálogo de itens*: os 240 do SRD 5.1, com o texto em português, inglês e espanhol, filtro por raridade e aviso de quem pode se sintonizar. O que tem versões se escolhe na hora: a arma e o bônus (*Espada Longa +2*, já com 1d8+2), a força da poção de cura, o tipo da pedra Ioun. Valem para a ficha e para os baús.
- **Item não identificado** (mestre): ao editar um baú, marque *Não identificado* num item ou numa arma e escreva o que os jogadores veem (*Espada com runas*). Eles só recebem isso, no baú e na ficha, sem aviso de que há algo escondido. Na ficha, o mestre lê o que o item é e clica em *Identificar*: ele vira o verdadeiro, com o que o jogador anotou, e só o mestre e o dono do personagem são avisados. A ficha que o jogador baixa também não conta o segredo.

### Alterado

- Busca sem resultado diz o que foi olhado e que aquilo não existe, ou que os catálogos ainda estão carregando. O nome igual ao digitado vem primeiro, *área livre* acha a ferramenta *Área* e *armadilha* acha *Desenhar zona com gatilho*.
- No *Catálogo de magias*, o botão diz para a ficha de quem a magia vai.
- O *Catálogo de magias* e a aba *Catálogo* do bestiário dizem de que sistema são (compatível com 5E, SRD 5.1, de 2014) e que usar é opcional: magias e monstros de qualquer sistema podem ser criados à mão.
- Um item tirado do baú só se junta ao que já está na ficha se for igual em tudo: um escudo +3 não some na pilha do +2.
- Com vários tokens escolhidos, a lista do painel *Selecionado* mostra a **vida de cada um**.
- Na ficha completa, os botões da magia dizem o que fazem: *Concentrar*, *Área*, *Acerto +7*, *Dano 8d6*. Na coluna estreita e no celular continuam os ícones.
- Ao escrever uma magia à mão, a ficha avisa se o personagem já tem uma com esse nome.
- A busca dos catálogos de magias e de itens começa vazia a cada vez que a janela abre; os filtros continuam.
- *Ponto*, *local*, *nota* e *lembrete*, na busca Ctrl+K, acham *Pôr marcador na cena*.
- **Zona com gatilho:** o aviso de quem entrou e o cartão de editar abrem do outro lado do mapa quando tapariam a própria zona, e *Ver no mapa* aparece escrito no aviso.
- Ao montar a zona, *Todas as ocultas* e *As selecionadas* escolhem de uma vez as criaturas a revelar.
- **Parar de mostrar** (mestre) está também na própria carta, no topo da tela e na busca Ctrl+K; fecha para todos e no telão. O × continua fechando só a sua.
- **Voltar atrás no dano e na cura do log:** ao lado de *Aplicado*, *Metade* ou *Nada* há um botão de desfazer, para quem pode aplicar. Ele devolve a vida e a escolha. *Desfazer a vida*, no painel *Selecionado*, também reabre a linha do log, de um ou do grupo. Se a vida mudou depois, o app avisa e nada muda.
- Poção de cura num baú aparece como **Cura**, e não como *Arma*, para o mestre e para quem está escolhendo o loot.

### Corrigido

- **Esc** não fazia nada com uma dica aberta embaixo do mouse, por exemplo logo depois de escolher uma ferramenta ou de usar um botão do painel. Agora solta a ferramenta, o grupo ou o token de primeira.
- Títulos dos painéis não são mais cortados na coluna estreita (*Preparar a mesa*, *Efeitos no mapa*).
- *Armas dos abatidos*, no baú, leva também o efeito do ataque (fogo, corte…), que se perdia a caminho da ficha.
- Importar uma ficha recém-baixada, sem mudar nada, não diz mais que ela é diferente da que está na mesa quando há item vindo de um baú.

## [2.24.0] - 2026-12-28

### Adicionado

- Escolher vários tokens, no computador e com a ferramenta *Mover*: **Ctrl + clique** (Cmd no Mac) põe ou tira do grupo e **Ctrl + arrastar** o fundo laça todos os que o retângulo encosta. O painel *Selecionado* lista quem está no grupo. O jogador só escolhe os próprios aliados.
- Agir no grupo, pelo painel *Selecionado*, pelo botão direito em alguém do grupo ou pelas teclas (X, C, K, H, Delete, Enter e os mesmos comandos do Ctrl+K): dano e cura do mesmo valor, com *Desfazer a vida*; condições (meio acesa quando só alguns têm); ocultar e revelar; tirar do mapa; e remover, com um *Desfazer* só. Ocultar e remover são do mestre e não valem com aliado no grupo.
- *Tirar do mapa* na busca Ctrl+K, para um token ou para o grupo; a lista de atalhos (**?**) mostra como escolher vários.
- Mover o grupo junto: arrastar alguém do grupo leva todos, mantendo a formação, com tocha, aura, sombra e efeito fixo; o fio e o contador são de quem está na mão, em linha reta, e **Ctrl** ao soltar vai direto. Quem não cabe no lugar vai para a casa livre mais perto, e arrastar um token de fora move só ele.
- Dano em área pelo log: em cada alvo do dano, *Inteiro*, *Metade* (arredonda para baixo) ou *Nada*, e *Todos os que faltam* de uma vez. A cura com vários alvos ganhou *Aplicar em todos*. A mesa decide quem passou no teste.
- Dano mirando uma área: todos os que estão dentro dela viram alvos no log, aliados também, até 30. Acima disso, o mestre recebe um aviso de quantos ficaram de fora. A linha mostra 8 alvos e abre o resto em *Mostrar mais*. Vale também para a área só marcada com a ferramenta *Área*, sem fixar nem mirar: o painel *Dados* diz quantos estão nela.
- *Mostrar para a mesa* só para alguns: em *Para quem*, o mestre escolhe os jogadores que recebem a carta ou a imagem. Os outros não ficam sabendo, nem pelo log.
- Tempo por turno: em *Configurações*, *Mesa*, o mestre liga um relógio para a vez dos jogadores. Todos veem quanto falta; ao acabar, ele fica vermelho e toca um aviso curto para quem está na vez e para o mestre. A vez não passa sozinha, e a *Pausa* para o relógio.
- Marcadores na cena: o mestre põe uma anotação no lugar da coisa (botão direito no chão, *Pôr marcador aqui*, ou Ctrl+K), com nome, ícone, texto, uma nota que só ele vê e uma entrada do diário. Nasce em *Só eu*; em *Todos*, o jogador vê o marcador quando o grupo descobre o lugar, sem a nota. Arrastar move, e o *Desfazer* vale para tudo. Até 60 por cena, guardados no arquivo de sessão.
- *Resumir a sessão*, no diário (e no Ctrl+K): o mestre recebe uma entrada já escrita com os combates e as rodadas, quem foi derrotado, quem caiu e voltou, os 20 e 1 naturais, o tesouro e os descansos desde o último resumo. É um rascunho para editar, que os jogadores só veem se ele liberar. O que eles não viram (rolagem oculta, mob escondido, nome da cena) vai para a nota secreta. O que ainda não virou resumo fica no arquivo de sessão.
- *Duplicar* cena e cena em arquivo, no menu (⋯) de cada cena: a cópia fica pronta para jogar de novo, com os mobs de vida cheia e sem condições, os baús fechados e a névoa sem nada descoberto. *Baixar em arquivo* leva a cena para outra campanha, onde *Abrir cena de um arquivo* a põe como cena nova, sem mexer no que está na mesa.
- *Conjuntos*, na aba *Cenas e mapa*: arraste em volta de um acampamento, uma sala ou um grupo de mobs, desmarque o que não entra e guarde com um nome. *Pôr* mostra a silhueta no mapa, em qualquer cena com o mesmo tipo de grid, e um clique coloca tudo; *Desfazer* ou Ctrl+Z tira tudo. O chão pintado não vai. Até 40, guardados no arquivo de sessão, e cada um pode ir para outra campanha em arquivo.
- *Telão*, para a mesa presencial: em *Convidar jogadores*, *Mostrar numa TV ou projetor*, o mestre abre uma janela para arrastar até a TV, ou passa o link com QR code a outro aparelho. Ela mostra só o que os jogadores veem: o mapa, a vez, os dados, a carta de *Mostrar para a mesa* e a *Pausa*. A câmera segue a vez em combate, enquadra o grupo fora dele e vai ao *Olhem aqui*. Ninguém joga por ela, e ela não ocupa lugar de jogador; até 2 ao mesmo tempo. No mesmo computador, começa sem som e baixa a própria qualidade antes de pesar na mesa.
- *Zonas com gatilho*: o mestre marca no mapa uma área que só ele vê (botão direito no chão, *Zona com gatilho aqui*, ou Ctrl+K) e, quando um aliado entra ou atravessa, recebe um cartão com quem entrou, a nota dele e os botões que preparou: revelar mobs ocultos, tocar um som, mostrar texto ou imagem para a mesa, levar a outra casa ou parar na entrada. Nada acontece sozinho, e os jogadores não ficam sabendo. Avisa uma vez, até *Armar de novo*, ou sempre, se o mestre quiser. Até 30 por cena, guardadas no arquivo de sessão.
- *Catálogo de magias*: na aba *Magia* da ficha, *Catálogo* abre as 319 magias do SRD 5.1 em português, inglês e espanhol, com busca por nome (sem acento ou pelo nome em inglês) e filtros de classe, nível e escola. *Adicionar à ficha* leva a magia com nível, dano e efeito; antes, dá para ajustar o acerto e o dano. O nome na ficha abre o texto completo.
- Na magia que veio do catálogo, um botão abre a ferramenta *Área* já na forma e no tamanho dela, e o selo **C** põe a condição *Concentração* em quem conjura.

### Corrigido

- Log: rolagem com muitos dados (8d6) não passa mais da borda do cartão na coluna estreita; os dados quebram a linha.
- Menu do token: a grade de condições não passa mais da borda de baixo da janela.
- Com a aba em segundo plano, um token que ia e voltava aparecia parado na casa errada ao voltar para a mesa.
- Mirar num token com a ferramenta *Área* ligada não leva mais a área até ele.
- Campos com unidade (tempo por turno, tesouro, tamanhos em ft) avisavam de um ajuste que não aconteceu. Acima do máximo, o tempo por turno e o do tesouro agora vão para o limite e avisam, em vez de travar a digitação.
- A numeração não entrega mais o inimigo oculto: quem está oculto fica com os últimos números (*Bandido 1* e *2* à vista, o *3* oculto). Com a iniciativa em andamento, ocultar não muda o nome de ninguém.
- *Encerrar o combate?* lista também os efeitos sem nome próprio, pelo tipo (*Teia*, *Fogo*).

## [2.23.0] - 2026-12-27

### Adicionado

- Arraste com rastro: ao arrastar um token, um fio de bronze mostra as casas por onde ele passou, e fica vermelho dentro de efeito com dano. Voltar por cima do rastro apaga o trecho. **Ctrl** ao soltar põe o token direto na casa, sem caminho.
- Contador de movimento, sem limite: em cima do token, quanto andou no arraste e no turno; no painel *Selecionado*, o total do turno e o botão *Zerar*. O que se anda com as setas também soma.
- Duas setas juntas andam na diagonal (no grid quadrado).
- Moldura no começo da cena: o mapa vazio oferece *Montar com moldura*, e o *+ Cena* pergunta o tamanho (sem moldura, pequena, média, grande ou como a atual).

### Alterado

- *Moldura* é o primeiro ícone do *Construir*, separado das peças. O painel explica para que ela serve, mostra os quatro desenhos em miniatura e tem tamanhos prontos.
- Em combate, arrastar um token por dentro de um efeito com dano avisa, mesmo que ele pare do outro lado.
- *Paralelepípedo* e *Pedra redonda* saíram do *Piso* e foram para o *Terreno*, para desenhar ruas à mão com o pincel ou o retângulo, sem precisar de paredes. Têm borracha própria (*Apagar pedras*).
- Pintar outro terreno por cima do calçamento agora tira as pedras dali. A borracha e o *Apagar tudo* do *Terreno* também tiram o calçamento; os do *Piso* mexem só no piso de dentro.

### Corrigido

- Pincel de *Terreno*, *Piso* e *Relevo*: com o mouse rápido, o traço saía em manchas soltas; agora sai contínuo.
- *Mapa do mundo* sem nenhum mapa: a janela abre pequena e sai de trás ao criar um.
- **Esc** numa janela aberta por cima do *Mapa do mundo* fechava as duas; agora fecha só a de cima.
- No celular, arrastar devagar um token ou o mapa abria o menu no meio do arraste.
- Busca de ações (Ctrl+K) com duas barras de rolagem: fica só a da lista.
- Título e botão de fechar do *Diário da campanha* encostados na borda da janela.

## [2.22.0] - 2026-12-26

### Adicionado

- O mestre pode tirar da lista *Na sessão* quem já saiu; o personagem fica na mesa.
- No sussurro a outro jogador, a tela avisa que o mestre também lê.
- Tocha do mapa: *Apagar a chama* e *Acender* no menu do botão direito.
- Cidade ou lugar do mapa do mundo pode levar a uma cena, como o marcador.
- Porta e janela com um clique na parede.
- *Ver como jogador* também nas opções da *Névoa*.
- Botão de salvar no topo, com um ponto quando há algo não salvo.
- *Criar e abrir* na cena nova, *Gerar* no painel *Cenas* e *Trocar ou gerar cena* em *Jogar* › *Cena*.
- Convite sem endereço detectado: digite o do computador e copie o link dos jogadores; atalhos para convidar em *Na sessão* e no menu do nome.
- Rascunho do diário e do personagem novo volta depois de recarregar a página.
- O tutorial oferece a trilha seguinte ao terminar uma.
- Editar um recurso da ficha, sem apagar e criar de novo.
- *Passar para outro jogador* troca os personagens quando os dois já têm um.
- Botão *Chat e log* no painel *Dados*, e aviso de mensagem quando o log está fora da vista.
- Celular: a mira leva ao mapa, mostra quem está marcado e volta aos dados num toque.
- *Aplicar* no log também para dano com alvo: tira o total da vida, uma vez por alvo.
- Botão para desfazer a última mudança de vida.
- *Remover abatidos* na Iniciativa e na busca Ctrl+K, com um *Desfazer* só.
- Jogador com invocações rola todas as iniciativas num clique.
- Baú: *Armas dos abatidos* preenche com os ataques dos mobs derrotados.
- Ao encerrar a luta, a confirmação lista condições, efeitos e invocações que continuam valendo.

### Alterado

- **Celular mais leve:** no telefone, o mapa para de desenhar enquanto você está em *Ficha*, *Dados* ou *Combate*, e a qualidade *Automática* usa menos pixels, para o aparelho esquentar menos. Prefere o mapa mais nítido? Escolha *Nítida* em *Configurações*.
- Voltar o turno e avançar de novo não desconta outra vez a duração de condições e efeitos.
- O descanso longo tira a *Concentração* e os efeitos que dependiam dela.
- Jogador que transforma um efeito do mestre não passa a controlá-lo.
- Rolagem aberta de um inimigo que os jogadores não veem aparece para eles só como *Mestre*; o mestre vê a marca *nome só para você*.
- Cidade e nome novos no mapa do mundo nascem *Só eu*.
- O mestre vê o contorno das paredes e portas mesmo sob a névoa e à noite.
- A alça de mover o efeito fica sempre à vista, e a dica explica como usá-la.
- *Revelar o mapa* funciona também em cena sem imagem.
- O relógio diz "Som: chuva" na pílula que liga o som.
- Trocar o tipo de grid avisa que não tem como desfazer, e o *Desfazer* avisa quando não há nada a desfazer.
- Miniaturas dos objetos mais claras, e a prévia da caverna e da masmorra mostra a água escura como na cena.
- Salvar diz o nome do arquivo, e *Salvo às* continua depois de recarregar.
- Lista de cenas: nome na linha inteira e botões sempre à vista.
- A busca (Ctrl+K) acha chat, sussurro, idioma, regras e vila.
- O tutorial do mestre pergunta antes de levar os jogadores para a cena de exemplo e não escurece o que pede para usar.
- Pessoas com o mesmo nome aparecem com o personagem ao lado.
- O jogador recebe aviso ao clicar numa porta trancada.
- Resultado da rolagem aparece na frente da ficha aberta.
- Celular: de quem é a vez ganhou uma linha própria, e os avisos não tampam mais a barra de abas.
- Arrastar o personagem fora da vez, com a regra ligada, explica por que não anda.
- Recarregar a página mantém quem estava selecionado e na mira.
- Cada ficha reabre na última aba usada.
- Setas nascem azuis, visíveis no piso de madeira.
- Avisos dizem o dono quando há dois personagens de mesmo nome.
- Cura rolada avisa na tela, com o botão *Aplicar*; quem cura outra pessoa fica sabendo que falta ela aplicar.
- Pedido de rolagem aparece também como aviso, com atalho para os dados.
- O painel *Dados* diz de quem é a vez quando você está rolando como outro, e a lista de ataques avisa que escolher já rola.
- Personagem, mob e NPC novos nascem com uma cor que ninguém está usando.
- Valor fora do limite de um campo numérico avisa que foi ajustado.
- O cartão do bestiário mostra os ataques e se a criatura tem fases.
- **Excluir um personagem avisa a mesa e fica no log**, com quem estava invocado; a confirmação também cita as invocações.
- **O mapa se enquadra sozinho** ao entrar na mesa e a cada troca de cena, para o mestre e os jogadores. *Ajustar* também funciona em cena feita só com o grid.
- ***Levar o grupo ao abrir* vale para qualquer cena**, também a recém-gerada, e continua marcado ao sair de *Preparar*.
- ***Pôr no mapa* do catálogo põe mesmo:** crie os mobs e clique no mapa onde cada um fica.
- **Mob abatido não recebe mais a vez** nem iniciativa em *Rolar mobs em campo*. Continua na lista até você remover; curado, volta a jogar.
- **Cena gerada começa coberta pela névoa e pode ser criada sem abrir.** *Gerar cena* tem agora *Criar sem abrir*, que guarda a cena na lista sem os jogadores verem, e a opção *Começar coberta pela névoa*, já marcada. *Criar cena* virou *Criar e abrir*.
- **Porta secreta aberta continua fechada para os jogadores** até o mestre revelar: eles não veem nem enxergam através dela.

### Corrigido

- Com o mapa parado, o app do mestre não fica mais redesenhando o chão sem parar por causa das amostras do *Construir*: menos trabalho para a placa de vídeo e menos gasto de bateria.
- Arrastar um token (ou uma tocha) numa cena cheia não trava mais: numa cena pesada, de 32 para 60 quadros por segundo no notebook de teste (de 22 para 60 com tocha no token).
- Setas e desenhos não acompanhavam o tamanho do grid em cena sem imagem.
- Efeito de um conjurador que saiu da batalha nunca acabava.
- Esc numa confirmação sobre o mapa do mundo podia fechar também o mapa.
- "Suba a imagem" e "Aguardando o mestre" apareciam com a cena já construída.
- Dois chefes iguais ficavam com o mesmo nome na fase 2.
- Recarregar a página no meio de um tutorial continua a trilha de onde parou, em vez de prender a mesa na cena "Tutorial".
- O chat não apaga mais o que se digita enquanto a mensagem anterior vai, quebra palavra comprida e avisa quando o texto passa do limite, em vez de cortar.
- A dica de um botão some ao clicar: não cobre mais o menu que ele abriu.
- A carta mostrada pelo mestre, já fechada, não reabre ao recarregar.
- A janela de atalhos não tem mais barra de rolagem na horizontal, e o aviso *Primeira vez?* não cobre mais a mensagem de como começar.
- Cancelar o *Salvar como* do navegador não conta mais como salvo (Chrome e Edge).
- Lugar com nome comprido aparece no mapa do mundo.
- Cenas geradas: camas com a cabeceira na parede, barris e caixotes fora da parede e das camas, e tapetes do salão separados. A mesma semente gera a mobília em outro lugar.
- O nome sugerido para cena e mundo pula os que já existem.
- **Efeito com o centro coberto pela névoa aparece pela borda à vista**, e cada um continua vendo os que criou. Quem desliga o próprio efeito consegue religar.
- ***Colocar no mapa* do jogador entra perto do grupo**, e não no meio da tela.
- **Esc com uma lista ou janela aberta não apaga mais a área** posta no mapa, e volta a fechar a *Névoa* depois de marcar uma caixa.
- **O cone do jogador não sai mais de um inimigo selecionado**, e a dica diz de quem a área sai.
- **Rolagem secreta aparece como "secreta" no cartão** do mestre, e a busca (Ctrl+K) só oferece abrir ficha que a pessoa pode abrir.
- ***Apagar todas* (paredes, tochas e desenhos) avisa que não tem volta**, e o *Desfazer* não fica mais aceso à toa.
- **Delete com uma ferramenta aberta não remove mais o token** escolhido antes.
- **Arrastar a mesa escolhida leva a mesa,** e não a louça em cima dela.
- **O piso de tábuas não some mais** com o mapa bem afastado.
- **Remover ou ocultar quem está na vez passa a vez de verdade:** vira a rodada no fim da lista e desconta a condição de quem entra. *Desfazer* devolve a vez.
- **O jogador da vez também recebe o *Pedir rolagem*.** A todos vale só para quem está conectado, e mudar as rolagens fora de combate avisa a mesa.
- **Bônus e dano digitados não passam de uma criatura para outra**, e o segundo ataque com a mesma arma continua com o nome no log.
- **Clique que cairia em outro botão é ignorado**, no clique duplo ou quando a tela muda embaixo do mouse. Iniciativa e reação não mostram mais erro no clique duplo.
- **Vírgula nos campos de número não junta mais os dígitos.** `7,5` de dano tirava 75; agora vale 7, com aviso.
- ***Cancelar* no aviso do mapa cancela.** O clique atravessava o botão e levava o grupo (ou o token, no celular) para trás dele.
- **Resultado do baú legível**, e sem o dado quando as moedas dividem certo.
- **Trocar de idioma muda o painel *Dados* na hora**, e *Cancelar* das confirmações sai no idioma da pessoa.
- **O acerto da magia na ficha rola**, como o dos ataques. Também: textos do descanso longo, do diário vazio, da tabela de loot e da fórmula de cura errada.
- **Porta secreta não aparece mais como um buraco na parede.** Para o jogador, a parede é inteira, com o mesmo desenho dos lados: não chove dentro da casa e a luz das tochas não sai por ali.
- **O log não diz mais o nome de inimigo que o jogador não vê.** Na vez dele, o cabeçalho mostra só a rodada; avisos de condição, fase, efeito e invocação dele vão só para o mestre.
- **Sessão salva com o efeito de um inimigo já removido abre de novo.** Antes, o arquivo era recusado ("conjurador de efeito não existe"); os que já foram salvos assim também voltam a abrir.
- **Efeito preso a um inimigo escondido não o entrega mais.** Para o jogador, ele aparece como do ambiente, sem "anda com ?". Remover o inimigo solta o efeito, que volta a poder ser arrastado, e *Desfazer* prende de novo.
- **Trocar de cena não mostra mais o mapa sem a névoa por um instante** na tela dos jogadores.
- **Duas pessoas editando a mesma ficha, magia, ataque, item ou rolagem salva não perdem mais o que a outra salvou.** O app junta as duas edições. Se as duas mudaram o mesmo campo, ele mostra os dois valores e pergunta qual fica. A poção usada enquanto alguém edita o item também não volta mais.
- **Diário aberto em duas janelas não perde mais texto.** As mudanças de uma aparecem na outra, menos no campo que você está escrevendo; se as duas mudaram o mesmo campo, o app pergunta qual fica. Liberar pelo olho da lista também não é mais desfeito ao salvar.
- **Entrada do diário apagada em outra janela não leva mais o que você estava escrevendo.** O texto continua aberto, com um aviso, e dá para salvar como entrada nova.
- **Fechar a ficha ou o baú com algo não salvo pergunta antes de descartar**, por *Fechar*, X, Esc, clique fora ou indo para outra ficha pela busca (Ctrl+K). Trocar de aba dentro da ficha também pergunta. Sem mudança, segue direto. Moeda digitada na ficha é gravada também ao fechar com Esc.
- **Os avisos de *Limpar campo* e de *Apagar cena* listam tudo o que some** (também terreno, paredes, objetos, baús, efeitos, clima, névoa e, em *Limpar campo*, os conjurados) e dizem que não dá para desfazer.
- **Trocar de rolagem salva durante a edição abre a rolagem clicada.** Antes, o formulário continuava com o texto da primeira e salvava por cima da segunda.

## [2.21.0] - 2026-12-24

### Corrigido

- **Miniaturas do *Construir* demoravam a aparecer.** O painel que você abre agora passa na frente do preparo dos outros, e cada miniatura aparece assim que fica pronta. As da *Casa* ficam guardadas entre aberturas do app, como as dos outros painéis: depois da primeira vez, aparecem na hora.
- **Escada demorava muito a aparecer na primeira vez depois de instalar ou atualizar:** o preparo da escada de passagem, que levava uns 30 segundos e segurava as outras miniaturas, agora leva uns 4.
- **Teclas das ferramentas depois do seletor *Preparar / Jogar*:** clicar no seletor deixava as teclas do mapa (G de *Paredes*, por exemplo) sem efeito até clicar em outro lugar. Agora valem logo depois do clique.
- **Página rolando de lado na menor janela** (1024 × 640): a tela do mestre cabe inteira.
- **Fechar a janela do log apagava a régua e a área** que a pessoa estava mostrando aos outros. Agora só somem quando ela sai da mesa.
- **Cena gerada aparecia por partes e demorava.** Na primeira vez depois de instalar ou atualizar, uma cidade levava mais de um minuto para ficar completa. Agora o que está na mesa é desenhado antes de tudo e fica pronto bem mais cedo; enquanto falta uma parte, o mapa avisa *Carregando a cena…*. As amostras do painel *Terreno* também aparecem mais rápido.
- **Seta segurada fazia o token travar e disparar.** Agora ele anda de casa em casa, em ritmo constante, e para quando você solta a tecla. Contra uma casa ocupada, o aviso aparece uma vez só.

## [2.20.0] - 2026-12-23

### Adicionado

- **Montar cenas com a sua IA.** Em *Configurações > Sua IA*, ligue a conexão e peça a cena conversando com o Claude, o Codex, o Cursor e outros programas de IA do seu computador: *"uma floresta com um rio e duas casinhas"*. Ela pinta terreno, rios e relevo, constrói cômodos com portas e janelas, põe casas, pontes, escadas, navios, objetos, luzes, efeitos e clima, e ajusta ou desfaz o que você pedir. Uma foto ou um desenho anexado serve de inspiração. Ela só mexe em cenas que criou ou copiou, nunca em combate, e não vê jogadores, fichas nem diário; abrir a cena na mesa continua com você.
- **Prévia da cena na conversa com a IA:** uma foto do mapa como ele fica na mesa e uma planta com as casas numeradas, ou um link que se atualiza sozinho.
- **Claude Desktop e Claude Code:** uma extensão para baixar na própria tela e um plugin com o atalho `/jamals-tabletop:montar-cena`, os dois sem copiar chave (só com o app do mestre).
- **Cachoeira:** onde a água pintada cruza um penhasco, o mapa mostra a queda e a espuma, sem peça nenhuma. Vale também para cenas já salvas, e a sua IA sabe fazer uma.
- **Mapa do mundo.** O botão *Mapa do mundo*, no topo, abre uma janela à parte, que não ocupa a mesa. *Novo mapa* cria continentes com serras, rios, matas, cidades e nomes inventados, nos estilos *Ilustrado* ou *Pergaminho*; *Variar* sorteia outro. Com *Usar meu mapa*, a sua imagem (PNG, JPG ou WebP) vira o mundo. Pode haver mais de um.
- **Editar o mundo:** na mesma janela, crie, arraste, renomeie e apague nomes, lugares e marcadores, com desfazer. Cada marcador tem ícone ou imagem sua, pode ser só do mestre ou de todos, leva a uma cena (*Ir para a cena* põe a cena na mesa) e a uma entrada do diário. *Gerar cena* num ponto abre o gerador com o tipo que combina com o lugar (numa cidade do mapa, a *Cidade*), *Marcar no mundo* (na lista de cenas) põe uma cena no mapa e um marcador mostra onde está o grupo.
- **Trocar a imagem do seu mapa:** *Trocar imagem* põe o desenho novo sem perder nomes, lugares, marcadores nem ligações. Uma prévia mostra tudo no lugar antes de valer, e dá para desfazer logo depois.
- **Mapa do mundo para os jogadores:** quando o mestre libera, eles abrem o mundo a qualquer hora pelo botão no topo, também no celular, sem ver o que é só do mestre.
- **Navio: escuna e galeão.** A ferramenta *Navio* (I), em *Construir*, põe uma escuna de 14 casas com três fileiras de convés, uma pequena, de 8, ou um galeão de 24 casas por cinco fileiras, com castelos, escadas e canhões; nele, tokens, objetos e luzes seguem a altura de cada andar. Clique para pôr, arraste para mover e puxe a alça da proa para girar; *Variar* sorteia outra. Os tokens andam no convés, por cima dos mastros e das velas recolhidas, que podem ser escondidos. O navio faz sombra, recebe a luz das tochas e tem espuma em volta do casco. Até 4 por cena.
- **Gerar cena: Deserto.** Dunas, trilha de caravana, oásis com palmeiras, mesas de rocha e um marco sorteado: caravana atacada, ruína meio enterrada ou acampamento abandonado. Você escolhe *Dunas*, *Oásis*, *Rochas* e *Decorações*.
- **Gerar cena: Fazenda.** Um sítio à beira da estrada, com casa, celeiro e barracão em volta de um terreiro (a área de luta), campos de trigo e milho, horta e curral cercados. Você escolhe *Plantações*, *Construções* (casa, casa e celeiro ou sítio completo), *Árvores* e *Decorações*.
- **Gerar cena: Portões da cidade.** A muralha atravessa o mapa, com o portão entre duas torres: de um lado a cidade, com rua calçada, casas, feira e posto da guarda; do outro a estrada, com uma fazendinha. A semente sorteia uma cidade de comércio ou rural. Você escolhe *Muralha* (simples, com passarela ou fortificada), *Fosso* (nenhum, seco ou com água), *Casas* e *Decorações*.
- **Gerar cena: Cidade.** Ruas calçadas, praça com chafariz ou poço e feira, becos e quarteirões de telhados. Taverna, loja, capela e casas abrem, com mobília e luz. A semente sorteia uma cidade de comércio ou do interior. Você escolhe *Marco* (nenhum, canal com pontes ou muralha com portão), *Casas*, *Interiores* e *Decorações*.
- **Casas só de telhado:** a ferramenta *Casa* (Z), em *Construir*, põe casas vistas de cima para encher uma rua sem construir por dentro, em seis formatos e quatro telhados. Clique para pôr, arraste para mover e puxe a alça para girar. A casa faz sombra e recebe luz e neve. Com *Visão dos personagens*, ela aparece inteira, mas quem está numa rua não vê a outra por cima dela, nem a lanterna clareia o outro lado; quem está em cima do telhado vê os dois. *Atrapalha a visão* desliga isso em cada casa. Não segura o caminho. Até 80 por cena.
- **Dois calçamentos no *Piso*:** paralelepípedo e pedra redonda.
- **Ameias** nos desenhos de parede (deixam ver através) e o sentido *Encosta* na *Escada*, que termina num patamar junto da parede ou da porta.
- **Dezessete objetos novos:** cacto, arbusto seco e ossada grande (deserto); trigo, milho, horta, monte de feno, fardos de feno, cocho e espantalho (fazenda); barraca de feira, estandarte, cavalete de armas, balista e tronco (portões); chafariz e varal (cidade).
- **Busca (Ctrl+K) acha os nomes do jogo:** efeitos da cena (leva a câmera até eles), itens e magias das fichas (abre a ficha de quem tem, na aba certa) e entradas do diário; para o mestre, também objetos, terrenos e pisos (a ferramenta já vem com ele escolhido) e criaturas do bestiário. O jogador só acha o que já pode ver.

### Alterado

- **Objetos por categoria:** o painel *Objetos* separa os 77 objetos em sete categorias, com busca e *Usados há pouco*. A busca Ctrl+K mostra a categoria e abre o painel nela.
- **Névoa com visão dos personagens:** soltar um personagem num mapa cheio ficou mais rápido, principalmente à noite.

### Corrigido

- **Segurança:** uma página de outro site, aberta no computador do mestre, conseguia se conectar à mesa como mestre. Agora o servidor só aceita a página da própria mesa. Se você usa um proxy que troca o endereço, inclua o endereço público em `PUBLIC_URLS`.
- **Diário:** abrir outra entrada pela busca, com a janela do diário aberta, pergunta antes de descartar o que não foi salvo.
- **Abertura da mesa:** abrir o app já numa cena com muitos tipos de objeto (fazenda, taverna) trava bem menos a tela.
- **Arrastar o mapa de perto:** a travadinha ao soltar o mouse ou passar da borda já desenhada, mais forte em cenas com água, quase sumiu em todos os mapas.
- **Objetos:** o ícone da *Louça* no painel saía quase vazio.
- **Visão dos personagens:** quem está em cima de uma árvore ou pedra que atrapalha a visão não fica mais cego.

## [2.19.0] - 2026-12-22

### Adicionado

- **Gerador de cenas liberado:** a varinha *Gerar cena* na barra *Construir* e o comando na busca (Ctrl+K) aparecem para o mestre sem precisar abrir o app com `?gerador=liberar` (ou `--gerador` no app do mestre), como era na 2.18. Jogador continua sem ver.
- **Mover um efeito pelo mapa:** com *Mover*, passe o mouse num efeito seu (no celular, toque nele) e arraste a alça redonda que aparece no meio; com **Shift**, ele prende na casa. Quem criou e o mestre movem; em combate, com *Efeitos só na sua vez*, só na vez do jogador. Névoa, efeito pintado e efeito que anda junto com o token não se movem assim. Levar um efeito com dano por turno para cima de um token gera o aviso de quem entrou na área, uma vez por turno, como se o token tivesse entrado.
- **Marca no token dentro de efeito com dano:** token dentro de um efeito ligado com *Dano por turno* ganha um anel grosso na cor do efeito e um selo com o ícone do tipo (chama, gota, raio, caveira, floco…), que todos veem, de longe e no celular. A marca pulsa por 3 segundos quando o token entra (ou o efeito chega até ele) e quando a vez dele começa lá dentro; depois fica parada. Com *Reduzir efeitos*, não pulsa. É só aviso: quem decide o dano é a mesa.
- **Passar personagem para outro jogador:** o mestre seleciona o personagem de um jogador e, em *Mais* > *Passar para outro jogador…*, escolhe outro jogador conectado. O personagem vai inteiro (ficha com magias e itens, invocados e efeitos que ele conjurou): o novo dono passa a ver a ficha e a controlar o personagem, e o antigo deixa de ver. Serve para quem volta à mesa com outro nome. Quem já tem personagem não pode receber outro.
- **Sussurro entre jogadores:** na barra de mensagem do log, o jogador pode escolher outro jogador (além de *Todos* e do mestre) e mandar um sussurro só para ele. Chega a quem escreveu, a quem recebe e ao mestre, que vê no log "Ana · sussurro para Bruno"; os outros jogadores não recebem. Só quem recebe ganha o aviso na tela.
- **Curar e usar itens de cura:** magia, recurso ou ataque com o efeito *Cura* (ou com nome de cura, como *Curar ferimentos*) agora rola **cura** em vez de dano: o botão com coração na ficha, o coração ao lado de *Rolar dano* no painel *Dados* ou a mira, como num ataque. Sem ninguém na mira, a cura vai para quem rolou. A linha da cura no log tem *Aplicar* em cada alvo: só o dono do alvo e o mestre aplicam, uma vez, e a vida sobe até o máximo (o app não decide sozinho quem recebe). No inventário, item com dado e efeito *Cura* (poção) ganha o botão *Usar*: rola a cura em quem o segura (ou em quem estiver na mira, para dar a poção a outro) e gasta uma unidade na hora, com *Desfazer* no aviso. Ao subir a vida, um brilho verde sobe pelo token junto com o "+N" (só o contorno com *Reduzir efeitos*); ao rolar, a bola de cura vai até o alvo, como os ataques. Rolagem secreta de jogador só o mestre aplica.
- **Mobília de taverna:** 11 objetos novos no painel *Objetos*: balcão (em peças que se emendam), banco comprido, banqueta, mesa comprida, mesa redonda, prateleira de garrafas, barril de chope com torneira, lareira de pedra, fogão da cozinha, bancada de cozinha e louça (canecas, pratos com comida, garrafas, talheres e moedas, arrumados para mesa redonda, mesa comprida ou balcão). A taverna do gerador passa a usar essa mobília: balcão de verdade com banquetas, mesas redondas com banquetas e, às vezes, mesa comprida com bancos, lareira com arandelas longe das portas, barril de chope perto do balcão, prateleira de garrafas na parede, fogão e bancada na cozinha, e louça sobre a maioria das mesas e parte do balcão. Tavernas já criadas não mudam.

### Alterado

- **Som do clima pelo relógio do céu:** o botão do som embaixo do relógio (por exemplo, *Chuva*) não some mais quando o som começa: fica aceso enquanto toca, e um clique desliga. Trocar o clima troca o som junto (chuva para neve passa ao som do vento; chuva para chuva forte continua sem recomeçar), e tirar o clima ou escolher um sem som (névoa, calor) desliga. Só mexe no som do clima: música, segundo ambiente ou outro ambiente escolhido no painel *Jogar* continuam tocando. O relógio e o painel *Jogar* mostram sempre o mesmo som.
- **Carregar uma sessão começa com o log vazio:** o arquivo de sessão não guarda mais as rolagens e mensagens do log. Ao carregar, a mesa volta inteira (personagens, vida, fichas, mobs, cenas, mapa), mas o log fica limpo e cada noite de jogo tem as próprias rolagens. Os dados 3D e os avisos também não repetem as rolagens da sessão anterior ao carregar. Arquivos salvos em versões anteriores continuam abrindo, e o log que eles trazem fica de fora.
- **Ping na cor do personagem:** o ping do jogador sai na cor do token do personagem dele (o mesmo que aparece no nome do ping; em combate, o que está na vez), para a mesa saber de longe quem pingou. O do mestre e o de quem ainda não tem personagem continuam com as cores de antes. Cores escuras clareiam e as ondas ganharam um contorno escuro, para o ping aparecer em qualquer chão.
- **Revelar e trancar o baú pelo menu:** no botão direito do baú no mapa, o mestre agora tem *Revelar aos jogadores* / *Esconder dos jogadores* e *Trancar* / *Destrancar*, sem precisar abrir a edição do baú. O nome, o desenho e o loot ficam como estavam. O baú invisível não mostra mais *Abrir* no menu (antes dava erro): primeiro revela.
- **Área de magia e efeito em posição livre:** a área (e o efeito fixado a partir dela) fica exatamente onde o mouse está, sem pular para a meia casa. Segurando **Shift**, ela prende na casa como antes (no hex, no centro ou num vértice). Efeitos salvos antes abrem no mesmo lugar.
- **Taverna gerada com janelas e luz de fora pela hora:** a taverna do gerador de cena deixa de ser cena fechada. O pátio segue a hora do dia (claro de dia, sol baixo e sombras no entardecer, escuro de noite, com as lanternas da porta). O prédio tem janelas nas paredes de fora do salão e dos cômodos, no meio das paredes retas, longe das portas e sem ficar atrás de balcão, prateleira, lareira, fogão ou cama. Dentro, o telhado invisível tira a sombra do sol e deixa a luz do dia um pouco mais baixa, o sol entra pelas janelas e, de noite, a luz de dentro vaza por elas para o pátio. Tavernas já criadas não mudam.
- **Taverna gerada com prédio e pátio:** a taverna do gerador de cena deixa de ocupar o mapa inteiro como uma caixa. O prédio fica na parte de trás, de um tamanho que acompanha o mapa, e na frente vem um pátio de verdade, até a moldura: grama com manchas, terreiro e caminho de terra batida saindo da porta, árvores nas bordas, às vezes poço e carroça, pilhas de barris e caixotes na parede de fora e lanternas na porta. O prédio sai por blocos, variando com a semente: salão, uma faixa no fundo com a cozinha (o balcão fica na frente da porta dela) e alas de quartos de um lado, dos dois ou de nenhum, com corredor nas largas; as alas podem avançar para o pátio (L e U), a faixa do fundo pode passar do salão (T) ou ficar mais estreita, e às vezes há varanda na porta. O salão tem tamanho máximo, para não virar um galpão no mapa grande: o espaço que sobra vira cômodos. As mesas ficam em grupos, e a luz de dentro ficou mais forte: cada casa fica perto do miolo de uma luz (arandelas nas paredes de corredores e quartos, candelabro nos cômodos grandes). Tavernas já criadas não mudam; a mesma semente dá outra taverna que na 2.18.

### Corrigido

- **Primeira água sem travar a tela:** com a página recém-aberta, a primeira cena com rio, lago ou mar (aberta, gerada ou pintada à mão) parava a tela por 3,5 a 8 segundos, e a ponte de pedra por mais uns 4. Agora a água e a ponte aparecem sem parar a tela (no notebook de teste, a pior parada caiu de ~4,4 s para ~0,6 s). Enquanto a água animada fica pronta, por alguns segundos, ela aparece em aquarela, como já acontecia. O desenho da água e da ponte não mudou.
- **Mapa travado ao abrir pela primeira vez:** na primeira abertura depois de instalar ou atualizar, o mestre podia ficar com o mapa parado por dezenas de segundos (o desenho de todos os objetos era preparado de uma vez, e a placa de vídeo parava de desenhar até terminar tudo). Agora os desenhos são preparados um por vez, e o mapa continua respondendo entre um e outro, com pequenos trancos de até alguns segundos no notebook de placa integrada nesse primeiro minuto. Nas aberturas seguintes nada muda (já era rápido).
- **Arrastar o mapa liso em tela grande:** em monitor grande (por exemplo 2560 × 1440), arrastar o mapa caía para 20–30 fps, com ou sem névoa e com ou sem cena. A cada passo do arraste o mapa refazia, para cada camada, uma imagem do tamanho da tela usada só para saber onde o mouse clica, até nas camadas que não recebem clique. Agora só as camadas clicáveis refazem essa imagem: o arraste fica em ~58–60 fps nessa tela, e o arraste rápido também melhora em telas menores.
- **Log de rolagens em outra janela no app do mestre:** no app do mestre, o botão de abrir o log numa janela própria abria uma janela vazia, e o log continuava no painel *Dados*. Agora a janela mostra o log, acompanha as rolagens novas e dá para arrastá-la para outro monitor, como no navegador.
- **Ficha de outro jogador com listas vazias:** o jogador que seleciona o personagem de outro jogador não vê mais as abas *Magias*, *Recursos*, *Ataques* e *Itens* dizendo que estão vazias (a ficha nunca vem para quem não é dono). No lugar, um aviso curto: só o dono e o mestre veem a ficha. Vida, atributos e condições continuam aparecendo como antes.
- **Relógio do jogo preso na noite:** na tela do mestre, o mapa podia ficar parado na hora em que se girava o relógio do céu (por exemplo, de noite para sempre), mesmo com a hora do jogo andando no painel *Relógio*. Acontecia quando o giro não terminava direito: começar com o botão direito do mouse, fechar o relógio com Esc no meio do giro ou trocar de janela segurando o botão. Agora só o botão esquerdo gira, e fechar o relógio ou perder o ponteiro termina o giro: o mapa volta a seguir a hora do jogo.
- **Setas movendo o token sem querer:** com um token escolhido, as setas do teclado andam uma casa (no hex, uma direção vai reta e a outra alterna entre as duas diagonais). Mas, com o foco na borda entre a coluna e o mapa, numa aba, num controle deslizante ou num menu, a seta mexia nessa peça e andava o token junto. Agora a seta fica só com a peça que está com o foco; com o foco no mapa, continua andando o token.
- **Engasgo a cada ação numa cena pesada:** cada clique na mesa (rolar, aplicar dano ou cura, mexer na vida) fazia a tela engasgar por 1 a 3 quadros, e uma rajada (várias curas aplicadas juntas, vários jogadores agindo ao mesmo tempo) virava um engasgo visível. As ações que chegam juntas agora atualizam a tela uma vez só, e os painéis (*Dados*, listas de inimigos e NPCs, cabeçalho, divisores das colunas) só se redesenham quando muda o que mostram. No notebook de teste, aplicar 16 curas juntas caiu de quadros de ~117 ms para ~33 ms, e as rolagens de ataque ficaram em 60 fps. Duas mudanças de vida no mesmo token no mesmo instante mostram um número só, com a soma.
- **Zoom indo e voltando:** ao aproximar ou afastar com a rodinha do mouse ou com o touchpad, o mapa às vezes voltava um ou mais passos e pulava de novo para a frente, e um passo de aproximar podia acabar afastando. Acontecia mais em computadores mais lentos e no app do mestre, em qualquer cena. Agora cada passo segue do anterior e o zoom anda liso nos dois sentidos.

## [2.18.1] - 2026-12-17

### Corrigido

- **Árvores e objetos piscando ao dar zoom ou arrastar o mapa:** em mapas com muitos objetos (floresta, campo, clareira, campo com rio), ao dar zoom ou arrastar, as árvores e os outros objetos sumiam um instante e voltavam aos poucos, junto com as sombras deles. Acontecia quando a quantidade de objetos na tela passava de um certo ponto e o app trocava a nitidez guardada das formas. Agora o objeto continua desenhado com a forma de antes até a nova ficar pronta, e nada pisca.

## [2.18.0] - 2026-12-16

### Adicionado

- **Tutoriais guiados:** o botão *Tutoriais*, ao lado da engrenagem no topo, abre trilhas curtas. Cada passo escurece a tela em volta do lugar certo, explica numa caixa ao lado e espera você fazer a ação; dá para pular o passo ou sair a qualquer hora. A primeira trilha, *Montar a primeira cena* (mestre, uns 4 minutos), ensina os modos *Preparar* e *Jogar*, as cenas, o mapa, as paredes, o bestiário e o *Pôr mob aqui* numa cena de exemplo, "Tutorial", que some no fim (os jogadores conectados também a veem enquanto isso). Não começa em combate. *Conduzir um combate* (iniciativa, menu do token, dano, turnos) e *Construir o mapa* (terreno, porta, objeto, tocha, menu do chão e o martelo do *Jogar*) também usam a cena de exemplo; a de combate já vem com 2 goblins e um aliado "Herói", que somem no fim, e sair no meio encerra o combate de exemplo. Outras três trilhas do mestre, de 1 minuto cada, não mexem na mesa: *Achar qualquer coisa* (a busca), *Chamar os jogadores* (o link de convite) e *Salvar e continuar outro dia* (o arquivo de sessão). O jogador tem as suas: *Criar o personagem* (criar, a ficha e pôr no mapa), *Mover, medir e rolar* (andar, régua, ping e dados) e *Na sua vez* (iniciativa, as ações da vez e *Passar a vez*, só explicando). No celular, cada passo abre a aba de baixo certa. Na primeira vez, um aviso no canto do mapa oferece o tutorial; o cartão *Preparar a mesa* ganhou o link *Fazer o tutorial*, e a busca (Ctrl+K) acha "Tutoriais".
- **Busca de ações (Ctrl+K):** **Ctrl+K** ou a lupa na barra do topo abrem uma caixa de busca. Digite o que quer fazer ("moldura", "próximo turno", "pausar", "dano", "som") e Enter executa. Ela acha ferramentas do mapa, comandos do combate e do token escolhido, hora do jogo, as preferências deste aparelho (com o estado, ligado ou desligado) e os painéis: escolher um painel abre a aba dele e leva até lá. Cada resultado mostra o atalho de teclado, quando tem. Mestre e jogador veem só o que podem usar agora. Pelo nome, ela também acha combatentes ("ogro" escolhe o Ogro e leva a câmera até ele) e, para o mestre, cenas para abrir, tabelas para rolar, efeitos sonoros, ambientes e climas ("chuva").
- **Menu do botão direito no chão e nos objetos:** o botão direito (no celular, tocar e segurar) abre um menu também fora dos tokens.
  - **No chão:** *Ping aqui* para todos. O mestre também tem *Levar o grupo para cá*, *Pôr mob aqui* (o Bestiário abre e os mobs entram nessa casa, em volta dela), *Pôr tocha aqui* e *Pôr baú aqui*.
  - **Na porta:** abrir ou fechar; o mestre também tranca, torna secreta e apaga.
  - **No resto, as ações de cada peça:** a janela abre ou fecha a persiana; o baú abre, edita e apaga; a tocha se apaga; o objeto gira 90°, varia o desenho, abre na ferramenta *Objetos* ou se apaga.
- **Relógio do céu no canto do mapa:** um medalhão mostra a hora do dia, o céu e o clima da cena. O mestre clica nele e abre um relógio: arraste o sol ou a lua no mostrador para mudar a hora (ou role o mouse sobre ele: 15 min por vez, com Shift uma hora), escolha o clima no anel em volta (rolar o mouse no anel muda a intensidade; clicar de novo no clima escolhido para o clima) e, de noite, troque entre lua cheia e sem lua. O clima inteiro também se ajusta ali: o vento no arco de baixo (arraste a gota), a intensidade nas contas embaixo da hora (clique ou arraste), a cena fechada no botão da porta e, quando o clima tem som, um botão que toca o ambiente dele. A dica do medalhão mostra o vento e, para o mestre, quem está sem visão no escuro. O relógio fecha com Esc, com um clique no miolo ou com um clique no chão vazio; arrastar o mapa e mexer nos painéis não o fecham. A luz do mapa acompanha a hora aos poucos: manhã com sombras compridas, meio-dia com sombras curtas, entardecer dourado. Com *A luz do clima acompanha a hora* ligada, girar o relógio também anda a hora do jogo. O jogador vê o medalhão, só para olhar.
- **Efeito de ataque de um token no outro:** o botão de mira (ao lado de *Ataque* no painel *Dados* e nos ataques da ficha) liga a mira; clique nos tokens do mapa para escolher até 8 alvos, que ficam marcados com um anel dourado só na sua tela. Ao rolar ataque ou dano, o efeito sai de quem ataca até cada alvo: golpe de espada, estocada ou pancada encostado; machadinha, flecha ou pedra de longe; bola de fogo, raio, feixe ou onda para as magias, na cor do tipo de dano (os 13 tipos do 5e e cura). O tipo sai do campo novo *Efeito* do ataque, da arma do inventário, da magia e dos ataques do bestiário; vazio, o app adivinha pelo nome e o campo mostra o palpite ("Pelo nome: Fogo"). O ataque termina num impacto que não diz se acertou: na linha do log aparecem os alvos e os botões **Acertou** e **Errou** (para quem rolou e para o mestre), e o alvo treme ou desvia. Rolar o dano no mesmo alvo já marca *Acertou*. Com névoa ou mob escondido, cada um vê só a parte que enxerga. **Ataque em área:** com a mira ligada, clique dentro de uma área do mapa (esfera, cilindro, cone, linha ou cubo) para mirar nela (contorno dourado); ao rolar, o efeito sai de quem conjurou até a área e um clarão do elemento cobre a forma dela; os tokens na mira levam o estouro do dano. A mira limpa sozinha quando o turno passa. Com *Reduzir efeitos*, só uma linha e um anel parados.
- **Efeito no chão avisa e rola o dano:** ao fixar ou transformar um efeito (ou no botão de chama do painel *Efeitos no mapa*), dá para pôr um *Dano por turno*, como `2d6` de fogo. Em combate, quem começa o turno dentro da área ou entra nela (na própria vez ou empurrado na vez de outro; uma vez por turno em cada efeito) gera um aviso no painel *Iniciativa*: **Rolar e aplicar** rola o dano, escreve no log e tira da vida, com *Metade* ou um valor digitado no lugar; **Ignorar** dispensa. O mestre vê os avisos de todos; o jogador, só os dos próprios personagens. O app só lembra: quem decide se a criatura toma o dano é a mesa.

- **Token ganha peso ao ser movido:** ao pegar um token para arrastar, ele sobe um pouco, cresce de leve, inclina para o lado em que a mão vai e ganha uma sombra macia embaixo, que vai junto. Ao largar, ele desce na casa, dá um quique pequeno e o chão reage: poeira na terra, na grama, na areia e na neve, ondas e gotas na água; no piso, na ponte e na pedra, nada. Quem não arrastou (os outros jogadores, ou quem move pelas setas e pelo painel) vê o token subir, deslizar até a casa nova e pousar do mesmo jeito, em vez de saltar; a sombra pela luz, a aura e a luz da tocha passam para a casa nova quando ele pousa. Com *Reduzir efeitos*, fica como antes.

- **Objetos novos, na água e restos de batalha:** no painel *Objetos* entraram barco a remo, barco com vela, destroços, esqueleto, espada caída, machado caído, lança caída, escudo caído, flechas cravadas e mancha de sangue. Barcos e destroços postos na água balançam devagar e fazem espuma em volta; em terra ficam parados. Cada um varia pela semente (pose do esqueleto, cor do escudo, vela aberta ou enrolada, quantas flechas). Sem a placa de vídeo (WebGL 2), aparecem como uma marca simples.
- **Objetos novos, de acampamento e masmorra:** fogueira apagada, carroça tombada, barril quebrado, caixote quebrado, cerca de madeira, placa de caminho, saco de dormir, correntes, gaiola, pilha de moedas, jarros e tapeçaria rasgada. Os altos (placa, cerca, gaiola, jarros, moedas e o mastro do barco com vela) aparecem um pouco de lado, em pé, em qualquer giro, e a sombra deles sai do pé.
- **Editar magias e ataques da ficha:** o lápis ao lado de cada magia e de cada ataque abre o formulário já preenchido para trocar nome, círculo, acerto, dano, nota e *Efeito*. Antes só dava para criar e apagar. A arma empunhada continua sendo editada pela aba *Itens*. O campo *Efeito* (o que aparece no mapa com a mira) agora tem o nome à vista também na magia.
- **Gerar cena (masmorra, caverna, taverna, floresta, clareira, campo, campo com rio, costa e mar), ainda travado nesta versão (em teste):** o botão de varinha no fim da barra do *Construir* (ou "Gerar cena" na busca, Ctrl+K) abre uma janela para tirar uma cena pronta para jogar. Escolha o tamanho (30 × 20, 45 × 30 ou 60 × 40 casas), quantas salas, quantas decorações e por onde se entra (uma escada que sobe, um corredor que sai pela borda do mapa, ou nenhuma entrada); a prévia aparece na hora e *Variar* sorteia outra. *Criar cena* faz uma cena nova, já aberta e enquadrada: salas e corredores com paredes, portas, piso de laje, arandelas acesas nas salas e nos corredores, pilares, altar ou estátua, gaiola, ossos, entulho, correntes e tapeçarias, com um salão grande livre para o combate. Depois ela se edita como qualquer cena; apagar a cena desfaz. Em combate, a cena é criada sem trocar a cena aberta. A *Caverna* faz salões de contorno torto ligados por passagens que serpenteiam, paredes de rocha que cortam os cantos em diagonal (sem degraus de casa), chão de pedra em manchas de divisa macia e poças de borda curva, rocha em patamares por trás das paredes, uma fogueira na área de luta (e outra num salão afastado) e tochas de vara até nenhum canto ficar no escuro, e cogumelos junto da água, pedras e entulho junto das paredes, ossos, esqueleto e fogueira apagada, em grupos; escolha quantos salões, quanta água, quantas decorações e a entrada (uma escada de mão para um buraco no teto, a boca da caverna na borda do mapa, ou nenhuma). A *Taverna* faz um prédio de madeira com um salão de tábuas (mesas soltas com barris de assento, balcão de caixotes com prateleira atrás, lareira, tapetes e um espaço livre para a briga), cozinha, depósito e quartos com cama, um quintal de terra batida na frente até a borda do mapa, com a porta da frente dando para ele, e luz em tudo (lareira, fogão, velas em parte das mesas, arandelas nas paredes do salão e candelabros no meio, ou braseiros de pé no salão grande, lamparinas nos cômodos, lanternas no quintal); escolha quantos cômodos, quanta mobília e quanta bagunça (louça e moedas pelo chão e, no máximo, restos de briga: barris e caixotes quebrados, sangue, espada e machado caídos perto da área de luta). A *Floresta* faz grama e grama seca em manchas de borda torta, uma trilha de terra batida que atravessa o mapa serpenteando (duas que se cruzam no grande), mata em grupos de árvores, pinheiros e arbustos, uma clareira na trilha para a luta, troncos, tocos, cogumelos, capim alto, flores e pedras em grupos, e morros baixos aqui e ali; escolha quantas árvores e quantas decorações. A *Clareira* faz um campo aberto e redondo, de borda torta, no meio de mata fechada, com uma fogueira acesa num chão de terra batida, troncos para sentar em volta e sacos de dormir, uma ou duas trilhas chegando de lados diferentes, flores, capim alto e pedras no aberto; escolha o tamanho da clareira, quantas árvores e quantas decorações. O *Campo* faz grama aberta com manchas de grama seca, uma estrada de terra batida de borda a borda (e um caminho que sai dela no mapa médio e no grande, com uma placa no cruzamento), uma carroça na beira da estrada, um trecho de cerca de madeira acompanhando a estrada (com uma passagem), bosquetes de árvores longe da estrada, pedras e pedregulhos em grupos, capim alto, flores e arbustos, e morros baixos; escolha quantas árvores, quantas pedras e quantas decorações. O *Campo com rio* faz o campo cortado por um rio que serpenteia de uma borda à outra, com margem torta, água rasa na beira e funda no meio (no rio normal e no largo), correnteza correndo no sentido do rio, uma ponte de tábuas (de pedra no rio largo) por onde a estrada de terra batida cruza, árvores mais cerradas ao longo das margens, capim alto e troncos na beira, pedras na água rasa, um barco a remo encostado (no mapa médio e no grande), uma carroça na estrada e morros baixos longe da água; escolha a largura do rio, quantas árvores e quantas decorações. A *Costa* faz terra com grama, uma faixa de areia e o mar num dos lados compridos até a borda do mapa, com trechos de costa de pedra um degrau acima onde o mar arrebenta, um píer de tábuas saindo da praia com um barco a remo ao lado e uma trilha de terra batida chegando nele, um barco a vela ao largo e outro puxado para a areia (no mapa médio e no grande), destroços, caixotes, barris e tábuas na areia, pedregulhos no mar e na beira, e árvores só na terra, longe da areia; escolha quanto mar, quantas rochas e quantas decorações. O *Mar* faz mar aberto até a borda do mapa com uma ilha alongada perto do meio (praia em volta, grama com palmeiras e arbustos no miolo, um outeiro suave) onde fica a área de luta, ilhotas de areia em volta, recifes de pedra no mar, barcos a remo encostados na ilha, barcos a vela ao largo e destroços na água e na areia; escolha quantas ilhas, quantas rochas e quantos barcos e destroços.

### Alterado

- **Logo novo:** sai o d20 e entra um escudo em contorno que sobe e vira a cabeça de um dragão, com um J dentro. Aparece no cabeçalho, no celular, na janela do log, no *Sobre*, na aba do navegador e no ícone do app do mestre (e na tela de abertura do `.exe`). Na tela de entrada, o escudo vem num selo com "Jamal's Tabletop" em volta.
- **Hora do jogo e a luz:** com *A luz do clima acompanha a hora* ligada, o dia agora começa às 7h (antes, 6h); o amanhecer vai das 5h às 7h. Cada cena guarda a hora do dia e se a noite tem lua (luar) ou não; arquivos de sessão antigos abrem com a hora da luz que tinham (dia: 15h30; entardecer: 18h30; noite e luar: 22h). A escolha de luz (dia, entardecer, noite, luar) virou a hora do relógio do céu.
- **O painel *Clima* saiu:** tudo o que ele fazia está no relógio do céu, no canto do mapa (clima, intensidade, vento, cena fechada e o botão que toca o som do clima); o lembrete de quem está sem visão no escuro foi para a dica do medalhão. Na busca (Ctrl+K), *Hora do dia e clima* abre o relógio.
- ***Enquadrar o mapa inteiro* numa cena sem imagem de fundo:** com moldura (grid quadrado), o botão enquadra a moldura inteira no centro da tela; antes voltava para o canto, no zoom 1. Com imagem de fundo, nada muda.

- **Painel *Construir* abre sem travar:** as amostras de *Terreno*, *Piso*, *Ponte* e *Escada* e os ícones de *Objetos* e *Tochas* são preparados em segundo plano logo depois de o mestre entrar, e ficam guardados no navegador (no app do mestre, na pasta dele) até a próxima versão. No notebook de teste, abrir *Tochas* pela primeira vez travava a tela por ~11 segundos e *Objetos* por ~2 segundos; agora os dois abrem em menos de um décimo de segundo, já com o desenho certo. Trocar a cor das tochas também deixou de travar. Só a primeira entrada depois de instalar ou atualizar faz esse preparo (cerca de 10 segundos, em que o mapa pode parar um instante enquanto a placa de vídeo trabalha).

- **Lago e rio em pedra e em cena fechada:** cercados de pedra, pedra clara ou relevo alto, lago e rio ganham margem de pedra, baixa e cinza, em vez do barranco de terra (na grama, terra e areia, a margem fica como era). Em cena fechada (masmorra, caverna), a água do lago e do rio fica quase preta, sem o brilho do sol; o mar não muda.
- **Píer só de tábuas, cais só de laje:** no *Piso*, as tábuas pintadas sobre a água continuam virando píer (com estacas) e a laje de pedra vira cais (com a face de pedra). Ladrilho, mosaico e tapete não vão mais sobre a água: a pintura para na margem, e o painel avisa. Mapas salvos com esses pisos sobre a água abrem como estavam, sem a borda de cais.
- **Objetos do mapa com mais acabamento:** barris, caixotes, carroças, mesas e os outros objetos ganharam sombra nos cantos onde uma peça encosta na outra, brilho na aresta, uma sombra leve no chão em volta do pé e textura de verdade na madeira, no ferro (com ferrugem) e no barro. De perto ficaram mais nítidos (o desenho de cada objeto é preparado com o dobro de detalhe). O mapa continua leve: no notebook de teste, o fps não mudou. A cor e o tamanho de cada objeto continuam os mesmos.
- **Menos botões na tela:** *Câmera segue a vez* e *Reduzir efeitos* saíram da barra do mapa e *Animar rolagens* saiu do painel *Dados*. Os três ficam em Configurações → *Este dispositivo*. A regra de rolagem dos jogadores fora de combate se muda só em Configurações → *Mesa*. O painel *Dados* do mestre mostra uma linha discreta quando a regra não é *Livres*. No relógio da aventura, os botões viraram *Passar 1 h* e *Passar 8 h*: os antigos *Descanso curto* e *Descanso longo* só passavam a hora, sem descansar ninguém. O *Sair* da barra do topo foi para o menu que abre ao clicar no seu nome, junto com *Sobre*.
- **Modos Preparar e Jogar (mestre):** um seletor no topo troca a coluna da esquerda.
  - **Jogar:** *Combate* (iniciativa, mobs, NPCs, aliados, efeitos) e *Cena* (hora do jogo, clima, som, mostrar para a mesa, tabelas e quem está na sessão).
  - **Preparar:** *Cenas e mapa* (cenas, construir e mapa), *Bestiário* e *Mesa* (tabelas, diário, sessão e convite).
  - **Ir a um painel:** a busca Ctrl+K e o cartão *Preparar a mesa* trocam o modo sozinhos, e a tecla de uma ferramenta de construir vai para o *Preparar*. A busca também tem *Ir para o modo Preparar* e *Ir para o modo Jogar*.
  - **Vez nova:** com o mestre no Preparar, um ponto no *Jogar* avisa.
  - **Para lembrar:** este navegador guarda o modo e a aba aberta de cada um. Para os jogadores nada muda.
- **Um relógio só (mestre):** a hora do jogo sempre existe e é a mesma do relógio do céu e da luz de todas as cenas. Girar o relógio do céu, *Passar 1 h*, *Passar 8 h* e viagem mudam a mesma hora; trocar de cena mantém a hora.
  - Saíram *Ligar/Desligar* e a caixa *A luz do clima acompanha a hora*. Entrou *Mostrar dia e hora para a mesa*, que decide se a hora aparece no topo.
  - *Limpar campo* tira o clima e a lua, mas a cena fica na hora do jogo.
  - **Cena fechada:** caverna, masmorra. O botão da porta no relógio do céu (ou *Cena fechada* na busca Ctrl+K) deixa a cena escura como de noite sem lua, a qualquer hora, enquanto a hora do jogo segue andando. O medalhão mostra uma porta; clicar na porta do relógio de novo reabre a cena.
  - **Arquivo de sessão antigo:** sem hora do jogo, ela começa no dia 1, na hora da cena ativa, sem aparecer no topo; com a hora ligada, ela vale para a luz e continua no topo.
- **Construir virou uma barra no mapa (mestre):** os ícones das 10 ferramentas e da Moldura ficam numa barra vertical colada na borda esquerda do mapa, e as opções da ferramenta escolhida numa placa ao lado, perto de onde se constrói. O painel *Construir* saiu da coluna.
  - **No Preparar:** a barra fica sempre à vista.
  - **No Jogar:** fica recolhida no botão *Construir* (martelo) da barra do mapa. A tecla de uma ferramenta e a busca Ctrl+K a abrem sem trocar de modo; o martelo recolhe e volta a Mover.
- **Listas mais limpas:** na iniciativa e nos painéis *Mobs*, *NPCs*, *Efeitos no mapa*, *Cenas* e *Tabelas*, os ícones de cada linha (rolar de novo, ordem, ocultar, remover, renomear…) só aparecem com o mouse em cima, com a linha escolhida ou pelo teclado. No celular e no tablet continuam sempre à vista.
- **Moldura no painel *Construir*:** a *Moldura da cena* saiu do painel *Mapa* e virou o ladrilho *Moldura* no *Construir*, ao lado de *Escada*. As opções abrem logo abaixo, como nas outras ferramentas, e o mapa continua em *Mover* para você arrastar e conferir a moldura.
- **Moldura sem caixa de marcar:** a caixa *Usar moldura* saiu. Escolher um desenho na lista liga a moldura (ajustada à imagem, se houver); *Sem moldura*, o primeiro da lista, desliga.
- **Terrenos de água juntos e só no pincel:** no *Terreno*, água, água funda e mar ficam juntos no fim da lista. O mar agora também é só no pincel, como as outras águas (antes tinha retângulo).

### Corrigido

- **Sombra das tochas lisa:** a sombra que árvores, objetos e tokens fazem na luz de uma tocha saía com a borda em dente de serra e pontilhada (de perto, até o topo do objeto ficava salpicado). Agora a borda sai macia, como a sombra do sol. No notebook de teste, o fps não mudou.
- **Menu do token perto da borda de baixo:** com o botão direito num token perto do pé da tela, o menu saía da tela; agora ele abre para cima.
- **Botão direito não age mais como clique:** em porta, baú e chão vazio, o botão direito abria a porta, abria o baú para a mesa toda ou tirava a seleção do token. Agora ele só abre o menu.
- **Amostras e ícones do painel *Construir* sem o desenho antigo:** em *Terreno*, *Piso*, *Ponte*, *Escada*, *Tochas* e *Objetos*, enquanto a placa de vídeo prepara o desenho, aparece um espaço vazio em vez do desenho antigo trocando pelo novo. A amostra da *Escada* (e qualquer outra que demorasse mais de 8 segundos) ficava no desenho antigo para sempre, até fechar e abrir o painel; agora espera até ficar pronta. Sem a placa de vídeo, continuam os desenhos de antes.
- **Prévia da tocha igual à tocha posta:** ao escolher *Fogueira*, *Lanterna*, *Velas*, *Candelabro*, *Lamparina* ou *Orbe*, a tocha meio transparente que segue o mouse mostrava outro modelo (um braseiro, uma tocha fincada ou uma de ferro), embora o clique pusesse o certo. Agora a prévia é o mesmo desenho do painel, na cor escolhida e no tamanho da tocha posta.
- **Ligar a moldura da cena não trava mais:** na primeira vez, a tela parava uns 4 s no notebook enquanto a placa de vídeo preparava o desenho da moldura. Agora ele é preparado logo que o mestre abre o mapa, e ligar a moldura é imediato.
- **Rolar dados, falar no chat e mexer no vento travavam o mapa:** cada mudança no jogo redesenhava o mapa e os painéis inteiros, mesmo quando não mudava nada neles. Agora só redesenha o que mudou. Numa cena pesada, no notebook de teste, cada mensagem no chat passou de ~29 ms para ~5 ms, cada rolagem de ~40 ms para ~8 ms e cada passo do vento de ~27 ms para ~14 ms.
- **Arrastar o mapa de perto, à noite com chuva e tochas, derrubava o fps:** a sombra que objetos e tokens fazem na luz das tochas era calculada quatro vezes por pixel, e a chuva era redesenhada em resolução cheia a cada quadro do arraste. Agora a sombra de cada tocha é calculada uma vez, e durante o arraste e o zoom a chuva sai em meia resolução (volta nítida ao soltar). O desenho parado é o mesmo.
- **Girar a hora no relógio do céu engasgava e baixava a resolução do mapa:** a hora ia para o servidor a cada 120 ms e cada passo redesenhava o chão inteiro, com a troca suave da luz sempre ligada e a sombra do relevo refeita no meio do giro. Agora o mapa de quem gira segue a hora na própria tela, o servidor recebe a hora a cada meio segundo e ao soltar, passos pequenos trocam a luz na hora e a sombra do relevo espera soltar. Numa cena pesada, no notebook de teste, o giro foi de ~30 para 60 fps, sem a resolução cair.
- **Magia ou ataque sem acerto não rolava no painel *Dados*:** escolher em *Magias* (ou *Ataques*) um truque só com dano, como *Raio de fogo* 1d10, só preenchia o campo de dano embaixo, sem rolar nada. Agora rola o dano direto, com o nome no log e o efeito na mira; com acerto, continua rolando o d20 primeiro. O acerto nunca foi obrigatório: magia de salvaguarda, como *Bola de Fogo*, tem só dano.

## [2.17.0] - 2026-12-02

### Adicionado

- **Qual placa de vídeo desenha o mapa:** o medidor de fps mostra o nome da placa (passe o mouse para o nome completo). Num PC com placa dedicada, se aparecer a integrada do processador, o README explica como trocar no Windows.
- **Botão Píer:** o painel *Ponte* ganhou o botão *Píer*, que abre o *Piso* já em tábuas e no modo retângulo. Píer é piso de tábuas pintado sobre a água (as estacas e a sombra aparecem sozinhas); antes não havia como descobrir isso pela tela. O *Piso* com tábuas também lembra disso na dica.
- **Teste de desempenho do mapa:** em *Configurações → Este dispositivo*, o mestre roda um teste de cerca de dois minutos (água animando e arrastar o mapa em zoom alto, numa cena de teste que some no fim) e copia o relatório para mandar a quem desenvolve. Ajuda a achar o que deixa o mapa lento em cada computador.

### Alterado

- **Terreno mais bonito e mais leve:** a borda entre terrenos deixou de ser um recorte com faixa escura: a grama e as pedras avançam em tufos sobre a areia e a terra, a areia entra nas juntas das lajes, e o terreno mais alto faz uma sombra curta no mais baixo (mais comprida no entardecer). Manchas grandes de cor (grama secando, musgo na pedra) quebram a repetição da textura, o relevo fino pega mais luz, e perto da água a areia e a terra ficam molhadas, com uma linha de algas e conchas na praia. A qualidade do mapa muda o terreno: *Leve* tira o relevo e as sombras, *Nítida* mostra mais detalhe e brilhos de cristal na areia, na pedra e na neve. O desenho do terreno ficou mais barato para a placa de vídeo (no notebook de teste, de ~20 para ~8 ms por desenho completo).
- **Arrastar e dar zoom mais lisos em placa de vídeo fraca:** na qualidade *Automática* (e na *Leve*), enquanto o mapa é arrastado ou o zoom anda, o chão é redesenhado com menos pixels e fica nítido ao soltar. Antes, cada redesenho no meio do gesto travava a placa integrada por até um terço de segundo. Na *Nítida* nada muda. O desenho leve do gesto usa um canto da imagem do mapa em vez de mudar o tamanho dela, o que deixava o começo e o fim de cada zoom mais lentos.
- **Mapa com menos memória e menos trabalho do processador:** o chão, a luz, a névoa, o clima e os efeitos passam da placa de vídeo para a tela direto, juntos em poucos blocos, em vez de cada um ser copiado para uma imagem à parte. No notebook de teste, as telas do mapa caíram de ~244 para ~118 MB (a memória do mapa como um todo, de ~340 para ~270 MB) e o processador gasta cerca de metade por desenho. A aparência não muda.
- **Névoa e chuva mais leves para a placa de vídeo:** a fumaça da névoa de guerra e o molhado/neve no chão são desenhados com metade dos pixels e ampliados (são macios; a diferença não aparece). Na placa integrada, a névoa era a parte mais cara do mapa. O mesmo vale para a névoa por cima das copas das árvores (o que some no nunca visto e escurece no explorado).
- **Luz das tochas mais leve para a placa de vídeo:** a sombra de objetos e tokens pela luz de uma tocha (ou de um efeito que acende luz) só é calculada quando há algum objeto ou token ao alcance dela; antes era calculada em toda a área iluminada, mesmo vazia. A imagem não muda.
- **App do mestre usa a placa de vídeo dedicada:** num PC com duas placas (a integrada do processador e uma dedicada), o app pede a dedicada; antes o mapa podia ser desenhado na integrada, bem mais lenta.
- **Pintar relevo sem derrubar o fps:** arrastar o pincel de relevo redesenhava a tela inteira do mapa a cada passo do mouse, e cada pedaço de relevo pronto refazia o terreno todo. Agora só a camada do relevo (e as pontes e escadas, que assentam nele) é refeita. No notebook de teste, o fps enquanto se pinta foi de ~30 (com trancos de até um quarto de segundo) para 60.
- **Pintar terreno e piso sem derrubar o fps:** arrastar o pincel de terreno ou de piso redesenhava a tela inteira do mapa a cada passo do mouse. Agora só o chão é redesenhado; o pincel de piso não refaz mais o terreno, e o de terreno refaz só o pedaço do mapa em volta do pincel.
- **Teste de desempenho:** mede também pintar relevo, terreno e piso arrastando o mouse.
- **Andar com o mapa pelo W A S D mais leve:** segurar W, A, S ou D anda com o mapa como o arraste (só a imagem anda, o mapa é redesenhado com folga e fica nítido ao soltar a tecla). Antes o mapa inteiro era redesenhado a cada quadro e o fps caía bem mais que arrastando com o mouse (na placa integrada, de ~25 para ~56 quadros por segundo).
- **Animações continuam ao arrastar e dar zoom:** arrastando com o mouse, segurando W, A, S ou D ou girando a rodinha, a água, as tochas, o vento nas plantas, a névoa e o clima continuam se mexendo (no desenho mais leve do gesto, que fica nítido ao soltar ou ao parar o zoom). Antes tudo parava enquanto o mapa andava ou o zoom mudava e voltava de repente.
- **Ponteiro do mouse por ferramenta:** com *Mover*, o ponteiro é a mãozinha (fechada enquanto se arrasta o mapa); pincéis, régua, área, ponte, escada e paredes usam a mira em cruz. Três ponteiros próprios, no estilo do app: retângulo (terreno, piso e névoa no modo retângulo, com um quadradinho), pôr no mapa (objetos, baús, tochas e token sendo posto, com um +) e ping (com uma exclamação). Ao tirar o mouse de cima de um token ou objeto, ou ao trocar de ferramenta com ele em cima, volta o ponteiro da ferramenta. Objetos, baús e tochas em construção mostram a mãozinha de arrastar.
- **Prévia de verdade ao pôr ponte e escada:** enquanto se arrasta uma ponte ou se desenha uma escada, ela aparece como vai ficar (tábuas, pedra, madeira, sombra), meio transparente, com o contorno tracejado por cima. Antes era só um retângulo de cor chapada. Sem a placa de vídeo, continua o retângulo.
- **Mirar a área antes de pôr:** com a ferramenta *Área*, a forma escolhida segue o mouse no tamanho escolhido, clara e tracejada, e só quem mira vê. Com um token escolhido, cone, linha e cubo saem da borda dele e apontam para o mouse: dá para ver se a magia pega alguém sem mostrar à mesa. Sem token, **Q** e **E** (ou **Shift** + roda do mouse) giram de 15 em 15°; com a *Área* aberta, Q e E deixam de trocar de ferramenta (V ou Esc saem). O clique põe a área como a prévia mostrava, e o resto continua igual (arrastar gira, *Fixar* vira efeito).
- **Ver onde o objeto, o baú e a tocha vão cair:** com *Objetos* (modo pôr), *Baús* ou *Tochas*, a peça escolhida segue o mouse meio transparente, no lugar onde o clique vai pô-la (o baú na casa; com Shift, o objeto no centro da casa). O objeto da prévia é exatamente o que o clique põe (a mesma variação); o próximo vem com outra.
- **Amostras do painel *Construir* iguais ao mapa:** em *Terreno*, *Piso*, *Ponte* e *Escada*, cada amostra é um pedaço do desenho de verdade (grama com folhas, pedra em lajes, areia, neve, tábuas, mosaico, o tapete com barra e medalhão, a ponte sobre a água, a escada com degraus). Antes, o terreno usava uma aquarela antiga que às vezes nem lembrava o que se pintava (a areia saía escura) e piso, ponte e escada eram uma cor chapada. Água e mar mostram a cor da água, sem o brilho animado. Sem a placa de vídeo, ficam as amostras de antes.
- **Objetos pequenos entram menores:** cogumelos, flores, ossos, pedrinhas e capim alto já entram no mapa num tamanho mais natural (os cogumelos em 60%), ao pôr um a um e com o pincel *Espalhar*. A prévia que segue o mouse mostra o tamanho certo. Os objetos já postos não mudam, e o tamanho continua ajustável pelas alças ou pela barra.

### Corrigido

- **Sombra do relevo em faixas por cima de pontes e escadas:** a sombra que o morro ou a cratera fazem no chão caía também na ponte e na escada que passam acima dele (no entardecer, uma faixa escura atravessando as tábuas). Agora a sombra do relevo é calculada na altura do tabuleiro e do degrau: só escurece onde o relevo tapa o sol deles de verdade.
- **Escada de lado na encosta do morro:** a escada que contorna um morro suave ganhava uma faixa de terra escura comendo a madeira do lado de cima, e lateral de madeira e sombra do lado de baixo mesmo quase rente ao chão. Agora o lado de cima tem só um rebordo estreito e claro (e nenhum onde o desnível é pequeno), e a lateral e a sombra só aparecem onde a escada passa acima do chão de fato. No penhasco de rocha nada muda.
- **Degraus que se leem como degraus na encosta suave:** subindo um morro suave, a escada esticava os degraus até quase uma casa de fundo cada, e o espelho virava uma risca fina (parecia uma passarela listrada). Agora ela sobe em grupos de uns três degraus curtos, com um patamar entre um grupo e outro, cada grupo onde o chão sobe. No penhasco e na subida curta, os degraus continuam como antes.
- **Ícones de *Objetos* sem "recarregar":** ao abrir o painel pela primeira vez, os ícones apareciam no desenho antigo e trocavam pelo novo um instante depois. Agora o mestre prepara o desenho dos objetos logo que o mapa abre, e um ícone que ainda não ficou pronto aparece vazio por um instante, sem o desenho antigo. Sem a placa de vídeo, continuam os ícones de antes.
- **Texto saindo do painel *Som*:** o título "Efeitos (tocam uma vez para todos)" passava da borda da coluna (e fazia a coluna rolar de lado) com ela estreita. Agora é "Efeitos (para todos)", e passar o mouse no título explica que cada botão toca o efeito uma vez para toda a mesa. O botão "Golpe de espada", que saía cortado, virou "Espadada" (em espanhol, "Espadazo").

## [2.16.0] - 2026-12-01

### Adicionado

- **Medidor de fps:** em *Configurações → Mostrar fps*, cada um vê no canto do mapa quantos quadros por segundo a tela desenha, o quadro mais demorado e quanto leva o desenho do chão.
- **Resolução automática do mapa:** em computador que não aguenta (placa de vídeo integrada), o mapa passa a desenhar com menos pixels enquanto anima (até 60%), um degrau por vez, e volta sozinho à resolução cheia quando alivia. Em computador bom não muda nada; o medidor de fps mostra quando está reduzida.
- **Qualidade do mapa:** em *Configurações → Este dispositivo*, cada um escolhe *Automática* (o padrão, com a resolução automática), *Nítida* (sempre na resolução da tela) ou *Leve* (sempre com menos pixels, para computador ou celular fraco).

### Alterado

- **Arrastar o mapa mais leve:** durante o arraste só a imagem anda; o mapa é redesenhado com uma folga em volta a cada pedaço do caminho e fica nítido ao soltar (a água para enquanto arrasta, como no zoom). Ajuda em computador com placa de vídeo integrada.
- **Ponte por cima dos objetos:** pedras, troncos, barris e outros objetos embaixo de uma ponte ficam escondidos pelo tabuleiro (antes apareciam por cima dele). Os marcados *Acima dos tokens*, como as árvores, continuam por cima.
- **Sombras mais suaves:** a sombra do sol de paredes, relevo, objetos e tokens tem a borda macia.
- **Objetos redesenhados:** flores (flores de cinco pétalas bem visíveis), grama alta (touceiras tombando, com espigas), cogumelos (maiores, em três tipos), ossos (crânio reconhecível, volume e textura de osso velho) e tronco caído (madeira morta com sulcos, nós e ponta quebrada).
- **Pintar relevo sem engasgar:** a resposta do cálculo do relevo segurava a tela por 70 a 150 ms a cada traço (mais em computador fraco); agora leva poucos milissegundos.
- **Construir:** a ferramenta *Pincel* agora se chama *Pintar efeitos* (é ela que pinta fogo, gelo, teia… casa a casa).

### Removido

- **Ponte de tábuas dos objetos:** saiu do painel *Objetos*; a ferramenta *Ponte* faz pontes de tábuas, pedra e corda.

### Corrigido

- **Mar junto à moldura:** o mar vai direto até a moldura, sem a faixa de praia ou de terra que aparecia quando havia terreno pintado do lado de fora.
- **Sombra e luz fora da moldura:** a sombra do relevo e a poça de luz das tochas não passam mais para a mesa; fora da moldura fica só a luz geral da cena.
- **Mar aberto:** a água rasa, a espuma e as ondas aparecem só junto à terra pintada (areia, grama, neve…); onde não há nada pintado em volta, o mar continua fundo e some aos poucos, como na borda do mapa.
- **Clima sobre a água:** neve, granizo, poças de chuva e folhas não se acumulam mais em cima do mar, de lagos e de rios (píer, cais e pontes continuam cobertos).
- **Aviso de não salvo:** fechar o app (ou a aba) agora pergunta se quer salvar depois de qualquer alteração, inclusive só pintar terreno, relevo ou piso, ou pôr objetos, paredes e luzes num mapa sem imagem. Antes, sem personagens nem imagem de mapa, fechava direto e perdia tudo.

## [2.15.0] - 2026-11-25

### Adicionado

- **Moldura da cena:** no painel *Mapa*, o mestre pode ligar uma moldura (madeira entalhada, bronze dourado, ferro com rebites ou pedra) do tamanho que quiser, em casas, ou ajustada à imagem do mapa. A cena acontece dentro dela: fora fica a mesa, e nada pode ser posto ou pintado lá (tokens, objetos, tochas, baús, paredes, pontes, escadas, efeitos, desenhos e pincéis). O que já estava fora não é apagado: fica escondido sob a mesa.
- **Terrenos novos:** terra batida (o barro claro da margem da água) e neve.
- **Mar:** terreno novo, com ondas que vêm de várias direções ao largo e quebram perto da costa, raso turquesa que escurece até o azul fundo, carneirinhos e espuma rendada. A costa depende do que está do lado: na areia ou terra batida vira praia (a onda sobe e desce na areia molhada), na pedra ou junto a relevo mais alto vira costa de pedra (a onda bate na base e arrebenta), no resto, margem rasa. Onde a pintura do mar acaba sem nada do lado, o mar continua e some aos poucos (borda aberta), sem margem em volta. Píer (piso de tábuas) e pontes sobre o mar funcionam como na água. Com *Reduzir efeitos*, fica parado.
- **Fontes de luz novas:** além das tochas, a ferramenta *Tochas* põe fogueira, lanterna, castiçal com velas, candelabro de pé, lamparina a óleo, orbe mágico e a **arandela**, que gruda na parede mais perto e só ilumina o lado de dentro (some junto se a parede for apagada). Cada uma ilumina até onde faz sentido (a vela, perto; a fogueira, longe) e treme do seu jeito. A luz pode ser chama, azul (fogo mágico), verde (fogo-fátuo), roxa ou branca fria, e a cor tinge a chama e o chão.

### Alterado
- **Sombras sobre o relevo:** objetos e tokens em cima de um patamar fazem sombra a partir do alto dele (de dia, a sombra da árvore na beira desce o penhasco), e a luz das tochas e dos efeitos conta a altura do chão onde estão.
- **Visão dos personagens mais lisa e mais rápida:** com a névoa e a visão ligadas, a casa que aparece só em parte atrás da ponta de uma parede ou pilar agora conta como vista (a borda da visão sai lisa, sem degrau; quem estiver nela aparece). A conta da visão ficou muito mais rápida: arrastar um token com a visão ligada pesa bem menos num mapa cheio de paredes.
- **Zoom e água mais leves:** aproximar com a rodinha não refaz mais o mapa inteiro a cada passo (só quando a rodinha para), e afastar refaz a cada dois passos; riscar ou desfazer a correnteza da água não redesenha mais os painéis laterais. Na cena pesada de teste, o zoom e pintar água várias vezes seguidas ficaram bem mais lisos.
- **Tochas redesenhadas:** a fincada, a de ferro e o braseiro agora são desenhados pela placa de vídeo, como os objetos: madeira, ferro e brasa ponto a ponto, luz de um lado, contorno fino e chama animada, nítidos em qualquer zoom. Sem WebGL 2, fica o desenho de antes.
- **Objetos redesenhados, nítidos e com luz:** os 28 objetos do cenário (árvores, pinheiros, palmeiras, arbustos, flores, grama alta, pedras, troncos, barris, caixotes, mesas, estantes, camas, carroça, poço, pilar, estátua, altar, barraca, sacos, ossos e o resto) agora são desenhados pela placa de vídeo, no estilo do chão: folhas e pedra em aquarela, madeira com veio, ferro, tecido e osso desenhados ponto a ponto, contorno fino e nítidos em qualquer zoom. Cada parte pega o sol (ou a lua) de um lado e fica na sombra do outro; a tocha ilumina o lado virado para ela. Fazem sombra pela luz da cena (a dos objetos maciços sai do pé; a da árvore liga pelo tronco), e o token que entra na sombra escurece. Árvores, arbustos, pinheiros, palmeiras, grama alta e flores balançam com o vento. Duas árvores continuam nunca saindo iguais, e os mapas salvos abrem com os mesmos objetos. Os ícones do painel *Objetos* também mudaram. Sem WebGL 2, fica o desenho de antes.
- **Sombras de tochas, tokens e objetos:** a luz das tochas (fixas e dos tokens) não atravessa mais árvores, pedras, móveis e tokens: cada um faz sombra para longe da tocha, longa quando a tocha é baixa (braseiro) e curta quando ela passa por cima (tocha de ferro sobre um caixote), girando e esticando quando o token anda ou é arrastado. Quem carrega a tocha não faz sombra dela mesma. Os tokens também fazem sombra do sol e da lua (longa no entardecer), e a sombra respeita a altura de quem recebe: uma copa alta não escurece com a sombra de um barril embaixo dela. De dia, a tocha quase não pesa e não faz leque de sombra. Com isso, os tokens perderam a sombrinha fixa da arte. Sem WebGL 2, fica como antes.
- **Névoa de guerra desenhada pela placa de vídeo:** rente às paredes a borda da visão fica firme e reta (segue a linha de visão, e a fumaça não vaza parede adentro nem sai de um pilar fechado); onde a visão acaba no campo aberto, ela se desfaz em fiapos que avançam e recuam. A fumaça tem volume e anda devagar, sem o ladrilho repetido; o explorado mostra o mapa escurecido e sem cor sob um véu de fumaça; copas de árvore no que ninguém viu ficam escondidas. Nunca mostra mais do que o servidor manda. O revelado pelo pincel do mestre tem a mesma borda. Sem WebGL 2, fica a névoa de antes.
- **Efeitos de área desenhados pela placa de vídeo:** mais nítidos e bem mais leves (muitas áreas na tela sem pesar), com as partículas calculadas na placa. Fogo com labaredas subindo, água com reflexos, gelo liso com rachaduras, teia de desenho, luz sagrada com as luzes girando em volta, e os demais refeitos no mesmo padrão. À noite, fogo, luz sagrada e eletricidade iluminam o entorno (barrados pelas paredes, com sombra de objetos e tokens), gás tóxico e ácido brilham fraco, e a escuridão apaga a luz, até a de tochas. A cor trocada pelo mestre tinge o desenho. Sem WebGL 2, fica como antes.
- **Clima vivendo no mapa:** o clima passou a andar com o mapa e a conhecer o cenário. A chuva respinga e forma poças, a neve vai cobrindo o chão, folhas, pétalas, cinzas e granizo pousam, a areia deixa um véu no sentido do vento; tudo acumula aos poucos desde o início do clima (igual para todos) e recomeça quando o mestre troca. Dentro de cômodos fechados não chove nem neva. O vento é o mesmo que balança as plantas; brasas, vagalumes, luzes mágicas e esporos brilham sozinhos à noite; a tempestade continua com o clarão e o trovão nos mesmos instantes. Mais leve que antes. Sem WebGL 2, fica como antes.
- **Sombra do entardecer mais curta:** no entardecer, paredes, relevo, pontes, pisos e escadas fazem sombra de ~2 casas por altura de parede (antes ~3), menos espichada pelo mapa.
- **Tochas menores:** a tocha e o suporte de ferro ocupam meia casa, e o braseiro 0,7 casa.
- **A água apaga as plantas:** pintar água ou água profunda por cima de uma floresta tira as árvores, arbustos, tocos, flores e afins que ficaram dentro da água; pedras e objetos ficam. Desfazer traz a água e as plantas de volta.
- **Nada em cima de parede:** tocha, baú e objeto não podem ser postos nem arrastados para cima de uma parede (portas e janelas não contam). O pincel de espalhar pula esses pontos. Tokens continuam livres.
- **Ponte de pedra:** o final ganhou um pilar quadrado de cada lado, com as muretas retas até a ponta (antes elas abriam em "V" e o caminho de pedra clara parecia uma mancha).
- **Escadas no relevo mais fáceis de ler:** degraus marcados (espelho escuro, nariz claro), mais claros conforme sobem, e um contorno separando a escada do chão.
- **Margem dos rios e lagos mais suave:** barranco mais raso e com menos contraste; nos rios finos ele fica estreito.

### Corrigido

- **Pincel do terreno:** o círculo do pincel não aparece mais no modo retângulo e some quando o mouse sai do mapa (também no Relevo e no Piso).
- **Água sem retângulo:** com água ou água profunda, só o pincel.
- **Aba Construir:** ícone e texto dos botões centralizados.
- **Zoom bem mais leve:** com muitos objetos no mapa, cada passo da rodinha travava (até meio segundo); agora o zoom anda a 60 quadros por segundo. Durante o gesto o mapa só estica, e o desenho nítido vem ao parar.
- **Animações que paravam e não voltavam:** depois de uma queda de quadros (zoom, arrasto, relevo calculando), a água, o vento e as tochas paravam até recarregar a página. Agora trabalho pontual não conta, e se o aparelho estiver mesmo lento a animação tenta de novo sozinha depois de alguns segundos.
- **Relevo perto de objetos:** pintar relevo ou dunas perto de uma floresta travava o mapa por um quarto de segundo a cada traço.
- **App do mestre que fecha sozinho:** se a janela cair, ela volta sozinha e o jogo continua; o app anota a falha em `falhas.log` (na pasta dele) para diagnóstico.
- **Rio fino:** pintado com o pincel mínimo (0,5 casa), o rio tinha mais margem de terra que água; agora a água aparece.

## [2.14.0] - 2026-11-21

### Adicionado
- **Escadas (mestre):** a ferramenta *Escada* (Y), no painel *Construir*, põe escadas de **pedra** ou **madeira** em três formatos: **escada** com curvas (clique no pé, em cada virada e duas vezes no topo, ou Enter; Backspace tira o último ponto, Esc cancela), **caracol** (arraste do centro para o lado do primeiro degrau; diâmetro de 1 a 3) e **de mão** (arraste do pé ao topo, de 1 a 4 casas). Os pontos encaixam na meia casa; com Shift, livres. No *Relevo*, a escada segue o chão: sobe e desce com ele, com degraus e patamares, cavada onde o chão é mais alto e construída onde é mais baixo, e a de mão fica encostada no penhasco, com os ganchos na borda. Solta, sobe até um corte (o andar de cima é outra cena) ou desce até um alçapão (*Sobe / Desce*). Clique numa escada para escolhê-la: alças nos pontos, clique num trecho acrescenta um ponto, botão direito na alça tira, o painel troca formato, material, largura e sentido, Delete apaga; tem *Desfazer*. Faz sombra pela luz da cena. Só visual; cada cena com as suas, no arquivo de sessão; *Limpar campo* apaga; trocar o grid mantém. Sem WebGL 2, a escada aparece chapada.
- **Pontes e píer (mestre):** a ferramenta *Ponte* (U), no painel *Construir*, põe pontes de **tábuas**, **pedra** ou **corda**, com largura de 1 a 3 casas: arraste de uma margem à outra (as pontas encaixam na meia casa; com Shift, livres). Clique numa ponte para escolhê-la: as alças nas pontas a esticam, o painel troca o tipo e a largura, Delete apaga; tem *Desfazer*. A ponte pousa nas margens (cabeceiras, caminho gasto, contato no chão) e só sobe sobre a água ou o vão do *Relevo*: a sombra cai na água ou lá no fundo do cânion, seguindo a luz da cena. O piso de tábuas pintado sobre a água vira **píer**, com estacas nas bordas, espuma e água escura embaixo (também nos mapas já salvos); laje, ladrilho e mosaico sobre a água ganham borda de cais. Só visual; cada cena com as suas, no arquivo de sessão; *Limpar campo* apaga; trocar o grid mantém. Sem WebGL 2, a ponte aparece chapada.
- **Terreno em retângulo (mestre):** o *Terreno* ganhou *Pincel / Retângulo*. No retângulo, arraste de um canto ao outro (os cantos encaixam nas casas; com Shift, na meia casa) para cobrir um quadrado ou retângulo de grama, areia, pedra ou qualquer outro terreno, com borda reta; a força do pincel vale (força cheia cobre por inteiro) e a *Borracha* também apaga em retângulo. A prévia aparece enquanto arrasta; *Desfazer* volta.
- **Diário da campanha:** caderno do mestre no painel *Diário* (aba *Mesa*) e no livro do topo. Cada entrada tem título, etiqueta (sessão, missão, NPC, lugar ou outra), dia do jogo (já preenchido com o da *Hora do jogo*), texto e uma **nota secreta** que nunca vai para os jogadores; missão pode ser marcada como concluída. A janela tem busca, filtro por etiqueta e a lista agrupada. O mestre libera ou recolhe cada entrada pelo olho; os jogadores leem as liberadas pelo livro no topo (no celular, em tela cheia), com uma bolinha e um aviso quando algo novo chega. O diário vai no arquivo de sessão e marca o *Não salvo*; *Limpar campo* não mexe nele.
- **Grid hexagonal:** no painel *Mapa*, o grid de cada cena pode ser *Quadrado*, *Hex ↕* (pontas para cima) ou *Hex ↔* (lado reto em cima), com confirmação quando a troca apaga paredes, névoa ou pinturas (elas só valem no grid em que foram feitas; tokens e baús ficam nas mesmas casas, e um efeito que andava com o token fica parado). No hex, os tokens encaixam no hex mais perto, criaturas grandes ocupam formas de hex (Grande 3, Enorme 7, Imenso 19, realçadas com o token escolhido), a régua conta hexes ("20 ft · 4 hex(es)") e a calibração mede hexes. Áreas de magia encaixam no centro ou num vértice do hex, e dá para fixá-las como efeito e prendê-las a um token; o pincel de efeitos pinta 1, 7 ou 19 hexes, e o pincel dos objetos (*Espalhar* e *Apagar*) trabalha em hexes. Paredes e portas encaixam nos vértices e nos meios dos lados do hex; a névoa pinta, cobre e revela em hexes (pincel de 1, 7 ou 19, retângulo, *Cômodo*, *Revelar o mapa*), com a borda esfumaçada desenhada em hexágonos; e a visão dos personagens enxerga do meio da forma de cada um, com explorado, "visto por último" e NPC encontrado como no quadrado. Importar do Dungeondraft volta a cena para quadrado. O grid vai no arquivo de sessão.
- **Terreno pintado (mestre):** a ferramenta *Terreno* (M), no painel *Construir*, pinta o chão do mapa com pincel livre em oito terrenos desenhados em aquarela (grama, grama seca, terra, terra escura, pedra, pedra clara, água e água funda), com folhinhas, pedrinhas, lajes e reflexos por cima. Passar de novo carrega a cor, e terrenos vizinhos se misturam numa borda irregular, como pintura à mão. Tem tamanho e força do pincel, *Borracha*, *Desfazer* (Ctrl+Z) e *Apagar tudo*. O terreno fica acima da imagem do mapa (ou do couro, sem imagem) e abaixo do grid, dos tokens e da névoa; funciona no quadrado e no hex, acompanha o grid e não some ao trocar o grid. Cada cena tem o seu, vai no arquivo de sessão, e *Limpar campo* apaga. Aquarelas do pacote *Hand-Painted Watercolor Terrain Textures* (CC0), com crédito na tela *Sobre*.
- **Plantas balançando com o vento:** árvores, arbustos e flores do mapa balançam numa brisa leve, a copa de cima indo mais longe que a de baixo e algumas folhas piscando na luz; a rajada atravessa o mapa, então vizinhas balançam quase juntas. Com clima de vento (vento com folhas, nevasca, tempestade de areia, tempestade), o balanço fica mais forte e vai para o lado do vento do clima. Ficam paradas com a ferramenta *Objetos* aberta, com *Reduzir efeitos* e, sozinhas, no aparelho que não der conta da animação. As árvores que já estavam nos mapas continuam com o mesmo desenho.
- **Água animada com profundidade:** a água pintada com o *Terreno* (água e água funda) virou água de verdade, desenhada pela placa de vídeo: fica numa baixada, com barranco de terra que desce da borda pintada (iluminado de um lado, na sombra do outro), o fundo raso aparecendo por baixo e a água escurecendo até turquesa funda no meio. Rio corre e lago ondula: com a ferramenta **Correnteza** (no painel do *Terreno*) o mestre risca linhas no sentido em que a água corre, e a água perto delas corre seguindo as curvas, mais rápida no meio, com espuma nas margens e esteira atrás de *Pedras* e *Pedregulhos* postos no rio; água sem linha por perto é lago, com ondinhas que nascem na margem. As linhas só aparecem para o mestre com o *Terreno* aberto (*Apagar linha*, *Desfazer*); vão em cada cena e no arquivo de sessão. Fica parada com *Reduzir efeitos* e no aparelho que não dá conta da animação; sem WebGL 2, a água continua a aquarela de antes.
- **Pinheiro, palmeira e grama alta (mestre):** três objetos novos que também balançam; o pinheiro e a palmeira ficam por cima dos tokens (o pinheiro atrapalha a visão). O pincel *Espalhar* ganhou o conjunto *Campo* (grama alta, flores, um ou outro arbusto e pedra), e a *Floresta* agora tem pinheiros.
- **Janelas (mestre):** modo *Janela* na ferramenta *Paredes*: arraste por cima de uma parede para abrir uma janela nela. Aberta, deixa ver e deixa passar a luz das tochas; com a **persiana fechada** (clique na janela com *Mover*, ou escolha-a em *Paredes › Janela*), não. De dia, o sol entra pela janela aberta e desenha um retângulo de luz no chão do cômodo. Vai no arquivo de sessão.
- **Areia (mestre):** nono terreno do *Terreno*, com grãos soltos e ondinhas de vento, para deserto e praia.
- **Dunas (mestre):** a ferramenta *Relevo* ganhou *Pintar: Nível / Dunas*. No modo *Dunas*, o pincel pinta a altura das dunas (1 a 3; 0 apaga) sem mudar o nível: a areia ondula em cristas e vales que pegam a luz e a sombra da cena. Com clima de vento, fiapos de areia correm por todo o campo de dunas no sentido do vento (sutis no vento comum, fortes na tempestade de areia), com mais areia saindo das cristas; param com *Reduzir efeitos*.
- **Relevo (mestre):** a ferramenta *Relevo* (N), no painel *Construir*, pinta níveis de −2 a +3 com pincel: patamares, morros, baixadas. Entre um nível e outro aparece sozinho um penhasco de rocha (*Escarpa*: rocha em camadas com borda clara, blocos e contorno fino) ou uma encosta que sobe suave, sem rocha (*Suave*: morro, monte). A face pega o sol de um lado e fica na sombra do outro, e o patamar alto joga sombra no baixo (comprida no entardecer). Funciona sobre o terreno pintado e sobre a imagem do mapa; a face cobre a água. Só visual: não muda régua, visão nem névoa. Tem *Desfazer* e *Aplainar tudo*; vai em cada cena e no arquivo de sessão. Sem WebGL 2, o chão fica plano.
- **Pisos (mestre):** a ferramenta *Piso* (K), no painel *Construir*, pinta o chão de dentro em seis materiais: tábua corrida e tábua larga gasta (na horizontal ou na vertical), laje de pedra, ladrilho, mosaico e tapete com barra. *Cômodo* enche com um clique o lugar fechado por paredes (cerca, paliçada e muralha também fecham; um cômodo dentro de outro fica de fora), *Retângulo* encaixa nas casas (com Shift, na meia casa), *Pincel* pinta à mão e *Borracha* apaga; tem *Desfazer* e *Apagar tudo*. Um material encosta no outro sem emenda, o tapete fica por cima, a borda do piso junta sujeira, a luz da cena pega o piso e o penhasco do relevo o cobre. Só visual; vai em cada cena e no arquivo de sessão, *Limpar campo* apaga e trocar o grid apaga o piso (como as paredes). Sem WebGL 2, o piso aparece em cores chapadas.

### Alterado
- **Pincel do terreno refeito:** o pincel agora pinta do tamanho do círculo do cursor (força cheia até 3/4 do raio, caindo só na beirada) e cada passada deposita a força escolhida uma vez: com força 1 (o novo padrão), uma passada cobre por inteiro; com menos força, passar de novo carrega mais. A borda entre terrenos ficou mais fina (continua irregular, como pintura à mão), sem a faixa larga e borrada de antes; vale também para o terreno que já estava pintado.
- **Correnteza clique a clique (mestre):** na ferramenta *Correnteza* do *Terreno*, cada clique põe um ponto da linha (duplo clique ou Enter termina, Esc cancela), com a linha seguindo o ponteiro até o próximo clique; arrastar continua riscando à mão. Começar o traço na ponta de uma linha que já existe continua essa linha (pelo fim, rio abaixo; pelo começo, rio acima), em vez de criar outra; *Desfazer* volta a linha como era.
- **Chão e água em alta definição:** com o chão em WebGL, o terreno pintado ganhou detalhe desenhado na hora, nítido em qualquer zoom: folhas de grama em tufos, palha na grama seca, grão, pedrinhas e rachaduras na terra, torrões e musgo na terra escura, lajes com musgo nas juntas, calçamento na pedra clara; o relevo fino pega a luz da cena. Na água, o barranco e o fundo ficaram nítidos de perto (grão, pedrinhas, faixa de terra molhada) e a superfície ganhou ondinhas finas, brilhos do sol, espuma em bolhas e a linha clara onde a água encosta. Em telas de alta densidade (Retina, celular), o chão, a água e as paredes ficam mais nítidos.
- **Paredes, portas e janelas em alta definição:** com o chão em WebGL, os 11 desenhos de parede são desenhados pela placa de vídeo, com volume e luz (a face pega o sol de um lado), blocos, tábuas, tijolos e contorno nítidos em qualquer zoom. As portas ficaram finas como porta de verdade, com tábuas, dobradiças e puxador; o portão da cerca e da grade, com travessas; a janela tem peitoril de pedra, moldura com vidraças e persiana de tábuas. Para o mestre, a porta trancada tem contorno vermelho com cadeado, e a secreta, violeta tracejado. Sem WebGL 2, fica o desenho de antes.
- **Paredes emendadas:** paredes que se encostam (quina, T, cruzamento, traço sobreposto) são desenhadas como uma peça só, com a quina em ângulo e contorno escuro, em vez de ficarem encavaladas; vale também para os mapas que já existem. Paredes de desenho ou espessura diferentes só se encostam. Os modos da ferramenta *Paredes* viraram ícones (com o nome na dica).
- **Telhado invisível:** dentro de um cômodo fechado (paredes, portas e janelas; cerca, muralha e paliçada não fecham: pátio murado é ao ar livre) não cai sombra de sol nem de lua, e de dia a luz fica um pouco mais baixa.
- **Luz do mapa com sombras:** a luz do clima (dia, entardecer, noite, luar) agora ilumina o mapa por pixel em vez de um véu de cor: de dia e no entardecer o sol projeta a sombra das paredes (comprida e alaranjada no entardecer), no luar a lua faz o mesmo, e a noite fica escura de verdade. A luz das tochas (fixas e dos tokens) para nas paredes e portas fechadas, passa pelas janelas e portas abertas, tremula e muda de cor entre laranja e amarelo, e acompanha a peça enquanto ela é arrastada. A chama das tochas foi redesenhada, em camadas com uma segunda língua e faíscas (também no selo da tocha do token). O mestre sempre enxerga com um brilho mínimo, como no luar; *Ver como jogador* mostra o escuro de verdade. Chuva e outros climas escurecem junto com a luz. Sem WebGL 2, fica a luz de antes.
- **Terreno pintado desenhado pela placa de vídeo:** o chão (terreno e água) agora sai de um desenho só, por pixel, com a mesma aparência de antes, mas nítido em qualquer zoom (não fica borrado de perto nem é refeito ao dar zoom). O pincel mostra a passada em resolução cheia enquanto arrasta, e um mapa grande aparece de uma vez, sem ir surgindo aos poucos. O detalhe do chão (folhinhas, pedrinhas, lajes) passa a se repetir a cada 16 casas. Sem WebGL 2, o terreno continua sendo desenhado como antes.
- **Ficha editada para um tamanho maior:** se o token passaria a encostar em alguém no mapa, ele vai para a casa livre mais próxima (como já fazia a ficha importada); ninguém é empurrado. Antes ficava encavalado e a mesa ajeitava na mão.
- **Efeitos de fogo, raízes e eletrificado redesenhados:** o fogo tremula no lugar em línguas de chama, com brasas por baixo (antes deslizava para o topo da tela); as raízes são desenhadas para a área, ramificando e afinando, e só as pontas rastejam (antes o chão inteiro "respirava"); o eletrificado tem arcos curvos com galhos que piscam e deixam rastro, e o brilho do chão tremula sem pular.

### Corrigido
- **Atalhos do mestre:** com um token escolhido, **K** abre as *Condições* (antes trocava para a ferramenta *Piso*); em combate, **N** só passa o turno (antes também trocava para o *Relevo*). Com a ferramenta *Objetos*, *Ponte* ou *Escada* e uma peça escolhida, **Delete** apaga só a peça, não o token escolhido junto. A ajuda de atalhos (?) lista também *Relevo* (N), *Piso* (K), *Ponte* (U) e *Escada* (Y).
- **Paredes livres que não fechavam o cômodo (mestre):** no traço *Livre*, as pontas quase nunca caíam exatamente uma na outra, então as paredes não emendavam e o *Cômodo* do piso não fechava (ou pegava um lugar maior em volta). Agora a ponta gruda na ponta ou no corpo de uma parede perto (até 1/5 de casa), inclusive no meio de uma parede inclinada; segure Ctrl (Cmd no Mac) para soltar onde quiser.
- **Mapa travando ao abrir e na primeira água, parede, piso ou terreno (Windows):** na placa de vídeo integrada pelo Direct3D, cada desenho do chão levava de 1 a 13 s para ser preparado na primeira vez (a água, 13 s, já ao abrir o mapa), com a tela parada e sem pico no monitor do sistema. Os desenhos foram enxugados sem mudar a aparência (água ~1 s, paredes ~0,3 s, terrenos ~0,5 s, pisos ~1 s), a água só é preparada quando a cena tem água (até lá, aparece em aquarela) e o desenho de parede, o material de piso e o terreno escolhidos na ferramenta são preparados na hora da escolha, não no meio do traço.
- **Tela travando ao pôr objetos, paredes e portas (mestre):** cada mudança no mapa redesenhava toda a tela (as plantas todas, o painel de dados, as abas do mestre, o cabeçalho e janelas fechadas), e o mapa redesenhava também a cada mudança de qualquer coisa (régua, pings, prévia do pincel). Agora só redesenha o que mudou: com 125 plantas no mapa, pôr mais uma passou de ~350 ms de tela presa (crescendo com a quantidade) para ~60 ms no modo de desenvolvimento, e no app compilado não chega a travar um quadro.
- **Manchas pretas na água:** o brilho que dança no fundo da água podia virar uma conta inválida e manchar a água de preto.
- **Porta traçada por cima de uma parede:** a parede de baixo continuava lá e bloqueava a visão com a porta aberta. Agora porta e janela traçadas por cima cortam a parede no vão (*Desfazer* volta tudo).
- **Engasgo ao mover token (mestre):** mover um token, rolar um dado ou qualquer outro envio redesenhava as quatro abas do mestre (inclusive as escondidas: o catálogo de monstros inteiro, o diário, clima e som) e todas as rolagens do log. Agora só redesenha o que mudou: numa mesa com 10 mobs, 200 objetos e névoa, o mestre passou de ~11.500 para ~950 componentes redesenhados por movimento, e o tranco ao soltar o token caiu de ~105 para ~78 ms (o resto é o mapa e a névoa).
- **"Não salvo" esquecia parte da mesa:** criar ou mudar tabelas aleatórias, a hora do jogo, as regras da mesa, o tempo do loot ou as cenas não acendia o aviso *Não salvo* (nem o pedido de confirmação ao fechar o app do mestre). Agora acende, e uma mesa só com tabelas já conta como algo a salvar.

## [2.13.0] - 2026-11-05

### Adicionado
- **Hora do jogo (mestre):** painel *Hora do jogo* na aba *Ambiente*. Ligado, guarda o dia e a hora da aventura ("Dia 3 · 14:00", no topo da tela de todos fora de combate) e avança com *1 h*, *Descanso curto (1 h)*, *Descanso longo (8 h)* ou *Viajar* N horas; cada avanço aparece no log. Com *A luz do clima acompanha a hora*, a luz do mapa segue o relógio (dia das 6h às 18h, entardecer no amanhecer e no fim da tarde, noite no resto), também ao trocar de cena. Vai no arquivo de sessão.
- **Tabelas aleatórias (mestre):** painel *Tabelas* na aba *Mesa*. O mestre monta tabelas de texto (encontros, nomes, clima) ou de loot, com um peso por linha (a janela mostra o dado e a faixa de cada linha, como "d8 · 1–3"), e rola com um clique; o resultado vai para o log, por padrão só para o mestre (o olho alterna para todos, e a tabela lembra a escolha), com um botão para rolar de novo. No texto, `2d4 goblins` rola o dado e `[Nome de PNJ]` sorteia em outra tabela. Na janela do baú, *Rolar tabela de loot* sorteia uma tabela de loot de 1 a 10 vezes e acrescenta o resultado à lista (moedas somadas, itens iguais juntos); o baú só muda ao salvar. Com o painel vazio, *Adicionar exemplos* cria cinco tabelas no idioma do mestre. As tabelas vão no arquivo de sessão.
- **Catálogo de monstros (mestre):** o painel *Bestiário* ganhou as abas *Meus modelos* e *Catálogo* (abre no catálogo enquanto o bestiário estiver vazio). O catálogo traz monstros do SRD 5.1 (CC BY 4.0, crédito na tela *Sobre*), com busca, filtro por nível de desafio e por tipo, e o resumo de cada um (vida, CA, atributos, ataques). *Adicionar ao bestiário* copia como modelo seu, no seu idioma e editável; *Pôr no mapa* também cria os mobs (se o monstro já está no seu bestiário, usa o seu modelo, com as suas edições). O modelo copiado tem a etiqueta *SRD* e um botão para restaurar os números originais. São os 323 monstros do SRD 5.1, com nome e ataques traduzidos para português e espanhol; bônus e dano vêm do texto do SRD (o dano que depende de teste de resistência e as alternativas, como "com as duas mãos", ficam de fora). *Ver habilidades* (no catálogo) e a seção *Habilidades (SRD)* na ficha do mob ou NPC mostram, só para o mestre, deslocamento, testes de resistência, perícias, resistências, sentidos, idiomas e o texto dos traços e ações (inclusive reações e ações lendárias) do SRD, traduzido; o texto não vai no estado do jogo nem no arquivo de sessão.
- **Ver como jogador (mestre):** o olho ao lado de cada jogador no painel *Na sessão* (aba *Mesa*) mostra o mapa exatamente como esse jogador recebe (névoa, visão dos personagens, sem mobs ocultos ou fora da vista), atualizando ao vivo, sem abrir outra aba. É só para olhar: a barra do mapa vira uma faixa com o jogador (dá para trocar), enquadrar e *Sair*; os painéis continuam os do mestre.
- **Altura e direção do token:** no menu do token, *Altura e direção* põe a altura em pés (plaquinha "↑ 30 ft" e sombra no chão para quem voa; "↓ 10 ft" para quem escava) e uma setinha na borda para onde ele olha (8 direções). Atalhos com o token selecionado: **PgUp**/**PgDn** (±5 ft) e **,**/**.** (giram 45°). Só visual; quem move o token, muda. Vai no arquivo de sessão.
- **Importar mapa do Dungeondraft (mestre):** no painel *Mapa*, *Importar do Dungeondraft* lê arquivos Universal VTT (`.dd2vtt`, `.uvtt`, `.df2vtt`) e monta a cena de uma vez: imagem, grid alinhado, paredes e portas (fechadas ou abertas, como no arquivo). As luzes podem virar tochas (opção desligada por padrão). Curvas com muitos pontos são simplificadas sem diferença visível, para caber no limite de paredes da cena. Substitui imagem, grid, paredes e portas; tokens, efeitos e desenhos ficam.
- **Rolagens salvas:** na ficha, aba *Ataques*, a seção *Rolagens salvas* guarda nome e fórmula ("Furtividade · 1d20+7", "Ataque furtivo · 3d6", qualquer fórmula da rolagem livre) e rola com um clique, com o nome no log. Também aparecem no painel *Dados* como escolha rápida (*Rolagens de …*). Até 30 por ficha; *Editar* troca nome e fórmula ou apaga. Ficha pessoal: só o dono e o mestre veem. Vão no arquivo de sessão e na ficha em arquivo.
- **Pausar o jogo (mestre):** botão de pausa no fim da barra do mapa, com aviso opcional para a mesa. Os jogadores veem o mapa escurecido com a placa *Jogo pausado* e não movem tokens (o servidor recusa); chat e dados continuam. O mestre vê o mapa normal com uma faixa e o botão *Retomar*.
- **"Olhem aqui" (mestre):** na ferramenta *Ping*, a opção *Levar a visão de todos até o ping* faz o mapa de cada um deslizar até o ponto, no zoom de cada um.
- **Chat e sussurro:** a barra em cima do log (painel *Dados*, log flutuante e janela do log) manda mensagem para todos ou um **sussurro**: o jogador sussurra para o mestre, o mestre para qualquer jogador. Só os dois veem (o servidor nem manda para os outros); o sussurro tem faixa azul e chega com um aviso. Vai no arquivo de sessão.
- **Rolagem secreta do jogador:** no painel *Dados*, *Rolagem secreta* rola às cegas: só o mestre vê os dados e o total; quem rolou vê a expressão com um **?**, e os outros jogadores nem veem que houve rolagem.
- **Dados de outros sistemas:** a expressão livre aceita `kh`/`kl` (fica com os maiores ou menores: `4d6kh3`, `2d20kl1`, `3d20kh1` da Ordem Paranormal), dado que explode (`3d6!`, rola de novo no máximo) e dados Fate (`4dF`, −1, 0 ou +1), inclusive combinados (`5d6!kh3`). No log, os descartados aparecem riscados e o que explodiu ganha um **!**; o d20 que ficou ainda acende o crítico e a falha. O **?** no campo da rolagem mostra exemplos prontos.
- **Fichas em arquivo:** baixe em JSON a ficha de um personagem (o jogador, a dele; o mestre, a de todos), de um mob ou NPC e o bestiário inteiro, e importe em outra sessão ou campanha. Só vai a ficha: vida atual, posição, condições e gastos ficam de fora; quem entra novo chega com vida cheia e fora do mapa. A comparação é pelo id: igual não muda nada; diferente abre uma janela com o que muda campo a campo (mesa × arquivo) e as opções *Substituir*, *Importar como cópia* ou *Pular* (com "Todos" quando são vários). Substituir troca só a ficha: quem está no mapa continua onde está (se a ficha nova for maior e encostar em alguém, ele vai para a casa livre mais próxima). O jogador nunca substitui o personagem de outro e continua com um personagem só; as invocações e pets entram ligados ao personagem dele. Quando um jogador substitui a ficha, o log registra e o mestre recebe um aviso com **Desfazer**.
- **Pincel de espalhar (mestre):** na ferramenta *Objetos*, o modo *Espalhar* pinta uma área e o app distribui um conjunto nela, sem encavalar nos objetos que já estão lá: *Floresta*, *Bosque ralo*, *Pedregal* ou *Entulho*, com pincel 3×3, 5×5 ou 9×9 e **densidade** (de rala a fechada). Cada objeto sai com tamanho, giro e variação sorteados e continua editável um por um. O modo *Apagar* tira os objetos que o pincel tocar. Cada pincelada vai de uma vez só e o Ctrl+Z desfaz a pincelada inteira. Até 800 objetos por cena.
- **Objetos no mapa (mestre):** a ferramenta *Objetos* (tecla O) põe 25 objetos: árvores, arbustos, pedregulhos, pedras, troncos caídos, tocos, entulho, barris, caixotes (e pilhas), tábuas, mesas, pilares, estátuas (cavaleiro, figura de manto ou anjo), ossos, altar, barraca, carroça, poço, estante, cama, sacos, cogumelos, flores e ponte de tábuas, desenhados no estilo do mapa. Cada um sai um pouco diferente (*Variar* sorteia outra versão). Clique para pôr (Shift: no centro da casa); escolhido, arraste para mover e use as alças para tamanho e giro; Delete apaga, Ctrl+C / Ctrl+V copia e cola onde está o mouse, Ctrl+Z desfaz. A copa da árvore fica **por cima** dos tokens (meio transparente quando tem alguém embaixo); árvores, pedregulhos, pilares, pilhas de caixotes, estátuas, barracas e estantes **atrapalham a visão** dos personagens (o mestre liga e desliga em cada um). Coberto pela névoa, o jogador não vê. Fica em cada cena e vai no arquivo de sessão.
- **Paredes novas e desenho por parede:** além de pedra, rocha e madeira, agora tem tijolo, paliçada e muralha (bloqueiam a visão) e cerca de madeira, grade de ferro, arame farpado, sebe e muro baixo de pedra, que **deixam ver** através (a visão dos personagens, a luz das tochas e o *Cômodo* da névoa passam por eles). Cada parede tem o seu desenho: no painel da ferramenta *Paredes*, *Desenho* escolhe o das próximas (com amostra); o modo *Trocar desenho* muda o das paredes que você arrastar por cima, e *Todas* muda todas da cena (Ctrl+Z desfaz). Porta numa cerca, sebe, arame ou muro baixo vira **portão de cerca**; numa grade ou muralha, **portão de ferro**. Paredes de sessões antigas continuam com o desenho da cena. Vai no arquivo de sessão.

### Alterado
- **Dado explosivo na animação:** em `3d6!`, os dados 3D rolam primeiro os 3; os que tiraram o máximo ficam à vista um instante e só então rolam os extras (e os extras dos extras), em vez de cair tudo de uma vez.
- **Excluir aliado:** a confirmação agora diz com todas as letras que a exclusão é permanente (ficha, magias, itens) e que não precisa excluir quem só saiu da mesa; o botão virou *Excluir para sempre*.
- **Painel Construir (mestre):** Paredes, Tochas, Baús, Objetos e Pincel de efeitos saíram da barra do mapa e foram para o painel *Construir*, na aba *Mapa* (entre *Cenas* e *Mapa*). As opções de cada ferramenta aparecem dentro do painel, em vez de cobrir o mapa. A barra fica com o que se usa jogando (Mover, Régua, Área, Ping, Desenho e Névoa). Os atalhos (G, L, J, O, E) continuam e trazem a aba *Mapa* sozinhos; trocar de aba volta para *Mover*.

### Corrigido
- **Cancelar ao pôr um baú:** fechar a janela de um baú recém-posto sem salvar (Cancelar, X ou Esc) tira o baú do mapa.

## [2.12.0] - 2026-11-03

### Adicionado
- **Regra da mesa *Efeitos só na sua vez*:** ligada pelo mestre, em combate o jogador só fixa ou transforma efeitos de mapa na vez dele. Desligada, continua livre, como as outras regras.
- **Cor do grid por cena:** no painel *Mapa*, abaixo de *Mostrar grid*, o mestre escolhe a cor das linhas (preto, branco, pergaminho, bronze… ou qualquer outra). Ajuda em mapa muito escuro ou muito claro. Vai no arquivo de sessão.
- **Desfazer (Ctrl+Z) em desenhos e tochas:** além das paredes, agora desfaz desenho livre, setas e círculos (inclusive uma passada da borracha) e as tochas fixas (pôr, arrastar e apagar). Cada ferramenta tem o seu botão *Desfazer* e o Ctrl+Z desfaz o último dela; com outra ferramenta, o último que você fez no mapa. Jogadores também desfazem as próprias setas.
- **Ataques no template:** no bestiário, o mestre dá ataques prontos ao template (Martelo de pedra +4, 1d6+2); os mobs e NPCs criados com ele já vêm com os ataques na ficha e no painel *Dados*, para rolar o de cada um. Mob e NPC novos também aceitam ataques no formulário.
- **Dano em magias e habilidades:** magias (ao lado da nota) e recursos (Sopro 6d6) guardam o dano, com um botão que rola na ficha.
- **Nome no log:** rolagens de ataque, magia e habilidade mostram o que rolou ("Martelo de pedra · Dano").
- **Configurações:** a engrenagem no topo junta as opções. *Mesa* (só o mestre): regras da mesa, rolagens fora de combate e o que os jogadores veem. *Este dispositivo* (todos): idioma, volume, animação dos dados, efeitos reduzidos e câmera seguindo a vez. As regras da mesa saíram da aba *Mesa* e foram para lá.
- **Regra da mesa *Esconder dano e cura dos inimigos*:** ligada, os jogadores param de ver os números de dano e cura que sobem dos mobs e NPCs; os dos aliados continuam, e o mestre vê tudo.
- **Dois ambientes ao mesmo tempo:** o painel *Som* ganhou o *Segundo ambiente* (chuva lá fora e taverna, por exemplo), com volume próprio e a música por cima.
- **Levar o grupo ao abrir uma cena:** marcando a opção no painel *Cenas*, depois de abrir a cena o mestre clica no mapa e todos os personagens (e invocados) chegam juntos em volta do ponto.
- **Armas no inventário:** na aba *Itens*, um item com bônus de ataque e/ou dano é uma arma ("Machado de batalha +5 · 1d8+3"), com o botão *Empunhar*: empunhada, aparece em *Ataques* e nos ataques rápidos do painel *Dados*; guardada, continua só no inventário. Os itens agora também se editam (lápis).
- **Baús no mapa:** a ferramenta *Baús* (tecla J, só do mestre) põe baús nas casas, em três desenhos (arca de madeira, baú de ferro, arca ornamentada). Cada baú tem nome, pode ficar *Trancado* (cadeado à vista) ou *Invisível* (só o mestre vê) e guarda o loot: moedas, itens e armas. Arrastar muda de casa; clicar abre o editor; Ctrl+Z desfaz. Os jogadores não veem o que tem dentro, nem o baú coberto pela névoa. Vai no arquivo de sessão e fica em cada cena.
- **Pincel de efeitos (mestre):** a ferramenta *Pincel* (tecla E) pinta qualquer efeito pelo mapa, casa a casa (fogo, graxa, gelo, teia, uma cor…), com pincel de 1, 3×3 ou 5×5, *Apagar* e *Desfazer* (Ctrl+Z). A borda sai esfumaçada e animada, como nos outros efeitos. O mesmo tipo vira um efeito só em *Efeitos no mapa* ("Fogo (pintado)"), onde se liga, desliga, transforma (a graxa pintada pega fogo inteira) e remove. Fica até o mestre tirar; a névoa esconde dos jogadores a parte coberta. Vai no arquivo de sessão e fica em cada cena.
- **Abrir baús e dividir o loot:** clicar num baú (com *Mover*) abre ele na tela de todos ao mesmo tempo. Começa uma contagem (o mestre escolhe os segundos em *Configurações → Mesa*; 0 = sem contagem) em que ninguém leva nada: cada um marca *Quero* no que quer. No fim, quem quis sozinho leva; quando mais de um quer a mesma coisa, o sistema rola d20 de cada um e mostra o resultado (pilhas são distribuídas uma a uma pela ordem do d20; moedas divididas igual, a sobra para o maior). O que ninguém quis fica com *Pegar*. O mestre pode *Dar para…* qualquer coisa a qualquer momento e *Encerrar contagem*. Tudo vai para a ficha (moedas, aba Itens; armas chegam como itens que se empunham) e para o log. Baú trancado só o mestre abre.

### Alterado
- **Ícone novo do app:** o dadinho virou o d20 de bronze da tela de entrada numa placa de couro com cantoneiras, no executável, na barra do Windows, na tela de abertura e na aba do navegador.
- **Dicas em pergaminho:** os tooltips de todo o app viraram um pergaminho com tinta escura e filete de bronze. Nas ferramentas do mapa, a dica traz o nome e a tecla de atalho em cima e a explicação embaixo.
- **Tochas fixas menores:** os desenhos da tocha fincada e da tocha de ferro ficaram com metade do tamanho (antes, do tamanho de um token) e o braseiro, de uma casa. A luz continua a mesma.
- **Ficha completa em janela própria (computador):** dois cliques no seu boneco (no mapa, na lista de aliados ou na iniciativa) ou o botão *Ficha* abrem a ficha inteira numa janela grande, com espaço: vida, atributos, condições e descrição de um lado; magias (agrupadas por círculo), recursos, ataques e itens do outro; *Editar* e *Mais* também ficam lá. O painel *Selecionado* virou um cartão de combate enxuto, com o que se usa a cada rodada: vida, CA e atributos, condições, espaços de magia e os contadores dos recursos. O jogador abre a ficha dos próprios personagens, invocados e pets; o mestre, a de qualquer um, inclusive mobs e NPCs. No celular nada muda.
- **Ataques e magias no painel *Dados* com busca:** os botões de ataque viraram um campo *Ataques de…* em que se escolhe (ou digita parte do nome e Enter); embaixo, o campo novo *Magias de…*, com as magias que têm o que rolar. Escolher rola o d20 com o bônus e deixa o dano pronto. A magia ganhou o campo **Acerto** (bônus de ataque mágico, +7): com ele, rola como um ataque; sem ele (Bola de fogo, que é resistência do alvo), escolher só põe o dano no campo. Sem ataques ou magias com dano, o campo não aparece. Vai no arquivo de sessão.
- **CA opcional:** personagem, mob, NPC e template podem ser criados sem CA (há sistemas que não usam). Sem CA, a ficha simplesmente não mostra a caixinha.
- **Campo de dano limpo depois de rolar:** no painel *Dados*, rolado o dano, o campo volta vazio (com o exemplo), em vez de guardar o último dano para o próximo ataque.
- **Efeitos no mapa sem texto escrito, no idioma de quem vê:** o nome do efeito saiu do mapa e aparece ao passar o mouse (no celular, tocando nele), num rótulo de pergaminho com duração, concentração e quem conjurou. Efeito sem nome próprio mostra o tipo no idioma de cada um ("Eletrificado (pintado)" vira "Electrified (painted)" em inglês), inclusive no painel *Efeitos no mapa* e nos avisos do log; nome digitado continua como foi escrito.
- **Topo mais limpo:** os botões de idioma e de volume saíram do topo; os dois estão em *Configurações* (a engrenagem). Na tela de entrada, o idioma continua.
- **Mesa de couro por padrão:** em volta do mapa, jogo novo começa com o tapete de couro da tela de entrada (antes, madeira). Sessões salvas abrem como estavam, e a madeira continua no painel *Mapa*.

### Corrigido
- **Botões de rolar da ficha ignoravam a trava:** os ataques salvos (acerto, dano e crítico), os testes de atributo e o teste contra a morte pareciam liberados fora da vez ou com as rolagens travadas pelo mestre. O servidor já recusava a rolagem; agora os botões ficam apagados como no painel *Dados*, e a dica diz o porquê.

## [2.11.0] - 2026-10-30

### Adicionado
- **Andar com o mapa pelo teclado:** segurando **W, A, S, D**, o mapa anda em qualquer ferramenta, sem precisar voltar ao *Mover* (dá para ir traçando parede e andando).
- **Tochas fixas no mapa:** a ferramenta *Tochas* (tecla L, só do mestre) deixa pôr tochas em qualquer ponto do mapa, sem encaixar no grid, em três desenhos à escolha: tocha fincada, tocha de ferro e braseiro. É só escolher o desenho e clicar no mapa, ou arrastar o desenho até lá; depois, arrastar a tocha muda o lugar, e a borracha ou *Apagar todas* tiram. A luz é a mesma da tocha dos tokens (20 ft fortes e mais 20 de meia-luz, tremulando): clareia a noite e, com a visão dos personagens, é vista de longe. Coberta pela névoa, os jogadores não a recebem. É de cada cena e vai no arquivo de sessão.

### Alterado
- **Atalhos que mudaram de tecla**, para liberar W, A, S, D: *Área* agora é **Q**, *Paredes* é **G** e o dano no token selecionado é **X**.

### Corrigido
- **Coluna da esquerda empurrava o mapa:** ao arrastar, recolher ou abrir a coluna da esquerda, o mapa andava junto. Agora ele fica parado na tela e a coluna passa por cima, como já acontecia na da direita.
- **NPC já encontrado:** com a visão dos personagens, o NPC que o grupo já viu continua à vista com o próprio token, sem virar "?", mesmo sem ninguém por perto. Ele some para os jogadores quando o mestre cobre o lugar (ou *Cobrir tudo*) ou o oculta. O "?" fica só para os mobs.
- **Travadinhas ao abrir portas:** mesmo sem névoa, cada mudança no mapa redesenhava todos os painéis e a imagem do mapa, o que engasgava a tela nos aparelhos mais fracos. Agora mudar porta, parede, desenho ou névoa só redesenha o que mudou no mapa.
- **Travadinhas com a névoa ligada:** a tela congelava por um instante nos outros aparelhos quando a névoa liberava parte do mapa, quando uma porta abria e a cada mudança na mesa, porque a máscara da névoa era refeita inteira a cada envio. Agora ela só é refeita quando o que se vê muda, e essa conta ficou bem mais leve.
- **Dados 3D que não apareciam:** se um dos sons dos dados não terminasse de carregar (celular em economia de bateria ou de dados, arquivo que empacava), nenhum dado aparecia nem soava até recarregar a página. Agora os dados rolam mesmo sem o som, e o que faltou tenta carregar de novo no próximo toque na tela.

## [2.10.0] - 2026-10-29

### Adicionado
- **Efeito Luz sagrada:** efeito de mapa novo (em *Fixar como efeito*), no espírito dos *Espíritos Guardiões*: brilho dourado no meio da área, riscos de luz girando no chão, fagulhas subindo e seis luzinhas cor de chama rondando perto da borda, com rastro, o que ajuda a ver até onde a área vai. Com *Anda junto com quem conjurou*, acompanha o token.
- **Setas dos jogadores:** a ferramenta *Setas* (tecla B) deixa o jogador desenhar setas no mapa para a mesa ver ("vou por aqui"), na cor que escolher. Cada um apaga as próprias (borracha, *Desfazer* ou *Apagar minhas setas*) e o mestre apaga as de todos; com mais de 10, a mais antiga do jogador some. Vão no arquivo de sessão.
- **Botão Levantar:** personagem caído ganha o botão *Levantar* ao lado do "Caído" no painel *Selecionado* e no menu do token: volta com 1 de vida e zera os testes contra a morte. Curar continua levantando com o valor da cura.
- **Alcance da visão por cena:** com a névoa e a *Visão dos personagens* ligadas, o mestre escolhe ao lado até onde os personagens enxergam nesta cena: 30, 60 ou 120 ft (igual para todos), ou *Pela luz do clima*, como antes (dia 120 ft, noite 20, com tocha e visão no escuro). Em mapa grande e aberto, o alcance fixo evita que o grupo veja o mapa inteiro. Vai no arquivo de sessão.
- **Números de dano e cura no mapa:** quando a vida de um token muda, sobe dele um número, "−12" em vermelho ou "+8" em verde, e no dano o token treme e pisca vermelho. Vale para todo mundo, inclusive nos mobs: o jogador vê quanto o goblin levou, nunca a vida dele. Mob oculto ou coberto pela névoa não mostra nada para os jogadores. Troca de fase do chefe não vira "cura".
- **Ataques salvos na aba Dados:** os ataques salvos na ficha (Selecionado → Ataques) aparecem no painel *Dados* como botões "Ataques de Thorin": um clique rola o ataque (com a vantagem ou desvantagem escolhida e as travas de turno) e deixa o dano pronto no campo de baixo, com o crítico marcado se sair 20. Para o mestre, valem os ataques de quem está em *Rolar como*.
- **Cartão Preparar a mesa:** numa sessão nova, o mestre vê no topo da aba *Combate* os três passos para montar a mesa (Mapa, Monstros, Convidar jogadores), com progresso. Clicar num passo abre a aba e o painel certos (que piscam); os passos se marcam sozinhos e o cartão some quando a mesa está pronta, ou com *Pular*. *Usar só o grid* dispensa a imagem do mapa.
- **Atalhos de teclado:** a tecla **?** (ou o botão de teclado na barra do topo) abre a lista. Ferramentas do mapa por letra (V mover, R régua, A área, P ping, B desenho ou setas; o mestre também W paredes e F névoa), +/− e 0 para o zoom e enquadrar; no token selecionado, D e C abrem o menu já no dano ou na cura, K nas condições, Enter abre o menu, setas andam uma casa, T tocha, H esconde (mestre), Del remove e Esc tira a seleção; N e Shift+N passam o turno (mestre). Os tooltips das ferramentas e o menu do token mostram as letras. Nada dispara com o foco num campo de texto.
- **Menu de contexto no token:** botão direito num token (no celular, tocar e segurar) abre um menu com a vida rápida (digite o valor: Enter aplica dano, Shift+Enter cura), as condições em medalhões (clicar liga e desliga; embaixo, outra condição com rodadas), ver no painel, tocha, esconder dos jogadores (mestre), tirar do mapa e remover. O jogador vê as ações só nos próprios personagens.
- **Tela de entrada nova:** o fundo é o tapete de couro da mesa à luz de uma vela (luz quente que oscila, bordas no escuro e fagulhas subindo). O cartão virou uma placa de couro com cantoneiras nos quatro cantos, o d20 flutua com um halo, o título ganhou um degradê de ouro e o papel (Mestre ou Jogador) aparece numa fita. A arte própria de fundo (`login-bg`) continua valendo. Com *Reduzir efeitos*, nada anima.
- **Avisos no estilo do jogo:** os avisos rápidos viraram uma placa de couro com cantoneiras e um medalhão com ícone na cor do tipo: bronze (aviso), verde-cobre (confirmação, novo: sessão salva ou carregada, mapa enviado, som adicionado) e sangue (erro, que treme ao chegar). Entram subindo e têm um fio que mostra o tempo até sumir, parado enquanto o mouse está em cima. O "Desfazer" ganhou ícone.
- **Estados vazios:** painéis e listas sem conteúdo mostram um medalhão com o ícone do assunto, um título curto (ex.: "Nada selecionado", "Sem combate") e a orientação de sempre, numa área tracejada; nas listas pequenas (mobs, NPCs, log, ataques, itens, sons) numa linha só.
- **Painéis com cara de couro:** os painéis ganharam textura de couro (grão fino e manchas de uso), moldura dupla com um filete de bronze por dentro, rebites nos cantos e um filete duplo depois do título; as colunas, o mesmo grão mais fraco. As divisórias com nome viraram uma linha de bronze com o nome em Cinzel entre losangos.
- **Microanimações na interface:** botões afundam ao clicar e o principal tem relevo e um reflexo ao passar o mouse; nas listas, um filete de bronze aparece à esquerda no hover, quem entra desliza e a vez nova pisca de leve; o número da vida pula e pisca em vermelho (dano) ou verde (cura); o selo da rodada gira quando muda. *Reduzir efeitos* (e a opção do sistema de reduzir movimento) desliga todas.
- **Trilha de iniciativa no mapa:** durante o combate, uma faixa no topo do mapa mostra a ordem com os tokens do próprio mapa. A vez vem primeiro, maior, com halo dourado e o nome numa placa de ouro; depois quem vem em seguida e, passado o marcador da próxima rodada, apagados, os que já agiram. Grupo de mobs iguais aparece empilhado com "×3"; quem atrasou a vez ganha uma ampulheta; cada um tem a barrinha de vida (o jogador não vê a dos mobs). Clicar num token da trilha seleciona e leva a câmera até ele. A faixa tem largura máxima: com muita gente, o fim mostra "+N", que abre (passando o mouse ou tocando) a ordem inteira numa lista simples a partir da vez, com os seus personagens destacados e "Sua vez daqui a N". Mob oculto não aparece.
- **Partículas das condições:** além do medalhão, quatro condições ganharam uma animação leve em volta do token: bolhas verdes que sobem e estouram (*Envenenado*), estrelinhas girando em cima da cabeça (*Atordoado*), corações subindo (*Enfeitiçado*) e "Z" saindo do token (*Inconsciente*). Com *Reduzir efeitos*, nada aparece.
- **Crítico e falha no d20:** no 20 natural o resultado no mapa fica dourado, com um brilho que pulsa, o número salta com um reflexo e solta faíscas; no 1 natural a placa treme, pisca em vermelho e racha, e o número "cai". No log, a linha ganha um filete dourado ou vermelho e o d20 pintado; o crítico recém-rolado tem um reflexo que passa uma vez. O 20 natural passou do verde-cobre para o dourado. Com *Reduzir efeitos*, ficam só as cores.
- **Começo da vez:** quando a vez passa, o token de quem joga solta uma onda dourada. A opção **Câmera segue a vez** (na barra do mapa, de cada um e desligada por padrão) faz o mapa deslizar até quem está jogando a cada troca de turno.
- **Tokens com moldura de metal:** todo token no mapa ganhou uma moldura forjada com rebites e relevo: bronze nos aliados, ferro nos mobs e prata nos NPCs (o formato continua dizendo o lado), e a cor do token aparece numa faixa fina por dentro. Na vez, o token ganha um halo quente e um contorno aceso com luzes girando; selecionado, um tracejado que anda em volta; caído, o retrato fica cinza com uma caveira. Com *Reduzir efeitos*, nada anima.
- **Placas de nome no mapa:** ao passar o mouse, selecionar ou arrastar um token, o nome aparece numa plaquinha de metal embaixo dele (bronze nos aliados, ferro nos mobs, prata nos NPCs, menor nos pets e invocados); assim tokens lado a lado não ficam com os nomes um por cima do outro. O chefe mostra o nome sempre, numa fita de pergaminho com filetes de ouro e rubis. Mobs repetidos (Goblin 1, 2, 3…) mostram sempre o número num escudinho dentro do token, no canto de cima à esquerda, e o nome inteiro na placa ao passar o mouse. O texto flutuante do hover agora mostra só "(oculto)" e a distância ao arrastar.
- **Condições com ícone no token:** cada condição aparece num medalhão com ícone (frasco de veneno, estrelinhas de atordoado, algemas, olhos vendados…) em arco pelo lado direito do token, no lugar do selo com o número. Concentração tem o aro azul; condição digitada à mão ganha um brilho. Se não couber, o último medalhão mostra "+2". Nomes e rodadas ficam no painel *Selecionado* (o texto das condições saiu de cima do token).
- **Barra de vida com cara de jogo:** no mapa, nas listas e no painel, a barra virou uma pílula de calha funda com fio de bronze, marcas a cada 25% e losangos nas pontas. Ao tomar dano, a vida desce rápido e o pedaço perdido fica claro por um instante antes de sumir devagar (dano fantasma); a cura dá um brilho verde; a vida temporária aparece como um escudo azul listrado. O chefe tem barra própria: placa de ferro escuro com pontas em chanfro, filete de ouro, vida em carmesim e rubis. Com *Reduzir efeitos*, nada anima.
- **Mesa em volta do mapa:** o que fica fora da imagem do mapa virou uma mesa, e o mapa fica "pousado" nela com sombra projetada e a borda levemente escurecida, como papel na mesa. Três mesas por cena, no painel *Mapa*: **madeira escura** (padrão), **tapete de couro** (com costura em volta do mapa) e **ardósia**. O grid continua sobre a mesa, para os tokens fora da imagem. A área do mapa ganhou uma **vinheta** (bordas escurecidas, luz de cena no centro). Vinheta e borda do mapa somem com *Reduzir efeitos*. Vai no arquivo de sessão.
- **Paredes e portas com textura:** as paredes ganharam desenho de verdade, em três estilos escolhidos por cena nas opções da ferramenta *Paredes*: **pedra lavrada** (blocos em duas fiadas, para masmorra e castelo), **rocha bruta** (contorno irregular com rachaduras, para caverna e ruína) e **madeira** (tábuas com veios e esteios pregados, para casa e paliçada). As portas são de madeira vista de cima, com cintas de ferro, rebites e argola, entre batentes que acompanham o estilo da parede; aberta, a folha gira na dobradiça e um arco pontilhado mostra o caminho. O mestre vê a trancada com um cadeado vermelho e a secreta translúcida com contorno violeta. A espessura é proporcional ao tamanho do quadrado. Vai no arquivo de sessão.
- **Espessura das paredes:** nas opções da ferramenta *Paredes*, o controle *Espessura* define a grossura das próximas paredes e portas, de 0,1 até 1 quadrado (muralha grossa por fora, paredes finas por dentro). Cada parede guarda a sua, inclusive no *Desfazer* e no arquivo de sessão. A névoa e a visão continuam bloqueando pela linha do meio da parede.
- **Portas duplas:** duas portas em linha que se encostam numa ponta viram uma porta dupla: as dobradiças ficam nas pontas de fora e as duas folhas abrem para o mesmo lado, cada uma para a sua ponta.
- **Paredes em traço livre:** na ferramenta *Paredes*, a opção *Livre* deixa as pontas da parede (ou porta) em qualquer ponto do mapa, não só nos cantos do grid; *Nos cantos* continua como antes. A névoa, o cômodo e a visão dos personagens respeitam as paredes livres do mesmo jeito.
- **Desfazer nas paredes:** o botão *Desfazer* (ou Ctrl+Z com a ferramenta *Paredes*) volta a última parede ou porta colocada, ou traz de volta a última apagada com a borracha (com o estado da porta). Guarda até 50 passos neste navegador; *Apagar todas* não entra.
- **Chefe:** no formulário de mob, NPC e template, a marca *Chefe* dá ao token uma moldura de carta de jogo: ferro escuro com um arco gótico no alto, um filete de ouro que corre a borda e se enrola em volutas nas quinas, rubis lapidados e uma caveira de ouro embaixo. Todos veem a moldura (as fases continuam só com o mestre). Vai no arquivo de sessão.
- **Pôr mobs sem sair do combate:** o botão **+** no painel *Mobs* (aba Combate) abre o bestiário numa janela, com as mesmas opções da aba Mesa (quantidade, *+ Mobs*, *+ NPC*, ocultos, avulso e template). Ao adicionar, a janela fecha e os mobs novos aparecem na lista, prontos para arrastar ao mapa.
- **Faixa para quem chega com o combate andando:** o jogador cujo personagem está sem iniciativa ou fora do mapa vê no topo da ficha "O combate já começou", com os botões que faltam (*Rolar iniciativa*, *Colocar no mapa*). A faixa some quando os dois estiverem feitos.

### Alterado
- **Limpar campo mudou de lugar:** saiu da barra do topo (onde ficava ao lado dos controles do dia a dia) e foi para a aba *Mesa*, no painel *Sessão*, junto de Salvar e Carregar. Continua pedindo confirmação.
- **Painel Selecionado mais enxuto:** as ações de menos uso (tirar ou colocar no mapa, invocar, tocha, alcance e ocultar) ficaram num menu **Mais**; o **Remover** ficou sozinho do outro lado, longe do clique distraído. O alcance abre a mesma janelinha de antes.
- O botão *Reduzir o clima* virou **Reduzir efeitos** e fica sempre na barra do mapa: além do clima, ele para as animações do mapa (números, onda da vez, brilhos, fumaça da névoa, partículas).
- **Tokens um pouco menores** (76% da casa em vez de 86%): com a moldura, a barra de vida e os selos, cada token cabe na própria casa e tokens vizinhos não se encostam mais. O tamanho no grid não muda: uma criatura média continua ocupando uma casa. Tudo em volta do token (barra de vida, medalhões de condição, selos, placa de nome, textos) acompanha o tamanho do quadrado do grid, sem tamanho mínimo: com o quadrado pequeno, use o zoom para ver de perto.
- O painel *Mobs na batalha* passou a se chamar só *Mobs*, como *NPCs* e *Aliados*.
- **Borracha de verdade:** no desenho e nas paredes, a borracha apaga só por onde passa, arrastando (um círculo mostra o tamanho dela). O traço livre e a parede são cortados; seta, círculo e porta tocados somem inteiros. No desenho, o tamanho da borracha é escolhido no lugar da espessura (pequena, média, grande). Nas paredes, *Desfazer* volta a passada inteira.
- Em português, **"round" virou "rodada"** em toda a interface (iniciativa, trilha, condições e efeitos com duração, barra do topo). Rodada é a volta inteira da iniciativa; turno continua sendo a vez de cada um.
- **Casa do grid até 1000 px** (antes 400), para mapas muito grandes; o controle do tamanho ficou em escala que dá precisão nas casas pequenas e alcance nas enormes.
- **Tablet e celular:** *Destacar o log* deixa o log flutuando sobre a mesa em vez de abrir outra aba do navegador.
- Enquanto os dados 3D de uma iniciativa rolam, o número dela fica escondido (um dado girando no lugar) no painel *Iniciativa* e na trilha: o mestre não vê o resultado antes da animação.

### Corrigido
- **Cobrir tudo** na névoa escondia os inimigos mas deixava um "?" no lugar de cada um (só sumiam no segundo clique). Agora some tudo de uma vez; cobrir com o pincel ou o cômodo também não deixa mais "?".
- **Mob ou NPC caído:** só o mestre via a caveira; agora todos veem que caiu (sem receber a vida).
- Depois de trocar de cena (ou com a conexão caindo no meio do envio), um jogador podia ficar sem a imagem do mapa até recarregar a página. Agora o app percebe que a imagem ficou para trás e pede de novo; imagem que o tablet não consegue abrir é tentada outra vez.
- Efeito fixo num token e o alcance (aura) só acompanhavam depois de soltar o token; agora andam junto enquanto ele é arrastado.
- Janelas (como o *Sobre*): o título e o X desciam junto com o texto ao rolar; agora ficam presos no topo.

## [2.9.0] - 2026-10-28

### Adicionado
- **Sobre:** clicar na versão, ao lado do nome no topo (no celular, *Sobre* no menu ☰), abre a janela com versão, autor, o que o app é, os créditos e licenças das bibliotecas, fontes e ícones usados, e a nota de que o projeto é independente, sem ligação com editoras de RPG.
- **Visto por último aqui:** com a *Visão dos personagens* da névoa ligada, um inimigo que sai da vista do grupo (porta que fecha, ele que anda para o escuro, o aliado que se afasta) deixa um **?** vermelho pulsando, com o nome dele, no último lugar em que foi visto. A marca fica legível até à noite. Ela some quando alguém volta a ver aquele lugar (esteja o inimigo lá ou não), quando ele reaparece, sai da batalha ou é ocultado pelo mestre. O mestre vê a marca mais apagada. *Cobrir tudo* limpa as marcas, e elas vão no arquivo de sessão.
- **Tochas:** aliados, NPCs e mobs podem acender uma tocha pelo botão *Tocha* no painel *Selecionado*. O jogador acende a do próprio personagem e o mestre, a de qualquer um. O token ganha um selo com uma chama tremulando, a lista mostra um ícone de chama e o mapa ganha um brilho quente e tremulante: 20 ft de luz forte e mais 20 de meia-luz. À noite (e no luar ou no entardecer) a tocha **ilumina de verdade**, porque o escurecimento do clima se abre em volta dela. Com a *Visão dos personagens* da névoa ligada, quem segura a tocha enxerga 40 ft no escuro, e a área iluminada por qualquer tocha, até a de um inimigo, aparece de longe para quem tem linha de visão até ela: um goblin com tocha no fim do corredor escuro é visto. Mob oculto não ilumina, para não se entregar. Vai no arquivo de sessão.
- **Visual da névoa de guerra:** a névoa é fumaça de verdade, em duas camadas que derivam devagar em direções diferentes. Para os jogadores é uma escuridão densa com reflexos violeta; para o mestre, uma bruma cinza translúcida. A borda entre o que se vê e o que está coberto ficou esfumaçada e irregular, com fiapos que avançam um pouco além das casas, em vez de quadrados. O formato não treme ao pintar nem ao andar. A área explorada é a mesma fumaça, mais rala. Com *Reduzir o clima* a fumaça fica parada.
- **Névoa de guerra (parte 3, visão dos personagens):** na ferramenta *Névoa*, a opção *Visão dos personagens* faz cada aliado no mapa revelar em volta dele. Paredes e portas fechadas bloqueiam a linha de visão: abriu a porta, enxerga para dentro pelo vão. O raio vem da luz do clima: dia 120 ft, entardecer 60, luar 30 e noite 20 (a tocha); com *Visão no escuro*, 60 ft no escuro. O que algum aliado já viu fica **explorado**: o mapa, as paredes e os efeitos continuam à mostra, escurecidos, mas sem os inimigos de agora, que só aparecem enquanto alguém está vendo. A visão é da mesa toda (o que um vê, todos veem). O que o mestre revela à mão continua sempre visível, e *Cobrir* e *Cobrir tudo* apagam também o explorado. Vai no arquivo de sessão.
- **Névoa de guerra (parte 2, revelar o cômodo):** na ferramenta *Névoa*, o modo *Cômodo* revela (ou cobre) com um clique tudo o que está dentro da sala, até as paredes e as portas fechadas. Vale também para paredes diagonais. Porta aberta deixa passar para o outro lado. Se a área não fecha, o app avisa em vez de revelar o mapa inteiro.
- **Névoa de guerra (parte 1, pintada pelo mestre):** ferramenta *Névoa* na barra do mapa. Com *Névoa nesta cena* ligada, o mapa começa todo coberto para os jogadores, e o mestre revela ou cobre arrastando com o pincel (1×1, 3×3 ou 5×5 casas) ou com um retângulo. *Revelar o mapa* abre todas as casas da imagem e *Cobrir tudo* fecha de novo. O mestre vê através da névoa, como uma bruma cinza. Os jogadores veem escuro, e mobs, NPCs, efeitos, desenhos e paredes que estão inteiros na parte coberta nem chegam a eles. Os aliados sempre aparecem. Cada cena tem a sua névoa, que vai no arquivo de sessão; *Limpar campo* desliga.
- **Chefe com fases:** no formulário de mob, NPC ou template do bestiário, o mestre acrescenta fases (*+ Fase*, até 5 além da primeira), cada uma com a vida e, se quiser, nome e CA novos. Quando a vida da fase atual zera, a próxima começa com vida cheia (o dano que sobrou não passa) e o log avisa: "Avanthir passou para a fase 2: agora é Avanthir Enfurecido." O mestre vê "Fase 2 de 3" e as barras que ainda vêm no painel *Selecionado*; os jogadores veem só "fase 2" na lista, nunca a vida das fases. Vai no arquivo de sessão.
- **Efeitos que andam com o token:** ao fixar uma área como efeito, marque *Anda junto com quem conjurou* e a área acompanha o token dele quando ele anda, mantendo a mesma posição em relação a ele (aura do paladino, *Espíritos Guardiões*, um cone saindo dele). No painel *Efeitos no mapa*, o botão de corrente prende ou solta um efeito já fixado. Tirar o token do mapa e pôr de volta não leva o efeito junto. Vai no arquivo de sessão.
- **Regras da mesa:** painel novo na aba *Mesa* do mestre, com opções desligadas por padrão. **Movimento só na sua vez**: em combate, cada jogador só move (e coloca ou tira do mapa) os próprios tokens na vez dele, ou na vez de um invocado dele; fora de combate continua livre. **Invocar só na sua vez**: em combate, o jogador só invoca na vez dele. **Lembrete de escuridão**: com a luz em *Noite* ou *Luar*, o jogador cujo personagem não tem a marca nova **Visão no escuro** (no formulário do personagem) vê um aviso no mapa, que pode fechar até a luz mudar; o mestre vê quem está sem no painel *Clima*. Só informa. O mestre nunca é travado, a trava é conferida no servidor e o log avisa quando uma regra é ligada ou desligada. Vão no arquivo de sessão.
- **Mostrar para a mesa:** na aba *Mesa*, o mestre escreve um título e um texto e/ou escolhe uma imagem (carta, retrato, mapa do tesouro) e clica *Mostrar para todos*: abre por cima da mesa na tela de cada um (e no celular). Cada um fecha o seu e pode reabrir pelo botão *Ver o que o mestre mostrou* no topo; *Parar de mostrar* fecha para todos. Quem entra no meio também vê. O log avisa "O mestre mostrou: Carta do barão."
- **Rolagem secreta por um jogador:** na ficha de um personagem, o mestre clica num atributo e escolhe *Rolar à vista* ou *Rolar em segredo*. Em segredo, o teste (d20 + modificador do personagem) vai para o log só do mestre, marcado "Secreto" (ex.: Percepção sem o jogador saber que algo está escondido).
- **Descrição e notas do mestre:** todo combatente e todo template do bestiário têm uma **descrição** que todos veem ao clicar nele ("Avanthir, o Sábio: dragão ancião de neve…"), e o mestre tem **notas do mestre** (segredos, táticas), que os jogadores nunca recebem, nem o dono do personagem. Criar do bestiário leva a descrição e as notas do template para o mob ou NPC. As notas que o bestiário já tinha viraram as notas do mestre. Vão no arquivo de sessão.
- **Log de rolagens fora da mesa:** o botão do log no painel *Dados* abre o log direto numa janela própria, ao lado da mesa, para arrastar a outro monitor. O log fica num lugar só: com ele fora, a mesa mostra só *Trazer de volta*. Fechar a janela de fora (ou *Voltar para a mesa* nela) traz o log de volta ao painel. Se o navegador bloquear pop-ups, o log abre flutuando dentro da mesa, e arrastar essa janela para fora tenta de novo. Ela entra sozinha com o mesmo nome, atualiza ao vivo e não toca som nem repete avisos. Funciona no navegador e no app do mestre (fechar a mesa fecha a janela do log junto).
- **Recolher as colunas laterais:** botão com seta no meio da borda de cada coluna esconde a coluna inteira e dá o espaço ao mapa (o mesmo botão abre de volta). Arrastar a borda até o fim também recolhe: passando do limite, a coluna fica apagada na largura mínima e recolhe ao soltar (sem ficar abrindo e fechando durante o arrasto). Puxar a borda de uma coluna recolhida abre. Fica guardado no navegador; nada do que estava nos painéis se perde.
- **Cor do alcance/aura:** no popover do *Alcance*, escolha a cor do círculo (a do token, que é o padrão, ou bronze, vermelho, azul, verde e pergaminho). Com o círculo já no mapa, a cor muda na hora. Vai no arquivo de sessão.

### Alterado
- **Inglês e espanhol, parte 4 (log):** os avisos automáticos do log e dos avisos rápidos ("Regra da mesa ligada…", "Orc passou para a fase 2", "Thorin fez um descanso longo", condições e efeitos que acabam, invocados que somem, reação, transformações…) e os rótulos das rolagens automáticas (*Iniciativa*, *Reação*, *Ataque*, *Secreto*, recarga) aparecem no idioma de quem lê, e o autor "Mesa" e "Mestre" também. Cada um lê no próprio idioma, ao mesmo tempo. Logs de arquivos salvos antes disso continuam em português.
- **Inglês e espanhol, parte 3 (recusas do servidor):** as mensagens de erro que vêm do servidor ("Essa casa já está ocupada por Orc.", "Não é a sua vez.", "Arquivo inválido: mapa."…) aparecem no idioma de quem joga, com os nomes e números no lugar. São cerca de 180 mensagens e 140 rótulos traduzidos.
- **Inglês e espanhol, parte 2 (mapa, ambiente e mesa):** a barra e as ferramentas do mapa (régua, área, ping), os painéis *Mapa*, *Clima*, *Som*, *Efeitos no mapa*, *Sessão* e *Convidar jogadores*, as janelas de fixar e transformar efeito, *Limpar campo*, o volume, o aviso ao fechar o app, o log flutuante e os avisos de imagem e arquivo aparecem no idioma escolhido. Os nomes das listas também: tipos de efeito (Fogo, Teia…), climas, luzes e sons gerados. Um efeito novo sem nome ganha o nome do tipo no idioma de quem o fixou.
- **Inglês e espanhol, parte 1 (combate):** Iniciativa, Dados (inclusive pedidos de rolagem, reação e rolagens fora de combate), Selecionado, Condições, Magia, Invocar, Mobs, NPCs, Aliados, Bestiário, *Na sessão* e o log de rolagens aparecem no idioma escolhido. Os nomes das condições da lista também: quem escolhe *Prone* grava *Caído*, e cada um vê no próprio idioma. O que a mesa digita (nomes, notas, condições livres) continua como foi escrito.
- **Coluna do mestre em abas:** a coluna da esquerda do mestre virou quatro abas: *Combate* (iniciativa, mobs, NPCs, aliados, efeitos), *Mapa* (cenas e mapa), *Ambiente* (clima e som) e *Mesa* (bestiário, jogadores, sessão e convite). A aba não troca sozinha: se a vez mudar com outra aba aberta, *Combate* ganha um ponto. A aba escolhida fica guardada no navegador. Para os jogadores nada muda.
- **Descanso curto e longo:** pedem confirmação, ficam bloqueados para os jogadores durante o combate e aparecem no log ("Thorin (Ana) fez um descanso longo."). O mestre ganhou *Descanso* no painel *Aliados*, para dar o descanso curto ou longo a todos os aliados de uma vez.
- **"Conjurar" virou "Invocar":** o botão do painel *Selecionado* e os textos sobre criaturas chamadas (familiar, esqueletos…) passam a falar em *invocar*, *invocado* e *invocador*. "Quem conjurou" continua nos efeitos de magia no mapa (lá é lançar a magia).
- **Ping:** ganhou um botão próprio na barra do mapa (toque ou clique no ponto e a ferramenta volta para *Mover*); no computador, também Alt+clique ou o botão do meio do mouse. Segurar parado não pinga mais, nem no mouse nem no dedo: brigava com arrastar a visão e os tokens.

### Corrigido
- **Iniciativa rolada uma vez só:** o jogador podia rolar a própria iniciativa de novo quantas vezes quisesse, até no meio do combate, e mudar a ordem. Agora rola (ou digita o dado físico) uma vez; depois, mudar ou rolar de novo é com o mestre, ou com *Iniciativa de novo*, que zera todas e libera uma nova rolagem para cada um.
- **Nomes repetidos de mobs:** o bestiário e o *Invocar* numeravam cada um por conta própria e criavam dois "Zumbi 1". Agora o número continua do maior em uso na mesa (em qualquer cena): com Zumbi 1 a 3 invocados, o bestiário cria Zumbi 4 e 5.

## [2.8.1] - 2026-10-26

### Corrigido
- **iPhone e iPad:** música, ambiente e efeitos da mesa não tocavam com a chave de silencioso ligada (só o barulho dos dados soava). Agora o som da mesa toca como mídia, igual a um player de música (iOS 17 ou mais novo).

## [2.8.0] - 2026-10-26

Melhorias da mesa: ficha mais completa, combate mais fluido, mapa com cenas, desenho, paredes e portas, e o começo da tradução para inglês e espanhol. Arquivos de sessão salvos nesta versão só abrem na 2.8 ou mais nova.

### Adicionado
**Ficha**
- **CA e atributos** em aliados, mobs, NPCs, conjurados e no bestiário. Vida, CA e bônus de iniciativa são obrigatórios; FOR, DES, CON, INT, SAB e CAR são opcionais, com o modificador calculado (10 = +0, 12 = +1, 20 = +5). Com DES preenchida, o bônus de iniciativa acompanha o modificador dela (dá para mudar à mão). Jogadores não veem a CA nem os atributos de inimigos e NPCs.
- **Tamanho das criaturas:** Miúdo, Pequeno, Médio, Grande (2×2), Enorme (3×3) e Imenso (4×4), no formulário e no bestiário. O token cobre as casas, ninguém entra no espaço de uma criatura grande e ela não pousa em cima de ninguém; o miúdo divide a casa (fica no canto dela). Ao posicionar um conjurado, a régua mede da borda de quem conjurou.
- **Ficha em abas** no painel *Selecionado*: Magia, Recursos, Ataques e Itens (mob e NPC: Recursos e Ataques, só para o mestre). É pessoal: outros jogadores não veem.
  - **Recursos com usos** ("Fúria 3/3", "Ki 5/5"), que voltam no descanso curto, no longo ou só à mão, com os botões *Descanso curto* e *Descanso longo* (vida cheia, slots e recursos de volta, sem vida temporária). O *Restaurar tudo* virou *Descanso longo*.
  - **Ataques salvos** ("Machado grande +5 / 1d12+3"): um clique rola o ataque, o dano ou o dano de crítico.
  - **Inventário** com quantidade e nota, e **moedas** (PL, PO, PE, PP, PC).
- **Vida temporária:** botão *Temp.* na vida (o valor substitui o anterior, não soma). O dano tira dela primeiro; aparece como "+5 temp." e num trecho claro da barra de vida. Jogadores não veem a dos inimigos.
- **Testes contra a morte:** personagem com 0 de vida ganha três marcas de sucesso e três de falha (quem joga marca) e o botão *Rolar teste contra a morte*. Voltar a ter vida zera as marcas.
- **Teste de atributo pela ficha:** clicar num atributo rola d20 + modificador no log ("Thorin (Ana) · Teste de SAB").

**Combate**
- **A vez de cada um** (painel *Iniciativa*, para quem está na vez e para o mestre):
  - **Passar a vez:** o jogador encerra a própria vez e o turno avança ("Thorin (Ana) passou a vez" no log).
  - **Atrasar:** agir mais tarde no mesmo round, depois de alguém que ainda vai agir; o começo do turno (condições, efeitos) não desconta duas vezes.
  - **Ações do turno:** Ação, Ação bônus, Movimento e Reação para marcar o que já gastou; zeram no começo da vez seguinte.
- **Grupos de mobs na iniciativa:** mobs do mesmo template com a mesma iniciativa (como na *rolagem por template*) viram uma linha só, "Goblin 1–6", e **agem na mesma vez**: o *Próximo turno* passa pelo grupo inteiro, o começo da vez vale para cada um e *Atrasar* leva todos juntos. A linha abre para ver e editar cada um.
- **Lembrete de Concentração:** quem está com *Concentração* e toma dano gera o aviso "Teste de Concentração para Lia: CD 13" (metade do dano, mínimo 10), no log e na tela. De mob ou NPC, só o mestre vê. Só lembra: quem joga rola e decide.
- **Chefes:** recursos que voltam **no começo da vez** (ações lendárias) e com **recarga no d6** ("Sopro de fogo, recarga 5–6": no começo da vez do chefe, se estiver gasto, o app rola o d6 oculto e devolve o uso com 5 ou 6). Resistência lendária usa a volta no descanso longo.
- **Alcance / aura:** botão *Alcance* no painel *Selecionado* (5, 10, 15, 30 ft ou outro valor) desenha um círculo leve em volta do token, a partir da borda dele, visível para todos. Enquanto o token é arrastado, o círculo fica onde ele estava. Só visual: o app não confere quem está dentro.

**Mapa**
- **Vários mapas (cenas):** painel *Cenas* (só o mestre) para preparar outros mapas e trocar com um clique. Cada cena guarda imagem e grid, mobs, NPCs, efeitos, desenhos, paredes, clima e onde os aliados estavam; trocar guarda a atual como está e carrega a outra (só fora de combate; a iniciativa zera). Cena nova começa vazia com o mesmo grid. As cenas vão no arquivo de sessão; arquivos antigos abrem como uma cena só. O formato do arquivo passa a ser o 2: a 2.7 recusa abrir um arquivo da 2.8 (pede para atualizar) em vez de perder as outras cenas.
- **Desenho do mestre no mapa:** ferramenta *Desenho* (só o mestre) com traço livre, seta e círculo, cinco cores e três espessuras. Fica no mapa para todos até ser apagado (*Borracha* num desenho, *Desfazer* o último ou *Apagar tudo*), vai no arquivo de sessão e sai com *Limpar campo*. Com *Só eu vejo*, o desenho fica tracejado e os jogadores não recebem (anotação de armadilha, porta secreta).
- **Paredes e portas:** ferramenta *Paredes* (só o mestre) traça paredes e portas nas linhas do grid, de canto a canto. Qualquer um abre e fecha uma porta com um clique (ferramenta *Mover*); o mestre pode **trancar** (só ele abre) ou deixar **secreta** (os jogadores não veem até ele revelar). Só visual: não bloqueia movimento. Vão no arquivo de sessão e saem com *Limpar campo*.
- **Ping no mapa:** segure o clique ou o dedo parado num ponto (ou use Alt+clique) e ondas pulsam ali por uns segundos para todos, com o nome de quem marcou. O seu aparece em bronze; o dos outros, em azul.
- **Colocar no mapa pelo celular:** *Colocar no mapa* na Ficha troca para a aba Mapa; o primeiro toque marca a casa e o segundo confirma (*Cancelar* no aviso). Conjurados com *Escolher no mapa* também vão direto para o Mapa, com a régua até quem conjurou.

**Idioma**
- **Idioma da interface:** português, inglês ou espanhol, escolhido no ícone de idioma (tela de entrada, barra do topo e menu do celular); começa no idioma do navegador e vale só para quem escolheu. A tradução está começando: a tela de entrada, a barra do topo, o celular e as telas novas desta versão; o resto segue em português por enquanto.

### Alterado
- Com o mapa estreito (colunas laterais largas), a barra de ferramentas do mapa mostra só os ícones, para caber inteira.

### Corrigido
- Ao carregar uma sessão salva, um efeito transformado com *Quando acabar, volta a ser…* perdia o dono ao voltar ao estado anterior (o jogador deixava de controlá-lo).

## [2.7.0] - 2026-10-26

### Adicionado
- **Barulho dos dados:** ao rolar, os dados batem na mesa e uns nos outros, no ritmo da animação. Segue o volume de efeitos da mesa e o seu volume geral (mudo = sem barulho).

### Alterado
- Efeitos sonoros mais realistas: **trovão** (estalo que rasga e ronco que rola), **explosão**, **golpe de espada** (lâmina cortando o ar e o aço tinindo), **flecha** (o voo passando e o baque na madeira), **magia**, **raio elétrico** e **moedas**. Cada toque sai um pouco diferente.
- Ambiente **Tempestade**: trovões mais espaçados, uns perto e outros longe (mais baixos e abafados).

### Corrigido
- Tocar o ambiente sugerido pelo painel *Clima* não atualizava o seletor de *Ambiente* no painel *Som*.

## [2.6.0] - 2026-10-26

### Adicionado
- **Tela de celular e tablet para jogadores:** abas embaixo (Mapa, Ficha, Dados, Combate), topo compacto com "Sua vez!", abas na lateral com o celular deitado e opção de trocar para a tela de computador. O mestre continua na tela de computador. (E23)
- **Mapa no toque:** dois dedos aproximam e afastam (também no tablet deitado); régua e área funcionam com o dedo. (E23)

### Corrigido
- No iPhone, tocar na tela agora também libera o som da mesa. (E23)

## [2.5.0] - 2026-10-25

### Adicionado
- **Clima no mapa:** painel *Clima* do mestre com chuva, chuva forte, tempestade com relâmpagos (clarão e trovão juntos para todos), granizo, neve, nevasca, névoa, vento com folhas, tempestade de areia, cinzas, brasas, calor, vagalumes, luzes mágicas, esporos, pétalas e chuva de sangue, com intensidade e vento; luz da cena (dia, entardecer, noite, luar); sugestão do ambiente sonoro que combina. Botão para reduzir o clima em computadores mais fracos. (E26)
- **Rolagens fora de combate:** o mestre escolhe se os jogadores rolam livres, só quando ele pedir (o *Pedir rolagem* agora funciona fora de combate, ex.: "Percepção") ou se as rolagens ficam travadas. (E26)
- **Antispam de dados:** o jogador espera os próprios dados pararem antes de rolar de novo. (E26)

### Alterado
- O log mostra quem rolou sempre como **personagem (jogador)**: "Thorin (Jorge)", "Goblin 2 (Mestre)"; o mesmo nos dados 3D, na iniciativa e nos avisos. (E26)
- *Rolar como* do mestre já vem com o combatente **selecionado** no mapa (senão, o da vez; senão, Mestre). (E26)
- O log espera os dados 3D pararem para mostrar o resultado ("Rolando…" até lá). (E26)

### Corrigido
- O nome de um token no mapa ficava escondido atrás do token vizinho ao passar o mouse. (E26)

## [2.4.0] - 2026-10-25

### Adicionado
- **Som da mesa:** no painel *Som*, o mestre toca **música** e **ambiente** em loop (juntos, com troca suave) e **efeitos** de uma vez, e todo mundo ouve no próprio navegador, no mesmo ponto. (E25)
- **Sons gerados pelo app**, sem arquivo nenhum: chuva, tempestade, vento, fogueira, caverna, mar, riacho, noite (grilos), masmorra e batimento cardíaco; efeitos de trovão, explosão, golpe de espada, sino, gongo, tambores, flecha, magia, raio elétrico e moedas. (E25)
- **Pasta de sons do mestre:** músicas e efeitos próprios (MP3, OGG, WAV, M4A, FLAC…) em *Documentos/Jamal's Tabletop/Sons*, adicionados pelo painel ou copiados direto para a pasta. Opção `--sounds-dir` / `SOUNDS_DIR` para o servidor e o Docker. (E25)
- **Volume de cada um:** alto-falante na barra do topo com volume geral e mudo, só no seu computador (o mestre controla o volume de cada som para a mesa). (E25)
- Efeito no mapa **Ácido**: poça borbulhando que corrói o chão; sugestões de transformação para gás tóxico e solo molhado. (E25)

## [2.3.0] - 2026-10-25

### Adicionado
- **Transformar efeitos (mudança de estado):** no painel *Efeitos no mapa*, a mesma área muda de tipo: graxa ou teia pegam fogo, água ou solo molhado ficam eletrificados, gelo derrete, fogo apagado vira vapor… As transformações comuns aparecem primeiro, mas qualquer uma vale. Qualquer jogador transforma um efeito que está vendo (é a magia dele) e passa a controlá-lo; o log registra. Com *Quando acabar, volta a ser…*, o estado novo dura o tempo dado e depois a área volta ao que era (ex.: água eletrificada por 1 round). (E24)
- Efeitos novos: **Solo molhado** (piso encharcado com poças e pingos), **Eletrificado** (raios estalando), **Vapor**, **Lama** (com bolhas), **Chão chamuscado** (fuligem e brasas fracas; bom para depois do fogo) e **Gás tóxico** (névoa verde). (E24)

### Alterado
- **Efeitos do mapa animados e mais realistas:** fogo com chamas, fagulhas e fumaça; água com ondas e reflexos; névoa e vapor em camadas que se movem; brilho de óleo na graxa, orvalho na teia, folhas ao vento, cintilação no gelo, escuridão girando. A borda agora se esfuma em vez de cortar seco, com uma linha bem fraca marcando o limite exato da área. (E24)
- Ordem dos próximos entregáveis: Som (E25) vem antes de Celular e tablet (E23).

## [2.2.0] - 2026-10-25

### Adicionado
- **Dados rolando no centro do mapa:** cada rolagem rola em 3D, para todos que podem vê-la, e para no resultado sorteado pelo servidor, com o total em destaque por cima (20 e 1 naturais marcados). Os dados saem **na cor do token de quem rolou** (o personagem do jogador, o combatente do *Rolar como*; o mestre, em bronze). Rolagem oculta do mestre só anima na tela dele. *Animar rolagens*, no painel *Dados*, desliga só no seu navegador. (E22)
- **Log de rolagens destacável:** o botão ao lado de *Animar rolagens* abre o log numa janela que dá para arrastar e redimensionar; minimizar devolve o log ao painel *Dados*. A posição fica lembrada no navegador. (E22)

## [2.1.0] - 2026-10-25

### Adicionado
- **Mobs e NPCs ocultos** (furtividade, sala escura): só o mestre vê o token (translúcido, contorno tracejado); os jogadores não recebem nada dele. Ficam fora da iniciativa até o mestre revelar (olho na lista ou *Revelar* no painel *Selecionado*); revelados com a iniciativa em andamento, rolam e entram na ordem sem mudar a vez. Dá para criar já oculto (*Já entra oculto*, *Adicionar ocultos* no template). (E21)
- **Animais:** marca *Animal* no template, mob, NPC ou personagem mostra uma pata no token e na lista. Animal hostil continua mob (quadrado) e neutro continua NPC (hexágono). (E21)

- **Conjurados** (familiar, esqueletos, animais conjurados…): *Conjurar* no painel *Selecionado* cria um ou vários do lado de quem conjurou, ao lado dele ou onde você clicar no mapa (com a distância em pés até o conjurador), menores e com uma varinha. **Duração opcional** em rounds, contada no turno de quem conjurou: ao zerar, o conjurado some. Quem controla o conjurador controla os conjurados (o jogador move o familiar do personagem dele). Têm iniciativa própria, saem junto quando o conjurador é removido (o *Desfazer* traz todos) e, se marcados *Depende de concentração*, somem quando ele perde a Concentração. (E21)

### Alterado
- **Iniciativa só de quem está em campo:** *Rolar mobs e NPCs* virou *Rolar mobs em campo* e rola só os mobs no mapa e visíveis. NPCs (aliados ou neutros) entram quando o mestre rolar a de cada um. *Iniciativa de novo* rola os mobs em campo e os NPCs que já lutavam. (E21)

## [2.0.1] - 2026-10-25

### Corrigido
- **macOS:** o app aparecia como `jamals-tabletop.app` em vez de **Jamal's Tabletop**, e o comando de liberar a primeira abertura (`xattr`) do README não achava o app. O disco do `.dmg` também passa a se chamar "Jamal's Tabletop". Instruções de primeira abertura atualizadas para o macOS recente (o "botão direito → Abrir" não libera mais).
- **Windows:** abrir o `.exe` de novo com o app já aberto (ou ainda abrindo) apagava arquivos da mesa em uso; a imagem do mapa, entre outras coisas, parava de funcionar até fechar tudo. Agora um dado aparece na tela enquanto o `.exe` prepara o app (sem ele, parecia que o clique não tinha funcionado) e abrir de novo avisa que o app já está aberto, sem estragar a mesa.

### Alterado
- O app guarda as preferências (largura das colunas, painéis recolhidos, último nome usado…) numa pasta chamada *Jamal's Tabletop* (antes *@rpg/desktop*): na primeira abertura da 2.0.1 elas voltam ao padrão.

## [2.0.0] - 2026-10-24

A Fase 3 inteira: **app do mestre com janela própria**, **visual novo** ("Grimório sombrio"), NPCs e condições, dados no combate com trava por turno, áreas e efeitos de magia no mapa e **salvar/carregar sessão**.

**Por que 2.0:** o executável de console foi substituído por um app com janela, com arquivos de nomes e formatos novos (`.exe` portátil, `.dmg`, `.AppImage`), e a interface mudou por completo. A atualização não perde nada: até aqui nenhuma sessão era salva. Quem usa Docker só troca a tag da imagem.

### Alterado
- **O executável virou um app com janela própria** (Electron): dois cliques abrem o Jamal's Tabletop já na mesa, sem console nem navegador. Windows `.exe` portátil, macOS `.dmg`, Linux `.AppImage`. O executável antigo (Node SEA) foi descontinuado; Docker continua igual. (E12)
- **Visual novo, "Grimório sombrio":** paleta de tinta, couro e bronze com verde-cobre e sangue; painéis como placas com cantoneiras de bronze; títulos em Cinzel e texto em Alegreya Sans; ícones desenhados (Tabler) no lugar dos emoji. A tela de entrada e a marca do topo continuam, agora em bronze. Guia em `docs/design/guia-visual.md`. (E20)
- Tokens ganharam um contorno escuro fino, para se destacarem sobre efeitos (fogo, graxa…) e mapas de qualquer cor; o anel de seleção/turno ficou um pouco mais afastado. (E19)
- Rolagens do mestre agora são **ocultas por padrão** (desmarque "Rolagem oculta" para mostrar). (E16)
- Colunas laterais com no mínimo 260 px (antes 220): abaixo disso a iniciativa só mostrava a inicial do nome. Barra de rolagem das colunas mais fina. (E15)
- Botão do mestre no painel Aliados passa a "+ Aliado" (NPCs neutros têm seção própria); no bestiário, "+ Adicionar" virou "+ Mobs", ao lado de "+ NPC". (E15)
- O app agora se chama **Jamal's Tabletop**; os executáveis passam a `jamals-tabletop-<versão>-<sistema>-<arch>`, com "Jorge Mombach" como fabricante nas propriedades do `.exe` no Windows. (E13)
- Cada jogador cria **um personagem só**; para mudar nome, vida máxima ou mod. DES, use **✎ Editar**, agora no topo do painel *Selecionado*. O mestre continua criando quantos aliados quiser. (E13)
- Abreviações (DES, ft, Qtd., níveis de slot…) mostram explicação ao passar o mouse. (E13)
- Confirmações (remover personagem, encerrar combate, excluir template…) agora abrem uma janela do próprio app em vez do aviso do navegador. (E14)

### Adicionado
- **QR code** no painel *Convidar jogadores*: o jogador aponta a câmera do celular e entra. (E12)
- **Fechar o app com alterações não salvas** pergunta antes: *Salvar e sair* (grava o arquivo da sessão, por padrão em *Documentos/Jamal's Tabletop*), *Sair sem salvar* ou *Cancelar*. (E12)
- **Salvar e carregar sessão** (painel *Sessão*, mestre): baixa um arquivo `.json` com mapa, personagens, bestiário, mobs/NPCs, combate, condições, efeitos e log; carregar mostra um resumo e pede confirmação. Jogadores reencontram os personagens entrando com o mesmo nome. Arquivo inválido ou de versão mais nova é recusado com mensagem clara. (E18)
- Lembrete de salvar: o painel *Sessão* mostra "Não salvo" quando algo mudou desde o último salvamento, e fechar a aba do mestre nesse estado pede confirmação. (E18)
- **Efeitos persistentes no mapa:** *📌 Fixar como efeito* na ferramenta Área, com texturas próprias (Fogo, Água e Névoa animados; Graxa, Teia, Plantas, Raízes, Gelo, Escuridão) ou uma cor; ficam abaixo dos tokens. Duração em rounds contada no turno de quem conjurou, aviso ao acabar, vínculo com a *Concentração* do conjurador e painel *Efeitos no mapa* para ligar, desligar e remover. (E19)
- **Áreas de magia no mapa** (ferramenta *✦ Área*): cone, esfera, cilindro, linha e cubo com tamanho em pés, visíveis para todos como a régua. (E17)
- **Girar a imagem do mapa** em passos de 90° e **mudar o tamanho dela** (10%–400%) sem mexer no grid nem nos tokens. (E17)
- **Dados no combate:** blocos de *Ataque* (d20 + bônus, vantagem/desvantagem) e *Dano*; 20 natural no ataque aparece como "Crítico!" e marca *Crítico* no dano, que dobra os dados. O log agrupa as rolagens por turno ("Round 2 · Goblin 2"). (E16)
- **Trava por turno:** em combate, o jogador só rola na própria vez. Fora dela, rola quando o mestre faz um **pedido de rolagem** (ex.: "Resistência DES", uma vez por jogador, para todos ou alguns) ou ao usar a **Reação** (1 por round, até o turno mudar). O servidor recusa o resto com o motivo. (E16)
- **Rolar como:** a rolagem do mestre sai com o nome do mob/NPC da vez ("Goblin 2"); dá para trocar para outro combatente ou "Mestre". (E16)
- **Iniciativa de novo** (mestre): zera as iniciativas, rola mobs e NPCs e pausa o combate no mesmo round até os jogadores rolarem; *Retomar* continua o round. (E16)
- **NPCs neutros** (mestre): seção própria, criados avulsos ou pelo bestiário (botão *+ NPC* no template); token em hexágono; entram na iniciativa (o *Rolar mobs e NPCs* rola para eles também); jogadores os veem no mapa e na iniciativa, mas não a vida. (E15)
- **Condições** em qualquer combatente (lista do 5e + texto livre), com duração opcional em rounds que desconta no início do turno de quem tem; ao acabar, aviso para todos e registro no log. Aparecem no *Selecionado*, na iniciativa e como selo no token. O jogador põe e tira as do próprio personagem. (E15)
- **Visual novo e padronizado** (biblioteca Mantine): botões, campos, avisos e confirmações com o mesmo estilo em todo o app; fontes embutidas (funcionam sem internet). (E14)
- **Painéis laterais com largura ajustável:** arraste a borda entre a coluna e o mapa (duplo clique volta ao padrão; a largura fica salva no navegador). O mapa nunca fica com menos de 480 px. (E14)
- **Tamanho mínimo da tela (1024 × 640 px):** em janelas menores a página ganha barra de rolagem em vez de espremer os painéis. (E14)
- **Tela de entrada com arte:** emblema de d20 e fundo temático. (E14)
- Botão **Sair** na barra do topo: sai da sessão ou troca de nome sem perder o personagem, e o navegador para de entrar sozinho. (E13)
- README: como o jogador troca para a rede do mestre no Tailscale e o que fazer quando a página fica carregando para sempre. (E13)

### Removido
- Executável de console (Node SEA) e a janela preta com os endereços: o app com janela substitui os dois; os endereços e o link de mestre ficam no painel *Convidar jogadores*. (E12)

### Corrigido
- Dois tokens podiam ficar na mesma casa; agora o servidor recusa ("Essa casa já está ocupada por …") e, ao soltar da lista numa casa ocupada, o token vai para a livre mais perto. (E17)
- Contorno de seleção/turno deslocado nos tokens de inimigo. (E13)
- Painéis laterais cortando botões e textos (ex.: linhas da iniciativa, "Iniciar combate"). (E13)
- Slider de deslocamento do grid que, no final, fazia o grid voltar ao início. (E13)
- Mobs de template com nome longo perdiam o número ("Goblin 1" e "Goblin 2" ficavam iguais): agora o nome é encurtado antes do número. (E13)

## [1.1.0] - 2026-10-23

Primeira versão distribuída: quem vai mestrar só baixa e abre.

### Adicionado
- **Executável** para Windows, Linux e macOS (Node SEA): dois cliques sobem a sessão e abrem o navegador do mestre; nada para instalar. Ícone e versão nas propriedades do arquivo no Windows. (E10)
- **Imagem Docker** no GitHub Container Registry, com healthcheck e usuário sem privilégios. (E9)
- **Link de mestre** (`/?gm=<chave>`): entrar como mestre de outro dispositivo ou no Docker. Chave fixa com `GM_KEY`. (E8)
- Opções por variável de ambiente ou argumento: `--port`, `--max-players`, `--no-open`, `--gm-key`, `--no-gm-loopback`, `--public-urls`, `--no-detect-addresses`, `--help`. (E8)
- Endpoint `/healthz` e versão do app visível na interface e no console. (E8)
- Releases automáticas: uma tag gera os executáveis, a imagem e as notas. (E11)

### Alterado
- Porta ocupada não derruba mais o servidor: ele usa a próxima livre e avisa. (E8)
- `npm start` roda o servidor empacotado (`dist/server.cjs`); requer `npm run build` antes. (E8)
- No Docker, os endereços de convite vêm de `PUBLIC_URLS` em vez dos IPs internos do container. (E9)

### Corrigido
- O link "abrir como mestre em outro dispositivo" (console e painel) usava `localhost`, que não abre em outro aparelho. (E9/E10)

## [1.0.0] - 2026-10-23

Primeira versão jogável (E1–E7), rodando pelo código-fonte com Node.

### Adicionado
- Sessão local com o mestre como host; jogadores entram pelo navegador (LAN ou VPN), até 6 por padrão, com reconexão.
- Combatentes: bestiário com templates, N mobs de uma vez, aliados dos jogadores; vida controlada à mão (mestre nos mobs, cada jogador no seu personagem); remoção de mob com desfazer.
- Dados d4–d100 com quantidade, modificador, expressão livre, vantagem/desvantagem e log compartilhado (rolagem oculta do mestre).
- Mapa com upload, grid calibrável (1 quadrado = 5 ft), tokens com avatar, movimento livre e régua compartilhada.
- Iniciativa (d20 + DES) com desempate, turnos e rounds, entrada no meio do combate.
- Slots de magia e lista de magias de referência, com "recuperar slots" e "restaurar tudo".
- Limpar o campo de batalha mantendo jogadores e personagens.

[Não lançado]: https://github.com/JorgeMombach/RpgTabletop/compare/v0.30.0...HEAD
[0.30.0]: https://github.com/JorgeMombach/RpgTabletop/compare/v0.29.0...v0.30.0
[0.29.0]: https://github.com/JorgeMombach/RpgTabletop/compare/v2.28.0...v0.29.0
[2.28.0]: https://github.com/JorgeMombach/RpgTabletop/compare/v2.27.1...v2.28.0
[2.27.1]: https://github.com/JorgeMombach/RpgTabletop/compare/v2.27.0...v2.27.1
[2.27.0]: https://github.com/JorgeMombach/RpgTabletop/compare/v2.26.0...v2.27.0
[2.26.0]: https://github.com/JorgeMombach/RpgTabletop/compare/v2.25.0...v2.26.0
[2.25.0]: https://github.com/JorgeMombach/RpgTabletop/compare/v2.24.0...v2.25.0
[2.24.0]: https://github.com/JorgeMombach/RpgTabletop/compare/v2.23.0...v2.24.0
[2.23.0]: https://github.com/JorgeMombach/RpgTabletop/compare/v2.22.0...v2.23.0
[2.22.0]: https://github.com/JorgeMombach/RpgTabletop/compare/v2.21.0...v2.22.0
[2.21.0]: https://github.com/JorgeMombach/RpgTabletop/compare/v2.20.0...v2.21.0
[2.20.0]: https://github.com/JorgeMombach/RpgTabletop/compare/v2.19.0...v2.20.0
[2.19.0]: https://github.com/JorgeMombach/RpgTabletop/compare/v2.18.1...v2.19.0
[2.18.1]: https://github.com/JorgeMombach/RpgTabletop/compare/v2.18.0...v2.18.1
[2.18.0]: https://github.com/JorgeMombach/RpgTabletop/compare/v2.17.0...v2.18.0
[2.17.0]: https://github.com/JorgeMombach/RpgTabletop/compare/v2.16.0...v2.17.0
[2.16.0]: https://github.com/JorgeMombach/RpgTabletop/compare/v2.15.0...v2.16.0
[2.15.0]: https://github.com/JorgeMombach/RpgTabletop/compare/v2.14.0...v2.15.0
[2.14.0]: https://github.com/JorgeMombach/RpgTabletop/compare/v2.13.0...v2.14.0
[2.13.0]: https://github.com/JorgeMombach/RpgTabletop/compare/v2.12.0...v2.13.0
[2.12.0]: https://github.com/JorgeMombach/RpgTabletop/compare/v2.11.0...v2.12.0
[2.11.0]: https://github.com/JorgeMombach/RpgTabletop/compare/v2.10.0...v2.11.0
[2.10.0]: https://github.com/JorgeMombach/RpgTabletop/compare/v2.9.0...v2.10.0
[2.9.0]: https://github.com/JorgeMombach/RpgTabletop/compare/v2.8.1...v2.9.0
[2.8.1]: https://github.com/JorgeMombach/RpgTabletop/compare/v2.8.0...v2.8.1
[2.8.0]: https://github.com/JorgeMombach/RpgTabletop/compare/v2.7.0...v2.8.0
[2.7.0]: https://github.com/JorgeMombach/RpgTabletop/compare/v2.6.0...v2.7.0
[2.6.0]: https://github.com/JorgeMombach/RpgTabletop/compare/v2.5.0...v2.6.0
[2.5.0]: https://github.com/JorgeMombach/RpgTabletop/compare/v2.4.0...v2.5.0
[2.4.0]: https://github.com/JorgeMombach/RpgTabletop/compare/v2.3.0...v2.4.0
[2.3.0]: https://github.com/JorgeMombach/RpgTabletop/compare/v2.2.0...v2.3.0
[2.2.0]: https://github.com/JorgeMombach/RpgTabletop/compare/v2.1.0...v2.2.0
[2.1.0]: https://github.com/JorgeMombach/RpgTabletop/compare/v2.0.1...v2.1.0
[2.0.1]: https://github.com/JorgeMombach/RpgTabletop/compare/v2.0.0...v2.0.1
[2.0.0]: https://github.com/JorgeMombach/RpgTabletop/compare/v1.1.0...v2.0.0
[1.1.0]: https://github.com/JorgeMombach/RpgTabletop/compare/v1.0.0...v1.1.0
[1.0.0]: https://github.com/JorgeMombach/RpgTabletop/releases/tag/v1.0.0
