import { defaults } from './config.js';
import { terrain } from './scene.js';

export const state = {
  graphics: { ...defaults },
  preset: 'Low',
  adaptive: true,
  cycle: true,
  debug: false,
  autoJump: true,
  paused: false,
  fly: false,
  material: 1,
  keys: new Set(),
  camera: {
    position: [24.5, terrain(24, 30) + 2.7, 30.5],
    velocity: [0, 0, 0],
    yaw: 1.11,
    pitch: -.055,
    jumpDelay: 0,
  },
};
