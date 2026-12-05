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

function createFluidHero(container, options = {}) {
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


/* ═══════════════════════════════════════════════════════════════════
   main.js — loader curtain, headline reveal, smooth scroll, parallax
   Vanilla ES modules. No animation library.
   ═══════════════════════════════════════════════════════════════════ */


const root = document.documentElement;
const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const isTouch = window.matchMedia("(hover: none)").matches;

/* ───────────────────────── tiny tween engine ─────────────────────────
   Enough to express the reference's GSAP timeline: absolute start times,
   per-item stagger, power4 easings.                                     */

const ease = {
  outQuart: (t) => 1 - Math.pow(1 - t, 4),
  inOutQuart: (t) => (t < 0.5 ? 8 * t * t * t * t : 1 - Math.pow(-2 * t + 2, 4) / 2),
  inOutQuad: (t) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2),
};

const tweens = [];
let ticking = false;

function tick(now) {
  let alive = false;
  for (let i = tweens.length - 1; i >= 0; i--) {
    const tw = tweens[i];
    const t = (now - tw.start) / tw.duration;
    if (t < 0) { alive = true; continue; }
    if (t >= 1) {
      tw.onUpdate(1);
      tweens.splice(i, 1);
      tw.onComplete && tw.onComplete();
      continue;
    }
    tw.onUpdate(tw.ease(t));
    alive = true;
  }
  ticking = alive;
  if (alive) requestAnimationFrame(tick);
}

function tween({ delay = 0, duration, ease: easing = ease.outQuart, onUpdate, onComplete }) {
  tweens.push({ start: performance.now() + delay, duration, ease: easing, onUpdate, onComplete });
  if (!ticking) { ticking = true; requestAnimationFrame(tick); }
}

/* GSAP's `from: "center"` stagger: delay grows with distance from the middle */
function centerStagger(index, total, each) {
  return Math.abs(index - (total - 1) / 2) * each;
}

/* ═══════════════════════ 1. loader — "sounding" ═══════════════════════
   The screen is the sea surface, split at a waterline.
     0     instrumentation labels settle into the four corners
     120   the waterline draws itself out from the centre
     320   VELA surfaces from under the line, glyph by glyph
     420   the gauge runs the line while the depth counts to 090 m
     2200  the wordmark sinks back under
     2700  the surface parts, bottom half first
*/

const T_META = 0;
const T_RULE = 120;
const T_MARK = 320;
const T_GAUGE = 420;
const T_SINK = 2200;
const T_META_OUT = 2250;
const T_SPLIT = 2700;
const DEPTH_TARGET = 90;

function buildLoader() {
  const loading = document.getElementById("loading");
  if (!loading) return { done: Promise.resolve(), curtainLift: 0 };

  if (reduceMotion) {
    loading.remove();
    return { done: Promise.resolve(), curtainLift: 0 };
  }

  const mark = loading.querySelector("[data-loading-mark]");
  const glyphs = [...mark.textContent.trim()].map((ch) => {
    const span = document.createElement("span");
    span.textContent = ch;
    span.style.transform = "translateY(100%)";
    return span;
  });
  mark.textContent = "";
  glyphs.forEach((g) => mark.appendChild(g));

  const rules = [...loading.querySelectorAll("[data-loading-rule]")];
  const metas = [...loading.querySelectorAll("[data-loading-meta]")];
  const gauge = loading.querySelector("[data-loading-gauge]");
  const depth = loading.querySelector("[data-loading-depth]");
  const rise = loading.querySelector("[data-loading-rise]");
  const top = loading.querySelector("[data-loading-top]");
  const bottom = loading.querySelector("[data-loading-bottom]");

  /* 1 — the corner instrumentation settles in */
  metas.forEach((el, i) => tween({
    delay: T_META + i * 60,
    duration: 700,
    ease: ease.outQuart,
    onUpdate: (p) => {
      el.style.opacity = p;
      el.style.transform = `translateY(${(8 * (1 - p)).toFixed(2)}px)`;
    },
  }));

  /* 2 — the waterline draws out from the centre in both halves */
  rules.forEach((el) => tween({
    delay: T_RULE,
    duration: 1000,
    ease: ease.inOutQuart,
    onUpdate: (p) => { el.style.transform = `scaleX(${p})`; },
  }));

  /* 3 — the wordmark surfaces, the read-out with it */
  const surfacing = [...glyphs, rise];
  surfacing.forEach((g, i) => tween({
    delay: T_MARK + i * 40,
    duration: 1300,
    ease: ease.outQuart,
    onUpdate: (p) => { g.style.transform = `translateY(${100 * (1 - p)}%)`; },
  }));

  /* 4 — the sounding: gauge and depth read-out run together */
  tween({
    delay: T_GAUGE,
    duration: 1700,
    ease: ease.inOutQuad,
    onUpdate: (p) => {
      gauge.style.transform = `scaleX(${p})`;
      depth.textContent = String(Math.round(p * DEPTH_TARGET)).padStart(3, "0");
    },
  });

  /* 5 — the wordmark goes back under, the instrumentation fades */
  surfacing.forEach((g, i) => tween({
    delay: T_SINK + i * 30,
    duration: 850,
    ease: ease.inOutQuart,
    onUpdate: (p) => { g.style.transform = `translateY(${100 * p}%)`; },
  }));
  metas.forEach((el) => tween({
    delay: T_META_OUT,
    duration: 450,
    ease: ease.inOutQuart,
    onUpdate: (p) => { el.style.opacity = 1 - p; },
  }));

  /* 6 — the surface parts; the water falls a beat before the sky lifts */
  let lastEnd = 0;
  [[bottom, 100, 0], [top, -100, 80]].forEach(([panel, to, offset]) => {
    const delay = T_SPLIT + offset;
    lastEnd = Math.max(lastEnd, delay + 1300);
    tween({
      delay,
      duration: 1300,
      ease: ease.inOutQuart,
      onUpdate: (p) => { panel.style.transform = `translate3d(0, ${(to * p).toFixed(2)}%, 0)`; },
    });
  });

  const done = new Promise((resolve) => {
    setTimeout(() => { loading.classList.add("is-done"); resolve(); }, lastEnd + 40);
  });

  return { done, curtainLift: T_SPLIT };
}

/* ═══════════════════════ 2. headline reveal ═══════════════════════
   Every glyph gets its own overflow mask; alternating glyphs enter
   from opposite directions, 20ms apart, power4.out over 1.6s.       */

function splitTitle(el) {
  const text = el.dataset.pageTitle || el.textContent;
  el.textContent = "";
  const shows = [];
  [...text].forEach((ch) => {
    const hide = document.createElement("span");
    hide.className = ch === " " ? "hide u-space" : "hide";
    const show = document.createElement("span");
    show.className = "show";
    show.textContent = ch === " " ? "" : ch;
    hide.appendChild(show);
    el.appendChild(hide);
    shows.push(show);
  });
  return shows;
}

function buildTitle() {
  const targets = [...document.querySelectorAll("[data-page-title]")];
  const groups = targets.map(splitTitle);

  /* mirror the CSS rule: every second mask enters from below */
  groups.forEach((shows) => {
    shows.forEach((show, i) => {
      show.dataset.from = (shows.length - i) % 2 === 0 ? "100" : "-100";
      show.style.transform = `translateY(${show.dataset.from}%)`;
    });
  });

  return (startDelay) => {
    if (reduceMotion) {
      groups.flat().forEach((s) => { s.style.transform = "translateY(0%)"; });
      return;
    }
    groups.forEach((shows) => {
      shows.forEach((show, i) => {
        const from = Number(show.dataset.from);
        tween({
          delay: startDelay + i * 20,
          duration: 1600,
          ease: ease.outQuart,
          onUpdate: (p) => { show.style.transform = `translateY(${from * (1 - p)}%)`; },
          onComplete: () => { show.style.willChange = "auto"; },
        });
      });
    });
  };
}

/* ═══════════════════════ 3. navbar ═══════════════════════
   The bar settles in after the curtain parts, and owns the mobile panel.   */

function buildNavbar() {
  const bar = document.querySelector("[data-nav-reveal]");
  const toggle = document.querySelector("[data-nav-toggle]");
  const panel = document.querySelector("[data-nav-panel]");
  const close = document.querySelector("[data-nav-close]");

  /* — mobile panel — */
  if (toggle && panel) {
    let open = false;
    let lastFocus = null;

    /* the page scrolls through a transformed wrapper, so locking `overflow`
       would fight the virtual scroll; swallow the scroll gestures instead */
    const swallow = (event) => event.preventDefault();

    const setOpen = (next) => {
      if (next === open) return;
      open = next;
      toggle.setAttribute("aria-expanded", String(open));

      if (open) {
        lastFocus = document.activeElement;
        panel.hidden = false;
        requestAnimationFrame(() => panel.classList.add("is-open"));
        window.addEventListener("wheel", swallow, { passive: false });
        window.addEventListener("touchmove", swallow, { passive: false });
        (close || panel).focus({ preventScroll: true });
      } else {
        panel.classList.remove("is-open");
        window.removeEventListener("wheel", swallow);
        window.removeEventListener("touchmove", swallow);
        const hide = () => { panel.hidden = true; };
        panel.addEventListener("transitionend", hide, { once: true });
        setTimeout(hide, 500); /* in case the transition never fires */
        lastFocus && lastFocus.focus({ preventScroll: true });
      }
    };

    toggle.addEventListener("click", () => setOpen(true));
    close && close.addEventListener("click", () => setOpen(false));
    panel.addEventListener("click", (e) => {
      if (e.target.closest("a")) setOpen(false);
    });
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape") setOpen(false);
    });
    /* the panel only exists below the breakpoint */
    window.matchMedia("(min-width: 901px)").addEventListener("change", (e) => {
      if (e.matches) setOpen(false);
    });
  }

  /* — reveal — */
  if (!bar) return () => {};
  bar.style.opacity = "0";
  bar.style.transform = "translateY(-10px)";

  return (startDelay) => {
    if (reduceMotion) {
      bar.style.opacity = "";
      bar.style.transform = "";
      return;
    }
    tween({
      delay: startDelay,
      duration: 1100,
      ease: ease.outQuart,
      onUpdate: (p) => {
        bar.style.opacity = p;
        bar.style.transform = `translateY(${(-10 * (1 - p)).toFixed(2)}px)`;
      },
      onComplete: () => { bar.style.opacity = ""; bar.style.transform = ""; },
    });
  };
}

/* ═══════════════════════ 4. scroll reveals ═══════════════════════
   Fade up 20px as each element crosses into view, once. Siblings that come
   into view together are staggered so a row of cards reads left-to-right.  */

function initReveals() {
  const targets = [...document.querySelectorAll("[data-reveal]")];
  if (!targets.length) return;

  if (reduceMotion || !("IntersectionObserver" in window)) {
    targets.forEach((el) => el.classList.add("is-revealed"));
    return;
  }

  let batch = [];
  let flush = 0;

  const play = (el, delay) => tween({
    delay,
    duration: 900,
    ease: ease.outQuart,
    onUpdate: (p) => {
      el.style.opacity = p;
      el.style.transform = `translateY(${(20 * (1 - p)).toFixed(2)}px)`;
    },
    /* the resting CSS state for [data-reveal] is *hidden*, so hand off to a
       revealed class before clearing the inline styles */
    onComplete: () => {
      el.classList.add("is-revealed");
      el.style.opacity = "";
      el.style.transform = "";
    },
  });

  const io = new IntersectionObserver((entries) => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      io.unobserve(entry.target);
      batch.push(entry.target);
    }
    if (!batch.length) return;
    clearTimeout(flush);
    flush = setTimeout(() => {
      batch.forEach((el, i) => play(el, i * 110));
      batch = [];
    }, 40);
  }, { rootMargin: "0px 0px -12% 0px", threshold: 0.15 });

  targets.forEach((el) => io.observe(el));
}

/* — the statement's words are subdued until the scroll passes them, then
     turn to ink one at a time — */

function initWordHighlight() {
  const leads = [...document.querySelectorAll("[data-word-highlight]")];
  if (!leads.length) return;

  for (const lead of leads) {
    const source = lead.textContent.replace(/\s+/g, " ").trim();
    lead.textContent = "";
    const words = source.split(" ").map((word, i, arr) => {
      const w = document.createElement("span");
      w.className = "w";
      w.textContent = i < arr.length - 1 ? word + " " : word;
      lead.appendChild(w);
      return w;
    });

    if (reduceMotion) {
      words.forEach((w) => w.classList.add("is-lit"));
      continue;
    }

    let lit = -1;
    const update = () => {
      const r = lead.getBoundingClientRect();
      /* 0 while the paragraph still sits low in the viewport, 1 once it has
         risen past the upper third — so the words light as you scroll it up */
      const from = window.innerHeight * 0.85;
      const to = window.innerHeight * 0.3;
      const p = (from - r.top) / Math.max(1, from - to + r.height);
      const n = Math.round(Math.min(Math.max(p, 0), 1) * words.length);
      if (n === lit) return;
      lit = n;
      words.forEach((w, i) => w.classList.toggle("is-lit", i < n));
    };

    let running = false;
    let rafId = 0;
    const loop = () => { rafId = requestAnimationFrame(loop); update(); };
    new IntersectionObserver((entries) => {
      if (entries[0].isIntersecting) {
        if (!running) { running = true; rafId = requestAnimationFrame(loop); }
      } else {
        running = false;
        cancelAnimationFrame(rafId);
      }
    }, { rootMargin: "20% 0px" }).observe(lead);
    update();
  }
}

/* — the CTA heading arrives oversized and settles to its real size —
     Taken from the reference, where the wrapper runs scale(2) down to 1 as
     the section comes up the screen. */

function initCtaTitle() {
  const el = document.querySelector("[data-cta-scale]");
  if (!el) return;
  const sec = el.closest(".p-cta");
  if (!sec) return;

  if (reduceMotion) { el.style.transform = "none"; return; }

  let painted = null;
  const update = () => {
    const top = sec.getBoundingClientRect().top;
    /* 0 with the section's top at the bottom of the viewport,
       1 once it has risen a fifth of a screen past the top */
    const from = window.innerHeight;
    const to = -window.innerHeight * 0.2;
    const p = Math.min(Math.max((from - top) / (from - to), 0), 1);
    const scale = 2 - p;
    if (painted !== null && Math.abs(scale - painted) < 0.002) return;
    painted = scale;
    el.style.transform = `scale(${scale.toFixed(4)})`;
  };
  update();

  let running = false, rafId = 0;
  const loop = () => { rafId = requestAnimationFrame(loop); update(); };
  new IntersectionObserver((entries) => {
    if (entries[0].isIntersecting) {
      if (!running) { running = true; rafId = requestAnimationFrame(loop); }
    } else {
      running = false;
      cancelAnimationFrame(rafId);
    }
  }, { rootMargin: "30% 0px" }).observe(sec);
}

/* — testimonials: the heading is held at the middle of the viewport while the
     column of voices scrolls past it, each line printing in character by
     character between the moment its top crosses the centre and the moment
     its bottom does — the range the reference uses verbatim.  A hairline runs
     down the split with a star pinned to the centre. — */

function initQuotes() {
  const sec = document.querySelector("[data-quotes]");
  if (!sec) return;
  const aside = sec.querySelector("[data-quotes-aside]");
  const line = sec.querySelector("[data-spine-line]");
  const star = sec.querySelector("[data-spine-star]");
  const prints = [...sec.querySelectorAll("[data-print], [data-print-icons]")];
  if (!aside || !prints.length) return;

  /* a run is whatever prints one unit at a time: the stars of a rating, or
     one span per character of a line — the latter kept inside a per-word
     wrapper so a half-printed word never breaks across a line */
  const runs = prints.map((el) => {
    if (el.hasAttribute("data-print-icons")) {
      return { el, chars: [...el.children], lit: 0 };
    }
    const chars = [];
    const parts = el.textContent.split(/(\s+)/);
    el.textContent = "";
    for (const part of parts) {
      if (!part) continue;
      if (/^\s+$/.test(part)) { el.appendChild(document.createTextNode(part)); continue; }
      const word = document.createElement("span");
      word.setAttribute("data-print-word", "");
      for (const ch of part) {
        const c = document.createElement("span");
        c.textContent = ch;
        word.appendChild(c);
        chars.push(c);
      }
      el.appendChild(word);
    }
    return { el, chars, lit: 0 };
  });

  if (reduceMotion) {
    for (const run of runs) {
      for (const c of run.chars) c.classList.add("is-lit");
      run.lit = run.chars.length;
    }
  }

  const easeOut = (t) => 1 - Math.pow(1 - t, 3);
  const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);

  /* the heading is only held at the centre while it has a column of its own;
     stacked on one column it would ride down over the voices */
  const split = window.matchMedia("(min-width: 768px)");

  let asideTy = 0, starTy = 0, spine = -1;

  function update() {
    const r = sec.getBoundingClientRect();
    const mid = window.innerHeight / 2;

    /* the hairline and its star grow in once the section owns the centre of
       the screen and retract as it hands it back */
    const s = Math.min(
      clamp01((mid - r.top) / mid),
      clamp01((r.bottom - mid) / mid)
    );
    const eased = easeOut(s);
    if (Math.abs(eased - spine) > 0.002) {
      spine = eased;
      if (line) line.style.transform = `scaleY(${eased.toFixed(3)})`;
      if (star) {
        star.style.transform =
          `translateY(${starTy.toFixed(1)}px) scale(${eased.toFixed(3)})`;
      }
    }

    /* hold the heading — and the star — at the middle of the viewport for as
       long as the section still has room for them */
    const pin = (el, ty, height) => {
      const base = el.getBoundingClientRect().top - ty;         // untransformed
      const room = r.height - (base - r.top) - height;
      return Math.min(Math.max(mid - height / 2 - base, 0), Math.max(room, 0));
    };

    const nextAside = split.matches ? pin(aside, asideTy, aside.offsetHeight) : 0;
    if (Math.abs(nextAside - asideTy) > 0.5) {
      asideTy = nextAside;
      aside.style.transform = asideTy
        ? `translateY(${asideTy.toFixed(1)}px)`
        : "";
    }
    if (star) {
      const sh = star.offsetHeight;
      const nextStar = pin(star, starTy, sh);
      if (Math.abs(nextStar - starTy) > 0.5) {
        starTy = nextStar;
        star.style.transform =
          `translateY(${starTy.toFixed(1)}px) scale(${spine.toFixed(3)})`;
      }
    }

    /* the print head: a line is dim above the centre, lit below it */
    for (const run of runs) {
      const b = run.el.getBoundingClientRect();
      if (b.height === 0) continue;
      /* a one-line row is too short to print over its own height alone —
         a floor keeps the star rating and the attribution legible */
      const p = clamp01((mid - b.top) / Math.max(b.height, 44));
      const want = Math.round(p * run.chars.length);
      if (want === run.lit) continue;
      if (want > run.lit) {
        for (let i = run.lit; i < want; i++) run.chars[i].classList.add("is-lit");
      } else {
        for (let i = run.lit - 1; i >= want; i--) run.chars[i].classList.remove("is-lit");
      }
      run.lit = want;
    }
  }

  update();
  if (reduceMotion) return;

  let running = false, rafId = 0;
  const loop = () => { rafId = requestAnimationFrame(loop); update(); };
  new IntersectionObserver((entries) => {
    if (entries[0].isIntersecting) {
      if (!running) { running = true; rafId = requestAnimationFrame(loop); }
    } else {
      running = false;
      cancelAnimationFrame(rafId);
    }
  }, { rootMargin: "20% 0px" }).observe(sec);

  window.addEventListener("resize", update, { passive: true });
  split.addEventListener("change", update);
}

/* — FAQ accordion: one open at a time, height animated by the panel's own
     content rather than a hard-coded max-height — */

function initFaq() {
  const items = [...document.querySelectorAll(".c-faq__item")];
  if (!items.length) return;

  const rows = items.map((item) => ({
    trigger: item.querySelector(".c-faq__trigger"),
    panel: item.querySelector(".c-faq__panel"),
  })).filter((r) => r.trigger && r.panel);

  const setOpen = (row, open) => {
    row.trigger.setAttribute("aria-expanded", String(open));
    row.panel.classList.toggle("is-open", open);
  };

  rows.forEach((row) => {
    setOpen(row, false);
    row.trigger.addEventListener("click", () => {
      const willOpen = row.trigger.getAttribute("aria-expanded") !== "true";
      rows.forEach((other) => setOpen(other, other === row && willOpen));
    });
  });
}

/* — the CTA's background loop: never plays for reduced motion, and only
     while it is actually on screen — */

function initCtaVideo() {
  const video = document.querySelector("[data-cta-video]");
  if (!video) return;

  if (reduceMotion) {
    video.removeAttribute("autoplay");
    video.pause();
    return;   /* the poster frame stands in */
  }

  const io = new IntersectionObserver((entries) => {
    if (entries[0].isIntersecting) {
      /* a rejected play() is not an error worth surfacing — some browsers
         refuse until the page has been interacted with */
      const p = video.play();
      if (p && typeof p.catch === "function") p.catch(() => {});
    } else {
      video.pause();
    }
  }, { rootMargin: "200px 0px" });
  io.observe(video);
}

/* — the metric staircase collapses as the row scrolls past —

   Each pair starts lifted to its rung and falls until it is caught on a line
   across the middle of the viewport, so they land on a shared baseline one at
   a time, tallest first. Fitted from the reference:

     offset_i = min(70 + i·151.25,  rowBottom − viewportMiddle)   floored at 60

   which reproduces every frame sampled off it.                              */

const METRIC = { floor: 60, start: 70, step: 151.25, catch: 0.5, clear: 48 };

function initMetrics() {
  const row = document.querySelector("[data-metrics]");
  if (!row) return;
  const pairs = [...row.querySelectorAll("[data-metric]")];
  if (!pairs.length) return;

  const stacked = () => window.matchMedia("(max-width: 767px)").matches;
  let painted = null;

  /* The fitted step is in px while the statement above is set in rem, which
     tracks the viewport. On narrower screens the top rung would climb into
     the statement, so the step shrinks to the room actually there, keeping
     METRIC.clear px under the statement. Where it fits, the step is the
     reference's own. */
  const lead = row.closest(".p-statement")?.querySelector("[data-word-highlight]");
  const lifts = pairs.map(() => 0);
  let starts = [];
  let topRung = 0;
  function fit() {
    let step = METRIC.step;
    if (lead) {
      const leadBottom = lead.getBoundingClientRect().bottom;
      for (let i = 1; i < pairs.length; i++) {
        const home = pairs[i].getBoundingClientRect().top + lifts[i]; /* untransformed */
        const room = home - leadBottom - METRIC.clear - (METRIC.start - METRIC.floor);
        step = Math.min(step, room / i);
      }
    }
    step = Math.max(step, 0);
    starts = pairs.map((_, i) => METRIC.start + i * step);
    topRung = starts[starts.length - 1];
  }
  fit();

  function update() {
    if (reduceMotion || stacked()) {
      if (painted !== "flat") {
        pairs.forEach((el, i) => { el.style.transform = ""; lifts[i] = 0; });
        painted = "flat";
      }
      return;
    }
    const r = row.getBoundingClientRect();
    const line = window.innerHeight * METRIC.catch;
    const ceiling = Math.min(Math.max(r.bottom - line, METRIC.floor), topRung);
    if (painted !== null && painted !== "flat" && Math.abs(ceiling - painted) < 0.5) return;
    painted = ceiling;

    for (let i = 0; i < pairs.length; i++) {
      const lift = Math.min(starts[i], ceiling) - METRIC.floor;
      lifts[i] = lift;
      pairs[i].style.transform = `translate3d(0, ${-lift.toFixed(1)}px, 0)`;
    }
  }

  update();
  if (reduceMotion) return;

  let running = false;
  let rafId = 0;
  const loop = () => { rafId = requestAnimationFrame(loop); update(); };
  const start = () => { if (!running) { running = true; rafId = requestAnimationFrame(loop); } };
  const stop = () => { running = false; cancelAnimationFrame(rafId); };

  let onScreen = false;
  const sync = () => (onScreen && !document.hidden ? start() : stop());
  new IntersectionObserver((entries) => {
    onScreen = entries[0].isIntersecting;
    sync();
  }, { rootMargin: "100px 0px" }).observe(row);
  document.addEventListener("visibilitychange", sync);
  const refit = () => { fit(); painted = null; update(); };
  window.addEventListener("resize", refit, { passive: true });
  /* the statement's height is only final once its webfont has arrived */
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(refit);
}

/* ═══════════════════════ 5. gallery ring ═══════════════════════
   Nine frames on a tilted ellipse, turned by the scroll position: the ring
   makes one full revolution over the section's travel through the viewport,
   so every frame comes to the front exactly once on the way past.

   Geometry is the reference's, recovered by fitting its live transforms:
     x = Rx·sinθ,  y = Ry·cosθ,  d = (cosθ+1)/2
     scale = 0.8 + 0.2·d,  z-index = round(100·d)
*/

const RING = {
  radiusX: 508,
  radiusY: 237,
  scaleMin: 0.8,
  scaleRange: 0.2,
  turns: 1,          /* revolutions across the section's full travel */
  dragPerPx: 0.0032, /* radians of ring per pixel dragged */
  friction: 0.94,    /* inertia decay, per 60fps frame */
};

function initGallery() {
  const stage = document.querySelector("[data-gallery]");
  const ring = document.querySelector("[data-gallery-ring]");
  if (!stage || !ring) return;

  const frames = [...ring.querySelectorAll("[data-frame]")];
  if (!frames.length) return;

  const step = (Math.PI * 2) / frames.length;
  let scrollAngle = 0;
  let dragAngle = 0;
  let velocity = 0;
  let dragging = false;
  let pointerId = null;
  let lastX = 0;
  let painted = null;

  /* the ring is laid out in px, so shrink it to fit the stage — by width, and
     now also by height, since the section is a viewport tall and the space
     left over after the padding varies with the screen */
  let scaleFactor = 1;
  const measure = () => {
    /* offsetWidth/Height, not the rect: the frames carry a scale transform.
       The ring's full width is both radii plus one card, so fit the radii to
       what is left once a card is taken off; the cards do not shrink with
       the ring, and on a phone a fixed 1320px basis ran past the edges */
    const cardW = frames[0].offsetWidth || 312;
    const byWidth = (stage.clientWidth - cardW) / (RING.radiusX * 2);
    const cardH = frames[0].offsetHeight || 312;
    const byHeight = (stage.clientHeight - cardH) / (RING.radiusY * 2);
    scaleFactor = Math.max(0.15, Math.min(1, byWidth, byHeight));
  };
  measure();

  /* The ring turns across the section's whole journey through the viewport:
     0 as its top edge reaches the bottom of the screen, 1 once its bottom edge
     has cleared the top. It therefore keeps moving the entire time the gallery
     is visible, rather than finishing while it is still on screen. */
  function readScroll() {
    const r = stage.getBoundingClientRect();
    const travel = window.innerHeight + r.height;
    const p = travel > 0 ? (window.innerHeight - r.top) / travel : 0;
    scrollAngle = -Math.min(Math.max(p, 0), 1) * Math.PI * 2 * RING.turns;
  }

  function render() {
    const angle = scrollAngle + dragAngle;
    if (painted !== null && Math.abs(angle - painted) < 0.0004) return;
    painted = angle;

    for (let i = 0; i < frames.length; i++) {
      const theta = angle + i * step;
      const cos = Math.cos(theta);
      const depth = (cos + 1) / 2;
      const x = RING.radiusX * scaleFactor * Math.sin(theta);
      const y = RING.radiusY * scaleFactor * cos;
      const scale = RING.scaleMin + RING.scaleRange * depth;
      const el = frames[i];
      el.style.transform =
        `translate3d(${x.toFixed(2)}px, ${y.toFixed(2)}px, 0) scale(${scale.toFixed(4)})`;
      el.style.zIndex = String(Math.round(100 * depth));
    }
  }

  /* — drag adds an offset on top of the scroll position — */
  stage.addEventListener("pointerdown", (event) => {
    if (event.pointerType === "mouse" && event.button !== 0) return;
    dragging = true;
    pointerId = event.pointerId;
    lastX = event.clientX;
    velocity = 0;
    stage.classList.add("is-dragging");
    stage.setPointerCapture(pointerId);
  });

  stage.addEventListener("pointermove", (event) => {
    if (!dragging || event.pointerId !== pointerId) return;
    const delta = (event.clientX - lastX) * RING.dragPerPx;
    lastX = event.clientX;
    dragAngle += delta;
    velocity = delta;
    render();
  });

  const endDrag = (event) => {
    if (!dragging || (event && event.pointerId !== pointerId)) return;
    dragging = false;
    stage.classList.remove("is-dragging");
    if (pointerId !== null && stage.hasPointerCapture(pointerId)) {
      stage.releasePointerCapture(pointerId);
    }
    pointerId = null;
  };
  stage.addEventListener("pointerup", endDrag);
  stage.addEventListener("pointercancel", endDrag);

  /* — loop — */
  let running = false;
  let rafId = 0;
  let last = performance.now();

  function frame(now) {
    rafId = requestAnimationFrame(frame);
    const dt = Math.min((now - last) / 1000, 1 / 20);
    last = now;

    readScroll();
    if (!dragging && velocity !== 0) {
      if (Math.abs(velocity) > 0.00002) {
        dragAngle += velocity;
        velocity *= Math.pow(RING.friction, dt * 60);
      } else {
        velocity = 0;
      }
    }
    render();
  }

  const start = () => {
    if (running) return;
    running = true;
    last = performance.now();
    rafId = requestAnimationFrame(frame);
  };
  const stop = () => { running = false; cancelAnimationFrame(rafId); };

  readScroll();
  render();

  if (reduceMotion) return;   /* laid out, but never turns on its own */

  let onScreen = false;
  const sync = () => (onScreen && !document.hidden ? start() : stop());
  const io = new IntersectionObserver((entries) => {
    onScreen = entries[0].isIntersecting;
    sync();
  }, { threshold: 0 });
  io.observe(stage);
  document.addEventListener("visibilitychange", sync);

  const remeasure = () => { measure(); readScroll(); painted = null; render(); };
  window.addEventListener("resize", remeasure, { passive: true });
  /* the stage is a flex child of a viewport-tall section, so its height is not
     final at boot — re-fit whenever it actually resolves */
  new ResizeObserver(remeasure).observe(stage);
}

/* ═══════════════════════ 6. background settle ═══════════════════════
   scale 1.3 -> 1 and brightness 1.2 -> 1 as the curtain clears.       */

function settleBackground(delay) {
  const bg = document.querySelector("[data-mv-bg]");
  if (!bg) return;
  if (reduceMotion) {
    bg.style.transform = "none";
    bg.style.filter = "none";
    return;
  }
  tween({
    delay,
    duration: 1200,
    ease: ease.outQuart,
    onUpdate: (p) => {
      bg.style.transform = `scale(${1.3 + (1 - 1.3) * p})`;
      bg.style.filter = `brightness(${1.2 + (1 - 1.2) * p})`;
    },
    onComplete: () => { bg.style.willChange = "auto"; },
  });
}

/* ═══════════════════════ 7. smooth scroll + parallax ═══════════════════════
   A Lenis-style virtual scroll: the page keeps its native scrollbar via a
   spacer, and the content is translated toward the scroll position with a
   frame-rate-independent lerp.                                             */

const PARALLAX_START = 10;   /* px of scroll before the shift begins */
const PARALLAX_END = 1410;   /* px over which it completes           */
const PARALLAX_AMOUNT = 0.3; /* fraction of the layer's own height   */

function initScroll() {
  const scroller = document.getElementById("scroll");
  const spacer = document.getElementById("scroll-spacer");
  const webgl = document.getElementById("webgl");
  if (!scroller || !spacer) return;

  const native = isTouch || reduceMotion;
  if (native) root.classList.add("is-native-scroll");

  let current = 0;
  let target = 0;
  let lastParallax = null;

  function measure() {
    if (!native) spacer.style.height = `${scroller.scrollHeight}px`;
  }

  function applyParallax(y) {
    if (!webgl) return;
    const p = Math.min(Math.max((y - PARALLAX_START) / (PARALLAX_END - PARALLAX_START), 0), 1);
    const shift = Math.round(p * PARALLAX_AMOUNT * 1000) / 10; /* % with 1 decimal */
    if (shift === lastParallax) return;
    lastParallax = shift;
    webgl.style.transform = `translate3d(0, ${shift}%, 0)`;
  }

  if (native) {
    let queued = false;
    const onScroll = () => {
      if (queued) return;
      queued = true;
      requestAnimationFrame(() => { queued = false; applyParallax(window.scrollY); });
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    applyParallax(window.scrollY);
    return { measure };
  }

  let lastTime = performance.now();
  let rendered = null;
  function loop(now) {
    requestAnimationFrame(loop);
    const dt = Math.min((now - lastTime) / 1000, 0.1);
    lastTime = now;

    target = window.scrollY;
    /* frame-rate-independent easing, equivalent to lerp 0.1 at 60fps */
    const factor = 1 - Math.pow(1 - 0.1, dt * 60);
    current += (target - current) * factor;
    if (Math.abs(target - current) < 0.05) current = target;

    /* at rest the lerp keeps producing the same value; writing it every frame
       costs a style recalc and a composite for nothing */
    if (rendered === null || Math.abs(current - rendered) > 0.01) {
      rendered = current;
      scroller.style.transform = `translate3d(0, ${(-current).toFixed(2)}px, 0)`;
      applyParallax(current);
    }
  }
  requestAnimationFrame(loop);

  measure();
  const ro = new ResizeObserver(measure);
  ro.observe(scroller);

  return { measure };
}

/* ═══════════════════════ 8. in-page navigation ═══════════════════════
   The page scrolls through a fixed, translated wrapper, so the browser's own
   anchor jump cannot reach a section. Resolve the target's offset inside the
   wrapper and scroll the window there instead; the virtual scroll then eases
   toward it. The nav pill for the section on screen is marked current.   */

function initAnchors() {
  const scroller = document.getElementById("scroll");

  const offsetOf = (el) => {
    const top = el.getBoundingClientRect().top;
    if (!scroller) return top + window.scrollY;
    const within = top - scroller.getBoundingClientRect().top;
    /* scrolling natively, the wrapper sits in the flow: add where it starts */
    const start = root.classList.contains("is-native-scroll")
      ? scroller.getBoundingClientRect().top + window.scrollY
      : 0;
    return within + start;
  };

  const go = (id, smooth) => {
    const target = document.getElementById(id);
    if (!target) return false;
    const top = id === "top" ? 0 : Math.max(0, Math.round(offsetOf(target)));
    const native = !scroller || root.classList.contains("is-native-scroll");
    window.scrollTo({ top, behavior: smooth && native && !reduceMotion ? "smooth" : "auto" });
    return true;
  };

  document.addEventListener("click", (event) => {
    if (event.defaultPrevented || event.button !== 0) return;
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    const link = event.target.closest('a[href^="#"]');
    if (!link) return;
    const id = decodeURIComponent(link.getAttribute("href").slice(1));
    /* a bare "#" has nowhere to go; do not let it throw the page to the top */
    if (!id) { event.preventDefault(); return; }
    if (go(id, true)) {
      event.preventDefault();
      history.replaceState(null, "", "#" + id);
    }
  });

  /* arriving on a #hash: go there once the layout has settled */
  if (location.hash.length > 1) {
    const id = decodeURIComponent(location.hash.slice(1));
    window.addEventListener("load", () => {
      requestAnimationFrame(() => go(id, false));
    }, { once: true });
  }

  /* — which pill is current: the section crossing the middle of the screen;
       over the hero the page's own entry, Fleet, stays lit — */
  const pills = [...document.querySelectorAll('.l-nav__pill[href^="#"]')];
  if (!pills.length || !("IntersectionObserver" in window)) return;
  const home = pills[0].getAttribute("href").slice(1);
  const ids = [...new Set(pills.map((p) => p.getAttribute("href").slice(1)))];
  const watched = ["top", ...ids].map((id) => document.getElementById(id)).filter(Boolean);

  const setCurrent = (id) => {
    pills.forEach((pill) => {
      const on = pill.getAttribute("href") === "#" + id;
      pill.classList.toggle("is-current", on);
      if (on) pill.setAttribute("aria-current", "location");
      else pill.removeAttribute("aria-current");
    });
  };

  const io = new IntersectionObserver((entries) => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      setCurrent(entry.target.id === "top" ? home : entry.target.id);
    }
  }, { rootMargin: "-50% 0px -50% 0px" });
  watched.forEach((el) => io.observe(el));
}

/* ═══════════════════════ boot ═══════════════════════ */

function boot() {
  const playTitle = buildTitle();
  const playNav = buildNavbar();
  const { curtainLift } = buildLoader();

  /* the headline rises as the surface parts, and the background finishes
     settling just after the halves clear the frame */
  playTitle(reduceMotion ? 0 : curtainLift + 100);
  playNav(reduceMotion ? 0 : curtainLift + 400);
  settleBackground(reduceMotion ? 0 : curtainLift + 300);

  initScroll();
  initReveals();
  initWordHighlight();
  initMetrics();
  initGallery();
  initQuotes();
  initFaq();
  initCtaVideo();
  initCtaTitle();
  initAnchors();

  const container = document.getElementById("webgl");
  const background = document.querySelector("[data-mv-bg]");
  const hero = container && createFluidHero(container, {
    colorSrc: "data:image/webp;base64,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",
    monoSrc: "data:image/webp;base64,UklGRvC0AABXRUJQVlA4IOS0AACQuQadASpABoQDPlUokUajoiwpoVDqkYAKiWkz3lNElDWKeN5x1dPhfHp6V/ifE3/M8c31r/Y8+54Wm5/sJ+Fnzm/a7p5f+TzRP+b0WHrFIP+Hf+70HfHf8zwp9vf7fZ2ref9XVQ8z80v/d5U/n3+j47/QunydnSleDDR1aeX9DobPEL+heh4Moan2Hro2u+3sLbhflTU76svKuiPXMaawGKet+MrNA764dRsbqo82u6sxIfAS7pcAPy85C2F1Z+rz/QICvoop7GEtimpW2g2GSZJIGU0bdMJZTz0eERlfk0yjn4+10iBDyTHArdVuI7UgSazoIS8AFWY75ZqprXSapoXj8ysNLhv4vaJZfl+vPI4tx6PGNSGeS4Q0FRa7YFATCLhJ9JQ5UaBKxRL8dQE2u7YsTncZ/sPa+8+woDYGWihFWRCzpUi641oQp3zwDaA9aTj7XsOmgabKlWJgcai38NFxc+Y1AzJA3QHwO9kp4pcZSaA4sPlwyCAbv8hUFnDO8a6CjwU8v/lm5LVDJVThiWZz4kzYRuo0IGCRgimPHSKlIWL0sKI34zLbODqajfdqwlx/ZjY3tXTnSiMaSZB1SVHm0+BVBje7zFXDIHT0NwTnDEeEjSmpUXbcd612dusduHGZFGdd/xHplMz/CBQH8JyQ2F3CaiivS2MTRxhv/CS5pfS+64EBgajE1QOQSlOeoiVLkQ9/nuUWGlCYt6O9Et4doB2VAIkqMVv4gg7LoDmapq1S/sJX8l26vzFBqDTYRQUTEn0ACJYSw60pGge9aZ+5t9pGfkJ938QKXScoxK65QlHGYjLMLp/2zKSOaXZibBnF3tIRv5Q1nbhdqj33S7RgFTkLwPhAIhwNuOFHAmEH31aTYC1vQZZKVe2xTssiQWahSIwspE2VL37oKHGDxNfHkyYGH6fbCF/cOJMWr15ITDYaJXy6RiolOKEg8WNclgWEKlTKxALhiG1t2ZfQ9nM/SVuDh2Slr9mh85LYfQUAiL9cv/dhRtfBCIREpal+AYWRLEvTBAGKkmd2bonXoSheE/6dY+PCkdYVuhlS0zUAi7vv3X2l0NA/U2xmULrjRWvxIYIXSvYH9IwcdkDS8mj8jdfvo98EmDLtA7PtfWwSTPuFk0ZqV1eCxX3P/tC0iDCL4ANHy0tSti6Ez1xck9kO1SbdVgHKQEEBGbUV4xAaBCUXcDVFgLDdeDRgYe0yuglK3xeg0gNyHM2+FlnmvPaguxPnNQwHUYFzyZJK6ZSPZF2+fCT9qJLT8TAE1mlgOoDxkA+0ryrz4gSzPIxbRc9LE0IS1yMGcP1KXzGJY+nIU1Jk8iaMcNipjc6yKiaxjyHvxB8ilGP4VD40ypa04xw3jBfKaA81yHix31Is4dR2wRf7kpiEOjrA2Pk8gT9DvmchkRV47dY8SUsByfHYWENYXFtYLnBAynPuguIddK4Nwt3ytrUkgAQMd54JIbe/ovw1Hf5DdW+aGmysmWhMSr4MxZ9dRB8Nhsbq3We8DGaBiI8yJpRvfE8G5geYFAwMn3Kc8vz8syXTEuiepG+4S4fmpY6crBUhiai3cZR8haSrkzbi6NyfLPnSLSRqC/KB5IWEGB1O4zH2j+cGklKb4zAwF9mDHj+xz5uezN48EhqAP9SybAFaSkLAHKZkOM3NzWDdaHC5Y7wFK6THKK2BGGkJjCAex7rbCQc2AeVn67xEsYTwEEDFJHMiSbYi8fuMThL80fxCSYGrwcMsAGIA0C6mDANPlvrMhDOUw1uZ2h2fjldZ/lFOcu4k4X6dsSaUJqf9svoBEjdvaVRxzhpRGXQJqjeZaPY32Xm+71EOxYKWUxa5RRGRiS1+691isAYrW4iZWTrQ+9rkkoFOpShfg97RhfvjWL5rTR0wVHtBEetCCrFaNPg/44o6MuqSjVUQFWLHNHhmhR+aO81XrxBMVRI/mbmmdaziJqYkPTuqvjBD/4aqveDzSY6FhMN/Dt6bqv77bAyujOba/k/Nw5XV+XLN5FAq3/bIIL+BR3ZDIR/KAN8kKD39Uz895L6IcIaU3R0VqwI7A6/31r0o6wbing9Mi5v7Nllv99fieQPjrSJOFOc5O/ejiWvkHgLJF0Az8vETql4c4udhKfoH3UzpcBIlwJGSyu3xoP6l91r7Zn/vLlHEUgEv0MEugXY5tsyhg3/wDKjimmQD7cIIVYyrvL33O5jSIEJNhBI4ZW0K1kjAsY4NtwD2y2OBIFk4vtIJ/TeAm8e5QkNomYPMFZVv6FXUU/L+zYbW3p2Q6SwYsToJvPF790ihls/BIBpD8LNQYxx/fEWpuNYSsOp2qdtkoCQK+fgg0NTPTKkcJuEb4Jmra+F7ChcH9oFEn1CG9CC18rq6YCw+4Lr9Kxrti416BI9kLsQYqaucZtYLHWKUECqTxz0oluqQMeFEgWhr5HtXCp2+F19/trJlooxtcYArJ7j0dwZKx2Rbsulb4tGohW19KNRUw4FQ0qMqlxi0XbNH8fTbshh1R2PIp5r5bkWovP4nnNuIlIBp2u6PUvj+Krye6tExJq8lIQzwxuvX5aJAEtTwScXRewxIzwBzrjGCBD1RLWoqMxZGDabmaB+OW8UOJfQCKWXkbTzjM/CAQHrKIIZgA1Zt4czH+rFohPhIieA8fL/6h4I1k2g3zx1MbobjQeMGl3c2s5OXiy1Gm4xRYajMooKnfBQAf3F1ptxxa9feOVaFKOFga58/E6Bh5po2i4kBbO/9ZWkw4Z1NWAREMu8tF4r8sUl8bvXesFGqvcCN+FrGFysmPKFLFGHo58L890GZXPixuzc2KOqWrJvo/dTh7QDeL6QH0s7Lr87xb+aIAGJAcKiKhhNp0dYlpRYMX6e4wlgOHtcrv+tTe4ZnafHTkp3mk983dA2elR1/CeJ3D/p7omUqFiH5C5KeNNvj1/XDmoRhlGobxCrBk4+dFWTYE9CtojG/Zc5qGnciCW8wcu/tDpo9IBkBxvVaeKDeMyeu5Lx5A5RkSL4Zurt6po9URCfveNCGtnX+g+sjy9YDvRsnm2sUWePfPs5BkCLpGl4YcvKnE+zpJzdWae+Bq4LMVYz4Oe4vKVMxhRET25CDYN+vi8xc+zoFuhNsUY9M0t76B4j3Nn2q3xh6C/gTSk+ewvcNmna3n4jhZM9VNg9oWmx3VIBSvL4vSwCtRmyEakadGgD9+BU4sNCNB1iZPtCAX4HxEpYAh++z86GM9jxUTRzIDmbqv492VhnPuv6xnhcuap4pgXT3/ZlDTaDzNI6Ey6QXwtavCrRY591Sxta9AwYtRHco7XBOMampLPSraEH4C1pxe303SZsN+TzDtXoif5lELt8cLEUrYx/7vxgkpUcb1SmeaWp0Dzg/LVY8s6heKY3oviEhjOArHSLoncO2MDFDk9AdyfbKe9IfOG2qovuLNavfU5WwiLTzFObljERh31mjc8szTTwrZfj3UW+fDZbWWYVyO9dizam1kqA5Mk6eDiTIHCk1UtpY65lFcqyypV97+d2NWV8FhV+jYKARaVVJ8aO+G+S5Yd7XOla9wMTVw+uwq4GV1Ub+ErrC2d3VKT6jcO1ntrBjlH9Krg67+4tN9T63cwp2Ly3yBLpcw8f/GuKrrgE9+wC2gLlLlZvj3q4XqbOoA6gQ7I9a5Cc1Aw+alQyNRQQLYjY9VvER9+TmkfeKcDckiBlXVkcemgqezohLLTtVTVEP5JF2wh5DurHjX8ogaNw0czl9lLb5iJGaH9Zjkb0iaoJR2RmPjH1A7TGno5yXGw0BZOz01MBMbbVqP8escY5NPFm7wWV3YWo+aadM98ML+HZvGjOrN2O9lwucbNjoX/PgWwT3i6jevFXEcKFUtS1PjEWI+z1Sy78Swhv/XAoUEzKY/zx+4kwD2KsHoK/ITkeSDEy0+extkiVj4CXH7KxtKa4MZKKO4Un+uCLmsMKzYmU4iBYYEMPKlj8C1OTqU8cDCjCedwbW5Ski64LuE2Sr0y/7nen/Iye9NqC1RnTq0jKkXbiNthybsBAaxHoPdiNc1eaBHAkdrPkudnZeQpmH7bTsvhBxlmJZ+U+REi85so6H1pAjlwRNcEKDmujD3X1nN9F03MyPz+Cbtn2Uv6dCzwSgSinEZ2+LzPnhIKK94OfDAeGXkrtT7txZ8G7aB18BqUtJfiAklviKxKN1DMMbBNODUTiEBTargP9qoEKnPnC44FZRhOI6mjHHTHTcV189G7VUjV0kuN/+KzAK42sB7/G2Vd9eSysujVBu+jBj8TvOF4efIriAFbw+7bkPuOs1C7cWMzkFL4TbI0Vae8kydbIEsvwppFUiwnL9e0Mk+QZn9CCR3U+hC0BdfilHUSSu0XTTE20owoE1Bf1L09bTVXwg7FUm8ODsP8yAAzkHpGZtLFScphrtMDY+gKMT+FdZg/n4PLyqsoYpM+ej3gP4d6L/SwJ587cIdHIsNpgUlgTvr5KEOKN/ZT9YIDvFgR6BpxemPrK3KWvp/Tt+vStsn91OAiSjTPrK/nWf6fP7jtuBrZVacBg3O8kGzD8PrraWqhEaQYKXk5RkToqTHOK0kE5KW1I2mIYwePiVsbQvBTYsGiD1rux4KGl7Gf3BfvxhGQoVEz0t1CeCCHpPXf/N9FH2OcY1zsg43ylRwVDYOXs8k7qeEbzrJOIGsy+fuirDFpdfzk5Vg6Y1zqunC7i5iDFWEiPVDa+Dy4o4I7JF/P2ru8O1MH8L0AwO+z/R36l52TyxLVE2QaO0EBmchAQ4cP7LGMX9veDB14XrWpW3fJzGlIRzvqlIlrgsvbu8N3ER8zqI0LQCu9CfdSPJguhLYV3QJdtjqlYhsm7G03/Uji5nwG3/5OJMAhdWjLmBusp7TrVffgfO06lyAYn22RWQGLX+ib/HphGokQunelnb4WPmLpkJ7BfjhnpHR3g300B5PUGK3MNe4yayL3QCQaL/BFJo1KWfTij9TQUBzmVV9/CaBKCB8pe24T/xrT5EaZUvodPFGVIWAAFDAtWR9a86SfcJFHhTq5Rn/3MVclJ9CqtkBAOiptXN1tRCcBkO/PPnFa+W52YHHU4kSJvY0DCQcuRBdnWn/78HG6/MqcXIau2dPbG1G0akPtRxvqgs4Xnsqm1e9wBIqm4O/sNxSnjzQLfxB8I3mATNw/h1wxe+Q+N/vMjmHWRy7dpVh7nif2uzxsunDegdteEGAwCLyEFhgIrmZcdC9H+ifE6k7eKCj5drpL0ZCOh4GTyDG2UPVVN2uLOdKuXmdhRaLb0uWy7UeWVLix/57x7CIqNhGTdbSCNTTnh9QhmNH16qwuejoK3GIg64We0UtIgvVHKX5gjfykGD83Y4bnZLKgMDpV9vC2udljB+rirE5Ns6zXxDZqi9iJpHy1/jVwJajHQKTGp7VFGx7Y2i0rQNcZ90vSdKvDarnAvMdioLwN70k2hNrGgC2piuScmm0WdfrJGip2r7Ylx7Y2o2HJX53iF/cgEvvazULsRyyWth/3CrxaTC4PZ7QwdNshqcbKqq4HOZZfNuf48EysbNWr6zjRvQDON5d105mQmH4J9UlmHzIUighr8JZDWX4D5aZ3qGgILOogSBA4pB1eeKZ6DjKXoOocedqdmigdkebpiptcR/rkYbKNOdZ6QCcz0F9Xk7qGKe3C2l2JP0PZ9j9h/wfn3lAszXa/IhzIdzWgoI4riflBnbJ/ll5UGQ0vc4F9Cyu7zmwfmZwnbrL7A3uDLXqlx2D6d8lx62530agodVyMCMd2sZYDsPqxiNyot/ElXNDciBkDa23cKQlPzFjO1dhGuobpFHePnYwv0m0BenzsnBmjXZFEoVJlv/V2Mwge13B/YJ9VtKXrCQ9V2i9VKeOyG/Pg6LCgdcMk4ZZRkdWN/ZORLe5PAcv1yQ2vUslNY+Ht9NqDyxQcSI1SchY1OnNMHggmRB6QyKBDGNguIaAdn98JjLbOXynWQiDVcHJxo/l9d+iD35VUay+J8ANNrJOsRzsUpLxP6qn+dKhPqEtEp3OncHzDcPxtVBfeQIMdmC8vAJmdyMUdCiZ3g/9sAN8J1t7+alEIHSVP+drV5kpdk8Q727FlMipIssogDXkxNEMDgcaFw4JH1PCYszKSEytqHCQwbEzDoc2M2JqF9DFonN2cXsWVU+vWxsB5nc4t6fuEJ9GUH3MpeMI87fcoYRt4NE+lSxuCvS29CQzzyoF8a2AN4+nIFy1T6loePbj7ll/UlL1fs1/oEzGav7URiTCDL1KMRM3/AgEfjdCLijyYg6s+biBMqish27CvX1xOO405IFrfhJY5wBwQbFdrGiF/uIKVXMRWYe6dHZ8Jq/FIz81gbiooD61hcmXW7MIeBwI0Rf5uZNWKsKJvUUk1hvgI8Ka6ZhDFmjXbnGJnGC8BAIeWHwhy/nCU7RM4mMNIfaAyduj6NLwtCle3D/ZpB3cKxsVNDR6eVdf/Vul2DKHlQmWgK6l4as99aq3hcEyhwssWEpvZQnhd5QrSbG+isvpditBmaYu0xTK+xqLwlFkJpX5/zTDjPkZKu9e+HRmBb6knGCaJAxt+yr7RXyPAMXEYl47O7f6suwnLafaqFNmReHJ9OFe4rGVqhFLnHobMmfxJi7ZeUnrgDkdon4wzeKZEYqAT4avb94aS9vL8CGWdF4/qJRkEVYloiycfuE7tmxS2oYzpi9BG41q7Tcau+aKo9PwNatgeWcFaSOb2dV7EZctK4ALX2TW7Qbg8/qeJ4j8Ggv4lOlkOU5y8rW8/aP3oOQ7lfwUAwhPPwdINHSPCsRcjzgxbBcLRMvUGwcpSbBcY+XatgyitNFvdMZI9QwfXqh3TGbEv9MOqrDRqcwRxfB5L8YCSbo3pmmzW4wrI+NH3O8v6+jf3JCY5n4My3mT6dd8P8akO0cmHAhmGhg6F80FTkn4Zw20nTs8FGFi+AYSkA77kSrAnUKcTyUs8d6eT1UxvKStm4l5x1VdJUwWcyavqHO1zEQGN5PX3DPCb/fyue29XjRtbfWNjHQtmp90HGUlgnPpyg9dMoMc6PuskuvrUgCNaDRCTkLuwJu8PtopzTk3fM50elP3xs7pLj+DSPsPcFEts9qUS33g3M3bnlyp34dOAhATH9FMue44hXf8eBKKEkgN2ggdA+GAJqNJaph9SoB/FP9umDCRGuphZOaJF2D6TF/qju4TmX8kqH5ZneGV2NtGBivBdLqOqZeMENWOoVO9PGY8SxADbr2YvRKQl3gJxiP79Mlkua/jm5yUZMWDE8QY9vF3bndqHk80/5r9TTNLhAYpRt1vhv71NCY/v8MCjWx1B2/nENqe7B9vo8NKLnZ3+vtSPIPRT4xWZ+/gKcMvOfhgkccTD1t4kmuDkrp+NKnMnVLaqKNdtqVtMbOhb2lmXNYif6+Rm9JsKJ2IFmR9UFBrZoightB/9TQ8ZHi5Wp/sdfqt1A1R1WbZOnA0jvVkdhwtCYMbTNH8Tfw2EErWe7NaWDHnptT9dN6p30CMy9CkYyaEg1hpEPQBvhYlgHuy3mkZyt9e0jNTYENCSc3NVaQLl9V9qL+aN9zN9hWIBw847sRB4xPWMLMuJeOjtpiJkVk1FSKhmGn75aisPnjMok35QxfG6xAGganyybjwYrbfdcf+sdsGzr+T4mJtJye29qC5vdK6SGzM8yfFkDt2Bpjeu7WONB7dM6sUPwDq4GAJiySOx91T80F4rz+5ncwIISIB7XB2oAsGYyHu9JFsKNzPRUa8TMoGMgvDChst6MNZ1CWeYBONQpbulyMyvxXOft3SMbcwvVIJ3II/RUzPWLv0AzJlZncHKaLd0xbKEk1qN0cqvw79O3J/XiIN58/h/BbnwX+ET254ZXxhQ+Pzxy6TMj37v/ThRxWJywYNEUpcaITJMsPqLN0LYzbcnbf0Y+57dT+VcVVEZ3n1/dEGgHmMTyGy3ReZ2O+kRIirr4WUvk1jaEXrgmTYdq7VrM5mz12NNh+Jd9flKo02qSzsdi7yOnhFsJQG1JdJ6CGSNLwwej9q54wBqHt8dubJ1C8kuipdTHWDtbJPuVmleFmTuEd2cgJMM0Ab5PhU+U40jwBXVwjtoQP06QuFsrvTWiX34FzAN7aEZoP65kJjEnt7MTM8UmnjJ1NA42L3dyxz+7O43OZPmbSGgMDfRVXK/cnmQocFkwrfDZkWb6sEw6b/Ut8AU7UsSTIYlQOHL2dTvRGmAvOw6e5zmSafwd4J4r83/lG4tdY5+84rhDxkgawn1/LnJM4uhtm3kmfysXZBNlSNXvyaJGFsw19IQDxZQvqxG1auHLReOPIk59TNfHJv6krqyQm5g+Zlu8eoesoB2K0rvqMMOmv3xStQWgwP6XX55zxgOdkPx3wJ9wLpO/XUsL1gTt87btJfFc9rRIFNkA1pySt9vGG0X8K3bxhE1s8V32Mt83CMF+lGBm1igXQNPY8B39YmeUvHS76x+xYwocPBANKkjIXI/jN6d7px1lKFtUblCMzyDnoLil9hqSvqNoDGQx+LEI3o/2VMk7KYrakJilMlyrb/E/5NfKZdWF4pvAyolvBzLkb0atCzCqzEAaYRJeFuSExfKnqYMa2E+AVkaUpuVz5cS2lu/fy/Bw4JJ5JzT/zy2C3EjdOxnNSNY92kEnCTtr93M6nZX/YTqv42/7+QfQgDwbBj59hWa97Q0sk5m7GtQZVHIukpzavrUR4BN8KEwPOgS28MeTWg2QFE8YklCURM/S8pOm05Vgg0kegIxK+BnTgUlmryZ1d6LCJobV7Fh6rCTcC1RlrSFbQ++HItwwnGOF14au5r4ekJWmVTfeu4CzF0FudcpDblhj42L9Hg19fWcadZb8rsrF58u9cZXBFZcMUQ+ACeTMkPQ7yw1lNCrHQ98xIMYsrkTX+cGpK+NNoGESx/IYMPPYE1ocUxl2D7MB3dkLy8Gms56QrMUhmVu2BARiy0YdxaE9OP7waOjh2cqM8k4ktQLOhmCrZGh2apMsYjfaZGthsn83Di7eIPLjbRLPjVz5DxJ52GYG2zWAZtWU5ls2rpH3btXNGkBP8RjADDTIJy4jYKHt+R4vLwI3sQIsbglPwqvrVmjpqPbshFr3hqen1E57q5izzxjZFZHRxU4jjg+hFAJ6Wco664DQrMbp08WHN+entWKVwHG1WtbQVeaBLhSvllmDTaxY5vQJ6AijeM5Y/pz17STlswoPSd3TmJsv+cCiF04ZrYEeit97Bu5kcFZ1u+7hKxUd5AeqfFqy+WnCik9MYNpYd/GDwpAb5NbRp3Sob0TqET63LtN+qnnF7hqrXaDVzBpKeGh2BnyeJBmGbg7QKNpkbRXhRe3QorT6LfLvMIGELWb0+T0rfiLJlkCsuqinNuJ6esEr5YWHw9RqGjEL6pDnZC72ZPeOYQsh9OeVt/WDG1rZQqUBgm1IiysW8g9U0pWnDi84ezGzFNd5eL0diMUIkPBtwYqM7CgJhRb0aTSvyx0BSyzFXK9KvEVEr5D3z8kItwnflkU864IXmFP8AbA9DpyUEl7YJ8fTMw8dUJgeWwX6RBAE04UU73/T9CQlvnewjRW+w8M5wYDwPYFlb3HDVBqsp1bIrG/uJOEvg3V9n7Nc+mAcLxtDJ8wvOS7LscV1tt0s2EQXGwQvUOFNym85C4OgP8pQOQXcw25ucLqqtT0kZyB0v1DvUyPUVFR83rIjbDFLRYwNTVsSk60Pc+cL1Rusz6WToM9NAplRU8q4fCWRzzDx21A1iEwLYDEN3HFNITGzdI/+3EHKasmJK0emvJ7QtHPn65+lKHAf27NdMshwO3SihNzeWGxO148X9X5QYlGhbeBtuIbTlJ4lS5Mw0BD2bELv8iO7n2FCnFzVKIuqOFvymMxH0q41C7g9aj54zwn5YgqNQuKvXMsSRVzElgveLClLUJIR/4aAyn4OrzUPNEhrXaucZkjVnuUROwFIvUtmw/nRZ3JQLDynjbJFmXHu6/0syxdekDNkGlpz/+Oxe07pcf0SOWtJuQVtxCgZHIMfTxRt8E3uWYUoXMf3iLt7PCliVMiDfYy4cDTpCKLXpkCX0JWZz9rzgmflghDxFq79nnQBly1crZSvN9wwaNkOGFnc044aUagCN519KUzbgNHkGpPeMYoz7X8zE3Um7nbUGh5JZgRwZDi5/jZqF/w/4Fpvh/MQigg5ErY0TkboSDEjgiWpeDDixBw76ZurPjtwBdjAzXW4v7S4c1PvJsmgbuBn7xdbzx4Ri5UUnKkWpk4anwENaBX3yRqaY+32ZIeBLaV49QvhMT18A2yrtJ42vJWkzrZJYwvblM5HM01wC2GPMhfN+7u7BpHlQggxOkPCGDppjcQZfDqtkitrmNhgXc/IhFQyn812MwJWkgy6nU/T6Z4Xw+iaVxtE137TyJCHYJWdCFdPILO3WGUYQCXJYuympoh8TGhMdqaA86TZFgJWhlWcii7ZwPJfdCdYgTC15GRfWnEhtlLqtiPRbNJQ7QnKS2289jeYeIgmETkwEtrfxc+0YSi7mu6aXoadmU0Gi5ohL+QLv0quXeojoyrYGaOA0/J/urUx5zJv5Rp7BRoT/IiSa1oKxoKMvB8ufWKCBbTGA1cT58p0Fvzl2S7f7/uAIt9VqFRxHFs6ENVWMYMAsCmYG2H8ZciUJ8CQ6+20wYEb5YnJyZ7Ky8PXLC/TaTF3iHhzfLrixLEGtSGKNZhkjATD6hldgMjAQwhzdBmD264A/0a6KV9lZCwg4f+GMW6DLzy/mMr6Q4vL33MM/7b/T7jzYNFDU5TJYFuPGXmSvpiw8QlvFsKkRHMDkt9OmEwk7vaBAKZAQHhKu1o3aFa9QpRuc4S2jKUw1S/ulCL62bjr0+LITeUcMja55iBxOCsXtAnaxfrjupm7Rv4H8HOtLCHwNehLvjfpOMKhvNTf6vAJzR3j0Nq50fCEU8894VD2OPibVn9dC3v2KpoFZoxR43DNMyAD6YA5nd7lyjXRpxAj/wtBE/k0xyEerTAGqWMpjQhA2/VSy5WE8vp4qSnw4djdknJHtJMeawwjMYZuvE0owUJtrWS7Lkj/sMpeztmu/LvN8oGF7C0lFcCX5KMOh2VETzd0lPU3783RF8xe0JKCazPi2KJu7hE1E9LcWCJAKf2zWSYSALhDuIUvLDP+fJgndEbhqB4AZmAFaH465sL0PvcSHsvecQNzJ0XR/ozbozPB7Kpt6qkL+GI5nYQR0BnL7SIMn0CqsjdlqephLhAZZgKy8TetGxgFBYCJklg3pDDLjqjq9as6SGE4utwEGr4cw53QxSjS2SyyacKMpAOI/pIYuokwVQnY0aEQx18K+Fg9TF/2sXrSk2I7uFo9+6ab17jtTwStqjGYp9czmSLMQgWc0jNRC4Z69XnaVOEHCOhcn7pED2yQNqcbnlUkIXo3FtzJWcOe1Ov+kpACAEYAJULXN9FQN6YPqFyXDEi1YLWkzMqS6JGPop7cI7lc2OIp2RVBmp4s/x1Q/iJ79og1exRhlcc9WXQDxUB8Gt85TWGq3g4aUazAkN3oZA3WWejFINTUmVJH3V7WeZWzABU7b4GQ/mM9XaOAy+klmKXOMijc0z0XIkpuXrcS2EtS/f+MLH4V6n9sQXAoz3GQiHP7yhAdj87ogalKwZPhxA3V8gJClii8OHyTtAHmn5eMOVcaEPag+JNfknJT5Llvqbr2arxIQ+S4OBkKAugsyYX9We0BFtmPXnIjS6DAhfwQqerjQ5uYsH2Lqhlx2QApQuw5bs0hcSAqBtl+p+sdSyktAY1LFsAB27Iim+T/S8HCMI6V0nC7Go5TXe8bND7GdXLi8cyj0J5EklULqQy6CPWM+Tg46dm/tFp9weyELp70+419IvWpfv5RTY5I6xY6Utq9kzYPxltjpAoHUWG3MKBGYZxPXxEzb/Iwni9jaWmyZ8zgCsE6UZTnqQRBdjugfsvBSl1mO4/BRegCWYqnv4tIDrn+pFjN21lsZQSXEkZFVguZvnh/tAdoKSjYowUBKqi9c/M3Mr/4gHqmhzBy5pYtvbT5wvLiXWUXJ0R3tOW57Wn1oqj9nhS8LZJjkl7qytY9TnhTSr2ldwrfFX9CF+0YpApMzMkoTaIybZFpDWmdRpIHr6BWMCbwMxhdf7QDny0evrEg0eYoAOdK/X06JP9ek7p8n0QrVYqFXwQIeIG3bvnAC3DRr4Rf/cZH/hMSB0Ob4eDLOYdbBEI86zFLwFsNQLqS8wq2w16r2PEklyo+a9c++l5KePM+it2QgszETYurSH78SQ4xwl8yyhQ840gfGNRhv5zleaD0T7gVGMoeqQivLwERCudG9lh1U6wWuwGZtHEtp3RqeN4iIG63dMQF0fb8c5cw3niHbl4b657qqq+gMM/2OfHu3vXlLSRQg4PZXWUF7e4QtZ8/E0X6Ubd/wSM1zDEcWVOeGdj6SmD6OmWoAW8sXsQusDoXNg9TFfsUIemtFWZzJ+h/zQV1scAtcZjaUapVRf4vIW+3LYKLIYVuv7ioGmPD++JgLUx5XYxz43xKjvurTLSHFNdcMqFY9/ecQIX0FX6eshAQtAUEL8qFxiEJIcrFsUIU2NbL7B4z1C1Iu8hyC8QylAmcUCvV5h//SUIWRz/m47tPdpeeWesnuoRGj5YPv3RVVo2r7xeHaLuH28/o12QDtk0O4De8xzWEahDdW/xia8zImoULURA7jLxKr5Pmo/KLAuleogFyNKEugmrzmKzszVauwIT1hHKbZiKbcExtDpf++2smGgZik5mloC3tMznnKe0XYGmckCCI6nTW0hhJEAkWF+j0qXdCOt9MvBlUIUHrTcOXzxuomwccS+dSExW4vVmS4mOMFIQEL4cCMtPZJ2MciHipyLT4KSH/X/njDxz0vGevWCymySEjp7HexIB7j1YlDvyrr98ctih6JsoQi9MjMk08AAfakyA5fRPSe2TS/W26TLCLCtYvO7kJNEZqIHkgPxBAyN9CTCCXFbsM6ufQxqVe8DNSH/OGwXGxyeR6In/YW/VVTzYzCPWDysaWImMGup46m+XcVcwOGDAOezOrg+VUzoUbgvqQp4N+s0u0fKvX+OJ6FryL80swnuujQa2NxErghSHkBlA6kMGUhS9dHNkt3oCF+VC5DatEE7HdCyZAiuEl0xh/IlFtRDPTeintd6gg1wCy8xZjpTH6Lqgz3p8PtK7YM8o8UgLzUF5+mcSUIAet6x/nOvxrhtkc94cvu4qMIiquBKLJY89G+P3piWY6t/zww5j6SxDkcU9aG1IUf3GEH16X0ylU/dUbsPud5teJn0sOSDv2OinWf9z1zEGcz31KZC92bVuCC7Wkn2Zt0phNFtP6uOCwg1+4l61ALRflTbG6hww0FJye4QEL8qFokX+TP5vsf72uk73a1ex6bX1HJpis2P2FQ70tP1ZNwdnkoks4dpl9a2Zln+FeBx0ZPTfXa1ptpoVsBf7hNWL1rszmEiQD8I5ju0mty11FIroWcj4s9axnRsH8C4h5SW4VFGNQvt7zmxlDQSF3ZLX1Fd3IucAOicRYauOStmrL8Wk7RTAze3PncKN75xr4po72F8huWtrg7L9wI4kHaIOyHjEetchwsbU5PcICFeUCOojO9S4Mt2VCaX++CB4ufyoRhkVp0YLLK65dSkjfmmoTrIA1JHb4ULqQKJVk9AyTgCIqglYb2buvexh4w2edjf8V4EjV/Y+PpX1SaBBPZHKZKGoKfSHM/HjhamuaZfdxYUT3nn9MWt29roOSYQewxbibaOMEpXaeXL3mNr5ECWQ+ozgHHtritB1R7/dm74SuKOuum3SZH224JLkNz4rXXTIHZGrlirJGnle2BjDlivKrYXGiY1lHoBz5Q2uerodubCISfyP+jc2Qd8fSi8EfT0s8KFjMsTcI2w2N4HKKAJC49himkwxBE4u4QEv+yFxQneBzOg1qN4TDLx6sgsXpic+1qlaPzALUP6URsL3Y3xWDhVXrgJc1NDWVBj0BFPn5H/QgVerwWa5KkmoJvuXshxNTH/3SRQ81tz3FjBSEBC/GfZrBr+NEpE2Iej1IuzT0i8I2ICKr0teGsGM5iX533CIW5Uy8Oz8eLc4OpPYKY1HuRiiIFHZPVGmuUnbpRqWK+9DJRtJdiXmedEElSWZbYoDm7B3YSqf4GNAFDRou+oFv6lcuT5JbEB5BItTJ5roBZ3/xwMBw1UN8eKCU7Y/QaLmG6E3I+Kx+lJRvUOyEuN3mNqOEUAB6LL3tKHCxsz5SUHj51yHky0C8EogF6R09wchzmGDmIKdqDrTrxt8M3+So3ZOVlv3Rhir2n1TeywN+GOHAZyZJPolRPNfHhUtalFBq0dAYDhqkXFJCV+pXVrunhbQ3NrrluDdJ4x8uoYnpgtH98DgMNGtNsn88VocTYpLXq7I8Smq7/Wd02zisMKXrNw24fTS9D3q4EobdIo2EzjajYbM6uzMOvUO+ZufwNC7aDv8IshTQJ272G5Yxt9MIppMbGwTuw4WnG04jH0rVvXEzWQkyml4APvM/PGq5bJj30v7t1mgFgD5Xv9QDiYx0K9sqaDh53z27AGIb6uUgJX01NtivgYFT1CNRvLuWa3yw5HylBZoAX9c8fO0qns29usShTw5pxH62/sLx4FIlic/avMjNw1tApxcamMr/m4YlmIkFWHRZfhiWut4rHzyvk9werFIS3TR9QfxpCT4q/IrLceXXkh5Y3wpB7eM2AJB0cBIdimV4MqBeed+Mx1jzi0B2UlY7J0tDe2xtMinhoLq31fS2nwPEcQcg+56rOvZQvNTYQerKm2IVNCey1pVLYvb80dEnBOkMbbQ0sv2WW8TXfiOUthLp49wJLd/3pnW0O0YrDuZvGPSAE5jLvD8IzwBzXvcOfe7J0P1QJPdXzVpIV3fDC1Ap9cPgJmXnU+4loMHulA+3IVmgIKFG5HeD9x1Od99pe9atPoMiVoIdylu3TGxKX/5UMZLFtHoWT8nc7y/RWkD0z11fdN8+GtTgVtzGuZCVfUibuMVyxKZLLPf9MbvGBiRI4joYrgKCETePw//7Urvf/74oGYDvAVf5N9q3oCKzpnEsvg3epPymOUJAk0GwYMeZs+H4kVjIX9aJDgii/4NLkYLOznHLx/Oii/Vm+Z/WMIL6mz8PUovNOFTu08eAhDaoHuO14sLMP+w547MoE0pbC0UbGUoljL1UGIJ61/GIAHvUNbnhk9u7RLzisjEPgIECshdmUgxhEig8prqWI2IfTSjh4ikJBypZAmRvIDuzAIuvEH9pmIDHN0qYAKXdPzsOkJgrD/mNzeDX8uK2FhB1ntzdHK9004TOvlqWFrG/hiaCe6xIB7kqFscgSSFtUU00dJ/2hqujj+5SEr/OEymr/QhMMa4lECC1hRz5dNIJBsGmKEetCJNnFFCH6NOb9w/douDxXm5ipd6ySHYXfc5Idxdwz9EM5Yds4Rwy8uRaXkVvg0XklH8AJfu2t83LCJS5uOA16GEchjz4amzWd6i50lhmi9SeQvohr+JqYHb26uVXq28Tqpb8DzF5aozFJbaNmQgb8yCqocIKLjWVW5A4ZFEYCNFhsbvsLW/xzyacNjr7/fPL+qZ0zFJ9R6S6QyAzO05AAyXrcN11jvcXY+SbHPTn7055eoMa5O3YHB+O+9BlnyvTqExINQ7OlgMFWJwfwy8xLKh28A/oIOUYQ64wtD+B5S0G2ts6kKj1XSyQIdevpMd35DR7BpI0uAauuRM6kIL6x3INDMHwNX3xjPc5dEn+jchPkroI45FbDofhw02au2NRGd+Pwf+DDtYAKkFDkoX8MU9l434VLMXerusSWu5mTEltE6S8DZp72szzzTBMhus6RGKzHyWV7sfSptKIqEBiWbNob/n04vrTcgL69NFJjrGsm0A6TWJqOKEAJDsq6MQBB+w7dbKE2TSmgT95wvE+wRtmXi0vwqBATmF7ndvVq3QCtXtb33p4NUE2tM8fpeeOeCB/Xun9FTp5j/wifQdoBsoxl/6MSlXZrGvcTB4PxZvndOHab/+meQETpv9GH/6BT3n78sEDA4fV9fBGdMp/akZyzqykXogPM70VtAuD+lOT0n0Jc/USkqP2G++27FoM7NqGmdXQB3D0yiCxc1cqyQar6SnJA5kxyvKXAX7jaLlWHFZXUPLdkrUZ564qvjiz3ujP3f4S5wjOZiYwwGKhYbOCyXbbSgbeAatYkQgd7zkztKJSxIfP44vNqa+SnvVRxrTNl6d6TnpvyXhYaeplI4NLF/rnsn0/1Axkfe9PguD+G8jO16wz9gJjxo3j976i1wW7c5JXWw53ymUJ/x5++P/ssBjJy5r6Wv3kilmVCU3DJhtbvZpgDy/s/3grfZ3rgnsw2g8CSLQ3CQuQseAw997SG4L1DO+K668+9w+OP851lzhtIG27ZvOtRabXRQXi5p8TQgCJ61Un2Agz/QMQZt12n1zowpR9iFCpSJ4od9hhwuVGc3E8gGbClMk5Z9qk3GyLZrtXDH9GHURSUlMp7XrWmREctZZENXqcnO0SrDx4WXMh1/B7yLhlvMMTz4slBvgHrK69V6UTbdb2El+Qb6VoymbozscS2Xr8yVzIi06u3SRL97Sx1xENHPIct2DalVdll+czliuGhJcgTDUhVh0zC2reSLheiW2J8LGtDk1+5e4sEjfchcx437FRwFMOQfushL9z4B63hsLaqTMT4Qbz//O8GbD8tcpzFKZ0d0FfVBOhmM9Wgo8RvNHzY0XVJUNC4XIAWiOiXUC5jZol5tAdlzpDPxj4kDdIFhZ1SZLyJmfRm3HrCfnbr8H+KPoF6sQI4iau2fNNU+5UZlotn3yu72FGpNAeJLXdx97hB1zt9byO4F2jPsIy/OX7SWcBxErvMrEZjGMfnmNjjSr9szWZXR6wRz2BEO6ZoEPzkXpR+dhybf5b7rxeLF3szt4aqE32p0YjT5cSeBP3dg1trKk6kDfgvPpFXSvz7rbfo8DWrTtgVuXXG7hOvPqH8ppthU4eVFs4sflnxTza01+i7xuiMIVxehyGnTb7AGcpgmXqVL3S7fh5T+kh8lLNx6xP2vT+Fbm9r4meSxih0Fa8jMKug7yVBYLS9LNBPpnpvNRTzFzBfxFxPHvRYxdIdQK28xxAnIyjAEyMvXNngb8UWtZYAUm9cEa8E1iVkqycz6q/Irt2/H2vcIoptjkYp/D56dWwCs97cOg2O7p64FdxbxwJmjaHnA+r1jX8yPB9hnnqKAYWDJlsaU73dewG7CZOWXhXBWo9Lrt0c5zCeuDvtDaMeKc4UHZuuLoKRfyqVJdyoLewgAYxdE8sTUyOlMzq2iHnZV6denItcg66gz7Tgm083M8YDYiZgCdKL6jSjZGPktLeC7NP7USlo2DqtAGx65Q4/F5pZVix5phFC3EZnXg0L6w+rcAYt18EWMn/tuOpaiuTszfRUO9WokqVDwrof5NK/dUc0dyF2l98pChTEBt3rTrBZTWj7AT572L/iv3vSouE7mXCdu9b6WFjdHnR/Rk34uSxZEN5PRTEJWsVA+DQxw1s0Kh9ES4jrLParCoR4vI/Igo+aDTQxAKumkukG81U7stYTfJ8QQ3ZClxpGsp/GJo2C3TfsiAxJhc8qLzsM6Va4yxxjTVg1YqUkSIgaWGW/MjvsV4M07QkQInqHkrmOeeDojN6nRcH3174c2ggbfbMm/sE6mP4lGq+xCS+Qf3JpOkgsJWTANs7xPjnP9dSc3zl9f1Q9dNvUgEVHljCpuBJVcKQlVMdFvz7DSj5IMKbKFe7OlKJCTwz0qRwFUq9BdM3xBKuFId3msQY0wPcLRdkMAraTfW6nMGAozZoF2n/xMgdwbOiTEyY3D+LCt9qycHrkY/NSaI12b8X7Y0lN3Ui6rQa0vN5VGEXbodwCqpAerq9VY0KUBeJXH7oD5gXzwqxjen0d/7sEsCkIba0ywnZKhm7yfmImryqbW+FhVs6C3hirgRX9VprM2WwlkAIBLr5uOm2HQLrkJww7JVUyFQ9nIbheASXxCmNFeE1xU19+ggBdoIHSu/6yvmDN8AaA/hJe6YamZykq2kSHGmiaGBj4v3iWNh+z0KU6k5q6bn100/0HMBnU7B+Iqidr6eHBIMh59xQlxGI2EYvNuvLi9f5wloeEL4cAZoa/GmpU5+hNqibmXShzxxV71nTHIfmOc+xyvE9fDpNvFj21OT3Abko96CL+FjgU+3O54LQ3/32lMxQ2GUu/8+mQIN27jzG20NOctajdPnPcu1BziFTqOcvfftHrkT8jgjyzVt5IjIS32xgMRHae4ZEherzoNeF+VC5DhZZdTxuY27fAAecbU5IoeaRzDqJeCZySkD1TxANQ4TeTmt9go9j60RWrTIpJn2etrwahqYjhvnDognz4NZhgTQnjkvKxvGSAfzi6AAD+/ObLo2cq219u1YCCaFXsu6P9jmwR7u5uKbIcorbJk8c8lN78abTSkVVYKR+KD1uN8gjLR2jt09Tuc3KiQ2cbLe1cU/50PawkSgvQcda8Uutq7ONkkBnLlbjWKNhunRsGoAoVxqDif5l+kbnRMMGJ8+7hdNW9XEXZrtNqwsw4y8ES/IqssjTGGDUfaIfmt+9pVGDnalgYdGRowFKXsCreJwRO2LWO04TtaLt9cBytCWr2/6T3LtrBFnTfv8QZYgJr59lBL8g/L/0WjL2u5aS+7EXduaJYJ0v1tzBfMk59XzSzMyquHWAlVWkRrQuxxRDQ0dxQddI7wfWyIttBKGLdLiaHxf34+taG0+JHoukil4nvWrNZ+M2F0ph+Rh+4/DfouwuNBQLj2+qTuQgKKSEEn5a0Us3hQDsppmX+9+rp1fBRL2Loc5/Hh/+C+ih+e36+cg92Sexn1KDzfYJnZlBdFLYmYv10cHhCowhzTfXqqrDxWEvNEDVzwA6+V3OLXlB5C+wBzUcdnMuxol9YIPn9LBCwjtx9wTxR/5Hpyx9i0Qakiuw52R+cvffb1Zy+R3UPK3GWObqKELMU65+Jdvh0R/aWGsu4Nvu7JHNfU5pe5RI9wzzuh5/br0wOr7qXjV9ARks5P3U+uoMwcQ3HQd0BV8UztRPnUcdty4OOKdLlylWz58iaejL9S2AOMR5kUJ5UQGFE/3LrVJaHPDyHKkyHt9RnusXv40o+sOMFdkjQrRAIjRoXLa3EjQKawqaGblCG8cTAinUGnYX4o52h4VrlMCYf5HyhdQzfS84PlQWpk0Mn+tdlruXw5YJVMH4WW4L1lcqeuskek49lcI6i7L21ZelK4eeso1Hht+UUFb6jmmBGaPQKg4G+sghroYzWl2tKdzc2mSNsccQcMYtKx+0seog7JH0IYxzkG689WGecFDdVv0xHUnCjTA3V1BkaAK35fS6jLxzqvtMVpHFLlUAVXVSXSxx86sPan9grCIueLhw24p+MqAYSBpTupssx76eO4cGd11n35n00Bsv0SMVKvEY3SqonL2QfLHv+TY8/HqRhOqSGKOvbvsxYVu4fxWSsKH/7TAMonPN16AMbNuXFrL/p1wdUyBHe2Ib31ced5FCM1vO+DDF2kr8EsE2wJuD00AeeesQPNagtiFqp6U/LcGvwI4z60k4IxWtNmEyQ0iNlUTjhXsVtmCIZfnLMOCOBjEaKG/HJ7Rvtd0n/x686Bbg9Pi5I0cnxdOfgk/1csJmHJrCZ6WZtgtaGaTDla0p4u8UslE47R9g5Wu18i4HliZ1YGNmN68WEW/ORvw3wR5vSMleBVGXQ2N2Y/8vZWiedllaCdZOmIp/HZMHbo6tBiPT09rIdW2ejUfYyx+9pkNSLmBJUWn9HE9pfLJBwPyc2Z/YY8MvMIMDIrGgMLH4R0218/fVGBtzp2qU00q++r5e5peYNCPDu+v9tbfQzUqm8FxiHcxKSrH4P/BaHO7Fh35oeWncX0sv6cJNlfHcb+YIKj8fTopmUaKyIP1bTZ/1KbhlTQ3X6lJH/t/cQ2bB+qjZ3ZH01zjgJ5SKEQTi03OjgOH77EWkoDOE9NU/CQv26mIkdRUDS6SU4tn10vWfMYHfB6rBiwW7oushFKE1cJn5cAr5TvK4ZfxfOWHOWrxRRgbUXCA/B3UBcq2XT/F5tqSKw5re7TPplh+k3neqsfhCoZyLHXzrCDX59Q9AcwRRDVsTTDSqbsKUMZAn643YwIyh6Uwztq933DduxNTxcGyPxgt/U4T8C6UCioFDJ/jOigkwpPuivbYYRV0xf4LB8VIbGYkZbh+knrGfOToaHxWck80QicCw3YxrgXqOoI0WN31Fwm1lt5ortxSzg7GBOXEWcSriCHqkhG2IcnykTlS+bR/lJu0zRjTXTwoCDJFQmUWxZ5tXgi+Gl8LANA5LveiLAgHl5hSvmEvwzIRYyeCXt4OfpYf3H4+Ryna8fn6EIdLAVdEHsoEX+O9S4KSjQujeHAhEowwxNnj1+dT1z6ud8dK8vrt1/+4qF8Ji6Qg2f9VDG3LeMgGu8EqYYHeONHbPhozVJBTMxRRFEMAhMF0Z9qYkKyX5gPelNLj1Rd6/hhw0NCd7YdLiFhYQb1A8lo2RNwMdVybjEqVWbXRWCc8I8QSj8jRTrqGJXRjPzXJmdihRGbgyefJzkpAeacqL6bE8VrFrCUJAma4XJOnrbM+3ibCOjEKg26fMus/5u5tRP4UAgasaNAFyIOKtSmvbE4T8O4NuXKwJ3/ALHkwexmC+EGnpanOJ9I9hbUJbCd+IbwOoH7Ez57ehROIkKCmCP5HOTja3LhyIRRZve7TGQOWcMlolQCmARSp5Ogg4+GLkmrmETYNotQc80XiUL+B+fGx6VCjiFsjb3ECSzgr28CPSes6qz8qQN5Yp/FZ+ZLxP+GSMzQ+ZPRQfFqUdaD6WEBBafSHn2NF6UHprilyJOYj3vI3EA344mS7SYhxDogqhcqUURlk00pLUp2XpIXwkH1Gza2HJzP7yO2COmOOf/JT/n50a6OFSrUfohj7F1rnJmoGU0dfi2FX0iK5qIfh8oy85kM5Icc1qpjPOV2K5pMCkpNnNEYRhzYnlaFP2DDnQMcaV4O6huLoSZQKJTB/8rNOtOUo7KLZ9Xytwz9wpE8MmgOQpqLOUKHwdKkSUZlw9newh14nEHdl8dn9iF5MynqgFtm4ftD8n71J888Q+nrnUQu5L63dDA3JbRhWlhRfZh8jkhtfBJA336DOxwpbxaaxWHiHSX85JstQO1rjayqkaCpisIgSxeG98B3x8aSTnXGVCIxyKDelxnJwCH9dPjKxVQUXFfKbQ2FUdbYY0q6WQfPZNsG/MeFZk4auz3ZRGzwGtk9wbpWs9MXJdWPhfl/Xun4Ankqsm+75BjHeSan/w95XxPlLfLHDF+WDvdDbBXNy0LLZxhtfpqjf2eWXJF/VpVIGl0J1rY7z6i+wpeJUYjsYHduGtfwsc3Nt4/vA3BLwo7APual/xmQ2YKUNfo3jBoZhOh+epPJbyuAjlPaNcZcrfM/GeuKRrabiboJWjy0CIKlAP9l4vZBdykxqJt18z1kP63WwaJxn/6C4K9w3WG+aQ5UK3mltwfKZ/8rXAqswzIAjGgoQtGrfjUgzZ2Y9Xmij7UuA/vQwbdeW0g4p/MvOTfqAmSgkmodM7MB3fOHGlsyIfDYee6F0YbzSk25yM6vplXWER1cgCEV1JqKHQSfxfxFiYDpp2pdZ/R44sCAeO4zCtbRlXh007UrnrmsudbwvRy+Zf20aQMDyhBIBQddaEf5ywUZ/+1bl6XOmSCzVg6yXJj9qc0C9HZqcM/Z0rkPaBa+bBbkhK91PM6kZ7Q5H+l7Ad1IC0xVNJXv0FYlcnIVuGO7Lieh2suZgqVaOzwn75hiOoFnByEFGfJDVzipzw3kR+whjoj+QZI1PPEel12HVuAPCQJnncfZFf2IfpuRs9bTvF7fbKIRDhoUnl1YBmlZLeuWJzgu5X4RaYfqCNfaAqwwdSOsXf7AuDCV9q5CFSC6xx1JFXlIT23JSoTRVrQLgPfkmagWYrv+avEevs3fiAlxRBvBKR7eHwzFzTE5E9CNaC0Lxk7OSaMKDHZd21Xfs85eMp9H6imLLd1HJdmU4VINS50MRFFeYG3AqWFK1NsS0GoIkdutwU/3r9nO+l3QJsQfulXRvd59VbIy9y0GAxpeyvZiNL2kz/kXLNRvLZaDIc0/3IOAobblUG/3W4ocefcU24mlBIP2uczkZsKpEjd6egc1IWV1MVXiRh0dPer+qr7tSSyGQA+h/upIbigZTlNvWwG8y8VAc//iB2ZKQKstENBMABoOvz5vNA5hxp+Vwoy8oAhUsMgnGcHlx3lBHt6qAFmQuC8QQ7qAo4uAdJdRdwWpwugeYQotP0ltfbCEVdmFeA1QgErchYT9FOcg6z0dNKsQuAcz84U5eb7AYTsg/3Ba6YSVbJsHUGOJZatAI3CqlQbN28A9boxSBtKTBUlhe9xswc4YrT1Fm7mJKLP/+204K+wc32h93PRUgwK2ftCFUswEdu3HkfjhXEFF6Vs9grOl/d0Et5aoaRaHgOm4KTjOoijQFC6TDNQkPXR+v6FoIY30c9kCb4dMwC28dIzoMC3Pd5Zmyj0ZbQsKC2S03L1rNabxyEDuMHN8m7fyoV8UFchdc5SyCQuqJs2GGt7TYrjTVRaCxXrarckoJqDr6qoEtS3GDTVUpLvehAI5CVOr3okN417UA2JbMzAZ3pyHNOsezk8d7duhDT91ofbDYrRB3V5bIR0q3wqWfJxmcs2R8cJK045bwKV+swA8h8g2eaALwk441ixW08vU1ut1qyh1Q5kwzMxG8etbFjjr17NVVkhL6CjhGdogy0LkDWKbAORIYHxeB6aTMAQUGu5AZKCoU/yR27hnKgRSVI11A4GF0N8Ah8ASwvG0KIU+9uWU/qWwRjVQaLISJO/AADCLvfnVNlyGtap56ckbTT940t43sl9IVhxuKkAwTOJ/htkXRR+iA5cN1CtI/bBhJIw4CjyeXeXe9R8bbYXaFbJKNOSvO26E+7eX0rRm6ZFSJeuq2lY5XzTaveIYqOlPcyvK9O9Skj0PtDGXY55eCUbMEIWL2c+iMddvuLTVzh63yAfTAAzWAi4JAb/1p+m8R4JV7BrA/cr2r49KhHNFl43TC5CdiIpdz5I3IVjc41DsnviW2/tjMxTpWaKzHJx0I46k04wqkV0wlnwwICYlHOC/56mXqT+vIhedpVKv4Vi1POVVcjpujVdSqSb7obT53xanOaQ+k/2AGac/GYdL/Svm+wUmyyroaCb62xj2yoVyvYy9FAGRz36z2QE57gPa3LxWbhwFCIWTyr1pP6plTiN7ADTKxVafHQmt47Ok9U5LTt2dDiMJATRb7Q+3yBucduuBuhjZfpGSXZj1hoVPYT96qI5WkOZGe91diM6cG3X+igsVzdlXBjjt9FvpsZ8LTddc+HdGmAlVkG1NUhCXyK/SpfINxOg75slN4oTyxYVB9U4/PRELuhYCCNDf9JUTNrQq8PY+yoCAAbr899v511NCWzPstnmEKzWoehzSeFHMiihQ5Z+p4QTLYtbD8PbikP+8AWopeth98VbNCov9vOf3iggQDWzPp7P2j7pAXgNnTGltzZSf3L0wUi+43O51kzaz795EXwttBJafwXdU9o3vGS3x80iZ9aNwV93OjQYkjXJIUS91FFvF8pX3Fefj+HPzk9eV3HNFfIHU/JVOKjIDXsc+6V7nBVnG7k9h2huiV9hTx23RHUh9addrmK36/rozYj84ClUgSnW8iMuSv3iIJQzDjebkiIAAvvs0IGzpcVIymG3cCYCe13/DdpsO3rfCgm3qt2+yNkdVtFSC3BLxHiCssnuXddnHLSbGoue5ROrnJIu3tyTCkOOaKqm9PJcTrGIGjCiMsnKddw1KwF5FEXQR0IxmS442287rrN/sk+BjFkCPjGg9UcZOh34f+brrxIXarppyXTQIJVbOo3RUZ4I8q9qe8iDrBlrBav1zB7uszFQrSikbcSAUXgYdk9SpWlGVEB9kfcn1PRZU7JfbtKWKBbHrtJtbe4VVG3+aaz80WI3DX9KTahjKyOTJwEMA+a5wgslFRBcfADQfBTCtI/eyZ5gt0LgQrDx2K04fg5SVCQGw3PeuV7X2Yzy9DWpBzQd9gvs3uTAqvoTpCbBrpcFhd4/n73q+H9Xi14pzTgbOVXMWZ0BXQxuNC7jyUb/hPQprhljM5TXdos+2j0ClHRGOFBnP3jS/KB4nO2D8eHqvaPBqxmNz76ISOmQyBqbsh73olBg+AzOAQLNnzelAk1sRHWCvjjkfJIPKUoIsQmdt+2Ujc7BlaCIH6nXhyfeRpIsfZz0hwIQ63XYHGXh0vBtuVmOA1uVUaYYeGjMYwKZVXKFnHiHct5fjyOcmRzorHSL6fPyzn2hJpMm7T23tP+nK9juiYEMZH/NELsbT2nrB2rEE/3747jm2X9ukWQ5abzlmnsEypUTKuhuEHoQ0QBzHlunuV+9h657OyCy3f5KrZ8mqEY//+DsWOBObHbmnjFvPj2XjnYPslx/SAZaTDVjd0S4tS1HmHCWXmCjt9dhZij+iM4ybCtIrLz8f28fhozFeVDwcz/EuHDcq+WhL9hRgX3jqaRt5gv7d9UtQATqOt6hUHE9A+8CHrw93bgK4qqer/7Lxvaal3xVCM80Ug4/ikxdTtvIk+NznWUIdPiYAGhc827HRh83QCRWSN3kmoNU//iPvmoNv7mB8ct+B0yFzvXm7W92o/GiobNWPXIHxD/s/Zb5pKfP6MnOIGbvv4RN6NTIQimJStfI4eu3PHoGrlwmjN3vBfyRRtHHyYvQSf7w+qGa1nHsgxTyAbTA//qT3Fu8ecbe8d9Xf9JoLgX/QrT5Djt36JfROGSXih+y7gknlB3bU68d5LdzMgYgSWfyG6bRTXbDqwKfPf46OTnezQ5j4trSLJZ0z3zFHysnFuCwNn65KptT9+5B3upaot+beXrQE4/yY2KJbKtrbUVIl8ooGSua7X+8C9qPrtAsLxbGouL7tgBVaDkF+xRjkZEvyDPvfot0mR/gRoWtsAKKLxhx5vTeh31CXeRLD+pnJ7rLP0cIlB1mE14Z28ETsQ20XdfxmgDXITtJJCwCPz5pv3GUwM7bcgpbNIDn2C4eIIaOI2sbN/lQ9zYVzI78v23EHB+OjXWNQEEgdq+d5hIX3p9icL5ryC1tElt8nIlQv89OH9juS6QK6QGLFoJ4RtoaPLW4CrkMY6eWeIg5STUMUe9swhVt0Sd186VtmUvvCbQ0M8SVYzoeaC8nNO2XNN0vPEeivIggdvZreeY3dwJ5juNPn3ry/sRq0bbAo2iPEDaK4wfqxOOkYy33Q2z3ipndd/Ez4YAH8eBUMYN3qbG2V6jfKcHCH9SoLMB1IdhAHaJXaH7Qfd663G8KvfVQ55Mgc5DaKLYek2YdmS2rCxQbdco/ltZ+JjUQwISZbIGw+MInJuCJyJljyH3CfXdqVEYMdQ4KyYC0vA69ra6argEqN5euc+7l9iuX0B1SKow2NrnC3XJE1yx2IdHLRjGfLiOHb3XkeMiXdg6LIGmyx0CjW9ssxr9udT9gy8S6S0S1GlEHglp0nKzKJ9sndVIMR9qPQF4ISnM/3X2VoWtGOjyvOs3b+yaBgQWqKQoP9sgzeorBGJcAcWYBQ3Q34QFf92hi4NkQblh+WI4jOQncmBv/k3cuG2ixcTLtTln80gBowzgFppiN0SjvIdJ1SoF7FmMv9W3Hyuj2Xmq8tMuiJO1dYkmrMFln8Wn7X9JkBo5Q8QBvNpDxENTAhzco7jF1wAJzlqpXdOMvudlXvDij9B1ayYo2sb/UUU6/32KZjYyAyi/25tIcQxtrtDEGC2TGsFmQyhdlmy3grH0/UT3NsZLBMuVNR5f1zwv1fPBtJBDZJwWdarye+CwLtDYBkYHthZrvY4J2NHXqSP+OCm1LcZEYirJkLIlW2pDwLtt+OSmABw2LGuna9iqlbrES7tiuELApqDUG8e9BrGG3oN2OqW+O8tZrKrsBVWILAzds0dByzslpoyVhdqjwFGJ7vxhyDv4K6DwMF3YDG65wwhSSnWiwriicAKyPlcj++5lEhIUHVeNRj5bL3thdyWn780nbhmYX44Suq/k5NZHORmMCHOg3YgO91M3J/4WxF/OR0iYxT/zlVyXeUGAeXspthASWVzZSATlGE9f1hEsn3wEGU0QdKE3W9gN0qrQKhGhPtztPSwpVT5TMAkQq7mALYoDIu1SLQHRhBf84txRLQkptm64P1SINCL6y8kN+aDpMF3ME4/m4fCldqWPaPhJdz79ddWyraXLfB/qia3DWqxLrTRvi5KY7hnIbCgwuLRPCOaHCZiDjiMez+AHPBgzFravqiUVbYsIBPdcyY1JAhnJ0w7CfoXuDf2326Fhw9wRYVqltuTiKRJ/Z5xSQY5uDvRuyjy5Uku5pIbMCANXZEQ4faT9d/s9HaFCuTtA3XcypomfoN3Ko267QwZlnAmb7R3lGKkj/VvZRDM/1TZA75Ylb0qDKFybuMV+YhrfQAbFKP5QgORVzfTposR5BYr1mOTr9zu/uI2WNcSIBrh28Rv7wpW1aDMQ4e4Hn20E0PFQjVHx1XXA3v0Fb06yBQpzaMuZ7AM05nJ+xX+JzDxXvOzCO+Ogh7agr3pHGIMUHcyp++pPkTRytUNV5sKHF4u8YjtwvKOE2Qa17Mtsh99LlbER/ITYWfNXMCQImFTCgcwZVc/X8cwjKSbHtkGhI73XGPmRG0tnVJzvTYe7tLbEHLeRsDXAxD8tFIecWNROvR4GEO7eldm/Zcy2JBF4A7Gmxdoq+9JDXAG1RVjpHZQtkZ7o25JjM2RHuz4B8JrN3l+0mgrQG33qR/sqsUdNB0sfGYgsAozbxaBRSli16BwrrS05E1FUPvriEhVR3TEZfWZbB2DUPjzKr3suRAuSqi2X91k224GxFBdk/DbkxBA1ky31p4WIj/8Gq+Bzi9Ql0twsC5XHLMBlGUOOyobcZ/IZxG3caYUdbh804psvNuk1pEWOGzRHJNUpEu6LD9KHfDZ7IAACDgw7A1WXIrptofMfhSomHrjyWZtO+GcEoj2cD00SoDYRg51h8E+9KOMEIcvETmDDpyguOoMmpSXvGI8UJNdIi+hwiXyoEOMsOrRUTRjg4DSzwhBqsim1M36XbVAnqG1cGXuc6SLTVYlyZU3g5WEG1quTo/kJqq7eAeIIsTTU6j6/6gOmCfvVO7FFrF+DygiLftyM4LoUO4GaARMVtRb5Magk25stn9pUeWVOkf4gd9lF7Ne5It1Pf1nfR/ntZ0TDpj0fiiKpdMKhGugCmG+18ugeTwgFyXuQ6s89EvD5zE8UBdNqM7c3310nPKfJwzreOmMdL9KPzN3/adxYEJqt1fIYlUkSc9UVXwSqz2PmYrR6i4cE7f9e2TwqdG62mSeghLFLp3HRO1Pdge7LliS7P4bzkilLRLyyZyFRqGDm1shjlRrATzx8UBStEYNQ/EV5jjt4vruLf7ssYax3y+e3in+A550+hwFWRUiDcgc98dguD6GaXM7h2ATt76xRnloVcu7Y+/KE1mMnzZ8I+T0VITOEYNfmaDyjpHXlQaLWA1vzoiACFXmrTZMuO4r+k5JDd+4XyfZBIOdW/wjQEjK415Kc1sd/nRY4SCa8aIfAGOVFvbs/eb6vOtbv2KAReyj0Nn4CPKlLgIflKakYVTnJ8F6osKtspZijJuX44SwP0K2GrD7OosYSyZPKUjUJvcSrIEM87mwdLeO4gvGXf1hLpmrUfMcA4ZHHGKXdgm/fLl3Av79fy4KBQdEuxAAAAAXVrv7IncsDS1gRNM+/PtUTTBatVnJtf1UzKhifd5xUSLOqRNxmBfgMqjCzeujbjBkEJRJ/H+XAbcVC6ecaT6zaOKHU0wLcJMH+KeoP/U4LR734y5vSlW8V28hKxMFd3DVnCOINohZdzLnTJshz7DaBd6jy7MdpFJwzUTvyFaGdQYpWKBFgJF2//KoIfUbXAeGd3LlqA1R4c71BBvEU4g6e3bzSOlpp1lB4rC7NqeB+NBEqzMG0XjU3CidKA+32TjbWm3PVE66p1PU7Q4D4j312gfo8dfCwSLIB4+BxhpT+IcPpmmc6T5J3CV5rTnzFjmgBBlYD5FavZrCq3/nzSCnzJC6h8RF25dmlDacKKizUumMgsUq55kGwqE98Rb6e/7Y63QGzYkAHyk2bikhlg/UWxCunb1u7hGB+5BOj1ui7UeScLAMnHQOXjgMGt9G4ICBBin0y0n1Z1mVugW0tPGWh0FEPu+hbf93005BycS9RZF/d0nl7gSzaBmv0WIRD3JT8Liaelx36DCr2QHCHEi9ixitncXwbv4+jCe5rd646iexZoW/DEuv7WylApqRdgLPqiTDboPfBpU8nekzUn56OSthbkw8p/XSUvGDEgW4mdX5P4eZ8B776BXqhK8AouRu7OQMAAgop6FzKSWAvNcFJ4SIJE1fTM82V0zeowCKo6P6fPOfSY0VzhkeBnW4e+WKdH3JrpJrDzrMsblBBhq+LhxZtwB24huCAuHn+XtmioQsVtOo38lb6e7N5qjnNGxYrKOFOpCFaJ5q/wovuQlvYGrZeo0WAvN8Dl5nWwgmAAvyEizCU5zBXddzRWBppLXI1vaJhFCSAD6xPCMXXIP/6uLhMxg7amYVwenUIEiEqzxIYayI1dgXHtdUA635/XBdYB5qapishSfppbt8YErH+XPd6tQEdf1zl7QhNoMcngZ1rzu6bCbaSoc4oKfLNzVng8+5JCuyNS16svrr73PoK+A+BWhzjGn0ZajEvDdekmCZS2J7hA2ES+HMi9Sk9gk/htaEdEEyzIGCckbwrSpA+VyJJl2YT0A1cNeRZjW6Loi0Xfdw5dvvaogbtTvO+n1QXKEMZ2NiRbOIygnl2igQYS9gBH9CCP26FIEtvaezGVvna8+pl3WbjxQgyq9QAW1324gHW5DN2qSp/NjAecqvOJ8zvrL7lHlZL3yiRTkiBLroaZqeVrvIwiDF/U32/dKQaGk5GhieTWcMoJMQiOElEnzavfGGO2JgcwInYcCk3eRjv+bBCXMxYcb6R/u0O/5FOJ+/rzRVJ9sMg/2bOR7mQmDw91ugbXWewjSi4Tt0z40b1wufa82BlRyJ5M7nW01Vo0GuNVWge2eJUglXvXwUgrG+Umx+pk8bfUU2TjhvHo8mA1aSzZkRELmVqk4Fr2t8UedkSTVaHVFWIGJjqWo2TWVk3Z+572N6RKo1CzCa0BzXibgyCgAjOMynuBMHdUiVabFUY9gfzOqO6yNHU1wOgQn3RitwtvExkaqdE6bxwF9Jfsid8YIzTERENO2rT1l0LiM74CZPKSRFBYlu67CRJMr8qkrrFYGsgVH6xet7KX0XCc7x5CezVBhIYLCKgOdtQnn9HFdvHKIHpnZ6a9DhB0rIGlKvpeUmqWx4nJQsU+0dP7qd0c0yth8nkaF0mROtsumn4/MRzH3DDJtKUkJ8kk9gHgAZGjELlAbFUwJhRj/kfIVkwT9uPebOVrkXs9NjnHKs0ClO5sw2+fDZhkoBZWgtHWjrxaUbgsJzALyUKES7m0wgsDEnpBs/XlptORWiZDh+ypxsoMLuIJBYzRuyonN+CIWJ03VX8/izLJvsww4a4zz8OosDeD/CqOB0mTtyhTbjq+4t/8utj0ugerwCDGR8uBjbthY7Y/0vFdDmpEHJDd3wbluqvUWdjO2oBKMbYYD6c75stuAl6k+Ab1se2gAEXJY/qasIPFvmi2ls2dPaafFIqrVoJN14DMLXJt76rdZrKRJPKnNhsEBtB/8w1D88xy3+O8sJ5Usonsqy6u+OVpHLckVQxojRHTial2bmQOcz3BFF3wwOHrFw3PT+3mpfJ7fvHYVGAotx8DZlnAKbzcuWyJUV+T3DQ8k1iufVARC6IJVODr5ToFmFyKnOC3ENI5MXQ4LtJo1yN4H3Vgfc4p7cm428dy1T/I/UPy3y3ZCatF3uXNFooQ0zKi3yYt6MFmjh4/6M/YAPJyeBjOBrgH9VjTjF7bk7l1GleE1Ehd8sYqjaYlaG1R9D+Umk6TOtZK77bLH4Ldzlok1QkOoYc2aAeaIM6ZYHMEZGEEVBhLhhQIhJg4uoyKv1Ju25VYATF2GsLBzOWzv4taNS88j6Pc41g17pbzxD6ztSqu6GjDJJik/dfvSic3E8IzMwB0h6V/24CNtsFERcAex/VY0zJx3rm0EX0auSZ5Xfk9Wa6nKoTNgtygtQMgdvcf0M40AAcMb7aeN4uim3yB6z4b2AXGxWXPdFlHnW1KPwDfmKTZ6PdWFJ3amAWLXAFIk2G2vEHYeSkTXSemzcw5KuDoaVY7w2O0cjwBJnX/LofKKLm4WZuH+XvPp5JGJDT0LuFuIH7PmyQMo6q0cx3jwPhNpf11MrbDfAYjr5vUknxQwURXqhXt0kvN4fSkWijBgLbuDQFGd3T/nUBlcAglHYh19hQlgbe3lwg1SelDH1vEiMyrZkOkyGLtO6SueJ9ux55cxh2I7hg8JFkUM1wxgpjSmgz+ahwk0qQLNosNRSUzwgdWyRn9kOq9ADQH7GaagvI8dU8gI2csOn9NLpNfXiU9KTd8obhQWdgbVEpSrk/3NleK9GW2GnoUpNP3N0ihgvDs68JPdsv2KfVUJIhK1E+ORKE5TBZC7FvcC3FnG+GTBBkowvZ6DHRbesiMSydBg8sLAr7tSzZ4e+RJLKFJvqRY20XJSOfhCVLxrArju8QA8kzLHx/S4qhRiKLmXMgtIySLGa1o/ovrmDnpSmGljisARtkKY9byoWfp9opF+pyNlSJ/BOx3RDwKkKmeN2Suop6TFSfBO7OOVTkFE8TsRaOQS+tF/Rhn+UYOk9hFMaPZtfOOgJL8Do7XbAOz2aftYNOzsN7B2Etb0gyqLkME2kF6zjUxNfnWHGkT8I1nbx18Pn4yw4FOELf/Gxawrer7jLGpXnGemzcel6bDTm/n7eiMD39ELU6sYQEgLmEChA+mIQxbxWE8Ua8e09f45JjAdyYpCs2Wlfg8SuqRlCZxmU2x7PobuRcSmNTznJbfqU5EPUc4FI9m+5kiMhp4IWxc0zAnaFJp+ksotIvFKLhMakpe/CUf6oMknmEhtf8pUhdnx08beZw8uG7ctlqWUd/YAcb+vV8o6GWqSY+O7o7ivGBivS1vYKTFoVFQba5cy8eo2jvFWvO4XAuF8IetatN4f+0bePldNduRAwV9HtPNGAxkXSFgFJJ1SElmriCvQ+m7qsqFjcJbS9pA+stNpH9VOCcn0QpbqK+jitgH38/2rjBxVqHLx6szAnqA/t2f/E16LBlFnzrQEkbtYIjpukG8wisq5BFw/hJydCffWP5EVK/PvNDp9g88P+9zS7WLhAxCTFN2585VWTDIU36ts1nN+kDJ9O6NgNyAmCn8HBXtpTJ6T5UzXdoc/pZaTmbqQphBdRowuAGWl9Arm3Q+Ev79a4ZVvUmcZcRjYjXO18HiMhBiJxdAgShCwr3cD5+O+1mXUxwGq9sZTrIIndm8d7qqJh51zzoaY3eLxVt6iUGNmdqQnjNyJQykKgELGkfVqiaBZNG7zNE+l3VPYr7BTSdUqLAiRph2GCGMbRwm3eiumztRjFt46lk8Cdy1Y4P43bWmWQJDXJbPG9GC7TNoY08xTQUTfwX0VDgsXPcNjDilufH4zTdQagKkURXSdR7C+NgoH0uTkP2Hbvpr3wWCjj54FpE7d5zZTNLfuJ4TSaYr8ShVr4eoB+Yl4xKyb9IDb8iwClpHKTbfiTP2wqAa7BJiVaVV3r/meuDYvcTZmL3J9cQJmmiOR2jhdEazYf0KRoK+rfcPrDHPhxYfzLGTFltpShGWTg9K4t7/IDGAcoEH+JXzC47rgriwx7wn3d7ZjFgmHasgFT9WzjxfHrwmzkac/SGv/+rVw7vrofJcB9u7XI322qiOWm0wxscpYt6a0ZTwRQB+8feXd/naPoA718LuAf0KfEP2ib0NvePXzViPonC/Q0Snlz+d3nxfuBX0KcPfdL9SWKE9hBkscUiFb7frHuvQ34YI+ekM1q9c6U35yHqZAyS6nAzawvPn4QAOrm8rAp2jzD6DcQfoMSbZPlfKtw6QjGs2FEvOB4yVsUYZ2Iwo20FLKCc+sN0FMhfzqXhUwmVQOo+/rW6XsOJ6YsuPDg+QStszBRX7tc+/o/VDfH0sgxhyWVdNuHC3+kXGg2kl4JyOQIgLh0aqBx5QeUcBob6pcXxAxQCDhBd9l+jWG3CF4+KiqC9Usr2IEy7KHRmA6pNEmqv8ZzrcVUKCm+IO+hKF1DGr6iYSaiglyrLetY4i+BVyvGMGiSPzEhOLJ27jlmzvgyGIkUdKyYbr1+NNJItFWUg0IAgftqlvfnLhUi0RpBS2PQO7HMz4n+mH0zVh0rvag2eqpHjlPfulLAjsooyhWF1ru1aJRdNrk3ZMMwNppZk+CyfrnvAojQ1siaIc3ho06mb75FVifmokct70ZeEshPUYdXIiKAWCjx8fBEwOx9yYsA27nYScgxa0tID8hkYhJWFhU2II2G5eCJIE/vnX82cSMhKF54E3VB3vuZzEIJhjvDDIIhWDnQI0Q5MnCTi2OkMUjaT33O7Mo+2Th973KGFRxU8MNY/J2vbEdxRf+O5nhmtSkM73cr08bZ3DKQSZqdosJGwJnoTmpglzDiCaHgLZgvneh40PS+4GaUt+EVPXJOClovAN89zuc79dJ8cV+YR0l9YTKO+yNpIJYat8pVXae6/3w+C6K4MPwoAesrX/s2jfTA1aFTHWqvuU8vkhauUGjtEHEhdx6+7xleD6rx8lAXB/WKy/j4FEkU+mwqYhFMbHfQToNES4uqgXAZNxpkpkb+Msn6SRRDhEeWdbE4XwlbLN0JCwm7ttpZY1LMYb05WO8kQXgrnFiEqboM5lk84yxrv9oz8Qj9olcbbnyNzphE+TmWXFo7A3yj+1ilCuL8SiDcTp/x3Rk9pLwvmjHPMGQ89T7nJAbSO4Y+5rgXaTZPfiffy4HIJJ8pO4LCAasPjWvOH6k9GpKO9awZ03YlR3EXEFiRbe396lweNJ7Aj9RMd4xuXnRo8+GwH21FT3M8QgQNzc97LjWq7CL1j2dn+M6+LF43n7ucoDdXXFz9UtO/W/08iJWQywAIyThExgU3PlIUcTTeyWQk/+y0Wq+HwjZ4dvdKMMk4X2gR6w0vCiE1VmGZbNsA61l/jEVzb9lv6JTgomxQSciUoXrQHlkKmfQPaPh/ixK3kmNxdwfVV+5DfqDysxptLfKrSeV4IUSCpPRNtoG0BIMPBzuqvjgHl5xWARcuww64CShnp+8x4Qpg6igPvpyCgjmJKUQ+ArD9JHBcFJV830vJytHcR3fQS1BuSEkW+tc+6m+Lg7jgiSD59tdFaJHR9JZ+gJI/+RRwaT1hXw/Dno+7WqMUzL/yRL9XilWdpeVYoV2zWkAxlPb7hLht7fw+iHWUjKjoivs4jpD3jk8j/wj7wYyOQduyJDuvgxOy3sbDvbvwjACJb5BBO5X0tI+SH8hF/tm+U+kpLOGa3mJA+ILNgTgBmq+47p3um5Owsm1XjkaniWhFBfBeckOrURYXH5U8R93hEJ6NnVffsJvVg6NmOvtjAMP2Y+DRu6FUCCJFbBYL6InE9eKPpchY2j/nkJIAfS3JDZDZYdkrQA2gmjdNqOqFD3hZ9l+k9KHw4oEFEqXpYHz1oj2Yv3g2pMe9v4YqChqFaZU5z8lOFjjzdlmu9XrAcmN4EBewPV/sDnOyy0eQRHm3bhpKOcvlqiXq+u6G9tZ2NRnp9HoGt3fMYd3A6AjSR3jtDIUTEyllP4ndVajPZxNz82z1UGGcqOWDnTMiVa6OwrL8tEgGtWVr0hwoYWPoCu4pXmyqGBSyuMmrsvskpOY6soAPdIpRgRVUUSRO5rElPUNu5czRDt/hbUUS+5O/FoW7+qBMPE52DqjQsJLuz0MpHKlB+ZYR5Cth5bnc9ccwMea7xudmGJ/fbzYogr39FgQI6qTdv2S/sbbh09uuLGEDGQp0d76jRkRc8RyJRO8QwXSlN1crcynia12ysRJwhSn2LlwMQ1tpxjh7qK2EO/kK/cF8rKAn4DnTkMkgen3aHuIAUE2MiGsbM+YCXfAu9yUNf16zRkZKkLujynzK4Oi6zQ0GYIbjOt0VsTyU041qRsAxYOkw9sjrPhTwMHGgITlEQznyT54vnY0acwzPrEqB9aOj5CUO48zPn7CK2lQaPfcX9u3IeW/TcvTHeouVQSs5A0Ptp0WsRxQefdhO0huFJwjgoRE4iHhghS+JbOfsqcJX4fksIAeisAOpG6SkE0sgIcevVkGT8qFOfRSgfaqa3DHjPkLxmnEpTx9JQGJsnQibhYvnCfiMyy+v1sXsxQqTi4H5j919h5uL4q8glVKDZoJ0GSc8oCLzTPxWqmmFoZCZJLne7gF0Na5bxVYN45RgYJtzhGrrvch9XAvbeKl2tkfPw/Cn0khiMRhsomnlaFY2V1Cu/YcxkO/cynCzD8e1CuAXb4xzAW7NujP1HvRSbF1/lgR1OuyhlFWngAbmvUdrCYkafoBdMicUuk+E+akQTDPkclOjTbU86V3i3DNYOD2xSnqi+jgKQGxIei94MCkiBg/797w2NMvvdrudtHgQR4vpAmyBEGw+aG8FUgNvXopoBaj7q7KsuuyYNtekLm4PC8+Aj0owVxNKd6/b9ne6sQAvkqS6QdY0FdBgnfJqhMc1z6Ikeu7GW2q69FyUIo2Qt+xtRfctPCH0ykjt2fcaZqnvcRVcznTDb5yro82YSyOUnRmcwWQ2gyJz6m/CeQ14LJbbw8/XGSbpkg7DIdCfGEsZTWZglOGThXmnS/ihIJYKuhWpMvq2NpM5njmsZj/hieXZuc4lh6VqkzW9J7w6tYh/cRqdqmcMI3L8PKmMteMOXXDFQoPoi5ckqIHChcLXyydJMAEs3GMKQhAhoZ6OLsmnnEBfXHQcwMQI7SqbMInckjTvA1gqVQ4TeqkN8/ZwpDgYGIxAkudamNTL+8yuORjxyOP6AAdN7yCUMufpLgXToFGqv1QczY3GyYqyDx71l6SlU792CqxQ2FRoncE9xfIQV68w40zfNRmCWE45gV240qETup4Nl4l8/H6R26NRBnnpg/+vqZW5m0Cr6chW/aGLGBx8KPCJuLUEBvKA8iK2IO89e/SpVypJmoNwU+AYkNReuMcQ/aFmeChqiUKVFjL2N65ix34LAQZJK1z+Xr414Di38mKvDsoZlsoC2teCM/uvSrqaF5pQDDVDxZzr/jjtwKcN5zUsVwU+BvcNTyT4WSBk2QVRuzu8kCn0eTIG/CYZE88Qu/Wu1eEhjO1mm+AgRywdGR+5/wIJ38goy+XsLbL2cihbT9GErHeem07dHLZ9RBN44DKXh3NCbU7xtwO2b5KZwKD0QaHdH5YB5xpF3ReHBLsmpk9zb5cZxaGM+S2KEafqOzJ0F+Im2to3ftmBKBxzscBlSQZW9EPk+yHpCWANefiOBGvltnI2mbDcnQbH7zsIrEGRpxpRzpHwVj7m6lR+Wp+AYacjxW5RSA1BQySXMxsHmVJvDAsPE8vDJXVD45AQ42/EPSevxdo6HP2NkBXYmVtl9FwSW3LIY7YJwsJqbq8qFTcipWVzmDmzMegSPS/9v98FMO5ziAX7+BTBzpl5xqQkGEze1qsHLvdejx5abq3xMiX3H6jDqFH0qDOt1aRTsBRiOm4OIV71xWjiBAH6pwo2EbId5iGpxCvVt3vl+p4UoAXKxr188Lf+JeeH+P3b3glrVjGw9O8QUTnV2ITAkqUQmJvWoQE7lbC66RGPh/D6Njdhbx64ZRukx4KEm6AzyrR5NnR3qtwpoQ77w5MwtvITzLhvAYxbbplX/4fVzen6sib5O2vYMKCDoRKy7ejdT++7+rAFhfRP6D2jmiYRCnI1qpk71A4vRi4d4OwXA43dHofO9S7ExfxRtca5PUJy4Agz9eC8ciPXIN+ucSzuMhZUdef6Vd3K+gRqGMeZYnxANcN+Napg4NLQyyfPl5PgL+gPDGb92xSVb83jhxq5RNVJ+UCW1o9qhJW7/SdX7Qcg5c8iBIw5Eg3SOD5xJqmtVCSWhDykWdfXzvuytCybjkyXyDjWk1Dw1Gjz2RmrO9qnBY2cfh7G4b3/X6P0G7ekCm4ldJzwetaG9fxg2oIIh6Y2uqBJ//p0tGsRcYwNu5UDDtrMcFLZmVHBCMLCOqYxQGC9xu9p6ZPok6ZXpfWoPDESIB7rRpJhQqX+MVYGUvwaGwRR0e2D2JG6GHzfyoX9S1k2RQiUqkLfqrCWis8UApQjAEJxkP8UU95/JdDS/+kchXZoCRVWj2AJb0SI5dmhbSPa6Zkr8xa4l48pDA8EFDjAL3mbujVX0EQirrRBcPpjoMCqu2yiqYvFfQaXUR258BO1Qf+Hpwviv6IKXCWM09nQzlj+9nL5gZcbfJThhAb+fUVZ6xeePnVENCBUnEXeKQBOwtYdr6jxMA6aWrY1I+ZrlE40nEEM7NZbY9IiIjrq332c6+oboSMvYt4bia4VJgZprSUFz6vX1lZZugC4lq+Usrf2cn/b6MLpqa84fEj2vXq6AKNrLnx7OnVDsyJZOB0oLFQGIOjFZCkdZYo3W/sC2sW1aM+Oja2Bgxar64Dr3qr7Y1N0rDZZ1neSjwjKtLjlRoJ9lfs3h242Wd/BwKlXUnoI+VDUGpbO66QdJCUO4NYhzWYHu13+hhWuSdunKIoAZd9tgS7otVd67YuF0oNvQeNGTTahPn/6PcxBqGCng71vs6IgHCthIpGkG4SUF1yx9pyeSWKZcbbNvWT+/dNPSQ7HIvnh94hN62XUvBY5wNpMMAIq2gDbkhB5KsSGBXGrqWjEfvqcS7VaiGZg4y1WsfHPJ+oi4fo0W3FHR3gf37azOkUMY31zMkoPzlfJAJqxmLvsD8FkmID38qohmxh1LEk1SEPWPnbWqcVh5Ltc4vtr7xOvyL0OD6jggnGWqXDBIG4jHZcny0mLMk7ysStxaQdZmtWLKaWjfLaT0obNLpIXyzC4i0Hw3Nr87a15mh6Dy2/0jokIMBtWXeS5bnYHb+49l5e5Db/0BaJ55AdYQkgiafpY4bfIiuaaf71NnFSq4/PmvWNCU8KQppOibc64UIHDWU304FSeDw+erKGNGVCNvClYP1/hIN41YVc4b0B/BBqRxCs1IBj2aQ9yp+/17k/Vin3TJqwXs4AXouwHD+DvozKev1rlU1RpYEqdTYeTYQjHpef4RYHog4wzDxK5PIGeuW4JLiveeetaO1umjM9vhfAjPsEMeB9WjOvBjH97lcGtoXWIi1UlF26+0Cf8eT2+r0SLfRATOe3F+U9HQCDqgBNwl7iYDfuy2H1t/O/LNZbVC9k/CtGcr2R+mX3sic/yCNndFKuBXqcMdnOVUmrh/jWkmFLCT9v14utgDxDKUEUwk3F4IOHuzHNwS1JKMhA1KlKUKD02YGjiRW3h8brt7GB9g9ntmR11lF/eIdzYNXsyaWZXXUvd3dAZxukSFopbGVdFKE726++E+QMpCiIBlZca4ucPv1bI+s6usPPQlTMHShykolTGVXYrOlLuugVquFWc4jLce/l0oWa6zGgsL9w+dBimelp/zWN2ScZUhtGd79KwDGZlEKnQKHe6F8kjtcfARLztv/ttr3zLBCmBVdb1Sswl0hSc49KBmqtHwueQ5rR/CCHCdqbXMi28K9mRlAp4nfnZzQYtX2yM869F87VNDzz4mZ+IjZFGJVxoR8HCQPJzlL1G9nM7kQd1dB6mpb56yf1+yPgmiV/Fi6FO1yQnXUbzk6ERSy6ons463s+od7V6UlEqsGx70mqB87wswpMgT6UmKbGyZ+JR41dw+orYZyBanlYLM4+lXuSE4MTpRF03fsY8TGngvlN8Ngoi+egJSlDQH+GWUGmY4t2i+fFvojXYfy5UDjpRlm0F8hl/D1aWngQ5XOZwqvO2we+gEATKTyEiZDeYtTozOubprwffLU0DoEdtRoQm92YxjMvQoT6sSAMcf2x0zwrGQktC7PMQ6TA+O0abAQrAV8/qqnJthkXBko3hc9tWfxKZzkpm4sIk7Kk4D7cSF2M1PiRS9sp7vt6WbMIL5WF8Teu97I3D9R4xe3k+9ehnrCw8NAN5SPj8PWxm2PyJAqexYQzTjmMoe6ixfqj4rL6+Mt1WXwotsWuLVfv6zPJl6m+RQzFDP/ajs6OeHwtsOceFE3/OjvWrGe9zvOUH6/VVHL+wO66GZtvNB4b0tm6YOw8uZIs5vI22UppbHh82ILjwSslcwVmMpGVDXaxUEDD/d2fbec4XkJP0AQ1h5nO4wH0LwjgEABoPaQbZzbdsXvxNntuF4sXhTmIZXUv0Mybzjt9ysDJf8kBoZ2CdZTZyOOLtnx2sXQi5kXrDP4dakncoXui7Vio3okLntTlQfA9/sav9CgbnMlam314zCAEaUrDWDARUrhkYnvwnpJNeyhE0moDPCsFraWDBW1BYJDt++80eOl1zdN9BbNUbax9VL1cwY2AVdyhem3+eWVPi1PlIlhuw+HLDnMYAk0IGx+Aqb1aH8meshl77xrySE4kmVv7tCXPGsa6NHhKeVFFOmDZBa91BvF3GQxvSuPEYQqDHcIhCVQMXGSdKfIb17pu8wfoZo3UUC9fhXeNZ5bBQ+JaImzFMRV60D0LRwn1RtiVwGTG3/zJz0qSPqZUwC8IAO8f0A0B+f5iosCJ8BKT+HfisYJPs6f6/GLVVBN0ERsep2ilXKZB0nIhUX3GNBEJrK3t7hy9z+KPMt1DLZSxdid3FFiO6NfD1ZyyK06EDk40sxBnb0ViuBycoI7lBNDRTYlk7/3YfgCn+NHXo08PUhzDKD/pdjIfqCOvzRWsHBwQeLoENsR58Ei6kQ6HQPWz02ke8AxU94P46hjl1ljeKbmtY+gHlyPXdfhVNy80uRCtmqLFMvw6S6vSPJEiPGCAsz2BbzsNYVW+5i0WPXtyvWq21YT7Ri+MnnULyY0ufi2urNXRfocuMutTuLLoUNcs8HckUUe1jALkL7JgUwdWkH2Yw/5zSXtl5dIzikmmSK8SB80+Qb4xYPIFFUWKuAn2tc1peHaoN5AmQdolxMs+nD/NQ+vpz/gyIU0ltANHniSwbTJSAn0lVUs/Ikp3rlAyQq82Cs8GT1UfGupBJKkDXy/uGSsggntZIMuyfzPgIbgwKYwEfNLZ6Tj8psmL8zfbPHRVy9oxaaagFSVsMZefJPGWxk5qa/+lceNJgtxuh/Z/I1BAtEjXDR3/+/muTYKkJzj9wtytPEbKMpxVwk6njf9res9wcPZMjcotigZujfi/OLzavvIBkKvByOSuFPfNNw5SFWxiBKJZO6WajeIiTs/zBgICYKn0y7uCqT+SRU1tINfq5GF20Bn2H66PWWrsALl44Wu9Z3I+wWlARR/pGZw9tIPcrX9QrUVOqRlTtl19U/3jH6ZywV7B5YSg+bpDSXW0I8R96N5ebFaRGT9LWTqlRaVw/41oiwgCVu/mQR6T3RTy9vct1a2/xU9rtbj9kABznErbShKuoVMIp/XzssAztPeGEf0GZs/xiU6NSlEeGFu3cppU8DUTGlqX8S+lmooenWCaP2OQAFJ3xq2gqOqWCO9xXqoJXS6/NDKGBg96bSRkQOyGhFcoyjY407/4tuvtOhUUrDJbxdGME/7NJmlabAGqgDRZbZANmZlBV6RCTjShjNHWI4Ej8h2d2JSwc1HE7Iw1TWVNwIdVA/ruUj9a+x4460m6xpp3sANn6EkSMTmXTT8Ak+E4BNswAr5W/JlQWKgJdPiJW54dEkevW4gCzDAz+NdOihAJ0o0brrv5GNLdQg2ZmA7qS6ybcqw1ZwRkfZ6676BsOOsNqKc165MdVrwJzA8vBV62CuBzE0As0yDCef+Kn0m9adcZK7pdq29hiNpXS4QXzmNy8CthstNpF55s0iG0VEvLCTJdt+KuPbtgfWBk6QUKjPeWE3U+L+1rWX5CavHHc+TOPS9C0dtWhDtlXeKWhNVCSTVUXSGKTJ/THzX44e3II2arDrGoz38gmPiZAOXU3P/uBLtYUptWvx3FL4gkdBhSb5O0rNkm/09EKhh8MZ+ovVlbJpZVSKfJk/5Sd+ePMIILVerUvxtgptN3H1lR4BqwP2AZJl0uvfIyvvEsqnCoeCoOdLQXIy3hlLpkEUOFTOa1iCcK426+qlqhmKDYMr9+jYvh+hWz3LERboxk57GlQeO/xENqCfvIVylgsrKrRXdocQMdqDtrwsnxBLTvoml1EKp9tejMGvyeTkKh2dwVasIDLJxUF0P/VIkoCSqE81TfUSoNcrFvFE4vRRCc3s6jpB3GYyjczIQ/nsWX/RIhYuvnWnJWyM2DSl+zmX2//sB5ngPm1wulx0EwzbZ0iqbZy2v87sYDqROeeHWA4cfG4a/8kAmxoWD0G2j+GPdr3TkLWM8oRQdq89mr4/hOPPTGkhHUmhsNCAjo3GTF9JoYmssvPeY8HtvcR0KEzFITJtNxvvpUShTiTO1K/cNyI/ngSt8HIf7Iaa050q4Wc7ezTAtq6kh4gzmmrT6L/CjIWioUwgPBecdOQx+eHho9hL2y9Ac60q51ozztCmcZSsMsr7rOIFXhiJ8QJCpdC9HXIgrmFu1DJ5t7JdSE0Owu+3LSoDlq2AQVM+7YApWNZedzuqd/CyK6Ubiql0xSuRCmbVUxlo+zPmJ0fAPnDkGDf7LJS0uUd7SFka0gM9LouN5QxhX5rZN8/uKJ7Op29yCtvofCzdcq571czvfHSz4zgeuuNt7XOHA3PhTx2d/P/5/r7dUyYe1q943XgYuTYEovmYIqgD6TV95s/eQgRX/U/Z7pCxVj4nLLYB4/xuzFxxRw7rwn0QhaWjRekKMjwmEsaLwtn06xqXuIiRK5P6U+uZ6nEj3rPhdYleOxfTDNJW1UJ8ZwRSIUFRRCYo7+OV5KbI1oaRCqr8ShDMz8SKnRODzY8ZaGsmnXU8LHuRgzY5qeWL0JMke1xsQQxyOf36qGBAH9zQKPHd8AA76zjrocoZ7KWRcHSOIa8zestW2UdrMNFNrvDqwXF0mdxjDwIQwGoBh2UP+srGufeEJQwZ8UVxo6yr4UVk0O2bS/9UyjSzU68tf50NdUySPEYgM9Lv+t9viLLCI7Q4aKvL3iRYBfD/HnR3EvROdRj+6XYBpJ7+rvC4GlLt5V+ef6FDvoovVyxNSQIcm+4jRccnDwjI+5fhGHSOfH9SJa5j8pYhvna2y/AgTc7RjpDz72LBrGiy0pS9sMXnuNMgM82/b/Xpk2H3TSquwwgmB+1kTs9N51L+VYCug2Trv4JTNmrW5WxBbPLqhS/mPYoyQwA/6SwEeXk5d714awwqZC8nsmutmAkxLlr9l1zFKsx0UKuoUJzJsHsX4yXA6VafePnaLBTvU1JfoU0GSNh/YvSvtdxumiZbs8NBgAU2VVsbbTb92+b9FCehi6XaaXAJeaejHvm5r8bIl6UOwz77OSXNCmzQkrntA1uFG3tcMZBO/MSXTF1350bXELtaFaHL1g6ylZXaQUaqia/V0iP+B0Lolo73J8k82QVzhXmzaR216LQyhlChkLIeRXTxTbybSkizy6dZVnbsUHkrY3rnFZ74MyMww8W1LQaEbaRGSzji/OpR/AVnImTMEYxR8vQ5Ib9Wh2FZVPu6+w6wfYVhUp6Yt3EbkJnm6xoxdlDAzWLKXmK5GZIMaOdYMsSI63Zv60og5iYqqcT3ULaVhNi2X+iuRnZUMpqP2ZWmOJg+ttAG4BrUKyGe2Tea9sAywg0H7l0gaqsR58ytpXlysRdH4JQPXWjtXFEfzUCA8ms2MpeGjYUggufuUnWLOMmL4y9H1hpzd0/bWSObK4s7jZRvvn6L2TuISrry+UNb5S3hf2A6ycLXs6D5W0Li26ueIgsQkUZEKdDZuREcThXptnnYbTYQeO7UkfZ/mVQ3FgW332ZPxEpVY7TMr0wk1aQ5PunZalivPOmTHu2J0B3yvDo/uAWLDsn1tLeGrASZzVbXBeyyfhbbVbTP0aKGxajDCQf6waMIDxT+1HyBeZkf5i3+eXJmWVd3Ri/sivhd6jAqWrmCkAtpAKj+BSkFlNIYVNfzINvFHr+YfWpuoRLa3lIL2i8vzjxHj1DBVSoBG2kVu0OEFvJnIrILMn+5ieQgsx+Mtbr3kie7ShXz+tdaQRlYHyy/CX/i8PNHGLgLQ4XDRyKr713bYDu6tYEtTdzijr1PlfqWNKser3ewmPl+1gVwsJaILcbI0etXPBiIcXDA/5Z7X/ZpjBU8wnhE+AfrHTPmPw9d2mw2yhULJB0rrwu9yGuKOJM2HLU5EXEhPUf/eP478HajIaTjvyT+uFORp6clWjzw+sriRSuxArCV92QEdkLVJmHCvN1OyeVK8m4AqytoiC5nT20rmYaBxWp1Fvq3LOLfCWFAX2dUU2Nvjy1895K3X8LyrEKpePA3amNlMgo3qaoDdI9DH83nW1JvMtGvxMMyLNh17FrTW2sGxv6tfPh3dcucOnMbHLXlyGzAqRbblzY5khKEZW+d6QiJgnQ2/kaQ6EIbVY4wwcLpwrFf8xV15QwFkQAC0+DNwNYDQCCCrKxPUhqm059EATqpvUvDkv0p5hfOqjoIwNl5wK9iG1+98KQ3DvCt5P4FqrDH+8ne3QRbJQCP9gXmZQyGYp91vUq45HvUNbs76ZKyFK3LLQ3UWptJQ+rqVnAhcb8QvUvxYc0zrhi8MDGKYqZpQ2cm1ikPiTDJM2DUrJ6NakTtpHYUJjL2JsM1hhdf3CLBSifcMSVw2Cdas4NWs6h6D2xxtLKeFIwT/Rz0PT4NUKDiwiJ49PTdK0zu9CdLj9CTlMbY0bXQJRqFb875qaNSJGiDPbR7J5g9x/6jbLM/79OKF7pUO1HYtJgYFBFQrAx++6tg8rfgpBNBmrp6KCXY3/r9ke6jGZrxpMrQpqzk0X9QmRjiwE4Q8bEslVd+irw8v6R3BUjIl01tVkApBM4Q8be0Ew+2RQLL9TxSo3i6I1G1a2oM2e5WjatRJdyBZl3FOTHNdhDgDPvkXcSpQzvL+9qS8Oa6k5EMzFM+bofY7NA+2wnVeAwONkXrPhS2qDgvUQOxu+2hsXKvZOkI4nn22vI+qRGJymnwPM33xsTeQxQoCU5RjtLq7IfhUno5WAzMpYW4iYAnBZrYrm9oww9R1vNZc+V7VW+idgyeQAXy3rxbFD2tgthnMvz376JM9Fz8G8uYiC7DDRQFGWGE1V8bl2F364ZLJFU19bRdieWOwBHLs4qdANVgzOSpvWuErE2LTKMjS10GkremmRyrJxgYOyKHNx743OM6VZ4BzXFaD3eEdliSoC8A1VqXHIr8SgaiaRfg0vm88wrVZl99PPBaScsG2ojRRFtWOPhunkEb0aHvxwsiDQa9qMoUkJQPaYofSMT9I5QqtUJNgez8sqEpNjn449G80EynnPIXh6J/CjNO8gq/LG9msj+e3mTAAaiyix5T5kJag2bIu535f0X/LPxhW3YY+Bf0iHUN6A35LHKcvXh/MVpnpO80Wb8/A6705b528dk5sHwlt3HjfacQZSiv74y/yqikT/4Ip16LH/1Gf94fVd5bqH+rbNYD7P3T1BXMyP8y6xjU1L9eZbrsPCQlTQoCxmMqnnmOr83hUihvHnA+DRgIPDq69tJ8NHft+FmdDQlzDLMrYTRE6ezfmn73x1k4uWtmMaRLcBRxkH6HzWUCrACtOic5AjddzZ3W8hWTmyw/Q8aEeHmohdLTEZxFDJH8ynHEpB0lZFbO/nvkSfJ3w8M+wYdyUxHwsEz3jzE1fRL7Ct5Ke5KKp/LIdCRfN6aZ4T6Ca+M1Lk2wKh1B84UbWvhl0PXr3U6jNUodGtWasZFBR/Q8wePipv3T3mGPgVQo0cO/xhnFMk59Kxqn6rZN8KbLE0DDAkkR7XLgsD8Og5tME/D7dSJ3ANh1EKJQv3mNiGfVOUT7OPloGD4icZdIkzUGFtu7NgYPKQWG8g89dRehwTNsLob49AY4sgrXTbSaL50FazKWSdkr1ihQYrb6Zh+EdpXakPItXalewhu9G9ExEMpsaYvBSWJyJorc54zELC7nlN93nTVrHwDxrdhD5p93/gwfBcCiQzqzRqtOHyblf2LKScDL/xk9EDJ583KeofeCvGi/9PvG5EgRQjdbuHTfSsGt1SdNeJM9qL5iL1HIfmOEpFo7dowECr6qdqEHbaKMZAVXKMBz3ok+MeLvC4LgamtofXCHrtusMdHpy6/Tv/kMMsYFNL93SXgKHze+ZOV+uERM12EWdHzujOxqYjrnZeDLMEOvnViZw/SrV7lG9csUDfG6gnYFUMD0zSZI0VTeT6ENUoFF4n7NUCMxDD8Nt8AnOPTfLVFt8pwPyrr1xiWMSQJFQFM0puQW9CbamnAP45Y0scmqMtfLT6jP70kMv32avGYZ2m3KyR7M5Nys34tHTC/AF8RTdiSECQ38NFT36M5jCzJvRdEuj3YHnT47GtG/nfiMwxxb2ek2cvPHVPRyusyLNgiYs0HQPDOsGxRJwL+GhQZcsBv0YFdDQ7TqWqQxVr/Q0cLSQwq7yTRaMqBekhPRsaCxwXBeHTtCJ44bmZ2Z9lJP7rCTAZYMnnnyP1ydeL7Xqd/MuS3NpotJCH/15v901nmTFN7yD+ojkGK4hOssfiX8X2cLBcMYzVyH//krOsztgfrcBDNOuqdOc88aTLIJ1iEyk9Fo9gIgk7jeVHODFMehSsIJO9mbfCs2Pk4HVhpk+y2x3b0hzJX8wMCBsweyhgWUUbr5nGUuChxAh064wGW/XR9E1nK1DjFIu5f3apvwIRCj4UfpJSed9QKY3Wk/w4yz+JcJErgjkEUKov+0gN1EbRM2bQCc/z1/M5h058nWea6S3ybfTGCxz7eyrzJ2tZA1Squ2y+je2U2+2c3RmD53uFU2iUzk1fDL+rZs3vQJ5laaeqQXq+xm+AsuazqnWsoXMZ0hjzX/x267/aJ45eGXr+BQmakFk3RuUlA+GkQtgQufwQ/iTUjQNciT2eJNKuvLppqdWwCXhcHdx8SCdOOL6cEiVjkC8QTPngzkGBVKACI2vmLsXO/YHHjfj9/GFqpNpGqpXKSUi6vR5d2SICcAt/6ANbzbz2qza7s+4lW99lgDX1rm5hIHFQt7bpGDhU8yJzYAexhHKFaOxZZlpktKOPHTFxNfCwpx3JIBYUmkq12m9jTYQFQZxveqQ8xWrQ2yB7SNAUFUV4EnCB/4E9C/0EpfzxwKKd30rRCVp0P9mZtta+hjqfbM4LGJf668ROYwERyuCGDR533EoED94/AzEYbNAqSrK4yKLQBm+hKH7QttNKlre7zBjTd+wvUhztKA8kW68VUHQbwqRvYza7VHsdF0/ESCRUssS6rsPTEVOf2jn0vSBt4Wj9VmkMGHpEIKdFg8921ZEMOBqtU0PgSsUH9azB/a7VnoeQjnEpdcuG7I4JFZRUE8eBLOczQcAmHjmRRj0W27fNY7nDhAnjFCoRq5+COIST1DhfUf9xEO6jxatI2l0Eqs3MS3+joOVX6RHGD9KlEl8hlLBiidY1w6zFl8C5s1nvK3uLg4xccv6oABUJ+OaHB0btOB0nAhl+rkXKvhRBoAVs8lJf2q/rGX+f9pl+w4DriJO00YNZ/IGTW/WkKHd4Xy2NIhDK19Aj+GSUQ9iNNqhHm+xKB66tmFIu323hLeF9Hwdh0QZMi6KR/7Q0auj8eMs/2edHN1lXp5TKIJ+NIInd4nLre2nB4S9EXbtovon9WCjTb5xCHKRyvdNF542IlofIarJryeWDnBHlvwm8l9YpHwrv5xl1NLWpOCIcQ1NA2thtNOdzJUP2v189K2c1hLYMR/x7N74KEkXhiD4GT5hLLHDydXGno6QfNLJBGAUAfP4NBVaXHU1WbBNtU5GfKkgeRrZLmjI/VcG9LZED2vk4XP1DHQTuIdKjYQ/8Cm6UwLB6OgTGUmyvs2otGOkuMkrpENq6fiHhxU/xzfas6W72zafwDaZPyJIzZ+wOa+Ic6OKBv/uIyeYPihshTNO5xhzf7+dXdRBxoTbxQE4Mh6gpPv1zAAABQFfDGoosAdsxT/AUo+ZlJ0cioiPfYVlQaEHkgHt2ppq4giESpwGPV+FMlBpCFhl48iBrh3TZ+ubCMmP9o52l7CDXoFWozpOznZXUICPmC1lsOyCLacD4lG+rqmq0sfhyaQ8MeSEKKelka4Vhlc1Zd+gZaJ8agjg1nsdcPLTjh3SlZVjamYahNkDfUpLE8CTuM5dRZ2EFn7l/1ETfMUS637fNRTemiPS3bEOZuuvHFRyImrB+ZutWqi4o/KDEN1VrKCsuIrqkehiac+Tg4Uvcg/uFVmk+DXRbT/oO3hMwWxp5SbG1TxE9GY/2cUd8ApmIW4GylKhtShmm3IJzQtBCSc4Ydn54vNQ5BQZ/9oKs6JOckUWv3wPcrTRkSa22eMT+gBlnh0nlfFz2wGB8OEQfoDf1xbn5EO/YlT+8lgEi9SbHp8Z7jZXLkRAjrdfkGpSljhEK3yq7ZWXVwgv0PYxnqOzr5NxagrYe1k/lcs8X7+Wbv6dVkc99LDd6f3q0ks/tRBbP7P9G9fG8c2y3YQaJD/PnOg/jOJIBr1v5g1PbnIodI8nYG+JjSD7Nq/lj71qAaLS3GjbaFCq6x+MjZx4Cd5/eiklS+zgFD/VnyEVJjetPGuoAbv269jhEgPNWJtMcoyQvI4LOxs5Ovo6MuB7JUT1oAm3GEkYkey8TaVybrSZQkJXyrq6ItkYtExUBnSdVpmbZlwNCgYaOlgu2Phe5ZWntRFqkF6dat6wjT2Fj0o+XFXNFT+1owGyukisV84TeDP+DC95ZuX5x7IX3vWNc2CkO1TWM7KWEVBqRXfYMHdqsurG/vsKfuxBml0ajjCBZH0bARO47sPMqRVnYAXlHAPcW15+8B8AAFT3Uup4mOepqXK2hyR6wIHm1q4LPTuXWIjmSmHy62tEjjv25tek09f0LZMUCMxwDqh+yHplHv01NPx54+D7RXwHT4F1Z4bRLrBqhOdNQAQ5839LslsffPjzXX1AnestrfUWPvitSv4CKxj0kS26jlmImBZ+zMA+fWhVkrt/Y0Ua7edUkbCpNPTCLMwG8+2DeuKTHApEbbfOZItct19wsrOcWqs8bfELNsSNrp4YjPUZ479GZi8uBZoI+6/Jtp+lQQ2bMrBRYHhm02IhGV6sDTUET/pZW2BbZa9nm2s8xajxCwIcF3o9Uov4RBgoKSMwlpzHGaPErrPY241HUFiI6XjRbQP/CW9WpGvcbzgl272f7YcQaTm5fcnNRF6HbMN31yn0tAZtlh3Nm4gTt2zzaeKqyzHuDRkU2O25HPIy8zQY8LjAUwfi8W/0sYxBKlONPF+YZaVyQM3j5Pib97LYkj5QHNTXb47p1Vs9zo9tMfPfCtISF/v/fnLSE1DZCmZSeMNAm3j/gwNxGKYrEgFGbWHv2LoF/lXfDb0Sy5JQysJAR8Zy/3sMNI2Jydy/29wAip9zxGfXBA16V4cG5179lcPL7ifz+m7DJ15atxpz83UWBvN+cU5t/mIqHMq2uMdc5ZhM/qGo698OTyVS+1IONHe4X2PDzlp0LwD6wdUVFWHizGby3e1bmfJrMRAW+d++wyg4EsuVDmE3TmTi8GQ/rMIPI95hogRJ7o9+atf14xRuJ9IqBbVkmDQnzw5vj7hkYkyFUMW0VINNZfamMqOBM5sQDE5tDEYxN+n9DLtSlgFUyhUDEeGp4QQItZ6EM2suN3jusHchsFffqDJcq6KPqLO5xq7LQTfpKGtI/nE7SZDjxOqYHNbiA/R5HthZsRGoMUkCpI1tkiBCMvYcsFEHo4Mezl2dOZgxePZopFw5dqX0dM/I2ZtaiPxvCLPybUFAptHEswC9ZTLiX+XYB0sX4vvJTggK6OfIvGn2Absmhi5myWusd98mwoHCTw47xhSIqnaqmaDUUyw8A7qgae0+W4KTDb0UCSiA++2Dz/yH+1vWxO/qU9S7owcg7csUsLriURDpWREYyN9yAtZt1f8Giy0lw2ew63mBRaBiAlT80JZUc+S/KxGvgxOiwqHZwq/I3xGh2BHaGz27CoHAm8mNsosNIly4ar/viD/4hawiHvSnghakyB8rsRB6Do51gsyvANLDOr54jDgjyyHG2tEeeARqyWhh1AevDwl2Kc0pH2rTxIIz+XazEVXQEiFMDsuGipmyA5UrtRenT7OvOdSGvmrcADRqYsXbs4osUdHMc8/xzjThA2miGcVitZLvSa1hJcIfkn8sD+xdpc0guPAAOgIOo2vjoGfHJNrTlcRQ/G1lnW0c4HRzzksRRZ34WQkDRwZtcxqZo4h8ffqYUg5dL0ZH5wfDRoQ/dYyyp8s4TFRejsXNXh9m5BREziZJ3f6o2vQyrZCFLRo93xMp7loTJIOWznjkh8iXKveqne3hbsDgvT+AZnCOP/Ql522CH+DoR4qDrnAyrLi7/JyCOK/yeC9pKnv9SPOcURVYUu+bC3OrCg3X0cCI+O5L1vH8B8svxYrUQHwqIfGw94nLNq66AldmK3/STk0MqrEHHIU+tb9z5BT9CpXWSUh1pGH47oTAWkRCuEkDqz6Q8fmW/ncTRh7hP+AAI+98gFgx+O8UptDtqpNF5sQX6yFVrq56Nh3ndzCdMxnrCRgZHrDQ9HlDvOEF/luwnraEZF+AHE/wKhvNMJYOUVal3xqykTjzxm0r7q2R5yQMG4WBG+ND3adCkKOt0RpzZBQ7/NHFRsFgsRX9orOEuAQH0qOZRdsEzSVuMG16n/fyOFVoM1CKbwJKvVp3dGNfW13nmbcnqRwfobdMqz0iDD+6KQqrAl5SwpxRC8kiWhugSW3UMk5PffXKqvwlBVKUFOYxuIdDLs/CAK+havlFwZF9Ko2VIugVF8ytu+PO+D6DN3ST9wI3PV6lTjGEiT83XhnIvzMI6zpPCrTQvaUlqsMeyMYeJHrLiYCSkyYJFWupIpPBk04rOrWnUFDKXHC+ZQe6bdU9ThpmmJcr2V0OLyHs1IuSqDEDpIAb9j8lg8if5JzhtCgd/cKpGxObasWuGGZq481dLKkMkI4hOf8JMgOM03o1yzCsf5zTs//OFnUmnAAwV8WbxFb/Y/VbzmIp3HcoOjXfx2Atwm6+qK5HeiljsKc+6Jg9yVpvJPz8C9MvMqUqJmW9592vnvznGtZgN50NE47IdlGUFtvB0WzvvEEnY6sl99KtKvVEK5urLd4sUykOmTMHUDYa466or6IPehEUbv2x1kThtZmSBVspOT6U8mZRPYdTwWJL25hHsdnbiEWjx7IclUyLRmO2l3u+Izt4sHFXoB428kCjZmzCXKU5QRWwACHKxfjAvMoXV/s32XJ59x4vKrFlTOA74PupBSjx7edYInRjNEJWaT6cfuDLL95p9CRHeqAAml59Ic2o3fzB5bezgdDZQzgCyw1iqdl2veiFA1sgwjMIxLog/APb0kLxH9VOvbzZ2CG/T4P6N6Xuceh3ShgCG20ggUjLwBnHSf8XNyx9hvlQ1cmns2rDvPynlZw3a3c92XRAnt8Ec2HghASmiH92UFj24zGvDCZgFcT4OZnAqAigm/PmMvPkd7QeklVZ2SuTefmmN55FZwj0RpC2xpafT3EcaC5t/P2YT302//S45G8s0DQhiqRN827MBXqN6NF/Ajczo4df4KvnSzod5o26l/4618xGc848+URX6Qb7s7PANUvj4fSMTuUJ64HZySOp/onRSi9yHeRUDGgKfkxMgSwA5IlLsz8mPAZGo8EOcad4MLokEL4Ogy4/rvyd5844V/9yaD8ZAIE1JTw35+ADiKL9vzd6LR8b56C/EnXBCrbXDWasgM9tbIErdSYq+ws8vqaQO+7oC9kiW7bk6SicdUNwkgKxlcb9vk8/fk/BArfs6w8dH/5GKLNhabvZ2rIuMSk5qyYlDXm4iJ2ZlHfqDDW7jLf0Kcciz7yL8V1BTTt7sPLk4ufOjgEKC9S16EbOrH1d/UuEqrfUn4gILwHU2aBVts/MBQC08DIQBjICNoGsrBkNLMWrd2tm/bSoJ13OdeAluhU1lWUlZZgcCfi2uw5lj4keiap+9/TZAMjlmB935AsSAL4148BSPwB1G2que1zwogM5bKaho1OMRvKx4OKOwVKDX0/C5CnrJTnH2kAm9irImT2oxsJJZfmovemJQKOK5Thj35y9Irrz4UGqi27/gUy7fMn/6Davfzicxsl4oikhIXR5rl7PAYT7u2DgXjmr65LyYtMwHRdEep1UiUTRC0DJZhPucsB2GYO7sxvuxaneXTlpHjwlqkjDLcOi4JISrYkRbZ7NVOfdokGYQWUgSSDOMYIs5Wo9Dt4bBl+GvqUw/PheeNevn/SpjwAY6yh3IwSAALluQFIT80dX6ECPR7IUoGz1Klh7SSillpixxueRMaENa9At7hLaFFEIBW5zrhZKkyH3lKkmtP9ozX0T+j9ilqa7A+6pxFYlh/KIZi1qQliEfJLDgmMVxT2oXztzazRonvYM4NbUt5ERHicj1UzORSau8tik//YBN0JTQbwvRRUyhZyv2zuVYkIBp5ASgAn4f7PKsym9zgA7/tQlNp9UElfFvhoXCBg8vAR9SAAWx/u7JoAs52WGQJvNLezLiiXbhd2vV7WHm3+hPxW4RnwAcFsr97GOAYBlOIXk6q+p1Jgc1oy2whwYTplQh/9ghT/vkgj/PQAczh59jdSLyAGPah4oAB8L0JCSO+w7QcTOZyhD4L3JwaqLU/7PTWDV3oO4GMhCCGIrfn84sK/U+UvZKbgvnxw5xpw6b5oLJs16qKOtOmBI9KJPvPTG+v3vy+icEBsudUKnkx6+H+ZhLHS8KRYRHs15IughkpFVT7IyQYSDr6cfBz/rz8tl6AHSwF8a6S0qecCKdLShAWoBtGEmAv2yreNGOV9axncZIFAIuUIm0yZMRay90k/vaiss2dbpZkVP3cH85WnHA/Vx5bVhz1D6UilgO54Z17c6YPCIrbLZEVNUgPO730Bp4W9zAVX52h1X2dWmPAyBMeuQ57BCtP8ugk9Mv82FwQoMeY1REXIUCqryd3hnpNIVtCOIpOBS2yNDbCB/oV+OYaIbmSxDyvA3IMTI8Joz6Vj8A27nr2z/I/fR19geUOnCWblurnHS9bYbqQRwWMn2FytX1m8pocQARjZAfAQAAAATbRXHSdGJvXK8N+ruAVmW4pLSyfgkuUHkyOQKVdMmdHaWRitFxMION6q4WXd8BPY9Aay94hzTA8LFez6Azp3TM5fB4mdZG7zl1x/wgw18sCZ9NveYVJjjcg7vXObI/MoOB54v2rWUpLJV5q2Fys/3yt+lDnq5BGp/WI+a+25Z4OSqTOlZLx1vGIfEiyRvWghbiK+TbvkFpro9n/cNd6Pi8V6njoFJConVGIHmFVd+ePLMDj1V8b0+V0iwhLhvCCm4vEn+1XkpNmpVj7BpcT0RseN50V7VnJHx1ymn0j7aKCZjResdDtxLeiGljMpC9LJQK9K0w1KkxZCa0YfyBCGAIWHpoHAdcUsQtXSTCv23CfD6mG8IpHFW61TQXrkHNkaeE+tQOQJiyzQ7xZ8N6b25VPilhdHMVpD34YyiDYOc4J8mKDiww0EqELiaVcDJQaA8OVXyTWtvI+GsMwQYSW0+Fm0s72QF9IKr+mExGAz1nherwOTyN7hn8piIfkNj4BMWInUUI9BM8AAZkcVZx0kAPLHRwSz70rkNZXqUOWD8eQoFFbk/S69WddKbU1B18+ByebK2f/yzZfBMbqhG1M2I5ykGG+WungstmRuqumKEU83E9taxqflJUF6EJDd+8eKMIItzNaeJG+LNekPfEKB0JgGUQNCKJ0Zd9OjgBUt5/p3FJ40s2aBHJ1sLaLuxX96FikFmmPtHBe5NJ7J8spERMWV0FY93V/fiBAa99O5Emm4n/DLaNVxuD1Qn04SlPH+mHdufOurw9jmaK8xQht87WEUx27xUbZGA/yAqFKInfFQCPPyHqJn6DbCwnsxJmj/5eshkEiVhPsMxvRsKLXrKyBmgq5Bn8xt6SPiz4T7oPxMuyr2LKo3dXpwfmJZXr6oel3MN23mAbkfF7thrFl4NizHaj7a0APhRqeiUnmX8ApMGqW8kpxxNO/GPigViTZkbWl1eekwnqJ+G8fjaR2wJp90R22BFtyMuYCxvHjMxwoNkyplYlfJQYyKfRakaQYzZZJ1SFYjfKCfhDy9bObnf6r/CRB5juPbkcfFqhw5lOLp9rG4btKwd6wkg6tyHX8dfrGgRl2/w+8AF05zzPBDhSHiEcOGQjME5vII9zh8HTc4D80uGO0iil2YrfmRiYGOZr1LR6cVk/DVanm+rWorv9zg6gcrIsglnfVxNadRg+VpSJIDfz0c5pQt0KOUpy9Exg7Xdr6y7wwAlkZmOUEnAabvN0lnASScteqoqsJ88lkB5kJVONPvcm5nkk/48OoAG8du19mDmKgQCrMJc6Md6m1jOlZcOCJZgnaXLbi09do6WEVzM6k5u6L6GYL1FlpnbHSD+jMvabDystP59zFYjSKa1aBKYu4VMBtTdBUf/fB6pJSu26lIEZxTkofZ4+Ptxkxk9dSbUTK4qgABD9BBERwK0bemArYIg9zoejwKO1z3qJbs7pdOoi749rdPpnq9XT4/kkxG+sqpAWQ8FZZRppxAfAQx4zcaVwf5er3EN+c2uCBLwjzkbaQhzsak3n/0O/1kL565N4lVX0U7XFej+X2HeRaM/5w9cRZfE4Wuqbf6IKPzN6uvtoQyI2W23OkaFM4/qPO7YBk6ILu59XCUSpbe3PmCFcCzjjgH4XrrvXm4wPxxaIWTuuOA1neo9sBYpviZ2Z7yK8LHUOruAlQg517WHtTuFVEWVVcj9LkeLQu1vqeM1WAsaIW0aXFdPNcUvKz8Au9YuqxTHw3qT8PSaPC4jsUf64QwWr1PFr4xWYZVvomSliDU7ofcsMzViQWMNHk2S1idrtk31Zi9u/7XWc5rYzImTv5UK3hRI6wc77bST/4DOCMWp9rFpBQDcaCiyt+s/dhv0/KkGaBz+Cn5SUjRrbaeFAXXODpTrrCT1GrhQWOFswJfGz3YsfZpIzxkFaeb5v1lAljD/oKAu35s6iyNQ5StcDQruUd/yrJ8kgi5riE5+dU3XbInIWg5QDRmoyEvhM+N8Hy43XRqVTf4BifnpMY+pveNYfjKNVy+IPMfHL/v+S3gbHCXnJioQ3Lp/3fwiODX9aUi63vy5omMU0c2c9ZQBMzj+0R6F5i9me22r6zGQlcRwTSOnzcD+LovCTx9t+t37rVsN9vly4JYM+Cq4P8E9ygJMFjZqPls518/D4t5sOhMdjDJZvoy2fBUQZW+3fNnHcsliDmVqSMQBiKQZMXpLDx2/O3Va3iEeuV0AUTnIhS6r3+iQv0hHjAwShSl9A9jj31Z9GAid4i5iHvr5d3wAMTLhDUGIJUoWlNtEooqLTQM7yelLQnMwE8aSGBr6rd+GzqWEKa0fJpPSbGdXeXgjNAXuHztEpYuEDF2gGxtYcdDFKC8D73FLJAc4KYcyE8HqzRCLAq6UPOQYW5aG4qp4dzhVfwTsrig7kCSsCLCZq+04JG3IHj0wwtR3KQYxjJmueBECoA5Hc6hhGPiQZN0AkvfqdhhNOn8WSUm4KssWaGcOUfeCE/aF88fg1PbaaeyZcxs37XRbLQ2WqU8LCLCt+WKFlRvCqZ6weh55fv8NmVTsuSPsgnGkOvIJaCg1+P6iP2pxEwOOplbZ444t54fYH3fnGqiUK3YhEEaEZUGlvDkmllnx5EdEldDF9iB2ceSeBIlT+JQfeuN3dJJ/wcTG7G4FHThU1opl5PGx4BJpM8YmEKURpxb3h0B5iTNerkxVarRRgpSr3qz6Tdc+pmyFfq9HfpfFQxlJOxEuuN2U14KCHWAMN2BVS0JYhPTTptAD/NBlmsevKcMibyRZPhlrxQ5lwmH8RGxf37+neHKBzcHnFjCekShdsJ0jqbgcysrZ4tiOSePJCN+9xtnvg4mEv8T8evS03i4Iu/VWEMCv/wAv0YRKShm/iGv/A7OKzy0D5viihIydOutrbk0b0R7rOq97KLP+MD4VP6dkUxgw+lZcpEvf+nD3k3mt7oRkZttrnIHg3bRZKkeyf5ULqvfrWbiVZ/TvRNjY4Pv4KrM99twjLpq0AkIhK6av62J/Tj2HZb4KIj94hHMW2iD8ByatKoDSF304VrJnfv/x4AAHm9cTgme3HOFSG4mE5T1MKJOAr6Zca8SHQfaAZXzs+UmQ0q8ZZAKw5qijqJUPnMqZRes2Gm4WoBZId3ldAdc7wnixnZWlPeEu9dZuvH+dkrI8THFQnI2XEh35OlWjLg5rPTL/p+zPvEG57OpvAiBy+X8wdz48Z8gCEoWKag8h1abl5gf37yQ1PhDdPaTzrpSek4Phc0WOnSOUAnKqPWO3G3H1ZN5YoMTfeMOd/fikwidd2X0gVW9rRolFOyAK39XY9XNr1bXtuXKEdjHiVHQFW+JrtIc580SkJh36O/5AACjJK3F2kO+er3eITU+ABHo72k0E6O5zZPjw25/xME7O1GkaMghUgR7g1Ssw+Vy7lbmRT6MeoQQUoRv4+/5qrmZZnhKXjFE26az+qlo2UyjnGnoO9pvTok5PJ+RshOOND7C+1SjMscAR78zCBlJQKQDLg4G9+L4xbZVXQSdc7Rbh5QzBnM3lrXbSBKLTLIporNuRRJaWeCBXoHl65ydztcsk1QvJewk+tpVotAuhuEfAztrt2BK4u6/ra+7rMEiFnUDtLVwvLyB/AZl0EsPAC8wcCzDsO2K6we309qJtrU2c6yegYXttjcOifLldmQQRppgk1tDU4cdjI8XwqAPOKaIxUnVOIhjHwmHOeDUguV2vlxIpv+ucAjUwRuLDNPFIqFMcBW0TVDY6a+mlm8LGnStP9KaTVB60IoFLPtdND2I+JlSEqeSVeyJru4jXjTzWD82Zg1HZL2vb2p8MrI406qRq/ME92xd1BkssgkdsZgJdPn+55FUtrbxJNSam6eh1ZWQoD+G9e7UhsrYIA2jyzcv3StjioKzSk7h/XgrsO/yi1LnfOROgAxOyIcmRavauEx7Xs9BxzdP3b+YrVhmCkBKHd8JgznEkPhCW+yUhGrOZqRWF17Bx361V4XANz26M4cJEdIQi+6juPyH3U86nxpHHmWURZvY2ADdVbM5B8pDKPTFkapujAGsOtg4ntv6xa3Fisl8HsxK1J+NtDqtzXTN3Dl162Pyeo3zDioGP7OKNDowthUjHBxlNlgKsHpysJQhUxTluxBM75NTlWXMj+JDH1Q79yL8QJERjgP0l8WZSyk0cVIGtnLniBP5jHn4kpUqJS9h1zitRX243KOZo/dxxVnZmW2NogAnVK1cN4xYXMqgzv7KKgQ8f5/8u10hBGj1VGF4MKOF+dnTYJ0OGI7BQi5EH4roD2XVYIPhjg5HAGIs9ji0zB5dFq9OwkXkcqEyCZDxY/luhyygjakQMHuWU4OBslUh9lnX4KngakK57ed+N7dXJly208YT2L3Cj98vxAoGmi32lga+AnNFvVGslT0feBT7xgV6SUDETVYcojDB6eh6VeguDGO+G6VvBa2NQ49d3+ZW3hF+fFCXBL4VwqKlj4fn2r/P++vw6Z/6AhsRM9XnePQsQN9WM4wsp9nHSLQT9qcb8K5bGyGQRF8TvEVaO5dpDiC9WtTD88I66cs8pp3WRMRSbY0oZdiT/N6Hrj0v4DP3MMIRdtdH+kRU2k83nI7M6FbB/9/HxcWZBtWo8QIwih+jfLuDbONXrA95+1I5eVz+5Z7aa6bhNMZ7+i0yWIudIUO7SZRlOuXV+iKK/AgI2mtfxp+uEhGyor3xp8ZPWpOElPIxqGqyXwF9KoR4835RFWx6ppua8icymsdSp5dn8Qoio2QLDNd75IigX/YA52+p/cwKqb6yhY9MhaBmn363i9h/6jCze18b/dhuNK3tJXsrsLxN97LqSSjjgtmlJTsGV277lqlNtxgJrIw3XpBnYplkEE9xiZE0Y+RmbKkY8xuRkUieFVSYbz3D2dptwKdg5iEgx2R2WprC1XMUKAFtm1AUh7hITByChjQM7/uo+Cbqe94aL31hbc5xFn7q3x674YHotAb3Mzm2GQm6ftre51ZpvzcVzZlB5UEQjb96JFfj5JwYM5mwNnXBOet/ewUna3rTQJoJJKektjN5roIT/DY/5W5jzqAUpcba2lkAllnJnpKo0t3q7zFSQdxioxJuTGV9BcqDmElgljiEocbq1zGRbi/CX5iV42KPlOd9Qk+KUd2bQqfd6XRthLCorYdfU/2NVn+ydumZ842QU6naxZF3Hcjfn3JjyD+jpFgzzK1M4zLv0YOI960WSxUAD2xIxmwUKs+zTSkWfIRlwuqgkxSeiSrB/fZY1YQJrpJ0AaCoK6CIvHpULfzD0D7Tf7Z3Y6QG3m2Fsw5ihDe3yxX6HXgTWFc+RecjIXPc8SD/ntTRt7whd2oVVN9R4+bROTQg/zpGv7+3+TLmFsQ2bwHG7ViZNrI6Ii3bWp9DRrlC9yDXZZBwglv3p61452SHL+Bmj11d77wKi24JjLqovz9Y02i/E6Za0IqqN+jgs3ro/YECkAOIEz87LOh4pGPz/24Oc/H7E2aGEZx5dooCbPR0s2PVzeCC8EdxybT8SScAJVHbHYtY5ZTkKHdMSkogUkZVVbSqFtor63w+/BC2syLnZ8lfSBHRAFYVX2ihfzlQUpYaQJswv8IMQ3gpWuC19q8C9gZgHHZWsQHRdQEhUtrFUSrngSxUrC5mPqEblYOMave89SU8AuT3ZPPv65QsLjaVQT+INd7Oy2a4CGqfoVXSqCFmr4xDNHW/6aZ9C2j497jpPJJpQYulUCsSargjeoOmQ8c6i30y8cd4P/bexVOLaRjLOrbpjHj/A66BwXXefySE0P22O1f/BLlA3mCYgPPSmiM5LI1fry0/UjJ0GfrS7tPF5uJrNtKUiLPO8YPOjLYSIIbcs+Tn2VjCxVQQMvZPwiSVevOl8IYnKi+5p/RvPmWQRxGhBvY32mMSlD+iEr3u7qadXz0e9ZV+ETeCuSdt57KDTIIIXE7qQcbkoF/Tzc6bLxB5vO3HhekF4dkTwVvTOgs0lcLmERHdxUTBmfVHte5Lr0NndEkg9akWhmW/MDMs5EkrYm3OnIZH5NNW8Cd975XMPpw8DjiWKEqkCzmUdgDMJ95qo+mdh1f3GT//tpDE0ihIqGZeO7kfUQSxfZfZ+lBPHm7zFRJBNHI7oMhEhPi0Su7iiENmhZB2v3ON0kVyPcGzbifN4No8zQMvR58ZSNhXywqZArY/2Yb+ivEOUoVX0wyjmxYT/ZxEl1XNJXEEa9Qp5R4pzdcq0JzkaM7AyWhIJHarUamsrq5CruS9ecaO8o2USGZ9Lbe1Z33pnSbN3q7ozIZuXhLnwZ/iLMpfxtj6PK0In4D2S2GBzI0eP2TCb3YGE1sz/EXxHPPNdikb9c3SbO+K3I7p27aFf3nsbXGRXP/fuqEdqRdDeiNCapxYGxFGoowVIeeAEWVPgHup2OpqVpdYXXMnTcbUJbmADjzMaUMtbu0+5TG4BHGepVUxst2s5TIfVabngXz7er0iXx6Ll4jk8jOJJZ0mViJKmPCzXhS8/a8sq7FawkRz3A+8Wp+d+pbb2V0JUM6d1/geaP0J91x49F4e5y9rdIqf3wBMiDcuYY0rYrdu3K7goaRzE1ioMttVzJXHNyktPWF4ZgdpApH7IavjX9qCty1kXeV9OCacqpgmM+oSEYdA4O3qY/wiUiHbZpAdRILWNG6XVcV3P7JXmzOUvxN9cB/hrjnf1CY/rX0h9xexsO8DyYZ0lisxBNYNNZ3vIt+wQ/tFXx942r4nie19/7WnbwYBDpmy3KiLQrR46wuQ03t6U+u1/FkdZOOL1JeCxpNB65Q4rQHo4dQboahRnJIYAj7uhzqTMbAtMING2UyNgu+gOTiamO9IR9G2hWOHBqxPLxV4Pwz7pU/4wsufPWynv1Qv03OpkK7+7DIFnX2PRB4ugj1hhoODZEIQDlUe6wtjoNkUo9FaCbjWziNmFq/t18feopBWFXzBYOrb+1Qsj6myPHoxCT+47SHAUQ+Yu/10nBBnvzYOd+dE3CMGznLmc0jmecscKae/Ojx/drS4SN1dmUVljMqIvV3YLcp5odz/Ktlh4mxQ4n2P91kH+YOLsiGAuagBwLXiS17YKIzVEjKOoCkBDKiuswZdx4CxN4HsOr6KWT6VIxR49+fto91xsegrmTSYi3TPsSjB7ScGgQOC3sWtqV0Trn0cU4pFelq25DXgu9epM2qd1f99m7590Nueyd79yzZdTeJROfk+LQFgSfNwPY+g9PBMVXQm21YS103BKc0InUktoaQVLKubSeYWruuMxLzVsg7iXyk311Hnk0+lfCKkPMcVq5U9S2obEaP0DHaIUvbDBRh6/31InndSVRke8XUOizxjS5u8p0xmoT1tuZZsJUgbQl5Rjo5hIv7NUXyZXqb6O0NWATa/AREY6SSCCNcAdIY96R0EuRht0iSG9hn6l8tyB3LiSW4BuR2U2J1MbSqgpI3Aov0CmShP1fkFR4TLZgYOOsXP1wFU8x1BSnWWqmcnYoMX/Kg2IL0rBYTmahKACtS4n8HX/H4rvVvbgAcYw1eEnaSlXS37etCcntVDem0y4kWb1U15s+/uQIuqHS/OmT9rXCQZnhRAq/8QFu3cH33xcgmUW/nr9YFPDEXdQ3KnQIJFYfrisJ3UTVQHkHCyyy29undT6sdyrUnoZlrOzAiA89uTt6V7cnUcfTbtz/Oy6Y1M4PXYy3R03dmDG/1JIIN5bc2quO505rUCNGap0n78WCAkKa6zQkhakwwUcQGRE1FvikMn+ADk25uN5o2b3FDwXamRCk5x/ijRHd+1FzPhvefwlZbmYrd0+iKhGHZX8NxdSB02UxU8BrEg2D419kCNmKubZGZow3S3et8MXPqc3DI4cqVGnl3S//yTqWixRqeXrXVaM+7hIqoWPd2IJizSmBuUppD5b2f1TAuYfr4tECEPZwWlYCrmLxNR6Td5dI0/Lc+/STXY+d/tJK8ZA+Hyedh1Zk40MxDc1GvuYLNxUVUFMtaPzNd2b9LPRjkP9LgBGnIU+h9O5Js4ZjTKa5KugPP2rSIXoux/0kIMdenbU5163aquoyfZOtZnHV23RKW3JOmZFBpHvAtxUgQFMLSCZTQpjUHKeBxXhk0PHRm37MRDsweVcMz2H+Cs5Yddal2wA3v5NiZqZwV92IAWaUEN9Kb/Mg5tzHXctcS15gia0ajzWS+aU5/Ye/Dp3JhHPHS1gxJr8OfAqXd6siDcgU+apHDwJysbHC6tEOSRnAjLdPhWh24jZIAxGQlajINWjFqaYk2pMGTOT5hRnZ8Uk6QYE1dVR5yQmzL7DaW72OsPNlJGCra3QtZ8kwAv2v+ddnRJIU7Z/Q5C6DHHqdDGh33un6HqcKRSa1GWatUWxPzOe6lM7/iiyWn/kz7zB9FB0kyBl2ZSSyfr+6nSp6qT2kV9zC+DVGyzV1ipIBCgj3n6FzI/6cX/BrYqBoaGgpM6HqYF808De9m/efNK7o0uQKVuOwVw43Ntfa5jASFLeb/mPtY7yYo5NCAiycrmvaN1uc1QvW0tveH0m4iqZD9R1JA0ZiwFNv8T/OywZ7bxL9gOB6VsZtsvxcUba9YHUgiU2gvsJIcHhOxGcwYP10in7Vxh58y+RSY6xOyVMmrGX80PyWABsW9iDSc1lZ310S8Xnjpag3RvKB1cMebLVyQsrh6ui71qs6nkLsoT9va6eSO2xYHxwOUJBy2unRVNYvzXS9Fb8GRdQZXnZiI81/mTASFr3lLL3zwraugmyAHfrtfNalUXbZldOS1NAoyq9et3bSib4Ld+f/X8z6m8loAAkho5tpt7vA026o2C4fHAxWsIxFMuTuNLi+BjFmCbbOTl/7BxE13NE6XgAGFmw9FkWDDZV3BXi7Rf/q0L98HZ8tD7y2hxZENHPTB0ZWw2w9HUYvXs5ocnzbo5v1Jg8DOeFmY2i1/deBNx/EigKgUPc7p7d6C6TFDyVJb/EAVta9Yvwuc5PKGXt4T4uYsy6Qkcvl6egIc2iux1WzlJC558R7gXW1+i4f9q7cOQaIg5harHozA4tAlIrVRjPjsrPNuw/JnWJqLoepBKw2aui04iJYGh7Nn730iPGwVWn6BZd1WtHz5iDSlHd99g/Z1VQP4XI1Ws/qnoA33vdz9fGlnhZCESpHtv9eHFnu+F06SriaSr8wqbO5BTCjvd4i3frDUt2Ot/DgZaDIX8RdENn1rnc/TUVwFAKCq8h+aP7vUIJ/R7W6llio61BUa21k26nKe22r7+DPywWqXBKANDezGVS0/2hCjkIJvI6Dmus955kPEIHqbkypCE3DM/XGJox03nLjIi8WlQtKO8BpbwXY5Z7bGbLb5P6dXCLqQ4LQdlO/QL5XMiEy/pDLaYWzEDLv5dXNS9xXPNcYZDa/Hw68JTUMpgPB4VHJc3i5g3eYbz8nI2YsXH6IqQFivojuVeOR5VLoTKesdz7cxcqFvLYG/ttn4u6428+o57+1NPT5KgMGulMUePVK1Z3C6wj+Zr0nq5HIl/HC6RUnBkNRO0oDz4Fb71R3cI0RFivZIWlFtqeB+QOw5K5LOZQDhmnljHi+fb+QwQqV0/y+w4J4aNVaHlr8BcvbeUUEx2Lo1tlKBMm1iAgcoYT+OKMx86vWPwMz4ez17++fsDSOyuZo88XVsKHOQTYiDKBEkzdHMI2Lbh/0L2f98UgE/Wmve6eGNvKeE0WXPXktCGAjbNfZi1kd984VoG7AhRemTlvG/wAAeyl0y/Ks2q+iu0pah5kOcKY1WSnEbZNB2WULFT5obHZVmeyzP1kGPZk/W6fvytDDFdLSUs/4m9RhISxGgamU7lmz7+ahxX2/Jah26ugOlrlar7ItmbemOH9tfUpEE4tg0dHt/oqqdem8uQBeEvND7jKp+a1wbL+XPd6ke+btKsLPSmIFoM9bT/sDQR9rShcwHN9kgnHe7ejNTN7jW1C95Likp4JIPBH3gAU7YjdAAAJYPUBrUl3RruwyI8cpf81yPn1Xuo/wkpwwqu27xkvqEGYHdMgvPSfNZT+mvZiABez9ux2rL0hN76Nw8tlTwFAa2Q/aLlrf7Lw2Y9Y1+mmRm/C1ODHX0LmrctBn0UjGMkU3VeTCNCh8mXpIsFWtekhuvFjlLeGUZcapfnWIVEMPi6Ra0EgRjud0ZDWK8NDhgTNbp5gcKBQhzppQbkeL4qRhg8GXBykMFQReQFgG0Yy4ssiYByn46HZNirviiZAA+sXCCZgmi+uw1eG04FDqTZ9mPZ6WcudZCP2hpvu9kI3lOXy7Gz46bavVKgf651UdSkz09mmoBUqGvNL5ThFtfR5OyarHrf390sMjyb3nz431lFQWZF5NMYNWJ5a4bZ1iWZ0+ehPYlfs9L8bHfBT+1q2krZyDgwI8rL0qCm7pa9tHPZqEP62Kq29byCkC9K6zLyTUmAxt2mjKV3fC9GSAJnCeIygwgDI/X0zAKsamYL8cDXymDGlt4nUaIG+Fhie7NZar6uirzwvB0u4v6R+TlBj71BpTU0Z8r/nUUSBoZNya8Bv5Bv2aADrv/OOAAA=",
    colorSrcMobile: "data:image/webp;base64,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",
    monoSrcMobile: "data:image/webp;base64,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",
  });

  if (!hero) {
    background && background.classList.add("is-fallback");
    return;
  }

  /* the module keeps itself sized to #webgl; orientation changes need a nudge
     because the resize event can fire before the new layout is committed */
  window.addEventListener("orientationchange", () => {
    requestAnimationFrame(() => hero.resize());
  }, { passive: true });
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", boot, { once: true });
} else {
  boot();
}