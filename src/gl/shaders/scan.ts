import { NOISE } from "../core";

/** Overlay for photo analysis: a soft scanning light band, sparkle grid and iridescent glow. */
export const SCAN_FRAG = `
precision mediump float;
varying vec2 v_uv;
uniform vec2 u_res;
uniform float u_time;
uniform float u_done;
${NOISE}

void main() {
  vec2 uv = v_uv;
  float t = u_time;
  float y = 0.5 + 0.5 * sin(t * 1.4);
  float band = exp(-pow((uv.y - y) / 0.08, 2.0));
  float trail = exp(-pow((uv.y - y) / 0.25, 2.0)) * 0.35;
  vec2 g = uv * vec2(u_res.x / u_res.y, 1.0) * 26.0;
  vec2 cell = floor(g);
  vec2 fr = fract(g) - 0.5;
  float h = hash21(cell);
  float tw = smoothstep(0.75, 1.0, sin(t * 3.0 + h * 40.0) * 0.5 + 0.5);
  float dotm = smoothstep(0.09, 0.0, length(fr)) * tw * (band * 2.0 + trail);
  vec3 iri = 0.6 + 0.4 * cos(6.2831 * (vec3(0.0, 0.33, 0.67) + uv.x * 0.8 + t * 0.15));
  float vign = smoothstep(0.9, 0.3, length(uv - 0.5));
  float a = (band * 0.55 + trail * 0.4 + dotm) * (1.0 - u_done);
  vec3 col = mix(vec3(1.0), iri, 0.55);
  float edgeGlow = (1.0 - vign) * 0.25 * (1.0 - u_done);
  a = clamp(a + edgeGlow, 0.0, 1.0);
  gl_FragColor = vec4(col * a, a);
}`;
