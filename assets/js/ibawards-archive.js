/*
MIT + Commons Clause License Condition v1.0

Copyright (c) 2026 David Haz

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, and distribute the Software **as part of an application, website, or product**, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

## Commons Clause Restriction

You may use this Software, including for any commercial purpose, **so long as you do not sell, sublicense, or redistribute the components themselves-whether alone, in a bundle, or as a ported version.**

## No Warranty

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.

*/
(function () {
  'use strict';

  const VERTEX = `#version 300 es
in vec2 aCorner;
in vec4 aTile;
uniform vec4 uOrientation;
uniform mat4 uProjection;
uniform float uCamera;
uniform float uRadius;
uniform float uTileRadius;
uniform vec4 uSpin;
uniform float uStretch;
uniform float uWide;
out vec2 vUv;
out float vFront;
flat out float vItem;

vec3 rotate(vec4 q, vec3 v) {
  vec3 t = 2.0 * cross(q.xyz, v);
  return v + q.w * t + cross(q.xyz, t);
}

void main() {
  vec3 center = normalize(rotate(uOrientation, aTile.xyz));
  vec3 reference = abs(center.y) > 0.999 ? vec3(0.0, 0.0, 1.0) : vec3(0.0, 1.0, 0.0);
  vec3 tangent = normalize(cross(reference, center));
  vec3 bitangent = cross(center, tangent);
  float front = max(center.z, 0.0);
  vec3 offset = (tangent * aCorner.x + bitangent * aCorner.y * 0.5625) * uTileRadius * mix(0.5, 1.0, front);
  vec3 motion = cross(uSpin.xyz, center);
  float sweep = length(motion);
  if (sweep > 0.0001) {
    vec3 direction = motion / sweep;
    float amount = min(0.9, uSpin.w * uStretch * 0.12) * sweep;
    offset += direction * dot(offset, direction) * amount;
  }
  vec3 world = normalize(center * uRadius + offset) * uRadius * (1.0 + 0.003 * center.z);
  world.x += center.x * uRadius * (uWide - 1.0);
  gl_Position = uProjection * vec4(world.xy, world.z - uCamera, 1.0);
  vUv = aCorner;
  vFront = center.z;
  vItem = aTile.w;
}`;

  const FRAGMENT = `#version 300 es
precision highp float;
uniform sampler2D uAtlas;
uniform float uCells;
uniform vec2 uInset;
uniform float uDim;
uniform float uReveal;
uniform vec3 uPlaceholder;
uniform vec3 uTone;
in vec2 vUv;
in float vFront;
flat in float vItem;
out vec4 outColor;

void main() {
  vec2 q = abs(vUv) - 1.0;
  float d = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0);
  float aa = max(fwidth(d), 0.0001);
  float mask = 1.0 - smoothstep(-aa, aa, d);
  float alpha = mask * smoothstep(0.02, 0.4, vFront) * uReveal;
  if (alpha < 0.002) discard;
  vec2 cell = vec2(mod(vItem, uCells), floor(vItem / uCells));
  vec2 local = vec2(vUv.x, -vUv.y) * 0.5 + 0.5;
  vec4 sampled = texture(uAtlas, (cell + uInset + local * (1.0 - 2.0 * uInset)) / uCells);
  vec3 color = mix(uPlaceholder, sampled.rgb, sampled.a);
  float focus = smoothstep(0.93, 0.997, vFront);
  color = mix(color, uTone, uDim * (1.0 - focus));
  outColor = vec4(color * alpha, alpha);
}`;

  const GRID = 12;
  const RADIUS = 2;
  const FOV = (30 * Math.PI) / 180;
  const FRONT = [0, 0, 1];
  const TILE_SIZE = 0.86;
  const ZOOM = 0.84;
  const PULL_BACK = 0.4;
  const STRETCH = 0.55;
  const INERTIA = 0.55;
  const DIM = 0.3;
  const CELL_RATIO = 9 / 16;

  const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const normalize = v => {
    const length = Math.hypot(v[0], v[1], v[2]) || 1;
    return [v[0] / length, v[1] / length, v[2] / length];
  };
  const quatMultiply = (a, b) => [
    a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1],
    a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0],
    a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3],
    a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]
  ];
  const quatAxisAngle = (axis, angle) => {
    const s = Math.sin(angle / 2);
    return [axis[0] * s, axis[1] * s, axis[2] * s, Math.cos(angle / 2)];
  };
  const quatNormalize = q => {
    const length = Math.hypot(q[0], q[1], q[2], q[3]) || 1;
    return [q[0] / length, q[1] / length, q[2] / length, q[3] / length];
  };
  const rotate = (q, v) => {
    const t = cross(q, v).map(value => value * 2);
    const u = cross(q, t);
    return [v[0] + q[3] * t[0] + u[0], v[1] + q[3] * t[1] + u[1], v[2] + q[3] * t[2] + u[2]];
  };
  const sphere = count => {
    const golden = Math.PI * (3 - Math.sqrt(5));
    return Array.from({ length: count }, (_, i) => {
      const y = 1 - (2 * (i + 0.5)) / count;
      const ring = Math.sqrt(1 - y * y);
      return [Math.cos(golden * i) * ring, y, Math.sin(golden * i) * ring];
    });
  };
  const compile = (gl, type, source) => {
    const shader = gl.createShader(type);
    if (!shader) return null;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (gl.getShaderParameter(shader, gl.COMPILE_STATUS)) return shader;
    gl.deleteShader(shader);
    return null;
  };

  const container = document.querySelector('.awards-orbit');
  if (!container) return;
  const root = container.querySelector('.award-orbit-stage');
  const canvas = root.querySelector('canvas');
  const items = Array.from(document.querySelectorAll('.award-record[data-image]')).map(el => ({
    title: el.dataset.title, grade: el.dataset.grade, image: el.dataset.image, link: '#' + el.id
  }));
  if (!items.length) return;
  const gl = canvas.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: true });
  if (!gl) return;
  const vertex = compile(gl, gl.VERTEX_SHADER, VERTEX);
  const fragment = compile(gl, gl.FRAGMENT_SHADER, FRAGMENT);
  const program = gl.createProgram();
  if (!vertex || !fragment || !program) return;
  gl.attachShader(program, vertex);
  gl.attachShader(program, fragment);
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return;
  gl.useProgram(program);

  const uniforms = {};
  for (const name of ['uOrientation', 'uProjection', 'uCamera', 'uRadius', 'uTileRadius', 'uSpin', 'uStretch', 'uWide',
    'uAtlas', 'uCells', 'uInset', 'uDim', 'uReveal', 'uPlaceholder', 'uTone']) {
    uniforms[name] = gl.getUniformLocation(program, name);
  }

  const corners = [];
  const indices = [];
  for (let y = 0; y <= GRID; y++) {
    for (let x = 0; x <= GRID; x++) corners.push((x / GRID) * 2 - 1, (y / GRID) * 2 - 1);
  }
  for (let y = 0; y < GRID; y++) {
    for (let x = 0; x < GRID; x++) {
      const i = y * (GRID + 1) + x;
      indices.push(i, i + 1, i + GRID + 1, i + 1, i + GRID + 2, i + GRID + 1);
    }
  }

  const vao = gl.createVertexArray();
  gl.bindVertexArray(vao);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(corners), gl.STATIC_DRAW);
  const cornerLocation = gl.getAttribLocation(program, 'aCorner');
  gl.enableVertexAttribArray(cornerLocation);
  gl.vertexAttribPointer(cornerLocation, 2, gl.FLOAT, false, 0, 0);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(indices), gl.STATIC_DRAW);
  const tileBuffer = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, tileBuffer);
  const tileLocation = gl.getAttribLocation(program, 'aTile');
  gl.enableVertexAttribArray(tileLocation);
  gl.vertexAttribPointer(tileLocation, 4, gl.FLOAT, false, 0, 0);
  gl.vertexAttribDivisor(tileLocation, 1);
  gl.bindVertexArray(null);

  const atlasTexture = gl.createTexture();
  gl.activeTexture(gl.TEXTURE0);
  gl.bindTexture(gl.TEXTURE_2D, atlasTexture);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([0, 0, 0, 0]));
  gl.uniform1i(uniforms.uAtlas, 0);

  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const currentTheme = () => document.documentElement.getAttribute('data-theme') === 'dark' ? 'dark' : 'light';
  let theme = currentTheme();
  const atlas = { canvas: document.createElement('canvas'), cells: 1, cell: 512, request: 0, dirty: false };
  const drag = { active: false, id: -1, x: 0, y: 0, dx: 0, dy: 0, moved: 0, start: 0 };
  const state = {
    width: 1,
    height: 1,
    tiles: sphere(items.length),
    assign: [],
    orientation: quatNormalize([0.08, -0.3, 0, 1]),
    axis: [0, 1, 0],
    speed: reduce ? 0 : 3.2,
    camera: 0,
    target: -1,
    front: 0,
    shown: -1,
    moving: true,
    reveal: 0,
    settle: 0
  };
  let raf = 0;
  let last = 0;
  let visible = true;
  let alive = true;

  const assignTiles = () => {
    const usage = new Array(items.length).fill(0);
    state.assign = state.tiles.map(() => -1);
    state.tiles.forEach((tile, i) => {
      const near = state.tiles
        .map((other, j) => [j === i ? -2 : dot(tile, other), j])
        .sort((a, b) => b[0] - a[0])
        .slice(0, 6)
        .map(([, j]) => state.assign[j]);
      let pick = -1;
      for (let k = 0; k < items.length; k++) {
        const candidate = (i + k) % items.length;
        if (near.includes(candidate)) continue;
        if (pick < 0 || usage[candidate] < usage[pick]) pick = candidate;
      }
      if (pick < 0) pick = i % items.length;
      state.assign[i] = pick;
      usage[pick] += 1;
    });
    const data = new Float32Array(state.tiles.length * 4);
    state.tiles.forEach((tile, i) => data.set([tile[0], tile[1], tile[2], state.assign[i]], i * 4));
    gl.bindBuffer(gl.ARRAY_BUFFER, tileBuffer);
    gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
    let firstZ = -2;
    state.tiles.forEach((tile, i) => {
      const z = rotate(state.orientation, tile)[2];
      if (state.assign[i] === 0 && z > firstZ) {
        firstZ = z;
        state.target = i;
      }
    });
  };

  const uploadAtlas = () => {
    atlas.dirty = false;
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, atlasTexture);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, atlas.canvas);
    gl.generateMipmap(gl.TEXTURE_2D);
  };

  const loadAtlas = () => {
    const request = ++atlas.request;
    atlas.cells = Math.ceil(Math.sqrt(items.length));
    atlas.cell = clamp(Math.floor(Math.min(3072, gl.getParameter(gl.MAX_TEXTURE_SIZE)) / atlas.cells), 64, 512);
    const cellHeight = Math.round(atlas.cell * CELL_RATIO);
    atlas.canvas.width = atlas.cells * atlas.cell;
    atlas.canvas.height = atlas.cells * cellHeight;
    const ctx = atlas.canvas.getContext('2d');
    ctx.clearRect(0, 0, atlas.canvas.width, atlas.canvas.height);
    ctx.fillStyle = getComputedStyle(container).getPropertyValue('--muted').trim();
    items.forEach((item, index) => {
      ctx.fillRect((index % atlas.cells) * atlas.cell, Math.floor(index / atlas.cells) * cellHeight, atlas.cell, cellHeight);
    });
    uploadAtlas();
    items.forEach((item, index) => {
      if (!item.image) return;
      const image = new Image();
      image.crossOrigin = 'anonymous';
      image.decoding = 'async';
      image.onload = () => {
        if (!alive || request !== atlas.request) return;
        const scale = Math.max(atlas.cell / image.naturalWidth, cellHeight / image.naturalHeight);
        const width = image.naturalWidth * scale;
        const height = image.naturalHeight * scale;
        const x = (index % atlas.cells) * atlas.cell;
        const y = Math.floor(index / atlas.cells) * cellHeight;
        ctx.save();
        ctx.beginPath();
        ctx.rect(x, y, atlas.cell, cellHeight);
        ctx.clip();
        ctx.drawImage(image, x + (atlas.cell - width) / 2, y + (cellHeight - height) / 2, width, height);
        ctx.restore();
        atlas.dirty = true;
        wake();
      };
      image.src = item.image;
    });
  };

  const tileRadius = () => 0.5 * RADIUS * Math.sqrt((4 * Math.PI) / state.tiles.length) * TILE_SIZE;
  const sphereWidth = () => state.width >= 768 ? 1.14 : 1.05;

  const restDistance = () => {
    const span = Math.tan(FOV / 2) * Math.min(1, state.width / state.height);
    return RADIUS + tileRadius() / (0.46 * ZOOM * span);
  };

  const nearest = () => {
    let best = 0;
    let bestZ = -2;
    for (let i = 0; i < state.tiles.length; i++) {
      const z = rotate(state.orientation, state.tiles[i])[2];
      if (z > bestZ) {
        bestZ = z;
        best = i;
      }
    }
    return best;
  };

  const neighbor = (from, direction) => {
    const origin = rotate(state.orientation, state.tiles[from]);
    let best = -1;
    let bestScore = Infinity;
    for (let i = 0; i < state.tiles.length; i++) {
      if (i === from) continue;
      const c = rotate(state.orientation, state.tiles[i]);
      if (c[2] < 0) continue;
      const dx = c[0] - origin[0];
      const dy = c[1] - origin[1];
      const length = Math.hypot(dx, dy);
      if (length < 0.0001) continue;
      const align = (dx * direction[0] + dy * direction[1]) / length;
      if (align < 0.55) continue;
      const score = length * (2.2 - align);
      if (score < bestScore) {
        bestScore = score;
        best = i;
      }
    }
    return best;
  };

  const goTo = index => {
    if (index < 0) return;
    state.target = index;
    state.speed = 0;
    wake();
  };

  const pick = (clientX, clientY) => {
    const rect = canvas.getBoundingClientRect();
    const aspect = rect.width / rect.height;
    const span = Math.tan(FOV / 2);
    const x = (((clientX - rect.left) / rect.width) * 2 - 1) * aspect;
    const y = 1 - ((clientY - rect.top) / rect.height) * 2;
    const radius = tileRadius();
    let best = -1;
    let bestDistance = Infinity;
    const ray = [x * span, y * span, -1];
    for (let i = 0; i < state.tiles.length; i++) {
      const c = rotate(state.orientation, state.tiles[i]);
      if (c[2] < 0.2) continue;
      const denominator = dot(ray, c);
      if (Math.abs(denominator) < 1e-6) continue;
      const center = [c[0] * RADIUS * sphereWidth(), c[1] * RADIUS, c[2] * RADIUS];
      const distance = (dot(center, c) - state.camera * c[2]) / denominator;
      if (distance <= 0) continue;
      const point = [ray[0] * distance - center[0], ray[1] * distance - center[1], state.camera - distance - center[2]];
      const reference = Math.abs(c[1]) > 0.999 ? [0, 0, 1] : [0, 1, 0];
      const tangent = normalize(cross(reference, c));
      const bitangent = cross(c, tangent);
      const reach = radius * (0.5 + 0.5 * c[2]);
      if (Math.abs(dot(point, tangent)) <= reach && Math.abs(dot(point, bitangent)) <= reach * CELL_RATIO && distance < bestDistance) {
        bestDistance = distance;
        best = i;
      }
    }
    return best;
  };

  const activate = index => {
    const item = items[state.assign[index] ?? 0];
    if (location.hash !== item.link) history.pushState(null, '', item.link);
    window.dispatchEvent(new Event('hashchange'));
  };

  const announce = () => {
    const index = state.assign[state.front] ?? 0;
    if (index === state.shown) return;
    state.shown = index;
    const item = items[index];
    root.setAttribute('aria-label', '수상 기록 탐색: ' + item.title + (item.grade ? ', ' + item.grade : '') + '. Enter로 수상 내역 보기');
  };

  const frame = now => {
    raf = 0;
    if (!alive || !visible) return;
    const dt = last ? Math.min(0.05, (now - last) / 1000) : 1 / 60;
    last = now;
    if (atlas.dirty) uploadAtlas();
    state.reveal = Math.min(1, state.reveal + dt / (reduce ? 0.01 : 0.7));
    const minSide = Math.min(state.width, state.height);

    if (drag.active) {
      if (drag.dx || drag.dy) {
        const length = Math.hypot(drag.dx, drag.dy);
        const angle = (length / minSide) * 2.6;
        const axis = normalize([drag.dy, drag.dx, 0]);
        state.orientation = quatNormalize(quatMultiply(quatAxisAngle(axis, angle), state.orientation));
        const blend = 1 - Math.exp(-dt * 30);
        state.axis = normalize(state.axis.map((value, i) => value + (axis[i] - value) * blend));
        state.speed += (angle / dt - state.speed) * blend;
        drag.dx = 0;
        drag.dy = 0;
      } else {
        state.speed *= Math.exp(-dt * 14);
      }
    } else {
      if (state.speed > 0.0005) {
        state.orientation = quatNormalize(quatMultiply(quatAxisAngle(state.axis, state.speed * dt), state.orientation));
        state.speed *= Math.exp(-dt * (6 - 5 * INERTIA));
      } else {
        state.speed = 0;
      }
      const goal = state.target >= 0 ? state.target : nearest();
      const current = rotate(state.orientation, state.tiles[goal]);
      const angle = Math.acos(clamp(dot(current, FRONT), -1, 1));
      const pull = clamp(1 - state.speed / 1.4, 0, 1);
      if (angle > 0.0002 && pull > 0) {
        const axis = cross(current, FRONT);
        const step = angle * (1 - Math.exp(-dt * (state.target >= 0 ? 6 : 8))) * pull;
        if (Math.hypot(axis[0], axis[1], axis[2]) > 1e-6) {
          state.orientation = quatNormalize(quatMultiply(quatAxisAngle(normalize(axis), step), state.orientation));
        }
      } else if (state.target >= 0 && state.speed === 0) {
        state.target = -1;
      }
      state.front = goal;
    }

    const settledAngle = Math.acos(clamp(rotate(state.orientation, state.tiles[state.front])[2], -1, 1));
    state.moving = drag.active || state.speed > 0.08 || settledAngle > 0.01;
    state.settle += ((state.moving ? 0 : 1) - state.settle) * (1 - Math.exp(-dt * (state.moving ? 10 : 3)));
    if (!state.moving) announce();

    const pullAmount = clamp(drag.active ? 1 : state.speed / 2.2, 0, 1);
    const target = restDistance() + PULL_BACK * pullAmount * RADIUS * 1.25 + (1 - state.reveal) * RADIUS * 1.5;
    if (!state.camera) state.camera = target + RADIUS;
    state.camera += (target - state.camera) * (1 - Math.exp(-dt * 4.5));

    render();

    const busy =
      state.moving ||
      Math.abs(target - state.camera) > 0.001 ||
      Math.abs((state.moving ? 0 : 1) - state.settle) > 0.002 ||
      state.reveal < 1 ||
      atlas.dirty;
    if (busy) raf = requestAnimationFrame(frame);
    else last = 0;
  };

  const render = () => {
    const aspect = state.width / state.height;
    const f = 1 / Math.tan(FOV / 2);
    const near = 0.05;
    const far = 50;
    const projection = new Float32Array([
      f / aspect, 0, 0, 0,
      0, f, 0, 0,
      0, 0, (far + near) / (near - far), -1,
      0, 0, (2 * far * near) / (near - far), 0
    ]);
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.enable(gl.DEPTH_TEST);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.useProgram(program);
    const [qx, qy, qz, qw] = state.orientation;
    gl.uniform4f(uniforms.uOrientation, qx, qy, qz, qw);
    gl.uniformMatrix4fv(uniforms.uProjection, false, projection);
    gl.uniform1f(uniforms.uCamera, state.camera);
    gl.uniform1f(uniforms.uRadius, RADIUS);
    gl.uniform1f(uniforms.uTileRadius, tileRadius());
    gl.uniform4f(uniforms.uSpin, state.axis[0], state.axis[1], state.axis[2], reduce ? 0 : state.speed);
    gl.uniform1f(uniforms.uStretch, STRETCH);
    gl.uniform1f(uniforms.uWide, sphereWidth());
    gl.uniform1f(uniforms.uCells, atlas.cells);
    gl.uniform2f(uniforms.uInset, 2 / atlas.cell, 2 / Math.round(atlas.cell * CELL_RATIO));
    gl.uniform1f(uniforms.uDim, DIM * (0.45 + 0.55 * state.settle));
    gl.uniform1f(uniforms.uReveal, state.reveal);
    if (theme === 'light') {
      gl.uniform3f(uniforms.uPlaceholder, 0.9, 0.9, 0.91);
      gl.uniform3f(uniforms.uTone, 1, 1, 1);
    } else {
      gl.uniform3f(uniforms.uPlaceholder, 0.13, 0.12, 0.15);
      gl.uniform3f(uniforms.uTone, 0.04, 0.035, 0.05);
    }
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, atlasTexture);
    gl.bindVertexArray(vao);
    gl.drawElementsInstanced(gl.TRIANGLES, indices.length, gl.UNSIGNED_SHORT, 0, state.tiles.length);
    gl.bindVertexArray(null);
  };

  function wake() {
    if (raf || !alive || !visible) return;
    raf = requestAnimationFrame(frame);
  }

  const onPointerDown = event => {
    if (drag.active || event.isPrimary === false) return;
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    if (event.pointerType !== 'mouse' && event.cancelable) event.preventDefault();
    canvas.setPointerCapture?.(event.pointerId);
    Object.assign(drag, { active: true, id: event.pointerId, x: event.clientX, y: event.clientY, dx: 0, dy: 0, moved: 0, start: performance.now() });
    state.target = -1;
    wake();
  };

  const onPointerMove = event => {
    if (!drag.active || event.pointerId !== drag.id) return;
    if (event.pointerType !== 'mouse' && event.cancelable) event.preventDefault();
    const dx = event.clientX - drag.x;
    const dy = event.clientY - drag.y;
    drag.x = event.clientX;
    drag.y = event.clientY;
    drag.dx += dx;
    drag.dy += dy;
    drag.moved += Math.hypot(dx, dy);
    wake();
  };

  const onPointerUp = event => {
    if (!drag.active || event.pointerId !== drag.id) return;
    drag.active = false;
    if (canvas.hasPointerCapture?.(event.pointerId)) canvas.releasePointerCapture(event.pointerId);
    if (event.type !== 'pointercancel' && drag.moved < 6 && performance.now() - drag.start < 450) {
      const index = pick(event.clientX, event.clientY);
      if (index >= 0 && index === state.front) activate(index);
      else if (index >= 0) goTo(index);
    }
    wake();
  };

  const onLostPointerCapture = event => {
    if (!drag.active || event.pointerId !== drag.id) return;
    drag.active = false;
    wake();
  };

  const onKeyDown = event => {
    const directions = { ArrowRight: [1, 0], ArrowLeft: [-1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] };
    if (directions[event.key]) {
      event.preventDefault();
      goTo(neighbor(state.target >= 0 ? state.target : state.front, directions[event.key]));
    } else if (event.key === 'Enter' && event.target === root) {
      event.preventDefault();
      activate(state.front);
    }
  };

  const resize = () => {
    const dpr = Math.min(window.devicePixelRatio || 1, 1.75);
    state.width = Math.max(1, root.clientWidth);
    state.height = Math.max(1, root.clientHeight);
    canvas.width = Math.round(state.width * dpr);
    canvas.height = Math.round(state.height * dpr);
    if (!raf) render();
    wake();
  };

  canvas.addEventListener('pointerdown', onPointerDown, { passive: false });
  canvas.addEventListener('pointermove', onPointerMove, { passive: false });
  canvas.addEventListener('pointerup', onPointerUp);
  canvas.addEventListener('pointercancel', onPointerUp);
  canvas.addEventListener('lostpointercapture', onLostPointerCapture);
  root.addEventListener('keydown', onKeyDown);
  canvas.addEventListener('webglcontextlost', event => {
    event.preventDefault();
    alive = false;
    cancelAnimationFrame(raf);
    container.hidden = true;
  });

  assignTiles();
  container.hidden = false;
  resize();
  loadAtlas();
  new ResizeObserver(resize).observe(root);

  new IntersectionObserver(entries => {
    visible = entries.some(entry => entry.isIntersecting);
    if (visible) { last = 0; wake(); }
  }).observe(root);
  document.addEventListener('visibilitychange', () => {
    const rect = root.getBoundingClientRect();
    visible = !document.hidden && rect.bottom > 0 && rect.top < innerHeight;
    if (visible) { last = 0; wake(); }
  });

  new MutationObserver(() => {
    theme = currentTheme();
    loadAtlas();
    wake();
  }).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
})();
