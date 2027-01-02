// Notas da GitHub Release: a seção da versão no CHANGELOG.md + como baixar e rodar.
// Uso: node scripts/release-notes.mjs <versão> [dono/repo] [--publico]
//   --publico: para o repositório dos downloads, sem Docker e sem links para o código (que é fechado a quem lê)
// Sai com erro se o CHANGELOG não tiver a seção da versão (a release não é publicada).
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const isPublic = process.argv.includes("--publico");
const [version, repo = "jorgemombach/rpgtabletop"] = process.argv.slice(2).filter((argument) => argument !== "--publico");
if (!version) {
  console.error("Uso: node scripts/release-notes.mjs <versão> [dono/repo]");
  process.exit(1);
}

const changelog = readFileSync(path.join(root, "CHANGELOG.md"), "utf8");
const escaped = version.replace(/\./g, "\\.");
const match = changelog.match(new RegExp(`^## \\[${escaped}\\][^\\n]*\\n([\\s\\S]*?)(?=^## \\[|(?![\\s\\S]))`, "m"));
if (!match || !match[1].trim()) {
  console.error(`CHANGELOG.md não tem a seção "## [${version}]" (ou ela está vazia).`);
  process.exit(1);
}

// Tira as definições de link do rodapé do CHANGELOG ("[1.0.0]: https://…").
const notes = match[1]
  .split("\n")
  .filter((line) => !/^\[[^\]]+\]:\s*https?:\/\//.test(line))
  .join("\n")
  .trim();

// Link que só abre para quem vê o código (caminho do repositório ou o endereço dele) vira texto.
const section = isPublic
  ? notes.replace(/\[([^\]]+)\]\((?!https?:\/\/)[^)]*\)|\[([^\]]+)\]\(https:\/\/github\.com\/JorgeMombach\/RpgTabletop[^)]*\)/gi, "$1$2")
  : notes;

const guide = `https://github.com/${repo}${isPublic ? "#readme" : "/blob/master/publico/README.md"}`;
const file = `jamals-tabletop-${version}`;
console.log(`${section}

## Para quem vai mestrar

Baixe o app do seu sistema em **Assets** (abaixo) e abra com dois cliques: a mesa abre numa janela própria, já como mestre. Os jogadores não instalam nada: entram pelo navegador (endereço ou QR code do painel *Convidar jogadores*).

| Sistema | Arquivo |
|---|---|
| Windows | \`jamals-tabletop.exe\` (instalador: recomendado, abre mais rápido e se atualiza sozinho) |
| Windows, sem instalar | \`${file}.exe\` (portátil) |
| Linux | \`${file}.AppImage\` (rode \`chmod +x\` antes) |
| macOS (Apple Silicon) | \`${file}.dmg\` |

- **Windows:** na primeira vez, o SmartScreen avisa "O Windows protegeu o computador" (o app não tem assinatura paga): clique em **Mais informações → Executar assim mesmo**. No aviso do Firewall, permita em **Redes privadas**.
- **macOS:** abra o \`.dmg\` e arraste o app para *Aplicativos*. Sem assinatura da Apple, a primeira abertura é bloqueada: rode \`xattr -cr "/Applications/Jamal's Tabletop.app"\` no Terminal (ou *Ajustes do Sistema → Privacidade e Segurança → Abrir Mesmo Assim*).
- Deixe o app aberto durante o jogo; fechar encerra a sessão. A mesa é salva sozinha, e ao abrir ele oferece continuar.
- Jogando pela internet: todos no mesmo Tailscale. Guia completo no [README](${guide}).

Para conferir a integridade do download, compare com \`SHA256SUMS.txt\`.`);

if (!isPublic) {
  console.log(`
## Docker

\`\`\`bash
docker run -d -p 3000:3000 -e GM_KEY=uma-chave-sua -e PUBLIC_URLS=http://SEU-IP:3000 ghcr.io/${repo}:${version}
\`\`\``);
}
