// ---------------------------------------------------------
// BlobMaterial — declarative shaderMaterial for R3F
// ---------------------------------------------------------
//
// Uses drei's `shaderMaterial` to create a reusable Three.js
// material class that integrates with R3F's JSX system.
//
// The material is extended onto the R3F namespace so it can
// be used as <blobMaterial /> in JSX. Uniform defaults are
// set here; runtime values are driven via refs in BlobMesh.
// ---------------------------------------------------------

import { shaderMaterial } from "@react-three/drei";
import { extend } from "@react-three/fiber";
import { Color, Vector3 } from "three";
import vertexShader from "@/shaders/vertex";
import fragmentShader from "@/shaders/fragment";

const BlobMaterialImpl = shaderMaterial(
  {
    uTime: 0,
    uDistortion: 0.4,
    uFrequency: 1.5,
    uSpeed: 0.4,
    uColor: new Color("#4060ff"),
    uLightPos: new Vector3(5, 5, 5),
    uLightColor: new Color("#ffffff"),
    uLightIntensity: 1.2,
    uRoughness: 0.3,
    uMetalness: 0.2,
  },
  vertexShader,
  fragmentShader
);

// Register as a JSX intrinsic element so we can write <blobMaterial />
extend({ BlobMaterial: BlobMaterialImpl });

export { BlobMaterialImpl };

// TypeScript: declare the JSX element type
declare module "@react-three/fiber" {
  interface ThreeElements {
    blobMaterial: React.JSX.IntrinsicElements["shaderMaterial"] & {
      uTime?: number;
      uDistortion?: number;
      uFrequency?: number;
      uSpeed?: number;
      uColor?: Color;
      uLightPos?: Vector3;
      uLightColor?: Color;
      uLightIntensity?: number;
      uRoughness?: number;
      uMetalness?: number;
    };
  }
}
