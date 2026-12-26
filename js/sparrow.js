// Chế độ CHIM SẺ: bay tự do, đậu trên mái / cành / lan can / mặt đất, nhảy tách tách.
// Va chạm với chính hình khối của cảnh (không dùng hộp thô): mỗi hình một cây BVH nhỏ, chỉ dựng khi chim tới gần.
import * as THREE from 'three';

// ===== BVH cho một BufferGeometry (toạ độ cục bộ) =====
class Bvh {
  constructor(geo) {
    const p = geo.attributes.position, ix = geo.index, n = (ix ? ix.count : p.count) / 3 | 0;
    const v = this.v = new Float32Array(n * 9), c = new Float32Array(n * 3), o = this.o = new Uint32Array(n);
    for (let i = 0; i < n; i++) {
      o[i] = i;
      for (let k = 0; k < 3; k++) {
        const a = ix ? ix.getX(i * 3 + k) : i * 3 + k, b = i * 9 + k * 3;
        c[i * 3] += (v[b] = p.getX(a)) / 3; c[i * 3 + 1] += (v[b + 1] = p.getY(a)) / 3; c[i * 3 + 2] += (v[b + 2] = p.getZ(a)) / 3;
      }
    }
    this.box = []; this.kid = [];   // kid: [trái,phải] hoặc [~đầu, số tam giác]
    if (n) this.build(0, n, c);
  }
  build(s, e, c) {
    const id = this.kid.length / 2, { v, o } = this, b = [1e9, 1e9, 1e9, -1e9, -1e9, -1e9], q = [1e9, 1e9, 1e9, -1e9, -1e9, -1e9];
    this.kid.push(~s, e - s);
    for (let i = s; i < e; i++) for (let a = 0; a < 3; a++) {
      const t = o[i], w = t * 9 + a, m = c[t * 3 + a];
      b[a] = Math.min(b[a], v[w], v[w + 3], v[w + 6]); b[a + 3] = Math.max(b[a + 3], v[w], v[w + 3], v[w + 6]);
      if (m < q[a]) q[a] = m; if (m > q[a + 3]) q[a + 3] = m;
    }
    this.box.push(...b);
    if (e - s <= 6) return id;
    const d = [q[3] - q[0], q[4] - q[1], q[5] - q[2]], a = d[0] > d[1] ? d[0] > d[2] ? 0 : 2 : d[1] > d[2] ? 1 : 2, mid = (q[a] + q[a + 3]) / 2;
    let i = s, j = e - 1;
    while (i <= j) { if (c[o[i] * 3 + a] < mid) i++; else { const t = o[i]; o[i] = o[j]; o[j--] = t } }
    if (i === s || i === e) i = (s + e) >> 1;
    const l = this.build(s, i, c), r = this.build(i, e, c);
    this.kid[id * 2] = l; this.kid[id * 2 + 1] = r;
    return id;
  }
  // gọi fn(chỉ số đầu của tam giác trong v) với các tam giác thuộc nút mà test(box, k) nhận
  walk(test, fn) {
    if (!this.kid.length) return;
    const st = [0];
    while (st.length) {
      const i = st.pop(); if (!test(this.box, i * 6)) continue;
      const a = this.kid[i * 2], b = this.kid[i * 2 + 1];
      if (a < 0) for (let k = ~a, e = k + b; k < e; k++) fn(this.o[k] * 9); else st.push(a, b);
    }
  }
}

// ===== Chỉ mục toàn cảnh =====
export function sceneCollider(scene, skip = [], isWater = () => false) {
  const CELL = 12, grid = new Map(), big = [], trees = new WeakMap(), bad = new Set(skip), box = new THREE.Box3(), all = [], M = new THREE.Matrix4();
  const key = (i, j) => i * 100003 + j;
  scene.updateMatrixWorld(true);
  const add = (mesh, m, at) => {
    const g = mesh.geometry; if (!g.boundingBox) g.computeBoundingBox();
    box.copy(g.boundingBox).applyMatrix4(m); if (!(box.max.x >= box.min.x) || box.max.y < -1 || box.min.distanceToSquared(box.max) < .02) return;   // bỏ vật vụn dưới 14 cm
    const mt = mesh.material, e = { mesh, at, m: null, inv: null, b: box.clone(), water: mt.transparent && !mt.depthWrite && mt.opacity < 1 && box.max.y < .6 && box.max.y - box.min.y < .3 || isWater(mesh, box), soft: !!(mt.alphaTest > 0 || /lá|tán|leaf|foliage/i.test(mesh.name + mt.name)), n: 0 };
    all.push(e);
    const i0 = Math.floor(box.min.x / CELL), i1 = Math.floor(box.max.x / CELL), j0 = Math.floor(box.min.z / CELL), j1 = Math.floor(box.max.z / CELL);
    if ((i1 - i0) * (j1 - j0) > 700) { big.push(e); return }
    for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) { const k = key(i, j); let a = grid.get(k); if (!a) grid.set(k, a = []); a.push(e) }
  };
  const visit = o => {
    if (bad.has(o) || o.userData.ll || /sinh viên$|^Én|^Mèo|lá rụng|^Cỏ chân cây|^Sơn kẻ/.test(o.name)) return;   // vật di động; cỏ, lá rụng, vạch sơn
    if (o.isMesh && !o.isSkinnedMesh) {
      const mt = o.material;
      if (!Array.isArray(mt) && !mt.isShaderMaterial && !(mt.transparent && (mt.isMeshBasicMaterial || mt.opacity < .2 || mt.blending === THREE.AdditiveBlending)) && o.geometry.attributes.position) {
        if (o.isInstancedMesh) for (let i = 0; i < o.count; i++) { o.getMatrixAt(i, M); M.premultiply(o.matrixWorld); if (Math.abs(M.determinant()) > 1e-12) add(o, M, i) }
        else if (Math.abs(o.matrixWorld.determinant()) > 1e-12) add(o, o.matrixWorld, -1);
      }
    }
    if (o.isLOD) { if (o.levels[0]) visit(o.levels[0].object) } else for (const c of o.children) visit(c);
  };
  visit(scene);
  const shown = o => { for (let p = o; p; p = p.parent) if (!p.visible && !p.parent?.isLOD) return false; return true };
  let stamp = 0; const near = [];
  const A = new THREE.Vector3(), B = new THREE.Vector3(), C = new THREE.Vector3(), Q = new THREE.Vector3(), O = new THREE.Vector3(), D = new THREE.Vector3(), tri = new THREE.Triangle(), N = new THREE.Vector3(), lb = new THREE.Box3();
  const tree = e => { let t = trees.get(e.mesh.geometry); if (!t) trees.set(e.mesh.geometry, t = new Bvh(e.mesh.geometry)); if (!e.inv) { e.m = new THREE.Matrix4(); if (e.at < 0) e.m.copy(e.mesh.matrixWorld); else { e.mesh.getMatrixAt(e.at, e.m); e.m.premultiply(e.mesh.matrixWorld) } e.inv = e.m.clone().invert() } return t };
  const hit = { t: 0, n: new THREE.Vector3(), soft: false, water: false }, best = { d: 0, p: new THREE.Vector3(), n: new THREE.Vector3() };
  return {
    size: all.length,
    // chọn trước các vật trong bán kính r quanh p; các phép dò sau chỉ xét danh sách này
    around(p, r) {
      near.length = 0; stamp++;
      const take = e => { if (e.n === stamp) return; e.n = stamp; if (e.b.distanceToPoint(p) <= r && shown(e.mesh)) near.push(e) };
      big.forEach(take);
      for (let i = Math.floor((p.x - r) / CELL); i <= Math.floor((p.x + r) / CELL); i++) for (let j = Math.floor((p.z - r) / CELL); j <= Math.floor((p.z + r) / CELL); j++) grid.get(key(i, j))?.forEach(take);
      return near.length;
    },
    // tia o + d·t, 0 ≤ t ≤ max (d dài 1). leaf: tính cả tán lá; leaf='water': chỉ mặt nước
    ray(o, d, max, leaf = false) {
      hit.t = max; let ok = false;
      for (const e of near) {
        if (leaf === 'water' ? !e.water : e.soft && !leaf) continue;
        // loại nhanh bằng hộp bao thế giới
        let t0 = 0, t1 = hit.t, out = false;
        for (const a of ['x', 'y', 'z']) { const u = d[a]; if (Math.abs(u) < 1e-9) { if (o[a] < e.b.min[a] || o[a] > e.b.max[a]) { out = true; break } continue } let x = (e.b.min[a] - o[a]) / u, y = (e.b.max[a] - o[a]) / u; if (x > y) [x, y] = [y, x]; t0 = Math.max(t0, x - 1e-4); t1 = Math.min(t1, y + 1e-4); if (t0 > t1) { out = true; break } }
        if (out) continue;
        const T = tree(e), v = T.v; O.copy(o).applyMatrix4(e.inv); D.copy(d).transformDirection(e.inv); const len = Q.copy(o).add(d).applyMatrix4(e.inv).distanceTo(O); D.multiplyScalar(len);
        const ox = O.x, oy = O.y, oz = O.z, ix = 1 / (D.x || 1e-12), iy = 1 / (D.y || 1e-12), iz = 1 / (D.z || 1e-12);
        T.walk((b, k) => { const a1 = (b[k] - ox) * ix, a2 = (b[k + 3] - ox) * ix, b1 = (b[k + 1] - oy) * iy, b2 = (b[k + 4] - oy) * iy, c1 = (b[k + 2] - oz) * iz, c2 = (b[k + 5] - oz) * iz;
          return Math.max(Math.min(a1, a2), Math.min(b1, b2), Math.min(c1, c2), 0) <= Math.min(Math.max(a1, a2), Math.max(b1, b2), Math.max(c1, c2), hit.t) + 1e-5 },
        i => {
          const e1x = v[i + 3] - v[i], e1y = v[i + 4] - v[i + 1], e1z = v[i + 5] - v[i + 2], e2x = v[i + 6] - v[i], e2y = v[i + 7] - v[i + 1], e2z = v[i + 8] - v[i + 2];
          const px = D.y * e2z - D.z * e2y, py = D.z * e2x - D.x * e2z, pz = D.x * e2y - D.y * e2x, det = e1x * px + e1y * py + e1z * pz; if (!det) return;
          const f = 1 / det, sx = ox - v[i], sy = oy - v[i + 1], sz = oz - v[i + 2], u = f * (sx * px + sy * py + sz * pz); if (u < 0 || u > 1) return;
          const qx = sy * e1z - sz * e1y, qy = sz * e1x - sx * e1z, qz = sx * e1y - sy * e1x, w = f * (D.x * qx + D.y * qy + D.z * qz); if (w < 0 || u + w > 1) return;
          const t = f * (e2x * qx + e2y * qy + e2z * qz); if (t < 0 || t >= hit.t) return;
          hit.t = t; hit.soft = e.soft; hit.water = e.water; ok = true;
          A.fromArray(v, i).applyMatrix4(e.m); B.fromArray(v, i + 3).applyMatrix4(e.m); C.fromArray(v, i + 6).applyMatrix4(e.m);
          hit.n.copy(B.sub(A)).cross(C.sub(A)).normalize(); if (hit.n.dot(d) > 0) hit.n.negate();
        });
      }
      return ok ? hit : null;
    },
    // điểm gần nhất của vật cứng trong bán kính r quanh p
    touch(p, r) {
      best.d = r; let ok = false;
      for (const e of near) {
        if (e.soft || e.water || e.b.distanceToPoint(p) >= best.d) continue;
        const T = tree(e), v = T.v; lb.min.copy(p).subScalar(r); lb.max.copy(p).addScalar(r); lb.applyMatrix4(e.inv);
        const { min: a, max: z } = lb;
        T.walk((b, k) => b[k] <= z.x && b[k + 3] >= a.x && b[k + 1] <= z.y && b[k + 4] >= a.y && b[k + 2] <= z.z && b[k + 5] >= a.z, i => {
          tri.a.fromArray(v, i).applyMatrix4(e.m); tri.b.fromArray(v, i + 3).applyMatrix4(e.m); tri.c.fromArray(v, i + 6).applyMatrix4(e.m);
          tri.closestPointToPoint(p, Q); const d = Q.distanceTo(p); if (d >= best.d) return;
          best.d = d; best.p.copy(Q); ok = true;
          if (d > 1e-5) best.n.copy(p).sub(Q).divideScalar(d); else { tri.getNormal(N); best.n.copy(N) }
        });
      }
      return ok ? best : null;
    }
  };
}

const damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt)), wrap = a => Math.atan2(Math.sin(a), Math.cos(a)), clamp = THREE.MathUtils.clamp;

export function createSparrow({ scene, camera, canvas, controls, keys, joy, floorY, load, skip, water, start, onEnter, onExit, hud, sfx, blocked, sens }) {
  const SIZE = 2, R = .1, UP = new THREE.Vector3(0, 1, 0), DOWN = new THREE.Vector3(0, -1, 0);   // phóng 2 lần chim thật để còn nhìn rõ trong sân trường
  const root = new THREE.Group(), tilt = new THREE.Group(); root.name = 'Chim sẻ'; root.userData.noGround = 1; root.visible = false; root.add(tilt); scene.add(root);
  const pos = new THREE.Vector3(), vel = new THREE.Vector3(), look = new THREE.Vector3(), side = new THREE.Vector3(), want = new THREE.Vector3(), eye = new THREE.Vector3(), from = new THREE.Vector3(), to = new THREE.Vector3(), t1 = new THREE.Vector3();
  let world = null, mixer = null, clips = {}, cur = null, loading = null, on = false, fp = false;
  let mode = 'fly', yaw = 0, pitch = 0, roll = 0, camYaw = 0, camPitch = -.2, dist = 1.4, camDist = 1.4, air = 0, hopT = 0, hopLen = .24, idleT = 0, flapT = 0, lock = 0, saved = null;
  const btn = { up: false, down: false, fast: false };

  const play = (n, fade = .12, speed = 1, once = false) => {
    const a = clips[n] || clips.flap; if (!a) return;
    a.timeScale = speed;
    if (a === cur) return;
    a.reset(); a.setLoop(once ? THREE.LoopOnce : THREE.LoopRepeat, Infinity); a.clampWhenFinished = true; a.setEffectiveWeight(1).play();
    if (cur) a.crossFadeFrom(cur, fade, false); cur = a;
  };
  async function ready() {
    if (mixer) return;
    const g = await load(), m = g.scene; m.scale.setScalar(SIZE); tilt.add(m);
    const lod = {}; m.traverse(o => { if (!o.isMesh) return; o.frustumCulled = false; o.castShadow = true; if (/chim1/.test(o.name + o.parent.name)) { o.visible = false; lod.far = o } });   // người chơi luôn ở gần: chỉ cần bản chi tiết
    mixer = new THREE.AnimationMixer(m);
    for (const c of g.animations) clips[c.name] = mixer.clipAction(c);
  }
  const lookDir = () => { const c = Math.cos(camPitch); look.set(Math.sin(camYaw) * c, Math.sin(camPitch), Math.cos(camYaw) * c); side.set(-Math.cos(camYaw), 0, Math.sin(camYaw)) };
  function input() {
    const x = clamp((keys.KeyD || keys.ArrowRight ? 1 : 0) - (keys.KeyA || keys.ArrowLeft ? 1 : 0) + joy.x, -1, 1), z = clamp((keys.KeyW || keys.ArrowUp ? 1 : 0) - (keys.KeyS || keys.ArrowDown ? 1 : 0) - joy.y, -1, 1);
    return { x, z, up: !!(keys.Space || btn.up), down: !!(keys.KeyC || btn.down), fast: !!(keys.ShiftLeft || keys.ShiftRight || btn.fast), mag: Math.min(1, Math.hypot(x, z)) };
  }
  function takeOff(boost = 3.2) { mode = 'fly'; air = 0; vel.y = boost; pos.y += .06; lock = .3; play('takeoff', .05, 1, true); sfx('flap') }
  function perch(y) {
    const g = world.ray(t1.copy(pos).setY(y + .12), DOWN, .4, true); if (g) y = Math.max(floorY(pos.x, pos.z), y + .12 - g.t);   // chân chạm đúng mặt đậu
    pos.y = y; vel.set(0, 0, 0); mode = 'perch'; hopT = 0; idleT = 1.2; lock = .38; play('land', .08, 1, true); sfx('chirp') }

  function fly(dt, k) {
    air += dt; lock = Math.max(0, lock - dt);
    const sp = k.fast ? 13.5 : 7;
    // W bay theo đúng hướng nhìn: chúc xuống thì bổ nhào nhanh hơn, ngẩng lên thì chậm lại
    want.copy(look).multiplyScalar(k.z * (k.z > 0 ? sp * (1 - look.y * .45) : sp * .45)).addScaledVector(side, k.x * sp * .6);
    if (k.up) want.y += 5; if (k.down) want.y -= 5;
    const a = 1 - Math.exp(-dt * (k.mag || k.up || k.down ? 3.2 : 2.4)); vel.lerp(want, a);
    if (k.x) camYaw -= k.x * dt * .85;   // rẽ: hướng nhìn lượn theo
    // đi từng bước ngắn hơn bán kính để không xuyên mái, tường mỏng
    let ground = false; const len = vel.length() * dt, n = Math.max(1, Math.ceil(len / (R * .8)));
    for (let i = 0; i < n; i++) {
      pos.addScaledVector(vel, dt / n);
      for (let j = 0; j < 3; j++) {
        const c = world.touch(t1.copy(pos).setY(pos.y + R), R); if (!c) break;
        pos.addScaledVector(c.n, R - c.d + 1e-4); const vn = vel.dot(c.n); if (vn < 0) vel.addScaledVector(c.n, -vn); if (c.n.y > .6) ground = true;
      }
    }
    const f = floorY(pos.x, pos.z); if (pos.y <= f) { pos.y = f; vel.y = Math.max(0, vel.y); ground = true }
    const wet = pos.y < 1.6 && world.ray(t1.copy(pos).setY(pos.y + 1), DOWN, 1.4, 'water');   // bay là là trên mặt nước, không đậu xuống hồ
    if (wet) { pos.y += 1.4 - wet.t; vel.y = Math.max(0, vel.y); ground = false }
    pos.x = clamp(pos.x, -300, 300); pos.z = clamp(pos.z, -140, 118); if (pos.y > 95) { pos.y = 95; vel.y = Math.min(0, vel.y) }
    if (air > .45 && !k.up && !wet) {
      if (ground) return perch(pos.y);
      const h = world.ray(t1.copy(pos).setY(pos.y + .1), DOWN, .1 + Math.max(.06, -vel.y * dt * 1.5), true);   // tán lá: chỉ đậu khi đang hạ chậm
      if (h && h.soft && vel.y < -.3 && vel.length() < 5.5 && h.n.y > .3) return perch(pos.y + .1 - h.t);
    }
    // dáng bay
    const vh = Math.hypot(vel.x, vel.z), aim = vh > .7 ? Math.atan2(vel.x, vel.z) : camYaw, dy = wrap(aim - yaw), turn = dy * (1 - Math.exp(-dt * 7)); yaw += turn;
    roll = damp(roll, clamp(-turn / Math.max(dt, .001) * .28 - (vh > 2 ? k.x * .25 : 0), -.95, .95), 6, dt);
    const low = !k.up && vel.y < -.5 && vh < 5 && world.ray(t1.copy(pos).setY(pos.y + .1), DOWN, .9, true);
    pitch = damp(pitch, low ? .45 : vh < 1.2 ? .3 : clamp(Math.atan2(vel.y, vh), -1.15, .8) + (cur && cur === clips.dive ? .85 : 0), 6, dt);   // clip bổ nhào đã chúi sẵn hơn clip lướt 30°, bớt thêm để còn thấy lưng
    flapT += dt;
    if (lock > 0) return;
    if (low) play('brake', .1, 1.2);
    else if (vel.y < -4 && k.z > 0) play('dive', .18);
    else if (vel.y < -1.2 && vh > 3) play('glide', .2);
    else if (vh > 5 && vel.y < .8 && !k.up && flapT % 2.3 > 1.55) play('glide', .14);   // vỗ từng nhịp rồi lướt, như chim sẻ thật
    else play('flap', .1, k.up || k.fast || vh < 1.5 ? 1.35 : 1);
  }
  function walk(dt, k) {
    lock = Math.max(0, lock - dt); roll = damp(roll, 0, 10, dt); pitch = damp(pitch, 0, 10, dt);
    if (k.up) return takeOff();
    if (hopT > 0) {   // đang giữa cú nhảy
      hopT = Math.max(0, hopT - dt); const u = 1 - hopT / hopLen; pos.lerpVectors(from, to, u); pos.y += Math.sin(u * Math.PI) * .09; idleT = 1.5; return;
    }
    if (k.mag > .15) {
      want.set(Math.sin(camYaw), 0, Math.cos(camYaw)).multiplyScalar(k.z).addScaledVector(side, k.x).normalize();
      yaw += wrap(Math.atan2(want.x, want.z) - yaw) * .8;
      const step = k.fast ? .5 : .32; from.copy(pos);
      const w = world.ray(t1.copy(pos).setY(pos.y + .2), want, step + R), s = w ? w.t - R : step;
      if (s > .06) {
        to.copy(pos).addScaledVector(want, s); const g = world.ray(t1.copy(to).setY(pos.y + .42), DOWN, .42 + .4, true), y = Math.max(floorY(to.x, to.z), g ? pos.y + .42 - g.t : -1e3); if (g?.water) return play('idle', .15);
        if (y < pos.y - .4) { vel.copy(want).multiplyScalar(3); return takeOff(.8) }   // hết chỗ đứng: xoè cánh bay ra
        to.y = y; hopT = hopLen = k.fast ? .2 : .24; play('hop', .04, .3 / hopLen, true); clips.hop && cur === clips.hop && cur.reset().play(); return;
      }
    }
    if (lock > 0) return;
    if (cur !== clips.idle && cur?.isRunning() && (cur === clips.peck || cur === clips.preen)) return;
    if ((idleT -= dt) < -3.5 && Math.random() < dt * .5) { idleT = 0; const n = Math.random() < .55 ? 'peck' : 'preen'; if (clips[n]) { play(n, .15, 1, true); if (Math.random() < .5) sfx('chirp'); return } }
    play('idle', .15);
  }
  function view(dt) {
    lookDir(); eye.copy(pos).addScaledVector(UP, .1 * SIZE);
    root.visible = !fp;
    if (fp) { camera.position.copy(eye).addScaledVector(t1.set(Math.sin(yaw), 0, Math.cos(yaw)), .1); controls.target.copy(camera.position).add(look) }
    else {
      const far = mode === 'perch' ? dist * .68 : dist;   // đậu lại: lại gần để ngắm
      const h = world.ray(eye, t1.copy(look).negate(), far + .15), lim = h ? Math.max(.32, h.t - .15) : far;
      camDist = h && lim < camDist ? lim : damp(camDist, lim, 3, dt);
      camera.position.copy(eye).addScaledVector(look, -camDist); camera.position.y += (mode === 'perch' ? .12 : .42 * Math.cos(camPitch)) * Math.min(1, camDist);
      const f = floorY(camera.position.x, camera.position.z) + .12; if (camera.position.y < f) camera.position.y = f;
      controls.target.copy(eye).addScaledVector(look, .6);
    }
    camera.lookAt(controls.target); controls.target.copy(eye);
    const fov = saved.fov + (fp ? 14 : 6) + clamp(vel.length() - 6, 0, 9) * .9; camera.fov = damp(camera.fov, fov, 3, dt); camera.updateProjectionMatrix();
  }
  function step(dt) {
    if (!on || blocked()) return;
    dt = Math.min(dt, .1); const k = input(), n = Math.ceil(dt / .034);
    for (let i = 0; i < n; i++) { lookDir(); world.around(pos, dist + 1.2); mode === 'fly' ? fly(dt / n, k) : walk(dt / n, k) }
    root.position.copy(pos); root.rotation.y = yaw; tilt.rotation.set(-pitch, 0, roll, 'YXZ'); tilt.position.y = mode === 'fly' ? .04 : 0;
    mixer.update(dt); view(dt); hud.info(Math.round(vel.length() * 3.6), Math.max(0, pos.y - floorY(pos.x, pos.z)), mode);
  }
  async function enter() {
    if (on || loading) return; loading = true; hud.busy(true);
    try { await ready(); world ||= sceneCollider(scene, [root, ...skip()], water) } finally { loading = null; hud.busy(false) }
    const s = start(); if (!s) return;
    onEnter(); on = true; fp = false; saved = { fov: camera.fov };
    pos.copy(s.p); yaw = camYaw = s.yaw; camPitch = -.18; camDist = dist; vel.set(Math.sin(yaw) * 2, 1.5, Math.cos(yaw) * 2); pitch = roll = 0; cur = null; mixer.stopAllAction();
    air = 0; mode = 'fly'; takeOff(2.6); root.visible = true; document.body.classList.add('flying'); hud.show(true);
  }
  function exit() {
    if (!on) return; on = false; root.visible = false; camera.fov = saved.fov; camera.updateProjectionMatrix();
    for (const n in btn) btn[n] = false; if (document.pointerLockElement === canvas) document.exitPointerLock();
    document.body.classList.remove('flying'); hud.show(false); onExit();
  }

  // ===== Nhìn quanh: chuột (bấm vào cảnh để khoá chuột) hoặc kéo ngón tay; cuộn / chụm hai ngón để gần xa =====
  const pts = new Map(); let pinch = 0;
  const turn = (dx, dy) => { const s = .0026 * sens(); camYaw = wrap(camYaw - dx * s); camPitch = clamp(camPitch - dy * s, -1.35, 1.2) };
  const zoom = f => { dist = clamp(dist * f, .7, 7); };
  canvas.addEventListener('pointerdown', e => {
    if (!on || blocked()) return;
    if (e.pointerType === 'mouse' && document.pointerLockElement !== canvas) try { canvas.requestPointerLock?.()?.catch?.(() => {}) } catch (_) {}
    pts.set(e.pointerId, { x: e.clientX, y: e.clientY }); if (pts.size === 2) { const [a, b] = [...pts.values()]; pinch = Math.hypot(a.x - b.x, a.y - b.y) }
  });
  addEventListener('pointermove', e => {
    if (!on || blocked()) return;
    if (document.pointerLockElement === canvas) return turn(clamp(e.movementX, -160, 160), clamp(e.movementY, -160, 160));
    const p = pts.get(e.pointerId); if (!p) return; const dx = e.clientX - p.x, dy = e.clientY - p.y; p.x = e.clientX; p.y = e.clientY;
    if (pts.size === 2) { const [a, b] = [...pts.values()], d = Math.hypot(a.x - b.x, a.y - b.y); if (pinch > 0 && d > 0) zoom(pinch / d); pinch = d } else turn(dx * (e.pointerType === 'touch' ? 1.5 : 1), dy * (e.pointerType === 'touch' ? 1.5 : 1));
  });
  for (const n of ['pointerup', 'pointercancel']) addEventListener(n, e => pts.delete(e.pointerId));
  addEventListener('blur', () => { pts.clear(); for (const n in btn) btn[n] = false });
  canvas.addEventListener('wheel', e => { if (on) { e.preventDefault(); zoom(Math.exp(e.deltaY * .001)) } }, { passive: false });

  return {
    get on() { return on }, get pos() { return pos }, get mode() { return mode }, get vel() { return vel }, get world() { return world }, get clip() { return cur?.getClip().name }, btn, root,
    enter, exit, step, toggle() { on ? exit() : enter().catch(e => { console.warn('Chim sẻ', e); hud.fail() }) },
    view() { fp = !fp; return fp }, get look() { return [camYaw, camPitch] }, aim(y, p) { camYaw = y; camPitch = p }, at(x, y, z) { pos.set(x, y, z); mode = 'fly'; vel.set(0, 0, 0); air = 0 }, set dist(v) { dist = camDist = v }, play
  };
}
