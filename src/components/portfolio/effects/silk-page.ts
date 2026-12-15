/**
 * Silk Page: slowly folding cloth behind a section, in the page's own colours.
 *
 * The silk functions are adapted from "Silk" by Giorgi Azmaipharashvili
 * (https://www.shadertoy.com/view/X3yXRd), MIT, as packaged by Inspira UI.
 * Copyright (c) 2024 Giorgi Azmaipharashvili. See ./LICENSES.md.
 */
import { accentOf, backgroundOf, css, isDark, layer, loop, mix, onVisible, program, quad, release, watch, type Mount, type Rgb } from "./runtime";

const VERTEX = "attribute vec2 vertex; void main() { gl_Position = vec4(vertex, 0.0, 1.0); }";

const FRAGMENT = `
precision mediump float;
uniform vec2 size;
uniform float time;
uniform vec3 base;
uniform vec3 shade;
uniform vec3 sheen;

float noise(vec2 p) {
  return smoothstep(-0.5, 0.9, sin((p.x - p.y) * 555.0) * sin(p.y * 1444.0)) - 0.4;
}
float fabric(vec2 p) {
  const mat2 m = mat2(1.6, 1.2, -1.2, 1.6);
  float f = 0.4 * noise(p);
  f += 0.3 * noise(p = m * p);
  f += 0.2 * noise(p = m * p);
  return f + 0.1 * noise(m * p);
}
float silk(vec2 uv, float t) {
  float s = sin(5.0 * (uv.x + uv.y + cos(2.0 * uv.x + 5.0 * uv.y)) + sin(12.0 * (uv.x + uv.y)) - t);
  s = 0.7 + 0.3 * (s * s * 0.5 + s);
  s *= 0.9 + 0.6 * fabric(uv * min(size.x, size.y) * 0.0006);
  return s * 0.9 + 0.1;
}
float silkd(vec2 uv, float t) {
  float xy = uv.x + uv.y;
  float d = (5.0 * (1.0 - 2.0 * sin(2.0 * uv.x + 5.0 * uv.y)) + 12.0 * cos(12.0 * xy)) * cos(5.0 * (cos(2.0 * uv.x + 5.0 * uv.y) + xy) + sin(12.0 * xy) - t);
  return 0.005 * d * (sign(d) + 3.0);
}
void main() {
  vec2 uv = gl_FragCoord.xy / max(size.x, size.y);
  uv.y += 0.03 * sin(8.0 * uv.x - time);
  float s = sqrt(silk(uv, time));
  float d = silkd(uv, time);
  vec3 c = mix(base, shade, clamp(1.15 - s, 0.0, 1.0));
  c = mix(c, sheen, clamp(d * 1.6, 0.0, 1.0));
  gl_FragColor = vec4(c, 1.0);
}`;

const unit = (c: Rgb) => c.map((v) => v / 255) as Rgb;

export const mount: Mount = (root, target, env) =>
  watch(root, target, (host) => {
    const background = backgroundOf(host);
    const accent = accentOf(host);
    const dark = isDark(background);
    const shade = mix(background, accent, (dark ? 0.4 : 0.26) * env.strength);
    const sheen = mix(background, dark ? [147, 166, 255] : [255, 255, 255], dark ? 0.22 : 0.9);

    const box = layer(host, "silk");
    // Shown while the shader loads, and kept when WebGL is not available.
    box.style.background = `linear-gradient(128deg, ${css(background)} 20%, ${css(shade)} 52%, ${css(background)} 84%)`;

    let teardown = () => {};
    let gl: WebGLRenderingContext | null = null;
    let draw: ((now: number) => void) | null = null;
    let visible = false;
    let last = 0;

    const frames = loop((now) => {
      if (!visible) return false;
      // Cloth moves slowly: thirty frames a second is enough.
      if (now - last > 32) {
        last = now;
        draw?.(now);
      }
      return true;
    });

    const start = () => {
      const canvas = document.createElement("canvas");
      gl = canvas.getContext("webgl", { antialias: false, powerPreference: "low-power", preserveDrawingBuffer: env.still });
      const p = gl && program(gl, VERTEX, FRAGMENT);
      if (!gl || !p) return;
      const g = gl;
      box.append(canvas);
      g.useProgram(p);
      quad(g);
      const at = (name: string) => g.getUniformLocation(p, name);
      g.uniform3fv(at("base"), unit(background));
      g.uniform3fv(at("shade"), unit(shade));
      g.uniform3fv(at("sheen"), unit(sheen));
      const size = at("size");
      const time = at("time");
      draw = (now) => {
        g.uniform1f(time, env.still ? 4 : now * 0.00045);
        g.drawArrays(g.TRIANGLE_FAN, 0, 4);
      };
      const resize = new ResizeObserver(() => {
        // Half resolution: the folds are soft, and the GPU does a quarter of the work.
        canvas.width = Math.max(1, Math.min(900, Math.round(box.clientWidth / 2)));
        canvas.height = Math.max(1, Math.round((canvas.width * box.clientHeight) / Math.max(1, box.clientWidth)));
        g.viewport(0, 0, canvas.width, canvas.height);
        g.uniform2f(size, canvas.width, canvas.height);
        draw?.(performance.now());
      });
      resize.observe(box);
      teardown = () => {
        resize.disconnect();
        release(g);
      };
    };

    const unseen = onVisible(host, (on) => {
      visible = on;
      if (!on) return;
      if (!gl) start();
      if (!env.still && draw) frames.start();
    });

    return () => {
      unseen();
      frames.stop();
      teardown();
      box.remove();
    };
  });
