import { frame, isReducedMotion } from "./clock";
import { assetUrl } from "./paths";
import type { ProbeBuffer, ViewerInstance, ViewerShotConfig } from "@/types/brick";

const VS =
  "#version 300 es\nout vec2 u;void main(){vec2 p=vec2(gl_VertexID%2,gl_VertexID/2)*2.;u=p;gl_Position=vec4(p*2.-1.,0.,1.);}";

export const FS = `#version 300 es
precision highp float;
in vec2 u; out vec4 o;
uniform sampler2D img;
uniform vec4 box, lens;
uniform vec2 res, px;
uniform float w, cmp, pts, vid, t, fog, sway, side;

float h(vec2 p) {
  p = fract(p * vec2(.1031, .1030));
  p += dot(p, p.yx + 33.33);
  return fract((p.x + p.y) * p.x);
}
float vn(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3. - 2. * f);
  return mix(mix(h(i), h(i + vec2(1, 0)), f.x),
    mix(h(i + vec2(0, 1)), h(i + 1.), f.x), f.y);
}
vec4 pic(vec2 p) {
  if (min(p.x, p.y) < 0. || max(p.x, p.y) > 1.) return vec4(0);
  if (vid < .5) return texture(img, p);
  vec3 c = texture(img, vec2(p.x, (p.y * 2. + 1.) / 3.)).rgb;
  vec2 q = clamp(p, .002, .998);
  float m = texture(img, vec2(q.x * .5, q.y / 3.)).r;
  m = clamp((m - .03) / .94, 0., 1.);
  vec3 sky = vec3(1., .8745, .749);
  return vec4(clamp(c - sky * (1. - m), 0., m), m);
}
float lum(vec2 p) {
  vec4 c = pic(p);
  return dot(c.rgb, vec3(.3, .59, .11)) + (1. - c.a) * .9;
}
vec4 lines(vec2 p) {
  vec2 e = px * 1.15;
  float a = lum(p + vec2(-e.x, -e.y)), b = lum(p + vec2(0, -e.y)),
    c = lum(p + vec2(e.x, -e.y)), d = lum(p + vec2(-e.x, 0)),
    f = lum(p + vec2(e.x, 0)), g = lum(p + vec2(-e.x, e.y)),
    i = lum(p + vec2(0, e.y)), j = lum(p + e);
  float s = length(vec2(c + 2. * f + j - a - 2. * d - g,
    g + 2. * i + j - a - 2. * b - c));
  float k = smoothstep(.22, .85, s), m = pic(p).a;
  vec3 paper = vec3(.985, .99, 1.), ink = vec3(.12, .14, .19);
  return vec4(mix(paper, ink, k) * m, m);
}
vec4 clay(vec2 p) {
  vec4 c = pic(p);
  float l = dot(c.rgb, vec3(.3, .59, .11)) / max(c.a, .01);
  l = .26 + .72 * pow(clamp(l * 1.15, 0., 1.), .62);
  return vec4(vec3(.96, .975, 1.) * l * c.a, c.a);
}
vec4 paint(vec2 p) {
  vec4 c = pic(p);
  vec3 k = c.rgb / max(c.a, .01);
  float l = dot(k, vec3(.3, .59, .11)) + .001;
  float q = mix(.34, .78, floor(l * 5.) / 4.);
  return vec4(clamp(mix(vec3(q), k * q / l, .92), 0., 1.) * c.a, c.a);
}
vec4 pass(vec2 p, float k) {
  return k < .5 ? lines(p) : k < 1.5 ? clay(p) : k < 2.5 ? paint(p) : pic(p);
}
void main() {
  vec2 p = (u - box.xy) / box.zw, at = u * res;
  p.x += sway * (vn(vec2(p.x * 7. - t * .8, p.y * 6.)) - .5) * .006 * p.y;
  float k = floor(w), f = fract(w), x = p.x;
  vec4 c;
  if (pts > .5) {
    float s = max(5., res.x / 150.);
    vec2 q = (floor(at / s) + .5) * s;
    c = pic((q / res - box.xy) / box.zw);
    float l = dot(c.rgb, vec3(.3, .59, .11)), r = s * (.2 + .34 * sqrt(l));
    c *= smoothstep(r + .7, r - .7, length(at - q));
  } else {
    vec2 b = p * vec2(26., 26. * box.w * res.y / (box.z * res.x) * 2.1);
    b.x += mod(floor(b.y), 2.) * .5;
    vec2 id = floor(b), in2 = fract(b);
    float rows = 26. * box.w * res.y / (box.z * res.x) * 2.1;
    float due = id.y / rows * .68 + h(id + k * 7.) * .3;
    float age = f - due;
    float n = age > 0. && f > 0. ? k + 1. : k;
    if (cmp >= 0.) n = x < cmp ? 0. : 3.;
    if (lens.z > 0. && length(at - lens.xy) < lens.z) n = n > 2.5 ? 0. : 3.;
    c = pass(p, min(n, 3.));
    if (cmp < 0. && f > 0. && age > 0. && age < .16) {
      float glow = 1. - age / .16;
      float j = step(.06, in2.x) * step(.12, in2.y);
      c.rgb = mix(c.rgb, vec3(1., .42, .12) * c.a, glow * mix(.95, .3, j));
    }
  }
  float n = vn(p * vec2(6., 4.) + 3.) * .6 + vn(p * 17.) * .4;
  if (side > 0.) {
    float d = min(p.x, 1. - p.x) / side;
    c *= smoothstep(0., 1., d * (.6 + .8 * n) - .12 * n);
    c *= smoothstep(0., 1., (1. - p.y) / .1 * (.6 + .8 * n));
  }
  if (fog < 1.) c *= smoothstep(0., .28, fog * 1.28 - n * .62 - p.y * .3);
  if (pts < .5) {
    float e = cmp >= 0. ? cmp : -9.;
    float l = smoothstep(1.6, .6, abs(x - e) * box.z * res.x);
    float in1 = step(0., p.y) * step(p.y, 1.);
    c = mix(c, vec4(.94, .31, .08, 1.), l * in1 * .9);
    if (lens.z > 0.) c = mix(c, vec4(.94, .31, .08, 1.),
      smoothstep(1.8, .8, abs(length(at - lens.xy) - lens.z)));
  }
  o = c;
}`;

const blobs: Record<string, Promise<string>> = {};

interface NavigatorWithConnection extends Navigator {
  connection?: { saveData?: boolean };
}

export function loadFilm(name: string): Promise<string> {
  if (!blobs[name]) {
    const nav = navigator as NavigatorWithConnection;
    const small = window.innerWidth <= 820 || Boolean(nav.connection?.saveData);
    const url = assetUrl(`m/${name}${small ? ".s" : ".h264"}.mp4`);
    blobs[name] = fetch(url)
      .then((res) => {
        if (!res.ok) throw new Error(`Film fetch failed: ${url}`);
        return res.blob();
      })
      .then((blob) => URL.createObjectURL(blob))
      .catch((err) => {
        delete blobs[name];
        throw err;
      });
  }
  return blobs[name];
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.decoding = "async";
    img.onload = () => {
      img.decode().then(
        () => resolve(img),
        () => resolve(img)
      );
    };
    img.onerror = reject;
    img.src = src;
  });
}

export interface ViewerOptions {
  max?: number;
  low?: number;
  probe?: boolean;
  room?: [number, number, number, number];
  pause?: () => boolean;
}

export function createViewer(
  cv: HTMLCanvasElement,
  options: ViewerOptions = {}
): ViewerInstance {
  const max = options.max ?? 1900;
  const low = options.low ?? 0;
  const probe = options.probe ?? false;
  const room = options.room ?? [0, 0, 0, 0];
  const pause = options.pause ?? (() => false);

  const g = cv.getContext("webgl2", {
    alpha: true,
    premultipliedAlpha: true,
    antialias: false,
    powerPreference: "high-performance",
  });

  const V: ViewerInstance = {
    w: 0,
    cmp: -1,
    lens: null,
    pts: 0,
    px: null,
    shot: null,
    ok: Boolean(g),
    time: 0,
    t: 0,
    len: 7,
    playing: 0,
    box: [0, 0, 1, 1],
    load: async () => 0,
    thumbs: () => {},
    video: () => null,
    kill: () => {},
  };

  if (!g) return V;

  const program = g.createProgram();
  if (!program) {
    V.ok = false;
    return V;
  }

  for (const [kind, source] of [
    [g.VERTEX_SHADER, VS],
    [g.FRAGMENT_SHADER, FS],
  ] as const) {
    const shader = g.createShader(kind);
    if (!shader) continue;
    g.shaderSource(shader, source);
    g.compileShader(shader);
    if (!g.getShaderParameter(shader, g.COMPILE_STATUS)) {
      console.error(g.getShaderInfoLog(shader));
    }
    g.attachShader(program, shader);
  }
  g.linkProgram(program);
  g.useProgram(program);

  const vao = g.createVertexArray();
  g.bindVertexArray(vao);

  const uniformCache: Record<string, WebGLUniformLocation | null> = {};
  const uLoc = (name: string): WebGLUniformLocation | null => {
    if (!(name in uniformCache)) {
      uniformCache[name] = g.getUniformLocation(program, name);
    }
    return uniformCache[name];
  };

  const tex = g.createTexture();
  g.bindTexture(g.TEXTURE_2D, tex);
  for (const [param, val] of [
    [g.TEXTURE_MIN_FILTER, g.LINEAR],
    [g.TEXTURE_MAG_FILTER, g.LINEAR],
    [g.TEXTURE_WRAP_S, g.CLAMP_TO_EDGE],
    [g.TEXTURE_WRAP_T, g.CLAMP_TO_EDGE],
  ] as const) {
    g.texParameteri(g.TEXTURE_2D, param, val);
  }
  g.pixelStorei(g.UNPACK_FLIP_Y_WEBGL, true);
  g.disable(g.BLEND);

  const makeFbo = (W: number, H: number): ProbeBuffer | null => {
    const f = g.createFramebuffer();
    const t = g.createTexture();
    if (!f || !t) return null;
    g.activeTexture(g.TEXTURE1);
    g.bindTexture(g.TEXTURE_2D, t);
    g.texImage2D(g.TEXTURE_2D, 0, g.RGBA, W, H, 0, g.RGBA, g.UNSIGNED_BYTE, null);
    g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MIN_FILTER, g.LINEAR);
    g.bindFramebuffer(g.FRAMEBUFFER, f);
    g.framebufferTexture2D(
      g.FRAMEBUFFER,
      g.COLOR_ATTACHMENT0,
      g.TEXTURE_2D,
      t,
      0
    );
    g.bindFramebuffer(g.FRAMEBUFFER, null);
    g.activeTexture(g.TEXTURE0);
    return { f, W, H, b: new Uint8Array(W * H * 4) };
  };

  const P = probe ? makeFbo(64, 36) : null;
  const T = probe ? makeFbo(184, 104) : null;

  let asp = 1.78;
  let vid: HTMLVideoElement | null = null;
  let isV = 0;
  let tw = 1920;
  let th = 1080;
  let seq = 0;
  let dead = false;
  let born = false;
  let probeTick = 0;
  const calm = isReducedMotion();

  const upload = (source: TexImageSource, premultiply: boolean): void => {
    g.activeTexture(g.TEXTURE0);
    g.bindTexture(g.TEXTURE_2D, tex);
    g.pixelStorei(g.UNPACK_PREMULTIPLY_ALPHA_WEBGL, premultiply);
    g.texImage2D(g.TEXTURE_2D, 0, g.RGBA, g.RGBA, g.UNSIGNED_BYTE, source);
  };

  const place = (
    W: number,
    H: number,
    pad: [number, number, number, number]
  ): [number, number, number, number] => {
    const [a, r, b, l] = pad;
    const iw = W - l - r;
    const ih = H - a - b;
    const s = Math.min(iw / asp, ih * (V.shot?.fill ?? 1));
    const bw = s * asp;
    const sc = V.shot?.scale ?? 1;
    return [
      (l + (iw - bw * sc) / 2) / W + (V.shot?.dx ?? 0),
      b / H,
      (bw * sc) / W,
      (s * sc) / H,
    ];
  };

  const draw = (
    W: number,
    H: number,
    o: {
      box: [number, number, number, number];
      w: number;
      cmp?: number;
      lens?: [number, number, number, number] | null;
      pts?: number;
      fog?: number;
    }
  ): void => {
    g.viewport(0, 0, W, H);
    g.uniform4f(uLoc("box"), o.box[0], o.box[1], o.box[2], o.box[3]);
    g.uniform2f(uLoc("res"), W, H);
    g.uniform2f(
      uLoc("px"),
      Math.max(1 / tw, 1 / (o.box[2] * W)),
      Math.max(1 / th, 1 / (o.box[3] * H))
    );
    g.uniform1f(uLoc("w"), o.w);
    g.uniform1f(uLoc("cmp"), o.cmp ?? -1);
    const lensVec = o.lens ?? [0, 0, 0, 0];
    g.uniform4f(uLoc("lens"), lensVec[0], lensVec[1], lensVec[2], lensVec[3]);
    g.uniform1f(uLoc("pts"), o.pts ?? 0);
    g.uniform1f(uLoc("vid"), isV);
    g.uniform1f(uLoc("t"), V.t || 0);
    g.uniform1f(uLoc("fog"), o.fog ?? 1);
    g.uniform1f(uLoc("sway"), V.shot?.sway && !calm ? V.shot.sway : 0);
    g.uniform1f(uLoc("side"), V.shot?.side ?? 0);
    g.drawArrays(g.TRIANGLES, 0, 3);
  };

  const paint = (): void => {
    const d = Math.min(window.devicePixelRatio || 1, 2);
    const cw = cv.clientWidth;
    const ch = cv.clientHeight;
    const W = Math.min(max, Math.round(cw * d));
    const H = Math.round((W * ch) / (cw || 1));
    if (!W || !H || !V.shot) return;
    if (cv.width !== W || cv.height !== H) {
      cv.width = W;
      cv.height = H;
    }
    const q = W / cw;
    V.box = place(W, H, [
      room[0] * q,
      room[1] * q,
      room[2] * q,
      room[3] * q,
    ]);
    let fog = 1;
    if (isV && vid) {
      const cur = vid.currentTime;
      const dur = vid.duration || 99;
      fog = Math.max(0, Math.min(born ? 1 : cur / 0.9, (dur - cur - 0.05) / 0.9, 1));
      if (cur > dur / 2) born = false;
    }
    draw(W, H, {
      box: V.box,
      w: Math.min(3, V.w),
      cmp: V.cmp,
      lens: V.lens ? [V.lens[0] * q, H - V.lens[1] * q, V.lens[2] * q, 0] : null,
      pts: V.pts,
      fog,
    });
  };

  const look = (): void => {
    if (!P || !V.shot) return;
    g.bindFramebuffer(g.FRAMEBUFFER, P.f);
    g.clearColor(0, 0, 0, 0);
    draw(P.W, P.H, { box: place(P.W, P.H, [0, 0, 0, 0]), w: 3 });
    g.readPixels(0, 0, P.W, P.H, g.RGBA, g.UNSIGNED_BYTE, P.b);
    g.bindFramebuffer(g.FRAMEBUFFER, null);
    V.px = P;
  };

  V.thumbs = (list: HTMLCanvasElement[]) => {
    if (!T || !V.shot) return;
    list.forEach((canvas, k) => {
      g.bindFramebuffer(g.FRAMEBUFFER, T.f);
      draw(T.W, T.H, { box: place(T.W, T.H, [6, 6, 6, 6]), w: k });
      g.readPixels(0, 0, T.W, T.H, g.RGBA, g.UNSIGNED_BYTE, T.b);
      canvas.width = T.W;
      canvas.height = T.H;
      const ctx = canvas.getContext("2d");
      if (!ctx) return;
      const imgData = ctx.createImageData(T.W, T.H);
      const stride = T.W * 4;
      for (let y = 0; y < T.H; y++) {
        const a = (T.H - 1 - y) * stride;
        for (let i = 0; i < stride; i += 4) {
          const m = T.b[a + i + 3] || 1;
          imgData.data[y * stride + i] = (T.b[a + i] * 255) / m;
          imgData.data[y * stride + i + 1] = (T.b[a + i + 1] * 255) / m;
          imgData.data[y * stride + i + 2] = (T.b[a + i + 2] * 255) / m;
          imgData.data[y * stride + i + 3] = T.b[a + i + 3];
        }
      }
      ctx.putImageData(imgData, 0, 0);
    });
    g.bindFramebuffer(g.FRAMEBUFFER, null);
    paint();
  };

  V.load = async (shot: ViewerShotConfig): Promise<number> => {
    const me = ++seq;
    const im = await loadImage(assetUrl(shot.img)).catch(() => null);
    if (me !== seq || dead || !im) return 0;
    if (vid) vid.pause();
    vid = null;
    isV = 0;
    upload(im, true);
    asp = im.naturalWidth / im.naturalHeight;
    tw = im.naturalWidth;
    th = im.naturalHeight;
    V.shot = shot;
    V.time = 0;
    look();
    paint();

    if (shot.film && !calm) {
      loadFilm(shot.film)
        .then(async (src) => {
          if (me !== seq || dead) return;
          const v = document.createElement("video");
          v.muted = true;
          v.loop = true;
          v.playsInline = true;
          v.preload = "auto";
          v.src = src;
          await new Promise<void>((resolve, reject) => {
            v.oncanplay = () => resolve();
            v.onerror = () => reject(new Error("Video error"));
            v.load();
          });
          if (me !== seq || dead) return;
          vid = v;
          born = true;
          if (!V.playing) {
            await v.play().catch(() => 0);
          }
          const next = (): void => {
            if (me !== seq || dead) {
              v.pause();
              return;
            }
            if (v.readyState >= 2) {
              if (!isV) {
                isV = 1;
                tw = 1920;
                th = 1080;
              }
              upload(v, false);
            }
            if (typeof v.requestVideoFrameCallback === "function") {
              v.requestVideoFrameCallback(next);
            } else {
              requestAnimationFrame(next);
            }
          };
          next();
        })
        .catch(() => 0);
    }
    return 1;
  };

  V.video = () => (isV ? vid : null);

  const stopFrame = frame(
    cv,
    (t, dt) => {
      if (dead) return;
      const off = pause();
      if (vid) {
        if (off && !vid.paused) vid.pause();
        else if (!off && vid.paused) vid.play().catch(() => 0);
      }
      if (!off) {
        V.t = t;
        V.time += dt;
      }
      V.step?.(dt, off);
      paint();
      if (P && (probeTick += dt) > 0.1) {
        probeTick = 0;
        look();
      }
    },
    { fps: low }
  );

  const visIo = new IntersectionObserver(([entry]) => {
    if (vid && !entry.isIntersecting) vid.pause();
  });
  visIo.observe(cv);

  let ro: ResizeObserver | null = null;
  if (calm) {
    V.w = 3;
    ro = new ResizeObserver(paint);
    ro.observe(cv);
    V.redraw = paint;
  } else {
    V.redraw = paint;
  }

  V.kill = () => {
    dead = true;
    seq++;
    if (vid) vid.pause();
    stopFrame();
    visIo.disconnect();
    ro?.disconnect();
    g.getExtension("WEBGL_lose_context")?.loseContext();
  };

  return V;
}
