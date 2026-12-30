# Como trabalhar no projeto (com agentes e sessões)

Este texto é para quem conduz o trabalho: o dono do projeto ou quem for ajudar. A versão para o agente está no `CLAUDE.md` e nas skills.

## A ideia

O projeto é tocado por sessões curtas, cada uma com um assunto. Tudo o que importa para continuar fica escrito no repositório, não na conversa: a fila no backlog, as decisões nos ADRs, o mapa do código na arquitetura e o roteiro de teste por versão. Assim qualquer sessão nova, ou outro agente, pega de onde a anterior parou, e o uso do plano rende mais, porque cada resposta não precisa reler uma conversa enorme.

A qualidade não muda: todo trabalho continua passando por typecheck e testes, conferência na tela com antes e depois quando aparece, e medição de desempenho quando pode pesar.

## Uma sessão, um assunto

- **Comece uma sessão nova para cada item do backlog** (ou para cada fase de um item grande). Quando a conversa ficar longa ou mudar de assunto, peça para registrar o que ficou e abra outra.
- **Para começar**, basta escrever: *"Pegue o próximo item do backlog"* (ou *"Pegue o B-07"*). O agente usa a skill `proximo-item`: lê só o item, os documentos que ele cita e as skills do assunto, e propõe o plano.
- **Para continuar** um item que ficou pela metade: *"Continue o B-07"*. As *Notas* do item dizem o que foi feito e o que falta.
- **Pedido novo**: diga o que quer; o agente cria o item no backlog (com por quê, pronto quando e testes) antes de fazer, ou faz direto se for pequeno.
- **No fim de cada etapa**, o agente entrega os comandos de commit prontos e espera o seu "segue". Commit, push, PR e merge continuam sendo seus; a tag quem cria é o GitHub, ao publicar.

## Qual modelo usar

| Trabalho | Modelo |
|---|---|
| Desenhar algo novo, investigar um engasgo ou um defeito difícil, decidir arquitetura, revisar | O mais capaz (Opus) |
| Trabalho com o plano já decidido: passar um desenho aprovado para o app, traduções, ajustes de texto e documentação, testes repetitivos | Um mais barato (Sonnet) |
| Varredura do código para achar algo | Um subagente de busca (o agente dispara sozinho; só a conclusão volta para a conversa) |

O modelo da sessão se escolhe no app (seletor de modelo). Uma sessão de desenho pode terminar com o plano escrito no backlog, e a execução seguir numa sessão nova com modelo mais barato.

## Várias sessões ao mesmo tempo

Itens que não mexem nos mesmos arquivos podem andar em paralelo, cada um na sua sessão e na sua branch (o app cria uma cópia de trabalho separada para cada uma). Antes de juntar, cada branch passa pelos testes de novo.

## Onde está cada coisa

| Documento | Para quê |
|---|---|
| [backlog.md](backlog.md) | A fila: o que fazer, por quê, quando está pronto e como testar |
| [git-flow.md](git-flow.md) | As branches, o app de teste e como uma versão é publicada |
| [arquitetura.md](arquitetura.md) | Onde fica cada coisa no código |
| [adr/](adr/README.md) | As decisões e o porquê de cada uma |
| `design/<assunto>.md` | O desenho de cada assunto, com as páginas de teste aprovadas |
| `testes/<versão>.md` | O que conferir no navegador antes de lançar |
| [pendencias.md](pendencias.md) | Defeitos pequenos adiados, por área |
| `desempenho/` | As medições de desempenho, para comparar |
