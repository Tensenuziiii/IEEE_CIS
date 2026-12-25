/**
 * GLSL for the bead swarm. Bead positions and colours for every shape live in
 * two data textures (one block of rows per shape); each frame the vertex shader
 * blends up to four active cues. Beads are round, lit impostors drawn as opaque
 * points, so 14,000 of them cost one draw call and need no sorting.
 */
export const TEX_W = 128;
export const MAX_ACTIVE = 4;

/** Row blocks in the data textures. */
export const BLOCK = { brain: 0, netFrom: 1, netTo: 2, wave: 3, helix: 4, gyro: 5, globe: 6, stars: 7, wordsA: 8, wordsB: 9 } as const;
export const BLOCKS = 10;

const common = /* glsl */ `
  precision highp float;
  const vec3 LIGHT = normalize(vec3(-0.42, 0.80, 0.58));
  const vec3 PAGE = vec3(0.9647, 0.9765, 0.9882);
  const vec3 AMBER = vec3(0.96, 0.58, 0.10);
  float sq(float x) { return x * x; } // pow() of a negative number is undefined in GLSL
`;

export const beadVertex = /* glsl */ `
  ${common}
  uniform highp sampler2D uPos;
  uniform sampler2D uCol;
  uniform int uRows;
  uniform float uSizeMax;
  uniform int uShape[${MAX_ACTIVE}];
  uniform float uW[${MAX_ACTIVE}];     // leading weights
  uniform float uL[${MAX_ACTIVE}];     // lagging weights: late beads follow these
  uniform mat4 uM[${MAX_ACTIVE}];
  uniform vec4 uLook[${MAX_ACTIVE}];   // bead scale, fade, fog, lift
  uniform float uTime, uProj, uAspect, uMotion;
  uniform vec3 uPointer;               // ndc xy, energy
  uniform vec4 uShock[3];              // ndc xy, age, strength

  attribute float aSeed;
  attribute vec3 aNormal;

  varying vec3 vCol;
  varying float vMacro, vPx, vVeil;

  vec4 texel(sampler2D t, int block) {
    return texelFetch(t, ivec2(gl_VertexID % ${TEX_W}, gl_VertexID / ${TEX_W} + block * uRows), 0);
  }
  vec3 spinY(vec3 p, float a) {
    float c = cos(a), s = sin(a);
    return vec3(c * p.x + s * p.z, p.y, c * p.z - s * p.x);
  }
  vec3 spinX(vec3 p, float a) {
    float c = cos(a), s = sin(a);
    return vec3(p.x, c * p.y - s * p.z, s * p.y + c * p.z);
  }
  vec3 spinZ(vec3 p, float a) {
    float c = cos(a), s = sin(a);
    return vec3(c * p.x - s * p.y, s * p.x + c * p.y, p.z);
  }
  // Divergence-free swirl: beads stream past each other instead of bunching up.
  vec3 swirl(vec3 p, float t) {
    return vec3(sin(p.z * 1.7 + t) + cos(p.y * 1.3 - t), sin(p.x * 1.5 - t) + cos(p.z * 1.9 + t), sin(p.y * 1.6 + t) + cos(p.x * 1.4 + t));
  }

  void main() {
    vec3 P = vec3(0.0), C = vec3(0.0);
    float R = 0.0, sumSq = 0.0, sum = 0.0, fade = 0.0, fog = 0.0, macro = 0.0, hot = 0.0, owned = 0.0;

    for (int i = 0; i < ${MAX_ACTIVE}; i++) {
      float w = mix(uW[i], uL[i], aSeed);
      if (w < 0.0008) continue;
      int s = uShape[i];
      vec4 a = texel(uPos, s);
      vec4 c = texel(uCol, s);
      vec3 q = a.xyz, tint = c.rgb;
      float size = c.a * uSizeMax, m = 1.0, show = 1.0;
      mat3 Rm = mat3(uM[i]);
      float inv = 1.0 / length(Rm[0]);

      if (s == ${BLOCK.brain}) {
        // Thought: waves of activity roll over the folds and lift the beads they pass.
        float wave1 = sin(q.x * 3.1 + q.y * 2.3 - uTime * 0.9) * sin(q.z * 2.7 + q.y * 1.9 + uTime * 0.6);
        float act = smoothstep(0.72, 0.98, wave1) * a.w * uMotion;
        q += aNormal * (0.012 * sin(uTime * 1.1) * uMotion + act * 0.035);
        tint = mix(tint, tint.r > tint.b ? vec3(1.0, 0.72, 0.28) : vec3(0.62, 0.88, 1.0), act * 0.75);
        size *= 1.0 + act * 0.25;
        vec3 n = Rm * aNormal * inv;
        vec3 wp = (uM[i] * vec4(q, 1.0)).xyz;
        show = smoothstep(-0.32, 0.0, dot(n, normalize(cameraPosition - wp)));
        m = 0.30 + 0.70 * (dot(n, LIGHT) * 0.5 + 0.5);
        m *= 0.72 + 0.28 * a.w;
      } else if (s == ${BLOCK.netFrom}) {
        if (a.w >= 0.0) {
          vec4 b = texel(uPos, ${BLOCK.netTo});
          float t = fract(a.w + uTime * b.w);
          q = mix(a.xyz, b.xyz, t);
          size *= smoothstep(0.0, 0.08, t) * smoothstep(1.0, 0.92, t);
        }
      } else if (s == ${BLOCK.wave}) {
        // Three overlapping membership functions, drawn out into dunes.
        float t = uTime * 0.55;
        float c0 = -0.98 + 0.16 * sin(q.z * 2.2 + t), c1 = 0.02 + 0.20 * sin(q.z * 1.7 - t * 0.8 + 1.0), c2 = 1.02 + 0.16 * sin(q.z * 2.0 + t * 0.9 + 2.2);
        float m0 = exp(-sq((q.x - c0) / 0.40)), m1 = exp(-sq((q.x - c1) / 0.42)), m2 = exp(-sq((q.x - c2) / 0.40));
        float top = max(m0, max(m1, m2));
        q.y = top * (0.52 + 0.10 * sin(q.z * 3.0 + t * 1.6)) - 0.22;
        float tot = m0 + m1 + m2 + 1e-3;
        // Where two sets overlap, each bead takes a side: more amber beads the more "amber" the spot is.
        float warm = smoothstep(-0.02, 0.02, m2 / tot - mix(0.06, 0.94, fract(aSeed * 13.7)));
        tint = mix((m0 * vec3(0.0, 0.36, 0.60) + m1 * vec3(0.13, 0.66, 0.93)) / (m0 + m1 + 1e-3), vec3(0.95, 0.60, 0.13), warm);
        tint = mix(mix(vec3(0.62, 0.84, 0.96), vec3(1.0, 0.85, 0.58), warm), tint, smoothstep(0.02, 0.42, top));
        m = 0.55 + 0.45 * smoothstep(0.0, 0.9, top);
        size *= 0.75 + 0.45 * top;
      } else if (s == ${BLOCK.helix}) {
        q.xz *= 1.0 + 0.05 * sin(q.y * 3.0 + uTime * 0.9) * uMotion;
        vec3 n = Rm * normalize(vec3(q.x, 0.0, q.z) + 1e-4) * inv;
        m = 0.62 + 0.38 * (n.z * 0.5 + 0.5);
      } else if (s == ${BLOCK.gyro}) {
        float t = uTime * 0.35;
        if (a.w < 0.5) q = spinY(q, t * 0.5);
        else if (a.w < 1.5) q = spinX(spinY(q, t * 1.4), 1.05 + 0.25 * sin(t * 0.7));
        else if (a.w < 2.5) q = spinZ(spinY(q, -t * 1.1), 1.0 + 0.3 * sin(t * 0.6 + 1.0));
        else q = spinX(spinZ(spinY(q, t * 0.8), -0.75), -0.5 + 0.25 * sin(t * 0.5 + 2.0));
        vec3 wn = Rm * normalize(q) * inv;
        m = 0.58 + 0.42 * (dot(wn, LIGHT) * 0.5 + 0.5);
      } else if (s == ${BLOCK.globe}) {
        if (a.w > 1.5) {
          float id = a.w - 2.0;
          q = spinX(spinZ(spinY(q, uTime * (0.25 + 0.1 * id)), 0.5 - id * 0.7), id * 0.9);
        } else {
          vec3 n = Rm * normalize(q) * inv;
          vec3 wp = (uM[i] * vec4(q, 1.0)).xyz;
          show = smoothstep(-0.16, 0.12, dot(n, normalize(cameraPosition - wp)));
          m = 0.42 + 0.58 * (dot(n, LIGHT) * 0.5 + 0.5);
        }
      } else if (s == ${BLOCK.stars}) {
        q += 0.06 * vec3(sin(uTime * 0.21 + aSeed * 40.0), cos(uTime * 0.17 + aSeed * 71.0), sin(uTime * 0.13 + aSeed * 23.0));
      } else {
        // Words: a shimmer runs along the letters.
        float sweep = exp(-sq((q.x - (fract(uTime * 0.16) * 3.4 - 1.7) + q.y * 0.6) * 5.0)) * uMotion;
        if (a.w < 0.5) { q.z += sweep * 0.05; tint = mix(tint, vec3(0.93, 0.98, 1.0), sweep * 0.7); }
        if (a.w > 8.5) q += 0.05 * vec3(sin(uTime * 0.6 + aSeed * 40.0), cos(uTime * 0.5 + aSeed * 71.0), sin(uTime * 0.4 + aSeed * 23.0));
      }

      P += w * (uM[i] * vec4(q, 1.0)).xyz;
      // A travelling bead is either one colour or the other, and each bead switches at its own moment.
      float own = 2.0 * w * mix(0.5, 1.5, fract(aSeed * (5.17 + float(s) * 1.71)));
      own *= own; own *= own; own *= own; own *= own;
      C += own * tint;
      owned += own;
      R += w * size * uLook[i].x * show / inv;
      fade += w * uLook[i].y;
      fog += w * uLook[i].z;
      macro += w * mix(m, 1.0, uLook[i].w);
      sumSq += w * w;
      sum += w;
    }

    // Mid-morph: 0 when settled, up to 0.5 halfway between two shapes.
    float flux = clamp(1.0 - sumSq, 0.0, 0.6) * uMotion;
    P += swirl(P * 0.55 + aSeed * 0.8, uTime * 0.35) * flux * (0.5 + aSeed * 0.9);

    vec4 mv = viewMatrix * vec4(P, 1.0);
    vec4 clip = projectionMatrix * mv;
    vec2 ndc = clip.xy / max(clip.w, 0.01);

    // Beads part around the cursor and warm up.
    vec2 d = (ndc - uPointer.xy) * vec2(uAspect, 1.0);
    float near = uPointer.z * exp(-dot(d, d) * 26.0);
    vec2 dir = d / max(length(d), 0.02);
    // Clicks send a ring outwards.
    for (int k = 0; k < 3; k++) {
      if (uShock[k].w <= 0.0) continue;
      vec2 e = (ndc - uShock[k].xy) * vec2(uAspect, 1.0);
      float r = length(e);
      float ring = uShock[k].w * exp(-sq((r - uShock[k].z * 1.5) * 6.0)) * exp(-uShock[k].z * 1.7);
      mv.xy += e / max(r, 0.05) * ring * 0.34;
      mv.z += ring * 0.7;
      hot += ring * 0.9;
    }
    mv.xy += dir * near * 0.34;
    mv.z += near * 0.75;
    hot = clamp(hot + near * 0.9, 0.0, 1.0);
    // Every bead flips to amber at its own moment. Blending blue into amber turns muddy halfway.
    float lit = smoothstep(0.0, 0.02, hot - mix(0.2, 0.8, fract(aSeed * 7.31)));

    float depth = -mv.z;
    R *= smoothstep(0.25, 1.9, depth) * (1.0 + hot * 0.2 + lit * 0.15);
    vPx = 2.0 * R * uProj / max(depth, 0.05);
    if (vPx < 0.35 || depth < 0.2) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); gl_PointSize = 0.0; return; }
    gl_Position = projectionMatrix * mv;
    gl_PointSize = clamp(vPx, 1.0, 220.0);

    vCol = mix(C / max(owned, 1e-30), AMBER, lit);
    vMacro = mix(macro, 1.0, lit * 0.85);
    float haze = clamp((depth - 7.2) * 0.17, 0.0, 0.92) * fog;
    vVeil = 1.0 - (1.0 - haze) * clamp(fade, 0.0, 1.0) * mix(1.0, 0.0, clamp(1.0 - sum, 0.0, 1.0));
  }
`;

export const beadFragment = /* glsl */ `
  ${common}
  varying vec3 vCol;
  varying float vMacro, vPx, vVeil;
  void main() {
    vec2 c = gl_PointCoord * 2.0 - 1.0;
    c.y = -c.y;
    float r2 = dot(c, c);
    float cover = clamp((1.0 - sqrt(r2)) * max(vPx, 1.6) * 0.5 + 0.12, 0.0, 1.0);
    if (r2 > 1.0 || cover < 0.05) discard;
    vec3 n = vec3(c, sqrt(1.0 - r2));
    float lit = dot(n, LIGHT) * 0.5 + 0.5;
    // Darker by gamma, not by black: shadows stay saturated on a white page.
    vec3 col = pow(max(vCol, 0.004), vec3(mix(2.3, 0.86, clamp(lit * vMacro * 1.12, 0.0, 1.0))));
    float gloss = smoothstep(2.0, 7.0, vPx);
    col += pow(max(dot(n, normalize(LIGHT + vec3(0.0, 0.0, 1.0))), 0.0), 46.0) * 0.9 * gloss;
    col += pow(1.0 - n.z, 3.0) * vec3(0.10, 0.17, 0.22) * gloss;
    col = mix(col, PAGE, vVeil);
    gl_FragColor = vec4(col * cover, cover);
  }
`;

/* ───────────── synapses and routes ───────────── */
const arcCommon = /* glsl */ `
  uniform mat4 uArcM[2];
  uniform float uArcW[2];
  uniform float uTime, uProj;
  attribute vec3 aA, aB, aC;   // quadratic Bézier
  attribute vec2 aRide;        // phase, speed
  attribute float aOwner;
  vec3 bez(float t) { float u = 1.0 - t; return u * u * aA + 2.0 * u * t * aB + t * t * aC; }
  float facing(vec3 p, mat4 M) {
    vec3 n = normalize(mat3(M) * p);
    vec3 w = (M * vec4(p, 1.0)).xyz;
    return smoothstep(-0.05, 0.35, dot(n, normalize(cameraPosition - w)));
  }
`;

export const arcVertex = /* glsl */ `
  ${common}
  ${arcCommon}
  attribute float aT;
  varying float vT, vHead, vA;
  void main() {
    int o = int(aOwner + 0.5);
    mat4 M = o == 0 ? uArcM[0] : uArcM[1];
    vec3 p = bez(aT);
    vA = (o == 0 ? uArcW[0] : uArcW[1]) * facing(p, M);
    vT = aT;
    vHead = fract(aRide.x + uTime * aRide.y) * 1.5 - 0.15;
    gl_Position = vA < 0.004 ? vec4(2.0, 2.0, 2.0, 1.0) : projectionMatrix * viewMatrix * M * vec4(p, 1.0);
  }
`;
export const arcFragment = /* glsl */ `
  ${common}
  varying float vT, vHead, vA;
  void main() {
    float behind = vHead - vT;
    float trail = behind > 0.0 ? exp(-behind * 5.0) : 0.0;
    float a = (0.17 + 0.80 * trail) * vA * smoothstep(0.0, 0.06, vT) * smoothstep(1.0, 0.94, vT);
    vec3 col = mix(vec3(0.0, 0.42, 0.68), vec3(0.90, 0.47, 0.03), clamp(trail * 1.4, 0.0, 1.0));
    gl_FragColor = vec4(col * a, a);
  }
`;

/** The signal itself: a glowing amber bead riding each arc. */
export const signalVertex = /* glsl */ `
  ${common}
  ${arcCommon}
  uniform float uGlow;
  varying float vA, vPx;
  void main() {
    int o = int(aOwner + 0.5);
    mat4 M = o == 0 ? uArcM[0] : uArcM[1];
    float t = fract(aRide.x + uTime * aRide.y) * 1.5 - 0.15;
    vec3 p = bez(clamp(t, 0.0, 1.0));
    float on = smoothstep(0.0, 0.05, t) * smoothstep(1.0, 0.95, t);
    vA = (o == 0 ? uArcW[0] : uArcW[1]) * facing(p, M) * on;
    vec4 mv = viewMatrix * M * vec4(p, 1.0);
    float r = 0.021 * length(M[0].xyz) * mix(1.0, 3.6, uGlow);
    vPx = 2.0 * r * uProj / max(-mv.z, 0.05);
    gl_PointSize = clamp(vPx, 1.0, 160.0);
    gl_Position = vA < 0.01 ? vec4(2.0, 2.0, 2.0, 1.0) : projectionMatrix * mv;
  }
`;
export const signalFragment = /* glsl */ `
  ${common}
  uniform float uGlow;
  varying float vA, vPx;
  void main() {
    vec2 c = gl_PointCoord * 2.0 - 1.0;
    c.y = -c.y;
    float r2 = dot(c, c);
    if (r2 > 1.0) discard;
    if (uGlow > 0.5) {
      float g = pow(1.0 - sqrt(r2), 2.2) * 0.55 * vA;
      gl_FragColor = vec4(vec3(1.0, 0.66, 0.16) * g, g);
      return;
    }
    vec3 n = vec3(c, sqrt(1.0 - r2));
    float lit = dot(n, LIGHT) * 0.5 + 0.5;
    vec3 col = pow(vec3(0.98, 0.62, 0.12), vec3(mix(2.0, 0.8, lit))) + pow(max(dot(n, normalize(LIGHT + vec3(0.0, 0.0, 1.0))), 0.0), 40.0);
    float a = clamp((1.0 - sqrt(r2)) * vPx * 0.5, 0.0, 1.0) * vA;
    gl_FragColor = vec4(col * a, a);
  }
`;

/* ───────────── soft ground shadow ───────────── */
export const shadowVertex = /* glsl */ `
  varying vec2 vUv;
  void main() { vUv = uv * 2.0 - 1.0; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
`;
export const shadowFragment = /* glsl */ `
  precision highp float;
  uniform float uAlpha;
  varying vec2 vUv;
  void main() {
    float a = pow(max(0.0, 1.0 - length(vUv)), 1.9) * uAlpha;
    gl_FragColor = vec4(vec3(0.0, 0.26, 0.42) * a, a);
  }
`;
