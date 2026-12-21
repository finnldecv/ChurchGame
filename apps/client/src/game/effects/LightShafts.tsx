import { useFrame } from "@react-three/fiber";
import { useEffect, useLayoutEffect, useMemo, useRef } from "react";
import {
  AdditiveBlending,
  BufferGeometry,
  Color,
  DoubleSide,
  Float32BufferAttribute,
  Matrix4,
  Quaternion,
  ShaderMaterial,
  Vector3,
  type InstancedMesh,
} from "three";
import { moodRuntime } from "../scenes/moodRuntime";
import { SHAFT_COLORS } from "../scenes/palette";
import { setUniform } from "./setUniform";
import { useGraphicsSettings } from "../useGraphicsSettings";
import { useReducedMotion } from "../useReducedMotion";
import { shaftsFor } from "./shaftLayout";
import { useNearNave } from "./useNearNave";

// Stained-glass light shafts in the nave (Spec 36): one instanced mesh, one draw call, whatever
// the count. Each shaft is two crossed quads (4 triangles) with a soft gradient and a slow fade.

const SHAFT_STRENGTH = 0.16;

const VERTEX = /* glsl */ `
varying vec2 vUv;
varying float vPhase;
void main() {
  vec3 center = instanceMatrix[3].xyz;
  vPhase = fract(center.x * 3.7 + center.z * 1.9) * 6.2831;
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0);
}
`;

const FRAGMENT = /* glsl */ `
uniform vec3 uColor;
uniform float uTime;
uniform float uMotion;
uniform float uStrength;
varying vec2 vUv;
varying float vPhase;
void main() {
  float edge = smoothstep(0.0, 0.5, 0.5 - abs(vUv.x - 0.5));
  // v = 1 at the window, 0 at the floor: bright at the glass, fading toward the floor.
  float along = smoothstep(0.0, 0.25, vUv.y) * (0.35 + 0.65 * vUv.y);
  float breathe = 0.85 + 0.15 * sin(uTime * uMotion * 0.4 + vPhase);
  gl_FragColor = vec4(uColor, edge * along * breathe * uStrength);
  #include <colorspace_fragment>
}
`;

/** Two quads crossed at right angles: local y runs from the floor end (-0.5) to the window (0.5). */
function makeShaftGeometry(): BufferGeometry {
  const positions = [
    -0.5, -0.5, 0, 0.5, -0.5, 0, 0.5, 0.5, 0, -0.5, 0.5, 0, 0, -0.5, -0.5, 0, -0.5, 0.5, 0, 0.5,
    0.5, 0, 0.5, -0.5,
  ];
  const uvs = [0, 0, 1, 0, 1, 1, 0, 1, 0, 0, 1, 0, 1, 1, 0, 1];
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new Float32BufferAttribute(positions, 3));
  geometry.setAttribute("uv", new Float32BufferAttribute(uvs, 2));
  geometry.setIndex([0, 1, 2, 0, 2, 3, 4, 5, 6, 4, 6, 7]);
  return geometry;
}

const UP = new Vector3(0, 1, 0);

/** The nave's light shafts. None on Super light; still with reduced motion; weaker in the evening. */
export function LightShafts() {
  const { lightShafts } = useGraphicsSettings();
  const reducedMotion = useReducedMotion();
  const near = useNearNave();
  const meshRef = useRef<InstancedMesh>(null);

  const resources = useMemo(() => {
    if (lightShafts <= 0) return null;
    return {
      geometry: makeShaftGeometry(),
      material: new ShaderMaterial({
        uniforms: {
          uColor: { value: new Color(SHAFT_COLORS.shaft) },
          uTime: { value: 0 },
          uMotion: { value: 0 },
          uStrength: { value: SHAFT_STRENGTH },
        },
        vertexShader: VERTEX,
        fragmentShader: FRAGMENT,
        blending: AdditiveBlending,
        transparent: true,
        depthWrite: false,
        side: DoubleSide,
        fog: false,
      }),
      shafts: shaftsFor(lightShafts),
    };
  }, [lightShafts]);

  // Created once per preset change, disposed when replaced or on unmount.
  useEffect(
    () => () => {
      resources?.geometry.dispose();
      resources?.material.dispose();
    },
    [resources],
  );

  useEffect(() => {
    if (resources) setUniform(resources.material, "uMotion", reducedMotion ? 0 : 1);
  }, [resources, reducedMotion]);

  useLayoutEffect(() => {
    const mesh = meshRef.current;
    if (!mesh || !resources) return;
    const matrix = new Matrix4();
    const position = new Vector3();
    const direction = new Vector3();
    const quaternion = new Quaternion();
    const scale = new Vector3();
    resources.shafts.forEach((shaft, index) => {
      direction.set(
        shaft.top.x - shaft.bottom.x,
        shaft.top.y - shaft.bottom.y,
        shaft.top.z - shaft.bottom.z,
      );
      const length = direction.length();
      position.set(
        (shaft.top.x + shaft.bottom.x) / 2,
        (shaft.top.y + shaft.bottom.y) / 2,
        (shaft.top.z + shaft.bottom.z) / 2,
      );
      quaternion.setFromUnitVectors(UP, direction.normalize());
      scale.set(shaft.width, length, shaft.width);
      mesh.setMatrixAt(index, matrix.compose(position, quaternion, scale));
    });
    mesh.count = resources.shafts.length;
    mesh.instanceMatrix.needsUpdate = true;
  }, [resources]);

  useFrame(({ clock }) => {
    if (!resources || !near) return;
    setUniform(resources.material, "uStrength", SHAFT_STRENGTH * moodRuntime.values.shaftScale);
    if (!reducedMotion) setUniform(resources.material, "uTime", clock.elapsedTime);
  });

  if (!resources) return null;
  return (
    <instancedMesh
      ref={meshRef}
      args={[resources.geometry, resources.material, resources.shafts.length]}
      frustumCulled={false}
      renderOrder={1}
      visible={near}
    />
  );
}
