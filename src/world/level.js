// Procedural level for Chapter 1: studio -> corridor -> lobby hall. Everything is boxes + canvas textures (very light).
import * as THREE from 'three';

function noiseTexture(r, g, b, spread = 22, size = 128, lines = false) {
  const c = document.createElement('canvas'); c.width = c.height = size; const x = c.getContext('2d');
  const img = x.createImageData(size, size);
  for (let i = 0; i < size * size; i++) { const n = (Math.random() - 0.5) * spread; img.data[i * 4] = r + n; img.data[i * 4 + 1] = g + n; img.data[i * 4 + 2] = b + n; img.data[i * 4 + 3] = 255; }
  x.putImageData(img, 0, 0);
  if (lines) { x.fillStyle = 'rgba(0,0,0,.35)'; for (let i = 0; i < size; i += 32) x.fillRect(0, i, size, 2); }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; return t;
}

export function buildLevel(scene, quality) {
  const group = new THREE.Group(); scene.add(group);
  const colliders = [], interactables = [], flickers = [], lamps = [];
  const mats = {
    wall: new THREE.MeshLambertMaterial({ map: noiseTexture(70, 72, 76) }),
    floor: new THREE.MeshLambertMaterial({ map: noiseTexture(46, 44, 42, 18, 128, true) }),
    ceil: new THREE.MeshLambertMaterial({ map: noiseTexture(40, 40, 44) }),
    wood: new THREE.MeshLambertMaterial({ map: noiseTexture(86, 58, 38, 28) }),
    metal: new THREE.MeshLambertMaterial({ color: 0x5c6670 }),
    locker: new THREE.MeshLambertMaterial({ color: 0x3f5a52 }),
    door: new THREE.MeshLambertMaterial({ color: 0x2a2f36 }),
    dark: new THREE.MeshLambertMaterial({ color: 0x111317 }),
    screen: new THREE.MeshBasicMaterial({ color: 0x4fb8ff }),
    item: new THREE.MeshBasicMaterial({ color: 0xffe28a })
  };
  mats.wall.map.repeat.set(3, 1); mats.floor.map.repeat.set(4, 4);
  const box = (x, y, z, w, h, d, m, collide = false) => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); mesh.position.set(x, y, z); group.add(mesh);
    if (collide) colliders.push({ minX: x - w / 2, maxX: x + w / 2, minZ: z - d / 2, maxZ: z + d / 2, active: true });
    return mesh;
  };
  const H = 3.2, T = 0.3;
  // wall along X (constant z) or along Z (constant x)
  const wallX = (x0, x1, z, h = H) => box((x0 + x1) / 2, h / 2, z, x1 - x0, h, T, mats.wall, true);
  const wallZ = (z0, z1, x, h = H) => box(x, h / 2, (z0 + z1) / 2, T, h, z1 - z0, mats.wall, true);
  const slab = (x0, x1, z0, z1, y, m) => { const p = new THREE.Mesh(new THREE.PlaneGeometry(x1 - x0, z1 - z0), m); p.rotation.x = y === 0 ? -Math.PI / 2 : Math.PI / 2; p.position.set((x0 + x1) / 2, y, (z0 + z1) / 2); group.add(p); };

  // ---- Studio (x -5..5, z -4..4) ----
  slab(-5, 5, -4, 4, 0, mats.floor); slab(-5, 5, -4, 4, H, mats.ceil);
  wallX(-5, 5, -4); wallX(-5, 5, 4); wallZ(-4, 4, -5);
  wallZ(-4, -0.9, 5); wallZ(0.9, 4, 5);
  // ---- Corridor (x 5..30, z -1.5..1.5) ----
  slab(5, 30, -1.5, 1.5, 0, mats.floor); slab(5, 30, -1.5, 1.5, H, mats.ceil);
  wallX(5, 30, -1.5); wallX(5, 30, 1.5);
  // ---- Hall (x 30..42, z -6.5..6.5) ----
  slab(30, 42, -6.5, 6.5, 0, mats.floor); slab(30, 42, -6.5, 6.5, H + 0.6, mats.ceil);
  wallZ(-6.5, -1.5, 30, H + 0.6); wallZ(1.5, 6.5, 30, H + 0.6);
  wallX(30, 42, -6.5, H + 0.6); wallX(30, 42, 6.5, H + 0.6); wallZ(-6.5, -0.9, 42, H + 0.6); wallZ(0.9, 6.5, 42, H + 0.6);

  // ---- doors (hinged pivot) ----
  const makeDoor = (x, z, id) => {
    const pivot = new THREE.Group(); pivot.position.set(x, 0, z - 0.9); group.add(pivot);
    const m = new THREE.Mesh(new THREE.BoxGeometry(0.16, 2.5, 1.8), mats.door); m.position.set(0, 1.25, 0.9); pivot.add(m);
    const collider = { minX: x - 0.12, maxX: x + 0.12, minZ: z - 0.9, maxZ: z + 0.9, active: true }; colliders.push(collider);
    return { id, pivot, collider, open: false, t: 0, x, z };
  };
  const door1 = makeDoor(5, 0, 'door1'), exitDoor = makeDoor(42, 0, 'exit');
  // lintel above the doors so the gap is closed overhead
  box(5, 2.85, 0, T, 0.7, 1.8, mats.wall); box(42, 2.85 + 0.3, 0, T, 0.7 + 0.6, 1.8, mats.wall);

  // ---- Studio props ----
  box(-3.4, 0.4, -3.1, 3.2, 0.8, 1.0, mats.wood, true);                       // desk
  for (let i = 0; i < 3; i++) { const s = box(-4.4 + i * 1.0, 1.25, -3.45, 0.85, 0.5, 0.05, mats.screen); s.rotation.y = 0.0; flickers.push({ mesh: s, kind: 'screen' }); }
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.35, 0.03, 6, 20), new THREE.MeshBasicMaterial({ color: 0x9fb4ff })); ring.position.set(-1.9, 1.7, -3.2); group.add(ring);
  box(-3.4, 0.45, -1.9, 0.6, 0.9, 0.6, mats.dark, true);                       // chair
  box(3.0, 1.0, -3.65, 2.6, 2.0, 0.5, mats.wood, true);                        // shelf
  box(-4.4, 0.5, 2.7, 1.0, 1.0, 1.0, mats.metal, true); box(-3.2, 0.3, 3.2, 0.9, 0.6, 0.9, mats.metal, true); // crates
  box(3.6, 0.6, 2.4, 1.2, 1.2, 0.8, mats.dark, true);                           // equipment rack
  // green screen
  box(0, 1.4, 3.85, 4.0, 2.6, 0.05, new THREE.MeshLambertMaterial({ color: 0x1f5a2a }));

  // ---- Corridor props ----
  const mkLocker = (x, z, yawFace, id) => {
    const m = box(x, 1.0, z, 0.9, 2.0, 0.8, mats.locker, true);
    const slit = box(x + (yawFace === 'z+' ? 0 : 0), 1.5, z + (yawFace === 'z+' ? 0.41 : -0.41), 0.5, 0.25, 0.02, mats.dark);
    return { id, mesh: m, x, z, face: yawFace === 'z+' ? 0 : Math.PI };
  };
  const lockerA = mkLocker(14, -1.05, 'z+', 'lockerA'), lockerB = mkLocker(36, -6.05, 'z+', 'lockerB');
  box(20, 0.45, 1.0, 1.2, 0.9, 0.9, mats.metal, true); box(9, 0.3, -1.0, 0.8, 0.6, 0.8, mats.dark, true);
  // ---- Hall props ----
  box(34, 1.5, 3.2, 1.0, 3.0, 1.0, mats.wall, true); box(34, 1.5, -3.2, 1.0, 3.0, 1.0, mats.wall, true); // pillars (break line of sight)
  box(38, 0.4, 5.3, 3.0, 0.8, 1.0, mats.wood, true); box(37, 0.45, -2.0, 1.4, 0.9, 1.4, mats.dark, true);

  // ---- pickups ----
  const mkItem = (x, y, z, w, h, d, id, label) => { const mesh = box(x, y, z, w, h, d, mats.item); const it = { id, mesh, pos: new THREE.Vector3(x, y, z), radius: 1.9, label, taken: false }; interactables.push(it); return it; };
  const flashItem = mkItem(-4.9, 0.86, -3.1, 0.35, 0.08, 0.1, 'flashlight', 'التقط الكشاف');
  const keyItem = mkItem(3.4, 1.25, -3.5, 0.14, 0.05, 0.08, 'key', 'التقط المفتاح');
  const cardItem = mkItem(38.2, 0.85, 5.3, 0.2, 0.03, 0.12, 'card', 'التقط بطاقة الدخول');
  interactables.push({ id: 'door1', pos: new THREE.Vector3(5, 1.2, 0), radius: 2.1, label: 'افتح الباب' });
  interactables.push({ id: 'exit', pos: new THREE.Vector3(42, 1.2, 0), radius: 2.1, label: 'افتح باب الخروج' });
  for (const L of [lockerA, lockerB]) interactables.push({ id: L.id, pos: new THREE.Vector3(L.x, 1.2, L.z + 0.6), radius: 1.5, label: 'اختبئ', locker: L });

  // ---- lights (capped by quality) ----
  const mkLamp = (x, y, z, color, intensity, dist, flicker) => { const l = new THREE.PointLight(color, intensity, dist, 2); l.position.set(x, y, z); group.add(l); lamps.push({ l, base: intensity, flicker, t: Math.random() * 10, off: 0 }); return l; };
  const all = [
    () => mkLamp(-3.4, 1.6, -2.4, 0x58b8ff, 5, 11, 'screen'),
    () => mkLamp(13, 2.8, 0, 0xffd9a0, 6, 14, 'bad'),
    () => mkLamp(36, 3.2, 0, 0xcfe0ff, 7, 18, 'bad'),
    () => mkLamp(24, 2.8, 0, 0xffd9a0, 5, 12, 'bad')
  ];
  for (let i = 0; i < Math.min(quality.lights, all.length); i++) all[i]();
  const lampMeshes = [13, 24, 36].map(x => box(x, H - 0.05, 0, 0.9, 0.06, 0.25, new THREE.MeshBasicMaterial({ color: 0xffe9c0 })));

  // ---- navigation graph for the monster ----
  const nodes = [[6, 0], [15, 0], [27, 0], [31.5, 0], [36, 0], [36, 4.5], [36, -4.5], [39.5, 0]].map(([x, z]) => ({ x, z }));
  const edges = [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [4, 6], [4, 7]];
  const adj = nodes.map(() => []); edges.forEach(([a, b]) => { adj[a].push(b); adj[b].push(a); });
  const patrol = [2, 4, 5, 4, 6, 4, 7, 4, 3, 2, 1, 2];

  // ---- helpers ----
  const level = {
    group, colliders, interactables, nodes, adj, patrol, door1, exitDoor, lockers: [lockerA, lockerB], items: { flashItem, keyItem, cardItem },
    lamps, flickers, lampMeshes, bounds: { minX: -5, maxX: 42 },
    setBlackout(on) { lamps.forEach(l => { l.blackout = on; }); lampMeshes.forEach(m => { m.visible = !on; }); },
    openDoor(d) { if (d.open) return; d.open = true; d.collider.active = false; },
    // line-of-sight test in XZ plane against active colliders
    blocked(ax, az, bx, bz, ignore) {
      for (const c of colliders) {
        if (!c.active || c === ignore) continue;
        let t0 = 0, t1 = 1; const dx = bx - ax, dz = bz - az;
        for (const [p, d, mn, mx] of [[ax, dx, c.minX, c.maxX], [az, dz, c.minZ, c.maxZ]]) {
          if (Math.abs(d) < 1e-9) { if (p < mn || p > mx) { t0 = 2; break; } }
          else { let a = (mn - p) / d, b = (mx - p) / d; if (a > b) [a, b] = [b, a]; t0 = Math.max(t0, a); t1 = Math.min(t1, b); if (t0 > t1) { t0 = 2; break; } }
        }
        if (t0 <= t1 && t0 <= 1) return true;
      }
      return false;
    },
    // push a circle out of all active colliders
    resolve(p, r) {
      for (const c of colliders) {
        if (!c.active) continue;
        const nx = Math.max(c.minX, Math.min(p.x, c.maxX)), nz = Math.max(c.minZ, Math.min(p.z, c.maxZ));
        let dx = p.x - nx, dz = p.z - nz, d = Math.hypot(dx, dz);
        if (d < r) {
          if (d < 1e-6) { // centre inside the box: exit through nearest face
            const l = p.x - c.minX, rr = c.maxX - p.x, t = p.z - c.minZ, b = c.maxZ - p.z, m = Math.min(l, rr, t, b);
            if (m === l) p.x = c.minX - r; else if (m === rr) p.x = c.maxX + r; else if (m === t) p.z = c.minZ - r; else p.z = c.maxZ + r;
          } else { p.x += dx / d * (r - d); p.z += dz / d * (r - d); }
        }
      }
    },
    update(dt, time) {
      for (const d of [door1, exitDoor]) { if (d.open && d.t < 1) { d.t = Math.min(1, d.t + dt * 0.9); d.pivot.rotation.y = -d.t * 1.9; } }
      for (const L of lamps) {
        if (L.blackout) { L.l.intensity = 0; continue; }
        if (L.flicker === 'bad') { L.t -= dt; if (L.t < 0) { L.t = 0.05 + Math.random() * (Math.random() < 0.2 ? 0.12 : 4); L.off = Math.random() < 0.35 ? 1 : 0; } L.l.intensity = L.off ? L.base * 0.08 : L.base; }
        else if (L.flicker === 'screen') L.l.intensity = L.base * (0.85 + Math.sin(time * 37) * 0.08 + (Math.random() < 0.03 ? -0.5 : 0));
      }
      for (const f of flickers) if (f.kind === 'screen') f.mesh.material.color.setHex(Math.random() < 0.04 ? 0x153045 : 0x4fb8ff);
      for (const it of interactables) if (it.mesh && !it.taken) { it.mesh.rotation.y += dt * 1.4; }
    }
  };
  return level;
}
