// Player vehicle: detailed bike / van models, physics, chase and handlebar cameras.

import * as THREE from 'three';
import { collide, CITY } from './city.js';
import { VEHICLES } from '../core/state.js';
import { plateTexture, logoTexture, mirrorTexture } from './textures.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const V = (x, y, z) => new THREE.Vector3(x, y, z);

function addMesh(parent, geo, mat, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.rotation.set(rx, ry, rz);
  m.castShadow = true;
  parent.add(m);
  return m;
}

function box(parent, w, h, d, mat, x, y, z, rx = 0, ry = 0, rz = 0) {
  return addMesh(parent, new THREE.BoxGeometry(w, h, d), mat, x, y, z, rx, ry, rz);
}

function tube(parent, a, b, r, mat, seg = 8) {
  const dir = new THREE.Vector3().subVectors(b, a);
  const len = dir.length();
  const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, len, seg), mat);
  m.position.copy(a).addScaledVector(dir, 0.5);
  m.quaternion.setFromUnitVectors(V(0, 1, 0), dir.normalize());
  m.castShadow = true;
  parent.add(m);
  return m;
}

function contactShadow(size) {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const x = c.getContext('2d');
  const g = x.createRadialGradient(64, 64, 4, 64, 64, 62);
  g.addColorStop(0, 'rgba(0,0,0,.55)');
  g.addColorStop(0.55, 'rgba(0,0,0,.28)');
  g.addColorStop(1, 'rgba(0,0,0,0)');
  x.fillStyle = g;
  x.fillRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(c);
  const m = new THREE.Mesh(
    new THREE.PlaneGeometry(size, size * 1.9),
    new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false })
  );
  m.rotation.x = -Math.PI / 2;
  m.position.y = 0.03;
  m.renderOrder = 1;
  return m;
}

export class Vehicle {
  constructor(scene) {
    this.scene = scene;
    this.group = new THREE.Group();
    scene.add(this.group);

    this.pos = new THREE.Vector3(0, 0, 60);
    this.heading = Math.PI;
    this.speed = 0;
    this.steerVisual = 0;
    this.camMode = 0;
    this.lightOn = false;
    this.bob = 0;
    this.lean = 0;
    this.model = 'scooter';
    this.stats = VEHICLES.scooter;
    this.pov = null;
    this.povPhone = null;
    this.povData = { speed: 0, dist: 0, stage: '', battery: 100 };

    this.build('scooter');
    this.group.position.copy(this.pos);
  }

  clearModel() {
    while (this.group.children.length) {
      const c = this.group.children.pop();
      c.traverse?.((o) => {
        if (o.geometry) o.geometry.dispose();
      });
    }
  }

  /* ------------------------------ MODELS ------------------------------ */

  build(id) {
    this.clearModel();
    this.model = id;
    this.stats = VEHICLES[id] || VEHICLES.scooter;
    const isVan = id === 'van';

    const paintColor = isVan ? 0xe9edf2 : id === 'bike125' ? 0xb0202b : 0x1f6f8b;
    const paint = new THREE.MeshStandardMaterial({ color: paintColor, roughness: 0.35, metalness: 0.45 });
    const dark = new THREE.MeshStandardMaterial({ color: 0x14171c, roughness: 0.8 });
    const rubber = new THREE.MeshStandardMaterial({ color: 0x0e1013, roughness: 0.95 });
    const chrome = new THREE.MeshStandardMaterial({ color: 0xc8cdd4, roughness: 0.22, metalness: 1 });
    const glass = new THREE.MeshStandardMaterial({
      color: 0x223240,
      roughness: 0.08,
      metalness: 0.6,
      transparent: true,
      opacity: 0.72
    });
    const bagMat = new THREE.MeshStandardMaterial({ color: 0xf2a81d, roughness: 0.55 });
    const bagDark = new THREE.MeshStandardMaterial({ color: 0x1b1d22, roughness: 0.8 });
    const red = new THREE.MeshStandardMaterial({ color: 0xff2d2d, emissive: 0x991010, emissiveIntensity: 1.2 });
    const amber = new THREE.MeshStandardMaterial({ color: 0xffb020, emissive: 0x7a4a00, emissiveIntensity: 0.7 });

    const g = new THREE.Group();
    this.group.add(g);
    this.bodyGroup = g;
    this.wheels = [];

    if (isVan) this.buildVan(g, { paint, dark, rubber, chrome, glass, bagMat, bagDark, red, amber });
    else this.buildBike(g, { paint, dark, rubber, chrome, glass, bagMat, bagDark, red, amber }, id === 'bike125');

    g.add(contactShadow(isVan ? 3.2 : 1.9));
    this.lightAnchor = new THREE.Object3D();
    this.lightAnchor.position.set(0, isVan ? 1.05 : 1.0, isVan ? 2.3 : 0.95);
    g.add(this.lightAnchor);

    this.headlight = new THREE.SpotLight(0xfff0c8, 0, 55, Math.PI / 5, 0.5, 1.1);
    this.headlight.position.copy(this.lightAnchor.position);
    this.headlight.target.position.set(0, 0, 20);
    g.add(this.headlight, this.headlight.target);

    this.setLight(this.lightOn);
  }

  buildBike(g, m, is125) {
    const wheel = (radius, x, y, z, width = 0.13) => {
      const wg = new THREE.Group();
      const tyre = new THREE.Mesh(new THREE.TorusGeometry(radius - 0.065, 0.07, 8, 20), m.rubber);
      tyre.rotation.y = Math.PI / 2;
      tyre.castShadow = true;
      const rim = new THREE.Mesh(new THREE.CylinderGeometry(radius - 0.15, radius - 0.15, width * 0.55, 16), m.chrome);
      rim.rotation.z = Math.PI / 2;
      rim.castShadow = true;
      const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, width * 0.8, 8), m.dark);
      hub.rotation.z = Math.PI / 2;
      wg.add(tyre, rim, hub);
      wg.position.set(x, y, z);
      g.add(wg);
      this.wheels.push(wg);
      return wg;
    };

    wheel(0.33, 0, 0.33, 0.63, 0.1);
    wheel(0.33, 0, 0.33, -0.62, 0.13);

    // frame + body panels
    box(g, 0.34, 0.1, 0.5, m.dark, 0, 0.4, 0.02);
    box(g, 0.42, 0.62, 0.2, m.paint, 0, 0.62, 0.42, -0.12);
    box(g, 0.46, 0.16, 0.62, m.paint, 0, 0.6, -0.32);
    box(g, 0.38, 0.36, 0.66, m.paint, 0, 0.66, -0.34, 0.04);
    if (is125) {
      box(g, 0.4, 0.3, 0.6, m.paint, 0, 0.86, 0.2);
      box(g, 0.26, 0.12, 0.4, m.dark, 0, 0.74, 0.3);
    }
    // front fender
    addMesh(g, new THREE.SphereGeometry(0.34, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.45), m.paint, 0, 0.52, 0.63);
    // seat
    box(g, 0.4, 0.14, 0.66, m.dark, 0, 0.85, -0.28);
    box(g, 0.36, 0.08, 0.3, m.dark, 0, 0.93, -0.5);

    // fork and handlebar
    tube(g, V(-0.12, 0.95, 0.5), V(-0.1, 0.33, 0.63), 0.028, m.chrome);
    tube(g, V(0.12, 0.95, 0.5), V(0.1, 0.33, 0.63), 0.028, m.chrome);
    tube(g, V(-0.34, 1.12, 0.46), V(0.34, 1.12, 0.46), 0.026, m.chrome);
    for (const x of [-0.32, 0.32]) {
      box(g, 0.14, 0.07, 0.07, m.dark, x, 1.12, 0.46);
    }
    // headlight cowl
    box(g, 0.38, 0.3, 0.22, m.paint, 0, 0.98, 0.55, -0.15);
    addMesh(g, new THREE.CircleGeometry(0.11, 16), new THREE.MeshStandardMaterial({
      color: 0xfff6dc,
      emissive: 0xffe9b0,
      emissiveIntensity: 1.4
    }), 0, 0.98, 0.67);
    // mirrors
    for (const x of [-0.3, 0.3]) {
      tube(g, V(x, 1.12, 0.46), V(x * 1.18, 1.34, 0.42), 0.016, m.chrome);
      addMesh(g, new THREE.CircleGeometry(0.075, 12), m.chrome, x * 1.18, 1.36, 0.43, 0, 0, 0);
    }

    // rear rack + delivery bag
    box(g, 0.34, 0.06, 0.34, m.dark, 0, 0.98, -0.72);
    box(g, 0.48, 0.4, 0.42, m.bagMat, 0, 1.16, -0.74);
    box(g, 0.5, 0.05, 0.44, m.bagDark, 0, 1.37, -0.74);
    box(g, 0.5, 0.05, 0.44, m.bagDark, 0, 1.02, -0.74);
    addMesh(
      g,
      new THREE.PlaneGeometry(0.34, 0.16),
      new THREE.MeshBasicMaterial({ map: logoTexture('DESI'), transparent: true }),
      0,
      1.16,
      -0.955,
      0,
      Math.PI,
      0
    );
    // plate + tail light
    addMesh(
      g,
      new THREE.PlaneGeometry(0.26, 0.13),
      new THREE.MeshBasicMaterial({ map: plateTexture() }),
      0,
      0.62,
      -0.69,
      0,
      Math.PI,
      0
    );
    box(g, 0.18, 0.07, 0.05, m.red, 0, 0.82, -0.68);
    // exhaust
    addMesh(g, new THREE.CylinderGeometry(0.045, 0.055, 0.5, 8), m.chrome, 0.19, 0.3, -0.45, Math.PI / 2);

    // rider
    const jacket = new THREE.MeshStandardMaterial({ color: 0x38455a, roughness: 0.85 });
    const jeans = new THREE.MeshStandardMaterial({ color: 0x2f3d52, roughness: 0.9 });
    const skin = new THREE.MeshStandardMaterial({ color: 0xd9a878, roughness: 0.75 });
    const helmetMat = new THREE.MeshStandardMaterial({ color: 0x15181e, roughness: 0.25, metalness: 0.35 });
    const visor = new THREE.MeshStandardMaterial({ color: 0x0d1117, roughness: 0.05, metalness: 0.9, transparent: true, opacity: 0.85 });

    const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.19, 0.36, 4, 10), jacket);
    torso.position.set(0, 1.18, -0.08);
    torso.rotation.x = 0.34;
    torso.castShadow = true;
    g.add(torso);

    for (const s of [-1, 1]) {
      tube(g, V(s * 0.11, 0.94, -0.22), V(s * 0.16, 0.62, -0.02), 0.075, jeans);
      tube(g, V(s * 0.16, 0.62, -0.02), V(s * 0.19, 0.42, 0.16), 0.062, jeans);
      addMesh(g, new THREE.BoxGeometry(0.09, 0.07, 0.2), m.dark, s * 0.19, 0.39, 0.2);

      tube(g, V(s * 0.17, 1.3, -0.1), V(s * 0.28, 1.18, 0.2), 0.06, jacket);
      tube(g, V(s * 0.28, 1.18, 0.2), V(s * 0.32, 1.12, 0.45), 0.05, skin);
    }

    addMesh(g, new THREE.SphereGeometry(0.125, 14, 10), skin, 0, 1.46, 0.0);
    addMesh(g, new THREE.SphereGeometry(0.165, 16, 12), helmetMat, 0, 1.49, -0.01);
    addMesh(
      g,
      new THREE.SphereGeometry(0.157, 16, 12, Math.PI * 0.55, Math.PI * 0.9, Math.PI * 0.24, Math.PI * 0.36),
      visor,
      0,
      1.49,
      0.0
    );

    this.lightAnchor = new THREE.Object3D();
    this.lightAnchor.position.set(0, 1.0, 0.72);
  }

  buildVan(g, m) {
    const wheel = (x, z) => {
      const wg = new THREE.Group();
      const tyre = new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.1, 8, 18), m.rubber);
      tyre.rotation.y = Math.PI / 2;
      tyre.castShadow = true;
      const rim = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.19, 0.14, 14), m.chrome);
      rim.rotation.z = Math.PI / 2;
      wg.add(tyre, rim);
      wg.position.set(x, 0.4, z);
      g.add(wg);
      this.wheels.push(wg);
    };
    for (const [x, z] of [
      [-0.82, 1.32],
      [0.82, 1.32],
      [-0.82, -1.3],
      [0.82, -1.3]
    ]) wheel(x, z);

    // body shells
    box(g, 1.92, 1.32, 3.6, m.paint, 0, 1.35, -0.25);
    box(g, 1.9, 0.42, 3.6, m.paint, 0, 0.72, -0.25);
    box(g, 1.84, 0.62, 1.15, m.paint, 0, 1.08, 1.62);
    box(g, 1.84, 0.16, 0.5, m.dark, 0, 0.68, 2.12);
    // windshield + side glass
    box(g, 1.66, 0.62, 0.06, m.glass, 0, 1.52, 1.58, -0.22);
    for (const s of [-1, 1]) {
      box(g, 0.05, 0.5, 1.2, m.glass, s * 0.94, 1.52, 0.95);
      box(g, 0.05, 0.5, 1.3, m.glass, s * 0.94, 1.52, -0.55);
      // mirrors
      tube(g, V(s * 0.94, 1.35, 1.45), V(s * 1.16, 1.42, 1.35), 0.03, m.dark);
      box(g, 0.06, 0.18, 0.24, m.dark, s * 1.2, 1.44, 1.32);
      // door seams
      box(g, 0.04, 1.1, 0.04, m.dark, s * 0.97, 1.2, 0.6);
    }
    // roof rack + cargo
    box(g, 1.5, 0.08, 1.4, m.dark, 0, 2.05, -0.7);
    box(g, 1.3, 0.3, 1.0, m.bagMat, 0, 2.2, -0.7);
    // lights
    for (const x of [-0.62, 0.62]) {
      box(g, 0.32, 0.18, 0.06, new THREE.MeshStandardMaterial({
        color: 0xfff6dc,
        emissive: 0xffe9b0,
        emissiveIntensity: 1.3
      }), x, 1.05, 2.18);
      box(g, 0.26, 0.24, 0.05, m.red, x, 1.0, -2.07);
    }
    box(g, 0.5, 0.16, 0.05, m.amber, -0.82, 1.88, 1.58);
    box(g, 0.5, 0.16, 0.05, m.amber, 0.82, 1.88, 1.58);
    // side branding
    for (const s of [-1, 1]) {
      addMesh(
        g,
        new THREE.PlaneGeometry(1.6, 0.8),
        new THREE.MeshBasicMaterial({ map: logoTexture('DESI'), transparent: true }),
        s * 0.97,
        1.32,
        -0.6,
        0,
        (s * Math.PI) / 2,
        0
      );
    }
    // number plate
    addMesh(
      g,
      new THREE.PlaneGeometry(0.5, 0.25),
      new THREE.MeshBasicMaterial({ map: plateTexture() }),
      0,
      0.72,
      -2.09,
      0,
      Math.PI,
      0
    );

    this.lightAnchor = new THREE.Object3D();
    this.lightAnchor.position.set(0, 1.05, 2.25);
  }

  setVehicle(id) {
    this.build(id);
    this.group.position.copy(this.pos);
  }

  setLight(on) {
    this.lightOn = on;
    if (this.headlight) this.headlight.intensity = on ? 4.2 : 0;
  }

  get forward() {
    return { x: Math.sin(this.heading), z: Math.cos(this.heading) };
  }

  near(point, radius) {
    return Math.hypot(this.pos.x - point.x, this.pos.z - point.z) < radius;
  }

  /* ----------------------------- HANDLEBAR POV ------------------------ */

  attachPov(camera) {
    const pov = new THREE.Group();
    pov.visible = false;
    camera.add(pov);
    this.pov = pov;

    const metal = new THREE.MeshStandardMaterial({ color: 0x2d333b, roughness: 0.35, metalness: 0.85 });
    const rubber = new THREE.MeshStandardMaterial({ color: 0x111317, roughness: 0.95 });
    const mirror = new THREE.MeshBasicMaterial({ map: mirrorTexture() });

    // handlebar and risers
    const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.9, 10), metal);
    bar.rotation.z = Math.PI / 2;
    bar.position.set(0, -0.27, -0.5);
    pov.add(bar);

    for (const x of [-0.42, 0.42]) {
      const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.15, 10), rubber);
      grip.rotation.z = Math.PI / 2;
      grip.position.set(x, -0.27, -0.5);
      pov.add(grip);

      const lever = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.011, 0.018), metal);
      lever.position.set(x * 0.82, -0.245, -0.56);
      lever.rotation.y = x > 0 ? 0.18 : -0.18;
      pov.add(lever);

      const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.009, 0.16, 6), metal);
      stem.position.set(x * 1.02, -0.16, -0.52);
      stem.rotation.z = x > 0 ? -0.35 : 0.35;
      pov.add(stem);

      const glass = new THREE.Mesh(new THREE.PlaneGeometry(0.16, 0.08), mirror);
      glass.position.set(x * 1.08, -0.12, -0.54);
      glass.rotation.set(-0.1, x > 0 ? -0.34 : 0.34, 0);
      pov.add(glass);
    }

    // handlebar-mounted phone with live navigation screen
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 420;
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    this.povCanvas = canvas;
    this.povCtx = canvas.getContext('2d');
    this.povTex = tex;

    const phoneGroup = new THREE.Group();
    phoneGroup.position.set(0, -0.17, -0.58);
    phoneGroup.rotation.x = -0.42;
    phoneGroup.scale.setScalar(0.9);
    pov.add(phoneGroup);

    const body = new THREE.Mesh(new THREE.BoxGeometry(0.125, 0.22, 0.014), rubber);
    phoneGroup.add(body);

    const screen = new THREE.Mesh(
      new THREE.PlaneGeometry(0.11, 0.195),
      new THREE.MeshBasicMaterial({ map: tex })
    );
    screen.position.z = 0.009;
    phoneGroup.add(screen);

    this.povPhone = screen;
    this.updatePov(this.povData);
  }

  updatePov(data) {
    if (!this.povCtx) return;
    this.povData = { ...this.povData, ...data };
    const x = this.povCtx;
    const W = 256;
    const H = 420;
    x.fillStyle = '#0a0e15';
    x.fillRect(0, 0, W, H);
    x.fillStyle = '#111a26';
    x.fillRect(0, 0, W, 56);
    x.fillStyle = '#ffb020';
    x.font = 'bold 22px system-ui, sans-serif';
    x.textAlign = 'left';
    x.fillText('DESI DELIVERY', 14, 34);

    x.fillStyle = '#8fa1b8';
    x.font = '13px system-ui, sans-serif';
    x.fillText('GPS · ' + (this.povData.stage || 'Ready'), 14, 78);

    x.fillStyle = '#ffffff';
    x.textAlign = 'center';
    x.font = 'bold 120px system-ui, sans-serif';
    x.fillText(String(Math.round(this.povData.speed || 0)), W / 2, 210);
    x.fillStyle = '#8fa1b8';
    x.font = '18px system-ui, sans-serif';
    x.fillText('km/h', W / 2, 240);

    x.strokeStyle = 'rgba(255,255,255,.12)';
    x.lineWidth = 2;
    x.beginPath();
    x.moveTo(16, 264);
    x.lineTo(W - 16, 264);
    x.stroke();

    if (this.povData.dist > 0) {
      x.fillStyle = '#29d67a';
      x.font = 'bold 46px system-ui, sans-serif';
      x.fillText(Math.round(this.povData.dist) + ' m', W / 2, 330);
      x.fillStyle = '#8fa1b8';
      x.font = '14px system-ui, sans-serif';
      x.fillText('to next stop', W / 2, 356);
    } else {
      x.fillStyle = '#8fa1b8';
      x.font = '16px system-ui, sans-serif';
      x.fillText('Open Courier App for orders', W / 2, 322);
    }
    x.fillStyle = '#ffb020';
    x.font = '12px system-ui, sans-serif';
    x.fillText('BATT ' + Math.round(this.povData.battery ?? 100) + '%', W / 2, 398);
    this.povTex.needsUpdate = true;
  }

  /* ------------------------------ PHYSICS ----------------------------- */

  update(dt, input, env = {}) {
    const stats = this.stats;
    const onFuel = env.fuel > 0;

    let throttle = input.throttle;
    let boost = 0;
    if (!onFuel) throttle = 0;
    if (onFuel && input.boost > 0 && this.speed > stats.topSpeed * 0.4) boost = 1;

    const top = stats.topSpeed * (boost ? 1.32 : 1) * (env.parcelWeightPenalty || 1) * (onFuel ? 1 : 0.15);
    const accel = stats.accel * (boost ? 1.5 : 1) * (onFuel ? 1 : 0.2);

    if (throttle > 0) this.speed += accel * throttle * dt;
    else if (throttle < 0) this.speed += accel * throttle * 0.8 * dt;
    else this.speed -= Math.sign(this.speed) * 3.2 * dt;

    if (input.brake > 0) this.speed -= 24 * input.brake * dt;

    this.speed -= this.speed * 0.35 * dt;
    this.speed = clamp(this.speed, -3.2, top);

    if (Math.abs(this.speed) < 0.05) this.speed = 0;

    const speedFactor = Math.min(1, Math.abs(this.speed) / 6);
    const turn = stats.handling * 1.9 * dt * speedFactor * (this.speed < 0 ? -1 : 1);
    this.steerVisual += (input.steer - this.steerVisual) * Math.min(1, dt * 9);
    this.heading += this.steerVisual * turn;

    const fx = Math.sin(this.heading);
    const fz = Math.cos(this.heading);
    const nx = this.pos.x + fx * this.speed * dt;
    const nz = this.pos.z + fz * this.speed * dt;

    if (collide(nx, nz, 1.0)) {
      this.speed *= -0.18;
      env.onCrash?.(Math.abs(this.speed));
    } else {
      this.pos.x = clamp(nx, -CITY.half + 4, CITY.half - 4);
      this.pos.z = clamp(nz, -CITY.half + 4, CITY.half - 4);
    }

    this.group.position.copy(this.pos);

    this.group.rotation.y = this.heading;
    this.lean += (-this.steerVisual * 0.36 * speedFactor - this.lean) * Math.min(1, dt * 6);
    this.group.rotation.z = this.lean;
    this.bob += dt * Math.abs(this.speed) * 1.6;
    this.group.position.y = Math.sin(this.bob) * 0.02 * speedFactor;

    if (this.wheels) {
      const spin = (this.speed * dt) / 0.4;
      for (const w of this.wheels) w.rotation.x += spin;
    }

    this.speedKmh = Math.abs(this.speed) * 3.6;
  }

  updateCamera(camera, dt) {
    const fx = Math.sin(this.heading);
    const fz = Math.cos(this.heading);
    const rx = Math.cos(this.heading);
    const rz = -Math.sin(this.heading);
    const lerp = 1 - Math.pow(0.0015, dt);
    const speed = Math.abs(this.speed);
    this.shake = (this.shake || 0) * 0.9 + speed * 0.004;

    if (this.camMode === 1) {
      const eye = this.model === 'van' ? 2.0 : 1.55;
      camera.position.set(this.pos.x + fx * (this.model === 'van' ? 0.4 : 0.1), eye, this.pos.z + fz * (this.model === 'van' ? 0.4 : 0.1));
      camera.lookAt(
        this.pos.x + fx * 30 + rx * 0.2,
        eye - (this.model === 'van' ? 0.55 : 0.8),
        this.pos.z + fz * 30 + rz * 0.2
      );
      camera.fov = 72 + Math.min(8, speed * 0.4);
      if (this.pov) {
        this.pov.visible = true;
        const aspect = camera.aspect;
        const s = clamp(aspect / 1.5, 0.5, 1);
        this.pov.scale.setScalar(s);
      }
      if (this.bodyGroup) this.bodyGroup.visible = false;
    } else {
      if (this.pov) this.pov.visible = false;
      if (this.bodyGroup) this.bodyGroup.visible = true;
      const back = this.model === 'van' ? 9.4 : 6.4;
      const up = this.model === 'van' ? 4.3 : 2.35;
      const side = this.model === 'van' ? 0.5 : 0.8;
      const tx = this.pos.x - fx * back + rx * side;
      const tz = this.pos.z - fz * back + rz * side;
      camera.position.x += (tx - camera.position.x) * lerp;
      camera.position.y += (up - camera.position.y) * lerp;
      camera.position.z += (tz - camera.position.z) * lerp;
      camera.lookAt(this.pos.x + fx * 7 + rx * 0.1, 1.5, this.pos.z + fz * 7 + rz * 0.1);
      camera.fov = 58 + Math.min(12, speed * 0.5);
      if (speed > 6) {
        camera.position.x += Math.sin(this.bob * 2.1) * this.shake;
        camera.position.y += Math.sin(this.bob * 3.4) * this.shake;
      }
    }
    camera.updateProjectionMatrix();
  }

  toggleCamera() {
    this.camMode = this.camMode === 0 ? 1 : 0;
    return this.camMode;
  }
}
