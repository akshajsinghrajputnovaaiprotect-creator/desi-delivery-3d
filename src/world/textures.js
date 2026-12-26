// Procedural canvas textures: no downloads, works offline inside the APK.

import * as THREE from 'three';

function canvas2d(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return { c, x: c.getContext('2d') };
}

function toTex(c) {
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 2;
  return t;
}

function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function grain(x, w, h, amount, dark = true) {
  const img = x.getImageData(0, 0, w, h);
  const d = img.data;
  for (let i = 0; i < d.length; i += 4) {
    const n = (Math.random() - 0.5) * amount;
    d[i] = Math.max(0, Math.min(255, d[i] + n));
    d[i + 1] = Math.max(0, Math.min(255, d[i + 1] + n));
    d[i + 2] = Math.max(0, Math.min(255, d[i + 2] + (dark ? n : n * 1.1)));
  }
  x.putImageData(img, 0, 0);
}

export function asphaltTexture() {
  if (cache.asphalt) return cache.asphalt;
  const S = 512;
  const { c, x } = canvas2d(S, S);
  x.fillStyle = '#4b4e55';
  x.fillRect(0, 0, S, S);
  // worn patches and old tar repairs (neutral greys only)
  for (let i = 0; i < 30; i++) {
    const g = 46 + Math.random() * 22;
    x.fillStyle = `rgba(${g},${g},${g + 4},${0.12 + Math.random() * 0.16})`;
    x.beginPath();
    x.ellipse(
      Math.random() * S,
      Math.random() * S,
      18 + Math.random() * 60,
      10 + Math.random() * 34,
      Math.random() * 3,
      0,
      Math.PI * 2
    );
    x.fill();
  }
  // gravel specks
  for (let i = 0; i < 2600; i++) {
    const g = 90 + Math.random() * 90;
    x.fillStyle = `rgba(${g},${g},${g + 6},${0.15 + Math.random() * 0.3})`;
    x.fillRect(Math.random() * S, Math.random() * S, 1 + Math.random() * 2, 1 + Math.random() * 2);
  }
  // cracks
  x.strokeStyle = 'rgba(10,10,12,.55)';
  for (let i = 0; i < 12; i++) {
    x.lineWidth = 0.6 + Math.random();
    x.beginPath();
    let px = Math.random() * S;
    let py = Math.random() * S;
    x.moveTo(px, py);
    for (let k = 0; k < 8; k++) {
      px += (Math.random() - 0.5) * 46;
      py += Math.random() * 40;
      x.lineTo(px, py);
    }
    x.stroke();
  }
  grain(x, S, S, 16);
  cache.asphalt = toTex(c);
  return cache.asphalt;
}

export function pavementTexture() {
  if (cache.pavement) return cache.pavement;
  const S = 512;
  const { c, x } = canvas2d(S, S);
  x.fillStyle = '#8e8a82';
  x.fillRect(0, 0, S, S);
  const tile = 64;
  for (let y = 0; y < S; y += tile) {
    for (let px = 0; px < S; px += tile) {
      const g = 120 + Math.random() * 46;
      x.fillStyle = `rgb(${g},${g - 4},${g - 12})`;
      x.fillRect(px + 2, y + 2, tile - 4, tile - 4);
      x.fillStyle = 'rgba(255,255,255,.05)';
      x.fillRect(px + 2, y + 2, tile - 4, 2);
    }
  }
  x.strokeStyle = 'rgba(40,38,34,.5)';
  x.lineWidth = 2;
  for (let i = 0; i <= S; i += tile) {
    x.beginPath();
    x.moveTo(i, 0);
    x.lineTo(i, S);
    x.moveTo(0, i);
    x.lineTo(S, i);
    x.stroke();
  }
  for (let i = 0; i < 900; i++) {
    x.fillStyle = `rgba(60,55,48,${Math.random() * 0.25})`;
    x.fillRect(Math.random() * S, Math.random() * S, 2 + Math.random() * 5, 2 + Math.random() * 5);
  }
  grain(x, S, S, 10);
  cache.pavement = toTex(c);
  return cache.pavement;
}

const FACADE_STYLES = [
  { wall: '#b9a58c', glass: '#38506b', trim: '#8c7a63', seed: 11 },
  { wall: '#cdbfae', glass: '#2f4a63', trim: '#a08f7a', seed: 23 },
  { wall: '#7f8b95', glass: '#2b3f55', trim: '#5d6a76', seed: 37 },
  { wall: '#a6795f', glass: '#33445c', trim: '#7d5a45', seed: 51 }
];

export function facadeTextures() {
  if (cache.facades) return cache.facades;
  const list = [];
  for (const style of FACADE_STYLES) {
    const S = 512;
    const cols = 4;
    const floors = 4;
    const { c, x } = canvas2d(S, S);
    x.fillStyle = style.wall;
    x.fillRect(0, 0, S, S);

    // concrete streaks and stains
    const rnd = mulberry32(style.seed);
    for (let i = 0; i < 60; i++) {
      const px = rnd() * S;
      x.fillStyle = `rgba(60,55,50,${0.03 + rnd() * 0.07})`;
      x.fillRect(px, rnd() * S * 0.4, 3 + rnd() * 12, 60 + rnd() * 260);
    }
    // floor bands
    const fh = S / floors;
    for (let f = 1; f < floors; f++) {
      x.fillStyle = 'rgba(40,36,32,.14)';
      x.fillRect(0, f * fh - 4, S, 8);
      x.fillStyle = 'rgba(255,255,255,.1)';
      x.fillRect(0, f * fh + 4, S, 3);
    }

    const cw = S / cols;
    for (let f = 0; f < floors; f++) {
      for (let k = 0; k < cols; k++) {
        const px = k * cw + cw * 0.2;
        const py = f * fh + fh * 0.24;
        const pw = cw * 0.6;
        const ph = fh * 0.44;

        // frame
        x.fillStyle = style.trim;
        x.fillRect(px - 5, py - 5, pw + 10, ph + 10);

        // glass
        const g = x.createLinearGradient(px, py, px + pw, py + ph);
        g.addColorStop(0, style.glass);
        g.addColorStop(0.45, '#7d97b3');
        g.addColorStop(0.55, style.glass);
        g.addColorStop(1, '#1d2b3a');
        x.fillStyle = g;
        x.fillRect(px, py, pw, ph);

        // mullion
        x.fillStyle = 'rgba(30,34,40,.65)';
        x.fillRect(px + pw / 2 - 2, py, 4, ph);

        // sill
        x.fillStyle = 'rgba(255,255,255,.22)';
        x.fillRect(px - 7, py + ph + 5, pw + 14, 5);
        x.fillStyle = 'rgba(0,0,0,.18)';
        x.fillRect(px - 7, py + ph + 10, pw + 14, 4);

        // window AC unit on some floors
        if (rnd() < 0.22) {
          x.fillStyle = '#cfd4d8';
          x.fillRect(px + pw * 0.55, py + ph + 14, pw * 0.4, ph * 0.26);
          x.strokeStyle = 'rgba(90,95,100,.8)';
          x.lineWidth = 1;
          for (let i = 0; i < 4; i++) {
            x.beginPath();
            x.moveTo(px + pw * 0.58, py + ph + 18 + i * 4);
            x.lineTo(px + pw * 0.92, py + ph + 18 + i * 4);
            x.stroke();
          }
        }
        // balcony railing on some
        if (rnd() < 0.18) {
          x.strokeStyle = 'rgba(60,64,70,.55)';
          x.lineWidth = 2;
          for (let i = 0; i < 10; i++) {
            x.beginPath();
            x.moveTo(px - 6 + i * ((pw + 12) / 9), py + ph * 0.72);
            x.lineTo(px - 6 + i * ((pw + 12) / 9), py + ph + 4);
            x.stroke();
          }
        }
      }
    }
    grain(x, S, S, 8);

    // emissive: lit windows, warm bulbs, dark rest
    const e = canvas2d(S, S);
    e.x.fillStyle = '#000';
    e.x.fillRect(0, 0, S, S);
    const rnd2 = mulberry32(style.seed + 7);
    for (let f = 0; f < floors; f++) {
      for (let k = 0; k < cols; k++) {
        if (rnd2() < 0.46) {
          const px = k * cw + cw * 0.2;
          const py = f * fh + fh * 0.24;
          const pw = cw * 0.6;
          const ph = fh * 0.44;
          const warm = rnd2() < 0.75;
          e.x.fillStyle = warm ? '#ffcf8a' : '#bfe0ff';
          e.x.globalAlpha = 0.55 + rnd2() * 0.45;
          e.x.fillRect(px, py, pw, ph);
          e.x.globalAlpha = 1;
          // curtain shadow
          e.x.fillStyle = 'rgba(0,0,0,.45)';
          e.x.fillRect(px + pw * 0.1, py, pw * 0.18, ph);
        }
      }
    }
    list.push({ map: toTex(c), emissive: toTex(e.c) });
  }
  cache.facades = list;
  return list;
}

export function shopSignTexture(text, sub, bg, fg) {
  const key = 'sign' + text;
  if (cache[key]) return cache[key];
  const { c, x } = canvas2d(512, 128);
  x.fillStyle = bg;
  x.fillRect(0, 0, 512, 128);
  x.fillStyle = 'rgba(0,0,0,.22)';
  x.fillRect(0, 100, 512, 28);
  x.fillStyle = fg;
  x.textAlign = 'center';
  x.textBaseline = 'middle';
  x.font = 'bold 58px system-ui, sans-serif';
  x.fillText(text, 256, 52);
  x.font = '600 22px system-ui, sans-serif';
  x.fillStyle = 'rgba(255,255,255,.75)';
  x.fillText(sub, 256, 96);
  x.strokeStyle = 'rgba(255,255,255,.35)';
  x.lineWidth = 4;
  x.strokeRect(6, 6, 500, 116);
  cache[key] = toTex(c);
  return cache[key];
}

export function shutterTexture() {
  if (cache.shutter) return cache.shutter;
  const { c, x } = canvas2d(256, 256);
  x.fillStyle = '#8b8f95';
  x.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 10) {
    x.fillStyle = y % 20 === 0 ? 'rgba(255,255,255,.14)' : 'rgba(0,0,0,.2)';
    x.fillRect(0, y, 256, 6);
  }
  x.fillStyle = 'rgba(30,32,36,.5)';
  x.fillRect(0, 0, 256, 8);
  x.fillRect(0, 248, 256, 8);
  grain(x, 256, 256, 8);
  cache.shutter = toTex(c);
  return cache.shutter;
}

export function awningTexture() {
  if (cache.awning) return cache.awning;
  const { c, x } = canvas2d(128, 128);
  for (let i = 0; i < 8; i++) {
    x.fillStyle = i % 2 ? '#f2ede2' : '#b8382f';
    x.fillRect((i * 128) / 8, 0, 128 / 8, 128);
  }
  grain(x, 128, 128, 8);
  cache.awning = toTex(c);
  return cache.awning;
}

export function billboardTexture(title, sub, bg1, bg2) {
  const key = 'bill' + title;
  if (cache[key]) return cache[key];
  const { c, x } = canvas2d(512, 256);
  const g = x.createLinearGradient(0, 0, 512, 256);
  g.addColorStop(0, bg1);
  g.addColorStop(1, bg2);
  x.fillStyle = g;
  x.fillRect(0, 0, 512, 256);
  x.fillStyle = 'rgba(0,0,0,.25)';
  x.fillRect(0, 196, 512, 60);
  x.fillStyle = '#fff';
  x.textAlign = 'center';
  x.font = '900 62px system-ui, sans-serif';
  x.fillText(title, 256, 96);
  x.font = '600 30px system-ui, sans-serif';
  x.fillStyle = 'rgba(255,255,255,.85)';
  x.fillText(sub, 256, 158);
  x.font = '700 20px system-ui, sans-serif';
  x.fillStyle = '#ffd166';
  x.fillText('DESI DELIVERY 3D', 256, 228);
  cache[key] = toTex(c);
  return cache[key];
}

export function barricadeTexture() {
  if (cache.barricade) return cache.barricade;
  const { c, x } = canvas2d(128, 64);
  for (let i = 0; i < 8; i++) {
    x.fillStyle = i % 2 ? '#f1f1ee' : '#d8402c';
    x.fillRect((i * 128) / 8, 0, 128 / 8, 64);
  }
  grain(x, 128, 64, 8);
  cache.barricade = toTex(c);
  return cache.barricade;
}

export function plateTexture() {
  if (cache.plate) return cache.plate;
  const { c, x } = canvas2d(256, 128);
  x.fillStyle = '#f2f0e6';
  x.fillRect(0, 0, 256, 128);
  x.fillStyle = '#0d3b8f';
  x.fillRect(0, 0, 256, 14);
  x.fillStyle = '#111';
  x.textAlign = 'center';
  x.font = 'bold 54px monospace';
  x.fillText('UP 32 AB', 128, 66);
  x.font = 'bold 46px monospace';
  x.fillText('1234', 128, 112);
  x.strokeStyle = '#111';
  x.lineWidth = 6;
  x.strokeRect(3, 3, 250, 122);
  cache.plate = toTex(c);
  return cache.plate;
}

export function mirrorTexture() {
  if (cache.mirror) return cache.mirror;
  const { c, x } = canvas2d(256, 128);
  const g = x.createLinearGradient(0, 0, 0, 128);
  g.addColorStop(0, '#5b7896');
  g.addColorStop(0.5, '#3b4a5a');
  g.addColorStop(0.52, '#23282e');
  g.addColorStop(1, '#14171b');
  x.fillStyle = g;
  x.fillRect(0, 0, 256, 128);
  for (let i = 0; i < 14; i++) {
    x.fillStyle = `rgba(255,${180 + Math.random() * 60},120,${0.15 + Math.random() * 0.4})`;
    x.beginPath();
    x.arc(Math.random() * 256, 54 + Math.random() * 70, 2 + Math.random() * 6, 0, Math.PI * 2);
    x.fill();
  }
  x.fillStyle = 'rgba(255,255,255,.18)';
  x.fillRect(30, 10, 12, 100);
  cache.mirror = toTex(c);
  return cache.mirror;
}

export function logoTexture(text = 'DESI', bg = '#ffb020', fg = '#171208') {
  const key = 'logo' + text;
  if (cache[key]) return cache[key];
  const { c, x } = canvas2d(256, 128);
  x.fillStyle = bg;
  x.fillRect(0, 0, 256, 128);
  x.fillStyle = fg;
  x.textAlign = 'center';
  x.textBaseline = 'middle';
  x.font = '900 62px system-ui, sans-serif';
  x.fillText(text, 128, 52);
  x.font = '700 24px system-ui, sans-serif';
  x.fillText('DELIVERY', 128, 100);
  cache[key] = toTex(c);
  return cache[key];
}

export function lightPoolTexture() {
  if (cache.pool) return cache.pool;
  const { c, x } = canvas2d(128, 128);
  const g = x.createRadialGradient(64, 64, 2, 64, 64, 62);
  g.addColorStop(0, 'rgba(255,220,160,.85)');
  g.addColorStop(0.4, 'rgba(255,196,120,.35)');
  g.addColorStop(1, 'rgba(255,180,90,0)');
  x.fillStyle = g;
  x.fillRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  cache.pool = t;
  return t;
}

export function cloudTexture() {
  if (cache.cloud) return cache.cloud;
  const { c, x } = canvas2d(256, 128);
  for (let i = 0; i < 34; i++) {
    const px = 40 + Math.random() * 176;
    const py = 45 + Math.random() * 45;
    const r = 16 + Math.random() * 34;
    const g = x.createRadialGradient(px, py, 1, px, py, r);
    g.addColorStop(0, 'rgba(255,255,255,.55)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    x.fillStyle = g;
    x.beginPath();
    x.arc(px, py, r, 0, Math.PI * 2);
    x.fill();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  cache.cloud = t;
  return t;
}

export function sunSpriteTexture() {
  if (cache.sun) return cache.sun;
  const { c, x } = canvas2d(128, 128);
  const g = x.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0, 'rgba(255,255,245,1)');
  g.addColorStop(0.18, 'rgba(255,244,200,.95)');
  g.addColorStop(0.45, 'rgba(255,200,130,.35)');
  g.addColorStop(1, 'rgba(255,180,90,0)');
  x.fillStyle = g;
  x.fillRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  cache.sun = t;
  return t;
}

const cache = {};
