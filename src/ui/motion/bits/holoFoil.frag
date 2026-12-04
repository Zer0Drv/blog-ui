#version 300 es
// Vue Bits HoloCard, David Haz, MIT + Commons Clause (../LICENSE.md).
// https://github.com/DavidHDev/vue-bits/blob/2c2abc6e78f3e98df22e62e99e04d1be8cbdcb16/src/content/Components/HoloCard/HoloCard.vue
// Gold foil etching and rainbow diffraction. The underlying art stays in the
// DOM; only the reflected light is emitted, for screen blending on the seal.
precision highp float;
uniform vec2 uSize;
uniform vec2 uLight;
out vec4 outColor;

float hash(vec2 p) {
  p = fract(p * vec2(234.34, 435.345));
  p += dot(p, p + 34.23);
  return fract(p.x * p.y);
}

vec3 hue(float t) {
  t = abs(fract(t * 0.5) * 2.0 - 1.0);
  vec3 c = mix(vec3(0.1, 0.25, 1.0), vec3(0.0, 0.85, 1.0), smoothstep(0.0, 0.25, t));
  c = mix(c, vec3(0.25, 1.0, 0.2), smoothstep(0.25, 0.45, t));
  c = mix(c, vec3(1.0, 0.92, 0.05), smoothstep(0.45, 0.65, t));
  c = mix(c, vec3(1.0, 0.45, 0.05), smoothstep(0.65, 0.85, t));
  return mix(c, vec3(0.95, 0.12, 0.3), smoothstep(0.85, 1.0, t));
}

void main() {
  vec2 uv = vec2(gl_FragCoord.x / uSize.x, 1.0 - gl_FragCoord.y / uSize.y);
  float aspect = uSize.y / uSize.x;
  vec2 p = uv * vec2(1.0, aspect);
  vec2 tilt = vec2(0.5 - uLight.y, uLight.x - 0.5) * 0.48;
  mat3 rx = mat3(1.0,0.0,0.0, 0.0,cos(tilt.x),sin(tilt.x), 0.0,-sin(tilt.x),cos(tilt.x));
  mat3 ry = mat3(cos(tilt.y),0.0,-sin(tilt.y), 0.0,1.0,0.0, sin(tilt.y),0.0,cos(tilt.y));
  mat3 turn = rx * ry;
  vec3 world = turn * vec3(p - vec2(0.5, aspect * 0.5), 0.0);
  vec3 view = normalize(transpose(turn) * (vec3(0.0, 0.0, 3.8) - world));
  vec3 lamp = vec3((uLight - 0.5) * vec2(1.1, 1.1 * aspect), 0.9);
  vec3 light = normalize(transpose(turn) * (lamp - world));
  vec3 halfway = normalize(light + view);
  vec2 sweep = light.xy + view.xy;
  float sheen = pow(max(halfway.z, 0.0), 10.0);
  float shine = pow(max(halfway.z, 0.0), 80.0);

  vec2 grain = p * 52.0;
  vec2 cell = floor(grain);
  float seed = hash(cell);
  vec2 facet = vec2(hash(cell + 7.0), hash(cell + 17.0)) - 0.5;
  float flake = (1.0 - smoothstep(0.12, 0.27, length(fract(grain) - 0.5 - facet * 0.45))) * step(0.59, seed);
  float etch = 0.55 + 0.45 * smoothstep(0.2, 0.8, abs(fract((p.x * 0.6 + p.y) * 90.0) - 0.5) * 2.0);
  vec2 dir = vec2(cos(0.9), sin(0.9));
  float phase = dot(sweep, dir) * 0.3 + dot(sweep, vec2(0.8, 0.6)) * 2.2 + 0.08;
  float band = 0.25 + 0.75 * smoothstep(0.3, 0.95, 0.5 + 0.5 * cos(phase * 3.14159 + 1.3));
  vec3 metal = vec3(1.0, 0.74, 0.38);
  vec3 tint = mix(hue(phase), metal, 0.18);
  float glint = pow(max(dot(normalize(vec3(facet * 0.9, 1.0)), halfway), 0.0), 24.0);
  vec3 foil = tint * (1.15 + 0.3 * sheen) * etch * band + metal * flake * glint * 1.2;
  outColor = vec4(foil * 0.57 + shine * 0.12, 1.0);
}
