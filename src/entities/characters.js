// Loads the rigged GLBs (siptor / monster) and their baked animation GLBs, builds mixers + action maps.
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

const loader = new GLTFLoader();
const FILES = ['siptor.glb', 'monster.glb', 'anims_siptor.glb', 'anims_monster.glb'];

export async function loadAssets(onProgress) {
  const out = {};
  for (let i = 0; i < FILES.length; i++) {
    out[FILES[i].replace('.glb', '')] = await loader.loadAsync('./assets/' + FILES[i]);
    onProgress && onProgress((i + 1) / FILES.length);
  }
  return out;
}

// Wraps a skinned GLB into a character: cheap Lambert material, clips by name, crossfade helper.
export function makeCharacter(modelGltf, animGltf, scale = 1) {
  const obj = modelGltf.scene;
  obj.scale.setScalar(scale);
  obj.traverse(o => {
    if (o.isSkinnedMesh || o.isMesh) {
      o.frustumCulled = false; // skinned bounds are not reliable in animated poses
      const old = o.material, m = new THREE.MeshLambertMaterial({ map: old.map || null, color: 0xffffff });
      if (m.map) { m.map.anisotropy = 1; }
      o.material = m;
    }
  });
  const mixer = new THREE.AnimationMixer(obj);
  const actions = {};
  for (const clip of animGltf.animations) actions[clip.name] = mixer.clipAction(clip);
  const ch = { obj, mixer, actions, current: null };
  ch.play = (name, opts = {}) => {
    const a = actions[name]; if (!a) return null;
    if (ch.current === a && !opts.restart) { a.timeScale = opts.timeScale || 1; return a; }
    const fade = opts.fade ?? 0.25;
    a.reset(); a.enabled = true; a.timeScale = opts.timeScale || 1;
    if (opts.once) { a.setLoop(THREE.LoopOnce, 1); a.clampWhenFinished = true; } else { a.setLoop(THREE.LoopRepeat, Infinity); a.clampWhenFinished = false; }
    if (ch.current && ch.current !== a) a.crossFadeFrom(ch.current, fade, false);
    a.play(); ch.current = a; return a;
  };
  ch.update = dt => mixer.update(dt);
  return ch;
}
