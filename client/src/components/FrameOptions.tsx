import { Button, Group, Input, NumberInput, Select } from "@mantine/core";
import { FRAME_STYLES, frameSizeForImage, LIMITS, type FrameStyle, type MapConfig, type SceneFrame } from "@rpg/shared";
import { act } from "../actions";
import { useT, type MessageKey } from "../i18n";
import { useApp } from "../store";

const FRAME_LABEL: Record<FrameStyle, MessageKey> = {
  wood: "mapPanel.frameWood",
  bronze: "mapPanel.frameBronze",
  iron: "mapPanel.frameIron",
  stone: "mapPanel.frameStone",
};
/** Valor do primeiro item da lista de desenhos: desliga a moldura. */
const NO_FRAME = "none";

/** Tamanho da imagem do mapa (para a moldura abraçar a imagem). */
function imageSize(src: string): Promise<{ width: number; height: number }> {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve({ width: image.naturalWidth, height: image.naturalHeight });
    image.onerror = reject;
    image.src = src;
  });
}

/**
 * Moldura da cena (docs/design/moldura.md), no painel Construir (B-26): opcional; a cena acontece dentro dela e nada é
 * posto fora. Largura e altura em casas (mudam ao sair do campo, não a cada tecla: um número pela metade seria
 * recusado), o desenho e, com imagem, ajustar à imagem. O desenho também liga e desliga (B-43: "Sem moldura" é o
 * primeiro da lista, no lugar da antiga caixa de marcar).
 */
export function FrameOptions() {
  const map = useApp((s) => s.state?.battle.map);
  return map ? <FrameFields map={map} /> : null;
}

function FrameFields({ map }: { map: MapConfig }) {
  const t = useT();
  const imageSrc = useApp((s) => s.mapImage.image);
  const frame = map.frame;
  const send = (next: SceneFrame | null) => void act("battle:grid", { frame: next });
  async function fitted(style: FrameStyle): Promise<SceneFrame> {
    const size = imageSrc ? frameSizeForImage(await imageSize(imageSrc), map, LIMITS.frameCells) : { cols: 30, rows: 20 };
    return { ...size, style };
  }
  const commitSize = (key: "cols" | "rows", raw: string) => {
    if (!frame) return;
    const value = Number(raw);
    if (Number.isInteger(value) && value !== frame[key]) send({ ...frame, [key]: value });
  };
  // Escolher um desenho liga a moldura (ajustada à imagem, se houver); "Sem moldura" desliga.
  const pickStyle = (value: string | null) => {
    const style = FRAME_STYLES.find((candidate) => candidate === value);
    if (!style) return send(null);
    if (frame) send({ ...frame, style });
    else void fitted(style).then(send);
  };
  return (
    <Input.Wrapper label={t("mapPanel.frame")}>
      <Select
        mt={4}
        aria-label={t("mapPanel.frame")}
        data={[{ value: NO_FRAME, label: t("mapPanel.frameNone") }, ...FRAME_STYLES.map((style) => ({ value: style, label: t(FRAME_LABEL[style]) }))]}
        value={frame?.style ?? NO_FRAME}
        allowDeselect={false}
        onChange={pickStyle}
      />
      {frame && (
        <>
          <Group grow gap="xs" mt={8}>
            <NumberInput
              key={`cols-${frame.cols}`}
              label={t("mapPanel.frameCols")}
              defaultValue={frame.cols}
              min={LIMITS.frameCells.min}
              max={LIMITS.frameCells.max}
              allowDecimal={false}
              onBlur={(event) => commitSize("cols", event.currentTarget.value)}
              onKeyDown={(event) => event.key === "Enter" && commitSize("cols", event.currentTarget.value)}
            />
            <NumberInput
              key={`rows-${frame.rows}`}
              label={t("mapPanel.frameRows")}
              defaultValue={frame.rows}
              min={LIMITS.frameCells.min}
              max={LIMITS.frameCells.max}
              allowDecimal={false}
              onBlur={(event) => commitSize("rows", event.currentTarget.value)}
              onKeyDown={(event) => event.key === "Enter" && commitSize("rows", event.currentTarget.value)}
            />
          </Group>
          {imageSrc && (
            <Button variant="default" mt={8} fullWidth onClick={() => void fitted(frame.style).then(send)}>
              {t("mapPanel.frameFit")}
            </Button>
          )}
        </>
      )}
    </Input.Wrapper>
  );
}
