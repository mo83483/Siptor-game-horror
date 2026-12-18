// Boot: renderer, asset loading, main menu (3D Siptor backdrop), settings, pause, quit, game lifecycle.
import * as THREE from 'three';
import { App } from '@capacitor/app';
import { settings, saveSettings, QUALITY } from './core/settings.js';
import { audio } from './core/audio.js';
import { input, initInput } from './core/input.js';
import { loadAssets, makeCharacter } from './entities/characters.js';
import { Game } from './game.js';

const $ = id => document.getElementById(id);
const show = id => $(id).classList.remove('hidden'), hide = id => $(id).classList.add('hidden');
const renderer = new THREE.WebGLRenderer({ canvas: $('c'), antialias: false, powerPreference: 'high-performance' });
renderer.shadowMap.type = THREE.BasicShadowMap;
function applyQuality() {
  const q = QUALITY[settings.quality]; renderer.setPixelRatio(Math.min(devicePixelRatio, q.pr)); renderer.setSize(innerWidth, innerHeight, false);
}
applyQuality();

let chars = null, game = null, state = 'loading', menuScene, menuCam, menuSpot, last = performance.now(), acc = 0;

function buildMenuScene() {
  menuScene = new THREE.Scene(); menuScene.background = new THREE.Color(0x020204); menuScene.fog = new THREE.FogExp2(0x020204, 0.12);
  menuCam = new THREE.PerspectiveCamera(40, innerWidth / innerHeight, 0.1, 40); menuCam.position.set(-0.4, 1.35, 4.2); menuCam.lookAt(0.9, 1.0, 0);
  menuScene.add(new THREE.AmbientLight(0x1a2030, 0.6));
  menuSpot = new THREE.SpotLight(0x9fd8ff, 60, 14, 0.5, 0.7, 1.5); menuSpot.position.set(-2, 3.4, 2.5); menuSpot.target.position.set(1.0, 1, 0); menuScene.add(menuSpot, menuSpot.target);
  const rim = new THREE.PointLight(0xff2a6a, 6, 8, 2); rim.position.set(2.6, 1.5, -1.5); menuScene.add(rim);
  chars.siptor.obj.visible = true; chars.siptor.obj.position.set(1.3, 0, 0); chars.siptor.obj.rotation.y = -0.45; menuScene.add(chars.siptor.obj); chars.siptor.play('Idle', { restart: true });
}
function showMenu() { state = 'menu'; hide('settings'); hide('pause'); hide('gameover'); hide('end'); hide('hud'); hide('controls'); show('menu'); if (menuScene) { chars.siptor.obj.visible = true; menuScene.add(chars.siptor.obj); chars.siptor.obj.position.set(1.3, 0, 0); chars.siptor.obj.rotation.y = -0.45; chars.siptor.play('Idle', { restart: true }); } $('fade').style.opacity = 0; audio.stopAmbience(); }
function startGame(skipIntro) {
  audio.init(); hide('menu'); hide('gameover'); hide('end'); hide('settings');
  if (game) game.dispose();
  applyQuality(); input.crouch = false; $('btnCrouch').classList.remove('on');
  game = new Game(renderer, chars, { skipIntro }); state = 'game';
}
function quit() {
  const done = () => { hide('menu'); show('closed'); try { window.close(); } catch (e) {} };
  try { App.exitApp().catch(done); } catch (e) { done(); }
}
// ---- settings UI ----
function syncSettingsUI() {
  document.querySelectorAll('#qSeg button').forEach(b => b.classList.toggle('on', b.dataset.q === settings.quality));
  $('sens').value = settings.sens; $('vol').value = settings.volume; $('subs').checked = settings.subs;
}
document.querySelectorAll('#qSeg button').forEach(b => b.addEventListener('click', () => { settings.quality = b.dataset.q; saveSettings(); applyQuality(); syncSettingsUI(); }));
$('sens').addEventListener('input', e => { settings.sens = +e.target.value; saveSettings(); });
$('vol').addEventListener('input', e => { settings.volume = +e.target.value; audio.setVolume(settings.volume); saveSettings(); });
$('subs').addEventListener('change', e => { settings.subs = e.target.checked; saveSettings(); });
let settingsFrom = 'menu';
$('btnSettings').addEventListener('click', () => { audio.init(); audio.click(); settingsFrom = 'menu'; hide('menu'); syncSettingsUI(); show('settings'); });
$('btnBack').addEventListener('click', () => { audio.click(); hide('settings'); if (settingsFrom === 'menu') show('menu'); else show('pause'); });
$('btnPlay').addEventListener('click', () => { audio.init(); audio.click(); startGame(false); });
$('btnQuit').addEventListener('click', () => { audio.click(); quit(); });
// pause / game over / end
function pause() { if (state !== 'game' || game.mode !== 'play') return; state = 'paused'; show('pause'); }
function resume() { hide('pause'); state = 'game'; last = performance.now(); }
$('btnResume').addEventListener('click', resume);
const toMenu = () => { if (game) { game.dispose(); game = null; } showMenu(); };
['btnToMenu', 'btnToMenu2', 'btnToMenu3'].forEach(id => $(id).addEventListener('click', toMenu));
$('btnRetry').addEventListener('click', () => startGame(true));
document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });
try { App.addListener('backButton', () => { if (state === 'game') pause(); else if (state === 'paused') resume(); else if (state === 'menu') {} }); } catch (e) {}
addEventListener('resize', () => { applyQuality(); if (menuCam) { menuCam.aspect = innerWidth / innerHeight; menuCam.updateProjectionMatrix(); } if (game) game.resize(); });
addEventListener('contextmenu', e => e.preventDefault());

// ---- main loop ----
function frame(now) {
  requestAnimationFrame(frame);
  const q = QUALITY[settings.quality], dt = (now - last) / 1000;
  if (q.fps === 30 && dt < 1 / 31) return; // low preset: cap at 30 fps to save battery/heat
  last = now;
  if (state === 'game') {
    if (input.pausePressed) { input.pausePressed = false; pause(); }
    game.update(dt); renderer.render(game.scene, game.camera);
  } else if (state === 'menu') {
    chars.siptor.update(Math.min(dt, 0.05)); const t = now / 1000;
    menuSpot.intensity = Math.random() < 0.02 ? 8 : 60; menuCam.position.x = -0.4 + Math.sin(t * 0.3) * 0.12; menuCam.lookAt(0.9, 1.0, 0);
    renderer.render(menuScene, menuCam);
  }
  input.pausePressed = state === 'game' ? input.pausePressed : false;
}
// ---- boot ----
(async () => {
  initInput();
  try {
    const a = await loadAssets(p => { $('loadbar').style.width = (p * 100) + '%'; });
    chars = { siptor: makeCharacter(a.siptor, a.anims_siptor, 1), monster: makeCharacter(a.monster, a.anims_monster, 1) };
    buildMenuScene(); hide('loading'); showMenu(); requestAnimationFrame(frame);
  } catch (e) { $('loadtxt').textContent = 'LOAD ERROR: ' + (e && e.message ? e.message : e); console.error(e); }
})();
