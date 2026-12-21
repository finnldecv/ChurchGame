import { useFrame, useThree } from "@react-three/fiber";
import { useEffect, useMemo } from "react";
import {
  AdditiveBlending,
  BufferGeometry,
  Color,
  Float32BufferAttribute,
  ShaderMaterial,
} from "three";
import { moodRuntime } from "../scenes/moodRuntime";
import { SHAFT_COLORS } from "../scenes/palette";
import { setUniform } from "./setUniform";
import { useGraphicsSettings } from "../useGraphicsSettings";
import { useReducedMotion } from "../useReducedMotion";
import { DUST_CEILING, dustPositions, seededRandom, shaftsFor } from "./shaftLayout";
import { useNearNave } from "./useNearNave";

// Dust motes drifting in the nave's light shafts (Spec 36): one `Points` object, one draw call.
// Every mote moves in the vertex shader from the time uniform, so the CPU does nothing per mote.

const DUST_STRENGTH = 0.55;
/** Mote size in world meters before distance scaling. */
const MOTE_SIZE = 0.035;

const VERTEX = /* glsl */ `
attribute float aPhase;
uniform float uTime;
uniform float uMotion;
uniform float uScale;
uniform float uCeiling;
varying float vAlpha;
void main() {
  float t = uTime * uMotion;
  vec3 p = position;
  p.x += sin(t * 0.35 + aPhase * 6.2831) * 0.25;
  p.z += cos(t * 0.27 + aPhase * 4.1) * 0.25;
  // Sink slowly and wrap at the floor; the fade at both ends hides the wrap.
  p.y = mod(p.y - t * 0.05 * (0.5 + aPhase), uCeiling);
  vAlpha = sin(3.14159 * p.y / uCeiling) * (0.6 + 0.4 * sin(t * 1.3 + aPhase * 9.0));
  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  gl_Position = projectionMatrix * mv;
  gl_PointSize = max(uScale * ${MOTE_SIZE.toFixed(3)} / max(-mv.z, 0.1), 1.0);
}
`;

const FRAGMENT = /* glsl */ `
uniform vec3 uColor;
uniform float uStrength;
varying float vAlpha;
void main() {
  float d = length(gl_PointCoord - 0.5) * 2.0;
  float a = smoothstep(1.0, 0.2, d) * vAlpha * uStrength;
  gl_FragColor = vec4(uColor, a);
  #include <colorspace_fragment>
}
`;

/** The nave's dust. None on Super light, still with reduced motion, fewer to see in the evening. */
export function DustMotes() {
  const { dustMotes, lightShafts } = useGraphicsSettings();
  const reducedMotion = useReducedMotion();
  const near = useNearNave();
  const gl = useThree((state) => state.gl);
  const height = useThree((state) => state.size.height);

  const resources = useMemo(() => {
    if (dustMotes <= 0 || lightShafts <= 0) return null;
    const positions = dustPositions(dustMotes, shaftsFor(lightShafts));
    const random = seededRandom(11);
    const phases = new Float32Array(dustMotes);
    for (let i = 0; i < dustMotes; i++) phases[i] = random();
    const geometry = new BufferGeometry();
    geometry.setAttribute("position", new Float32BufferAttribute(positions, 3));
    geometry.setAttribute("aPhase", new Float32BufferAttribute(phases, 1));
    const material = new ShaderMaterial({
      uniforms: {
        uColor: { value: new Color(SHAFT_COLORS.dust) },
        uTime: { value: 0 },
        uMotion: { value: 0 },
        uScale: { value: 400 },
        uCeiling: { value: DUST_CEILING },
        uStrength: { value: DUST_STRENGTH },
      },
      vertexShader: VERTEX,
      fragmentShader: FRAGMENT,
      blending: AdditiveBlending,
      transparent: true,
      depthWrite: false,
      fog: false,
    });
    return { geometry, material };
  }, [dustMotes, lightShafts]);

  useEffect(
    () => () => {
      resources?.geometry.dispose();
      resources?.material.dispose();
    },
    [resources],
  );

  useEffect(() => {
    if (!resources) return;
    setUniform(resources.material, "uMotion", reducedMotion ? 0 : 1);
    // Point size follows the drawing buffer, so a phone and a desktop see the same mote.
    setUniform(resources.material, "uScale", height * gl.getPixelRatio() * 0.5);
  }, [resources, reducedMotion, height, gl]);

  useFrame(({ clock }) => {
    if (!resources || !near) return;
    setUniform(
      resources.material,
      "uStrength",
      DUST_STRENGTH * Math.min(1, moodRuntime.values.shaftScale),
    );
    if (!reducedMotion) setUniform(resources.material, "uTime", clock.elapsedTime);
  });

  if (!resources) return null;
  return (
    <points
      args={[resources.geometry, resources.material]}
      frustumCulled={false}
      renderOrder={1}
      visible={near}
    />
  );
}
