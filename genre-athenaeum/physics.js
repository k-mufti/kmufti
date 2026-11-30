import * as CANNON from 'cannon-es';
import { CASES, CASE, FIRE, BACK, FLOOR2, FRONT, HALF } from './room.js';

// Every loose book is a rigid body. Shelved ones are not simulated at all.
export function makePhysics() {
  const world = new CANNON.World({ gravity: new CANNON.Vec3(0, -11, 0) });
  world.allowSleep = true; world.broadphase = new CANNON.SAPBroadphase(world); world.solver.iterations = 14;
  const bookM = new CANNON.Material('book'), roomM = new CANNON.Material('room'), glassM = new CANNON.Material('glass');
  world.addContactMaterial(new CANNON.ContactMaterial(bookM, roomM, { friction: .5, restitution: .22 }));
  world.addContactMaterial(new CANNON.ContactMaterial(bookM, glassM, { friction: 0, restitution: .3 }));   // nothing may rest on it
  world.addContactMaterial(new CANNON.ContactMaterial(bookM, bookM, { friction: .55, restitution: .1 }));

  // invisible borders around what every window shows, whatever its shape: the camera's narrowest view (see resize() in main.js)
  const EYE = new CANNON.Vec3(0, 6.2, 16), FWD = new CANNON.Vec3(0, -3.9, -22).unit(), UP = new CANNON.Vec3(0, 22, -3.9).unit(), HX = .436, HY = .25, FRONT_Z = 1.8;
  const glass = (x, up, f, inset) => { const n = new CANNON.Vec3(x, UP.y * up + FWD.y * f, UP.z * up + FWD.z * f).unit(), b = new CANNON.Body({ type: CANNON.Body.STATIC, material: glassM, shape: new CANNON.Plane() });
    b.quaternion.setFromVectors(new CANNON.Vec3(0, 0, 1), n); b.position.set(EYE.x + n.x * inset, EYE.y + n.y * inset, EYE.z + n.z * inset); world.addBody(b); };
  glass(1, 0, HX, .4); glass(-1, 0, HX, .4); glass(0, -1, HY, .12);          // left, right, top: inset by how far the view sways with the mouse
  // the front is upright: the bottom of the picture slopes, and books would lie down on it
  const front = new CANNON.Body({ type: CANNON.Body.STATIC, material: glassM, shape: new CANNON.Box(new CANNON.Vec3(14, 9, 1)) }); front.position.set(0, 4, FRONT_Z + 1); world.addBody(front);
  const inside = p => { const dy = p.y - EYE.y, dz = p.z - EYE.z, d = dy * FWD.y + dz * FWD.z; return p.y > -.5 && p.y < 9 && p.z > -6.4 && p.z < FRONT_Z + .2 && Math.abs(p.x) < Math.min(HALF - .12, HX * d + .35); };

  const solid = (hx, hy, hz, x, y, z, ry = 0) => { const b = new CANNON.Body({ type: CANNON.Body.STATIC, material: roomM, shape: new CANNON.Box(new CANNON.Vec3(hx, hy, hz)) });
    b.position.set(x, y, z); b.quaternion.setFromEuler(0, ry, 0); world.addBody(b); return b; };
  // thick slabs rather than planes, so a hard throw cannot slip through
  solid(14, 1, 14, 0, -.955, 0); solid(14, 1, 14, 0, 9.4, 0);
  solid(14, 8, 1, 0, 4, BACK - .95);
  for (const s of [-1, 1]) { solid(1, 8, 14, s * (HALF + .9), 4, 0);
    solid((HALF - 2.25) / 2, .1, (FRONT - BACK) / 2, s * (HALF + 2.25) / 2, FLOOR2 - .1, (FRONT + BACK) / 2);  // balcony
    solid(.64, .42, .6, s * 4.0, .42, -.15, s * -.72); solid(.64, 1, .16, s * 4.4, 1, -.6, s * -.72);          // armchair seat, back
    solid(.4, .33, .4, s * 2.95, .33, 1.0);                                                                    // side table
    for (let i = 0; i < 14; i++) {                                                                             // stairs
      const t = (i + .5) / 14, u = 1 - t, x = u * u * 6.05 + 2 * u * t * 7.75 + t * t * 7.75, z = u * u * .7 + 2 * u * t * -1 + t * t * (FRONT + .1), h = FLOOR2 / 14 * (i + 1);
      solid(.8, h / 2, .25, s * x, h / 2, z, s * (-.75 * u)); }
  }
  solid(2.05, .35, .5, 0, .35, BACK + .55);                                                                    // window seat
  for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; solid(.3, .27, .16, FIRE.x + Math.cos(a) * 1.07, .27, FIRE.z + Math.sin(a) * 1.07, -a + Math.PI / 2); }
  const hits = [];
  CASES.forEach((c, i) => { const y0 = c.level ? FLOOR2 : 0, y1 = c.y + CASE.H * 3 + .4, b = solid(CASE.W / 2, (y1 - y0) / 2, .34, c.x, (y0 + y1) / 2, CASE.z + CASE.D - .34); b.caseIndex = i; });

  const bodies = new Set();
  const api = {
    world, hits, onImpact: null,
    add(b, { p, q, v, w, asleep }) {
      const body = new CANNON.Body({ mass: .7, material: bookM, shape: new CANNON.Box(new CANNON.Vec3(b.t / 2, b.h / 2, b.d / 2)), linearDamping: .04, angularDamping: .22,
        allowSleep: true, sleepSpeedLimit: .28, sleepTimeLimit: .5 });
      body.position.set(p.x, p.y, p.z); body.quaternion.set(q.x, q.y, q.z, q.w); body.book = b;
      body.previousPosition.copy(body.position); body.interpolatedPosition.copy(body.position); body.interpolatedQuaternion.copy(body.quaternion);
      if (v) body.velocity.set(v.x, v.y, v.z); if (w) body.angularVelocity.set(w.x, w.y, w.z);
      body.addEventListener('collide', e => {
        const hit = Math.abs(e.contact.getImpactVelocityAlongNormal());
        if (hit > 1.3) api.onImpact?.(b, hit);
        if (e.body.caseIndex != null && b.thrown > 0) hits.push({ b, genre: e.body.caseIndex });
      });
      world.addBody(body); bodies.add(body); b.body = body; if (asleep) body.sleep();
    },
    remove(b) { const body = b.body; if (!body) return; world.removeBody(body); bodies.delete(body); b.body = null; api.wake(body.position, 1.1); },
    wake(p, r) { for (const o of bodies) if (o.sleepState && o.position.distanceTo(p) < r) o.wakeUp(); },
    // ---------- dragging: a pin through the exact point you grabbed, so the book swings from it ----------
    pin: null,
    grab(b, at) {
      const body = b.body; body.wakeUp(); api.wake(body.position, 1.1); body.allowSleep = false; body.angularDamping = .72; body.linearDamping = .2;
      const joint = new CANNON.Body({ mass: 0, type: CANNON.Body.KINEMATIC, collisionFilterGroup: 0, collisionFilterMask: 0 }); joint.position.set(at.x, at.y, at.z); world.addBody(joint);
      const local = body.pointToLocalFrame(new CANNON.Vec3(at.x, at.y, at.z));
      const c = new CANNON.PointToPointConstraint(body, local, joint, new CANNON.Vec3(), 260); c.collideConnected = false; world.addConstraint(c);
      api.pin = { b, joint, c, v: new CANNON.Vec3() };
    },
    pull(t, dt) {
      const P = api.pin; if (!P) return; const k = 1 - Math.exp(-dt * 34), j = P.joint.position, ox = j.x, oy = j.y, oz = j.z;
      let dx = (t.x - ox) * k, dy = (t.y - oy) * k, dz = (t.z - oz) * k; const d = Math.hypot(dx, dy, dz), max = 40 * dt; if (d > max) { dx *= max / d; dy *= max / d; dz *= max / d; }
      j.set(ox + dx, oy + dy, oz + dz);
      const m = 1 - Math.exp(-dt * 22), s = Math.max(dt, .004); P.v.x += (dx / s - P.v.x) * m; P.v.y += (dy / s - P.v.y) * m; P.v.z += (dz / s - P.v.z) * m;
    },
    letGo() {
      const P = api.pin; if (!P) return null; api.pin = null; world.removeConstraint(P.c); world.removeBody(P.joint);
      const body = P.b.body; if (body) { body.allowSleep = true; body.angularDamping = .22; body.linearDamping = .04; body.wakeUp(); }
      return P.v;
    },
    step(dt) {
      hits.length = 0; world.step(1 / 60, dt, 3);
      for (const body of bodies) { if (body.sleepState === CANNON.Body.SLEEPING) continue;
        const p = body.position, v = body.velocity, sp = v.length(); if (sp > 20) v.scale(20 / sp, v);
        if (!inside(p)) { p.set((Math.random() - .5) * 3, 2.2, .9); v.setZero(); body.angularVelocity.setZero(); } }
    },
    bodies,
  };
  return api;
}
// how high a carried book should ride over whatever is beneath it
export function clearance(x, z) {
  let y = .16; const ax = Math.abs(x);
  if (Math.hypot(ax - 4.1, z + .3) < 1.1) y = 2.2; else if (Math.hypot(ax - 2.95, z - 1) < .65) y = 1.35;
  if (Math.hypot(x - FIRE.x, z - FIRE.z) < 1.45) y = 1.15;
  if (ax > 5.3) y = Math.max(y, Math.min(3.9, .7 + Math.max(0, .9 - z) * .62));
  return y;
}
