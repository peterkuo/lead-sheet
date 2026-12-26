// Original minimalist lead-sheet icon artwork for Lead Sheet.
// Renders rounded ivory sheet with chord bars and lyric lines on sage-forest ground.
import { deflateSync, crc32 } from 'node:zlib';
import { mkdirSync, writeFileSync } from 'node:fs';

function u32(n) {
  const b = Buffer.alloc(4);
  b.writeUInt32BE(n >>> 0);
  return b;
}

function chunk(type, data) {
  const input = Buffer.concat([Buffer.from(type), data]);
  return Buffer.concat([u32(data.length), input, u32(crc32(input))]);
}

function clamp(v, lo, hi) { return v < lo ? lo : v > hi ? hi : v; }

function mix(a, b, t) {
  return [
    Math.round(a[0] + (b[0] - a[0]) * t),
    Math.round(a[1] + (b[1] - a[1]) * t),
    Math.round(a[2] + (b[2] - a[2]) * t)
  ];
}

function sdRoundedBox(px, py, cx, cy, hw, hh, r) {
  const dx = Math.abs(px - cx) - hw + r;
  const dy = Math.abs(py - cy) - hh + r;
  const ox = Math.max(dx, 0);
  const oy = Math.max(dy, 0);
  return Math.hypot(ox, oy) + Math.min(Math.max(dx, dy), 0) - r;
}

function sdCircle(px, py, cx, cy, r) {
  return Math.hypot(px - cx, py - cy) - r;
}

const BG = [0x34, 0x57, 0x47];      // #345747 sage forest
const PAPER = [0xf8, 0xf6, 0xef];   // warm ivory sheet
const INK = [0x2c, 0x38, 0x2f];     // deep slate-forest lyric lines
const CHORD = [0x34, 0x57, 0x47];   // sage accent chord chips
const MUTED = [0xc9, 0xcd, 0xc2];   // subtle paper divider / header bar
const GOLD = [0xb8, 0x7c, 0x3b];    // subtle amber chord highlight dot

mkdirSync('icons', { recursive: true });
for (const n of [180, 192, 512]) {
  const data = Buffer.alloc((n * 3 + 1) * n);
  const aa = 1.4 / n; // anti-aliasing edge width in normalized coords

  for (let y = 0; y < n; y++) {
    const rowOff = y * (n * 3 + 1);
    data[rowOff] = 0; // PNG filter none
    const py = (y + 0.5) / n;

    for (let x = 0; x < n; x++) {
      const px = (x + 0.5) / n;
      let col = BG;

      // Subtle darker lower vignette for quiet tactile depth
      const vig = clamp((py - 0.15) * 0.18, 0, 0.12);
      col = mix(col, [0x1f, 0x36, 0x2c], vig);

      // Paper sheet shadow
      const shDist = sdRoundedBox(px, py, 0.5, 0.525, 0.295, 0.365, 0.065);
      const shA = clamp(1 - shDist / 0.04, 0, 1) * 0.22;
      col = mix(col, [0x14, 0x24, 0x1d], shA);

      // Crisp ivory lead sheet page
      const pageDist = sdRoundedBox(px, py, 0.5, 0.5, 0.295, 0.365, 0.06);
      const pageA = clamp(0.5 - pageDist / aa, 0, 1);
      if (pageA > 0) {
        let pcol = PAPER;

        // Title line + hairline rule
        const titleD = sdRoundedBox(px, py, 0.425, 0.245, 0.14, 0.022, 0.011);
        pcol = mix(pcol, INK, clamp(0.5 - titleD / aa, 0, 1));

        // Key badge circle top-right (accent warm amber)
        const keyD = sdCircle(px, py, 0.675, 0.245, 0.036);
        pcol = mix(pcol, GOLD, clamp(0.5 - keyD / aa, 0, 1));

        // Subtle header divider
        const ruleD = sdRoundedBox(px, py, 0.5, 0.315, 0.215, 0.006, 0.003);
        pcol = mix(pcol, MUTED, clamp(0.5 - ruleD / aa, 0, 1));

        // Row 1: chord chips above lyric line
        const c1 = Math.min(
          sdRoundedBox(px, py, 0.355, 0.395, 0.068, 0.026, 0.013),
          sdRoundedBox(px, py, 0.575, 0.395, 0.052, 0.026, 0.013)
        );
        pcol = mix(pcol, CHORD, clamp(0.5 - c1 / aa, 0, 1));
        const l1 = sdRoundedBox(px, py, 0.495, 0.462, 0.21, 0.015, 0.008);
        pcol = mix(pcol, INK, clamp(0.5 - l1 / aa, 0, 1) * 0.85);

        // Row 2: chord chips above lyric line
        const c2 = Math.min(
          sdRoundedBox(px, py, 0.335, 0.555, 0.048, 0.026, 0.013),
          sdRoundedBox(px, py, 0.515, 0.555, 0.068, 0.026, 0.013),
          sdRoundedBox(px, py, 0.665, 0.555, 0.042, 0.026, 0.013)
        );
        pcol = mix(pcol, CHORD, clamp(0.5 - c2 / aa, 0, 1));
        const l2 = sdRoundedBox(px, py, 0.48, 0.622, 0.195, 0.015, 0.008);
        pcol = mix(pcol, INK, clamp(0.5 - l2 / aa, 0, 1) * 0.85);

        // Row 3: chord chip above shorter closing lyric line + small musical dot
        const c3 = Math.min(
          sdRoundedBox(px, py, 0.37, 0.715, 0.082, 0.026, 0.013),
          sdRoundedBox(px, py, 0.585, 0.715, 0.06, 0.026, 0.013)
        );
        pcol = mix(pcol, GOLD, clamp(0.5 - c3 / aa, 0, 1) * 0.92);
        const l3 = sdRoundedBox(px, py, 0.455, 0.782, 0.17, 0.015, 0.008);
        pcol = mix(pcol, INK, clamp(0.5 - l3 / aa, 0, 1) * 0.78);

        col = mix(col, pcol, pageA);
      }

      const off = rowOff + 1 + x * 3;
      data[off] = col[0];
      data[off + 1] = col[1];
      data[off + 2] = col[2];
    }
  }

  const png = Buffer.concat([
    Buffer.from('89504e470d0a1a0a', 'hex'),
    chunk('IHDR', Buffer.concat([u32(n), u32(n), Buffer.from([8, 2, 0, 0, 0])])),
    chunk('IDAT', deflateSync(data)),
    chunk('IEND', Buffer.alloc(0))
  ]);
  writeFileSync('icons/app-' + n + '.png', png);
}
console.log('Generated icons/app-180.png, app-192.png, app-512.png');
