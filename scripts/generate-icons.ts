import sharp from "sharp";
import fs from "fs";
import path from "path";

const ICONS_DIR = path.join(process.cwd(), "public", "icons");
fs.mkdirSync(ICONS_DIR, { recursive: true });

// Calm editorial emblem for "Estante": deep ink slate book cover with warm terracotta bookmark ribbon
function buildSvg(size: number, maskable: boolean): string {
  const rx = maskable ? 0 : Math.round(size * 0.24);
  const scale = maskable ? 0.68 : 0.82;
  const offset = (size * (1 - scale)) / 2;

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">
  <defs>
    <linearGradient id="estante-bg" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#2D3E4F" />
      <stop offset="100%" stop-color="#1E2B38" />
    </linearGradient>
  </defs>
  <rect width="${size}" height="${size}" rx="${rx}" fill="url(#estante-bg)" />
  <g transform="translate(${offset}, ${offset}) scale(${scale})">
    <svg viewBox="0 0 120 120" width="${size}" height="${size}">
      <!-- Warm cream hardcover silhouette -->
      <rect x="26" y="20" width="68" height="80" rx="10" fill="#FAF8F4" />
      <!-- Subtle spine groove -->
      <rect x="37" y="20" width="4" height="80" fill="#E4DFD4" />
      <!-- Minimalist title lines -->
      <rect x="49" y="54" width="32" height="5" rx="2.5" fill="#2B3A4A" fill-opacity="0.75" />
      <rect x="49" y="65" width="22" height="4.5" rx="2.25" fill="#2B3A4A" fill-opacity="0.35" />
      <!-- Warm terracotta bookmark ribbon -->
      <path d="M 67 20 L 83 20 L 83 47 L 75 41 L 67 47 Z" fill="#B5563C" />
    </svg>
  </g>
</svg>`;
}

async function generate() {
  const specs = [
    { file: "icon-192.png", size: 192, maskable: false },
    { file: "icon-512.png", size: 512, maskable: false },
    { file: "icon-maskable-192.png", size: 192, maskable: true },
    { file: "icon-maskable-512.png", size: 512, maskable: true },
    { file: "apple-touch-icon.png", size: 180, maskable: true },
    { file: "favicon-32.png", size: 32, maskable: false },
  ];

  for (const s of specs) {
    await sharp(Buffer.from(buildSvg(s.size, s.maskable)))
      .png({ compressionLevel: 9 })
      .toFile(path.join(ICONS_DIR, s.file));
    console.log(`Generated public/icons/${s.file}`);
  }

  fs.writeFileSync(
    path.join(ICONS_DIR, "icon.svg"),
    buildSvg(512, false),
    "utf8"
  );
  console.log("Generated public/icons/icon.svg");
}

generate().catch((err) => {
  console.error(err);
  process.exit(1);
});
