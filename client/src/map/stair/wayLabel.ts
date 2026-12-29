import { IconStairsDown, IconStairsUp } from "@tabler/icons-react";
import type { MessageKey } from "../../i18n";

/** Subir ou descer pela escada: o ícone e o texto do botão, no mapa e no menu do token. */
export const WAY_ICON = { up: IconStairsUp, down: IconStairsDown } as const;
export const WAY_LABEL = { up: "stair.goUp", down: "stair.goDown" } as const satisfies Record<"up" | "down", MessageKey>;
