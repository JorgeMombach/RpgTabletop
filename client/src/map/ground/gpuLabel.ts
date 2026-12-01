/**
 * Nome curto da placa de vídeo para o selo do fps (B-06; sem DOM, para o teste rodar no Node). O Chromium embrulha o
 * nome no ANGLE (`ANGLE (AMD, AMD Radeon RX 6650 XT Direct3D11 vs_5_0 ps_5_0, D3D11)`); fica só a placa
 * (`AMD Radeon RX 6650 XT`). Fora desse formato, o nome como veio.
 */
export function shortGpuName(renderer: string): string {
  const angle = /^ANGLE \((.*)\)$/.exec(renderer.trim());
  if (!angle) return renderer.trim();
  const parts = angle[1].split(", ");
  // vendedor, placa (+ detalhes do driver), API; sem as três partes, o miolo inteiro
  const device = parts.length >= 3 ? parts.slice(1, -1).join(", ") : angle[1];
  // no Windows o Direct3D gruda na placa o código do aparelho e a versão dos shaders
  return device
    .replace(/\s+\(0x[0-9a-f]+\)/gi, "")
    .replace(/\s+Direct3D\d+\b.*$/i, "")
    .trim();
}
