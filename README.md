# Voxel Atmosphere 14

A WebGL 2 voxel sandbox with a day cycle, layered clouds, editable terrain and a reflective river.

## Run

Use a current Node.js LTS release. Run `npm ci` once, then `npm run dev` and open the local URL printed by Vite.

Run `npm test` for the gameplay and settings tests. Run `npm run build` to produce a self-contained `dist/index.html` that opens directly in a browser. For GitHub Pages, publish the contents of `dist/` to the publishing branch. The root HTML is the development entry point.

## Play

Click the world to capture the mouse. Press Esc or select Menu to pause. Move with WASD or arrows, sprint with Shift, jump with Space and toggle flight with F. Use C to descend.

Mine with left click or E and place with right click or Q. Press 1–7 or select the material indicator to change blocks. Touch controls appear automatically on coarse pointers. The Controls panel also lets you choose a layout.

Graphics opens on Low with adaptive resolution. Quality presets adjust render scale and sample counts. Other lighting, atmosphere and color settings stay independent. Reset graphics restores the initial values. World edits and settings last for the current session.

## Source

- `src/main.js` starts the game and runs the frame loop.
- `src/scripts/` holds world generation, camera physics, input, rendering, menu, configuration and state.
- `src/scripts/occupancy.js` rebuilds the empty-space hierarchy on world upload and after edits. The GPU texture packs material IDs 0–7 into three bits and uses the remaining five bits for empty cube sizes. Update this encoding and `trace.glsl` together if adding more materials.
- `src/shaders/` contains the fullscreen vertex shader, scene, bloom and color passes. The scene includes voxel traversal, atmosphere, materials and water from separate GLSL files.
- `src/styles/` separates the in-game display and settings panel.
- `standalone.js` embeds the built scripts and styles in the production HTML.
