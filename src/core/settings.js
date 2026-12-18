// Persistent user settings (graphics quality, sensitivity, volume, subtitles).
const KEY = 'siptor_settings_v1';
let saved = {};
try { saved = JSON.parse(localStorage.getItem(KEY) || '{}'); } catch (e) {}
export const settings = Object.assign({ quality: 'medium', sens: 1.0, volume: 0.8, subs: true }, saved);
export function saveSettings() { try { localStorage.setItem(KEY, JSON.stringify(settings)); } catch (e) {} }

// Presets: resolution scale, spotlight shadows, extra point lights, fog density.
export const QUALITY = {
  low:    { pr: 0.7, shadows: false, lights: 2, fog: 0.13, fps: 30 },
  medium: { pr: 1.0, shadows: false, lights: 3, fog: 0.10, fps: 60 },
  high:   { pr: 1.5, shadows: true,  lights: 4, fog: 0.085, fps: 60 }
};
