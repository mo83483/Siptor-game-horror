// Chapter 1 gameplay: intro cutscene, first-person player, interactions, monster encounter, hiding, ending.
import * as THREE from 'three';
import { settings, QUALITY } from './core/settings.js';
import { audio } from './core/audio.js';
import { input, consumeLook } from './core/input.js';
import { buildLevel } from './world/level.js';
import { Glitch, S } from './entities/glitch.js';

const $ = id => document.getElementById(id);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

export class Game {
  constructor(renderer, chars, opts = {}) {
    this.renderer = renderer; this.chars = chars; this.opts = opts; this.q = QUALITY[settings.quality];
    this.scene = new THREE.Scene(); this.scene.background = new THREE.Color(0x030305);
    this.scene.fog = new THREE.FogExp2(0x030305, this.q.fog);
    this.camera = new THREE.PerspectiveCamera(72, innerWidth / innerHeight, 0.05, 60); this.camera.rotation.order = 'YXZ'; this.scene.add(this.camera);
    this.scene.add(new THREE.AmbientLight(0x1a2030, 0.55));
    // flashlight (attached to the camera)
    this.spot = new THREE.SpotLight(0xe8f0ff, 70, 24, 0.42, 0.55, 1.6); this.spot.visible = false;
    this.camera.add(this.spot); this.camera.add(this.spot.target); this.spot.target.position.set(0, 0, -10);
    if (this.q.shadows) { this.spot.castShadow = true; this.spot.shadow.mapSize.set(512, 512); }
    this.level = buildLevel(this.scene, this.q);
    this.renderer.shadowMap.enabled = this.q.shadows;
    this.time = 0; this.mode = 'intro'; this.t = 0; this.subT = 0; this.invul = 0; this.stepT = 0; this.bob = 0; this.extraNoise = 0;
    this.player = { x: 0, z: 2, yaw: 0.6, pitch: -0.08, eye: 1.65, hidden: false, hp: 3, hasFlash: false, hasKey: false, hasCard: false, hideFrom: null, hideSpot: null };
    this.flags = { spawned: false, radio: 0, endT: -1 };
    // characters
    this.sip = chars.siptor; this.scene.add(this.sip.obj); this.sip.obj.position.set(0, 0, 2); this.sip.obj.rotation.y = -2.53; this.sip.obj.visible = true; this.sip.play('Idle');
    this.mon = chars.monster; this.scene.add(this.mon.obj); this.mon.obj.visible = false;
    this.glitch = new Glitch(this.mon, this.level, {
      onSpot: () => { if (!this.spotted) { this.spotted = true; audio.growl(); this.glitchFx(); } },
      onStep: (d, chase) => audio.step(clamp(2.4 / (d + 1), 0.04, 0.7), true),
      onWindup: () => audio.growl(),
      onHit: () => this.hurt()
    });
    this.updateHearts();
    if (opts.skipIntro) this.beginPlay(); else { audio.startAmbience(); this.fade(0); }
  }
  // ---------- UI helpers ----------
  say(text, dur = 3.6) { if (!settings.subs) return; const e = $('subtitle'); e.textContent = text; e.style.display = 'block'; this.subT = dur; }
  objective(text) { $('objective').textContent = '◆ ' + text; }
  fade(v) { $('fade').style.opacity = v; }
  glitchFx() { const e = $('glitchfx'); e.classList.remove('on'); void e.offsetWidth; e.classList.add('on'); audio.glitch(); }
  shake() { const c = $('c'); c.classList.remove('shake'); void c.offsetWidth; c.classList.add('shake'); }
  updateHearts() { $('hearts').textContent = '♥'.repeat(this.player.hp) + '♡'.repeat(3 - this.player.hp); }
  // ---------- flow ----------
  beginPlay() {
    this.mode = 'play'; const p = this.player; p.x = 0; p.z = 2; p.yaw = 0.6; this.sip.obj.visible = false;
    $('hud').classList.remove('hidden'); $('controls').classList.remove('hidden'); input.enabled = true;
    this.objective('ابحث عن كشاف الإضاءة'); this.fade(0);
    if (this.opts.skipIntro) audio.startAmbience();
  }
  introUpdate(dt) {
    this.t += dt; const t = this.t, c = this.camera, k = clamp(t / 7, 0, 1), e = k * k * (3 - 2 * k);
    c.position.set(2.6 + (0.9 - 2.6) * e, 1.55 + 0.07 * e, 5.2 + (3.4 - 5.2) * e); c.lookAt(0, 1.45, 2); c.rotation.z = Math.sin(t * 0.7) * 0.01;
    this.sip.update(dt);
    if (!this._s1 && t > 0.8) { this._s1 = 1; this.say('…أين أنا؟', 2.2); }
    if (!this._s2 && t > 3.1) { this._s2 = 1; this.say('ده استوديو البث بتاعي… بس ليه كل حاجة مظلمة؟', 3.2); }
    if (!this._s3 && t > 5.8) { this._s3 = 1; this.say('لازم ألاقي كشاف… وأفهم مين طفّى الأنوار.', 3); }
    if (!this._f && t > 7.6) { this._f = 1; this.fade(1); }
    if (t > 8.6) { this.beginPlay(); }
  }
  hurt() {
    if (this.invul > 0 || this.player.hidden) return; const p = this.player; p.hp--; this.invul = 1.8; audio.hit(); this.shake(); this.glitchFx(); this.updateHearts();
    if (p.hp <= 0) this.die();
  }
  die() {
    this.mode = 'dead'; input.enabled = false; $('hud').classList.add('hidden'); $('controls').classList.add('hidden');
    $('goTitle').textContent = 'REPLACED'; $('goText').textContent = 'The Glitch وصل لك. البث لسه شغّال… بس مش بإسمك.';
    $('gameover').classList.remove('hidden'); audio.stopAmbience(); this.opts.onDead && this.opts.onDead();
  }
  finish() { this.mode = 'ended'; input.enabled = false; $('hud').classList.add('hidden'); $('controls').classList.add('hidden'); $('end').classList.remove('hidden'); audio.stopAmbience(); this.fade(0); this.sip.obj.visible = true; this.sip.obj.position.set(0, 0, 0); }
  // ---------- interaction ----------
  findInteractable() {
    const p = this.player, eye = new THREE.Vector3(p.x, p.eye, p.z), fwd = new THREE.Vector3(-Math.sin(p.yaw) * Math.cos(p.pitch), Math.sin(p.pitch), -Math.cos(p.yaw) * Math.cos(p.pitch));
    if (p.hidden) return p.hideSpot;
    let best = null, bd = 1e9;
    for (const it of this.level.interactables) {
      if (it.taken) continue; if (it.id === 'door1' && this.level.door1.open) continue; if (it.id === 'exit' && this.level.exitDoor.open) continue;
      const v = it.pos.clone().sub(eye), d = v.length(); if (d > it.radius) continue; v.normalize(); if (v.dot(fwd) < 0.5) continue;
      if (d < bd) { bd = d; best = it; }
    }
    return best;
  }
  act(it) {
    const p = this.player, L = this.level;
    switch (it.id) {
      case 'flashlight': it.taken = true; it.mesh.visible = false; p.hasFlash = true; this.spot.visible = true; audio.pickup();
        this.say('الكشاف شغّال. بس… فيه صوت غريب جاي من بعيد.', 4); this.objective('ابحث عن مفتاح الخروج'); this.flags.radio = 7; break;
      case 'key': it.taken = true; it.mesh.visible = false; p.hasKey = true; audio.pickup(); this.say('مفتاح… مكتوب عليه EXIT.', 3); this.objective('افتح باب الاستوديو'); break;
      case 'card': it.taken = true; it.mesh.visible = false; p.hasCard = true; audio.pickup(); this.say('بطاقة دخول. دلوقتي باب الخروج.', 3); this.objective('افتح باب الخروج'); break;
      case 'door1':
        if (!p.hasKey) { audio.locked(); this.say('الباب مقفول. محتاج مفتاح.', 2.6); break; }
        L.openDoor(L.door1); audio.door(); this.extraNoise = 6; this.say('الممر ضلمة… وفيه حاجة بتتحرك.', 3.5); this.objective('استكشف الممر'); break;
      case 'exit':
        if (!p.hasCard) { audio.locked(); this.say('محتاج بطاقة دخول.', 2.4); break; }
        L.openDoor(L.exitDoor); audio.door(); this.flags.endT = 2.2; this.say('…الخروج.', 2); break;
      default:
        if (it.locker) {
          if (!p.hidden) { p.hidden = true; p.hideFrom = { x: p.x, z: p.z }; p.hideSpot = it; p.x = it.locker.x; p.z = it.locker.z; p.yaw = Math.PI; p.pitch = 0; p.eye = 1.5; $('hideOverlay').style.display = 'block'; audio.door(); this.say('…اتنفس بهدوء.', 2.5); }
          else { p.hidden = false; p.x = it.locker.x; p.z = it.locker.z + 1.0; p.hideSpot = null; $('hideOverlay').style.display = 'none'; audio.door(); }
        }
    }
  }
  // ---------- main update ----------
  update(dt) {
    dt = Math.min(dt, 0.05); this.time += dt; this.level.update(dt, this.time);
    if (this.subT > 0) { this.subT -= dt; if (this.subT <= 0) $('subtitle').style.display = 'none'; }
    if (this.mode === 'intro') { this.introUpdate(dt); this.glitch.update(dt, { x: 99, z: 99, hidden: true, noise: 0 }); return; }
    if (this.mode !== 'play') { if (this.mode === 'ended') { this.sip.update(dt); this.camera.position.set(1.4, 1.5, 3.0); this.camera.lookAt(0, 1.2, 0); } return; }
    const p = this.player, L = this.level; this.invul = Math.max(0, this.invul - dt);
    input.pollKeys && input.pollKeys();
    // look
    const lk = consumeLook(); p.yaw -= lk.x; p.pitch = clamp(p.pitch - lk.y, -1.25, 1.25);
    if (p.hidden) p.yaw = clamp(p.yaw, Math.PI - 0.7, Math.PI + 0.7);
    // movement
    let moving = false, speed = 0;
    if (!p.hidden) {
      const mx = input.move.x, my = input.move.y, mag = Math.min(1, Math.hypot(mx, my));
      const run = (input.run || input.keyRun) && !input.crouch; speed = (input.crouch ? 1.2 : run ? 4.0 : 2.2) * mag; moving = mag > 0.05;
      if (moving) {
        const fx = -Math.sin(p.yaw), fz = -Math.cos(p.yaw), rx = Math.cos(p.yaw), rz = -Math.sin(p.yaw);
        const dx = (fx * my + rx * mx) / (mag || 1), dz = (fz * my + rz * mx) / (mag || 1);
        p.x += dx * speed * dt; p.z += dz * speed * dt; L.resolve(p, 0.3);
        this.bob += dt * speed * 2.6; this.stepT -= dt;
        if (this.stepT <= 0) { this.stepT = input.crouch ? 0.8 : run ? 0.33 : 0.52; audio.step(input.crouch ? 0.05 : run ? 0.28 : 0.14); }
      }
      const tgt = input.crouch ? 1.05 : 1.65; p.eye += (tgt - p.eye) * Math.min(1, dt * 8);
    }
    this.extraNoise = Math.max(0, this.extraNoise - dt * 3);
    const noise = Math.max(this.extraNoise, !moving ? 0 : input.crouch ? 1.6 : (input.run || input.keyRun) ? 9.5 : 4.5);
    // flashlight
    if (input.flashPressed) { input.flashPressed = false; if (p.hasFlash) { this.spot.visible = !this.spot.visible; audio.click(); } }
    if (this.spot.visible && Math.random() < 0.004) { this.spot.intensity = 12; setTimeout(() => { this.spot.intensity = 70; }, 60 + Math.random() * 90); }
    // interaction
    const it = this.findInteractable(), pr = $('prompt');
    if (it) { pr.textContent = p.hidden ? 'اخرج من الخزانة' : it.label; pr.style.display = 'block'; } else pr.style.display = 'none';
    if (input.actPressed) { input.actPressed = false; if (it) this.act(it); }
    // scripted events
    if (this.flags.radio > 0) { this.flags.radio -= dt; if (this.flags.radio <= 0) { audio.radio(); this.say('(لاسلكي مشوّش) …متقفلش البث…', 3.5); } }
    if (!this.flags.spawned && L.door1.open && p.x > 13) {
      this.flags.spawned = true; this.glitch.spawn(27, 0); this.mon.play('Idle'); audio.glitch(); this.glitchFx(); L.setBlackout(true);
      let n = 0; const iv = setInterval(() => { this.mon.obj.visible = !this.mon.obj.visible; if (++n > 8) { clearInterval(iv); this.mon.obj.visible = true; L.setBlackout(false); } }, 90);
      this.say('…ما هذا؟!', 2.2); this.objective('اختبئ! (الخزانة في الممر)');
      setTimeout(() => { if (this.mode !== 'play') return; this.glitch.hold = false; this.glitch.set(S.CHASE); audio.growl(); this.spotted = true; }, 2600);
    }
    if (this.flags.spawned && !this._second && this.glitch.state !== S.CHASE && this.glitch.state !== S.ATTACK && !p.hasCard && p.x > 30) { this._second = 1; this.objective('ابحث عن بطاقة الدخول في القاعة'); this.say('القاعة… لازم بطاقة عشان باب الخروج.', 3.4); }
    if (this.flags.endT > 0) { this.flags.endT -= dt; if (this.flags.endT < 1 && !this._ef) { this._ef = 1; this.fade(1); } if (this.flags.endT <= 0) { this.finish(); return; } }
    // monster
    this.glitch.update(dt, { x: p.x, z: p.z, hidden: p.hidden, flash: this.spot.visible && p.hasFlash, noise });
    if (this.glitch.active) { const d = Math.hypot(this.glitch.p.x - p.x, this.glitch.p.z - p.z); if ([S.CHASE, S.ATTACK, S.SEARCH].includes(this.glitch.state)) audio.heartbeat(dt, clamp(1 - d / 14, 0, 1)); }
    // camera
    const shake = this.invul > 1.2 ? (Math.random() - 0.5) * 0.03 : 0;
    this.camera.position.set(p.x, p.eye + (moving ? Math.sin(this.bob) * 0.035 * (speed / 2.2) : 0) + shake, p.z);
    this.camera.rotation.set(p.pitch, p.yaw, 0);
  }
  resize() { this.camera.aspect = innerWidth / innerHeight; this.camera.updateProjectionMatrix(); }
  dispose() {
    this.scene.remove(this.sip.obj, this.mon.obj); $('hideOverlay').style.display = 'none'; $('subtitle').style.display = 'none'; $('prompt').style.display = 'none';
    this.level.group.traverse(o => { if (o.geometry) o.geometry.dispose(); if (o.material) { if (o.material.map) o.material.map.dispose(); o.material.dispose(); } });
    this.mon.obj.visible = false; this.mon.current = null; this.sip.current = null;
  }
}
