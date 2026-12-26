// City: sky, roads, pavements, buildings, shops, streetlights, day and night.

import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import {
  asphaltTexture,
  pavementTexture,
  facadeTextures,
  shopSignTexture,
  shutterTexture,
  awningTexture,
  billboardTexture,
  barricadeTexture,
  cloudTexture,
  lightPoolTexture,
  sunSpriteTexture
} from './textures.js';

export const CITY = { half: 180, step: 40, roadWidth: 12, count: 9 };

export const roads = [];
for (let i = -4; i <= 4; i++) roads.push(i * 40);

export const buildings = [];

export function dist2D(a, b) {
  const dx = a.x - b.x;
  const dz = a.z - b.z;
  return Math.sqrt(dx * dx + dz * dz);
}

export function randomRoadPoint(from, minDist = 0) {
  for (let i = 0; i < 80; i++) {
    const alongX = Math.random() < 0.5;
    const road = roads[Math.floor(Math.random() * roads.length)];
    const t = (Math.random() * 2 - 1) * 165;
    const p = alongX ? { x: t, z: road } : { x: road, z: t };
    if (!from || dist2D(p, from) >= minDist) return p;
  }
  return { x: roads[0], z: 0 };
}

export function collide(x, z, radius = 0.9) {
  for (let i = 0; i < buildings.length; i++) {
    const b = buildings[i];
    if (x > b.minX - radius && x < b.maxX + radius && z > b.minZ - radius && z < b.maxZ + radius) {
      return true;
    }
  }
  return false;
}

export function nearestRoadOffset(x, z) {
  let best = Infinity;
  for (const r of roads) best = Math.min(best, Math.abs(x - r), Math.abs(z - r));
  return best;
}

const PALETTE = [0xe6dccb, 0xd8cfc0, 0xc9d2da, 0xdccdb4, 0xc4cfc8, 0xe8dcc2, 0xbcc7d2, 0xd6c3b2];

const SHOP_SIGNS = [
  { text: 'KIRANA', sub: 'SHARMA GENERAL STORE', bg: '#1d6f42', fg: '#fff8e7' },
  { text: 'CHAI POINT', sub: 'GARAM CHAI · SAMOSA', bg: '#7a2c1c', fg: '#ffd9a0' },
  { text: 'MEDICAL', sub: '24 HOUR CHEMIST', bg: '#0f4f8a', fg: '#ffffff' },
  { text: 'MOBILE', sub: 'REPAIR & RECHARGE', bg: '#2c2c34', fg: '#5fe0ff' },
  { text: 'SABZI', sub: 'TAZA SABZI MANDI', bg: '#4b6b23', fg: '#f3ffd6' },
  { text: 'SWEETS', sub: 'MITHAl & NAMKEEN', bg: '#8d1c4f', fg: '#ffe9a8' },
  { text: 'TYRE WORKS', sub: 'PUNCTURE · AIR', bg: '#26303a', fg: '#ffb020' },
  { text: 'DHABA', sub: 'PUNJABI KHANA', bg: '#a3431a', fg: '#fff2cf' }
];

function setFaceUV(geo, w, h, d, su, sv) {
  const uv = geo.attributes.uv;
  const sizes = [
    [d, h],
    [d, h],
    [w, d],
    [w, d],
    [w, h],
    [w, h]
  ];
  for (let f = 0; f < 6; f++) {
    for (let v = 0; v < 4; v++) {
      const i = f * 4 + v;
      uv.setXY(i, uv.getX(i) * (sizes[f][0] / su), uv.getY(i) * (sizes[f][1] / sv));
    }
  }
  uv.needsUpdate = true;
}

export function buildCity(scene) {
  const mobile = /Android|iPhone|iPad|Mobile/i.test(navigator.userAgent);
  const shadowSize = mobile ? 1024 : 2048;

  scene.fog = new THREE.Fog(0x9fc6e8, 80, 330);

  /* ------------------------------- SKY ------------------------------- */
  const skyGeo = new THREE.SphereGeometry(520, 32, 20);
  const skyCount = skyGeo.attributes.position.count;
  skyGeo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(skyCount * 3), 3));
  const sky = new THREE.Mesh(
    skyGeo,
    new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, fog: false, depthWrite: false })
  );
  sky.frustumCulled = false;
  scene.add(sky);

  const starGeo = new THREE.BufferGeometry();
  const starPos = [];
  for (let i = 0; i < 700; i++) {
    const a = Math.random() * Math.PI * 2;
    const y = Math.random() * 0.9 + 0.08;
    const r = 480;
    const rr = Math.sqrt(1 - y * y);
    starPos.push(Math.cos(a) * rr * r, y * r, Math.sin(a) * rr * r);
  }
  starGeo.setAttribute('position', new THREE.Float32BufferAttribute(starPos, 3));
  const starMat = new THREE.PointsMaterial({
    color: 0xdfe8ff,
    size: 1.7,
    sizeAttenuation: false,
    transparent: true,
    opacity: 0,
    depthWrite: false,
    fog: false
  });
  const stars = new THREE.Points(starGeo, starMat);
  scene.add(stars);

  const sunSprite = new THREE.Sprite(
    new THREE.SpriteMaterial({ map: sunSpriteTexture(), transparent: true, depthWrite: false, fog: false })
  );
  sunSprite.scale.setScalar(70);
  scene.add(sunSprite);

  const cloudMat = new THREE.SpriteMaterial({
    map: cloudTexture(),
    transparent: true,
    depthWrite: false,
    fog: false,
    opacity: 0.55
  });
  const clouds = new THREE.Group();
  for (let i = 0; i < 14; i++) {
    const s = new THREE.Sprite(cloudMat);
    const a = Math.random() * Math.PI * 2;
    const r = 200 + Math.random() * 240;
    s.position.set(Math.cos(a) * r, 90 + Math.random() * 90, Math.sin(a) * r);
    const w = 120 + Math.random() * 120;
    s.scale.set(w, w * 0.42, 1);
    clouds.add(s);
  }
  scene.add(clouds);

  /* ------------------------------ LIGHTS ----------------------------- */
  const hemi = new THREE.HemisphereLight(0xbfd8ff, 0x2a2418, 0.75);
  scene.add(hemi);

  const sun = new THREE.DirectionalLight(0xfff2d5, 2.0);
  sun.position.set(80, 140, 40);
  sun.castShadow = true;
  sun.shadow.mapSize.set(shadowSize, shadowSize);
  sun.shadow.camera.near = 1;
  sun.shadow.camera.far = 420;
  sun.shadow.camera.left = -80;
  sun.shadow.camera.right = 80;
  sun.shadow.camera.top = 80;
  sun.shadow.camera.bottom = -80;
  sun.shadow.bias = -0.0008;
  sun.shadow.normalBias = 0.06;
  sun.shadow.radius = 3;
  scene.add(sun);
  scene.add(sun.target);

  const ambient = new THREE.AmbientLight(0x55637a, 0.7);
  scene.add(ambient);

  /* ------------------------------ GROUND ----------------------------- */
  const asphalt = asphaltTexture();
  const groundMap = asphalt.clone();
  groundMap.needsUpdate = true;
  groundMap.repeat.set(110, 110);
  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(1300, 1300),
    new THREE.MeshStandardMaterial({ map: groundMap, color: 0x9aa0a6, roughness: 1 })
  );
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  scene.add(ground);

  /* ------------------------------- ROADS ----------------------------- */
  const roadMat = new THREE.MeshStandardMaterial({ map: asphalt, color: 0xffffff, roughness: 0.88, metalness: 0.05 });
  const roadGeoX = new THREE.PlaneGeometry(370, CITY.roadWidth);
  const roadGeoZ = new THREE.PlaneGeometry(CITY.roadWidth, 370);
  const scaleUV = (geo, ux, uy) => {
    const uv = geo.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * ux, uv.getY(i) * uy);
    uv.needsUpdate = true;
  };
  scaleUV(roadGeoX, 46, 1.5);
  scaleUV(roadGeoZ, 1.5, 46);
  for (const c of roads) {
    const rz = new THREE.Mesh(roadGeoZ, roadMat);
    rz.rotation.x = -Math.PI / 2;
    rz.position.set(c, 0.02, 0);
    rz.receiveShadow = true;
    scene.add(rz);

    const rx = new THREE.Mesh(roadGeoX, roadMat);
    rx.rotation.x = -Math.PI / 2;
    rx.position.set(0, 0.021, c);
    rx.receiveShadow = true;
    scene.add(rx);
  }

  /* ---------------------------- PAVEMENTS ---------------------------- */
  const pav = pavementTexture();
  const slabGeos = [];
  const m4 = new THREE.Matrix4();
  const qId = new THREE.Quaternion();
  const scl = new THREE.Vector3(1, 1, 1);
  for (let i = 0; i < roads.length - 1; i++) {
    for (let j = 0; j < roads.length - 1; j++) {
      const cx = (roads[i] + roads[i + 1]) / 2;
      const cz = (roads[j] + roads[j + 1]) / 2;
      const size = 40 - CITY.roadWidth - 1.2;
      const geo = new THREE.BoxGeometry(size, 0.16, size);
      setFaceUV(geo, size, 0.16, size, 2.4, 2.4);
      geo.translate(cx, 0.08, cz);
      slabGeos.push(geo);
    }
  }
  const pavMesh = new THREE.Mesh(
    mergeGeometries(slabGeos),
    new THREE.MeshStandardMaterial({ map: pav, color: 0xb9b6ad, roughness: 0.95 })
  );
  pavMesh.receiveShadow = true;
  scene.add(pavMesh);

  /* --------------------------- LANE PAINT ---------------------------- */
  const dashMat = new THREE.MeshStandardMaterial({ color: 0xe8e4d4, roughness: 0.7 });
  const dashGeo = new THREE.PlaneGeometry(0.18, 2.6);
  const perRoad = Math.floor(360 / 9);
  const laneCount = roads.length * 2 * 2 * perRoad;
  const dashes = new THREE.InstancedMesh(dashGeo, dashMat, laneCount);
  const qFlat = new THREE.Quaternion().setFromEuler(new THREE.Euler(-Math.PI / 2, 0, 0));
  const qFlat90 = new THREE.Quaternion().setFromEuler(new THREE.Euler(-Math.PI / 2, 0, Math.PI / 2));
  let di = 0;
  for (const c of roads) {
    for (const off of [-3, 3]) {
      for (let k = 0; k < perRoad; k++) {
        const t = -162 + k * 9 + 4;
        m4.compose(new THREE.Vector3(c + off, 0.032, t), qFlat, scl);
        dashes.setMatrixAt(di++, m4);
        m4.compose(new THREE.Vector3(t, 0.033, c + off), qFlat90, scl);
        dashes.setMatrixAt(di++, m4);
      }
    }
  }
  dashes.count = di;
  dashes.instanceMatrix.needsUpdate = true;
  scene.add(dashes);

  // zebra crossings
  const zebraGeo = new THREE.PlaneGeometry(0.6, 5.6);
  const zebraMat = new THREE.MeshStandardMaterial({ color: 0xe6e2d2, roughness: 0.8 });
  const zebra = new THREE.InstancedMesh(zebraGeo, zebraMat, 640);
  let zi = 0;
  for (const x of roads) {
    for (const z of roads) {
      if ((Math.round(x / 40) + Math.round(z / 40)) % 2 !== 0) continue;
      for (const [dx, dz, rot] of [
        [0, -9, 0],
        [0, 9, 0],
        [-9, 0, 1],
        [9, 0, 1]
      ]) {
        for (let s = 0; s < 7; s++) {
          if (zi >= 640) break;
          const along = -5 + s * 1.55;
          const px = x + dx + (dz === 0 ? 0 : along);
          const pz = z + dz + (dx === 0 ? 0 : along);
          m4.compose(
            new THREE.Vector3(px, 0.034, pz),
            rot ? qFlat90 : qFlat,
            scl
          );
          zebra.setMatrixAt(zi++, m4);
        }
      }
    }
  }
  zebra.count = zi;
  zebra.instanceMatrix.needsUpdate = true;
  scene.add(zebra);

  /* ---------------------------- BUILDINGS ---------------------------- */
  const facades = facadeTextures();
  const variantGeos = facades.map(() => []);
  for (let i = 0; i < roads.length - 1; i++) {
    for (let j = 0; j < roads.length - 1; j++) {
      const cx = (roads[i] + roads[i + 1]) / 2;
      const cz = (roads[j] + roads[j + 1]) / 2;
      const n = Math.random() < 0.25 ? 1 : Math.random() < 0.65 ? 2 : 3;
      for (let b = 0; b < n; b++) {
        const w = 7 + Math.random() * 11;
        const d = 7 + Math.random() * 11;
        const limit = 12.5 - Math.max(w, d) / 2;
        const offX = (Math.random() * 2 - 1) * Math.max(0.5, limit);
        const offZ = (Math.random() * 2 - 1) * Math.max(0.5, limit);
        const near = Math.abs(cx) + Math.abs(cz) < 110;
        const h = 7 + Math.random() * (near ? 30 : 18);
        const box = { x: cx + offX, z: cz + offZ, w, d, h };
        boxesToWorld(box, variantGeos);
      }
    }
  }

  function boxesToWorld(b, buckets) {
    const variant = Math.floor(Math.random() * facades.length);
    const geo = new THREE.BoxGeometry(b.w, b.h, b.d);
    setFaceUV(geo, b.w, b.h, b.d, 11.5, 12.6);
    geo.translate(b.x, b.h / 2 + 0.16, b.z);

    const col = new THREE.Color(PALETTE[Math.floor(Math.random() * PALETTE.length)]);
    col.offsetHSL(0, 0, (Math.random() - 0.5) * 0.06);
    const n = geo.attributes.position.count;
    const colors = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      colors[i * 3] = col.r;
      colors[i * 3 + 1] = col.g;
      colors[i * 3 + 2] = col.b;
    }
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    buckets[variant].push(geo);

    buildings.push({
      x: b.x,
      z: b.z,
      w: b.w,
      d: b.d,
      h: b.h,
      minX: b.x - b.w / 2,
      maxX: b.x + b.w / 2,
      minZ: b.z - b.d / 2,
      maxZ: b.z + b.d / 2
    });
  }

  const facadeMats = facades.map((f) => {
    const mat = new THREE.MeshStandardMaterial({
      map: f.map,
      emissiveMap: f.emissive,
      emissive: new THREE.Color(0xffc98a),
      emissiveIntensity: 0,
      vertexColors: true,
      roughness: 0.88,
      metalness: 0.05
    });
    return mat;
  });
  variantGeos.forEach((geos, i) => {
    if (!geos.length) return;
    const mesh = new THREE.Mesh(mergeGeometries(geos), facadeMats[i]);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    scene.add(mesh);
  });

  /* ------------------------- SHOPFRONTS + SIGNS ---------------------- */
  const signGeo = new THREE.PlaneGeometry(4.6, 1.15);
  const shutterGeo = new THREE.PlaneGeometry(4.6, 2.7);
  const awningGeo = new THREE.BoxGeometry(4.8, 0.1, 1.25);
  const shutterMat = new THREE.MeshStandardMaterial({
    map: shutterTexture(),
    color: 0xa8adb4,
    roughness: 0.7,
    metalness: 0.25
  });
  const awningMat = new THREE.MeshStandardMaterial({
    map: awningTexture(),
    roughness: 0.9,
    side: THREE.DoubleSide
  });

  const signSpots = SHOP_SIGNS.map(() => []);
  const shutterSpots = [];
  const awningSpots = [];

  for (const b of buildings) {
    if (b.h < 7.5 || Math.random() < 0.35) continue;
    const sides = [
      { nx: 1, nz: 0, px: b.x + b.w / 2 + 0.05, pz: b.z, rot: Math.PI / 2, gap: Infinity },
      { nx: -1, nz: 0, px: b.x - b.w / 2 - 0.05, pz: b.z, rot: -Math.PI / 2, gap: Infinity },
      { nx: 0, nz: 1, px: b.x, pz: b.z + b.d / 2 + 0.05, rot: 0, gap: Infinity },
      { nx: 0, nz: -1, px: b.x, pz: b.z - b.d / 2 - 0.05, rot: Math.PI, gap: Infinity }
    ];
    for (const s of sides) {
      if (s.nx === 1 || s.nx === -1) {
        for (const r of roads) s.gap = Math.min(s.gap, Math.abs(s.px - r) - CITY.roadWidth / 2);
      } else {
        for (const r of roads) s.gap = Math.min(s.gap, Math.abs(s.pz - r) - CITY.roadWidth / 2);
      }
    }
    sides.sort((a, b2) => a.gap - b2.gap);
    const side = sides[0];
    if (side.gap > 5.5) continue;

    const idx = Math.floor(Math.random() * SHOP_SIGNS.length);
    signSpots[idx].push({ ...side, y: 3.55 });
    shutterSpots.push({ ...side, y: 1.55 });
    awningSpots.push({ ...side, y: 2.95 });
  }

  const signMeshes = SHOP_SIGNS.map((s, i) => {
    const list = signSpots[i];
    if (!list.length) return null;
    const mat = new THREE.MeshStandardMaterial({
      map: shopSignTexture(s.text, s.sub, s.bg, s.fg),
      emissive: new THREE.Color(0xffffff),
      emissiveMap: shopSignTexture(s.text, s.sub, s.bg, s.fg),
      emissiveIntensity: 0.12,
      roughness: 0.6
    });
    const mesh = new THREE.InstancedMesh(signGeo, mat, list.length);
    list.forEach((p, k) => {
      m4.compose(
        new THREE.Vector3(p.px + p.nx * 0.02, p.y, p.pz + p.nz * 0.02),
        new THREE.Quaternion().setFromEuler(new THREE.Euler(0, p.rot, 0)),
        new THREE.Vector3(1, 1, 1)
      );
      mesh.setMatrixAt(k, m4);
    });
    mesh.instanceMatrix.needsUpdate = true;
    scene.add(mesh);
    return { mesh, mat };
  }).filter(Boolean);

  if (shutterSpots.length) {
    const shutters = new THREE.InstancedMesh(shutterGeo, shutterMat, shutterSpots.length);
    shutterSpots.forEach((p, k) => {
      m4.compose(
        new THREE.Vector3(p.px + p.nx * 0.02, p.y, p.pz + p.nz * 0.02),
        new THREE.Quaternion().setFromEuler(new THREE.Euler(0, p.rot, 0)),
        new THREE.Vector3(1, 1, 1)
      );
      shutters.setMatrixAt(k, m4);
    });
    shutters.instanceMatrix.needsUpdate = true;
    scene.add(shutters);
  }

  if (awningSpots.length) {
    const awnings = new THREE.InstancedMesh(awningGeo, awningMat, awningSpots.length);
    const c = new THREE.Color();
    awningSpots.forEach((p, k) => {
      m4.compose(
        new THREE.Vector3(p.px + p.nx * 0.62, p.y, p.pz + p.nz * 0.62),
        new THREE.Quaternion().setFromEuler(new THREE.Euler(p.nz * -0.16, p.rot, p.nx * 0.16)),
        new THREE.Vector3(1, 1, 1)
      );
      awnings.setMatrixAt(k, m4);
      c.setHSL(Math.random(), 0.45, 0.55);
      awnings.setColorAt(k, c);
    });
    awnings.instanceMatrix.needsUpdate = true;
    if (awnings.instanceColor) awnings.instanceColor.needsUpdate = true;
    scene.add(awnings);
  }

  /* ---------------------------- BILLBOARDS --------------------------- */
  const ads = [
    billboardTexture('DELIVERY JOB', 'JOIN THE FLEET TODAY', '#12325c', '#2f7fd1'),
    billboardTexture('CHAI TIME', 'GARAM CHAI ₹15 ONLY', '#5a1d12', '#c95a22'),
    billboardTexture('SALE', 'MEGA SALE · 50% OFF', '#4c1560', '#a12ec4')
  ];
  const adGeo = new THREE.PlaneGeometry(11, 5.4);
  for (let i = 0; i < 9; i++) {
    const p = randomRoadPoint();
    const alongX = Math.random() < 0.5;
    const side = Math.random() < 0.5 ? 1 : -1;
    const x = alongX ? p.x : p.x + side * 9.5;
    const z = alongX ? p.z + side * 9.5 : p.z;
    if (collide(x, z, 3)) continue;
    const g = new THREE.Group();
    const board = new THREE.Mesh(
      adGeo,
      new THREE.MeshStandardMaterial({
        map: ads[i % ads.length],
        roughness: 0.75,
        emissive: new THREE.Color(0xffffff),
        emissiveMap: ads[i % ads.length],
        emissiveIntensity: 0.1
      })
    );
    board.position.y = 11;
    board.castShadow = true;
    g.add(board);
    const legMat = new THREE.MeshStandardMaterial({ color: 0x4c525b, roughness: 0.6, metalness: 0.5 });
    for (const off of [-3.6, 3.6]) {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.18, 8.4, 8), legMat);
      leg.position.set(off, 4.2, 0);
      g.add(leg);
    }
    g.position.set(x, 0, z);
    g.rotation.y = alongX ? 0 : Math.PI / 2;
    scene.add(g);
  }

  /* ------------------------------ TREES ------------------------------ */
  const treeSpots = [];
  for (let i = 0; i < 190; i++) {
    const p = randomRoadPoint();
    const side = Math.random() < 0.5 ? 1 : -1;
    const vert = Math.random() < 0.5;
    const q = vert ? { x: p.x + side * 7.8, z: p.z } : { x: p.x, z: p.z + side * 7.8 };
    if (collide(q.x, q.z, 1.6)) continue;
    if (Math.hypot(q.x, q.z - 60) < 26) continue;
    treeSpots.push(q);
  }
  const trunkGeo = new THREE.CylinderGeometry(0.16, 0.26, 2.2, 7);
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x4a3a2a, roughness: 1 });
  const leafGeo = new THREE.IcosahedronGeometry(1, 1);
  const leafMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9, flatShading: true });
  const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, treeSpots.length);
  const leaves = new THREE.InstancedMesh(leafGeo, leafMat, treeSpots.length * 3);
  const leafColor = new THREE.Color();
  trunkGeo.translate(0, 1.1, 0);
  treeSpots.forEach((p, i) => {
    const s = 0.85 + Math.random() * 0.5;
    m4.compose(new THREE.Vector3(p.x, 0.16, p.z), qId, new THREE.Vector3(s, s, s));
    trunks.setMatrixAt(i, m4);
    for (let k = 0; k < 3; k++) {
      const a = (k / 3) * Math.PI * 2 + Math.random();
      const rad = 0.35 + Math.random() * 0.5;
      m4.compose(
        new THREE.Vector3(p.x + Math.cos(a) * rad, 2.5 + Math.random() * 0.9, p.z + Math.sin(a) * rad),
        qId,
        new THREE.Vector3((1.15 - k * 0.12) * s, (1.05 - k * 0.1) * s, (1.15 - k * 0.12) * s)
      );
      leaves.setMatrixAt(i * 3 + k, m4);
      leafColor.setHSL(0.24 + Math.random() * 0.07, 0.34 + Math.random() * 0.16, 0.14 + Math.random() * 0.1);
      leaves.setColorAt(i * 3 + k, leafColor);
    }
  });
  trunks.castShadow = true;
  leaves.castShadow = true;
  scene.add(trunks, leaves);

  /* -------------------------- STREET LIGHTS -------------------------- */
  const poleGeos = [];
  const lampMat = new THREE.MeshStandardMaterial({
    color: 0x2f353d,
    roughness: 0.6,
    metalness: 0.5,
    emissive: new THREE.Color(0xffd08a),
    emissiveIntensity: 0
  });
  const lampSpots = [];
  for (const x of roads) {
    for (const z of roads) {
      if (Math.random() < 0.5) lampSpots.push({ x: x + 7.6, z: z + 7.6, ry: Math.PI * 0.25 });
    }
  }
  const poleGeo = new THREE.CylinderGeometry(0.1, 0.14, 7, 7);
  poleGeo.translate(0, 3.5, 0);
  const armGeo = new THREE.BoxGeometry(0.1, 0.1, 1.9);
  armGeo.translate(0, 7, 0.9);
  const headGeo = new THREE.SphereGeometry(0.32, 10, 8);
  headGeo.translate(0, 6.85, 1.7);
  poleGeos.push(mergeGeometries([poleGeo, armGeo]));
  const poleMat = new THREE.MeshStandardMaterial({ color: 0x3a4149, roughness: 0.6, metalness: 0.45 });
  const poles = new THREE.InstancedMesh(poleGeos[0], poleMat, lampSpots.length);
  const heads = new THREE.InstancedMesh(
    headGeo,
    new THREE.MeshStandardMaterial({ color: 0x2a2f36, emissive: new THREE.Color(0xffd08a), emissiveIntensity: 0 }),
    lampSpots.length
  );
  lampSpots.forEach((p, i) => {
    m4.compose(
      new THREE.Vector3(p.x, 0.16, p.z),
      new THREE.Quaternion().setFromEuler(new THREE.Euler(0, p.ry, 0)),
      scl
    );
    poles.setMatrixAt(i, m4);
    heads.setMatrixAt(i, m4);
  });
  poles.castShadow = true;
  scene.add(poles, heads);

  // warm light pools under the lamps at night
  const poolMat = new THREE.MeshBasicMaterial({
    map: lightPoolTexture(),
    transparent: true,
    opacity: 0,
    depthWrite: false,
    blending: THREE.AdditiveBlending
  });
  const poolGeo = new THREE.PlaneGeometry(11, 11);
  const pools = new THREE.InstancedMesh(poolGeo, poolMat, lampSpots.length);
  lampSpots.forEach((p, i) => {
    m4.compose(new THREE.Vector3(p.x, 0.045, p.z), qFlat, scl);
    pools.setMatrixAt(i, m4);
  });
  pools.instanceMatrix.needsUpdate = true;
  scene.add(pools);

  /* ---------------------------- BARRICADES -------------------------- */
  const barGeo = new THREE.BoxGeometry(3.4, 0.9, 0.35);
  const barMat = new THREE.MeshStandardMaterial({
    map: barricadeTexture(),
    roughness: 0.8,
    emissive: new THREE.Color(0xffffff),
    emissiveMap: barricadeTexture(),
    emissiveIntensity: 0.08
  });
  const bars = [];
  for (let i = 0; i < 16; i++) {
    const p = randomRoadPoint();
    bars.push({ x: p.x + 4.2, z: p.z + 4.2, ry: Math.random() < 0.5 ? 0 : Math.PI / 2 });
  }
  const barMesh = new THREE.InstancedMesh(barGeo, barMat, bars.length);
  bars.forEach((b, i) => {
    m4.compose(
      new THREE.Vector3(b.x, 0.6, b.z),
      new THREE.Quaternion().setFromEuler(new THREE.Euler(0, b.ry, 0)),
      scl
    );
    barMesh.setMatrixAt(i, m4);
  });
  barMesh.castShadow = true;
  scene.add(barMesh);

  /* ----------------------------- MARKERS ----------------------------- */
  function makeMarker(hex) {
    const g = new THREE.Group();
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(3.1, 4.1, 40),
      new THREE.MeshBasicMaterial({ color: hex, side: THREE.DoubleSide, transparent: true, opacity: 0.95 })
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.05;
    const inner = new THREE.Mesh(
      new THREE.RingGeometry(0.6, 1.1, 24),
      new THREE.MeshBasicMaterial({ color: hex, side: THREE.DoubleSide, transparent: true, opacity: 0.3 })
    );
    inner.rotation.x = -Math.PI / 2;
    inner.position.y = 0.05;
    const beam = new THREE.Mesh(
      new THREE.CylinderGeometry(1.5, 3.2, 18, 20, 1, true),
      new THREE.MeshBasicMaterial({
        color: hex,
        transparent: true,
        opacity: 0.11,
        side: THREE.DoubleSide,
        depthWrite: false
      })
    );
    beam.position.y = 9;
    const arrow = new THREE.Mesh(
      new THREE.ConeGeometry(1.1, 1.8, 4),
      new THREE.MeshBasicMaterial({ color: hex, transparent: true, opacity: 0.85 })
    );
    arrow.rotation.x = Math.PI;
    arrow.position.y = 4.2;
    g.add(ring, inner, beam, arrow);
    g.userData.arrow = arrow;
    g.visible = false;
    scene.add(g);
    return g;
  }
  const pickupMarker = makeMarker(0x29d67a);
  const dropMarker = makeMarker(0xffb020);

  /* ------------------------------ HOUR ------------------------------- */
  const skyTopDay = new THREE.Color(0x4d8ccc);
  const skyHorizonDay = new THREE.Color(0xcfe0ee);
  const skyTopNight = new THREE.Color(0x04060e);
  const skyHorizonNight = new THREE.Color(0x2a2530);
  const skyTopDusk = new THREE.Color(0x1f2b4a);
  const skyHorizonDusk = new THREE.Color(0xef8b45);
  const skyUnderground = new THREE.Color(0x0b0d12);
  const sunDay = new THREE.Color(0xfff3d6);
  const sunDusk = new THREE.Color(0xff9142);
  const top = new THREE.Color();
  const horizon = new THREE.Color();
  const tmp = new THREE.Color();
  const sunDir = new THREE.Vector3();
  const sunOffset = new THREE.Vector3();
  let lastHour = null;
  let daylight = 1;

  function setHour(hour) {
    const h = ((hour % 24) + 24) % 24;
    if (lastHour !== null && Math.abs(h - lastHour) < 0.02) return;
    lastHour = h;

    daylight = Math.max(0, Math.sin(((h - 6) / 12) * Math.PI));
    const dusk =
      Math.max(0, 1 - Math.abs(h - 18.2) / 2.4) + Math.max(0, 1 - Math.abs(h - 5.8) / 2.2);

    top.copy(skyTopNight).lerp(skyTopDay, daylight);
    horizon.copy(skyHorizonNight).lerp(skyHorizonDay, daylight);
    tmp.copy(skyTopDusk);
    top.lerp(tmp, Math.min(0.5, dusk * 0.5));
    tmp.copy(skyHorizonDusk);
    horizon.lerp(tmp, Math.min(0.85, dusk * 0.7));

    const colors = skyGeo.attributes.color;
    for (let i = 0; i < skyCount; i++) {
      const y = skyGeo.attributes.position.getY(i) / 520;
      const t = Math.pow(Math.max(0, y), 0.5);
      tmp.copy(horizon).lerp(top, t);
      if (y < 0) tmp.lerp(skyUnderground, Math.min(1, -y * 3));
      colors.setXYZ(i, tmp.r, tmp.g, tmp.b);
    }
    colors.needsUpdate = true;

    scene.fog.color.copy(horizon);
    scene.fog.near = 60 + daylight * 45;
    scene.fog.far = 230 + daylight * 150;

    const theta = ((h - 6) / 12) * Math.PI;
    sunDir.set(Math.cos(theta) * 0.9, Math.sin(theta), 0.35).normalize();
    sunSprite.position.copy(sunDir).multiplyScalar(470);
    sunSprite.material.opacity = Math.max(0, Math.min(1, daylight * 1.4));
    sunSprite.material.color.copy(sunDay).lerp(sunDusk, Math.min(1, dusk));

    sunOffset.copy(sunDir).multiplyScalar(220);
    sunOffset.y = Math.max(24, sunOffset.y);
    sun.intensity = 0.2 + daylight * 2.7;
    sun.color.copy(sunDay).lerp(sunDusk, Math.min(1, dusk * 0.8));
    sun.castShadow = daylight > 0.08;

    hemi.intensity = 0.55 + daylight * 0.75;
    hemi.color.copy(new THREE.Color(0x2a3550)).lerp(new THREE.Color(0xbfd8ff), daylight);
    hemi.groundColor.copy(new THREE.Color(0x241f1a)).lerp(new THREE.Color(0x6b655c), daylight);
    ambient.intensity = 1.05 + daylight * 0.35;
    ambient.color.copy(new THREE.Color(0x66748c)).lerp(new THREE.Color(0x8fa2bb), daylight);

    const night = 1 - daylight;
    for (const m of facadeMats) m.emissiveIntensity = night * 1.15 + dusk * 0.15;
    lampMat.emissiveIntensity = night * 1.6;
    heads.material.emissiveIntensity = night * 2.2;
    poolMat.opacity = Math.max(0, night - 0.05) * 0.55;
    starMat.opacity = Math.max(0, night - 0.15) * 1.1;
    cloudMat.opacity = 0.35 + daylight * 0.3;
    cloudMat.color.copy(new THREE.Color(0x3a3f4d)).lerp(new THREE.Color(0xffffff), daylight);
    for (const s of signMeshes) s.mat.emissiveIntensity = 0.08 + night * 0.85;
    barMat.emissiveIntensity = 0.05 + night * 0.35;
  }

  function updateShadows(pos) {
    sun.target.position.set(pos.x, 0, pos.z);
    sun.position.set(pos.x + sunOffset.x, sunOffset.y, pos.z + sunOffset.z);
    sun.target.updateMatrixWorld();
  }

  setHour(17.4);
  updateShadows({ x: 0, z: 0 });

  return { setHour, updateShadows, pickupMarker, dropMarker, sun, get daylight() { return daylight; } };
}
