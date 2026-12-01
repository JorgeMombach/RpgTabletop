# ADR-03 — Stack: TypeScript, Node + Express + Socket.IO, Vite + React

- **Decisão:** monorepo TS com `/shared` (tipos e eventos), `/server`, `/client`. Express serve o build do client em produção; em dev, Vite com proxy.
- **Alternativas:** JS puro (descartado por preferência do time); Next.js (overkill, SSR desnecessário); `ws` puro (Socket.IO já entrega reconexão, rooms e acks).
- **Consequências:** tipos compartilhados evitam divergência entre eventos do front e do back. Comando único para o mestre: `npm run build && npm start`.
