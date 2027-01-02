# Git Flow: do código à versão publicada

Para quem mexe no projeto. O porquê das escolhas está no [ADR-31](adr/ADR-31-git-flow-e-cd-por-ambiente.md).

```text
feat/*, fix/*, docs/*, chore/* ──► develop ──────────────────► master ──► publica
                                      └──► release/0.30.0 ──────►┤
                                                   hotfix/* ─────►┘
```

## As branches

| Branch | Para quê | Sai de | Entra em |
|---|---|---|---|
| `feat/…`, `fix/…`, `docs/…`, `chore/…` | O trabalho do dia a dia | `develop` | `develop`, sem precisar de aprovação |
| `develop` | O que vai na próxima versão | | `master`, por PR |
| `release/X.Y.Z` | Fechar uma versão grande enquanto a `develop` segue andando. Opcional | `develop` | `master`, por PR |
| `hotfix/…` | Defeito urgente no que já foi publicado, sem levar junto o que está na `develop` | `master` | `master`, por PR |
| `master` | O que está publicado | | |

Na `master` só se entra por Pull Request, com uma aprovação e os checks verdes.

## No dia a dia

Comece da `develop` atualizada:

```powershell
git switch develop
```

```powershell
git pull
```

```powershell
git switch -c feat/minha-mudanca
```

Escreva no `CHANGELOG.md`, em *Não lançado*, o que o usuário vai perceber. Terminou, leve para a `develop` por PR ou com um merge na mão:

```powershell
git switch develop
```

```powershell
git pull
```

```powershell
git merge --no-ff feat/minha-mudanca
```

```powershell
git push
```

Os testes rodam na `develop` depois do push. Eles avisam, mas não impedem o merge: se ficarem vermelhos, conserte antes de seguir.

## O que roda em cada momento

| Momento | Testes no Linux | Testes no Windows | Apps dos 3 sistemas | Docker |
|---|---|---|---|---|
| PR para a `develop` | sim | sim | | |
| Push ou merge na `develop` | sim | | | |
| PR para a `master` | sim | sim | sim | sim |
| Merge na `master` com versão nova (CD prod) | sim | sim | sim | sim |

Os apps e o Docker ficam para o fim porque demoram, principalmente o do Mac, que espera máquina livre no GitHub. Mexeu em empacotamento? Gere o app pelo **CD dev** antes de abrir o PR para a `master`.

## Testar num app de verdade (dev)

No GitHub, em **Actions → CD dev → Run workflow**, escolha a branch e o sistema. Quando terminar, o app fica no fim da página da execução, em **Artifacts**, por 7 dias (é preciso estar logado no GitHub).

O app de dev se chama *Jamal's Tabletop DEV* e mostra uma faixa vermelha com a versão e o commit, também para os jogadores. Ele guarda os dados numa pasta própria e pode ficar aberto junto com o de produção. A opção do Docker publica a imagem com a tag `dev`.

### Instalador DEV (Windows)

Em **Actions → Instalador DEV → Run workflow**, escolha a branch. O instalador vai para a pré-release [Instalador DEV](https://github.com/JorgeMombach/jamals-tabletop/releases/tag/instalador-dev) do repositório público, e quem já instalou recebe o aviso dentro do app ([ADR-36](adr/ADR-36-instalador-do-windows-que-se-atualiza.md)). O botão só aparece depois que o arquivo do fluxo chega à `master`.

Ele se instala como *Jamal's Tabletop DEV* e divide as configurações com o app do **CD dev**. Os números dos dois não combinam: cada fluxo conta as próprias execuções.

## Publicar (prod)

1. **Escolha a branch.** Pode ser a própria `develop`, uma `release/X.Y.Z` criada a partir dela, ou um `hotfix/…` criado a partir da `master`.
2. **Suba a versão** nessa branch e faça o commit:

   ```powershell
   npm run versao
   ```

   O comando escolhe o número, atualiza o `package.json` e o `package-lock.json` e move o *Não lançado* do CHANGELOG para a versão nova.

   | Branch | A partir da 0.29.0 |
   |---|---|
   | `hotfix/…` | 0.29.1 |
   | `release/0.30.0` | 0.30.0, o número do nome |
   | outras | 0.30.0 se há algo em *Adicionado*, *Alterado* ou *Removido*; 0.29.1 se só há *Corrigido* |

   Para escolher à mão: `npm run versao correcao`, `novidade` ou o número.

   **A numeração voltou para 0.x** ([ADR-34](adr/ADR-34-numeracao-0-x-ate-comecar-a-vender.md)): da 2.28.0, a próxima é a 0.29.0 em qualquer branch. As 1.x e 2.x contam como mais velhas que qualquer 0.x, e o comando as recusa. A 1.0.0 fica para quando o app começar a ser vendido.

3. **Abra o PR para a `master`.** O check *Origem e versão do PR* recusa branch fora do fluxo e mudança no app sem versão nova. PR só de documentação, testes ou CI passa sem subir a versão, e não publica nada.
4. **Faça o merge** com *Create a merge commit*. O workflow **CD prod** testa, gera os três executáveis, o instalador do Windows e a imagem Docker e, se tudo passar, publica a release e cria a tag. Leva de 5 a 15 minutos.
5. **Traga a `master` de volta para a `develop`**, para ela conhecer a versão nova:

   ```powershell
   git switch develop
   ```

   ```powershell
   git pull
   ```

   ```powershell
   git merge origin/master
   ```

   ```powershell
   git push
   ```

Depois do **CD prod**, o workflow **Downloads** copia a versão para o [repositório público](https://github.com/JorgeMombach/jamals-tabletop) ([ADR-35](adr/ADR-35-repositorio-publico-so-para-os-downloads.md)). Falhou? Rode de novo pelo botão, na `master`.

Não crie tags à mão: elas não publicam nada, e uma tag com o número da próxima versão em outro commit faz a publicação parar.

## Se a publicação falhar

Nada vai ao ar antes de os testes, os apps, o instalador e a imagem passarem.

- **Falha passageira** (rede, máquina do GitHub): na página da execução, *Re-run failed jobs*. Depois de 3 dias os arquivos já gerados expiram; aí é *Re-run all jobs*.
- **Defeito de verdade:** conserte por um `hotfix/…`. Como ele mexe no app, sai com o número seguinte, e o que falhou fica sem release.
- **"A tag já existe em outro commit":** apague a tag com `git push origin --delete vX.Y.Z` e rode o **CD prod** de novo pelo botão, na `master`.

## Configuração no GitHub

Estas regras ficam no site, não no repositório.

| Onde | O quê |
|---|---|
| *Settings → Rules → Rulesets*, regra da `master` | Alvo: a branch `master` pelo nome. PR com uma aprovação; só *merge commit*; sem apagar nem forçar push; bypass só do dono |
| Checks obrigatórios da `master` | `Testes (ubuntu-latest)`, `Testes (windows-latest)`, `Executáveis / win-x64`, `Executáveis / linux-x64`, `Executáveis / macos-arm64`, `Build e teste de fumaça`, `Origem e versão do PR` |
| Regra da `develop` | Sem apagar nem forçar push; sem aprovação |
| *Settings → Environments → prod* | Só a branch `master`, sem revisor obrigatório (com ele, cada publicação passa a esperar uma aprovação) |
| Segredo `DOWNLOADS_TOKEN`, no ambiente `prod` | Chave que escreve só no repositório dos downloads (*Contents: Read and write*). Vence: renovar antes |
| Segredo `DOWNLOADS_TOKEN`, no ambiente `dev` | O mesmo tipo de chave, para o instalador DEV. Sem ela, ele fica só em Artifacts |
| Branch padrão | `master` |
