// Procedural high-resolution canvas textures for Fugu Asian Fusion's interior.
// Keeps the bundle self-contained while giving rich tactile surfaces:
// slate tiles, walnut wood grain, warm brick, silk lanterns, menu board,
// Chinese ink-wash / calligraphy art, and aquarium reef backdrop.
import * as T from 'three';

function makeCanvas(w, h, draw, { repeat = [1, 1], anisotropy = 4 } = {}) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  draw(c.getContext('2d'), w, h);
  const tex = new T.CanvasTexture(c);
  // Keep raw sRGB bytes in NoColorSpace (RGBA8 / rgba8unorm) so BOTH WebGL 2
  // and WebGPU sample raw sRGB and apply the exact same single linear decode.
  tex.colorSpace = T.NoColorSpace;
  tex.wrapS = repeat[0] === 1 && repeat[1] === 1 ? T.ClampToEdgeWrapping : T.RepeatWrapping;
  tex.wrapT = tex.wrapS;
  tex.repeat.set(repeat[0], repeat[1]);
  tex.anisotropy = anisotropy;
  tex.needsUpdate = true;
  return tex;
}

export function createFuguTextures(anisotropy = 4) {
  const owned = [];
  const track = tex => { owned.push(tex); return tex; };

  // 1. Dark warm slate-ceramic dining floor tiles
  const floorTile = track(makeCanvas(512, 512, (ctx, w, h) => {
    ctx.fillStyle = '#25211e';
    ctx.fillRect(0, 0, w, h);
    const n = 4, s = w / n;
    for (let j = 0; j < n; j++) {
      for (let i = 0; i < n; i++) {
        const v = ((i * 7 + j * 13) % 5) * 3;
        ctx.fillStyle = `rgb(${54 + v}, ${48 + v}, ${43 + v})`;
        ctx.fillRect(i * s + 3, j * s + 3, s - 6, s - 6);
        // Subtle mineral mottling
        for (let k = 0; k < 14; k++) {
          const rx = i * s + 8 + ((i * 31 + k * 53) % (s - 16));
          const ry = j * s + 8 + ((j * 47 + k * 29) % (s - 16));
          ctx.fillStyle = k % 2 ? 'rgba(255,240,220,0.035)' : 'rgba(15,10,8,0.06)';
          ctx.fillRect(rx, ry, 18, 12);
        }
      }
    }
  }, { repeat: [4, 12], anisotropy }));

  // 2. Dark walnut wood grain for booths, tables, beams, counter slats
  const walnut = track(makeCanvas(512, 256, (ctx, w, h) => {
    ctx.fillStyle = '#3d2417';
    ctx.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 2) {
      const wave = Math.sin(y * 0.14) * 8 + Math.cos(y * 0.04) * 6;
      const shade = 48 + Math.round(wave);
      ctx.fillStyle = `rgb(${shade + 18}, ${Math.round(shade * 0.62)}, ${Math.round(shade * 0.38)})`;
      ctx.fillRect(0, y, w, 2);
    }
    for (let i = 0; i < 40; i++) {
      ctx.fillStyle = i % 2 ? 'rgba(20,9,4,0.18)' : 'rgba(120,76,44,0.1)';
      ctx.fillRect((i * 73) % w, (i * 37) % h, 140, 2);
    }
  }, { repeat: [2, 2], anisotropy }));

  // 3. Exposed warm brick for main dining room walls
  const brick = track(makeCanvas(512, 512, (ctx, w, h) => {
    ctx.fillStyle = '#3b2e28';
    ctx.fillRect(0, 0, w, h);
    const rows = 12, cols = 6, rh = h / rows, cw = w / cols;
    for (let r = 0; r < rows; r++) {
      const off = (r % 2) * (cw * 0.5);
      for (let c = -1; c <= cols; c++) {
        const seed = (r * 19 + c * 31) & 15;
        const R = 112 + seed * 2, G = 56 + seed, B = 42 + (seed >> 1);
        ctx.fillStyle = `rgb(${R},${G},${B})`;
        ctx.fillRect(c * cw + off + 3, r * rh + 3, cw - 6, rh - 6);
        ctx.fillStyle = 'rgba(0,0,0,0.12)';
        ctx.fillRect(c * cw + off + 3, r * rh + rh - 6, cw - 6, 3);
      }
    }
  }, { repeat: [4, 2], anisotropy }));

  // 4. Tufted burgundy leather for built-in booths
  const leather = track(makeCanvas(256, 256, (ctx, w, h) => {
    ctx.fillStyle = '#63181e';
    ctx.fillRect(0, 0, w, h);
    const cols = 4;
    for (let i = 0; i < cols; i++) {
      const x = (i / cols) * w, cw = w / cols;
      const g = ctx.createLinearGradient(x, 0, x + cw, 0);
      g.addColorStop(0, '#3e0d12');
      g.addColorStop(0.2, '#792028');
      g.addColorStop(0.5, '#8a262f');
      g.addColorStop(0.8, '#741e25');
      g.addColorStop(1, '#3e0d12');
      ctx.fillStyle = g;
      ctx.fillRect(x, 0, cw, h);
    }
  }, { repeat: [2, 1], anisotropy }));

  // 5. Ribbed warm red/amber silk lantern texture
  const lantern = track(makeCanvas(256, 256, (ctx, w, h) => {
    const g = ctx.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, '#9c1b18');
    g.addColorStop(0.25, '#e04224');
    g.addColorStop(0.55, '#ff8d3b');
    g.addColorStop(0.85, '#d6351c');
    g.addColorStop(1, '#8c1512');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = 'rgba(80,12,8,0.45)';
    ctx.lineWidth = 3;
    for (let y = 16; y < h; y += 22) {
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke();
    }
  }, { anisotropy }));

  // 6. High-res illuminated Fugu Menu Board behind the ordering counter
  const menuBoard = track(makeCanvas(1024, 512, (ctx, w, h) => {
    ctx.fillStyle = '#181414';
    ctx.fillRect(0, 0, w, h);
    // Double gold border
    ctx.strokeStyle = '#d8a84e';
    ctx.lineWidth = 6;
    ctx.strokeRect(14, 14, w - 28, h - 28);
    ctx.lineWidth = 2;
    ctx.strokeRect(24, 24, w - 48, h - 48);

    // Header
    ctx.fillStyle = '#991b22';
    ctx.fillRect(30, 30, w - 60, 74);
    ctx.fillStyle = '#f6d17a';
    ctx.font = 'bold 42px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText('FUGU ASIAN FUSION  ·  411 W. GILMAN', w / 2, 78);

    const cols = [
      {
        title: 'SICHUAN SPECIALTIES',
        items: [
          ['Dry Hot Pot Beef', '$16.95'],
          ['Twice-Cooked Spicy Fish', '$17.95'],
          ['Grilled Whole Fish (Green Pepper)', '$26.95'],
          ["Mao's Braised Pork Belly", '$15.95'],
          ['Chongqing Spicy Chicken', '$15.50'],
          ['Poached Beef in Chili Oil', '$16.50'],
          ['Mapo Tofu w/ Fish Fillet', '$15.95']
        ]
      },
      {
        title: 'NOODLES, DIM SUM & DRINKS',
        items: [
          ['Wontons in Red Chili Oil', '$8.95'],
          ['Sichuan Dan Dan Noodles', '$10.95'],
          ['Mala Beef Brisket Noodles', '$13.95'],
          ['Sour Cabbage Fish Soup', '$16.95'],
          ['Crispy Scallion Pancake', '$6.95'],
          ['Tsingtao / Sapporo Beer', '$5.50'],
          ['Jasmine Iced Tea', '$3.75']
        ]
      }
    ];
    cols.forEach((col, ci) => {
      const x0 = ci === 0 ? 54 : 536;
      const cw = 434;
      ctx.fillStyle = '#f0be5b';
      ctx.font = 'bold 22px sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText(col.title, x0, 146);
      ctx.fillStyle = '#991b22';
      ctx.fillRect(x0, 156, cw, 3);
      ctx.font = '20px sans-serif';
      col.items.forEach(([name, price], i) => {
        const y = 194 + i * 42;
        ctx.fillStyle = '#f3eadb';
        ctx.textAlign = 'left';
        ctx.fillText(name, x0, y);
        ctx.fillStyle = '#f4cb74';
        ctx.textAlign = 'right';
        ctx.fillText(price, x0 + cw, y);
        ctx.fillStyle = 'rgba(255,255,255,0.08)';
        ctx.fillRect(x0, y + 10, cw, 1);
      });
    });
  }, { anisotropy }));

  // 7. Calligraphy feature plaque ("河豚 · FUGU" on deep crimson lacquer)
  const plaque = track(makeCanvas(512, 256, (ctx, w, h) => {
    ctx.fillStyle = '#6c1218';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = '#e4ba5d';
    ctx.lineWidth = 8;
    ctx.strokeRect(12, 12, w - 24, h - 24);
    ctx.lineWidth = 2;
    ctx.strokeRect(24, 24, w - 48, h - 48);
    ctx.fillStyle = '#f6d47d';
    ctx.textAlign = 'center';
    ctx.font = 'bold 88px serif';
    ctx.fillText('河 豚', w / 2, 134);
    ctx.font = 'bold 30px Georgia, serif';
    ctx.fillStyle = '#f7efe1';
    ctx.fillText('F U G U  ·  M A D I S O N', w / 2, 198);
  }, { anisotropy }));

  // 8. Framed ink-wash wall art (misty mountain + bamboo scroll)
  const inkArt = track(makeCanvas(256, 384, (ctx, w, h) => {
    ctx.fillStyle = '#efe5cf';
    ctx.fillRect(0, 0, w, h);
    // Distant misty mountains
    ctx.fillStyle = 'rgba(42,46,48,0.28)';
    ctx.beginPath();
    ctx.moveTo(0, 260); ctx.quadraticCurveTo(75, 160, 145, 225);
    ctx.quadraticCurveTo(205, 155, 256, 215); ctx.lineTo(256, 384); ctx.lineTo(0, 384);
    ctx.fill();
    ctx.fillStyle = 'rgba(28,32,34,0.52)';
    ctx.beginPath();
    ctx.moveTo(0, 310); ctx.quadraticCurveTo(95, 225, 185, 290);
    ctx.quadraticCurveTo(225, 250, 256, 275); ctx.lineTo(256, 384); ctx.lineTo(0, 384);
    ctx.fill();
    // Bamboo stalks
    ctx.strokeStyle = '#1f2322';
    ctx.lineWidth = 5;
    for (const bx of [54, 78]) {
      ctx.beginPath(); ctx.moveTo(bx, 370); ctx.lineTo(bx + 18, 45); ctx.stroke();
    }
    ctx.fillStyle = '#252a28';
    for (let i = 0; i < 9; i++) {
      ctx.save();
      ctx.translate(64 + (i % 2) * 20, 75 + i * 26);
      ctx.rotate(i % 2 ? -0.45 : 0.45);
      ctx.beginPath(); ctx.ellipse(18, 0, 22, 4.5, 0, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }
    // Red artist seal stamp
    ctx.fillStyle = '#b42324';
    ctx.fillRect(194, 52, 26, 26);
    ctx.fillStyle = '#efe5cf';
    ctx.font = 'bold 16px serif';
    ctx.textAlign = 'center';
    ctx.fillText('福', 207, 71);
  }, { anisotropy }));

  // 9. Backlit aquarium reef backdrop
  const aquarium = track(makeCanvas(512, 256, (ctx, w, h) => {
    const g = ctx.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, '#146e8c');
    g.addColorStop(0.55, '#0c4763');
    g.addColorStop(1, '#072438');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
    // Soft underwater caustic rays
    for (let i = 0; i < 8; i++) {
      ctx.fillStyle = 'rgba(130, 235, 255, 0.08)';
      ctx.beginPath();
      ctx.moveTo(i * 70, 0); ctx.lineTo(i * 70 + 35, 0);
      ctx.lineTo(i * 70 - 30, h); ctx.lineTo(i * 70 - 65, h);
      ctx.fill();
    }
    // Aquatic plants silhouettes along the bottom
    ctx.fillStyle = '#0f5c4a';
    for (let i = 0; i < 16; i++) {
      const x = 18 + i * 32;
      ctx.beginPath();
      ctx.moveTo(x, h);
      ctx.quadraticCurveTo(x - 14, h - 55, x + 6, h - 95 - (i % 3) * 24);
      ctx.quadraticCurveTo(x + 18, h - 45, x + 12, h);
      ctx.fill();
    }
  }, { anisotropy }));

  return {
    floorTile, walnut, brick, leather, lantern, menuBoard, plaque, inkArt, aquarium,
    dispose() { for (const t of owned) t.dispose(); owned.length = 0; }
  };
}
