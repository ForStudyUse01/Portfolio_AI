import { accentOf, clamp, css, layer, loop, onVisible, program, release, watch, type Rgb } from "./runtime";

// Each point is a soft halo with a bright circular core. Coordinates and sizes
// are shared with the 2D renderer so context loss doesn't reset the field.
const vertex = `
attribute vec4 vertex;
varying float intensity;
void main() {
  gl_Position = vec4(vertex.xy * vec2(2., -2.) + vec2(-1., 1.), 0., 1.);
  gl_PointSize = vertex.z;
  intensity = vertex.w;
}`;
const fragment = `
precision mediump float;
uniform vec3 tint;
varying float intensity;
void main() {
  float r = length(gl_PointCoord - 0.5) * 2.0;
  float halo = 0.28 * (1.0 - smoothstep(0.0, 1.0, r));
  float core = 1.0 - smoothstep(0.12, 0.38, r);
  gl_FragColor = vec4(tint, intensity * (halo + 0.72 * core));
}`;

function renderer(canvas: HTMLCanvasElement, color: Rgb) {
  const gl = canvas.getContext("webgl", { alpha: true, antialias: false, powerPreference: "low-power" });
  if (!gl) return null;
  const shader = program(gl, vertex, fragment);
  if (!shader) { release(gl); return null; }
  gl.useProgram(shader);
  gl.uniform3fv(gl.getUniformLocation(shader, "tint"), color.map(v => v / 255));
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 0, 0);
  gl.enable(gl.BLEND);
  gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  return {
    draw(points: Float32Array, count: number) {
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.bufferData(gl.ARRAY_BUFFER, points, gl.DYNAMIC_DRAW);
      gl.drawArrays(gl.POINTS, 0, count);
    },
    dispose: () => release(gl),
  };
}

export function mountParticles(root: HTMLElement, strength: number) {
  return watch(root, "header.pf-section, header.ds-id", (hero) => {
    const host = layer(hero, "particles");
    // Paint after other background layers but below the interactive content.
    hero.append(host);
    const tint = accentOf(hero);
    let canvas = document.createElement("canvas");
    host.append(canvas);
    let gpu = renderer(canvas, tint);
    let fallback: CanvasRenderingContext2D | null = null;
    let width = 1, height = 1, ratio = 1, count = 0;
    const points = new Float32Array(180 * 4);
    const resize = () => {
      width = Math.max(1, host.clientWidth);
      height = Math.max(1, host.clientHeight);
      ratio = Math.min(devicePixelRatio || 1, 1.6, 2000 / Math.max(width, height));
      canvas.width = Math.max(1, Math.round(width * ratio));
      canvas.height = Math.max(1, Math.round(height * ratio));
      count = Math.round(clamp(width * height / 4100, 52, 180));
    };
    function useCanvas() {
      gpu = null;
      const next = document.createElement("canvas");
      canvas.replaceWith(next);
      canvas = next;
      fallback = canvas.getContext("2d");
      host.dataset.renderer = "canvas";
      resize();
    }
    if (gpu) {
      host.dataset.renderer = "webgl";
      canvas.addEventListener("webglcontextlost", useCanvas, { once: true });
    } else useCanvas();
    const observer = new ResizeObserver(resize);
    observer.observe(host);
    resize();
    let px = -1000, py = -1000, last = 0, time = 0;
    const move = (e: PointerEvent) => {
      const box = host.getBoundingClientRect();
      px = e.clientX - box.left;
      py = e.clientY - box.top;
    };
    const reset = () => { px = py = -1000; };
    const events = new AbortController();
    const options = { signal: events.signal, passive: true };
    hero.addEventListener("pointermove", move, options);
    hero.addEventListener("pointerdown", move, options);
    hero.addEventListener("pointerleave", reset, options);
    hero.addEventListener("pointercancel", reset, options);
    const frames = loop((now) => {
      if (now - last < 32) return true;
      time += Math.min(64, now - last) * .0004 * strength;
      last = now;
      const ctx = fallback;
      if (ctx) {
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        ctx.fillStyle = css(tint);
      }
      for (let i = 0; i < count; i++) {
        const phase = i * 2.39996;
        const depth = (i * .754877) % 1;
        const x = ((i * .618034 + .035 * Math.sin(phase + time) + 1) % 1) * width;
        const drift = (time * (.016 + (i % 7) * .004)) % 1;
        const y = ((depth + 2 - drift + .03 * Math.cos(phase + time)) % 1) * height;
        const dx = x - px, dy = y - py;
        const near = Math.max(0, 1 - Math.hypot(dx, dy) / 165);
        const force = near * near * strength;
        const u = (x + (dx - dy * .8) * force) / width;
        const v = (y + (dy + dx * .8) * force) / height;
        const size = (4 + 6 * depth + 7 * near) * ratio;
        const alpha = (.32 + .22 * Math.sin(phase + time * 2) + near * .45) * strength;
        points[4*i] = u;
        points[4*i+1] = v;
        points[4*i+2] = size;
        points[4*i+3] = alpha;
        if (ctx) {
          ctx.globalAlpha = alpha;
          ctx.beginPath();
          ctx.arc(u * canvas.width, v * canvas.height, size * .14, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      gpu?.draw(points, count);
      return true;
    });
    const stop = onVisible(hero, visible => visible ? frames.start() : frames.stop());
    return () => {
      stop();
      frames.stop();
      observer.disconnect();
      events.abort();
      canvas.removeEventListener("webglcontextlost", useCanvas);
      gpu?.dispose();
      host.remove();
    };
  });
}
