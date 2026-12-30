# ADR-14 — CI/CD no GitHub Actions — *publicação substituída pelo ADR-31*

- **Decisão:** PRs rodam typecheck, testes e build. Tags `v*` na `master` geram a release: executáveis (Windows, Linux, macOS) anexados à GitHub Release e imagem Docker publicada no GHCR com as tags `vX.Y.Z` e `latest`.
- **Consequências:** ninguém compila na própria máquina para distribuir; o link da release é o que se manda pro mestre.
