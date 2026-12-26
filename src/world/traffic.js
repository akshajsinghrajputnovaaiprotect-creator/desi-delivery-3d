// City traffic: hatchbacks, autos and scooters on lanes, with lights and wheels.

import * as THREE from 'three';
import { roads } from './city.js';
import { plateTexture } from './textures.js';

const CAR_COLORS = [0xb7bcc4, 0x2b3340, 0x8f2f2f, 0x2f6b8f, 0xd8d2c4, 0x3c4a3c, 0x6b4f2f, 0xe4e6ea];

function carBuilder() {
  const paint = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.35, metalness: 0.5 });
  const glass = new THREE.MeshStandardMaterial({ color: 0x1b2530, roughness: 0.1, metalness: 0.7 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x121418, roughness: 0.9 });
  const rubber = new THREE.MeshStandardMaterial({ color: 0x0d0f12, roughness: 1 });
  const chrome = new THREE.MeshStandardMaterial({ color: 0xa9b0b8, roughness: 0.3, metalness: 1 });
  const head = new THREE.MeshStandardMaterial({ color: 0xfff4d6, emissive: 0xffe9b0, emissiveIntensity: 1.1 });
  const tail = new THREE.MeshStandardMaterial({ color: 0xff3a2a, emissive: 0x991008, emissiveIntensity: 1.2 });

  return { paint, glass, dark, rubber, chrome, head, tail };
}

export function createTraffic(scene, count = 22) {
  const group = new THREE.Group();
  scene.add(group);

  const cars = [];
  const shared = carBuilder();
  const plateMat = new THREE.MeshBasicMaterial({ map: plateTexture() });
  const wheelGeo = new THREE.TorusGeometry(0.3, 0.1, 6, 12);
  const rimGeo = new THREE.CylinderGeometry(0.17, 0.17, 0.16, 10);

  const wheel = (parent, x, y, z) => {
    const g = new THREE.Group();
    const tyre = new THREE.Mesh(wheelGeo, shared.rubber);
    tyre.rotation.y = Math.PI / 2;
    const rim = new THREE.Mesh(rimGeo, shared.chrome);
    rim.rotation.z = Math.PI / 2;
    g.add(tyre, rim);
    g.position.set(x, y, z);
    parent.add(g);
    return g;
  };

  const box = (parent, w, h, d, mat, x, y, z) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set(x, y, z);
    parent.add(m);
    return m;
  };

  function makeCar(color, isSuv) {
    const g = new THREE.Group();
    const paint = shared.paint.clone();
    paint.color.setHex(color);
    const W = isSuv ? 1.96 : 1.78;
    const H = isSuv ? 0.82 : 0.62;
    box(g, W, H, 3.9, paint, 0, 0.62, 0);
    box(g, W - 0.08, 0.2, 3.55, paint, 0, 0.98, 0);
    const cab = box(g, W - 0.16, isSuv ? 0.72 : 0.58, 2.05, shared.glass, 0, isSuv ? 1.42 : 1.34, -0.15);
    cab.castShadow = true;
    box(g, W - 0.3, 0.06, 1.85, paint, 0, isSuv ? 1.79 : 1.64, -0.2);
    // windshield band
    box(g, W - 0.22, 0.16, 0.06, shared.dark, 0, 0.98, 1.94);
    // bumpers
    box(g, W - 0.05, 0.18, 0.16, shared.dark, 0, 0.4, 1.94);
    box(g, W - 0.05, 0.18, 0.16, shared.dark, 0, 0.4, -1.94);
    // lights
    for (const x of [-W / 2 + 0.3, W / 2 - 0.3]) {
      box(g, 0.34, 0.16, 0.05, shared.head, x, 0.76, 1.97);
      box(g, 0.28, 0.2, 0.05, shared.tail, x, 0.8, -1.97);
    }
    // mirrors
    for (const s of [-1, 1]) box(g, 0.1, 0.09, 0.16, shared.dark, s * (W / 2 + 0.05), 1.16, 0.85);
    // plate
    const plate = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 0.2), plateMat);
    plate.position.set(0, 0.46, -1.99);
    plate.rotation.y = Math.PI;
    g.add(plate);

    const wheels = [wheel(g, -W / 2, 0.33, 1.25), wheel(g, W / 2, 0.33, 1.25), wheel(g, -W / 2, 0.33, -1.25), wheel(g, W / 2, 0.33, -1.25)];
    g.traverse((o) => {
      if (o.isMesh) o.castShadow = true;
    });
    return { g, wheels, len: 4.0 };
  }

  function makeAuto() {
    const g = new THREE.Group();
    const yellow = new THREE.MeshStandardMaterial({ color: 0xe8b21e, roughness: 0.45, metalness: 0.25 });
    const green = new THREE.MeshStandardMaterial({ color: 0x1f5c3a, roughness: 0.5, metalness: 0.15 });
    const black = new THREE.MeshStandardMaterial({ color: 0x101216, roughness: 0.8 });

    box(g, 1.35, 0.55, 2.2, yellow, 0, 0.62, -0.1);
    box(g, 1.3, 0.7, 0.9, green, 0, 0.72, 1.0);
    // canopy
    box(g, 1.36, 0.07, 2.45, black, 0, 1.68, -0.1);
    box(g, 1.16, 0.62, 0.05, new THREE.MeshStandardMaterial({ color: 0x24303c, roughness: 0.2, metalness: 0.6 }), 0, 1.34, 1.16);
    for (const [x, z] of [
      [-0.64, 1.05],
      [0.64, 1.05],
      [-0.64, -0.75],
      [0.64, -0.75]
    ]) {
      const p = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 1.0, 6), black);
      p.position.set(x, 1.2, z);
      g.add(p);
    }
    // seat
    box(g, 1.1, 0.18, 0.5, black, 0, 1.0, -0.2);
    box(g, 1.1, 0.4, 0.16, black, 0, 1.2, -0.5);
    // rear window flap
    box(g, 1.3, 0.45, 0.06, black, 0, 1.4, -1.35);
    for (const x of [-0.42, 0.42]) box(g, 0.26, 0.14, 0.05, shared.head, x, 0.72, 1.42);
    box(g, 0.22, 0.16, 0.05, shared.tail, 0, 0.7, -1.42);
    box(g, 0.22, 0.7, 0.06, black, 0.5, 1.0, 1.4);
    const wheels = [wheel(g, 0, 0.28, 1.05), wheel(g, -0.62, 0.28, -0.95), wheel(g, 0.62, 0.28, -0.95)];
    g.traverse((o) => {
      if (o.isMesh) o.castShadow = true;
    });
    return { g, wheels, len: 2.8 };
  }

  function makeScooter() {
    const g = new THREE.Group();
    const body = new THREE.MeshStandardMaterial({ color: CAR_COLORS[Math.floor(Math.random() * CAR_COLORS.length)], roughness: 0.4, metalness: 0.3 });
    const dark = new THREE.MeshStandardMaterial({ color: 0x15181d, roughness: 0.85 });
    box(g, 0.36, 0.3, 1.3, body, 0, 0.55, 0);
    box(g, 0.4, 0.5, 0.16, body, 0, 0.85, 0.55);
    box(g, 0.34, 0.12, 0.45, dark, 0, 0.82, -0.2);
    const wheels = [wheel(g, 0, 0.3, 0.62), wheel(g, 0, 0.3, -0.6)];
    // rider
    const jacket = new THREE.MeshStandardMaterial({ color: 0x2b3442, roughness: 0.9 });
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.15, 10, 8), jacket);
    head.position.set(0, 1.55, 0);
    const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.17, 0.4, 4, 8), jacket);
    torso.position.set(0, 1.2, -0.05);
    torso.rotation.x = 0.3;
    const helmet = new THREE.Mesh(new THREE.SphereGeometry(0.17, 10, 8), dark);
    helmet.position.set(0, 1.58, 0);
    g.add(head, torso, helmet);
    g.traverse((o) => {
      if (o.isMesh) o.castShadow = true;
    });
    return { g, wheels, len: 1.8 };
  }

  for (let i = 0; i < count; i++) {
    const r = Math.random();
    const model = r < 0.62 ? makeCar(CAR_COLORS[Math.floor(Math.random() * CAR_COLORS.length)], Math.random() < 0.35) : r < 0.9 ? makeAuto() : makeScooter();
    group.add(model.g);

    const alongZ = Math.random() < 0.5;
    const dir = Math.random() < 0.5 ? 1 : -1;
    const lane = (Math.random() < 0.5 ? 1 : -1) * (2.2 + Math.random() * 1.6);
    const road = roads[Math.floor(Math.random() * roads.length)];
    const pos = (Math.random() * 2 - 1) * 165;
    const wrongSide = Math.random() < 0.16 ? -dir : 1;

    const car = {
      g: model.g,
      wheels: model.wheels,
      len: model.len,
      alongZ,
      dir,
      lane,
      road,
      pos,
      speed: 6 + Math.random() * 8,
      wrongSide
    };
    cars.push(car);
    place(car);
  }

  function place(c) {
    if (c.alongZ) {
      c.g.position.set(c.road + c.lane * c.wrongSide, 0, c.pos);
      c.g.rotation.y = c.dir > 0 ? 0 : Math.PI;
    } else {
      c.g.position.set(c.pos, 0, c.road + c.lane * c.wrongSide);
      c.g.rotation.y = c.dir > 0 ? Math.PI / 2 : -Math.PI / 2;
    }
  }

  function update(dt) {
    for (const c of cars) {
      c.pos += c.dir * c.speed * dt;
      if (c.pos > 168) c.pos = -168;
      if (c.pos < -168) c.pos = 168;
      place(c);
      const spin = (c.dir * c.speed * dt) / 0.34;
      for (const w of c.wheels) w.rotation.x += spin;
    }
  }

  function hitTest(point, radius = 2.4) {
    for (const c of cars) {
      const dx = c.g.position.x - point.x;
      const dz = c.g.position.z - point.z;
      if (Math.abs(dx) < radius && Math.abs(dz) < radius) return c.speed;
    }
    return 0;
  }

  return { update, hitTest, group, cars };
}
