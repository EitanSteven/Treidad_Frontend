export const STARS_VERTEX_SHADER = /* glsl */ `
  attribute float aSize;
  attribute float aPhase;
  attribute float aSpeed;
  attribute vec3 aColor;

  uniform float uTime;
  uniform float uPixelRatio;

  varying vec3 vColor;
  varying float vAlpha;

  void main() {
    vColor = aColor;
    float twinkle = 0.55 + 0.45 * sin(uTime * aSpeed + aPhase);
    vAlpha = twinkle;

    vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
    gl_PointSize = clamp(aSize * uPixelRatio * (180.0 / -mvPosition.z) * (0.8 + 0.35 * twinkle), 1.5, 16.0);
    gl_Position = projectionMatrix * mvPosition;
  }
`;

export const STARS_FRAGMENT_SHADER = /* glsl */ `
  precision highp float;

  varying vec3 vColor;
  varying float vAlpha;

  void main() {
    vec2 uv = gl_PointCoord - vec2(0.5);
    float d = length(uv);
    if (d > 0.5) discard;

    float core = exp(-d * 9.0);
    float sparkle = max(0.0, 1.0 - abs(uv.x) * 14.0) * max(0.0, 1.0 - abs(uv.y) * 3.0)
                  + max(0.0, 1.0 - abs(uv.y) * 14.0) * max(0.0, 1.0 - abs(uv.x) * 3.0);
    float intensity = clamp(core + sparkle * 0.35, 0.0, 1.0);

    gl_FragColor = vec4(vColor, intensity * vAlpha);
  }
`;
