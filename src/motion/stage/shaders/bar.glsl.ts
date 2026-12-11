/** The bar act: strands (five tubes placed by a data texture), solid objects (lathes), dust, and the finish pass with the glow. */
import { POINTS } from '../bridge';

const metal = /* glsl */ `
  uniform vec3 uVolt;
  uniform vec3 uBone;
  uniform vec3 uSteel;
  /* dark gym steel: two soft strip lights, a floor bounce and a thin volt rim */
  vec3 metal(vec3 n, vec3 v) {
    vec3 r = reflect(-v, n);
    float top = smoothstep(0.30, 0.95, r.y) * 0.55;
    float strip = smoothstep(0.86, 0.97, dot(r, normalize(vec3(-0.75, 0.35, 0.55)))) + 0.7 * smoothstep(0.90, 0.985, dot(r, normalize(vec3(0.8, 0.1, 0.6))));
    float rim = pow(1.0 - abs(dot(n, v)), 3.2);
    float diffuse = 0.45 + 0.55 * max(dot(n, normalize(vec3(-0.3, 0.8, 0.6))), 0.0);
    return uSteel * diffuse + uBone * (top * 0.30 + strip * 0.34) + uVolt * rim * (0.28 + 0.4 * max(n.y, 0.0));
  }
`;

export const strandVertex = /* glsl */ `
  #define N ${POINTS}
  uniform highp sampler2D uPoints;   // row 2s: xyz, half thickness · row 2s+1: half width, twist, lit, material
  attribute float aIndex;
  attribute float aAngle;
  attribute float aFill;             // 0 = the end caps' centre
  varying vec3 vNormal;
  varying vec3 vView;
  varying float vLit;
  varying float vMat;
  vec4 row(int i, int r) { return texelFetch(uPoints, ivec2(clamp(i, 0, N - 1), r), 0); }
  void main() {
    int i = int(aIndex), s = gl_InstanceID * 2;
    vec4 p = row(i, s), q = row(i, s + 1);
    vec3 tangent = row(i + 1, s).xyz - row(i - 1, s).xyz;
    tangent = length(tangent) > 1e-6 ? normalize(tangent) : vec3(1.0, 0.0, 0.0);
    vec3 b = normalize(cross(tangent, normalize(vec3(0.03, 0.05, 1.0))));
    vec3 n = cross(b, tangent);
    vec3 wide = b * cos(q.y) + n * sin(q.y);
    vec3 flat_ = n * cos(q.y) - b * sin(q.y);
    float c = cos(aAngle), d = sin(aAngle);
    vec3 at = p.xyz + aFill * (wide * c * q.x + flat_ * d * p.w);
    vNormal = wide * c * p.w + flat_ * d * q.x;      // ellipse normal
    vLit = q.z;
    vMat = q.w;
    vView = cameraPosition - at;
    gl_Position = projectionMatrix * viewMatrix * vec4(at, 1.0);
  }
`;

export const strandFragment = /* glsl */ `
  ${metal}
  uniform vec4 uGrips;               // the fists on the pull-up bar, in device px: the light goes dark behind them
  uniform float uGripsOn;
  varying vec3 vNormal;
  varying vec3 vView;
  varying float vLit;
  varying float vMat;
  float behind(float a, float b) { float s = (b - a) * 0.07; return smoothstep(a - s, a + s, gl_FragCoord.x) * (1.0 - smoothstep(b - s, b + s, gl_FragCoord.x)); }
  void main() {
    vec3 n = normalize(vNormal), v = normalize(vView);
    float facing = abs(dot(n, v));
    vec3 light = mix(uVolt, uBone, pow(facing, 3.0) * 0.55) * vLit;
    vec3 fn = dot(n, v) < 0.0 ? -n : n;
    float lambert = max(dot(fn, normalize(vec3(-0.45, 0.75, 0.6))), 0.0);
    float sheen = pow(max(dot(reflect(-v, fn), normalize(vec3(-0.4, 0.6, 0.7))), 0.0), 18.0);
    vec3 satin = uVolt * (0.10 + 0.92 * lambert) * vLit + uBone * sheen * 0.28 * vLit;
    vec3 steel = metal(fn, v);
    vec3 col = vMat < 0.0 ? mix(light, satin, -vMat) : mix(light, steel, vMat);
    float glow = vMat < 0.0 ? vLit * mix(1.0, 0.10 + 0.1 * lambert, -vMat) : mix(vLit, 0.03, vMat);
    float dark = uGripsOn * max(behind(uGrips.x, uGrips.y), behind(uGrips.z, uGrips.w));
    gl_FragColor = vec4(col, glow) * (1.0 - dark);
  }
`;

export const solidVertex = /* glsl */ `
  attribute float aGlow;
  varying vec3 vNormal;
  varying vec3 vView;
  varying float vGlow;
  varying vec4 vBrush;
  void main() {
    vBrush = vec4(position.yz, normal.x, 0.0);
    vec4 at = modelMatrix * instanceMatrix * vec4(position, 1.0);
    // instances are rotated and scaled per axis: normals go through the inverse transpose
    mat3 m = mat3(modelMatrix) * mat3(instanceMatrix);
    vNormal = transpose(inverse(m)) * normal;
    vView = cameraPosition - at.xyz;
    vGlow = aGlow;
    gl_Position = projectionMatrix * viewMatrix * at;
  }
`;

export const solidFragment = /* glsl */ `
  ${metal}
  varying vec3 vNormal;
  varying vec3 vView;
  varying float vGlow;
  varying vec4 vBrush;
  void main() {
    vec3 n = normalize(vNormal), v = normalize(vView);
    // turned faces: the gleam of brushed steel, two bright wedges that sweep round as the piece turns
    float wedge = pow(abs(cos(atan(vBrush.y, vBrush.x) - 0.9 - n.x * 2.2)), 7.0) * smoothstep(0.6, 1.0, abs(vBrush.z));
    vec3 steel = metal(n, v) * 0.82 + uBone * wedge * 0.17;
    vec3 col = mix(steel, uVolt * (0.72 + 0.28 * abs(dot(n, v))), vGlow);
    gl_FragColor = vec4(col, vGlow * 0.5);
  }
`;

export const dustVertex = /* glsl */ `
  attribute vec4 aSeed;
  uniform vec2 uHalf;        // half the screen, world units
  uniform float uTime;
  uniform float uBarY;       // where the light is, world units
  uniform float uSize;
  uniform float uOn;
  varying float vAlpha;
  void main() {
    vec3 p = vec3((aSeed.x * 2.0 - 1.0) * uHalf.x * 1.1, fract(aSeed.y + uTime * (0.004 + 0.012 * aSeed.w)) * 2.0 * uHalf.y - uHalf.y, (aSeed.z - 0.4) * 5.0);
    p.x += sin(uTime * 0.25 + aSeed.w * 40.0) * 0.4;
    float near = exp(-abs(p.y - uBarY) * 0.55);
    vAlpha = uOn * near * (0.35 + 0.65 * sin(uTime * (0.6 + aSeed.w) + aSeed.x * 60.0) * 0.5 + 0.3);
    vec4 at = viewMatrix * vec4(p, 1.0);
    gl_PointSize = uSize * (0.5 + aSeed.w) * (20.0 / max(1.0, -at.z));
    gl_Position = projectionMatrix * at;
  }
`;

export const dustFragment = /* glsl */ `
  uniform vec3 uVolt;
  varying float vAlpha;
  void main() {
    float d = length(gl_PointCoord - 0.5) * 2.0;
    float a = pow(max(0.0, 1.0 - d), 2.0) * vAlpha;
    gl_FragColor = vec4(uVolt * a * 0.8, a * 0.12);
  }
`;

export const finishVertex = /* glsl */ `
  varying vec2 vUv;
  void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }
`;

/** picture + glow (the target's own mipmaps; its alpha says how much each pixel glows) + a whisper of grain */
export const finishFragment = /* glsl */ `
  uniform sampler2D uScene;
  uniform sampler2D uNoise;
  uniform vec2 uRes;
  uniform vec3 uVolt;
  uniform float uLod;        // keeps the glow the same size at every render scale
  varying vec2 vUv;
  float tap(float lod) {
    vec2 o = exp2(lod) / uRes * 0.75;
    return 0.25 * (textureLod(uScene, vUv + vec2(o.x, o.y * 0.3), lod).a + textureLod(uScene, vUv + vec2(-o.x, -o.y * 0.3), lod).a
      + textureLod(uScene, vUv + vec2(-o.x * 0.3, o.y), lod).a + textureLod(uScene, vUv + vec2(o.x * 0.3, -o.y), lod).a);
  }
  void main() {
    vec3 col = texture2D(uScene, vUv).rgb;
    float glow = tap(1.5 + uLod) * 0.35 + tap(2.7 + uLod) * 0.5 + tap(4.0 + uLod) * 0.75 + tap(5.3 + uLod) * 0.9;
    vec3 halo = uVolt * glow * 0.95;
    col = 1.0 - (1.0 - min(col, 1.0)) * (1.0 - min(halo, 1.0));
    float grain = (texture2D(uNoise, vUv * uRes / 64.0).r - 0.5) * 0.022;
    gl_FragColor = vec4(col + grain * step(0.002, glow), 1.0);
  }
`;
