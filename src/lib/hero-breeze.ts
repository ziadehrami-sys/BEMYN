// A soft breeze through the hero photograph's hair, drawn with WebGL.
//
// This is image displacement, not a hair simulation. A precomputed field
// (public/campaign/hero-field.png) says where the hair is and how free it is to move:
//   red   = how much this pixel may move (0 at the face, neck, top and roots, 1 at the ends)
//   green = which hair it is (0 = the curls on the viewer's left, 1 = the straight hair)
// The straight side gets long, slow waves travelling outward along the strands; the curls
// get a small springy bounce. The motion is a sum of sines with unrelated periods, so it
// never visibly loops. The still photograph stays underneath: if WebGL is missing, the
// user prefers reduced motion, or anything fails, the page simply shows the photograph.

export interface BreezeOptions {
  /** Part of the photograph the canvas shows, in 0–1 image coordinates: [u0, v0, u1, v1]. */
  rect?: [number, number, number, number];
  /** Photograph size in pixels, so displacement amplitudes stay in image pixels. */
  size: [number, number];
}

const VERT = `attribute vec2 p;varying vec2 v;void main(){v=p*.5+.5;v.y=1.-v.y;gl_Position=vec4(p,0.,1.);}`;

const FRAG = `precision mediump float;
varying vec2 v;
uniform sampler2D img;
uniform sampler2D field;
uniform vec4 rect;
uniform vec2 size;
uniform float t;
uniform float gust;
void main(){
  vec2 uv = mix(rect.xy, rect.zw, v);
  vec4 f = texture2D(field, uv);
  float w = f.r;
  float side = f.g;
  float u = uv.x, y = uv.y;
  float ph = t*1.1 - u*7.0 + y*3.0;
  vec2 s = vec2(13.0*sin(ph) + 5.0*sin(t*0.63 - u*11.0 + y*5.0 + 1.3),
                6.0*sin(ph*0.9 + 0.8) + 3.0*sin(t*0.41 + y*9.0));
  vec2 c = vec2(4.5*sin(t*1.7 + y*14.0 + u*6.0) + 2.5*sin(t*0.77 + u*19.0),
                5.5*sin(t*1.9 + u*10.0 + 0.5) + 2.0*sin(t*1.13 + y*17.0));
  vec2 d = mix(c, s, side) * w * (1.0 + gust);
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
export function mountBreeze(canvas: HTMLCanvasElement, img: HTMLImageElement, fieldSrc: string, o: BreezeOptions): () => void {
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
  let lastX = 0;
  const cleanups: (() => void)[] = [];

  const begin = async () => {
    const [photo, field] = await Promise.all([img.complete && img.naturalWidth ? Promise.resolve(img) : load(img.currentSrc || img.src), load(fieldSrc)]);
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
    g.uniform1i(g.getUniformLocation(prog, 'img'), 0);
    g.uniform1i(g.getUniformLocation(prog, 'field'), 1);
    const uRect = g.getUniformLocation(prog, 'rect');
    const uSize = g.getUniformLocation(prog, 'size');
    const uT = g.getUniformLocation(prog, 't');
    const uGust = g.getUniformLocation(prog, 'gust');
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

    // A passing hand stirs the air a little. Never more than a third stronger.
    const onMove = (e: PointerEvent) => {
      const dx = Math.abs(e.clientX - lastX);
      lastX = e.clientX;
      gustTarget = Math.min(0.35, gustTarget + dx / 900);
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
      gustTarget *= Math.pow(0.25, dt);
      gust += (gustTarget - gust) * (1 - Math.pow(0.05, dt));
      g.uniform1f(uT, t + 0.6);
      g.uniform1f(uGust, gust);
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
