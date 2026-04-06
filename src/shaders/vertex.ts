import noise3D from "./noise";

// ---------------------------------------------------------
// VERTEX SHADER — blob deformation
// ---------------------------------------------------------
//
// Pipeline:
//   1. Sample simplex noise at (position * uFrequency + uTime)
//      → gives a scalar displacement value per vertex
//   2. Displace vertex along its normal by noise * uDistortion
//   3. Recompute the normal via finite-difference method
//      (sample noise at small offsets along tangent/bitangent)
//   4. Pass recomputed normal + world position to fragment
//
// Uniforms:
//   uTime        — elapsed time, drives animation
//   uDistortion  — amplitude of displacement (0 = sphere, 1+ = blobby)
//   uFrequency   — noise scale (higher = more bumps)
//   uSpeed       — time multiplier (controls animation speed)
// ---------------------------------------------------------

const vertexShader = /* glsl */ `
${noise3D}

uniform float uTime;
uniform float uDistortion;
uniform float uFrequency;
uniform float uSpeed;

varying vec3 vNormal;
varying vec3 vPosition;
varying vec2 vUv;

// Displacement: 2-octave FBM (fractional Brownian motion).
// Third octave removed — imperceptible at this vertex density
// but saves 3 noise evaluations per vertex (once here + twice
// for the finite-difference normal).
float getDisplacement(vec3 p) {
  float t = uTime * uSpeed;
  float n  = snoise(p * uFrequency + t)         * 0.65;
  n       += snoise(p * uFrequency * 2.0 + t * 1.2) * 0.35;
  return n;
}

void main() {
  vUv = uv;

  // --- 1. Displace vertex along normal ---
  float displacement = getDisplacement(position);
  vec3 newPosition = position + normal * displacement * uDistortion;

  // --- 2. Recompute normal via finite differences ---
  //     Epsilon scaled to geometry radius for numerical stability.
  float eps = 0.005;

  // Tangent basis from the original normal
  vec3 tangent = normalize(
    abs(normal.y) < 0.999
      ? cross(normal, vec3(0.0, 1.0, 0.0))
      : cross(normal, vec3(1.0, 0.0, 0.0))
  );
  vec3 bitangent = cross(normal, tangent);

  // Neighbor displaced positions
  vec3 posT = position + tangent * eps;
  vec3 posB = position + bitangent * eps;
  vec3 displacedT = posT + normal * getDisplacement(posT) * uDistortion;
  vec3 displacedB = posB + normal * getDisplacement(posB) * uDistortion;

  vec3 recomputedNormal = normalize(cross(
    displacedT - newPosition,
    displacedB - newPosition
  ));

  // --- 3. World-space outputs ---
  vec4 worldPos = modelMatrix * vec4(newPosition, 1.0);
  vPosition = worldPos.xyz;
  vNormal = normalize(normalMatrix * recomputedNormal);

  gl_Position = projectionMatrix * viewMatrix * worldPos;
}
`;

export default vertexShader;
