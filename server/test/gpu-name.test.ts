import { test } from "node:test";
import assert from "node:assert/strict";
import { shortGpuName } from "../../client/src/map/ground/gpuLabel";

// B-06: o selo do fps mostra qual placa desenha o mapa; o Chromium embrulha o nome no ANGLE.
test("nome da placa dedicada, sem o embrulho do ANGLE nem o Direct3D", () => {
  assert.equal(shortGpuName("ANGLE (AMD, AMD Radeon RX 6650 XT Direct3D11 vs_5_0 ps_5_0, D3D11)"), "AMD Radeon RX 6650 XT");
});

test("a integrada do Ryzen perde o código do aparelho e fica distinguível da dedicada", () => {
  assert.equal(shortGpuName("ANGLE (AMD, AMD Radeon(TM) Graphics (0x000013C0) Direct3D11 vs_5_0 ps_5_0, D3D11)"), "AMD Radeon(TM) Graphics");
});

test("outros fabricantes e APIs", () => {
  assert.equal(shortGpuName("ANGLE (NVIDIA, NVIDIA GeForce RTX 3060 (0x00002504) Direct3D11 vs_5_0 ps_5_0, D3D11)"), "NVIDIA GeForce RTX 3060");
  assert.equal(shortGpuName("ANGLE (Intel, Mesa Intel(R) UHD Graphics 620 (KBL GT2), OpenGL 4.6)"), "Mesa Intel(R) UHD Graphics 620 (KBL GT2)");
  assert.equal(shortGpuName("ANGLE (Apple, ANGLE Metal Renderer: Apple M1, Unspecified Version)"), "ANGLE Metal Renderer: Apple M1");
});

test("fora do formato do ANGLE, o nome como veio", () => {
  assert.equal(shortGpuName("  Radeon R9 200 Series  "), "Radeon R9 200 Series");
  assert.equal(shortGpuName("ANGLE (algo estranho)"), "algo estranho");
});
