import { DevRibbon } from "./components/DevRibbon";
import { JoinScreen } from "./components/JoinScreen";
import { LogWindow } from "./components/LogWindow";
import { IS_LOG_WINDOW } from "./logWindow";
import { BigScreen } from "./bigscreen/BigScreen";
import { IS_BIG_SCREEN } from "./bigscreen/bigScreenMode";
import { IS_PHOTO_WINDOW } from "./photo/photoMode";
import { PhotoWindow } from "./photo/PhotoWindow";
import { Shell } from "./components/Shell";
import { useApp } from "./store";
import { useEffect, useLayoutEffect } from "react";

function Screen() {
  const state = useApp((s) => s.state);
  // "Reduzir efeitos" também para as microanimações da interface (L7): classe na raiz, desliga no CSS.
  const reduceFx = useApp((s) => s.reduceFx);
  useEffect(() => {
    document.documentElement.classList.toggle("reduce-fx", reduceFx);
  }, [reduceFx]);
  // Tema da interface (B-106): as cores saem do CSS por este atributo. Antes da primeira pintura, para não piscar.
  const theme = useApp((s) => s.theme);
  useLayoutEffect(() => {
    document.documentElement.dataset.theme = theme;
  }, [theme]);
  // Janela do log (outro monitor): nem tela de entrada, nem mesa; só o log.
  if (IS_LOG_WINDOW) return <LogWindow />;
  // Telão (B-94): a mesa numa TV, só para olhar.
  if (IS_BIG_SCREEN) return <BigScreen />;
  return state ? <Shell state={state} /> : <JoinScreen />;
}

export function App() {
  // Janela escondida que desenha a foto de uma cena para a IA: só o mapa.
  if (IS_PHOTO_WINDOW) return <PhotoWindow />;
  return (
    <>
      <Screen />
      <DevRibbon />
    </>
  );
}
