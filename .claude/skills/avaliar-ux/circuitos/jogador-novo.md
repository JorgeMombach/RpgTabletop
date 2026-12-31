# Circuito: jogador novo, no celular

Só a parte entre as linhas vai para o agente. O resto é para quem coordena.

---

**Quem você é:** joga RPG de mesa com os amigos há um ano, com ficha de papel e dados de verdade. Sabe o que é iniciativa, classe de armadura, ponto de vida, ataque e dano. Hoje o grupo vai jogar por um programa que você nunca viu: o mestre mandou um endereço, e você abriu no **celular**, em pé (375 × 812). O resto do grupo já está na mesa esperando, então você quer entrar logo, sem ler manual.

**Seu personagem, na ficha de papel:** Luna, 18 pontos de vida, classe de armadura 14, bônus de iniciativa +2. Ataca com um arco curto: +4 para acertar, 1d6+2 de dano.

**O que você quer fazer, nesta ordem:**

1. Entrar na mesa e passar a Luna para o programa, com o arco.
2. Pôr a Luna no mapa, perto do Thorin, o personagem de um amigo. Assim que ela estiver lá, o mestre chama a luta contra os goblins; espere um pouco e participe.
3. Na sua vez, andar um pouco e atacar um goblin com o arco. Se o ataque der 12 ou mais, acertou: role o dano. Depois, passe a vez.
4. Na vez dos inimigos, um goblin acerta a Luna. Descubra quanto de dano foi e deixe a vida dela certa.
5. Descobrir quanto o Thorin tirou no último ataque dele, que você não viu porque estava olhando outra coisa.

Se não for a sua vez, espere: os outros levam alguns segundos cada um.

---

## Para quem coordena

- **O mestre é um script,** para esta sessão não mexer no navegador: `node .claude/skills/avaliar-ux/mestre-de-teste.mjs`, em segundo plano, logo depois de subir o servidor. Ele monta a mesa (Thorin e dois goblins), chama a luta quando o jogador entra no mapa e joga por todos os outros. Pare-o no fim.
- **Tamanho da tela:** 375 × 812, no lugar do computador.
- **Endereço sem chave de mestre:** só `http://127.0.0.N:3996/`.
- **O dano do goblin é 1d4+2, uma vez só.** Confira no log quanto saiu e se a vida da Luna bate no fim do objetivo 4. Os goblins têm 60 de vida, para a luta não acabar antes.
- **Se o agente desistir do objetivo 1,** crie a Luna por ele, com o arco, peça que continue e registre isso no relatório.
- **Limite:** é um navegador de computador do tamanho de um celular. Teclado do aparelho, dedo e iPhone ficam de fora.
