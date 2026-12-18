// THE GLITCH - monster AI. States: IDLE, PATROL, INVESTIGATE, CHASE, ATTACK, SEARCH, RETURN.
// Fairness rules: attacks have a wind-up (player can react), speed is below the player's sprint, hiding breaks line of sight.
import * as THREE from 'three';
export const S = { IDLE: 'IDLE', PATROL: 'PATROL', INVESTIGATE: 'INVESTIGATE', CHASE: 'CHASE', ATTACK: 'ATTACK', SEARCH: 'SEARCH', RETURN: 'RETURN' };

export class Glitch {
  constructor(ch, level, hooks) {
    this.ch = ch; this.level = level; this.hooks = hooks;
    this.p = { x: 28, z: 0 }; this.yaw = Math.PI; this.state = S.IDLE; this.timer = 0;
    this.target = null; this.lastSeen = null; this.lostT = 0; this.patrolI = 0; this.attackT = 0; this.cool = 0; this.stepT = 0;
    this.active = false; this.path = []; this.seen = false; this.searchT = 0; this.hitDone = false;
    ch.obj.scale.setScalar(1.7); ch.obj.visible = false;
  }
  spawn(x, z) { this.p.x = x; this.p.z = z; this.active = true; this.hold = true; this.ch.obj.visible = true; this.set(S.IDLE); }
  set(s) { this.state = s; this.timer = 0; this.path = []; }
  nearestNode(x, z, needLOS = false) {
    let best = -1, bd = 1e9;
    this.level.nodes.forEach((n, i) => { const d = Math.hypot(n.x - x, n.z - z); if (d < bd && (!needLOS || !this.level.blocked(x, z, n.x, n.z))) { bd = d; best = i; } });
    return best < 0 ? this.nearestNode(x, z) : best;
  }
  bfs(a, b) {
    const adj = this.level.adj, prev = Array(adj.length).fill(-2); prev[a] = -1; const q = [a];
    while (q.length) { const c = q.shift(); if (c === b) break; for (const n of adj[c]) if (prev[n] === -2) { prev[n] = c; q.push(n); } }
    const path = []; for (let c = b; c !== -1 && c !== -2; c = prev[c]) path.unshift(c); return path;
  }
  // returns the point to walk to right now in order to reach (tx,tz)
  steer(tx, tz) {
    if (!this.level.blocked(this.p.x, this.p.z, tx, tz)) { this.path = []; return { x: tx, z: tz }; }
    if (!this.path.length) { const a = this.nearestNode(this.p.x, this.p.z, true), b = this.nearestNode(tx, tz, true); this.path = this.bfs(a, b); }
    while (this.path.length) { const n = this.level.nodes[this.path[0]]; if (Math.hypot(n.x - this.p.x, n.z - this.p.z) < 0.7) this.path.shift(); else return n; }
    return { x: tx, z: tz };
  }
  move(tx, tz, speed, dt) {
    const g = this.steer(tx, tz); const dx = g.x - this.p.x, dz = g.z - this.p.z, d = Math.hypot(dx, dz);
    if (d > 0.05) {
      const s = Math.min(speed * dt, d); this.p.x += dx / d * s; this.p.z += dz / d * s;
      const ty = Math.atan2(dx, dz); let da = ty - this.yaw; da = Math.atan2(Math.sin(da), Math.cos(da)); this.yaw += da * Math.min(1, dt * 7);
    }
    this.level.resolve(this.p, 0.4); return Math.hypot(tx - this.p.x, tz - this.p.z);
  }
  face(x, z, dt) { const ty = Math.atan2(x - this.p.x, z - this.p.z); let da = ty - this.yaw; da = Math.atan2(Math.sin(da), Math.cos(da)); this.yaw += da * Math.min(1, dt * 5); }
  // P: {x,z,hidden,flash,noise}
  update(dt, P) {
    if (!this.active) return;
    const ch = this.ch; this.cool = Math.max(0, this.cool - dt); this.timer += dt;
    const dx = P.x - this.p.x, dz = P.z - this.p.z, dist = Math.hypot(dx, dz);
    const fx = Math.sin(this.yaw), fz = Math.cos(this.yaw);
    const cosA = (dx * fx + dz * fz) / (dist || 1);
    const range = 12 + (P.flash ? 5 : 0);
    const los = !this.level.blocked(this.p.x, this.p.z, P.x, P.z);
    const sees = !P.hidden && los && dist < range && cosA > 0.4;
    const hears = !P.hidden && dist < P.noise && (los || dist < P.noise * 0.6);
    this.seen = sees;
    if (sees) { this.lastSeen = { x: P.x, z: P.z }; this.lostT = 0; }

    switch (this.state) {
      case S.IDLE:
        ch.play('Idle'); this.face(P.x, P.z, dt);
        if (this.hold) break;
        if (sees && this.timer > 0.2) { this.hooks.onSpot && this.hooks.onSpot(); this.set(S.CHASE); }
        else if (this.timer > 6) this.set(S.PATROL);
        break;
      case S.PATROL: {
        ch.play('Walk', { timeScale: 0.85 });
        const n = this.level.nodes[this.level.patrol[this.patrolI]];
        if (this.move(n.x, n.z, 1.5, dt) < 0.8) { this.patrolI = (this.patrolI + 1) % this.level.patrol.length; this.set(S.IDLE); this.timer = 3.5; this.state = S.IDLE; }
        if (sees) { this.hooks.onSpot && this.hooks.onSpot(); this.set(S.CHASE); } else if (hears) { this.target = { x: P.x, z: P.z }; this.set(S.INVESTIGATE); }
        break; }
      case S.INVESTIGATE:
        ch.play('Walk', { timeScale: 1.2 });
        if (hears) this.target = { x: P.x, z: P.z };
        if (this.move(this.target.x, this.target.z, 2.3, dt) < 0.9) { this.set(S.SEARCH); this.searchT = 5; }
        if (sees) { this.hooks.onSpot && this.hooks.onSpot(); this.set(S.CHASE); }
        break;
      case S.CHASE:
        ch.play('Run', { timeScale: 1.0 });
        if (sees) { if (dist > 1.1) this.move(P.x, P.z, 3.3, dt); else this.face(P.x, P.z, dt); } else { this.lostT += dt; const t = this.lastSeen || { x: P.x, z: P.z }; this.move(t.x, t.z, 3.3, dt); if (this.lostT > 2.5) { this.set(S.SEARCH); this.searchT = 6; } }
        if (dist < 1.7 && !P.hidden && this.cool <= 0) { this.set(S.ATTACK); this.attackT = 0; this.hitDone = false; this.hooks.onWindup && this.hooks.onWindup(); }
        break;
      case S.ATTACK:
        this.attackT += dt; this.face(P.x, P.z, dt); ch.play('Attack', { once: true, timeScale: 1.0, fade: 0.15 });
        if (!this.hitDone && this.attackT > 0.9) { this.hitDone = true; if (dist < 2.3 && !P.hidden) this.hooks.onHit && this.hooks.onHit(); }
        if (this.attackT > 1.7) { this.cool = 3.0; this.set(sees ? S.CHASE : S.SEARCH); this.searchT = 5; }
        break;
      case S.SEARCH: {
        ch.play('Walk', { timeScale: 0.7 }); this.searchT -= dt;
        const t = this.lastSeen || this.target || this.p;
        if (Math.hypot(t.x - this.p.x, t.z - this.p.z) > 1.0) this.move(t.x, t.z, 1.6, dt);
        else this.yaw += dt * 1.1; // look around
        // a hidden player can be discovered only if the monster stands right at the hiding spot
        if (P.hidden && dist < 1.8 && this.timer > 1.5 && Math.random() < dt * 0.35) { this.hooks.onSpot && this.hooks.onSpot(); this.hooks.forceFind && this.hooks.forceFind(); this.set(S.CHASE); }
        if (sees) { this.hooks.onSpot && this.hooks.onSpot(); this.set(S.CHASE); } else if (hears) { this.target = { x: P.x, z: P.z }; this.set(S.INVESTIGATE); }
        else if (this.searchT <= 0) { this.set(S.RETURN); }
        break; }
      case S.RETURN: {
        ch.play('Walk', { timeScale: 0.9 }); const n = this.level.nodes[this.level.patrol[this.patrolI]];
        if (this.move(n.x, n.z, 1.7, dt) < 0.8) { this.set(S.PATROL); }
        if (sees) { this.hooks.onSpot && this.hooks.onSpot(); this.set(S.CHASE); } else if (hears) { this.target = { x: P.x, z: P.z }; this.set(S.INVESTIGATE); }
        break; }
    }
    // footsteps audible to the player
    const moving = [S.PATROL, S.INVESTIGATE, S.CHASE, S.SEARCH, S.RETURN].includes(this.state);
    if (moving) { this.stepT -= dt; const iv = this.state === S.CHASE ? 0.3 : 0.6; if (this.stepT <= 0) { this.stepT = iv; this.hooks.onStep && this.hooks.onStep(dist, this.state === S.CHASE); } }
    ch.obj.position.set(this.p.x, 0, this.p.z); ch.obj.rotation.y = this.yaw; ch.update(dt);
  }
}
