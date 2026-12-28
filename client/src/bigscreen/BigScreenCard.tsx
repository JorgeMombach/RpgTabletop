import { Paper } from "@mantine/core";
import { useCallback, useLayoutEffect, useRef } from "react";
import { useApp } from "../store";

const BIGGEST = 40;
const SMALLEST = 14;
/** Parte da altura da tela que a carta pode ocupar. */
const FILL = 0.92;

/** *Mostrar para a mesa* no telão: ninguém fecha nem rola, então a letra diminui até a carta inteira caber. */
export function BigScreenCard() {
  const handout = useApp((s) => s.handout);
  const cardRef = useRef<HTMLDivElement>(null);
  const fitText = useCallback(() => {
    const card = cardRef.current;
    if (!card) return;
    let fontSize = BIGGEST;
    do {
      card.style.fontSize = `${fontSize}px`;
      fontSize -= 2;
    } while (card.offsetHeight > window.innerHeight * FILL && fontSize >= SMALLEST);
  }, []);
  useLayoutEffect(() => {
    fitText();
    window.addEventListener("resize", fitText);
    return () => window.removeEventListener("resize", fitText);
  }, [handout, fitText]);
  if (!handout) return null;
  return (
    <div className="big-screen-veil">
      <Paper ref={cardRef} px="1.4em" py="1em" className="plaque big-screen-card" role="dialog" aria-label={handout.title}>
        {handout.title && <h1>{handout.title}</h1>}
        <div className="big-screen-card-body">
          {handout.image && <img src={handout.image} alt={handout.title ?? ""} className={handout.text ? "with-text" : undefined} onLoad={fitText} />}
          {handout.text && <p>{handout.text}</p>}
        </div>
      </Paper>
    </div>
  );
}
