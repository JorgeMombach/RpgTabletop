import type { HostInfo } from "@rpg/shared";

/** Quem alcança um endereço de convite: a rede de casa, a VPN da mesa, ou o que o mestre configurou (`PUBLIC_URLS`). */
export type InviteReach = "home" | "vpn" | "set";

/** O Tailscale vem marcado pelo servidor; as outras VPNs, pelo nome da placa de rede que elas criam. */
const VPN = /tailscale|radmin|zerotier|hamachi|wireguard/i;

export function inviteReach({ label }: HostInfo["addresses"][number]): InviteReach {
  // O servidor manda este rótulo para os endereços de `PUBLIC_URLS` (`server/src/net.ts`).
  if (label === "Configurado") return "set";
  return VPN.test(label) ? "vpn" : "home";
}
