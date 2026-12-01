# ADR-22 — Desenho novo aprovado em página de teste antes de entrar no app

- **Contexto:** o visual do mapa é decidido pelo dono olhando, e ajustar desenho direto no app é lento (montar cena, recarregar, perder estado) e mistura tentativa com código que fica.
- **Decisão:** desenho novo (objeto, material, terreno, efeito, luz) nasce numa página de teste em `docs/design/<assunto>-teste.html`, com *Hoje* (o desenho atual) e *Novo*, luz, zoom e *Variar*. O dono aprova a página; só então o GLSL aprovado vai para o app sem reescrever, e a página fica guardada junto do documento do assunto. Ajuste pequeno de algo que já existe pode ir direto ao app com foto de antes e depois. Como fazer: skill `teste-visual` (`npm run paginas`, `rpgDev`).
- **Alternativas:** desenhar direto no app (mais rápido para mudança pequena, caro para desenho novo); imagens estáticas de referência (não mostram luz, zoom e vento).
- **Consequências:** cada desenho aprovado tem registro do que foi visto e decidido. As páginas repetem parte do GLSL do app; a cópia que vale é a do app depois de aprovada.
