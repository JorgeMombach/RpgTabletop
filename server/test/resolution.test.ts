import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  autoCeiling,
  BIG_SCREEN_STEPS,
  bigScreenGovernor,
  stageDensity,
  STRAINED_GESTURE,
  MAP_QUALITIES,
  parseMapQuality,
  gestureResolution,
  strainedMap,
  qualityResolution,
  RESOLUTION_STEPS,
  ResolutionGovernor,
} from "@rpg/shared";

// Resolução dinâmica do chão (docs/design/desempenho.md): com quadros perdidos enquanto o mapa anima, o chão desenha
// com menos pixels (um degrau por vez); sem engasgo por um tempo, volta a subir. Em aparelho bom fica sempre em 100%.
describe("resolução dinâmica do chão", () => {
  /** Manda `ms` de quadros de `frameMs` a partir de `start`; devolve a hora no fim. */
  function feed(governor: ResolutionGovernor, start: number, ms: number, frameMs: number): number {
    let now = start;
    while (now < start + ms) {
      now += frameMs;
      governor.tick(frameMs, now);
    }
    return now;
  }

  /** Manda quadros de `frameMs` até a resolução mudar (no máximo `maxMs`); devolve a hora da mudança. */
  function feedUntilChange(governor: ResolutionGovernor, start: number, frameMs: number, maxMs = 30_000): number {
    let now = start;
    while (now < start + maxMs) {
      now += frameMs;
      if (governor.tick(frameMs, now)) return now;
    }
    return now;
  }

  it("aparelho bom: fica em 100% para sempre", () => {
    const governor = new ResolutionGovernor();
    feed(governor, 0, 60_000, 16.7);
    assert.equal(governor.scale, 1);
  });

  it("quadros perdidos: desce um degrau por vez, até o mínimo", () => {
    const governor = new ResolutionGovernor();
    let now = feed(governor, 0, 2_500, 33);
    assert.equal(governor.scale, RESOLUTION_STEPS[1]);
    now = feed(governor, now, 30_000, 33);
    assert.equal(governor.scale, RESOLUTION_STEPS[RESOLUTION_STEPS.length - 1]);
  });

  it("telão no computador da mesa: começa no mínimo, sobe só sem engasgo e devolve o degrau que não aguentou", () => {
    const worst = BIG_SCREEN_STEPS.length - 1;
    const governor = bigScreenGovernor(true);
    assert.equal(governor.step, worst);
    let now = feed(governor, 0, 30_000, 33);
    assert.equal(governor.step, worst, "engasgando, não sobe nem passa do mínimo");
    now = feedUntilChange(governor, now, 16.7);
    assert.equal(governor.step, worst - 1);
    now = feedUntilChange(governor, now, 33);
    assert.equal(governor.step, worst);
    feed(governor, now, 120_000, 16.7);
    assert.equal(governor.step, 0, "computador bom chega ao melhor");
  });

  it("telão em aparelho próprio: começa no melhor, e os quadros da água caem antes da nitidez", () => {
    const governor = bigScreenGovernor(false);
    assert.equal(governor.step, 0);
    feedUntilChange(governor, 0, 33);
    assert.equal(governor.step, 1);
    assert.equal(BIG_SCREEN_STEPS[1].resolution, 1);
    assert.ok(BIG_SCREEN_STEPS[1].frameMs > BIG_SCREEN_STEPS[0].frameMs);
  });

  it("um engasgo ou outro (menos de um quarto dos quadros) não desce", () => {
    const governor = new ResolutionGovernor();
    let now = 0;
    for (let index = 0; index < 600; index++) {
      const frameMs = index % 10 === 0 ? 40 : 16.7;
      now += frameMs;
      governor.tick(frameMs, now);
    }
    assert.equal(governor.scale, 1);
  });

  // (os quadros lentos param na decisão: mais deles seriam lentos na resolução nova e desceriam de novo)
  it("o aparelho aliviou: volta a subir depois de um tempo liso", () => {
    const governor = new ResolutionGovernor();
    let now = feedUntilChange(governor, 0, 33);
    assert.equal(governor.scale, RESOLUTION_STEPS[1]);
    // o tempo liso conta da primeira janela cheia (1,5 s) e precisa de 8 s
    now = feed(governor, now, 7_000, 16.7);
    assert.equal(governor.scale, RESOLUTION_STEPS[1], "ainda esperando");
    feed(governor, now, 3_000, 16.7);
    assert.equal(governor.scale, 1);
  });

  it("subiu e engasgou logo de novo: espera mais antes de tentar subir outra vez", () => {
    const governor = new ResolutionGovernor();
    let now = feedUntilChange(governor, 0, 33);
    now = feedUntilChange(governor, now, 16.7);
    assert.equal(governor.scale, 1);
    now = feedUntilChange(governor, now, 33);
    assert.equal(governor.scale, RESOLUTION_STEPS[1]);
    // a espera dobrou (16 s): 10 s lisos não bastam mais
    now = feed(governor, now, 10_000, 16.7);
    assert.equal(governor.scale, RESOLUTION_STEPS[1]);
    feed(governor, now, 10_000, 16.7);
    assert.equal(governor.scale, 1);
  });

  it("parado (sem animar) ou voltando do segundo plano: não conta", () => {
    const governor = new ResolutionGovernor();
    let now = feed(governor, 0, 1_000, 33);
    governor.pause();
    now = feed(governor, now + 5_000, 1_000, 33);
    // a janela recomeçou na pausa: 1 s de cada lado não decide
    assert.equal(governor.scale, 1);
    governor.tick(4_000, now + 4_000);
    assert.equal(governor.scale, 1);
  });

  it("devolve se mudou (para o chão redesenhar na resolução nova)", () => {
    const governor = new ResolutionGovernor();
    let changed = false;
    let now = 0;
    while (now < 2_500) {
      now += 33;
      changed = governor.tick(33, now) || changed;
    }
    assert.equal(changed, true);
  });
});

// Níveis de qualidade (Configurações → Qualidade do mapa): Automática usa o regulador; Nítida fica sempre em 100%;
// Leve desenha desde o começo no degrau mínimo.
describe("qualidade do mapa", () => {
  it("cada nível dá a resolução certa", () => {
    assert.equal(qualityResolution("auto", 0.85), 0.85);
    assert.equal(qualityResolution("sharp", 0.6), 1);
    assert.equal(qualityResolution("light", 1), RESOLUTION_STEPS[RESOLUTION_STEPS.length - 1]);
  });

  it("preferência guardada inválida ou antiga vira Automática", () => {
    assert.equal(parseMapQuality(undefined), "auto");
    assert.equal(parseMapQuality("ultra"), "auto");
    assert.equal(parseMapQuality("light"), "light");
    assert.deepEqual([...MAP_QUALITIES], ["auto", "sharp", "light"]);
  });
});

describe("resolução no gesto (B-08)", () => {
  const minimum = RESOLUTION_STEPS[RESOLUTION_STEPS.length - 1];
  it("Automática e Leve arrastam com os pixels da Leve, sem subir de uma resolução já menor", () => {
    assert.equal(gestureResolution("auto", 1, 1), minimum);
    assert.equal(gestureResolution("light", minimum, 1), minimum);
    assert.equal(gestureResolution("light", 0.5, 1), 0.5);
  });
  // B-106: num mapa maior que Full HD, a placa integrada perdia quadros no arraste mesmo com os pixels da Leve
  it("Automática que já baixou do teto (placa no limite) arrasta com menos pixels ainda", () => {
    for (const current of [0.85, 0.7, minimum]) {
      assert.equal(strainedMap("auto", current, 1), true);
      assert.equal(gestureResolution("auto", current, 1), STRAINED_GESTURE);
    }
    assert.ok(STRAINED_GESTURE < minimum);
  });
  it("no teto do telefone não é placa no limite; abaixo dele, é", () => {
    assert.equal(strainedMap("auto", 0.7, 0.7), false);
    assert.equal(gestureResolution("auto", 0.7, 0.7), minimum);
    assert.equal(strainedMap("auto", 0.6, 0.7), true);
  });
  it("Leve e Nítida são escolha da pessoa, não placa no limite", () => {
    assert.equal(strainedMap("light", minimum, 1), false);
    assert.equal(strainedMap("sharp", 0.85, 1), false);
  });
  it("Nítida arrasta na resolução de sempre", () => {
    assert.equal(gestureResolution("sharp", 1, 1), 1);
  });
});

describe("teto do telefone (B-62)", () => {
  const smooth = (governor: ResolutionGovernor, seconds: number, frameMs = 16.7) => {
    for (let now = frameMs; now < seconds * 1000; now += frameMs) governor.tick(frameMs, now);
  };

  it("telefone de tela densa: começa em 70% e não sobe, mesmo liso por muito tempo", () => {
    const governor = new ResolutionGovernor(autoCeiling(true, 3));
    assert.equal(governor.scale, 0.7);
    smooth(governor, 120);
    assert.equal(governor.scale, 0.7);
  });

  it("com quadros perdidos ainda desce, e volta só até o teto", () => {
    const governor = new ResolutionGovernor(autoCeiling(true, 3));
    smooth(governor, 3, 33);
    assert.equal(governor.scale, 0.6);
    smooth(governor, 120);
    assert.equal(governor.scale, 0.7);
  });

  it("computador, tablet e telefone de tela comum continuam em 100%", () => {
    assert.equal(new ResolutionGovernor(autoCeiling(false, 3)).scale, 1);
    assert.equal(new ResolutionGovernor(autoCeiling(true, 1.5)).scale, 1);
  });

  it("as camadas do Konva param na densidade 2 só no telefone", () => {
    assert.equal(stageDensity(true, 3), 2);
    assert.equal(stageDensity(true, 1.5), 1.5);
    assert.equal(stageDensity(false, 3), 3);
  });
});
