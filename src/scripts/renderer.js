import vertex from '../shaders/fullscreen.vert';
import scene from '../shaders/scene.frag';
import blur from '../shaders/blur.frag';
import post from '../shaders/post.frag';
import { state } from './state.js';
import { basis } from './camera.js';
import { createAtmosphere } from './atmosphere.js';
import { createWind } from './wind.js';
import { voxels, width, height } from './scene.js';
import { encodeOccupancy } from './occupancy.js';
import { clamp, sunDirection } from './utils.js';
import { makeTextures, size, layers as textureLayers } from './textures.js';

function program(gl, fragment) {
  const program = gl.createProgram();
  for (const [type, source] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]]) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(shader));
    gl.attachShader(program, shader);
    gl.deleteShader(shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(program));

  // Cache locations once and bind only the uniforms used by this pass.
  const uniforms = [];
  const setters = new Map([
    [gl.SAMPLER_2D_ARRAY, 'uniform1i'],
    [gl.FLOAT, 'uniform1f'], [gl.INT, 'uniform1i'], [gl.FLOAT_VEC2, 'uniform2fv'],
    [gl.FLOAT_VEC3, 'uniform3fv'], [gl.SAMPLER_2D, 'uniform1i'], [gl.UNSIGNED_INT_SAMPLER_3D, 'uniform1i'],
  ]);
  for (let i = 0; i < gl.getProgramParameter(program, gl.ACTIVE_UNIFORMS); i++) {
    const { name, type } = gl.getActiveUniform(program, i);
    const key = name.replace('[0]', '');
    const location = gl.getUniformLocation(program, name);
    const setter = setters.get(type);
    if (!setter) throw Error('Unsupported shader parameter ' + key);
    uniforms.push(values => gl[setter](location, values[key] ?? state.graphics[key]));
  }
  return values => {
    gl.useProgram(program);
    for (const set of uniforms) set(values);
  };
}

export function createRenderer(canvas) {
  const gl = canvas.getContext('webgl2', { antialias: false, depth: false, alpha: false });
  if (!gl) throw Error('This game requires WebGL 2. Enable graphics acceleration or try another browser.');
  const drawScene = program(gl, scene), drawBlur = program(gl, blur), drawPost = program(gl, post);
  const hdr = !!gl.getExtension('EXT_color_buffer_float');
  const tiles = gl.TEXTURE_2D_ARRAY;
  function uploadTiles(unit, format, channels, data, filter) {
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(tiles, gl.createTexture());
    gl.texStorage3D(tiles, 1 + Math.log2(size), format, size, size, textureLayers);
    gl.texSubImage3D(tiles, 0, 0, 0, 0, size, size, textureLayers, channels, gl.UNSIGNED_BYTE, data);
    gl.texParameteri(tiles, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(tiles, gl.TEXTURE_MAG_FILTER, filter);
    gl.generateMipmap(tiles);
  }
  const { pixels, heights } = makeTextures();
  uploadTiles(3, gl.RGBA8, gl.RGBA, pixels, gl.NEAREST);
  uploadTiles(4, gl.R8, gl.RED, heights, gl.LINEAR);
  const world = gl.createTexture();
  gl.activeTexture(gl.TEXTURE0);
  gl.bindTexture(gl.TEXTURE_3D, world);
  gl.texParameteri(gl.TEXTURE_3D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
  gl.texParameteri(gl.TEXTURE_3D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
  gl.texStorage3D(gl.TEXTURE_3D, 1, gl.R8UI, width, width, height);
  const encoded = new Uint8Array(voxels.length);
  function upload() {
    encodeOccupancy(voxels, width, height, encoded);
    gl.activeTexture(gl.TEXTURE0);
    gl.texSubImage3D(gl.TEXTURE_3D, 0, 0, 0, 0, width, width, height, gl.RED_INTEGER, gl.UNSIGNED_BYTE, encoded);
  }
  upload();

  function target(w, h) {
    const texture = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texStorage2D(gl.TEXTURE_2D, 1, hdr ? gl.RGBA16F : gl.RGBA8, w, h);
    for (const key of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) {
      gl.texParameteri(gl.TEXTURE_2D, key, gl.LINEAR);
    }
    for (const key of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) {
      gl.texParameteri(gl.TEXTURE_2D, key, gl.CLAMP_TO_EDGE);
    }
    const buffer = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, buffer);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texture, 0);
    if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) {
      throw Error('Unable to allocate the render target. Try a lower resolution.');
    }
    return { texture, buffer, w, h };
  }

  let targets = [];
  function resize(w, h) {
    for (const { texture, buffer } of targets) {
      gl.deleteTexture(texture);
      gl.deleteFramebuffer(buffer);
    }
    canvas.width = w;
    canvas.height = h;
    const small = () => target(Math.max(1, w >> 2), Math.max(1, h >> 2));
    targets = [target(w, h), small(), small()];
  }

  function pass(output, use, values, ...inputs) {
    gl.bindFramebuffer(gl.FRAMEBUFFER, output?.buffer ?? null);
    gl.viewport(0, 0, output?.w ?? canvas.width, output?.h ?? canvas.height);
    inputs.forEach(({ texture }, index) => {
      gl.activeTexture(gl.TEXTURE1 + index);
      gl.bindTexture(gl.TEXTURE_2D, texture);
    });
    use(values);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  const cfg = state.graphics;
  const atmosphere = createAtmosphere();
  const wind = createWind();
  let scale = cfg.resolution, limit = scale, frames = 0, average = 33;
  function render(now, elapsed) {
    average += (Math.min(250, elapsed) - average) * .05;
    if (!state.adaptive || cfg.resolution !== limit) {
      scale = limit = cfg.resolution;
    } else if (++frames % 30 === 0) {
      const ratio = average * cfg.targetFPS / 1000;
      scale = clamp(scale + (ratio > 1.15 ? -.05 : ratio < .85 ? .025 : 0), .25, limit);
    }
    const w = Math.max(1, Math.floor(canvas.clientWidth * scale));
    const h = Math.max(1, Math.floor(canvas.clientHeight * scale));
    if (!targets.length || w !== canvas.width || h !== canvas.height) resize(w, h);
    const [image, horizontal, glow] = targets;
    const layers = ['low', 'mid', 'high'].flatMap(key => {
      const base = cfg[key + 'Base'];
      return [base, Math.max(base + 100, cfg[key + 'Top'])];
    });
    const sun = sunDirection(cfg);
    pass(image, drawScene, {
      ...basis(), eye: state.camera.position, size: [w, h], world: 0, tiles: 3, heights: 4,
      sun, ...atmosphere(sun[1], cfg.atmosphere), layers,
      ...wind(state.paused ? 0 : elapsed / 1000, cfg),
    });
    if (cfg.bloom > 0) {
      pass(horizontal, drawBlur, { image: 1, direction: [cfg.bloomRadius / glow.w, 0], extract: 1 }, image);
      pass(glow, drawBlur, { image: 1, direction: [0, cfg.bloomRadius / glow.h], extract: 0 }, horizontal);
    }
    pass(null, drawPost, { image: 1, glow: 2 }, image, glow);
    return { fps: Math.round(1000 / average), hdr, scale };
  }
  return { render, upload };
}
