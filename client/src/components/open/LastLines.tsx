import { UnstyledButton } from "@mantine/core";
import { naturalD20 } from "@rpg/shared";
import { rollerName } from "../../format";
import { logLabel, logText, useT } from "../../i18n";
import { useApp } from "../../store";
import { natTone } from "../RollLog";
import { setDrawer } from "./openView";

/** Quantas linhas ficam à vista. */
const LINES = 3;
const NOTHING: never[] = [];

/** As últimas do chat e do log, soltas no canto do mapa aberto: clicar abre a conversa inteira. */
export function LastLines() {
  const t = useT();
  const log = useApp((s) => s.state?.log) ?? NOTHING;
  const rolling = useApp((s) => s.rolling);
  // O log inteiro já está à vista numa janela própria.
  const away = useApp((s) => s.logDetached || s.logOut);
  const last = log.slice(-LINES);
  if (away || last.length === 0) return null;
  return (
    <UnstyledButton className="last-lines" aria-label={t("open.lastLines")} onClick={() => setDrawer("chat")}>
      {last.map((entry) => {
        const { roll } = entry;
        // Os dados ainda caem na tela, ou é uma rolagem às cegas: o resultado não aparece aqui antes da hora.
        const waiting = rolling.includes(entry.id);
        const blind = !!entry.secret && roll?.terms.length === 0;
        const tone = roll && !waiting && !blind ? natTone(naturalD20(roll.terms)) : null;
        return (
          <span key={entry.id} className="last-line" data-tone={tone ?? entry.kind}>
            <b>{rollerName(entry)}</b> {roll ? (logLabel(entry) ?? roll.expr) : logText(entry)}
            {roll && <strong>{waiting ? "…" : blind ? "?" : roll.total}</strong>}
          </span>
        );
      })}
    </UnstyledButton>
  );
}
