import { useEffect } from "react";
import { typingOrDialog } from "../../components/Shortcuts";
import { requireHotkey } from "../../palette/commandList";
import { stepStorey } from "./storeyActions";

const UP_KEY = requireHotkey("view.storeyUp");
const DOWN_KEY = requireHotkey("view.storeyDown");

/** Shift + Page Up / Page Down troca de andar (B-88), na tela do mestre e na de quem tem aliados em mais de um. */
export function useStoreyKeys() {
  useEffect(() => {
    // No meio de um traço, trocar de andar deixaria o resto dele no andar novo.
    let pressed = false;
    const onPress = ({ buttons }: PointerEvent) => void (pressed = buttons !== 0);
    const onKey = (event: KeyboardEvent) => {
      const step = event.key === UP_KEY.key ? 1 : event.key === DOWN_KEY.key ? -1 : null;
      if (!step || !event.shiftKey || event.ctrlKey || event.metaKey || event.altKey || pressed || typingOrDialog(event)) return;
      event.preventDefault();
      stepStorey(step);
    };
    window.addEventListener("pointerdown", onPress, true);
    window.addEventListener("pointerup", onPress, true);
    window.addEventListener("pointercancel", onPress, true);
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("pointerdown", onPress, true);
      window.removeEventListener("pointerup", onPress, true);
      window.removeEventListener("pointercancel", onPress, true);
      window.removeEventListener("keydown", onKey);
    };
  }, []);
}
