/* ═══════════════════════════════════════════════════════════════════
   fluid-hero.js — GPU fluid simulation + image composite
   Raw WebGL2. No three.js, no build step.

   Two textures are cross-faded by the fluid's ink density:
     · ink is fresh  -> the full-colour image
     · ink has faded -> the monochrome image with a chromatic shift
   The fluid is stirred by six orbiting emitters and by the pointer.
   ═══════════════════════════════════════════════════════════════════ */

const SIM_SIZE = 512;
const PRESSURE_ITERATIONS = 10;
const DT = 10.0;
const VISCOSITY = 0.02;

const DISTORTION_AMOUNT = 0.01;
const RGB_SHIFT_AMOUNT = 0.002;
const FLUID_THRESHOLD = 0.02;

/* ─────────────────────────── shaders ─────────────────────────── */

const VERT = `#version 300 es
in vec2 position;
out vec2 vUv;
void main() {
  vUv = position * 0.5 + 0.5;
  gl_Position = vec4(position, 0.0, 1.0);
}`;

const FRAG_ADVECT_VELOCITY = `#version 300 es
precision highp float;
uniform sampler2D uVelocity;
uniform sampler2D uSource;
uniform vec2  uTexSize;
uniform float uDt;
uniform float uViscosity;
in  vec2 vUv;
out vec4 fragColor;
void main() {
  vec2 velocity = texture(uVelocity, vUv).xy;
  vec2 coord = clamp(vUv - velocity * uDt / uTexSize, 0.0, 1.0);
  vec2 newVel = texture(uSource, coord).xy * (1.0 - uViscosity);
  fragColor = vec4(newVel, 0.0, 1.0);
}`;

const FRAG_DIVERGENCE = `#version 300 es
precision highp float;
uniform sampler2D uVelocity;
uniform vec2 uTexSize;
in  vec2 vUv;
out vec4 fragColor;
void main() {
  float left   = texture(uVelocity, vUv + vec2(-1.0 / uTexSize.x, 0.0)).x;
  float right  = texture(uVelocity, vUv + vec2( 1.0 / uTexSize.x, 0.0)).x;
  float bottom = texture(uVelocity, vUv + vec2(0.0, -1.0 / uTexSize.y)).y;
  float top    = texture(uVelocity, vUv + vec2(0.0,  1.0 / uTexSize.y)).y;
  fragColor = vec4((right - left + top - bottom) * 0.5, 0.0, 0.0, 1.0);
}`;

const FRAG_PRESSURE = `#version 300 es
precision highp float;
uniform sampler2D uPressure;
uniform sampler2D uDivergence;
uniform vec2 uTexSize;
in  vec2 vUv;
out vec4 fragColor;
void main() {
  vec2 texel = 1.0 / uTexSize;
  float left   = texture(uPressure, vUv - vec2(texel.x, 0.0)).r;
  float right  = texture(uPressure, vUv + vec2(texel.x, 0.0)).r;
  float bottom = texture(uPressure, vUv - vec2(0.0, texel.y)).r;
  float top    = texture(uPressure, vUv + vec2(0.0, texel.y)).r;
  float div    = texture(uDivergence, vUv).r;
  fragColor = vec4((left + right + bottom + top - div) * 0.25, 0.0, 0.0, 1.0);
}`;

const FRAG_GRADIENT = `#version 300 es
precision highp float;
uniform sampler2D uVelocity;
uniform sampler2D uPressure;
uniform vec2 uTexSize;
in  vec2 vUv;
out vec4 fragColor;
void main() {
  float left   = texture(uPressure, vUv - vec2(1.0 / uTexSize.x, 0.0)).r;
  float right  = texture(uPressure, vUv + vec2(1.0 / uTexSize.x, 0.0)).r;
  float bottom = texture(uPressure, vUv - vec2(0.0, 1.0 / uTexSize.y)).r;
  float top    = texture(uPressure, vUv + vec2(0.0, 1.0 / uTexSize.y)).r;
  vec2  vel    = texture(uVelocity, vUv).xy;
  vel -= vec2((right - left) * 0.5, (top - bottom) * 0.5);
  fragColor = vec4(vel, 0.0, 1.0);
}`;

const FRAG_ADVECT_INK = `#version 300 es
precision highp float;
uniform sampler2D uVelocity;
uniform sampler2D uInk;
uniform vec2  uTexSize;
uniform float uDt;
uniform float uColorFade;
uniform float uAlphaFade;
in  vec2 vUv;
out vec4 fragColor;
void main() {
  vec2 vel   = texture(uVelocity, vUv).xy;
  vec2 coord = clamp(vUv - vel * uDt / uTexSize, 0.0, 1.0);
  vec4 col   = texture(uInk, coord);
  col.rgb *= uColorFade;
  col.a   *= uAlphaFade;
  fragColor = col;
}`;

const FRAG_SPLAT_VELOCITY = `#version 300 es
precision highp float;
uniform sampler2D uVelocity;
uniform vec2  uPoint;
uniform vec2  uAdd;
uniform float uRadius;
uniform float uAspect;
in  vec2 vUv;
out vec4 fragColor;
void main() {
  vec2 vel = texture(uVelocity, vUv).xy;
  vec2 d = vUv - uPoint;
  d.x *= uAspect;
  float dist = length(d);
  if (dist < uRadius) {
    vel += uAdd * (1.0 - dist / uRadius);
  }
  fragColor = vec4(vel, 0.0, 1.0);
}`;

const FRAG_SPLAT_INK = `#version 300 es
precision highp float;
uniform sampler2D uInk;
uniform vec2  uPoint;
uniform vec3  uColor;
uniform float uRadius;
uniform float uAspect;
in  vec2 vUv;
out vec4 fragColor;
void main() {
  vec4 oldColor = texture(uInk, vUv);
  vec2 d = vUv - uPoint;
  d.x *= uAspect;
  float dist = length(d);
  if (dist < uRadius) {
    oldColor = mix(oldColor, vec4(uColor, 1.0), 1.0 - dist / uRadius);
  }
  fragColor = oldColor;
}`;

const FRAG_COMPOSITE = `#version 300 es
precision highp float;
uniform sampler2D u_bgTexture;
uniform sampler2D u_bgTexture02;
uniform sampler2D u_fluidTexture;
uniform vec2  u_resolution;
uniform vec2  u_imageResolution;
uniform float u_distortionAmount;
uniform float u_rgbShiftAmount;
uniform float u_fluidThreshold;
in  vec2 vUv;
out vec4 fragColor;

void main() {
  /* object-fit: cover, done in UV space: the visible window shrinks along
     whichever axis the plate overflows, so nothing is ever sampled outside
     it. COVER_INSET zooms in a touch so the fluid's distortion and the
     chromatic shift below stay inside the plate as well. */
  const float COVER_INSET = 0.97;
  float screenAspect = u_resolution.x / u_resolution.y;
  float imageAspect  = u_imageResolution.x / u_imageResolution.y;
  vec2 scale = vec2(
    min(screenAspect / imageAspect, 1.0),
    min(imageAspect / screenAspect, 1.0)
  ) * COVER_INSET;
  vec2 coverUV = (vUv - 0.5) * scale + 0.5;

  vec4 fluid       = texture(u_fluidTexture, vUv);
  vec2 fluidOffset = (fluid.rg - 0.5) * u_distortionAmount;
  vec2 uv = coverUV + fluidOffset;

  vec4 colorNoShift = texture(u_bgTexture, uv);

  /* resting layer: the monochrome plate, nudged by the shift amount */
  vec2 uvShift = uv + u_rgbShiftAmount;
  vec4 colorShifted = vec4(texture(u_bgTexture02, uvShift).rgb, 1.0);

  float mask = clamp(fluid.a - u_fluidThreshold, 0.0, 1.0);
  fragColor = mix(colorShifted, colorNoShift, mask);
}`;

/* ─────────────────────────── gl helpers ─────────────────────────── */

function compile(gl, type, source) {
  const sh = gl.createShader(type);
  gl.shaderSource(sh, source);
  gl.compileShader(sh);
  if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
    throw new Error(gl.getShaderInfoLog(sh) || "shader compile failed");
  }
  return sh;
}

function createProgram(gl, fragSource) {
  const program = gl.createProgram();
  gl.attachShader(program, compile(gl, gl.VERTEX_SHADER, VERT));
  gl.attachShader(program, compile(gl, gl.FRAGMENT_SHADER, fragSource));
  gl.bindAttribLocation(program, 0, "position");
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    throw new Error(gl.getProgramInfoLog(program) || "program link failed");
  }
  const uniforms = {};
  const count = gl.getProgramParameter(program, gl.ACTIVE_UNIFORMS);
  for (let i = 0; i < count; i++) {
    const name = gl.getActiveUniform(program, i).name;
    uniforms[name] = gl.getUniformLocation(program, name);
  }
  return { program, uniforms };
}

function createFBO(gl, w, h, internalFormat, format, type) {
  const texture = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, texture);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.texImage2D(gl.TEXTURE_2D, 0, internalFormat, w, h, 0, format, type, null);

  const fbo = gl.createFramebuffer();
  gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texture, 0);
  const complete = gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE;
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  if (!complete) throw new Error("framebuffer incomplete");

  return { texture, fbo, width: w, height: h };
}

function createDoubleFBO(gl, w, h, internalFormat, format, type) {
  return {
    read: createFBO(gl, w, h, internalFormat, format, type),
    write: createFBO(gl, w, h, internalFormat, format, type),
    swap() { const t = this.read; this.read = this.write; this.write = t; },
  };
}

function loadTexture(gl, url) {
  const texture = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, texture);
  /* 1px placeholder so the first frames are valid */
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE,
    new Uint8Array([10, 20, 28, 255]));
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  /* mirrored, not clamped: a clamped edge smears into streaks */
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.MIRRORED_REPEAT);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.MIRRORED_REPEAT);

  const image = new Image();
  image.decoding = "async";
  /* the plates may be served from a CDN; without this the upload below
     taints the canvas and texImage2D throws a SecurityError */
  image.crossOrigin = "anonymous";
  const ready = new Promise((resolve) => {
    image.onload = () => {
      gl.bindTexture(gl.TEXTURE_2D, texture);
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image);
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
      resolve({ width: image.naturalWidth, height: image.naturalHeight });
    };
    image.onerror = () => resolve(null);
  });
  image.src = url;
  return { texture, ready };
}

/* ─────────────────────────── the hero ─────────────────────────── */

export function createFluidHero(container, options = {}) {
  const canvas = document.createElement("canvas");
  const gl = canvas.getContext("webgl2", {
    alpha: false,
    antialias: false,
    depth: false,
    stencil: false,
    premultipliedAlpha: false,
    powerPreference: "high-performance",
  });
  if (!gl) return null;
  if (!gl.getExtension("EXT_color_buffer_float")) return null;
  gl.getExtension("OES_texture_float_linear");

  container.appendChild(canvas);

  /* ── programs ── */
  let programs;
  try {
    programs = {
      advectVelocity: createProgram(gl, FRAG_ADVECT_VELOCITY),
      divergence:     createProgram(gl, FRAG_DIVERGENCE),
      pressure:       createProgram(gl, FRAG_PRESSURE),
      gradient:       createProgram(gl, FRAG_GRADIENT),
      advectInk:      createProgram(gl, FRAG_ADVECT_INK),
      splatVelocity:  createProgram(gl, FRAG_SPLAT_VELOCITY),
      splatInk:       createProgram(gl, FRAG_SPLAT_INK),
      composite:      createProgram(gl, FRAG_COMPOSITE),
    };
  } catch (err) {
    canvas.remove();
    return null;
  }

  /* ── fullscreen quad ── */
  const vao = gl.createVertexArray();
  gl.bindVertexArray(vao);
  const buffer = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);

  /* ── simulation targets ── */
  const N = SIM_SIZE;
  let velocity, pressure, divergence, ink;
  try {
    velocity   = createDoubleFBO(gl, N, N, gl.RGBA16F, gl.RGBA, gl.HALF_FLOAT);
    pressure   = createDoubleFBO(gl, N, N, gl.RGBA16F, gl.RGBA, gl.HALF_FLOAT);
    ink        = createDoubleFBO(gl, N, N, gl.RGBA16F, gl.RGBA, gl.HALF_FLOAT);
    divergence = createFBO(gl, N, N, gl.RGBA16F, gl.RGBA, gl.HALF_FLOAT);
  } catch (err) {
    canvas.remove();
    return null;
  }

  /* the ink layer starts opaque: the scene opens fully in colour and
     decays toward the monochrome resting state */
  for (const target of [velocity.read, velocity.write, pressure.read, pressure.write, divergence]) {
    gl.bindFramebuffer(gl.FRAMEBUFFER, target.fbo);
    gl.clearColor(0, 0, 0, 1);
    gl.clear(gl.COLOR_BUFFER_BIT);
  }
  for (const target of [ink.read, ink.write]) {
    gl.bindFramebuffer(gl.FRAMEBUFFER, target.fbo);
    gl.clearColor(0, 0, 0, 1);
    gl.clear(gl.COLOR_BUFFER_BIT);
  }
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);

  /* ── textures ──
     The portrait plate for a portrait hero, the landscape plate otherwise.
     Chosen by the hero's own shape rather than the viewport width, so a
     portrait tablet gets the plate that fits it, and re-chosen whenever the
     shape flips (rotation, window resize). The old plate stays on screen
     until the new one has loaded. */
  const plates = {
    portrait:  { color: options.colorSrcMobile, mono: options.monoSrcMobile, size: [1356, 2048] },
    landscape: { color: options.colorSrc,       mono: options.monoSrc,       size: [2048, 1365] },
  };
  const loaded = {};
  const plateFor = () =>
    (container.clientWidth < container.clientHeight ? "portrait" : "landscape");
  function loadPlate(key) {
    if (!loaded[key]) {
      const color = loadTexture(gl, plates[key].color);
      const mono  = loadTexture(gl, plates[key].mono);
      loaded[key] = { color, mono, size: plates[key].size,
                      ready: Promise.all([color.ready, mono.ready]) };
    }
    return loaded[key];
  }
  let plateKey = plateFor();
  let plate = loadPlate(plateKey);
  const ready = plate.ready;
  function syncPlate() {
    const key = plateFor();
    if (key === plateKey) return;
    plateKey = key;
    const next = loadPlate(key);
    next.ready.then(() => { if (plateKey === key) plate = next; });
  }

  /* ── emitters ── */
  const emitters = [];
  for (let i = 0; i < 6; i++) {
    emitters.push({
      angle: Math.random() * Math.PI * 2,
      radius: Math.random() * 0.6,
      speed: Math.random() * 0.45 + 0.05,
      size: 0.6,
      prevX: 0,
      prevY: 0,
      seeded: false,
    });
  }

  /* ── drawing ── */
  let simAspect = 1; /* the sim grid is square, so splats stay round */

  function blit(target) {
    if (target) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, target.fbo);
      gl.viewport(0, 0, target.width, target.height);
    } else {
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.viewport(0, 0, canvas.width, canvas.height);
    }
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  function bind(tex, unit) {
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_2D, tex);
    return unit;
  }

  function addVelocity(x, y, dx, dy, radius = 0.03) {
    const { program, uniforms } = programs.splatVelocity;
    gl.useProgram(program);
    gl.uniform1i(uniforms.uVelocity, bind(velocity.read.texture, 0));
    gl.uniform2f(uniforms.uPoint, x, y);
    gl.uniform2f(uniforms.uAdd, dx, dy);
    gl.uniform1f(uniforms.uRadius, radius);
    gl.uniform1f(uniforms.uAspect, simAspect);
    blit(velocity.write);
    velocity.swap();
  }

  function addInk(x, y, r, g, b, radius = 0.04) {
    const { program, uniforms } = programs.splatInk;
    gl.useProgram(program);
    gl.uniform1i(uniforms.uInk, bind(ink.read.texture, 0));
    gl.uniform2f(uniforms.uPoint, x, y);
    gl.uniform3f(uniforms.uColor, r, g, b);
    gl.uniform1f(uniforms.uRadius, radius);
    gl.uniform1f(uniforms.uAspect, simAspect);
    blit(ink.write);
    ink.swap();
  }

  function step() {
    /* advect velocity */
    {
      const { program, uniforms } = programs.advectVelocity;
      gl.useProgram(program);
      gl.uniform1i(uniforms.uVelocity, bind(velocity.read.texture, 0));
      gl.uniform1i(uniforms.uSource, bind(velocity.read.texture, 0));
      gl.uniform2f(uniforms.uTexSize, N, N);
      gl.uniform1f(uniforms.uDt, DT);
      gl.uniform1f(uniforms.uViscosity, VISCOSITY);
      blit(velocity.write);
      velocity.swap();
    }
    /* divergence */
    {
      const { program, uniforms } = programs.divergence;
      gl.useProgram(program);
      gl.uniform1i(uniforms.uVelocity, bind(velocity.read.texture, 0));
      gl.uniform2f(uniforms.uTexSize, N, N);
      blit(divergence);
    }
    /* pressure (Jacobi) */
    {
      const { program, uniforms } = programs.pressure;
      gl.useProgram(program);
      gl.uniform2f(uniforms.uTexSize, N, N);
      gl.uniform1i(uniforms.uDivergence, bind(divergence.texture, 1));
      for (let i = 0; i < PRESSURE_ITERATIONS; i++) {
        gl.uniform1i(uniforms.uPressure, bind(pressure.read.texture, 0));
        blit(pressure.write);
        pressure.swap();
      }
    }
    /* subtract gradient */
    {
      const { program, uniforms } = programs.gradient;
      gl.useProgram(program);
      gl.uniform1i(uniforms.uVelocity, bind(velocity.read.texture, 0));
      gl.uniform1i(uniforms.uPressure, bind(pressure.read.texture, 1));
      gl.uniform2f(uniforms.uTexSize, N, N);
      blit(velocity.write);
      velocity.swap();
    }
    /* advect ink */
    {
      const { program, uniforms } = programs.advectInk;
      gl.useProgram(program);
      gl.uniform1i(uniforms.uVelocity, bind(velocity.read.texture, 0));
      gl.uniform1i(uniforms.uInk, bind(ink.read.texture, 1));
      gl.uniform2f(uniforms.uTexSize, N, N);
      gl.uniform1f(uniforms.uDt, DT);
      gl.uniform1f(uniforms.uColorFade, 0.98);
      gl.uniform1f(uniforms.uAlphaFade, 0.99);
      blit(ink.write);
      ink.swap();
    }
  }

  function composite() {
    const { program, uniforms } = programs.composite;
    gl.useProgram(program);
    gl.uniform1i(uniforms.u_bgTexture, bind(plate.color.texture, 0));
    gl.uniform1i(uniforms.u_bgTexture02, bind(plate.mono.texture, 1));
    gl.uniform1i(uniforms.u_fluidTexture, bind(ink.read.texture, 2));
    gl.uniform2f(uniforms.u_resolution, canvas.width, canvas.height);
    gl.uniform2f(uniforms.u_imageResolution, plate.size[0], plate.size[1]);
    gl.uniform1f(uniforms.u_distortionAmount, DISTORTION_AMOUNT);
    gl.uniform1f(uniforms.u_rgbShiftAmount, RGB_SHIFT_AMOUNT);
    gl.uniform1f(uniforms.u_fluidThreshold, FLUID_THRESHOLD);
    blit(null);
  }

  /* ── pointer ── */
  const pointer = { active: false, x: 0, y: 0, dx: 0, dy: 0 };
  const isTouch = window.matchMedia("(hover: none)").matches;

  function onPointerMove(event) {
    const rect = container.getBoundingClientRect();
    if (event.clientY < rect.top || event.clientY > rect.bottom ||
        event.clientX < rect.left || event.clientX > rect.right) return;
    const x = (event.clientX - rect.left) / rect.width;
    const y = 1 - (event.clientY - rect.top) / rect.height;
    const dx = (event.movementX || 0) / rect.width * 10;
    const dy = -(event.movementY || 0) / rect.height * 10;
    pointer.active = true;
    pointer.x = x; pointer.y = y;
    pointer.dx = dx; pointer.dy = dy;
  }
  if (!isTouch) window.addEventListener("pointermove", onPointerMove, { passive: true });

  /* ── loop ── */
  let dpr = 1;
  function resize() {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.max(1, Math.round(container.clientWidth * dpr));
    const h = Math.max(1, Math.round(container.clientHeight * dpr));
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }
    syncPlate();
  }
  resize();

  let last = performance.now();
  let running = false;
  let rafId = 0;

  function frame(now) {
    rafId = requestAnimationFrame(frame);
    const delta = Math.min((now - last) / 1000, 1 / 20);
    last = now;

    /* orbiting emitters keep the fluid alive without input */
    for (const e of emitters) {
      e.angle += e.speed * delta;
      const x = 0.5 + e.radius * Math.cos(e.angle);
      const y = 0.5 + e.radius * Math.sin(e.angle);
      if (e.seeded) {
        addVelocity(x, y, (x - e.prevX) * 1, (y - e.prevY) * 120);
        addInk(x, y, e.size, 0.8, 0.8);
      }
      e.prevX = x; e.prevY = y; e.seeded = true;
    }

    if (pointer.active) {
      addVelocity(pointer.x, pointer.y, pointer.dx, pointer.dy);
      addInk(pointer.x, pointer.y, 10, 1, 1);
      pointer.active = false;
    }

    step();
    composite();
  }

  function start() {
    if (running) return;
    running = true;
    last = performance.now();
    rafId = requestAnimationFrame(frame);
  }
  function stop() {
    running = false;
    cancelAnimationFrame(rafId);
  }

  /* pause when off-screen or backgrounded */
  let onScreen = true;
  const sync = () => (onScreen && !document.hidden ? start() : stop());

  const io = new IntersectionObserver((entries) => {
    onScreen = entries[0].isIntersecting;
    sync();
  }, { threshold: 0 });
  io.observe(container);

  document.addEventListener("visibilitychange", sync);

  window.addEventListener("resize", resize, { passive: true });

  /* tear everything down and hand the WebGL context back: a page only gets a
     handful, and an editor that re-runs this script would otherwise leak one
     per run until the browser starts killing the oldest */
  function destroy() {
    stop();
    io.disconnect();
    document.removeEventListener("visibilitychange", sync);
    window.removeEventListener("resize", resize);
    window.removeEventListener("pointermove", onPointerMove);
    const lose = gl.getExtension("WEBGL_lose_context");
    if (lose) lose.loseContext();
    canvas.remove();
  }

  return { canvas, resize, start, stop, ready, destroy };
}
