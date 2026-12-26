import { state } from './state.js';
import { defaults, groups, presets } from './config.js';
import { materials } from './scene.js';

const byId = id => document.getElementById(id);
const cfg = state.graphics;
const colors = ['#99c663','#ad7850','#9cabbb','#cc975d','#518969','#f1cf88','#d3dfed'];

function clock(hour) {
  const minutes = Math.floor(hour * 60);
  return [Math.floor(minutes / 60), minutes % 60].map(n => String(n).padStart(2, '0')).join(':');
}

function makeSettings(refreshPreset) {
  const updates = [];
  for (const [name, settings] of Object.entries(groups)) {
    const group = document.createElement('details');
    const title = document.createElement('summary');
    title.textContent = name;
    group.append(title);
    for (const [key, [text, min, max, step]] of Object.entries(settings)) {
      const label = document.createElement('label');
      const input = document.createElement('input');
      const value = document.createElement('output');
      const binary = min === 0 && max === 1 && step === 1;
      const precision = String(step).split('.')[1]?.length ?? 0;
      label.textContent = text;
      input.id = 'setting-' + key;
      label.htmlFor = input.id;
      if (binary) input.type = 'checkbox';
      else Object.assign(input, { type: 'range', min, max, step });
      function sync() {
        if (binary) input.checked = Boolean(cfg[key]);
        else {
          input.value = cfg[key];
          value.textContent = key === 'hour' ? clock(cfg[key]) : cfg[key].toFixed(precision);
          input.style.setProperty('--progress', 100 * (cfg[key] - min) / (max - min) + '%');
        }
      }
      updates.push(sync);
      input.oninput = () => {
        cfg[key] = binary ? Number(input.checked) : input.valueAsNumber;
        if (Object.hasOwn(presets.Low, key)) refreshPreset();
        sync();
      };
      label.append(input);
      if (!binary) label.append(value);
      group.append(label);
    }
    byId('settings').append(group);
  }
  return () => updates.forEach(sync => sync());
}

export function createMenu(canvas) {
  const panel = byId('panel');
  const tabs = document.querySelectorAll('.tabs button');
  function tab(page) {
    for (const button of tabs) {
      const id = button.getAttribute('aria-controls');
      button.setAttribute('aria-pressed', id === page);
      byId(id).hidden = id !== page;
    }
    byId('reset').hidden = page !== 'graphics';
  }
  for (const button of tabs) button.onclick = () => tab(button.getAttribute('aria-controls'));

  function refreshPreset() {
    state.preset = Object.keys(presets).find(name =>
      Object.entries(presets[name]).every(([key, value]) => cfg[key] === value)
    ) ?? 'Custom';
    byId('presetName').textContent = state.preset;
    for (const button of byId('presets').children) {
      button.setAttribute('aria-pressed', button.textContent === state.preset);
    }
  }
  const syncSettings = makeSettings(refreshPreset);
  for (const [name, preset] of Object.entries(presets)) {
    const button = document.createElement('button');
    button.textContent = name;
    button.onclick = () => {
      Object.assign(cfg, preset);
      refreshPreset();
      syncSettings();
    };
    byId('presets').append(button);
  }

  const toggles = ['adaptive', 'cycle', 'debug', 'autoJump'];
  for (const key of toggles) byId(key).onchange = () => { state[key] = byId(key).checked; };
  function sync() {
    for (const key of toggles) byId(key).checked = state[key];
    refreshPreset();
    syncSettings();
  }
  byId('reset').onclick = () => {
    Object.assign(cfg, defaults);
    Object.assign(state, { adaptive: true, cycle: true, debug: false });
    sync();
  };

  function selectMaterial(id) {
    state.material = id;
    byId('current').textContent = materials[id-1];
    byId('block').style.setProperty('--color', colors[id-1]);
    Array.from(byId('palette').children).forEach((button, i) => {
      button.setAttribute('aria-pressed', i+1 === id);
    });
  }
  materials.forEach((name, i) => {
    const button = document.createElement('button');
    const swatch = document.createElement('span');
    swatch.className = 'swatch';
    button.style.setProperty('--color', colors[i]);
    button.append(swatch, name);
    button.onclick = () => selectMaterial(i+1);
    byId('palette').append(button);
  });
  selectMaterial(state.material);

  const coarse = matchMedia('(pointer: coarse)');
  function layout() {
    const mode = byId('layout').value;
    document.body.classList.toggle('mobile', mode === 'mobile' || mode === 'auto' && coarse.matches);
  }
  coarse.addEventListener('change', layout);
  byId('layout').onchange = layout;
  layout();

  function open(page = 'graphics') {
    if (state.paused) return;
    state.paused = true;
    state.keys.clear();
    if (document.pointerLockElement) document.exitPointerLock();
    document.body.classList.add('paused');
    tab(page);
    sync();
    panel.showModal();
  }
  byId('block').onclick = () => open('controls');
  byId('pause').onclick = () => open();
  byId('close').onclick = byId('resume').onclick = () => panel.close();
  panel.onclose = () => {
    state.paused = false;
    document.body.classList.remove('paused');
    canvas.focus();
  };

  let nextUpdate = 0;
  function update({ fps, hdr, scale }, now) {
    if (now < nextUpdate) return;
    nextUpdate = now + 250;
    byId('clock').textContent = clock(cfg.hour);
    byId('stats').hidden = !state.debug;
    byId('stats').textContent = [fps+' FPS', hdr ? 'HDR' : 'LDR', Math.round(scale*100)+'%',
      state.fly ? 'Flying' : 'Walking', 'Y '+state.camera.position[1].toFixed(1)].join(' · ');
  }
  return { open, update, selectMaterial };
}
