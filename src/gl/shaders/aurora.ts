import { NOISE } from "../core";

/** Silky ambient background: domain-warped pastel blobs + film grain. */
export const AURORA_FRAG = `
precision mediump float;
varying vec2 v_uv;
uniform vec2 u_res;
uniform float u_time;
uniform vec3 u_bg;
uniform vec3 u_c1;
uniform vec3 u_c2;
uniform vec3 u_c3;
${NOISE}

float blob(vec2 p, vec2 c, float s) { vec2 d = p - c; return exp(-dot(d, d) * s); }

void main() {
  float asp = u_res.x / u_res.y;
  vec2 p = vec2(v_uv.x * asp, v_uv.y);
  float t = u_time * 0.04;
  vec2 w = vec2(fbm(p * 1.4 + t), fbm(p * 1.4 - t + 3.7)) - 0.5;
  p += w * 0.35;
  vec3 col = u_bg;
  col = mix(col, u_c1, 0.55 * blob(p, vec2(asp * (0.15 + 0.12 * sin(t * 2.1)), 0.92 + 0.05 * cos(t * 1.7)), 3.2));
  col = mix(col, u_c2, 0.45 * blob(p, vec2(asp * (0.95 + 0.1 * cos(t * 1.3)), 0.7 + 0.08 * sin(t * 1.9)), 2.6));
  col = mix(col, u_c3, 0.35 * blob(p, vec2(asp * (0.5 + 0.2 * sin(t * 0.9)), 0.08 + 0.06 * cos(t * 2.3)), 2.2));
  col += (hash21(v_uv * u_res + fract(u_time * 0.7) * 100.0) - 0.5) * 0.022;
  gl_FragColor = vec4(col, 1.0);
}`;
