# ADR-02 — Conectividade remota via VPN mesh

- **Decisão:** usar **Tailscale** (alternativas: ZeroTier, Radmin VPN) quando os jogadores não estão na mesma rede. Na LAN, IP local.
- **Alternativas:** port forwarding (frágil com CGNAT/firewall, expõe porta na internet); túneis públicos tipo ngrok (dependem de serviço externo).
- **Consequências:** zero código de rede extra; cada participante instala a VPN uma vez. Firewall do Windows do mestre precisa liberar a porta 3000.
