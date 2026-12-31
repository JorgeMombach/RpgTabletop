import "@fontsource/alegreya-sans/400.css";
import "@fontsource/alegreya-sans/500.css";
import "@fontsource/alegreya-sans/700.css";
import "@fontsource/almendra/700.css";
import "@fontsource/cinzel/400.css";
import "@fontsource/cinzel/600.css";
import "@fontsource/cinzel/700.css";
import "@fontsource/grenze-gotisch/600.css";
import "@fontsource/marcellus-sc/400.css";
import "@mantine/core/styles.css";
import "@mantine/notifications/styles.css";
import { MantineProvider, mergeThemeOverrides } from "@mantine/core";
import { APP_IDENTITY } from "@rpg/shared";
import { ModalsProvider } from "@mantine/modals";
import { Notifications } from "@mantine/notifications";
import { StrictMode, useMemo, type ReactNode } from "react";
import { createRoot } from "react-dom/client";
import { App } from "./App";
import { useT } from "./i18n";
import "./session";
import "./styles.css";
import "./open.css";
import "./themes/textures.css";
import "./themes/themes.css";
// antes de qualquer palco do Konva: camada que não escuta o mouse não refaz o canvas de clique (B-63)
import "./map/konvaHit";
// e a densidade das camadas dele no telefone (B-62)
import "./phone";
import { cssVariablesResolver, theme } from "./theme";
import { installClickGuard } from "./clickGuard";
import { installIntegerFields } from "./integerFields";
import { watchMenuEscape } from "./menuEscape";
import { installTipGuard } from "./tipGuard";
import { installGlCounters } from "./bench/glCounters";

/** O tema com o X das janelas e dos avisos nomeado no idioma atual: no Mantine ele vem sem nome para o leitor de tela. */
function Themed({ children }: { children: ReactNode }) {
  const label = useT()("common.close");
  const named = useMemo(() => {
    const defaultProps = { closeButtonProps: { "aria-label": label } };
    return mergeThemeOverrides(theme, { components: { Modal: { defaultProps }, Notification: { defaultProps } } });
  }, [label]);
  return (
    <MantineProvider theme={named} cssVariablesResolver={cssVariablesResolver} forceColorScheme="dark">
      {children}
    </MantineProvider>
  );
}

/** Botões das confirmações (confirmAction) no idioma atual. */
function Modals({ children }: { children: ReactNode }) {
  const t = useT();
  return <ModalsProvider labels={{ confirm: t("common.confirm"), cancel: t("common.cancel") }}>{children}</ModalsProvider>;
}

// Teste de desempenho (docs/design/desempenho.md): só em desenvolvimento, com `?bench` no endereço. Os contadores da
// placa entram antes de o app criar o primeiro contexto WebGL. Build com `VITE_BENCH=1` também traz o teste (B-38): o
// React de desenvolvimento exagera o custo de cada envio do estado, então o que pesa na interface se mede no build.
if ((import.meta.env.DEV || import.meta.env.VITE_BENCH === "1") && new URLSearchParams(location.search).has("bench")) {
  installGlCounters();
  void import("./bench/bench").then((bench) => {
    window.rpgBench = bench;
  });
}

// Atalhos do teste em tela (skill teste-visual): só em desenvolvimento, sempre ligados.
if (import.meta.env.DEV) {
  void import("./dev/devTools").then((dev) => {
    window.rpgDev = dev.devTools;
  });
}

// Título da janela e da aba; o log e o telão põem o deles.
document.title = APP_IDENTITY.name;

installIntegerFields();
installClickGuard();
installTipGuard();
watchMenuEscape(window, (selector) => document.querySelector(selector));

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <Themed>
      <Modals>
        <Notifications position="bottom-center" limit={4} autoClose={6000} />
        <App />
      </Modals>
    </Themed>
  </StrictMode>,
);
