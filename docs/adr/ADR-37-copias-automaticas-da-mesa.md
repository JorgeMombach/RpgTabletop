# ADR-37 — Cópias automáticas da mesa no app do mestre

- **Status:** aceito pelo dono (B-73, 2027-01-01). Muda o [ADR-04](ADR-04-estado-em-memoria-sem-persistencia.md) e o [ADR-17](ADR-17-salvar-carregar-por-arquivo.md), que diziam que nada da partida era gravado sozinho.
- **Contexto:** se o app ou o computador cai, perde-se tudo desde a última vez que o mestre salvou.
- **Decisão:**
  - O app do mestre grava uma cópia da mesa a cada 5 minutos, só se há alteração não salva (a contagem do [ADR-20](ADR-20-alteracoes-nao-salvas-contadas-no-servidor.md)) que ainda não está na última cópia. Ficam as 3 mais novas.
  - A cópia é um arquivo de sessão comum (ADR-17), sem token nem chave de mestre, na pasta `copias` dentro da pasta do app.
  - Ela **não conta como salva** e não toca nos arquivos do mestre: o aviso ao fechar continua igual.
  - Só no app com janela. Linha de comando, `--server-only`, Docker e navegador seguem sem gravar nada.
- **Alternativas:**
  - Gravar por cima do arquivo do mestre: uma alteração errada apagaria o que ele guardou.
  - Gravar pela página: dependeria de a janela estar de pé, e é ela que pode cair.
  - Gravar no servidor para todos: o Docker não tem pasta garantida, e o servidor deixaria de ser só memória.
- **Consequências:**
  - Uma queda perde no máximo uns 5 minutos.
  - Montar o texto segura o servidor por um instante: 49 ms com uma sessão de 66 MB, no notebook do dono. Gravar no disco é em segundo plano.
  - Sessão pesada ocupa até 3 vezes o tamanho dela no disco.
  - O que muda sem contar como alteração (ADR-20) não gera cópia sozinho.
