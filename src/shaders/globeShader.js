export const GLOBE_VERTEX_SHADER = /* glsl */ `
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

export const GLOBE_FRAGMENT_SHADER = /* glsl */ `
  precision highp float;

  uniform sampler2D uMapTexture;
  uniform sampler2D uOverlayTexture;
  uniform float uHasMapTexture;
  uniform int uProjection;
  uniform vec3 uBasisE;
  uniform vec3 uBasisN;
  uniform vec3 uBasisF;
  uniform float uRollRad;
  uniform vec2 uScale;
  uniform float uEffAspect;
  uniform vec4 uCrop;
  uniform float uEdgeFeather;
  uniform vec3 uFillColor;
  uniform vec3 uAtmosphereColor;
  uniform float uAtmosphereGlow;
  uniform float uGraticuleOpacity;
  uniform vec3 uSunDir;

  varying vec3 vLocalNormal;
  varying vec3 vWorldNormal;
  varying vec3 vWorldPos;

  const float PI = 3.14159265358979323846;
  const float SQRT2 = 1.4142135623730951;
  const float MAX_MERC_LAT = 1.483529864;

  void main() {
    vec3 p = normalize(vLocalNormal);

    float x1 = dot(p, uBasisE);
    float y1 = dot(p, uBasisN);
    float z1 = dot(p, uBasisF);

    float cosR = cos(uRollRad);
    float sinR = sin(uRollRad);
    float xr = x1 * cosR + y1 * sinR;
    float yr = -x1 * sinR + y1 * cosR;
    float zr = z1;

    float px = 0.0;
    float py = 0.0;
    bool valid = true;

    if (uProjection == 0) {
      if (zr <= -0.9995) {
        valid = false;
      } else {
        float k = sqrt(2.0 / (1.0 + zr));
        px = (k * xr) / SQRT2;
        py = (k * yr) / SQRT2;
      }
    } else if (uProjection == 1) {
      float dLon = atan(xr, zr);
      float dLat = asin(clamp(yr, -1.0, 1.0));
      if (abs(dLat) > MAX_MERC_LAT) {
        valid = false;
      } else {
        px = dLon / PI;
        py = log(tan(PI * 0.25 + dLat * 0.5)) / PI;
      }
    } else {
      float dLon = atan(xr, zr);
      float dLat = asin(clamp(yr, -1.0, 1.0));
      px = dLon / PI;
      py = dLat / (PI * 0.5);
    }

    float localU = 0.5 + (px / max(uEffAspect * max(uScale.x, 0.05), 0.01)) * 0.5;
    float localV = 0.5 - (py / max(uScale.y, 0.05)) * 0.5;

    float sphereLon = atan(p.x, p.z);
    float sphereLat = asin(clamp(p.y, -1.0, 1.0));
    float wave = 0.5 + 0.5 * sin(sphereLon * 12.0 + sphereLat * 9.0) * cos(sphereLat * 7.0);
    vec3 baseSurface = mix(uFillColor * 0.86, uFillColor * 1.06, wave * 0.35);

    float lonDeg = degrees(sphereLon);
    float latDeg = degrees(sphereLat);
    float gridLon = abs(fract(lonDeg / 15.0 + 0.5) - 0.5);
    float gridLat = abs(fract(latDeg / 15.0 + 0.5) - 0.5);
    float lineLon = 1.0 - smoothstep(0.0, 0.025 / max(cos(sphereLat), 0.15), gridLon);
    float lineLat = 1.0 - smoothstep(0.0, 0.025, gridLat);
    float gridMask = clamp(max(lineLon, lineLat), 0.0, 1.0);
    baseSurface = mix(baseSurface, vec3(0.83, 0.66, 0.26), gridMask * uGraticuleOpacity);

    vec3 surfaceColor = baseSurface;

    if (valid && uHasMapTexture > 0.5) {
      float u = uCrop.x + localU * uCrop.z;
      float v = uCrop.y + localV * uCrop.w;

      float feather = max(uEdgeFeather, 0.0015);
      float maskX = smoothstep(0.0, feather, localU) * (1.0 - smoothstep(1.0 - feather, 1.0, localU));
      float maskY = smoothstep(0.0, feather, localV) * (1.0 - smoothstep(1.0 - feather, 1.0, localV));
      float frameMask = maskX * maskY;

      if (localU >= 0.0 && localU <= 1.0 && localV >= 0.0 && localV <= 1.0) {
        vec2 texUV = vec2(u, 1.0 - v);
        vec4 mapSample = texture2D(uMapTexture, texUV);
        vec3 mapRgb = mix(uFillColor, mapSample.rgb, mapSample.a);
        surfaceColor = mix(baseSurface, mapRgb, frameMask);

        vec4 overlaySample = texture2D(uOverlayTexture, texUV);
        surfaceColor = mix(surfaceColor, overlaySample.rgb, overlaySample.a * frameMask);
      }
    }

    vec3 worldN = normalize(vWorldNormal);
    vec3 viewDir = normalize(cameraPosition - vWorldPos);
    float diffuse = max(dot(worldN, normalize(uSunDir)), 0.0);
    float light = 0.56 + 0.52 * diffuse;
    float fresnel = pow(1.0 - max(dot(worldN, viewDir), 0.0), 3.4);

    vec3 finalColor = surfaceColor * light + uAtmosphereColor * fresnel * 0.48 * uAtmosphereGlow;
    gl_FragColor = vec4(finalColor, 1.0);
  }
`;
