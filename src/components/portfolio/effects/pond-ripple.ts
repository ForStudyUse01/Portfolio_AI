/**
 * Pond Ripple: a still pool behind a section that answers the pointer and taps.
 *
 * The drop and update shaders (the water simulation) come from jquery.ripples
 * by Pim Schreurs, MIT, https://github.com/sirxemic/jquery.ripples. The render
 * pass is changed to draw only light and shade over the page, so it needs no
 * background picture. See ./LICENSES.md.
 */
import { accentOf, backgroundOf, isDark, layer, loop, mix, onVisible, program, quad, release, watch, type Mount, type Rgb } from "./runtime";

const VERTEX = `
attribute vec2 vertex;
varying vec2 coord;
void main() {
  coord = vertex * 0.5 + 0.5;
  gl_Position = vec4(vertex, 0.0, 1.0);
}`;

const DROP = `
precision highp float;
const float PI = 3.141592653589793;
uniform sampler2D water;
uniform vec2 center;
uniform vec2 radius;
uniform float strength;
varying vec2 coord;
void main() {
  vec4 info = texture2D(water, coord);
  float drop = max(0.0, 1.0 - length((center - coord) / radius));
  drop = 0.5 - cos(drop * PI) * 0.5;
  info.r += drop * strength;
  gl_FragColor = info;
}`;

const UPDATE = `
precision highp float;
uniform sampler2D water;
uniform vec2 delta;
varying vec2 coord;
void main() {
  vec4 info = texture2D(water, coord);
  vec2 dx = vec2(delta.x, 0.0);
  vec2 dy = vec2(0.0, delta.y);
  float average = (
    texture2D(water, coord - dx).r +
    texture2D(water, coord - dy).r +
    texture2D(water, coord + dx).r +
    texture2D(water, coord + dy).r
  ) * 0.25;
  info.g += (average - info.r) * 2.0;
  info.g *= 0.985;
  info.r += info.g;
  info.r *= 0.99;
  gl_FragColor = info;
}`;

const RENDER = `
precision highp float;
uniform sampler2D water;
uniform vec2 delta;
uniform vec3 shade;
uniform vec3 light;
uniform float opacity;
varying vec2 coord;
void main() {
  float height = texture2D(water, coord).r;
  float heightX = texture2D(water, vec2(coord.x + delta.x, coord.y)).r;
  float heightY = texture2D(water, vec2(coord.x, coord.y + delta.y)).r;
  vec3 dx = vec3(delta.x, heightX - height, 0.0);
  vec3 dy = vec3(0.0, heightY - height, delta.y);
  vec2 offset = -normalize(cross(dy, dx)).xz;
  float lit = pow(max(0.0, dot(offset, normalize(vec2(-0.6, 1.0)))), 1.5);
  float dim = max(0.0, dot(offset, normalize(vec2(0.6, -1.0))));
  float alpha = clamp((lit + dim) * opacity, 0.0, 0.6);
  vec3 colour = mix(shade, light, lit / (lit + dim + 0.0001));
  gl_FragColor = vec4(colour * alpha, alpha);
}`;

const unit = (c: Rgb) => c.map((v) => v / 255) as Rgb;

function pool(box: HTMLElement, shade: Rgb, light: Rgb, opacity: number) {
  const canvas = document.createElement("canvas");
  const gl = canvas.getContext("webgl", { antialias: false, powerPreference: "low-power" });
  if (!gl) return null;
  // The simulation needs textures that hold fractions.
  const full = gl.getExtension("OES_texture_float");
  const half = full ? null : gl.getExtension("OES_texture_half_float");
  if (!full && !half) return null;
  gl.getExtension(full ? "OES_texture_float_linear" : "OES_texture_half_float_linear");
  const type = full ? gl.FLOAT : half!.HALF_FLOAT_OES;

  const programs = [DROP, UPDATE, RENDER].map((source) => program(gl, VERTEX, source));
  if (programs.some((p) => !p)) return null;
  const [drop, update, render] = programs as WebGLProgram[];
  quad(gl);

  const width = 384;
  const height = Math.max(32, Math.min(384, Math.round((width * box.clientHeight) / Math.max(1, box.clientWidth))));
  const textures = [0, 1].map(() => {
    const texture = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, texture);
    for (const side of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, side, gl.NEAREST);
    for (const side of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, side, gl.CLAMP_TO_EDGE);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, width, height, 0, gl.RGBA, type, null);
    const buffer = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, buffer);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texture, 0);
    return { texture, buffer };
  });
  if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) return null;

  canvas.width = Math.max(1, Math.min(1000, box.clientWidth));
  canvas.height = Math.max(1, Math.round((canvas.width * box.clientHeight) / Math.max(1, box.clientWidth)));
  box.append(canvas);

  let front = 0;
  const pass = (p: WebGLProgram, toScreen = false) => {
    gl.bindFramebuffer(gl.FRAMEBUFFER, toScreen ? null : textures[1 - front]!.buffer);
    gl.viewport(0, 0, toScreen ? canvas.width : width, toScreen ? canvas.height : height);
    gl.bindTexture(gl.TEXTURE_2D, textures[front]!.texture);
    gl.uniform2f(gl.getUniformLocation(p, "delta"), 1 / width, 1 / height);
    gl.drawArrays(gl.TRIANGLE_FAN, 0, 4);
    if (!toScreen) front = 1 - front;
  };

  gl.useProgram(render!);
  gl.uniform3fv(gl.getUniformLocation(render!, "shade"), unit(shade));
  gl.uniform3fv(gl.getUniformLocation(render!, "light"), unit(light));
  gl.uniform1f(gl.getUniformLocation(render!, "opacity"), opacity);

  return {
    /** `x` and `y` are fractions of the box, from its top left. */
    drop(x: number, y: number, radius: number, strength: number) {
      gl.useProgram(drop!);
      gl.uniform2f(gl.getUniformLocation(drop!, "center"), x, 1 - y);
      gl.uniform2f(gl.getUniformLocation(drop!, "radius"), radius, (radius * width) / height);
      gl.uniform1f(gl.getUniformLocation(drop!, "strength"), strength);
      pass(drop!);
    },
    step() {
      gl.useProgram(update!);
      pass(update!);
      pass(update!);
      gl.useProgram(render!);
      pass(render!, true);
    },
    clear() {
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.clear(gl.COLOR_BUFFER_BIT);
    },
    destroy: () => release(gl),
  };
}

export const mount: Mount = (root, target, env) =>
  watch(root, target, (host) => {
    const background = backgroundOf(host);
    const accent = accentOf(host);
    const dark = isDark(background);
    const box = layer(host, "pond");
    let water: ReturnType<typeof pool> = null;
    let failed = false;
    let visible = false;
    let until = 0;

    const frames = loop((now) => {
      if (!water || !visible) return false;
      // Once the rings have died away there is nothing left to compute.
      if (now > until) {
        water.clear();
        return false;
      }
      water.step();
      return true;
    });

    const splash = (x: number, y: number, radius: number, strength: number) => {
      if (!water && !failed) {
        water = pool(box, mix(accent, [16, 27, 45], dark ? 0 : 0.2), dark ? [196, 210, 255] : [255, 255, 255], (dark ? 0.7 : 0.55) * env.strength);
        failed = !water;
      }
      if (!water) return;
      water.drop(x, y, radius, strength);
      until = performance.now() + 3200;
      frames.start();
    };

    const point = (event: PointerEvent, radius: number, strength: number) => {
      const r = box.getBoundingClientRect();
      splash((event.clientX - r.left) / r.width, (event.clientY - r.top) / r.height, radius, strength);
    };
    let moved = 0;
    const move = (event: PointerEvent) => {
      if (event.pointerType !== "mouse" || event.timeStamp - moved < 70) return;
      moved = event.timeStamp;
      point(event, 0.022, 0.014);
    };
    const press = (event: PointerEvent) => point(event, 0.035, 0.07);
    host.addEventListener("pointermove", move, { passive: true });
    host.addEventListener("pointerdown", press, { passive: true });

    let greeted = false;
    const unseen = onVisible(
      host,
      (on) => {
        visible = on;
        // One drop on first sight, so touch visitors learn the surface moves.
        if (on && !greeted) {
          greeted = true;
          splash(0.78, 0.4, 0.03, 0.07);
        } else if (on && performance.now() < until) frames.start();
      },
      0.25,
    );

    return () => {
      unseen();
      frames.stop();
      host.removeEventListener("pointermove", move);
      host.removeEventListener("pointerdown", press);
      water?.destroy();
      box.remove();
    };
  });
