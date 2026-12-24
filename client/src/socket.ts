import { io, type Socket } from "socket.io-client";
import type { ClientToServerEvents, ServerToClientEvents } from "@rpg/shared";
import { IS_PHOTO_WINDOW } from "./photo/photoMode";

export type AppSocket = Socket<ServerToClientEvents, ClientToServerEvents>;

// Mesma origem: em produção o Express serve o client; em dev o Vite faz proxy.
// A janela da foto não entra na mesa: quem a abriu entrega a cena.
export const socket: AppSocket = io({ autoConnect: !IS_PHOTO_WINDOW });
