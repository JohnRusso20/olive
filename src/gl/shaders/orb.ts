import { NOISE } from "../core";

/**
 * Liquid-in-glass orb. Fill level = calories eaten / goal.
 * Two liquid layers (front + back wave) for depth, caustics, bubbles,
 * meniscus highlight, fresnel rim and pointer-reactive specular.
 * Output is premultiplied alpha.
 */
export const ORB_FRAG = `
precision highp float;
varying vec2 v_uv;
uniform vec2 u_res;
uniform float u_time;
uniform float u_fill;
uniform float u_tilt;
uniform float u_energy;
uniform float u_over;
uniform vec3 u_colA;
uniform vec3 u_colB;
uniform vec3 u_colC;
uniform vec2 u_pointer;
${NOISE}

void main() {
  vec2 p = v_uv * 2.0 - 1.0;
  float R = 0.9;
  float px = 2.0 / u_res.x;
  float r = length(p);
  if (r > R + 2.0 * px) { gl_FragColor = vec4(0.0); return; }
  float inside = 1.0 - smoothstep(R - px, R + px, r);
  vec2 q = p / R;
  float z = sqrt(max(0.0, 1.0 - dot(q, q)));
  float t = u_time;

  float f = clamp(u_fill, 0.0, 1.0);
  float level = mix(-1.02, 0.97, f);
  float amp = 0.018 + 0.11 * u_energy;
  float wave = sin(q.x * 3.1 + t * 1.7) * amp * 0.6
             + sin(q.x * 6.7 - t * 2.5 + 1.3) * amp * 0.35
             + (vnoise(vec2(q.x * 2.2 + t * 0.6, t * 0.3)) - 0.5) * amp * 0.6;
  float surf = level + wave + q.x * u_tilt;
  float backSurf = level + 0.02 + sin(q.x * 2.4 - t * 1.4 + 2.0) * amp * 0.8
                 + sin(q.x * 5.3 + t * 2.1) * amp * 0.3 + q.x * u_tilt * 0.75;

  vec3 liqA = mix(u_colA, u_colC, u_over);
  vec3 liqB = mix(u_colB, u_colC * 0.86, u_over);

  // Glass body: faint milky tint, stronger towards the edge
  vec3 col = vec3(1.0, 0.99, 0.985);
  float alpha = 0.08 + 0.3 * pow(1.0 - z, 2.0);

  // Back liquid surface, seen through the front
  float inBack = smoothstep(backSurf + px, backSurf - px, q.y);
  vec3 backCol = mix(liqA, liqB, 0.35) * 0.93 + 0.04;
  col = mix(col, backCol, inBack * 0.85);
  alpha = mix(alpha, 0.9, inBack);

  // Front liquid
  float inLiq = smoothstep(surf + px * 1.5, surf - px * 1.5, q.y);
  float depth = clamp((surf - q.y) / 1.4, 0.0, 1.0);
  vec3 liq = mix(liqA, liqB, smoothstep(0.0, 1.0, depth));
  float c = fbm(q * 2.6 + vec2(t * 0.12, -t * 0.22));
  float c2 = fbm(q * 5.0 - vec2(t * 0.2, t * 0.1));
  liq += (c - 0.5) * 0.10 + pow(c2, 3.0) * 0.12;
  liq *= 0.86 + 0.2 * z;

  // Bubbles
  for (int i = 0; i < 7; i++) {
    float fi = float(i);
    float bx = (hash21(vec2(fi, 3.1)) - 0.5) * 1.2;
    float speed = 0.06 + hash21(vec2(fi, 7.7)) * 0.1;
    float by = -1.0 + mod(t * speed + hash21(vec2(fi, 1.9)) * 2.0, 2.0);
    vec2 bp = vec2(bx + sin(t * 1.3 + fi * 2.0) * 0.03, by);
    float br = 0.014 + hash21(vec2(fi, 5.0)) * 0.022;
    float d = length(q - bp);
    float ring = smoothstep(br, br - 0.006, d) * (0.35 + 0.65 * smoothstep(br * 0.2, br, d));
    float hl = smoothstep(br * 0.5, 0.0, length(q - bp - vec2(-br * 0.35, br * 0.35)));
    float vis = step(by, surf - br * 1.5);
    liq += (ring * 0.18 + hl * 0.35) * vis;
  }

  col = mix(col, liq, inLiq);
  alpha = mix(alpha, 0.97, inLiq);

  // Meniscus light line
  float men = exp(-pow((q.y - surf) / 0.016, 2.0)) * step(-0.995, level);
  col += men * 0.4;
  alpha = max(alpha, men * 0.7);

  // Fresnel rim
  float fres = pow(1.0 - z, 3.0);
  col = mix(col, vec3(1.0), fres * 0.5);
  alpha = max(alpha, fres * 0.8);

  // Inner rim refraction band (darker liquid near the edge)
  col *= 1.0 - smoothstep(0.82, 0.99, length(q)) * 0.12 * inLiq;

  // Specular highlight that follows the pointer
  vec2 hlp = vec2(-0.36, 0.5) + u_pointer * 0.1;
  float spec = smoothstep(0.34, 0.0, length((q - hlp) * vec2(1.0, 1.5)));
  col += spec * 0.5;
  alpha = max(alpha, spec * 0.85);
  float glint = smoothstep(0.05, 0.0, length(q - hlp - vec2(0.16, -0.1)));
  col += glint * 0.7;
  alpha = max(alpha, glint);

  // Warm bounce light at the bottom
  float bounce = smoothstep(0.55, 0.0, length((q - vec2(0.2, -0.8)) * vec2(1.0, 2.4)));
  col += bounce * 0.16;

  // Crisp edge
  float edge = smoothstep(R - 3.5 * px, R - px, r) * (1.0 - smoothstep(R - px, R + px, r));
  col = mix(col, vec3(1.0), edge * 0.7);
  alpha = max(alpha, edge * 0.85);

  alpha *= inside;
  gl_FragColor = vec4(clamp(col, 0.0, 1.0) * alpha, alpha);
}`;
