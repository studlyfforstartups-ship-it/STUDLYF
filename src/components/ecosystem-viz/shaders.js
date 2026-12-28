// Shared GLSL math, simplex noise, morphing, HSL, and raycaster mouse repulsion chunks.

const GLSL_COMMON = /* glsl */ `
float linear(float minVal, float maxVal, float val) {
  return clamp((val - minVal) / max(0.0001, maxVal - minVal), 0.0, 1.0);
}

float quadraticInOut(float t) {
  float p = 2.0 * t * t;
  return t < 0.5 ? p : -p + (4.0 * t) - 1.0;
}

vec3 mod289_3(vec3 x) { return x - floor(x * (1.0 / 289.0)) * 289.0; }
vec2 mod289_2(vec2 x) { return x - floor(x * (1.0 / 289.0)) * 289.0; }
vec3 permute_3(vec3 x) { return mod289_3(((x * 34.0) + 1.0) * x); }

float simplexNoise(vec2 v) {
  const vec4 C = vec4(0.211324865405187, 0.366025403784439, -0.577350269189626, 0.024390243902439);
  vec2 i  = floor(v + dot(v, C.yy));
  vec2 x0 = v - i + dot(i, C.xx);
  vec2 i1 = (x0.x > x0.y) ? vec2(1.0, 0.0) : vec2(0.0, 1.0);
  vec4 x12 = x0.xyxy + C.xxzz;
  x12.xy -= i1;
  i = mod289_2(i);
  vec3 p = permute_3(permute_3(i.y + vec3(0.0, i1.y, 1.0)) + i.x + vec3(0.0, i1.x, 1.0));
  vec3 m = max(0.5 - vec3(dot(x0, x0), dot(x12.xy, x12.xy), dot(x12.zw, x12.zw)), 0.0);
  m = m * m;
  m = m * m;
  vec3 x = 2.0 * fract(p * C.www) - 1.0;
  vec3 h = abs(x) - 0.5;
  vec3 ox = floor(x + 0.5);
  vec3 a0 = x - ox;
  m *= 1.79284291400159 - 0.85373472095314 * (a0 * a0 + h * h);
  vec3 g;
  g.x = a0.x * x0.x + h.x * x0.y;
  g.yz = a0.yz * x12.xz + h.yz * x12.yw;
  return 130.0 * dot(m, g);
}

vec4 mod289_4(vec4 x) { return x - floor(x * (1.0 / 289.0)) * 289.0; }
vec4 permute_4(vec4 x) { return mod289_4(((x * 34.0) + 1.0) * x); }
vec4 taylorInvSqrt(vec4 r) { return 1.79284291400159 - 0.85373472095314 * r; }

float snoise3(vec3 v) {
  const vec2 C = vec2(1.0 / 6.0, 1.0 / 3.0);
  const vec4 D = vec4(0.0, 0.5, 1.0, 2.0);
  vec3 i  = floor(v + dot(v, C.yyy));
  vec3 x0 = v - i + dot(i, C.xxx);
  vec3 g = step(x0.yzx, x0.xyz);
  vec3 l = 1.0 - g;
  vec3 i1 = min(g.xyz, l.zxy);
  vec3 i2 = max(g.xyz, l.zxy);
  vec3 x1 = x0 - i1 + C.xxx;
  vec3 x2 = x0 - i2 + C.yyy;
  vec3 x3 = x0 - D.yyy;
  i = mod289_3(i);
  vec4 p = permute_4(permute_4(permute_4(
             i.z + vec4(0.0, i1.z, i2.z, 1.0))
           + i.y + vec4(0.0, i1.y, i2.y, 1.0))
           + i.x + vec4(0.0, i1.x, i2.x, 1.0));
  float n_ = 0.142857142857;
  vec3 ns = n_ * D.wyz - D.xzx;
  vec4 j = p - 49.0 * floor(p * ns.z * ns.z);
  vec4 x_ = floor(j * ns.z);
  vec4 y_ = floor(j - 7.0 * x_);
  vec4 x = x_ * ns.x + ns.yyyy;
  vec4 y = y_ * ns.x + ns.yyyy;
  vec4 h = 1.0 - abs(x) - abs(y);
  vec4 b0 = vec4(x.xy, y.xy);
  vec4 b1 = vec4(x.zw, y.zw);
  vec4 s0 = floor(b0) * 2.0 + 1.0;
  vec4 s1 = floor(b1) * 2.0 + 1.0;
  vec4 sh = -step(h, vec4(0.0));
  vec4 a0 = b0.xzyw + s0.xzyw * sh.xxyy;
  vec4 a1 = b1.xzyw + s1.xzyw * sh.zzww;
  vec3 p0 = vec3(a0.xy, h.x);
  vec3 p1 = vec3(a0.zw, h.y);
  vec3 p2 = vec3(a1.xy, h.z);
  vec3 p3 = vec3(a1.zw, h.w);
  vec4 norm = taylorInvSqrt(vec4(dot(p0, p0), dot(p1, p1), dot(p2, p2), dot(p3, p3)));
  p0 *= norm.x; p1 *= norm.y; p2 *= norm.z; p3 *= norm.w;
  vec4 m = max(0.6 - vec4(dot(x0, x0), dot(x1, x1), dot(x2, x2), dot(x3, x3)), 0.0);
  m = m * m;
  return 42.0 * dot(m * m, vec4(dot(p0, x0), dot(p1, x1), dot(p2, x2), dot(p3, x3)));
}

vec3 animatePoint(vec3 point, vec3 startPoint, vec3 midPoint, float progress, inout float pointProgress) {
  float noise = simplexNoise(midPoint.xy * 10.0);
  float inProgress = linear(0.0, 0.44 + (noise * 0.1), progress);
  float outProgress = linear(0.34, 0.8 + (noise * 0.1), progress);
  float easedInProgress = quadraticInOut(inProgress);
  float easedOutProgress = quadraticInOut(outProgress);
  float opacityProgressIn = linear(0.0, 0.5, progress);
  float opacityProgressOut = linear(0.5, 1.0, progress);

  vec3 finalPoint = mix(startPoint, midPoint, easedInProgress);
  finalPoint = mix(finalPoint, point, easedOutProgress);

  pointProgress = (opacityProgressIn - opacityProgressOut);
  return finalPoint;
}

vec3 pointOnRayClosestTo(vec3 p, vec3 rayOrigin, vec3 rayDir) {
  vec3 w = p - rayOrigin;
  float t = max(0.0, dot(w, rayDir));
  return rayOrigin + rayDir * t;
}

vec3 mouseDisplace(vec3 worldPos, vec3 rayOrigin, vec3 rayDir, float mousePower, float radius, float strength) {
  if (mousePower <= 0.001) return vec3(0.0);
  vec3 closest = pointOnRayClosestTo(worldPos, rayOrigin, rayDir);
  vec3 delta = worldPos - closest;
  float dist = length(delta);
  if (dist >= radius) return vec3(0.0);
  float falloff = smoothstep(radius, 0.0, dist);
  vec3 dir = dist > 0.0001 ? delta / dist : vec3(0.0, 1.0, 0.0);
  return dir * (falloff * falloff * strength * mousePower);
}

vec3 rgb2hsl(vec3 c) {
  float maxC = max(max(c.r, c.g), c.b);
  float minC = min(min(c.r, c.g), c.b);
  float l = (maxC + minC) * 0.5;
  float s = 0.0;
  float h = 0.0;
  if (maxC != minC) {
    float d = maxC - minC;
    s = l > 0.5 ? d / (2.0 - maxC - minC) : d / (maxC + minC);
    if (maxC == c.r) h = (c.g - c.b) / d + (c.g < c.b ? 6.0 : 0.0);
    else if (maxC == c.g) h = (c.b - c.r) / d + 2.0;
    else h = (c.r - c.g) / d + 4.0;
    h /= 6.0;
  }
  return vec3(h, s, l);
}

float hue2rgb(float p, float q, float t) {
  if (t < 0.0) t += 1.0;
  if (t > 1.0) t -= 1.0;
  if (t < 1.0 / 6.0) return p + (q - p) * 6.0 * t;
  if (t < 0.5) return q;
  if (t < 2.0 / 3.0) return p + (q - p) * (2.0 / 3.0 - t) * 6.0;
  return p;
}

vec3 hsl2rgb(vec3 hsl) {
  float h = hsl.x; float s = hsl.y; float l = hsl.z;
  if (s == 0.0) return vec3(l);
  float q = l < 0.5 ? l * (1.0 + s) : l + s - l * s;
  float p = 2.0 * l - q;
  return vec3(
    hue2rgb(p, q, h + 1.0 / 3.0),
    hue2rgb(p, q, h),
    hue2rgb(p, q, h - 1.0 / 3.0)
  );
}
`;

// ── Scene 0: Radial Burst (10+ Startups — matches uploaded image 1) ──────────

export const RADIAL_LINE_VERTEX = /* glsl */ `
${GLSL_COMMON}
attribute float lineId;
attribute float vertexEnd;

uniform float time;
uniform float noiseStrength;
uniform float noiseScale;
uniform float noiseSpeed;
uniform vec3 origin;
uniform float animValue;

varying float vScreenY;
varying float vEnd;
varying float vLineId;
varying float vDist;
varying float vNoise;

void main() {
  vec3 pos = position;
  float n = snoise3(pos * (noiseScale * 0.14) + vec3(time * noiseSpeed, time * noiseSpeed * 0.6, lineId * 0.07));
  float n2 = snoise3(pos.yzx * (noiseScale * 0.14) + vec3(0.0, time * noiseSpeed * 0.8, lineId * 0.11));

  pos += vec3(n, n2, n * 0.5) * (noiseStrength * vertexEnd);
  float drawT = smoothstep(0.42, 0.98, animValue);
  pos = mix(origin, pos, drawT);

  vec4 mvPos = modelViewMatrix * vec4(pos, 1.0);
  gl_Position = projectionMatrix * mvPos;
  vScreenY = clamp((gl_Position.y / max(0.001, gl_Position.w)) * 0.5 + 0.5, 0.0, 1.0);
  vEnd = vertexEnd;
  vLineId = lineId;
  vDist = length(pos - origin);
  vNoise = n;
}
`;

export const RADIAL_LINE_FRAGMENT = /* glsl */ `
uniform vec3 gradientColorTop;
uniform vec3 gradientColorBottom;
uniform vec2 gradientColorStop;
uniform float opacity;
uniform float time;
uniform float shimmerSpeed;
uniform float fadeRadius;
uniform float fadeSharpness;
uniform float animValue;

varying float vScreenY;
varying float vEnd;
varying float vLineId;
varying float vDist;
varying float vNoise;

void main() {
  float gradT = smoothstep(gradientColorStop.x, gradientColorStop.y, vScreenY);
  vec3 col = mix(gradientColorBottom, gradientColorTop, gradT);

  float randWeight = 0.35 + 0.65 * fract(sin(vLineId * 12.9898) * 43758.5453);
  float shimmer = 0.78 + 0.22 * sin(time * shimmerSpeed + vLineId * 0.37);
  // Crisp light root hub fading smoothly outward + subtle gossamer tip fade past dot
  float rootFade = smoothstep(0.06, 0.42, vEnd);
  float tipFade = 1.0 - smoothstep(0.86, 1.0, vEnd) * 0.65;
  float edgeFade = 1.0 - smoothstep(fadeRadius * 0.95, fadeRadius * 1.4, vDist) * 0.35;
  float morphVis = smoothstep(0.48, 0.96, animValue);
  float alpha = opacity * randWeight * shimmer * rootFade * tipFade * edgeFade * morphVis * 0.78;

  gl_FragColor = vec4(col, alpha);
}
`;

export const RADIAL_DOT_VERTEX = /* glsl */ `
${GLSL_COMMON}
attribute vec3 positionStart;
attribute vec3 positionMid;
attribute float lineId;
attribute float distanceAttr;

uniform float time;
uniform float size;
uniform float noiseStrength;
uniform float noiseScale;
uniform float noiseSpeed;
uniform float animValue;

varying float vScreenY;
varying float vLineId;
varying float vPointProgress;

void main() {
  vec3 pos = position;
  float n = snoise3(pos * (noiseScale * 0.14) + vec3(time * noiseSpeed, time * noiseSpeed * 0.6, lineId * 0.07));
  float n2 = snoise3(pos.yzx * (noiseScale * 0.14) + vec3(0.0, time * noiseSpeed * 0.8, lineId * 0.11));
  pos += vec3(n, n2, n * 0.5) * noiseStrength;

  float pointProgress = 0.0;
  vec3 morphed = animValue < 0.999
    ? animatePoint(pos, positionStart, positionMid, animValue, pointProgress)
    : pos;

  vec4 mvPos = modelViewMatrix * vec4(morphed, 1.0);
  gl_Position = projectionMatrix * mvPos;

  float shimmer = 0.88 + 0.14 * sin(time * 2.0 + lineId * 0.43);
  gl_PointSize = size * (0.64 + distanceAttr / 11.0) * shimmer * (1.0 + pointProgress * 0.28);

  vScreenY = clamp((gl_Position.y / max(0.001, gl_Position.w)) * 0.5 + 0.5, 0.0, 1.0);
  vLineId = lineId;
  vPointProgress = pointProgress;
}
`;

export const RADIAL_DOT_FRAGMENT = /* glsl */ `
uniform vec3 gradientColorTop;
uniform vec3 gradientColorBottom;
uniform vec2 gradientColorStop;
uniform sampler2D pointTexture;
uniform float opacity;
uniform float time;
uniform float shimmerSpeed;
uniform float animValue;

varying float vScreenY;
varying float vLineId;
varying float vPointProgress;

void main() {
  vec4 tex = texture2D(pointTexture, gl_PointCoord);
  if (tex.a < 0.15) discard;

  float gradT = smoothstep(gradientColorStop.x, gradientColorStop.y, vScreenY);
  vec3 col = mix(gradientColorBottom, gradientColorTop, gradT);

  float shimmer = 0.78 + 0.22 * sin(time * shimmerSpeed + vLineId * 0.53);
  float alpha = tex.a * opacity * shimmer * smoothstep(0.0, 0.15, animValue);
  gl_FragColor = vec4(col, alpha);
}
`;

// ── Scene 1: Meridian Globe (450+ Investors — matches uploaded image 2) ────────

export const GLOBE_LINE_VERTEX = /* glsl */ `
${GLSL_COMMON}
attribute float curveProgress;

uniform vec3 customCameraPosition;
uniform float sphereRadius;
uniform float animValue;
uniform vec3 mouseRayOrigin;
uniform vec3 mouseRayDirection;
uniform float mousePower;

varying float vScreenY;
varying float vDepthFade;
varying float vCurveProgress;

void main() {
  vec4 worldPos = modelMatrix * vec4(position, 1.0);
  worldPos.xyz += mouseDisplace(worldPos.xyz, mouseRayOrigin, mouseRayDirection, mousePower, 1.5, 0.55);

  vec4 mvPos = viewMatrix * worldPos;
  gl_Position = projectionMatrix * mvPos;

  float camDist = length(worldPos.xyz - customCameraPosition);
  float frontFactor = 1.0 - smoothstep(3.8, 8.6, camDist);
  vDepthFade = mix(0.04, 1.0, frontFactor) * smoothstep(0.48, 0.96, animValue);
  vCurveProgress = curveProgress;
  vScreenY = clamp((gl_Position.y / max(0.001, gl_Position.w)) * 0.5 + 0.5, 0.0, 1.0);
}
`;

export const GLOBE_LINE_FRAGMENT = /* glsl */ `
uniform vec3 gradientColorTop;
uniform vec3 gradientColorBottom;
uniform vec2 gradientColorStop;
uniform float minOpacity;
uniform float maxOpacity;

varying float vScreenY;
varying float vDepthFade;
varying float vCurveProgress;

void main() {
  float gradT = smoothstep(gradientColorStop.x, gradientColorStop.y, vScreenY);
  vec3 col = mix(gradientColorBottom, gradientColorTop, gradT);
  // Clean airy polar convergence hub matching Stripe's globe screenshot
  float poleFade = smoothstep(0.01, 0.14, vCurveProgress);
  float alpha = mix(minOpacity, maxOpacity, vDepthFade) * poleFade * 0.64;
  gl_FragColor = vec4(col, alpha);
}
`;

export const GLOBE_DOT_VERTEX = /* glsl */ `
${GLSL_COMMON}
attribute vec3 positionStart;
attribute vec3 positionMid;
attribute float dotId;
attribute float dotScale;

uniform vec3 customCameraPosition;
uniform float sphereRadius;
uniform float size;
uniform float animValue;
uniform vec3 mouseRayOrigin;
uniform vec3 mouseRayDirection;
uniform float mousePower;

varying float vScreenY;
varying float vDepthFade;

void main() {
  vec4 worldTarget = modelMatrix * vec4(position, 1.0);
  worldTarget.xyz += mouseDisplace(worldTarget.xyz, mouseRayOrigin, mouseRayDirection, mousePower, 1.5, 0.55);

  float pointProgress = 0.0;
  vec3 morphedWorld = animValue < 0.999
    ? animatePoint(worldTarget.xyz, positionStart, positionMid, animValue, pointProgress)
    : worldTarget.xyz;

  vec4 mvPos = viewMatrix * vec4(morphedWorld, 1.0);
  gl_Position = projectionMatrix * mvPos;

  float camDist = length(morphedWorld - customCameraPosition);
  float frontFactor = 1.0 - smoothstep(3.8, 8.6, camDist);
  vDepthFade = mix(0.08, 1.0, frontFactor);

  gl_PointSize = size * dotScale * mix(0.68, 1.02, frontFactor) * (1.0 + pointProgress * 0.28);
  vScreenY = clamp((gl_Position.y / max(0.001, gl_Position.w)) * 0.5 + 0.5, 0.0, 1.0);
}
`;

export const GLOBE_DOT_FRAGMENT = /* glsl */ `
uniform vec3 gradientColorTop;
uniform vec3 gradientColorBottom;
uniform vec2 gradientColorStop;
uniform sampler2D pointTexture;
uniform float opacity;
uniform float animValue;

varying float vScreenY;
varying float vDepthFade;

void main() {
  vec4 tex = texture2D(pointTexture, gl_PointCoord);
  if (tex.a < 0.15) discard;

  float gradT = smoothstep(gradientColorStop.x, gradientColorStop.y, vScreenY);
  vec3 col = mix(gradientColorBottom, gradientColorTop, gradT);
  float alpha = tex.a * opacity * vDepthFade * smoothstep(0.0, 0.15, animValue);
  gl_FragColor = vec4(col, alpha);
}
`;

// ── Scene 2: S-Curve Wave Ribbon (1,000+ Govt Schemes — matches image 3) ──────

export const WAVE_LINE_VERTEX = /* glsl */ `
${GLSL_COMMON}
attribute float vertexEnd;
attribute float linePercent;
attribute float pulseIntensity;
attribute float pulseDisplacement;

uniform float time;
uniform float animValue;
uniform float pulseLineYOffset;

varying float vScreenY;
varying float vEnd;
varying float vLinePercent;
varying float vPulse;
varying float vWorldX;
varying float vDepth;

void main() {
  vec3 pos = position;
  float waveIdle = sin(time * 1.1 + linePercent * 14.0) * 0.03 * vertexEnd;
  pos.y += waveIdle + pulseDisplacement * pulseLineYOffset * vertexEnd;

  float yAnchor = pos.y - 3.0 * vertexEnd;
  float drawT = smoothstep(0.45, 0.98, animValue);
  pos.y = mix(yAnchor, pos.y, drawT);

  vec4 worldPos = modelMatrix * vec4(pos, 1.0);
  vec4 mvPos = viewMatrix * worldPos;
  gl_Position = projectionMatrix * mvPos;

  vScreenY = clamp((gl_Position.y / max(0.001, gl_Position.w)) * 0.5 + 0.5, 0.0, 1.0);
  vEnd = vertexEnd;
  vLinePercent = linePercent;
  vPulse = pulseIntensity;
  vWorldX = worldPos.x;
  vDepth = clamp(linePercent, 0.0, 1.0);
}
`;

export const WAVE_LINE_FRAGMENT = /* glsl */ `
${GLSL_COMMON}
uniform vec3 gradientColorTop;
uniform vec3 gradientColorBottom;
uniform vec2 gradientColorStop;
uniform float animValue;
uniform float pulseOpacityBoost;
uniform float pulseSaturationBoost;
uniform float pulseLightnessBoost;

varying float vScreenY;
varying float vEnd;
varying float vLinePercent;
varying float vPulse;
varying float vWorldX;
varying float vDepth;

void main() {
  float gradT = smoothstep(gradientColorStop.x, gradientColorStop.y, vScreenY);
  vec3 col = mix(gradientColorBottom, gradientColorTop, gradT);

  if (vPulse > 0.001) {
    vec3 hsl = rgb2hsl(col);
    hsl.y = clamp(hsl.y + pulseSaturationBoost * vPulse, 0.0, 1.0);
    hsl.z = clamp(hsl.z - pulseLightnessBoost * vPulse, 0.0, 1.0);
    col = hsl2rgb(hsl);
  }

  float xFade = 1.0 - smoothstep(10.0, 18.5, abs(vWorldX));
  float depthFade = mix(0.88, 0.12, smoothstep(0.0, 0.88, vDepth));
  float verticalFade = pow(smoothstep(0.0, 1.0, vEnd), 1.35);
  float morphVis = smoothstep(0.48, 0.96, animValue);
  float alpha = (0.68 * depthFade * verticalFade + vPulse * pulseOpacityBoost * 0.35) * xFade * morphVis;

  gl_FragColor = vec4(col, clamp(alpha, 0.0, 0.92));
}
`;

export const WAVE_DOT_VERTEX = /* glsl */ `
${GLSL_COMMON}
attribute vec3 positionStart;
attribute vec3 positionMid;
attribute float linePercent;
attribute float depthOpacity;
attribute float pulseIntensity;
attribute float pulseDisplacement;

uniform float time;
uniform float size;
uniform float animValue;
uniform float pulseLineYOffset;
uniform float pulseSizeBoost;

varying float vScreenY;
varying float vPulse;
varying float vWorldX;
varying float vDepthOpacity;

void main() {
  vec3 pos = position;
  pos.y += sin(time * 1.1 + linePercent * 14.0) * 0.03 + pulseDisplacement * pulseLineYOffset;

  float pointProgress = 0.0;
  vec3 morphed = animValue < 0.999
    ? animatePoint(pos, positionStart, positionMid, animValue, pointProgress)
    : pos;

  vec4 worldPos = modelMatrix * vec4(morphed, 1.0);
  vec4 mvPos = viewMatrix * worldPos;
  gl_Position = projectionMatrix * mvPos;

  float baseSize = size - (size * 0.42 * (1.0 - depthOpacity));
  gl_PointSize = baseSize * (1.0 + pulseIntensity * pulseSizeBoost) * (1.0 + pointProgress * 0.28);

  vScreenY = clamp((gl_Position.y / max(0.001, gl_Position.w)) * 0.5 + 0.5, 0.0, 1.0);
  vPulse = pulseIntensity;
  vWorldX = worldPos.x;
  vDepthOpacity = depthOpacity;
}
`;

export const WAVE_DOT_FRAGMENT = /* glsl */ `
uniform vec3 gradientColorTop;
uniform vec3 gradientColorBottom;
uniform vec2 gradientColorStop;
uniform sampler2D pointTexture;
uniform float opacity;
uniform float animValue;

varying float vScreenY;
varying float vPulse;
varying float vWorldX;
varying float vDepthOpacity;

void main() {
  vec4 tex = texture2D(pointTexture, gl_PointCoord);
  if (tex.a < 0.15) discard;

  float gradT = smoothstep(gradientColorStop.x, gradientColorStop.y, vScreenY);
  vec3 col = mix(gradientColorBottom, gradientColorTop, gradT);

  float xFade = 1.0 - smoothstep(10.0, 18.5, abs(vWorldX));
  float alpha = tex.a * opacity * xFade * mix(0.18, 1.0, vDepthOpacity) * (0.85 + 0.15 * vPulse) * smoothstep(0.0, 0.15, animValue);
  gl_FragColor = vec4(col, alpha);
}
`;

// ── Scene 3: Asymmetric Butterfly Splines (100+ Mentors — matches image 4) ───

export const SPLINE_LINE_VERTEX = /* glsl */ `
${GLSL_COMMON}
attribute float percent;
attribute float cycle;

uniform float frame;
uniform float animValue;
uniform float floatSpeed;
uniform float floatAmount;
uniform float heartbeatSpeed;
uniform vec3 mouseRayOrigin;
uniform vec3 mouseRayDirection;
uniform float mousePower;

varying float vScreenY;
varying float vPercent;
varying float vHeartbeat;

void main() {
  vec3 pos = position;
  float floatWave = sin(frame * floatSpeed * 18.0 + cycle * 6.2831 + percent * 3.1415) * floatAmount;
  pos.y += floatWave * pow(abs(percent - 0.5) * 2.0, 1.4);

  vec4 worldPos = modelMatrix * vec4(pos, 1.0);
  float edgeWeight = pow(clamp(length(position) / 3.0, 0.0, 1.5), 2.2);
  worldPos.xyz += mouseDisplace(worldPos.xyz, mouseRayOrigin, mouseRayDirection, mousePower, 1.6, 0.65 * edgeWeight);

  vec4 mvPos = viewMatrix * worldPos;
  gl_Position = projectionMatrix * mvPos;

  float travel = fract(frame * (heartbeatSpeed * 0.0045) + cycle);
  float distToPulse = abs(percent - travel);
  vHeartbeat = smoothstep(0.22, 0.0, distToPulse);
  vPercent = percent;
  vScreenY = clamp((gl_Position.y / max(0.001, gl_Position.w)) * 0.5 + 0.5, 0.0, 1.0);
}
`;

export const SPLINE_LINE_FRAGMENT = /* glsl */ `
uniform vec3 gradientColorTop;
uniform vec3 gradientColorBottom;
uniform vec2 gradientColorStop;
uniform float lineOpacity;
uniform float animValue;

varying float vScreenY;
varying float vPercent;
varying float vHeartbeat;

void main() {
  float gradT = smoothstep(gradientColorStop.x, gradientColorStop.y, vScreenY);
  vec3 col = mix(gradientColorBottom, gradientColorTop, gradT);

  // Subtle pinch fade + segmented heartbeat highlight matching Stripe's image 4
  float pinchDip = 1.0 - 0.68 * exp(-pow((vPercent - 0.52) / 0.11, 2.0));
  float morphVis = smoothstep(0.48, 0.96, animValue);
  float alpha = lineOpacity * (0.28 * pinchDip + 0.66 * vHeartbeat * pinchDip) * morphVis;
  gl_FragColor = vec4(col, clamp(alpha, 0.0, 0.92));
}
`;

export const SPLINE_DOT_VERTEX = /* glsl */ `
${GLSL_COMMON}
attribute vec3 positionStart;
attribute vec3 positionMid;
attribute float cycle;

uniform float frame;
uniform float pointSize;
uniform float animValue;
uniform float floatSpeed;
uniform float floatAmount;
uniform float heartbeatSpeed;
uniform vec3 mouseRayOrigin;
uniform vec3 mouseRayDirection;
uniform float mousePower;

varying float vScreenY;
varying float vPulse;

void main() {
  vec3 pos = position;
  pos.y += sin(frame * floatSpeed * 18.0 + cycle * 6.2831) * floatAmount;

  vec4 worldTarget = modelMatrix * vec4(pos, 1.0);
  float edgeWeight = pow(clamp(length(position) / 3.0, 0.0, 1.5), 2.2);
  worldTarget.xyz += mouseDisplace(worldTarget.xyz, mouseRayOrigin, mouseRayDirection, mousePower, 1.6, 0.65 * edgeWeight);

  float pointProgress = 0.0;
  vec3 morphedWorld = animValue < 0.999
    ? animatePoint(worldTarget.xyz, positionStart, positionMid, animValue, pointProgress)
    : worldTarget.xyz;

  vec4 mvPos = viewMatrix * vec4(morphedWorld, 1.0);
  gl_Position = projectionMatrix * mvPos;

  float pulse = 0.5 + 0.5 * sin(frame * heartbeatSpeed * 0.04 + cycle * 6.2831);
  gl_PointSize = pointSize * (0.88 + 0.24 * pulse) * (1.0 + pointProgress * 0.28);

  vScreenY = clamp((gl_Position.y / max(0.001, gl_Position.w)) * 0.5 + 0.5, 0.0, 1.0);
  vPulse = pulse;
}
`;

export const SPLINE_DOT_FRAGMENT = /* glsl */ `
uniform vec3 gradientColorTop;
uniform vec3 gradientColorBottom;
uniform vec2 gradientColorStop;
uniform sampler2D circleTexture;
uniform float opacity;
uniform float animValue;

varying float vScreenY;
varying float vPulse;

void main() {
  vec4 tex = texture2D(circleTexture, gl_PointCoord);
  if (tex.a < 0.15) discard;

  float gradT = smoothstep(gradientColorStop.x, gradientColorStop.y, vScreenY);
  vec3 col = mix(gradientColorBottom, gradientColorTop, gradT);
  float alpha = tex.a * opacity * (0.78 + 0.22 * vPulse) * smoothstep(0.0, 0.15, animValue);
  gl_FragColor = vec4(col, alpha);
}
`;
