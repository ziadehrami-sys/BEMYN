// Hair floating in a soft breeze, drawn with WebGL over the still photograph.
//
// This is image displacement guided by the photograph itself, not a 3D hair simulation.
// Two small precomputed fields (made offline from the photo):
//   hero-field.webp  red   = how free a pixel is to move (0 on the face, neck, top and
//                            roots, rising to 1 at the ends)
//                    green = distance along the hair from the crown (roots 0, ends 1)
//   hero-flow.webp   red/green = the direction of the strands at that point
// Wind, in layers, all weighted by the field so the roots, face, neck and top never move:
//   sway    a 1-2 degree rotation around the crown (plus skewX on the straight side)
//   ripple  fractal turbulence flowing with the wind (the GPU version of feTurbulence +
//           feDisplacementMap), strongest at the ends
//   flutter fast waves running from root to tip across each strand
// Curls get the same wind, shorter and springier. Gusts with unrelated periods mean it never
// visibly loops. A moving pointer adds wind in the direction it moves, eased in and out.
// The still photograph stays underneath: without WebGL, with reduced motion, or on any
// error, the page simply shows the photograph.

export interface BreezeOptions {
  /** Part of the photograph the canvas shows, in 0–1 image coordinates: [u0, v0, u1, v1]. */
  rect?: [number, number, number, number];
  /** Photograph size in pixels, so displacement amplitudes stay in image pixels. */
  size: [number, number];
}

const VERT = `attribute vec2 p;varying vec2 v;void main(){v=p*.5+.5;v.y=1.-v.y;gl_Position=vec4(p,0.,1.);}`;

const FRAG = `#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
varying vec2 v;
uniform sampler2D img;
uniform sampler2D field;
uniform sampler2D flow;
uniform vec4 rect;
uniform vec2 size;
uniform float t;
uniform float gust;
uniform vec2 wind;
const vec2 PIVOT = vec2(1025.0, 300.0); // the crown, in photo pixels: the hair turns around it

float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float vnoise(vec2 p){
  vec2 i = floor(p), f = fract(p);
  f = f*f*(3.0 - 2.0*f);
  float a = hash(i), b = hash(i + vec2(1.0, 0.0)), c = hash(i + vec2(0.0, 1.0)), d = hash(i + vec2(1.0, 1.0));
  return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
}
// fractal turbulence, the shader equivalent of SVG feTurbulence
float fbm(vec2 p){
  return 0.6*vnoise(p) + 0.3*vnoise(p*2.1 + vec2(5.2, 1.3)) + 0.1*vnoise(p*4.3 + vec2(9.1, 3.7)) - 0.5;
}
void main(){
  vec2 uv = mix(rect.xy, rect.zw, v);
  vec4 f = texture2D(field, uv);
  float w = f.r;                       // 0 at the roots, face, neck and top; 1 at the ends
  if (w < 0.002) { gl_FragColor = texture2D(img, uv); return; }
  float dist = f.g;                    // along the hair, crown 0 to tips 1
  vec2 tg = normalize(texture2D(flow, uv).rg * 2.0 - 1.0 + 1e-4);
  vec2 nm = vec2(-tg.y, tg.x);
  vec2 px = uv * size;
  float side = smoothstep(0.57, 0.66, uv.x); // 1 = straight hair, 0 = curls
  float g = (0.85 + 0.25*sin(0.9*t)*sin(0.37*t + 1.0)) * (1.0 + gust);
  float tip = pow(dist, 1.5);

  // sway: rotate up to ~2 degrees around the crown; roots carry no weight, so they stay locked
  float th = radians(2.0) * (0.6*sin(1.3*t) + 0.4*sin(2.3*t + 1.0)) * g;
  vec2 r = px - PIVOT;
  vec2 rot = vec2(cos(th)*r.x - sin(th)*r.y, sin(th)*r.x + cos(th)*r.y) - r;
  // skewX on the straight side, pivoting at the crown height
  float skew = tan(radians(1.5)) * sin(1.7*t + 0.5) * g * (px.y - PIVOT.y);
  // wind ripple: turbulence flowing with the wind, strongest at the ends
  vec2 q = px / 150.0 - vec2(t*1.9, t*0.4);
  vec2 rip = vec2(24.0*fbm(q), 13.0*fbm(q + vec2(17.3, 4.1))) * tip;
  // flutter: fast waves running from root to tip, across each strand
  vec2 flut = 7.0*sin(dist*11.0 - t*3.4) * tip * nm;

  vec2 s = (rot + vec2(skew, 0.0) + rip + flut) * g;
  vec2 c = rot*0.7 + rip*0.6 + 3.5*sin(t*3.3 + dist*15.0)*tg + vec2(0.0, 3.0*sin(t*2.6 + uv.x*9.0));
  vec2 d = (mix(c * g, s, side) + wind * dist * 16.0) * w;
  gl_FragColor = texture2D(img, uv - d / size);
}`;

function shader(gl: WebGLRenderingContext, type: number, src: string) {
  const s = gl.createShader(type)!;
  gl.shaderSource(s, src);
  gl.compileShader(s);
  if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s) ?? 'shader');
  return s;
}

function texture(gl: WebGLRenderingContext, unit: number, source: TexImageSource) {
  const tex = gl.createTexture();
  gl.activeTexture(gl.TEXTURE0 + unit);
  gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  return tex;
}

const load = (src: string) =>
  new Promise<HTMLImageElement>((res, rej) => {
    const i = new Image();
    i.decoding = 'async';
    i.onload = () => res(i);
    i.onerror = rej;
    i.src = src;
  });

/**
 * Starts the breeze on `canvas`, drawn over the still photograph `img`.
 * Returns a cleanup function. Adds `is-live` to the canvas once the first frame is drawn.
 */
export function mountBreeze(canvas: HTMLCanvasElement, img: HTMLImageElement, fieldSrc: string, flowSrc: string, o: BreezeOptions): () => void {
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return () => {};
  let gl: WebGLRenderingContext | null = null;
  try {
    gl = canvas.getContext('webgl', { alpha: false, antialias: false, premultipliedAlpha: false, powerPreference: 'low-power' });
  } catch {
    gl = null;
  }
  if (!gl) return () => {};
  const g = gl;
  let raf = 0;
  let alive = true;
  let visible = true;
  let gust = 0;
  let gustTarget = 0;
  let lastX = -1;
  let lastY = -1;
  const wind = [0, 0];
  const windTarget = [0, 0];
  const cleanups: (() => void)[] = [];

  const begin = async () => {
    const [photo, field, flow] = await Promise.all([img.complete && img.naturalWidth ? Promise.resolve(img) : load(img.currentSrc || img.src), load(fieldSrc), load(flowSrc)]);
    if (!alive) return;
    const prog = g.createProgram()!;
    g.attachShader(prog, shader(g, g.VERTEX_SHADER, VERT));
    g.attachShader(prog, shader(g, g.FRAGMENT_SHADER, FRAG));
    g.linkProgram(prog);
    if (!g.getProgramParameter(prog, g.LINK_STATUS)) throw new Error('link');
    g.useProgram(prog);
    const buf = g.createBuffer();
    g.bindBuffer(g.ARRAY_BUFFER, buf);
    g.bufferData(g.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), g.STATIC_DRAW);
    const loc = g.getAttribLocation(prog, 'p');
    g.enableVertexAttribArray(loc);
    g.vertexAttribPointer(loc, 2, g.FLOAT, false, 0, 0);
    texture(g, 0, photo);
    texture(g, 1, field);
    texture(g, 2, flow);
    g.uniform1i(g.getUniformLocation(prog, 'img'), 0);
    g.uniform1i(g.getUniformLocation(prog, 'field'), 1);
    g.uniform1i(g.getUniformLocation(prog, 'flow'), 2);
    const uRect = g.getUniformLocation(prog, 'rect');
    const uSize = g.getUniformLocation(prog, 'size');
    const uT = g.getUniformLocation(prog, 't');
    const uGust = g.getUniformLocation(prog, 'gust');
    const uWind = g.getUniformLocation(prog, 'wind');
    g.uniform2f(uSize, o.size[0], o.size[1]);

    const resize = () => {
      const r = canvas.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = Math.max(1, Math.round(r.width * dpr));
      const h = Math.max(1, Math.round(r.height * dpr));
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
        g.viewport(0, 0, w, h);
      }
      const rect = o.rect ?? [0, 0, 1, 1];
      g.uniform4f(uRect, rect[0], rect[1], rect[2], rect[3]);
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(canvas);
    cleanups.push(() => ro.disconnect());

    // A passing hand stirs the air a little, in the direction it moves, then settles.
    const onMove = (e: PointerEvent) => {
      if (lastX >= 0) {
        const dx = e.clientX - lastX;
        const dy = e.clientY - lastY;
        gustTarget = Math.min(0.35, gustTarget + Math.hypot(dx, dy) / 1100);
        windTarget[0] = Math.max(-1, Math.min(1, windTarget[0] + dx / 220));
        windTarget[1] = Math.max(-1, Math.min(1, windTarget[1] + dy / 320));
      }
      lastX = e.clientX;
      lastY = e.clientY;
    };
    canvas.parentElement?.addEventListener('pointermove', onMove, { passive: true });
    cleanups.push(() => canvas.parentElement?.removeEventListener('pointermove', onMove));

    const io = new IntersectionObserver(([e]) => {
      visible = e.isIntersecting;
      if (visible && !raf) raf = requestAnimationFrame(frame);
    });
    io.observe(canvas);
    cleanups.push(() => io.disconnect());
    const onVis = () => {
      if (!document.hidden && visible && !raf) raf = requestAnimationFrame(frame);
    };
    document.addEventListener('visibilitychange', onVis);
    cleanups.push(() => document.removeEventListener('visibilitychange', onVis));

    let t = 0;
    let last = performance.now();
    let first = true;
    function frame(now: number) {
      raf = 0;
      if (!alive || !visible || document.hidden) return;
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      t += dt;
      // eased like a power3-out tween: quick to answer, slow to settle
      gustTarget *= Math.pow(0.25, dt);
      gust += (gustTarget - gust) * (1 - Math.pow(0.05, dt));
      for (let i = 0; i < 2; i++) {
        windTarget[i] *= Math.pow(0.18, dt);
        wind[i] += (windTarget[i] - wind[i]) * (1 - Math.pow(0.04, dt));
      }
      g.uniform1f(uT, t + 0.6);
      g.uniform1f(uGust, gust);
      g.uniform2f(uWind, wind[0], wind[1]);
      g.drawArrays(g.TRIANGLE_STRIP, 0, 4);
      if (first) {
        first = false;
        canvas.classList.add('is-live');
      }
      raf = requestAnimationFrame(frame);
    }
    raf = requestAnimationFrame((n) => {
      last = n;
      frame(n);
    });
  };
  begin().catch(() => canvas.classList.remove('is-live'));

  return () => {
    alive = false;
    cancelAnimationFrame(raf);
    cleanups.forEach((c) => c());
  };
}
