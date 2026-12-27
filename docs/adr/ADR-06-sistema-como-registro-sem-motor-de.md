# ADR-06 — Sistema como registro, sem motor de regras

- **Decisão:** o app **não calcula** dano, cura, deslocamento, alcance nem morte. Ele só soma/subtrai os valores informados e mede distâncias na régua.
- **Motivo:** cada validação de regra é um ponto de falha e de discussão; a mesa já resolve isso pelas fichas.
- **Consequências:** movimento livre (a mesa pode ligar a regra *Movimento só na sua vez*: trava **quando** mover, nunca **quanto**); o app **soma** quanto o token andou na vez e mostra (B-85), sem limite, sem comparar com a ficha e com *Zerar* para corrigir; mob com 0 HP só é marcado, a remoção é ação explícita do mestre. Jogadores gerenciam livremente a própria vida e slots (incluindo restaurar tudo), sem aprovação nem regra de descanso no sistema.
