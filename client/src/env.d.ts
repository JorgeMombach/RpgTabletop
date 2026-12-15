/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** `1` no build de medição: o teste de desempenho (`?bench`) entra no build de produção (B-38). */
  readonly VITE_BENCH?: string;
}
