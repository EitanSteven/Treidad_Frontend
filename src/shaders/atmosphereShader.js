export const ATMOSPHERE_VERTEX_SHADER = /* glsl */ `
  varying vec3 vLocalNormal;
  varying vec3 vWorldNormal;
  varying vec3 vWorldPos;

  void main() {
    vLocalNormal = normalize(position);
    vec4 worldPosition = modelMatrix * vec4(position, 1.0);
    vWorldPos = worldPosition.xyz;
    vWorldNormal = normalize(mat3(modelMatrix) * normal);
    gl_Position = projectionMatrix * viewMatrix * worldPosition;
  }
`;

export const ATMOSPHERE_FRAGMENT_SHADER = /* glsl */ `
  precision highp float;

  uniform sampler2D uDensityMap;
  uniform int uNoiseType;
  uniform float uNoiseScale;
  uniform float uTime;
  uniform float uAnimSpeed;
  uniform float uIntensity;
  uniform vec3 uColorCool;
  uniform vec3 uColorHot;

  varying vec3 vLocalNormal;
  varying vec3 vWorldNormal;
  varying vec3 vWorldPos;

  const float PI = 3.14159265358979323846;

  vec4 mod289(vec4 x) { return x - floor(x * (1.0 / 289.0)) * 289.0; }
  float mod289(float x) { return x - floor(x * (1.0 / 289.0)) * 289.0; }
  vec4 permute(vec4 x) { return mod289(((x * 34.0) + 10.0) * x); }
  float permute(float x) { return mod289(((x * 34.0) + 10.0) * x); }
  vec4 taylorInvSqrt(vec4 r) { return 1.79284291400159 - 0.85373472095314 * r; }
  float taylorInvSqrt(float r) { return 1.79284291400159 - 0.85373472095314 * r; }

  vec4 grad4(float j, vec4 ip) {
    const vec4 ones = vec4(1.0, 1.0, 1.0, -1.0);
    vec4 p, s;
    p.xyz = floor(fract(vec3(j) * ip.xyz) * 7.0) * ip.z - 1.0;
    p.w = 1.5 - dot(abs(p.xyz), ones.xyz);
    s = vec4(lessThan(p, vec4(0.0)));
    p.xyz = p.xyz + (s.xyz * 2.0 - 1.0) * s.www;
    return p;
  }

  float snoise4(vec4 v) {
    const vec4 F4 = vec4(
      0.309016994374947451,
      0.309016994374947451,
      0.309016994374947451,
      0.309016994374947451
    );
    const vec4 C = vec4(
      0.138196601125011,
      0.276393202250021,
      0.414589803375032,
      -0.447213595499958
    );

    vec4 i = floor(v + dot(v, F4));
    vec4 x0 = v - i + dot(i, C.xxxx);

    vec4 i0;
    vec3 isX = step(x0.yzw, x0.xxx);
    vec3 isYZ = step(x0.zww, x0.yyz);
    i0.x = isX.x + isX.y + isX.z;
    i0.yzw = 1.0 - isX;
    i0.y += isYZ.x + isYZ.y;
    i0.zw += 1.0 - isYZ.xy;
    i0.z += isYZ.z;
    i0.w += 1.0 - isYZ.z;

    vec4 i3 = clamp(i0, 0.0, 1.0);
    vec4 i2 = clamp(i0 - 1.0, 0.0, 1.0);
    vec4 i1 = clamp(i0 - 2.0, 0.0, 1.0);

    vec4 x1 = x0 - i1 + C.xxxx;
    vec4 x2 = x0 - i2 + C.yyyy;
    vec4 x3 = x0 - i3 + C.zzzz;
    vec4 x4 = x0 + C.wwww;

    i = mod289(i);
    float j0 = permute(permute(permute(permute(i.w) + i.z) + i.y) + i.x);
    vec4 j1 = permute(permute(permute(permute(
      i.w + vec4(i1.w, i2.w, i3.w, 1.0))
      + i.z + vec4(i1.z, i2.z, i3.z, 1.0))
      + i.y + vec4(i1.y, i2.y, i3.y, 1.0))
      + i.x + vec4(i1.x, i2.x, i3.x, 1.0));

    vec4 ip = vec4(1.0 / 294.0, 1.0 / 49.0, 1.0 / 7.0, 0.0);
    vec4 p0 = grad4(j0, ip);
    vec4 p1 = grad4(j1.x, ip);
    vec4 p2 = grad4(j1.y, ip);
    vec4 p3 = grad4(j1.z, ip);
    vec4 p4 = grad4(j1.w, ip);

    vec4 norm = taylorInvSqrt(vec4(dot(p0,p0), dot(p1,p1), dot(p2,p2), dot(p3,p3)));
    p0 *= norm.x;
    p1 *= norm.y;
    p2 *= norm.z;
    p3 *= norm.w;
    p4 *= taylorInvSqrt(dot(p4, p4));

    vec3 m0 = max(0.6 - vec3(dot(x0,x0), dot(x1,x1), dot(x2,x2)), 0.0);
    vec2 m1 = max(0.6 - vec2(dot(x3,x3), dot(x4,x4)), 0.0);
    m0 = m0 * m0;
    m1 = m1 * m1;
    return 49.0 * (
      dot(m0*m0, vec3(dot(p0,x0), dot(p1,x1), dot(p2,x2))) +
      dot(m1*m1, vec2(dot(p3,x3), dot(p4,x4)))
    );
  }

  float fbm4(vec3 p, float t) {
    float value = 0.0;
    float amp = 0.55;
    float freq = 1.0;
    for (int i = 0; i < 3; i++) {
      value += amp * (0.5 + 0.5 * snoise4(vec4(p * freq, t * (1.0 + float(i) * 0.35))));
      freq *= 2.05;
      amp *= 0.5;
    }
    return clamp(value, 0.0, 1.0);
  }

  float turbulence4(vec3 p, float t) {
    float value = 0.0;
    float amp = 0.62;
    float freq = 1.0;
    for (int i = 0; i < 3; i++) {
      value += amp * abs(snoise4(vec4(p * freq, t * (1.0 + float(i) * 0.45))));
      freq *= 2.15;
      amp *= 0.5;
    }
    return clamp(value, 0.0, 1.0);
  }

  float ridged4(vec3 p, float t) {
    float value = 0.0;
    float amp = 0.6;
    float freq = 1.0;
    for (int i = 0; i < 3; i++) {
      float n = 1.0 - abs(snoise4(vec4(p * freq, t * (1.0 + float(i) * 0.3))));
      value += amp * (n * n);
      freq *= 2.1;
      amp *= 0.48;
    }
    return clamp(value, 0.0, 1.0);
  }

  vec3 hash33(vec3 p) {
    p = vec3(
      dot(p, vec3(127.1, 311.7, 74.7)),
      dot(p, vec3(269.5, 183.3, 246.1)),
      dot(p, vec3(113.5, 271.9, 124.6))
    );
    return fract(sin(p) * 43758.5453123);
  }

  float stationaryVoronoi(vec3 p, float t) {
    vec3 n = floor(p);
    vec3 f = fract(p);
    float minDist = 8.0;
    float pulse = 0.0;

    for (int k = -1; k <= 1; k++) {
      for (int j = -1; j <= 1; j++) {
        for (int i = -1; i <= 1; i++) {
          vec3 g = vec3(float(i), float(j), float(k));
          vec3 rnd = hash33(n + g);
          vec3 diff = g + rnd - f;
          float d = dot(diff, diff);
          if (d < minDist) {
            minDist = d;
            pulse = 0.65 + 0.35 * sin(t * (1.5 + rnd.x * 2.0) + rnd.y * 6.2831);
          }
        }
      }
    }
    float ridge = clamp(1.0 - sqrt(minDist), 0.0, 1.0);
    return clamp(ridge * pulse, 0.0, 1.0);
  }

  void main() {
    vec3 p = normalize(vLocalNormal);

    float lon = atan(p.x, p.z);
    float lat = asin(clamp(p.y, -1.0, 1.0));
    float atmoU = lon / (2.0 * PI) + 0.5;
    float atmoV_texY = 0.5 + lat / PI;

    float paintedDensity = texture2D(uDensityMap, vec2(atmoU, atmoV_texY)).a;
    if (paintedDensity <= 0.004) discard;

    float t = uTime * uAnimSpeed;
    vec3 scaledPos = p * uNoiseScale;

    float pattern = 0.5;
    if (uNoiseType == 0) {
      pattern = fbm4(scaledPos, t);
    } else if (uNoiseType == 1) {
      pattern = turbulence4(scaledPos, t);
    } else if (uNoiseType == 2) {
      pattern = ridged4(scaledPos, t);
    } else {
      pattern = stationaryVoronoi(scaledPos * 1.4, t);
    }

    float heat = clamp(paintedDensity * (0.45 + 0.9 * pattern) * uIntensity, 0.0, 1.0);
    vec3 heatColor = mix(uColorCool, uColorHot, smoothstep(0.18, 0.88, heat));

    vec3 worldN = normalize(vWorldNormal);
    vec3 viewDir = normalize(cameraPosition - vWorldPos);
    float ndotv = max(dot(worldN, viewDir), 0.0);
    float limbSoft = smoothstep(0.02, 0.32, ndotv);
    float rimGlow = pow(1.0 - ndotv, 2.2) * 0.45;

    float alpha = clamp(heat * (0.72 + rimGlow) * limbSoft, 0.0, 0.92);
    if (alpha <= 0.005) discard;

    gl_FragColor = vec4(heatColor * (1.05 + pattern * 0.35), alpha);
  }
`;
