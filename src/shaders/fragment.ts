// ---------------------------------------------------------
// FRAGMENT SHADER — Blinn-Phong + Fresnel lighting model
// ---------------------------------------------------------
//
// Uses the recomputed normals from the vertex shader for
// accurate lighting on the displaced surface.
//
// Pipeline:
//   1. Compute view direction (camera → fragment)
//   2. Diffuse: Lambert (N·L)
//   3. Specular: Blinn-Phong half-vector (N·H)^shininess
//   4. Fresnel rim: Schlick approximation at glancing angles
//   5. Combine: ambient + diffuse + specular + fresnel rim
//
// Uniforms:
//   uColor       — base albedo color
//   uLightPos    — world-space light position
//   uLightColor  — light color/tint
//   uLightIntensity — light brightness multiplier
//   uRoughness   — controls specular sharpness (0=mirror, 1=diffuse)
//   uMetalness   — blends base color into specular reflections
// ---------------------------------------------------------

const fragmentShader = /* glsl */ `
uniform vec3 uColor;
uniform vec3 uLightPos;
uniform vec3 uLightColor;
uniform float uLightIntensity;
uniform float uRoughness;
uniform float uMetalness;

varying vec3 vNormal;
varying vec3 vPosition;
varying vec2 vUv;

// Compute contribution from a single light
vec3 calcLight(vec3 normal, vec3 viewDir, vec3 lightDir, vec3 lightCol, float intensity) {
  // Diffuse (Lambert) — metallic surfaces suppress diffuse
  float NdotL = max(dot(normal, lightDir), 0.0);
  vec3 diffuse = uColor * NdotL * lightCol * intensity * (1.0 - uMetalness);

  // Specular (Blinn-Phong) — roughness controls exponent
  vec3 halfDir = normalize(lightDir + viewDir);
  float NdotH = max(dot(normal, halfDir), 0.0);
  float shininess = mix(180.0, 6.0, uRoughness * uRoughness);
  float spec = pow(NdotH, shininess) * (1.0 - uRoughness * 0.85);
  vec3 specTint = mix(vec3(1.0), uColor, uMetalness);
  vec3 specular = specTint * spec * lightCol * intensity;

  return diffuse + specular;
}

void main() {
  vec3 normal = normalize(vNormal);
  vec3 viewDir = normalize(cameraPosition - vPosition);

  // --- Key light ---
  vec3 lightDir1 = normalize(uLightPos - vPosition);
  vec3 light1 = calcLight(normal, viewDir, lightDir1, uLightColor, uLightIntensity);

  // --- Rim/back light (fixed, cool purple) ---
  vec3 lightDir2 = normalize(vec3(0.0, -0.3, -1.0));
  vec3 light2 = calcLight(normal, viewDir, lightDir2, vec3(0.4, 0.25, 0.8), 0.6);

  // --- Fresnel ---
  // Schlick approximation with power curve for a glassy edge glow.
  // Mixes between a bright rim color and the base color depending
  // on metalness to sell either dielectric or metallic look.
  float NdotV = max(dot(viewDir, normal), 0.0);
  float fresnelBase = 1.0 - NdotV;
  float fresnel = fresnelBase * fresnelBase * fresnelBase;

  // Rim color — shift toward a brighter, slightly desaturated tint
  vec3 rimColor = mix(vec3(0.6, 0.7, 1.0), uColor * 1.5, uMetalness);
  vec3 rim = rimColor * fresnel * 0.55;

  // --- Ambient (hemisphere-like: brighter on top, darker below) ---
  float hemi = normal.y * 0.5 + 0.5;
  vec3 ambient = uColor * mix(0.04, 0.12, hemi);

  // --- Combine ---
  vec3 color = ambient + light1 + light2 + rim;

  // ACES-ish filmic tone mapping (matches the renderer's ACES setting)
  color = color / (color + vec3(1.0));

  // Slight contrast push — makes it feel less flat
  color = pow(color, vec3(0.95));

  gl_FragColor = vec4(color, 1.0);
}
`;

export default fragmentShader;
