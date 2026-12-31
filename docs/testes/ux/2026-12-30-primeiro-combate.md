# Avaliação de UX: meu primeiro combate (2026-12-30)

Piloto da [avaliação de UX](../../design/ux.md) (B-108), na 2.27.1, com **uma rodada**.

## Resumo

- **Quem usou:** o agente, no papel de um mestre que já joga RPG e nunca abriu o app. Computador, 1280 × 800, em português. Recusou o tutorial, porque queria começar logo.
- **Resultado:** concluiu os cinco objetivos sozinho, com 67 cliques.
- **Leitura principal:** o app não pede cliques demais; o que falta é **mostrar o próximo passo**. No combate ele gastou quase o mínimo possível, mas parou para procurar.
- **Achados:** 8 apontados. Na conferência, 6 confirmados, 1 confirmado em parte e 1 que já era decisão do dono.
- **Gasto do agente:** 140 mil tokens, 226 usos de ferramenta, 7 minutos e meio. A estimativa era de 215 a 345 mil.
- **Endereços já usados:** `127.0.0.1` (rodada), `127.0.0.8` e `127.0.0.9` (preparação e conferência). A próxima rodada começa em `127.0.0.2`.

**Limite:** com uma rodada só, nada foi confirmado por um segundo olhar. Tudo aqui apareceu em 1 de 1.

## Por objetivo

Os números são sinal, não nota.

| Objetivo | Resultado | Cliques | Mínimo | Sem efeito | Caminhos errados | Hesitações |
|---|---|---|---|---|---|---|
| 1. Preparar um mapa | sozinho | 11 | 3 | 0 | 1 | 1 |
| 2. Achar o convite | sozinho | 1 | 1 | 0 | 0 | 0 |
| 3. Personagem e três inimigos | sozinho | 24 | 21 | 0 | 1 | 2 |
| 4. Uma rodada de combate | sozinho | 29 | 28 | 0 | 0 | 2 |
| 5. Encerrar e achar onde salvar | sozinho | 2 | 2 | 0 | 0 | 0 |

- **Objetivo 1:** o mínimo é entrar e *Montar com moldura*. O agente quis também parede e grama.
- **Objetivos 3 e 4:** o mínimo é para fazer o mesmo que ele fez (personagem com ataque; três ataques). O do cadastro do ataque foi contado pelos passos dele, sem refazer na tela.
- **Cada ataque de inimigo custa 8 cliques:** *Rolar como*, mira, alvo, lista, ataque, *Rolar dano*, *Aplicar*, *Próximo turno*.

## Problemas

As fotos estão em `.dev/ux/2026-12-30-primeiro-combate/`, fora do Git.

### 1. Depois do ataque, o próximo passo fica fora da vista · gravidade 3

- **Tentava:** tirar vida do goblin depois de um 22.
- **Aconteceu:** o número apareceu e sumiu. O dano já estava preenchido e *Rolar dano* aceso, mas mais abaixo no painel *Dados*. Nada levou o olho até lá.
- **Na conferência:** a 1280 × 800, com o painel no topo, *Rolar dano* começa logo depois do fim da tela, e *Acertou / Errou* fica mais de 500 px abaixo. Num monitor mais alto, *Rolar dano* deve aparecer; *Acertou*, não.
- **O contraste:** depois do dano, o aviso *Dano de 5 em Thorin: falta aplicar [Aplicar 5]* diz o que falta e resolve num clique. É o que faltou entre o ataque e o dano.
- **Fotos:** `p1-ataque-sem-proximo-passo.jpg`, `p1-dano-la-embaixo.jpg`

### 2. Criar o personagem fica escondido · gravidade 3

- **Tentava:** criar um personagem depois de pôr os goblins.
- **Aconteceu:** procurou nas três abas de *Preparar*. Está em *Jogar*, no fim da coluna, em *Aliados*.
- **Por que confunde:** criar personagem parece preparação. O cartão *Preparar a mesa* não fala disso, e o painel vazio diz "Os jogadores criam os próprios personagens", o que desanima quem está testando sozinho.
- **Foto:** `p2-aliados-no-fim.jpg`

### 3. O aliado nasce fora do mapa, e o inimigo não · gravidade 2

- **Tentava:** ver o personagem no mapa depois de *Criar*.
- **Aconteceu:** ficou "fora do mapa", em letra pequena na lista. O aviso só fala de ataques. *Colocar no mapa* está dentro de *Mais*. Com os goblins, a tela pede para clicar onde cada um aparece.
- **Já apareceu antes:** é o fluxo confuso 5 do [QA de 2026-12-29](../qa/2026-12-29-sessao-inteira.md).
- **Foto:** `p3-aliado-fora-do-mapa.jpg`

### 4. O painel de construção cobre parte do mapa, e fechá-lo larga a ferramenta · gravidade 2

- **Tentava:** cobrir o mapa de grama.
- **Aconteceu:** o painel *Terreno* fica sobre o lado esquerdo. Só o lado direito foi pintado.
- **Na conferência:** fechar o painel volta para *Mover*, então não dá para pintar com ele fechado. É preciso mover o mapa antes, e a tela não diz isso.
- **Foto:** `p4-painel-sobre-o-mapa.jpg`

### 5. Ícones importantes sem nome · gravidade 2

- **Tentava:** achar o piso e, depois, a mira.
- **Aconteceu:** abriu *Paredes* procurando o terreno. A mira é um ícone ao lado de *Ataque*; a única pista é "Mire antes, se tiver alvo", em letra miúda. Ligada, ela só muda de cor. A explicação completa aparece ao pousar o mouse.

### 6. O link do convite não diz para quem serve · gravidade 2, só na revisão

- **Aconteceu:** aparece o endereço e, embaixo, uma palavra solta.
- **Na conferência, vale em parte:** a palavra "Configurado" veio do endereço de teste. Em casa aparece o nome da rede do computador (por exemplo, "Ethernet" ou "Tailscale"). Mesmo assim, nada diz que um endereço de rede local não funciona para quem está em outra casa.
- **Foto:** `p7-convite.jpg`

### 7. Um botão aparece sob o mouse, e a dica dele cobre o que importa · gravidade 1

- **Aconteceu:** ao clicar em *Iniciar combate*, surge *Iniciativa de novo* no mesmo lugar, e a dica cobre *Próximo turno*.
- **Na conferência:** o mesmo acontece com *Rolar como Goblin 2*, que some e dá lugar à dica de *Pedir rolagem*. Clique duplo não faz estrago: *Iniciativa de novo* pede confirmação.
- **Foto:** `p5-dica-cobre-proximo-turno.jpg`

## Botões pequenos

Medidos em cinco telas. **Reprovados só na lista da iniciativa em combate:** as setas de subir e descer (16 × 16 px) e o dado de rolar de novo (22 × 22 px), colados uns nos outros em cada linha. São ações raras. Nas outras telas há botões baixos (16 a 23 px), todos com espaço em volta.

O agente também achou as peças do mapa pequenas e os três goblins iguais, sem nome à vista, com o mapa médio inteiro na tela.

## Casos sugeridos para a B-71

O dono pôs os cinco na [B-71](../../backlog.md) em 2026-12-30.

| # | Caso | Hoje | Como poderia ser |
|---|---|---|---|
| 1 | **Do ataque ao dano** | Rolar a coluna até achar *Rolar dano* | Um aviso igual ao do dano: "Ataque 22 em Goblin 2 [Rolar dano]", sem dizer se acertou (ADR-06) |
| 2 | **Achar onde criar personagem** | *Jogar* › fim da coluna › *+ Aliado* | Citar no cartão *Preparar a mesa* e trocar o texto do painel vazio |
| 3 | **Pôr o aliado no mapa** | *Mais* › *Colocar no mapa*, numa casa que o app escolhe | O aviso de criado ganha *Colocar no mapa*, com o mesmo "clique onde aparece" dos inimigos |
| 4 | **Pintar sem o painel na frente** | Mover o mapa ou desistir do lado coberto | Recolher o painel sem largar a ferramenta |
| 5 | **Dizer como mirar** | Pousar o mouse no ícone | Pôr o nome *Mirar* no botão e "Clique no alvo" enquanto está ligada |

## Descartados na conferência

- **"Rolar como" fica no personagem selecionado, e não em quem está na vez:** é decisão do dono (SPEC). Como já tinha confundido no QA, o painel ganhou o atalho *Rolar como Goblin 1* na 2.22. O agente usou o atalho e ainda assim estranhou nos três turnos. Fica o registro, se o dono quiser rever. Foto: `p6-rolar-como-thorin.jpg`.
- **Arrastar o aliado da lista para o mapa não funcionou:** a ferramenta do agente não consegue esse tipo de arraste, como já se viu no QA.
- **Primeiro retângulo de grama não pintou:** o arraste passou por trás do painel. Conta no problema 4.
- **Rolagem oculta ligada, sem comparar com a CA, atravessar parede sem aviso:** escolhas do app (ADR-06 e SPEC).

## Funcionou bem

- O cartão *Preparar a mesa* levou ao convite em um clique.
- O goblin pronto do catálogo, com quantidade e "clique onde aparece".
- O aviso *falta aplicar*, com o botão junto.
- A ordem da vez no topo do mapa.
- A confirmação de *Encerrar* e o ponto laranja no disquete.

## Bugs vistos no caminho

Nenhum.

## O que o piloto ensinou

- **O critério foi atendido:** pelo menos três problemas reais, com poucos alarmes falsos. Se o dono já os conhecia, só ele sabe dizer.
- O agente trabalhou bem só com a imagem e só com as ferramentas da lista dele.
- As fotos dele saíram em tamanho reduzido (730 × 457), então o que ele diz sobre letra pequena é aproximado.
- Ele achou quase tudo sem se perder, talvez melhor do que uma pessoa. Observar alguém de verdade continua valendo.
