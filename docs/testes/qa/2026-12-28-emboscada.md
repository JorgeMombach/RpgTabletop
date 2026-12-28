# QA: emboscada preparada (2026-12-28)

Código da branch da 2.24 (`41f06af`; a tela ainda mostra 2.23.0), build de produção. Um agente sem acesso ao código jogou como mestre, dois jogadores e telão, a 1280 × 800. Depois, outra sessão repetiu cada bug num navegador à parte e procurou a causa no código. Nada foi corrigido.

As fotos ficam em `.dev/qa/2026-12-28-emboscada/` (fora do Git). As que começam com `conferencia-` são da segunda sessão.

## Resumo

- **Os 11 passos do circuito fecharam**, sem travar nem perder dados.
- **Sigilo:** o agente não viu segredo nas telas dos jogadores nem no telão. Há um caso que dá para deduzir (ver *Para o dono decidir*).
- **Bugs:** 5 relatados e 4 ocorrências soltas. **4 confirmados**: 3 atrapalham, 1 é detalhe. O mais importante saiu de uma ocorrência que o agente não tinha conseguido repetir.
- **Só um é novidade da 2.24:** o do tempo por turno (3). O do token parado (1) existe desde a 2.18. A idade dos outros dois não foi conferida.
- **Fluxos confusos:** 5. **Melhorias:** 9.
- **Gasto do agente:** 24 minutos, 152 usos de ferramenta, 219 mil tokens.

### Cobertura

**Testado:** catálogo de magias, seleção de vários inimigos, marcadores, zona com gatilho, telão, tempo por turno, dano em área pelo log, concentração, aviso particular, conjuntos, duplicar cena, resumo da sessão, três idiomas e recarregar as páginas.

**Não testado:**

- laço com Ctrl + arrastar;
- dano em área que atinge um inimigo oculto, e o que o jogador vê no log;
- trocar de idioma com a ficha aberta;
- som de verdade, celular, salvar e abrir arquivo;
- lentidão e animação, porque o painel do navegador ficou escondido;
- a exploração livre foi curta.

**Depois (2.24.0):** os 4 bugs, o fluxo 1 (dano na área só marcada) e a numeração do oculto foram resolvidos no B-97. O resto está no B-98 do [backlog](../../backlog.md).

## Bugs confirmados

### 1. Token fica desenhado no lugar errado para quem estava com a aba em segundo plano · atrapalha

- **Passos:** o jogador deixa a aba do app em segundo plano; o mestre move um token e depois o traz de volta para a mesma casa; o jogador volta para a aba.
- **Esperado:** o token na casa certa.
- **Aconteceu:** ele fica na casa por onde só passou, e é lá que o clique o encontra. Só acerta quando o token anda de novo.
- **Repetiu:** o agente, 1 de 3; a conferência, 3 de 3 com a aba em segundo plano (grupo e token sozinho) e 0 de 2 com ela na frente. Indo para uma terceira casa, acerta.
- **Fotos:** `conferencia-token-parado.png`; do agente, `…188485-btv7wa.png` (errada) e `…188485-b4atv7.png` (certa).
- **Causa provável:** com a aba escondida o deslize fica parado; a volta para a casa de origem tem distância zero e sai sem cancelar o deslize antigo, que termina no lugar errado (`slide` em `client/src/map/Token.tsx`).

### 2. Com a ferramenta *Área* ligada, mirar um inimigo leva a área até ele · atrapalha

- **Passos:** pôr uma área no mapa; em *Dados*, ligar *Mirar*; clicar num inimigo.
- **Esperado:** só marcar o alvo.
- **Aconteceu:** marca o alvo e muda a área de lugar.
- **Repetiu:** o agente, 2 de 2; a conferência, 1 de 1.
- **Fotos:** `conferencia-area-1.png` (antes) e `conferencia-area-2.png` (depois).
- **Causa provável:** a ferramenta *Área* recebe o clique sem olhar se a mira está ligada (`client/src/map/BattleMap.tsx`).

### 3. Tempo por turno diz que ajustou um valor que não ajustou · atrapalha

- **Passos:** *Configurações* › *Mesa*; digitar 45 no tempo por turno; Tab.
- **Esperado:** gravar sem aviso.
- **Aconteceu:** grava 45, mas avisa "O valor foi ajustado para 45 s, o limite do campo.". Acontece com qualquer valor novo. Digitando 9999, o campo recusa os últimos algarismos sem dizer que o máximo é 600.
- **Repetiu:** o agente, 5 de 5; a conferência, 4 de 4.
- **Foto:** `conferencia-tempo.png`
- **Causa provável:** o aviso compara o texto com a unidade ("45 s") como se fosse número (`client/src/integerFields.ts`). Os outros três campos com unidade devem ter o mesmo defeito: outro em *Configurações*, um na barra do mapa e um no menu do token, em ft. Não conferidos na tela.

### 4. *Encerrar o combate?* mostra efeito sem nome · detalhe

- **Passos:** fixar uma área como efeito sem escrever o nome; *Encerrar*.
- **Esperado:** "Efeitos: Teia."
- **Aconteceu:** "Efeitos: ."
- **Repetiu:** o agente, 2 de 2; a conferência, 1 de 1.
- **Foto:** `conferencia-encerrar.png`
- **Causa:** a lista usa só o nome escrito, sem trocar o vazio pelo tipo do efeito (`stillActive` em `client/src/commands.ts`).

## Fluxos confusos

1. **Dano da magia em área (o mais importante).** O agente marcou a área, rolou o dano e não apareceu nada para aplicar; gastou uns 10 cliques até descobrir a mira. A lista automática de quem está dentro existe, mas só para área **fixada como efeito** e **mirada** antes de rolar. A área só marcada, que é o que o botão da magia na ficha deixa pronto, não entra na conta, e nada avisa.
2. **Trocar metade por inteiro depois de aplicar.** *Desfazer a vida* devolve os pontos, mas a linha do log continua dizendo "Metade" e não oferece aplicar de novo.
3. **Tirar do telão o texto mostrado.** Todos fecham a janela e o telão continua coberto. O caminho é *Cena* › *Mostrar para a mesa* › *Parar de mostrar*.
4. **Achar a armadilha.** No Ctrl+K, "armadilha" e "ponto" não acham nada; os comandos se chamam *Desenhar zona com gatilho* e *Pôr marcador na cena*.
5. **O cartão da zona tapa o mapa.** Ele abriu sobre a própria zona e sobre quem entrou. O botão de alvo leva até lá, mas não tem texto.

## Melhorias

- Zona: revelar "todos os ocultos" ou "os selecionados", em vez de um por um.
- Painel de vários selecionados: mostrar a vida de cada um.
- Catálogo: limpar a busca ao abrir de novo ou trocar de idioma.
- Magia escrita à mão: avisar quando o nome se repete.
- Ficha: explicar melhor os ícones de mirar, concentrar e dano da linha da magia.
- Área no mapa: dizer o nome da magia, não só "Esfera 20 ft".
- Telão: enquadrar também a área e os inimigos da luta.
- Títulos cortados na coluna estreita ("INICIATI…", "MOSTRAR PARA A MES…").
- Esc soltar o grupo mesmo com o foco num botão do painel (o agente viu 2 vezes; não conferido).

## Para o dono decidir

- **A numeração entrega o inimigo oculto.** Com o Bandido 2 oculto, o jogador vê Bandido 1 e 3 na iniciativa. Confirmado (`conferencia-jogador-iniciativa.png`).
- **Os jogadores veem o número da iniciativa dos inimigos.** A pergunta já tinha aparecido no circuito *jogador*.

## Descartados na conferência

- **Grupo se amontoa na borda** (bug 1 do agente): decisão do dono. Quem não cabe vai para a casa livre mais perto, e a formação pode se desfazer ([selecao-multipla.md](../../design/selecao-multipla.md)).
- **Pôr personagem sobre casa com objeto não faz nada** (bug 4 do agente, 4 de 4 para ele): não repetiu. Soltei o personagem em 13 casas com objeto, de 13 tipos, como jogador e como mestre, e entrou em todas. O código não olha os objetos. Pode ter sido o arraste da ferramenta.
- **Cliques rápidos se perdem ao pôr inimigos:** não repetido na tela. Pelo código, um clique dado antes da resposta do servidor move o mesmo inimigo em vez de pôr o seguinte; pode aparecer em rede lenta.
- **Segundo botão do cartão da zona não respondeu:** visto uma vez, não repetido.
- **Dano "-7" vale 7:** de propósito; o sinal é ignorado, no grupo e em um só.
- **Mapa deslocado ao usar o painel da zona:** provável efeito da ferramenta, que rola a página sozinha.
- **Apagar zona sem *Desfazer*:** existe, no desfazer do mapa.
- **Revelar no meio do combate rola iniciativa nova:** de propósito; quem é ocultado sai da ordem.
