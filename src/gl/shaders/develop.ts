import { NOISE } from "../core";

/**
 * Food image "developing" + reveal. While generating, the tile is a slowly
 * marbling pastel liquid; when the photo arrives it dissolves in through a
 * noisy, iridescent edge with a little refraction.
 */
export const DEVELOP_FRAG = `
precision mediump float;
varying vec2 v_uv;
uniform vec2 u_res;
uniform float u_time;
uniform float u_progress;
uniform float u_hasTex;
uniform float u_seed;
uniform vec3 u_tint;
uniform sampler2D u_tex;
${NOISE}

vec3 iri(float x) { return 0.5 + 0.5 * cos(6.2831 * (vec3(0.0, 0.33, 0.67) + x)); }

void main() {
  vec2 uv = v_uv;
  vec2 p = uv * 2.0 - 1.0;
  float t = u_time * 0.35 + u_seed * 10.0;

  // Marbling liquid
  vec2 q = vec2(fbm(p * 1.6 + t * 0.4), fbm(p * 1.6 - t * 0.3 + 5.2));
  float m = fbm(p * 1.2 + q * 1.8 + t * 0.15);
  vec3 cream = vec3(0.98, 0.95, 0.92);
  vec3 blush = vec3(0.97, 0.82, 0.80);
  vec3 dev = mix(cream, u_tint, smoothstep(0.25, 0.85, m));
  dev = mix(dev, blush, smoothstep(0.55, 0.95, q.x) * 0.5);
  dev += iri(m * 1.5 + t * 0.1) * 0.06;
  // gentle light sweep
  float sweep = smoothstep(0.25, 0.0, abs(uv.x + uv.y * 0.6 - mod(u_time * 0.45, 2.6) + 0.3));
  dev += sweep * 0.12;

  vec3 col = dev;
  if (u_hasTex > 0.5) {
    float n = fbm(uv * 3.5 + u_seed * 3.0);
    float radial = length(p) * 0.55;
    float thresh = n * 0.55 + radial * 0.45;
    float pr = u_progress * 1.25;
    float mask = smoothstep(thresh - 0.02, thresh + 0.06, pr);
    float edge = smoothstep(0.12, 0.0, abs(pr - thresh - 0.02)) * (1.0 - smoothstep(0.95, 1.0, u_progress));
    vec2 warp = (vec2(n, fbm(uv * 3.5 + 9.0)) - 0.5) * 0.06 * (1.0 - mask);
    vec2 tuv = vec2(uv.x, 1.0 - uv.y) + warp;
    vec3 img = texture2D(u_tex, tuv).rgb;
    col = mix(dev, img, mask);
    col += iri(thresh * 2.0 + u_time * 0.2) * edge * 0.5 + edge * 0.25;
  }
  gl_FragColor = vec4(col, 1.0);
}`;
