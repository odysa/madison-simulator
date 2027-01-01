// Procedural high-resolution canvas textures for the 711 State St. University
// Book Store interior. Every texture uses NoColorSpace (raw sRGB bytes) and
// integer repeat factors in [1..15] for exact WebGPU/WebGL 2 single-decode parity.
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

export function createBookstoreTextures(anisotropy = 4) {
  const owned = [];
  const track = tex => { owned.push(tex); return tex; };

  // 1. Natural warm commercial oak plank flooring (grounded retail tone, realistic grain)
  const retailFloor = track(makeCanvas(512, 512, (ctx, w, h) => {
    ctx.fillStyle = '#8b6f50';
    ctx.fillRect(0, 0, w, h);
    const rows = 8, rh = h / rows;
    for (let r = 0; r < rows; r++) {
      const y = r * rh;
      const offset = (r * 163) % 256;
      const splits = [0, offset, offset + 256, w];
      for (let s = 0; s < splits.length - 1; s++) {
        const x0 = splits[s], x1 = splits[s + 1];
        if (x1 <= x0) continue;
        const seed = (r * 19 + s * 31) % 7;
        const R = 152 + seed * 4, G = 124 + seed * 3, B = 92 + seed * 3;
        ctx.fillStyle = `rgb(${R},${G},${B})`;
        ctx.fillRect(x0, y + 1, x1 - x0 - 1, rh - 2);
        // Subtle directional wood fibers & knots
        for (let g = 0; g < 12; g++) {
          const gy = y + 3 + g * ((rh - 6) / 12);
          ctx.fillStyle = g % 3 === 0 ? 'rgba(72,48,26,0.16)' : 'rgba(218,192,158,0.09)';
          ctx.fillRect(x0 + 2, gy, x1 - x0 - 4, 2);
        }
        // Subtle micro-mottling for wear realism
        for (let m = 0; m < 6; m++) {
          const mx = x0 + ((r * 53 + m * 71 + s * 17) % Math.max(8, Math.floor(x1 - x0 - 12)));
          ctx.fillStyle = 'rgba(60,40,22,0.07)';
          ctx.fillRect(mx, y + 4 + (m * 7) % (rh - 10), 22, 4);
        }
        ctx.fillStyle = 'rgba(54,36,20,0.42)';
        ctx.fillRect(x0, y, 1.5, rh);
      }
      ctx.fillStyle = 'rgba(54,36,20,0.36)';
      ctx.fillRect(0, y, w, 1.5);
    }
  }, { repeat: [7, 5], anisotropy }));

  // 2. Grounded architectural polished concrete / warm slate-terrazzo walkway
  const terrazzo = track(makeCanvas(512, 512, (ctx, w, h) => {
    ctx.fillStyle = '#a39d94';
    ctx.fillRect(0, 0, w, h);
    const n = 2, s = w / n;
    for (let j = 0; j < n; j++) {
      for (let i = 0; i < n; i++) {
        const v = ((i * 5 + j * 9) % 4) * 3;
        ctx.fillStyle = `rgb(${164 + v},${158 + v},${150 + v})`;
        ctx.fillRect(i * s + 2, j * s + 2, s - 4, s - 4);
        // Subtle troweled concrete sheen clouds
        for (let c = 0; c < 18; c++) {
          const cx = i * s + ((c * 73 + i * 31) % (s - 24));
          const cy = j * s + ((c * 59 + j * 43) % (s - 24));
          ctx.fillStyle = c % 2 ? 'rgba(255,250,240,0.04)' : 'rgba(55,50,44,0.06)';
          ctx.fillRect(cx, cy, 34, 22);
        }
      }
    }
    const flecks = ['#888178', '#746e66', '#c5bfb5', '#68625b', '#9d7670'];
    for (let k = 0; k < 340; k++) {
      const fx = (k * 97 + 13) % w;
      const fy = (k * 61 + 29) % h;
      ctx.fillStyle = flecks[k % flecks.length];
      ctx.fillRect(fx, fy, 2 + (k % 3), 2 + ((k + 1) % 3));
    }
    // Clean expansion joint lines
    ctx.fillStyle = 'rgba(72,66,58,0.45)';
    ctx.fillRect(0, s - 1, w, 2);
    ctx.fillRect(s - 1, 0, 2, h);
  }, { repeat: [5, 5], anisotropy }));

  // 3. Natural honey-maple retail millwork grain (tables, checkout trim, bookcases)
  const lightMaple = track(makeCanvas(512, 256, (ctx, w, h) => {
    ctx.fillStyle = '#b49065';
    ctx.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 2) {
      const wave = Math.sin(y * 0.11) * 7 + Math.cos(y * 0.045) * 5;
      const base = 178 + Math.round(wave);
      ctx.fillStyle = `rgb(${base}, ${Math.round(base * 0.81)}, ${Math.round(base * 0.58)})`;
      ctx.fillRect(0, y, w, 2);
    }
    for (let i = 0; i < 36; i++) {
      ctx.fillStyle = i % 2 ? 'rgba(96,65,36,0.16)' : 'rgba(235,212,178,0.11)';
      ctx.fillRect((i * 83) % w, (i * 37) % h, 140, 2);
    }
  }, { repeat: [2, 2], anisotropy }));

  // 4. Warm architectural plaster wall with subtle texture & natural top/bottom shading
  const plasterWall = track(makeCanvas(512, 512, (ctx, w, h) => {
    const g = ctx.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, '#c6bfb4');
    g.addColorStop(0.16, '#ded8cd');
    g.addColorStop(0.84, '#d9d3c8');
    g.addColorStop(1, '#b8b0a3');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
    // Fine architectural stipple grain (eliminates synthetic flat plastic wall look)
    for (let i = 0; i < 900; i++) {
      const x = (i * 137 + 19) % w;
      const y = (i * 89 + 31) % h;
      ctx.fillStyle = i % 2 ? 'rgba(80,72,62,0.035)' : 'rgba(255,252,246,0.045)';
      ctx.fillRect(x, y, 8 + (i % 14), 5 + (i % 9));
    }
  }, { repeat: [3, 1], anisotropy }));

  // 5. Exposed architectural dark-slate commercial ceiling plenum (real Madison retail look)
  const ceilingPlenum = track(makeCanvas(512, 512, (ctx, w, h) => {
    ctx.fillStyle = '#34373c';
    ctx.fillRect(0, 0, w, h);
    // Subtle corrugated steel deck ribs & structural web joists
    for (let x = 0; x < w; x += 32) {
      ctx.fillStyle = '#3e4248';
      ctx.fillRect(x, 0, 14, h);
      ctx.fillStyle = '#292c30';
      ctx.fillRect(x + 14, 0, 4, h);
    }
    ctx.fillStyle = '#23262a';
    for (let y = 0; y < h; y += 128) {
      ctx.fillRect(0, y, w, 10);
    }
  }, { repeat: [6, 5], anisotropy }));

  // 6. Dense modern bookstore shelves (charcoal steel shelves, shadowed backing, varied books)
  const bookshelf = track(makeCanvas(512, 512, (ctx, w, h) => {
    ctx.fillStyle = '#2b2825';
    ctx.fillRect(0, 0, w, h);
    const shelves = 5, sh = h / shelves;
    const palette = [
      '#9e1b22', '#1d3c5c', '#265441', '#bd7d24', '#31363d',
      '#dfd8c8', '#731e2c', '#275e69', '#4a3d6e', '#a84729',
      '#385c32', '#1c2a3d', '#a63a3a', '#cfc2ab', '#465866'
    ];
    for (let row = 0; row < shelves; row++) {
      const yTop = row * sh;
      const shelfY = yTop + sh - 10;
      const grad = ctx.createLinearGradient(0, yTop, 0, shelfY);
      grad.addColorStop(0, '#171514');
      grad.addColorStop(0.35, '#2b2724');
      grad.addColorStop(1, '#201d1b');
      ctx.fillStyle = grad;
      ctx.fillRect(0, yTop, w, sh - 10);

      let bx = 5;
      let idx = row * 31;
      while (bx < w - 8) {
        idx++;
        const bw = 11 + ((idx * 17) % 15);
        const bh = Math.min(sh - 16, 52 + ((idx * 23) % 30));
        const color = palette[(idx * 7 + row * 5) % palette.length];
        const by = shelfY - bh;
        const clampedW = Math.min(bw - 2, w - bx - 4);
        ctx.fillStyle = color;
        ctx.fillRect(bx, by, clampedW, bh);
        // Realistic top shadow cast by shelf above
        const shGrad = ctx.createLinearGradient(0, yTop, 0, yTop + 26);
        shGrad.addColorStop(0, 'rgba(0,0,0,0.42)');
        shGrad.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = shGrad;
        ctx.fillRect(bx, by, clampedW, Math.min(bh, 26));
        ctx.fillStyle = 'rgba(255,255,255,0.16)';
        ctx.fillRect(bx, by, 2, bh);
        ctx.fillStyle = 'rgba(0,0,0,0.24)';
        ctx.fillRect(bx + clampedW - 2, by, 2, bh);
        ctx.fillStyle = color === '#dfd8c8' || color === '#cfc2ab' ? '#2c2c2c' : 'rgba(245,240,232,0.84)';
        ctx.fillRect(bx + 3, by + 11, Math.max(4, clampedW - 6), 5);
        if (idx % 2 === 0) ctx.fillRect(bx + 3, by + bh - 14, Math.max(4, clampedW - 6), 3);
        bx += bw;
      }
      // Dark charcoal commercial steel shelf lip
      ctx.fillStyle = '#3c3f44';
      ctx.fillRect(0, shelfY, w, 10);
      ctx.fillStyle = '#585c63';
      ctx.fillRect(0, shelfY, w, 2);
      ctx.fillStyle = '#1b1d20';
      ctx.fillRect(0, shelfY + 8, w, 2);
    }
  }, { repeat: [2, 1], anisotropy }));

  // 7. Main Checkout Feature Wall: "THE UNIVERSITY BOOK STORE · EST. 1894"
  const bannerMain = track(makeCanvas(1024, 256, (ctx, w, h) => {
    const g = ctx.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, '#960a10');
    g.addColorStop(0.5, '#b00c14');
    g.addColorStop(1, '#84080e');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#eee6d8';
    ctx.fillRect(24, 18, w - 48, 4);
    ctx.fillRect(24, h - 22, w - 48, 4);

    for (const cx of [86, w - 86]) {
      ctx.fillStyle = '#f2ece0';
      ctx.beginPath();
      ctx.arc(cx, h / 2, 40, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#a30b12';
      ctx.font = 'bold 50px Georgia, serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('W', cx, h / 2 + 3);
    }

    ctx.fillStyle = '#f7f3eb';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'alphabetic';
    ctx.font = 'bold 41px Helvetica, Arial, sans-serif';
    ctx.fillText('THE UNIVERSITY BOOK STORE', w / 2, 114);

    ctx.fillStyle = '#f5d9cc';
    ctx.font = 'bold 23px Helvetica, Arial, sans-serif';
    ctx.fillText('EST. 1894  ·  711 STATE STREET  ·  CHECKOUT & PICKUP', w / 2, 164);

    ctx.fillStyle = 'rgba(247,243,235,0.85)';
    ctx.font = '18px Helvetica, Arial, sans-serif';
    ctx.fillText('BADGER APPAREL  ·  GENERAL BOOKS  ·  TECH  ·  ART SUPPLIES  ·  TEXTBOOKS LOWER LEVEL', w / 2, 204);
  }, { anisotropy }));

  // 8. MOKA Coffee Bar Dark Chalkboard Menu Sign (Real 711 State St Suite 100 feature!)
  const mokaBoard = track(makeCanvas(512, 256, (ctx, w, h) => {
    ctx.fillStyle = '#1e1c1a';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = '#c89e64';
    ctx.lineWidth = 6;
    ctx.strokeRect(10, 10, w - 20, h - 20);
    ctx.fillStyle = '#e5b874';
    ctx.textAlign = 'center';
    ctx.font = 'bold 44px Georgia, serif';
    ctx.fillText('MOKA COFFEE', w / 2, 66);
    ctx.fillStyle = '#c89e64';
    ctx.fillRect(68, 80, w - 136, 2);
    ctx.font = 'bold 20px Helvetica, Arial, sans-serif';
    ctx.fillStyle = '#ebe3d5';
    const items = [
      ['ESPRESSO & AMERICANO', '$3.75'],
      ['WISCONSIN MAPLE LATTE', '$5.25'],
      ['COLD BREW & MOCHA', '$4.95'],
      ['FRESH PASTRIES & MUFFINS', '$3.95']
    ];
    items.forEach(([name, price], i) => {
      const y = 118 + i * 31;
      ctx.textAlign = 'left';
      ctx.fillStyle = '#e6dfd2';
      ctx.fillText(name, 42, y);
      ctx.textAlign = 'right';
      ctx.fillStyle = '#e5b874';
      ctx.fillText(price, w - 42, y);
    });
  }, { anisotropy }));

  // Helper for realistic printed matte-finish retail hanging signs
  const makeRetailSign = (title, subtitle, bg = '#a60d14', fg = '#f5f2eb', accent = '#f2c8c4') =>
    track(makeCanvas(512, 160, (ctx, w, h) => {
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = fg;
      ctx.fillRect(0, 0, w, 7);
      ctx.fillRect(0, h - 7, w, 7);
      ctx.textAlign = 'center';
      ctx.font = 'bold 39px Helvetica, Arial, sans-serif';
      ctx.fillText(title, w / 2, 80);
      ctx.fillStyle = accent;
      ctx.font = 'bold 19px Helvetica, Arial, sans-serif';
      ctx.fillText(subtitle, w / 2, 122);
    }, { anisotropy }));

  const signBadger = makeRetailSign('BADGER GEAR', 'WISCONSIN APPAREL · CAPS · GAME DAY', '#a80c14', '#f7f4ee', '#f5ceca');
  const signStairs = makeRetailSign('LOWER LEVEL ↓', 'TEXTBOOKS · COURSE MATERIALS · ART KITS', '#23272d', '#f5f2eb', '#f0868a');
  const signBooks = makeRetailSign('GENERAL BOOKS', 'BESTSELLERS · UW PRESS · LOCAL AUTHORS', '#2c3d4f', '#f5f2eb', '#c8d9e8');
  const signTech = makeRetailSign('TECH & ART SUPPLIES', 'CAMPUS COMPUTING · FINE ART · STATIONERY', '#2a343e', '#f5f2eb', '#cad8e6');

  // 9. Folded Wisconsin Crimson Hoodie Graphic
  const foldedHoodieRed = track(makeCanvas(256, 256, (ctx, w, h) => {
    ctx.fillStyle = '#a80e16';
    ctx.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 4) {
      ctx.fillStyle = y % 8 ? 'rgba(255,255,255,0.04)' : 'rgba(0,0,0,0.06)';
      ctx.fillRect(0, y, w, 2);
    }
    ctx.fillStyle = 'rgba(0,0,0,0.18)';
    ctx.fillRect(0, 0, 14, h);
    ctx.fillRect(w - 14, 0, 14, h);
    ctx.fillStyle = '#f4f0e8';
    ctx.textAlign = 'center';
    ctx.font = 'bold 34px Helvetica, Arial, sans-serif';
    ctx.fillText('WISCONSIN', w / 2, 92);
    ctx.font = 'bold 78px Georgia, serif';
    ctx.fillText('W', w / 2, 180);
    ctx.font = 'bold 18px Helvetica, Arial, sans-serif';
    ctx.fillStyle = '#f2deda';
    ctx.fillText('BADGERS', w / 2, 220);
  }, { anisotropy }));

  // 10. Folded Off-White Wisconsin Tee Graphic
  const foldedTeeWhite = track(makeCanvas(256, 256, (ctx, w, h) => {
    ctx.fillStyle = '#e5e0d5';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = 'rgba(0,0,0,0.09)';
    ctx.fillRect(0, 0, 12, h);
    ctx.fillRect(w - 12, 0, 12, h);
    ctx.fillStyle = '#a80e16';
    ctx.fillRect(28, 44, w - 56, 8);
    ctx.fillRect(28, 206, w - 56, 8);
    ctx.textAlign = 'center';
    ctx.font = 'bold 30px Helvetica, Arial, sans-serif';
    ctx.fillText('UW–MADISON', w / 2, 108);
    ctx.font = 'bold 46px Georgia, serif';
    ctx.fillText('BADGERS', w / 2, 164);
    ctx.fillStyle = '#2d3136';
    ctx.font = 'bold 18px Helvetica, Arial, sans-serif';
    ctx.fillText('EST. 1848', w / 2, 194);
  }, { anisotropy }));

  // 11. Folded Charcoal/Gray Wisconsin Crewneck Graphic
  const foldedGray = track(makeCanvas(256, 256, (ctx, w, h) => {
    ctx.fillStyle = '#3f444b';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = 'rgba(0,0,0,0.16)';
    ctx.fillRect(0, 0, 14, h);
    ctx.fillRect(w - 14, 0, 14, h);
    ctx.fillStyle = '#f2efe8';
    ctx.textAlign = 'center';
    ctx.font = 'bold 32px Helvetica, Arial, sans-serif';
    ctx.fillText('WISCONSIN', w / 2, 106);
    ctx.fillStyle = '#c81c24';
    ctx.fillRect(46, 122, w - 92, 6);
    ctx.fillStyle = '#e5e7ea';
    ctx.font = 'bold 26px Helvetica, Arial, sans-serif';
    ctx.fillText('ATHLETICS', w / 2, 166);
  }, { anisotropy }));

  // 12. Art & School Supplies Wall Shelving (realistic shadowed shelves, art pads, notebooks)
  const suppliesWall = track(makeCanvas(512, 512, (ctx, w, h) => {
    ctx.fillStyle = '#2f2d2a';
    ctx.fillRect(0, 0, w, h);
    const shelves = 5, sh = h / shelves;
    const itemColors = ['#9c1b22', '#22476b', '#c99322', '#28644f', '#363b42', '#dfd8c8', '#b84232', '#475e78'];
    for (let r = 0; r < shelves; r++) {
      const yTop = r * sh;
      const shelfY = yTop + sh - 10;
      const grad = ctx.createLinearGradient(0, yTop, 0, shelfY);
      grad.addColorStop(0, '#1e1c1a');
      grad.addColorStop(0.4, '#393632');
      grad.addColorStop(1, '#2d2b28');
      ctx.fillStyle = grad;
      ctx.fillRect(0, yTop, w, sh - 10);
      for (let c = 0; c < 8; c++) {
        const x = 10 + c * 62;
        const col = itemColors[(r * 5 + c * 3) % itemColors.length];
        ctx.fillStyle = col;
        ctx.fillRect(x, yTop + 18, 48, sh - 30);
        ctx.fillStyle = '#ebe6dc';
        ctx.fillRect(x + 8, yTop + 32, 32, 14);
        ctx.fillStyle = 'rgba(0,0,0,0.2)';
        ctx.fillRect(x, yTop + 18, 5, sh - 30);
      }
      ctx.fillStyle = '#404348';
      ctx.fillRect(0, shelfY, w, 10);
      ctx.fillStyle = '#5a5e65';
      ctx.fillRect(0, shelfY, w, 2);
    }
  }, { repeat: [2, 1], anisotropy }));

  // 13. Realistic Atmospheric Autumn Library Mall & Memorial Library Exterior Vista
  // Muted architectural limestone, dappled fall foliage (zero flat cartoon blobs!), soft haze.
  const windowVista = track(makeCanvas(1024, 512, (ctx, w, h) => {
    // Soft overcast-warm Madison morning sky
    const sky = ctx.createLinearGradient(0, 0, 0, h * 0.56);
    sky.addColorStop(0, '#8baac4');
    sky.addColorStop(0.55, '#b6cadb');
    sky.addColorStop(1, '#dce3e6');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, w, h * 0.58);

    // Memorial Library classical Indiana limestone facade across Library Mall
    const stone = ctx.createLinearGradient(0, h * 0.16, 0, h * 0.68);
    stone.addColorStop(0, '#b9ae9b');
    stone.addColorStop(0.5, '#c7bca8');
    stone.addColorStop(1, '#a99d8b');
    ctx.fillStyle = stone;
    ctx.fillRect(0, h * 0.18, w, h * 0.50);
    // Stone cornice & shadowed entablature
    ctx.fillStyle = '#978c7a';
    ctx.fillRect(0, h * 0.16, w, 14);
    ctx.fillStyle = 'rgba(52,46,38,0.26)';
    ctx.fillRect(0, h * 0.18 + 12, w, 10);
    ctx.fillStyle = '#aba08e';
    ctx.fillRect(0, h * 0.52, w, 9);

    // Recessed architectural limestone bays with dark-glazed windows & mullions
    const bayW = w / 8;
    for (let i = 0; i < 8; i++) {
      const bx = i * bayW;
      ctx.fillStyle = '#b4a895';
      ctx.fillRect(bx, h * 0.18, 22, h * 0.50);
      ctx.fillStyle = 'rgba(42,38,32,0.18)';
      ctx.fillRect(bx + 22, h * 0.18, 5, h * 0.50);
      // Dark interior-backed recessed glass
      const wg = ctx.createLinearGradient(0, h * 0.24, 0, h * 0.48);
      wg.addColorStop(0, '#36434d');
      wg.addColorStop(0.6, '#4c5c68');
      wg.addColorStop(1, '#2b343c');
      ctx.fillStyle = wg;
      ctx.fillRect(bx + 32, h * 0.24, bayW - 48, h * 0.25);
      ctx.fillRect(bx + 32, h * 0.55, bayW - 48, h * 0.12);
      // Soft diagonal sky sheen across glass
      ctx.fillStyle = 'rgba(205,220,232,0.14)';
      ctx.fillRect(bx + 34, h * 0.25, (bayW - 52) * 0.4, h * 0.23);
      // Fine mullions
      ctx.fillStyle = '#9e9280';
      ctx.fillRect(bx + 32 + (bayW - 48) * 0.5 - 2, h * 0.24, 4, h * 0.25);
      ctx.fillRect(bx + 32, h * 0.36, bayW - 48, 3);
    }

    // Brick Library Mall plaza & shaded tree wells
    const plaza = ctx.createLinearGradient(0, h * 0.67, 0, h);
    plaza.addColorStop(0, '#9e8d7c');
    plaza.addColorStop(1, '#7e6f61');
    ctx.fillStyle = plaza;
    ctx.fillRect(0, h * 0.67, w, h * 0.33);
    ctx.fillStyle = 'rgba(42,34,28,0.16)';
    for (let y = h * 0.70; y < h; y += 16) ctx.fillRect(0, y, w, 2);

    // Painterly dappled autumn Madison elms (hundreds of layered leaf dabs, realistic dark bark)
    const leafPalette = ['#4b5c34', '#5f6f3b', '#877838', '#ad7e34', '#9c582b', '#3a4929', '#756634'];
    const drawAutumnElm = (tx, baseY, scale) => {
      // Tapered textured bark trunk & forked boughs
      ctx.strokeStyle = '#473a2e';
      ctx.lineWidth = 15 * scale;
      ctx.beginPath(); ctx.moveTo(tx, baseY); ctx.lineTo(tx, baseY - 125 * scale); ctx.stroke();
      ctx.lineWidth = 8 * scale;
      ctx.beginPath();
      ctx.moveTo(tx, baseY - 105 * scale); ctx.lineTo(tx - 48 * scale, baseY - 175 * scale);
      ctx.moveTo(tx, baseY - 110 * scale); ctx.lineTo(tx + 52 * scale, baseY - 180 * scale);
      ctx.moveTo(tx, baseY - 120 * scale); ctx.lineTo(tx + 6 * scale, baseY - 195 * scale);
      ctx.stroke();
      // Dappled leaf cluster cloud (deterministic organic scatter)
      for (let k = 0; k < 145; k++) {
        const a = (k * 2.39996);
        const rad = Math.sqrt((k + 1) / 145) * 95 * scale;
        const lx = tx + Math.cos(a) * rad * 1.15;
        const ly = baseY - 185 * scale + Math.sin(a) * rad * 0.68;
        const r = (9 + (k % 11)) * scale;
        ctx.fillStyle = leafPalette[k % leafPalette.length];
        ctx.globalAlpha = 0.72;
        ctx.beginPath();
        ctx.arc(lx, ly, r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1.0;
    };
    drawAutumnElm(215, h * 0.79, 0.92);
    drawAutumnElm(755, h * 0.80, 1.0);

    // Soft daylight atmospheric veil (makes glass vista recede naturally outside)
    ctx.fillStyle = 'rgba(218, 224, 228, 0.18)';
    ctx.fillRect(0, 0, w, h);

    // Subtle red exterior State Street awning shadow along top edge
    ctx.fillStyle = 'rgba(130, 16, 20, 0.88)';
    ctx.fillRect(0, 0, w, 22);
  }, { repeat: [3, 1], anisotropy }));

  return {
    retailFloor,
    terrazzo,
    lightMaple,
    plasterWall,
    ceilingPlenum,
    bookshelf,
    bannerMain,
    mokaBoard,
    signBadger,
    signStairs,
    signBooks,
    signTech,
    foldedHoodieRed,
    foldedTeeWhite,
    foldedGray,
    suppliesWall,
    windowVista,
    dispose() {
      for (const t of owned) t.dispose();
      owned.length = 0;
    }
  };
}
