import { create } from "zustand";

/** Escolhas do cartão *Preparar a mesa* nesta aba do navegador: "só o grid" e "pular". Sessão nova, cartão de novo. */
const KEY = "rpg.setup";

interface SetupFlags {
  gridOnly?: boolean;
  skipped?: boolean;
}

function readFlags(): SetupFlags {
  try {
    return JSON.parse(sessionStorage.getItem(KEY) ?? "{}");
  } catch {
    return {};
  }
}

export const useSetupFlags = create<SetupFlags>(readFlags);

function setSetupFlags(flags: SetupFlags) {
  useSetupFlags.setState(flags);
  try {
    sessionStorage.setItem(KEY, JSON.stringify(useSetupFlags.getState()));
  } catch {
    // sem armazenamento: vale até recarregar
  }
}

/** *Usar só o grid*: no cartão e no aviso do mapa vazio. */
export const chooseGridOnly = () => setSetupFlags({ gridOnly: true });
export const skipSetup = () => setSetupFlags({ skipped: true });
