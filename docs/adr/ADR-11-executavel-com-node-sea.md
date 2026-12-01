# ADR-11 — Executável com Node SEA (Single Executable Application) — *substituído pelo ADR-18 na 2.0*

- **Contexto:** o mestre não deve precisar de Node nem de terminal. O app já é um servidor Node que serve o front; o mestre usa o navegador.
- **Decisão:** gerar um executável único com o recurso oficial **Node SEA**: o servidor vira um único arquivo JS (esbuild), o client compilado vai embutido como asset, e tudo é injetado num binário do Node. Duplo clique → abre uma janela de console com os endereços e o navegador do mestre em `localhost`.
- **Alternativas:**
  - **Tauri:** é ótimo para apps com janela nativa, mas o backend é Rust. Rodar nosso servidor exigiria empacotar o Node como *sidecar* (ou seja, fazer o SEA de qualquer jeito) e ainda trazer a toolchain Rust. Só compensa se quisermos uma janela própria (ver E12).
  - **Electron:** roda Node nativamente, mas o pacote é pesado (~150 MB+) e a janela é desnecessária — o mestre já usa o navegador.
  - **`bun build --compile`:** gera executável e faz cross-compile fácil, mas troca o runtime (Bun) sob Express/Socket.IO — risco de comportamento diferente do que testamos.
  - **`pkg`/`nexe`:** descontinuados ou pouco mantidos.
- **Consequências:** ~80–100 MB por executável (é o próprio Node dentro). Um build por sistema (Windows, Linux, macOS), feito na CI. Executável sem assinatura digital → o Windows SmartScreen mostra "Fornecedor desconhecido" na primeira vez (documentar "Mais informações → Executar assim mesmo"; assinatura fica como evolução).
