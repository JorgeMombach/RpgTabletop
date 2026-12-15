import { t } from "../i18n";
import {
  LOGO_BRONZE,
  LOGO_DARK,
  LOGO_EYE,
  LOGO_HEAD,
  LOGO_HORN,
  LOGO_J,
  LOGO_NAME,
  LOGO_SHIELD,
} from "./logoPaths";

/** Até este tamanho o traço engrossa e o olho sai, senão o desenho some (o mesmo de `assets/logo-pequeno.svg`). */
const SMALL_PX = 32;

/** O desenho do logo em 256 × 256 (escudo, cabeça do dragão e J), sem o `<svg>` em volta. */
function LogoShapes({ small }: { small: boolean }) {
  return (
    <>
      <path
        d={LOGO_SHIELD}
        fill="none"
        stroke={LOGO_BRONZE}
        strokeWidth={small ? 22 : 14}
        strokeLinejoin="round"
      />
      <path d={LOGO_HEAD} fill={LOGO_BRONZE} />
      <path d={LOGO_HORN} fill={LOGO_BRONZE} />
      {!small && <path d={LOGO_EYE} fill={LOGO_DARK} />}
      <path d={LOGO_J} fill={LOGO_BRONZE} stroke={LOGO_BRONZE} strokeWidth={small ? 10 : 5} strokeLinejoin="round" />
    </>
  );
}

/** Logo do app (B-33): escudo em contorno que vira a cabeça do dragão, com o J. Para cabeçalho, celular e janelas. */
export function Logo({ size = 24 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 256 256" role="img" aria-label={t("about.logo")}>
      <LogoShapes small={size <= SMALL_PX} />
    </svg>
  );
}

/** O logo no selo escuro com "JAMAL'S TABLETOP" em volta: a versão grande (tela de entrada). */
export function LogoSeal({ size = 160 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 256 256" role="img" aria-label={t("about.logo")}>
      <circle cx="128" cy="128" r="122" fill={LOGO_DARK} />
      <circle cx="128" cy="128" r="116" fill="none" stroke={LOGO_BRONZE} strokeWidth="5" />
      <circle cx="128" cy="128" r="84" fill="none" stroke={LOGO_BRONZE} strokeWidth="3" />
      <path d={LOGO_NAME} fill={LOGO_BRONZE} />
      <path d="M22 128L28 122L34 128L28 134ZM222 128L228 122L234 128L228 134Z" fill={LOGO_BRONZE} />
      <g transform={`translate(50 50) scale(${156 / 256})`}>
        <LogoShapes small={false} />
      </g>
    </svg>
  );
}
