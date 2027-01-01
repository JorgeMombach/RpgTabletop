# ADR-34 — Numeração 0.x até o app começar a ser vendido

- **Status:** aceito pelo dono em 2026-12-31. A versão seguinte à 2.28.0 é a **0.29.0**.
- **Contexto:** o app chegou à 2.28.0 ainda em alfa, usado só por amigos do dono, que pretende vendê-lo. O número prometia um produto pronto. Nenhuma versão publicada procura atualização ainda, então mudar agora não confunde app nenhum.
- **Decisão:**
  - Novidade sobe o número do meio (0.30.0) e correção sobe o último (0.29.1). Antes da 1.0.0, mudança que quebra algo também sai como novidade.
  - A **1.0.0** fica para quando o app começar a ser vendido, por decisão do dono.
  - 1.x e 2.x são a **numeração antiga**: `scripts/versao.ts` as trata como mais velhas que qualquer 0.x, no `npm run versao`, no check do PR e no CD de prod.
  - O histórico não é reescrito: tags, releases, CHANGELOG e documentos antigos ficam com o número da época.
- **Alternativas:**
  - Recomeçar na 0.1.0: perderia a contagem, e a sequência 2.28 → 0.29 é mais fácil de seguir.
  - Renomear as versões antigas para 0.x: quebraria links e tags sem ganho.
  - Continuar na 2.x com a palavra "alfa": o número continuaria dizendo outra coisa.
- **Consequências:**
  - O aviso de versão nova (B-03, fase 4) só pode sair em versão 0.x, e nunca comparar com as antigas como se fossem maiores.
  - As tags `v1.0.0` e `v1.1.0` já existem, e as 2.x também. Até isso ser resolvido, o comando recusa a 1.0.0. **Para lançá-la:**
    1. Trocar as releases e tags antigas (1.x e 2.x) por nomes como `antiga-v1.0.0`, no mesmo commit. O CD ignora tag que não é `vX.Y.Z`.
    2. Tirar a regra da numeração antiga de `scripts/versao.ts` e dos testes, e acertar os links do CHANGELOG.
    3. Conferir as imagens Docker antigas com as mesmas tags no GHCR.
    4. Fechar a versão com `npm run versao 1.0.0`. No repositório público, que nasce em 0.x, não há nada a renomear.
  - Arquivos de sessão, cena e ficha não mudam: usam um número de formato próprio.
  - Falta testar se o Claude Desktop aceita trocar a extensão do app (`.mcpb`) por uma de número menor. Se não aceitar, é remover e instalar de novo.
