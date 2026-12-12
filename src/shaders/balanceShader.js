export const BALANCE_STORM_VERTEX_SHADER = /* glsl */ `
  varying vec2 vDiskUV;

  void main() {
    vDiskUV = uv * 2.0 - 1.0;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

export const BALANCE_STORM_FRAGMENT_SHADER = /* glsl */ `
  precision highp float;

  uniform float uTime;
  uniform float uIntensity;
  uniform float uLife;

  varying vec2 vDiskUV;

  float hash21(vec2 p) {
    p = fract(p * vec2(123.34, 456.21));
    p += dot(p, p + 45.32);
    return fract(p.x * p.y);
  }

  float vnoise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    float a = hash21(i);
    float b = hash21(i + vec2(1.0, 0.0));
    float c = hash21(i + vec2(0.0, 1.0));
    float d = hash21(i + vec2(1.0, 1.0));
    return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
  }

  float fbm2(vec2 p) {
    float v = 0.0;
    float a = 0.5;
    for (int i = 0; i < 4; i++) {
      v += a * vnoise(p);
      p *= 2.03;
      a *= 0.5;
    }
    return v;
  }

  void main() {
    float r = length(vDiskUV);
    if (r > 1.0 || uLife <= 0.01) discard;

    float angle = atan(vDiskUV.y, vDiskUV.x);
    float swirl = angle + 5.8 / (r + 0.22) - uTime * 2.6;

    vec2 swirlCoord = vec2(
      cos(swirl) * r * 3.8,
      sin(swirl) * r * 3.8
    );

    float clouds1 = fbm2(swirlCoord + vec2(uTime * 0.22, -uTime * 0.18));
    float clouds2 = fbm2(swirlCoord * 1.9 - vec2(uTime * 0.35));
    float spiralBands = 0.5 + 0.5 * sin(swirl * 3.0 + clouds1 * 4.5);

    float outerFade = 1.0 - smoothstep(0.62, 1.0, r);
    float eyeCut = smoothstep(0.11, 0.23, r);
    float density = eyeCut * outerFade * (0.62 + 0.38 * clouds1) * (0.72 + 0.28 * spiralBands);

    vec3 abyssCore = vec3(0.012, 0.014, 0.032);
    vec3 stormCloud = vec3(0.06, 0.055, 0.11);
    vec3 darkRim = vec3(0.16, 0.14, 0.24);

    vec3 col = mix(abyssCore, stormCloud, clouds2 * 0.85);
    col = mix(col, darkRim, pow(spiralBands, 2.0) * 0.35);

    float eyeGlow = exp(-pow((r - 0.175) * 16.0, 2.0));
    col += vec3(0.95, 0.98, 1.0) * eyeGlow * 0.95;

    float alpha = clamp((density * 1.18 + eyeGlow * 0.55) * uIntensity * uLife, 0.0, 0.97);
    if (alpha <= 0.005) discard;

    gl_FragColor = vec4(col, alpha);
  }
`;

export const GRAVITY_FUNNEL_VERTEX_SHADER = /* glsl */ `
  varying vec2 vFunnelUV;

  void main() {
    vFunnelUV = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

export const GRAVITY_FUNNEL_FRAGMENT_SHADER = /* glsl */ `
  precision highp float;

  uniform float uTime;
  uniform float uLife;
  uniform float uIntensity;

  varying vec2 vFunnelUV;

  float gridLine(float coord, float thickness) {
    float f = abs(fract(coord - 0.5) - 0.5);
    float df = max(fwidth(coord), 0.001);
    return 1.0 - smoothstep(thickness - df, thickness + df, f);
  }

  void main() {
    if (uLife <= 0.01) discard;

    float u = vFunnelUV.x;
    float h = vFunnelUV.y;

    float twistedU = u * 18.0 + h * 1.8 - uTime * 0.45;
    float ringV = h * 11.0 - uTime * 1.65;

    float meridian = gridLine(twistedU, 0.055);
    float parallel = gridLine(ringV, 0.065);
    float mesh = max(meridian, parallel);

    float pulse = 0.72 + 0.28 * sin(h * 12.0 - uTime * 5.2);
    float baseFade = smoothstep(0.0, 0.12, h);
    float topPortal = smoothstep(0.84, 1.0, h) * 0.85;

    float alpha = clamp((mesh * pulse + topPortal * 0.65) * baseFade * uLife * uIntensity, 0.0, 1.0);
    if (alpha <= 0.01) discard;

    vec3 brightWhite = vec3(1.0, 1.0, 1.0);
    gl_FragColor = vec4(brightWhite * 1.35, alpha);
  }
`;

export const BREACH_ZONE_VERTEX_SHADER = /* glsl */ `
  varying vec3 vLocalNormal;
  void main() {
    vLocalNormal = normalize(position);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

export const BREACH_ZONE_FRAGMENT_SHADER = /* glsl */ `
  precision highp float;
  uniform sampler2D uZoneMap;
  uniform float uTime;
  varying vec3 vLocalNormal;
  const float PI = 3.14159265358979323846;

  void main() {
    vec3 p = normalize(vLocalNormal);
    float lon = atan(p.x, p.z);
    float lat = asin(clamp(p.y, -1.0, 1.0));
    float u = lon / (2.0 * PI) + 0.5;
    float v = 0.5 + lat / PI;

    float d = texture2D(uZoneMap, vec2(u, v)).a;
    if (d <= 0.03) discard;

    float hatch = 0.55 + 0.45 * sin((lon + lat) * 42.0 - uTime * 2.5);
    float edge = smoothstep(0.03, 0.12, d) * (1.0 - smoothstep(0.16, 0.3, d));
    vec3 zoneCol = mix(vec3(0.68, 0.46, 1.0), vec3(0.96, 0.94, 1.0), clamp(hatch * 0.4 + edge * 0.85, 0.0, 1.0));
    float alpha = clamp(d * 0.5 + edge * 0.55, 0.0, 0.72);
    gl_FragColor = vec4(zoneCol, alpha);
  }
`;
