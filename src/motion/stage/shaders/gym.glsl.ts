/** Shaders of the gym act. Light is computed in linear space; `display()` turns it into screen colour (filmic curve + gamma). */

const common = /* glsl */ `
  uniform sampler2D uLight;      // the gym from above: how much light falls here
  uniform vec4 uMapBox;          // x0 z0 1/width 1/depth
  uniform vec3 uFog;
  vec2 mapUv(vec2 xz) { return (xz - uMapBox.xy) * uMapBox.zw; }
  vec3 display(vec3 c) {
    c *= 0.92;
    c = (c * (2.51 * c + 0.03)) / (c * (2.43 * c + 0.59) + 0.14);
    return pow(clamp(c, 0.0, 1.0), vec3(0.4545));
  }
  vec3 fogged(vec3 c, vec3 p) {
    float d = distance(p, cameraPosition);
    float f = 1.0 - exp(-pow(d * 0.026, 1.4));
    vec3 haze = uFog * (0.35 + texture2D(uLight, mapUv(p.xz)).g * 0.5);
    return mix(c, haze, f);
  }
`;

// ---------- every solid in the gym ----------

export const solidVertex = /* glsl */ `
  attribute vec3 aBevel;
  attribute float aMatte;
  attribute vec4 iColor;
  attribute vec4 iLook;
  uniform float uLevel[GROUPS];
  varying vec3 vP;
  varying vec3 vN;
  varying vec3 vColor;
  varying vec2 vLook;          // roughness, metal
  varying float vGlow;
  void main() {
    vec3 sc = max(vec3(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz), length(instanceMatrix[2].xyz)), 1e-4);
    vec3 bevel = min(vec3(0.012), sc * 0.3) / sc;
    vec4 w = instanceMatrix * vec4(position - aBevel * bevel, 1.0);
    vP = w.xyz;
    vN = instanceMatrix[0].xyz / sc.x * normal.x + instanceMatrix[1].xyz / sc.y * normal.y + instanceMatrix[2].xyz / sc.z * normal.z;
    vColor = iColor.rgb * iColor.rgb;
    vLook = iLook.xy;
    vGlow = iColor.a * 8.0 * (1.0 - aMatte) * uLevel[int(iLook.z * 255.0 + 0.5)];
    gl_Position = projectionMatrix * viewMatrix * w;
  }
`;

export const solidFragment = /* glsl */ `
  uniform sampler2D uCeiling;    // the ceiling from below: where the light strips are
  uniform sampler2D uEnv;        // a real gym, for metal
  uniform vec3 uKeyPos;
  uniform vec3 uKey;
  #ifdef TEXTURED
    uniform sampler2D uTex;
    uniform sampler2D uNor;
    uniform float uTile;         // repeats per metre
    uniform vec3 uBump;          // strength of the normal map · how much of the photo's tone · 1 / its average
  #endif
  varying vec3 vP;
  varying vec3 vN;
  varying vec3 vColor;
  varying vec2 vLook;
  varying float vGlow;
  ${common}
  void main() {
    vec3 n = normalize(vN);
    vec3 albedo = vColor;
    float rough = vLook.x;
    #ifdef TEXTURED
      vec3 a = abs(n);
      vec2 uv; vec3 t, b;
      if (a.y > 0.6) { uv = vP.xz; t = vec3(1.0, 0.0, 0.0); b = vec3(0.0, 0.0, 1.0); }
      else if (a.x > 0.6) { uv = vP.zy; t = vec3(0.0, 0.0, 1.0); b = vec3(0.0, 1.0, 0.0); }
      else { uv = vP.xy; t = vec3(1.0, 0.0, 0.0); b = vec3(0.0, 1.0, 0.0); }
      uv *= uTile;
      vec3 tex = texture2D(uTex, uv).rgb;
      float lum = dot(tex, vec3(0.3, 0.6, 0.1));
      albedo *= mix(1.0, lum * uBump.z, uBump.y);
      vec3 nm = texture2D(uNor, uv).xyz * 2.0 - 1.0;
      n = normalize(n + (t * nm.x + b * nm.y) * uBump.x);
    #endif
    vec3 toEye = cameraPosition - vP;
    vec3 v = normalize(toEye);
    float metal = vLook.y, nv = clamp(dot(n, v), 0.0, 1.0);
    vec3 f0 = mix(vec3(0.04), albedo, metal);

    // lamps: they hang above, so faces that look up get most of it; reading the map off to the side gives walls a direction
    vec3 fall = texture2D(uLight, mapUv(vP.xz + n.xz * 0.9)).rgb;
    float low = 0.55 + 0.45 * smoothstep(0.0, 1.3, vP.y + max(n.y, 0.0) * 3.0);
    vec3 diffuse = fall * (0.34 + 0.66 * max(n.y, 0.0) - 0.16 * max(-n.y, 0.0)) * low;

    // one travelling key light gives everything a shape
    vec3 l = uKeyPos - vP;
    float d2 = dot(l, l);
    l *= inversesqrt(d2);
    vec3 key = uKey / (1.0 + d2 * 0.09);
    diffuse += key * max(dot(n, l), 0.0);

    // reflections: the strips on the ceiling, the photographed gym, the key
    vec3 r = reflect(-v, n);
    float lift = max(r.y, 0.04), reach = (5.4 - vP.y) / lift;
    vec3 strips = textureLod(uCeiling, mapUv(vP.xz + r.xz * reach), 1.0 + rough * 4.5 + log2(1.0 + reach * rough)).rgb * smoothstep(0.03, 0.3, r.y);
    float env = dot(textureLod(uEnv, vec2(atan(r.z, r.x) * 0.15915 + 0.5, 0.5 + asin(clamp(r.y, -1.0, 1.0)) * 0.3183), rough * 6.0).rgb, vec3(0.33));
    vec3 h = normalize(l + v);
    float gloss = mix(260.0, 6.0, sqrt(rough));
    float spark = pow(max(dot(n, h), 0.0), gloss) * (gloss + 8.0) * 0.02;
    vec3 f = f0 + (max(vec3(1.0 - rough), f0) - f0) * pow(1.0 - nv, 5.0);
    float room = dot(fall, vec3(0.4));
    vec3 spec = f * (strips * 4.0 + vec3(env) * (0.06 + room * 0.9) + key * spark * 0.6);

    vec3 col = albedo * (1.0 - metal * 0.85) * (diffuse + vec3(0.02, 0.022, 0.026)) + spec;
    // what gives off light keeps its own colour (a filmic curve would turn volt green)
    vec3 px = mix(display(fogged(col, vP)), pow(vColor, vec3(0.4545)), clamp(vGlow, 0.0, 1.0));
    gl_FragColor = vec4(px, clamp(vGlow * 0.3, 0.0, 1.0));
  }
`;

// ---------- the two maps ----------

export const mapVertex = /* glsl */ `
  attribute vec4 iBox;         // x z half-width half-depth
  attribute vec4 iTint;        // colour, group
  uniform float uLevel[GROUPS];
  uniform vec4 uMapBox;
  varying vec2 vAt;
  varying vec3 vTint;
  void main() {
    vAt = position.xy;
    vTint = iTint.rgb * uLevel[int(iTint.a + 0.5)];
    gl_Position = vec4(((iBox.xy + position.xy * iBox.zw) - uMapBox.xy) * uMapBox.zw * 2.0 - 1.0, 0.0, 1.0);
  }
`;
export const mapFragment = /* glsl */ `
  uniform float uHard;
  varying vec2 vAt;
  varying vec3 vTint;
  void main() {
    float d = min(dot(vAt, vAt), 1.0);
    float soft = (1.0 - d) * (1.0 - d) * (1.0 / (1.0 + 3.0 * d));
    gl_FragColor = vec4(vTint * mix(soft, 1.0, uHard), 1.0);
  }
`;

// ---------- soft shadow under things ----------

export const shadowVertex = /* glsl */ `
  attribute vec3 iAt;
  attribute vec3 iSize;        // half-width, half-depth, darkness
  varying vec2 vAt;
  varying float vDark;
  void main() {
    vAt = position.xy;
    vDark = iSize.z;
    gl_Position = projectionMatrix * viewMatrix * vec4(iAt + vec3(position.x * iSize.x, 0.0, -position.y * iSize.y), 1.0);
  }
`;
export const shadowFragment = /* glsl */ `
  varying vec2 vAt;
  varying float vDark;
  void main() {
    float d = min(dot(vAt, vAt), 1.0);
    gl_FragColor = vec4(0.0, 0.0, 0.0, vDark * (1.0 - d) * (1.0 - d));
  }
`;

// ---------- cones of light in the haze ----------

export const coneVertex = /* glsl */ `
  attribute vec4 iCone;        // x y z of the lamp, group
  attribute vec2 iSize;        // radius at the bottom, height
  attribute vec3 iTint;
  uniform float uLevel[GROUPS];
  varying vec3 vN;
  varying vec3 vP;
  varying vec3 vTint;
  varying float vDown;
  void main() {
    vDown = 1.0 - position.y;
    vec3 p = vec3(position.x * iSize.x, -vDown * iSize.y, position.z * iSize.x);
    vP = iCone.xyz + p;
    vN = vec3(position.x, 0.0, position.z);
    vTint = iTint * uLevel[int(iCone.w + 0.5)];
    gl_Position = projectionMatrix * viewMatrix * vec4(vP, 1.0);
  }
`;
export const coneFragment = /* glsl */ `
  varying vec3 vN;
  varying vec3 vP;
  varying vec3 vTint;
  varying float vDown;
  void main() {
    vec3 v = cameraPosition - vP;
    float facing = abs(dot(normalize(vN.xz + 1e-4), normalize(v.xz)));
    float a = pow(facing, 1.8) * (1.0 - vDown) * (0.25 + 0.75 * exp(-vDown * 2.5)) * smoothstep(0.6, 3.0, length(v));
    gl_FragColor = vec4(vTint * a * 0.5, a * 0.06 * vTint.g);
  }
`;

// ---------- neon ----------

export const neonVertex = /* glsl */ `
  attribute float aAt;         // 0…1 along all five strokes
  varying float vAt;
  varying vec3 vN;
  varying vec3 vP;
  void main() {
    vAt = aAt;
    vec4 w = modelMatrix * vec4(position, 1.0);
    vP = w.xyz;
    vN = mat3(modelMatrix) * normal;
    gl_Position = projectionMatrix * viewMatrix * w;
  }
`;
export const neonFragment = /* glsl */ `
  uniform vec3 uVolt;
  uniform float uOn;           // brightness
  uniform float uDraw;         // 0…1 how much of the tube is struck
  uniform float uMirror;       // > 0 = this is the reflection on the floor, that strong
  varying float vAt;
  varying vec3 vN;
  varying vec3 vP;
  ${common}
  void main() {
    float face = abs(dot(normalize(vN), normalize(cameraPosition - vP)));
    float lit = uOn * smoothstep(0.0, 0.02, uDraw * 1.02 - vAt);
    vec3 tube = pow(mix(uVolt, vec3(1.0, 0.87, 0.42), pow(face, 5.0) * 0.8), vec3(0.4545));
    vec3 col = mix(display(vec3(0.03) + 0.05 * pow(1.0 - face, 2.0)), tube, clamp(lit, 0.0, 1.0));
    if (uMirror > 0.0) gl_FragColor = vec4(display(uVolt * lit * face * 0.16 * uMirror), lit * 0.12);
    else gl_FragColor = vec4(col, clamp(lit, 0.0, 1.0) * 0.9);
  }
`;

// ---------- photos and screens ----------

export const pictureVertex = /* glsl */ `
  varying vec2 vUv;
  varying vec3 vP;
  void main() {
    vUv = uv;
    vec4 w = modelMatrix * vec4(position, 1.0);
    vP = w.xyz;
    gl_Position = projectionMatrix * viewMatrix * w;
  }
`;
export const pictureFragment = /* glsl */ `
  uniform sampler2D uMap;
  uniform float uOn;
  uniform float uMirror;       // 1 = its reflection on the floor
  varying vec2 vUv;
  varying vec3 vP;
  ${common}
  void main() {
    vec2 at = vec2(vUv.x, 1.0 - vUv.y);
    if (uMirror > 0.5) {
      vec3 c = texture2D(uMap, at, 4.0).rgb;
      gl_FragColor = vec4(c * c * uOn * 0.55 * exp(vP.y * 0.5), 0.0);
      return;
    }
    vec3 c = pow(texture2D(uMap, at).rgb, vec3(2.2)) * uOn;
    gl_FragColor = vec4(pow(fogged(c, mix(vP, cameraPosition, 0.6)), vec3(0.4545)), dot(c, vec3(0.1)));
  }
`;

// ---------- chalk: one burst where the plates hit the floor ----------

export const chalkVertex = /* glsl */ `
  attribute vec4 aSeed;
  uniform float uT;            // seconds since the impact, < 0 = nothing
  uniform float uPixels;       // points → device pixels
  varying float vAlpha;
  void main() {
    float side = aSeed.x < 0.5 ? -1.0 : 1.0;
    float turn = aSeed.y * 6.2832, push = (0.35 + aSeed.z * 1.5) * (1.0 - exp(-uT * 2.4));
    vec3 p = vec3(side * 0.95, 0.12, -19.5) + vec3(cos(turn) * push, (0.15 + aSeed.w * 0.9) * (1.0 - exp(-uT * 1.8)) + 0.12 * uT, sin(turn) * push * 0.7);
    p.x += sin(uT * 1.5 + aSeed.y * 30.0) * 0.1;
    vAlpha = (0.05 + 0.11 * aSeed.w) * exp(-uT * 1.05) * smoothstep(0.0, 0.06, uT);
    vec4 e = viewMatrix * vec4(p, 1.0);
    gl_PointSize = uPixels * (0.1 + 0.32 * aSeed.z + uT * 0.3) / max(0.5, -e.z);
    gl_Position = uT < 0.0 || uT > 4.0 ? vec4(2.0, 2.0, 2.0, 1.0) : projectionMatrix * e;
  }
`;
export const chalkFragment = /* glsl */ `
  varying float vAlpha;
  void main() {
    float d = length(gl_PointCoord - 0.5) * 2.0;
    float a = vAlpha * pow(max(0.0, 1.0 - d), 1.5);
    gl_FragColor = vec4(vec3(0.92, 0.9, 0.86) * a, 0.0);
  }
`;

// ---------- dust in the air, in a box that travels with the camera ----------

export const dustVertex = /* glsl */ `
  attribute vec4 aSeed;
  uniform float uTime;
  uniform float uPixels;
  varying float vAlpha;
  ${common}
  void main() {
    vec3 size = vec3(9.0, 4.0, 9.0);
    vec3 p = aSeed.xyz * size + vec3(sin(uTime * 0.13 + aSeed.w * 40.0) * 0.5, uTime * (0.03 + 0.05 * aSeed.w), uTime * 0.04);
    p = mod(p - cameraPosition, size) - size * 0.5 + cameraPosition;
    vec4 e = viewMatrix * vec4(p, 1.0);
    float light = texture2D(uLight, mapUv(p.xz)).g;
    vAlpha = min(light, 1.4) * smoothstep(0.4, 1.6, -e.z) * smoothstep(5.0, 3.0, -e.z) * (0.4 + 0.6 * sin(uTime * (0.5 + aSeed.w) + aSeed.x * 60.0));
    gl_PointSize = uPixels * (0.006 + 0.014 * aSeed.w * aSeed.w) / max(0.4, -e.z);
    gl_Position = projectionMatrix * e;
  }
`;
export const dustFragment = /* glsl */ `
  varying float vAlpha;
  void main() {
    float d = length(gl_PointCoord - 0.5) * 2.0;
    gl_FragColor = vec4(vec3(0.95, 0.93, 0.88) * max(vAlpha, 0.0) * pow(max(0.0, 1.0 - d), 2.0) * 0.5, 0.0);
  }
`;

// ---------- resistance bands: loops that stretch and sway ----------

export const bandVertex = /* glsl */ `
  attribute vec2 aAt;          // 0…1 round the loop, −1 | 1 across
  attribute vec4 iAt;          // x y z, phase
  attribute vec3 iTint;
  uniform float uTime;
  varying vec3 vTint;
  varying vec3 vP;
  varying float vEdge;
  void main() {
    float a = aAt.x * 6.2832, pull = sin(uTime * 1.25 + iAt.w), down = (1.0 - cos(a)) * 0.5;
    float len = 1.15 * (1.0 + 0.3 * pull), wide = 0.085 * (1.0 - 0.3 * pull);
    vec3 p = vec3(sin(a) * wide * (0.35 + sin(down * 3.1416)), -down * len, aAt.y * 0.026);
    p.x += down * down * sin(uTime * 0.9 + iAt.w * 2.0) * 0.16 + sin(down * 9.0 - uTime * 3.0 + iAt.w) * 0.02 * down;
    p.z += down * sin(uTime * 0.7 + iAt.w) * 0.12;
    vP = iAt.xyz + p;
    vTint = iTint * (0.65 + 0.35 * cos(a * 2.0 + 0.6));
    vEdge = aAt.y;
    gl_Position = projectionMatrix * viewMatrix * vec4(vP, 1.0);
  }
`;
export const bandFragment = /* glsl */ `
  varying vec3 vTint;
  varying vec3 vP;
  varying float vEdge;
  ${common}
  void main() {
    vec3 fall = texture2D(uLight, mapUv(vP.xz)).rgb;
    gl_FragColor = vec4(display(fogged(vTint * (0.06 + fall * 0.6) * (1.0 - 0.35 * vEdge * vEdge), vP)), 0.0);
  }
`;

// ---------- the pass that puts the picture on the canvas ----------

export const finishVertex = /* glsl */ `
  varying vec2 vUv;
  void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }
`;
/** picture + glow (its own mipmaps; alpha = how much a pixel glows) + vignette + grain · uFade cross-fades from uLast (reduced motion) */
export const finishFragment = /* glsl */ `
  uniform sampler2D uScene;
  uniform sampler2D uLast;
  uniform sampler2D uNoise;
  uniform vec2 uRes;
  uniform float uLod;          // keeps the glow the same size at every render scale
  uniform float uFade;
  uniform float uTime;
  varying vec2 vUv;
  vec3 halo(float lod) {
    vec2 o = exp2(lod) / uRes * 0.75;
    vec4 c = 0.25 * (textureLod(uScene, vUv + vec2(o.x, o.y * 0.3), lod) + textureLod(uScene, vUv + vec2(-o.x, -o.y * 0.3), lod)
      + textureLod(uScene, vUv + vec2(-o.x * 0.3, o.y), lod) + textureLod(uScene, vUv + vec2(o.x * 0.3, -o.y), lod));
    return c.rgb * c.a;
  }
  void main() {
    vec3 col = texture2D(uScene, vUv).rgb;
    vec3 glow = halo(2.0 + uLod) * 0.5 + halo(3.4 + uLod) * 0.9 + halo(4.8 + uLod) * 1.3 + halo(6.0 + uLod) * 1.1;
    col += glow / max(1.0, max(glow.r, max(glow.g, glow.b))) * (1.0 - max(col.r, max(col.g, col.b)));      // the glow never pushes a bright colour off its hue
    if (uFade > 0.0) col = mix(col, texture2D(uLast, vUv).rgb, uFade);
    vec2 c = vUv - 0.5;
    col *= 1.0 - dot(c, c) * 0.55;
    float grain = texture2D(uNoise, vUv * uRes / 64.0 + fract(uTime * vec2(7.3, 3.1))).r - 0.5;
    gl_FragColor = vec4(col + grain * 0.03, 1.0);
  }
`;
