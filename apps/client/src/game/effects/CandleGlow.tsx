import { useFrame } from "@react-three/fiber";
import { useEffect, useLayoutEffect, useMemo, useRef } from "react";
import {
  AdditiveBlending,
  Color,
  Matrix4,
  PlaneGeometry,
  ShaderMaterial,
  Vector2,
  type InstancedMesh,
} from "three";
import { useCandleStore } from "../../stores/candleStore";
import {
  CANDLE_FLAME_BASE_Y,
  CANDLE_FLAME_HEIGHT,
  CANDLE_GLOW_SIZE,
  CANDLE_MAX,
  candlePosition,
} from "../interactables/candleLayout";
import { moodRuntime } from "../scenes/moodRuntime";
import { CANDLE_COLORS } from "../scenes/palette";
import { CANDLE_FLAME_BRIGHTNESS } from "../scenes/sceneConstants";
import { setUniform } from "./setUniform";
import { useGraphicsSettings } from "../useGraphicsSettings";
import { useReducedMotion } from "../useReducedMotion";

// Candle flame and glow polish (Spec 36). Both are instanced billboards driven by a time uniform,
// so the flicker costs no JavaScript per candle. The instance matrices hold only the position and
// are written when a candle appears or goes out, never per frame.

const VERTEX = /* glsl */ `
uniform vec2 uSize;
uniform float uSpherical;
varying vec2 vUv;
varying float vPhase;
void main() {
  vec3 center = instanceMatrix[3].xyz;
  vPhase = fract(center.x * 7.31 + center.z * 3.17) * 6.2831;
  vUv = uv;
  vec3 right = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]);
  vec3 up = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);
  if (uSpherical < 0.5) {
    right = normalize(vec3(right.x, 0.0, right.z));
    up = vec3(0.0, 1.0, 0.0);
  }
  vec3 world = center + right * position.x * uSize.x + up * position.y * uSize.y;
  gl_Position = projectionMatrix * viewMatrix * vec4(world, 1.0);
}
`;

// Two layers in one quad: a soft outer flame and a brighter core. The flicker is a sway and a
// height change from sines of the time uniform; `uMotion` 0 freezes it.
const FLAME_FRAGMENT = /* glsl */ `
uniform vec3 uColor;
uniform vec3 uCore;
uniform float uTime;
uniform float uMotion;
uniform float uStrength;
varying vec2 vUv;
varying float vPhase;
void main() {
  float t = uTime * uMotion;
  float y = vUv.y;
  float x = (vUv.x - 0.5) * 2.0;
  x += (sin(t * 9.0 + vPhase) * 0.5 + sin(t * 13.7 + vPhase * 2.3) * 0.3) * 0.2 * y * uMotion;
  y = y / (1.0 + sin(t * 11.0 + vPhase * 1.7) * 0.08 * uMotion);
  float width = (1.0 - y) * (0.3 + 0.7 * smoothstep(0.0, 0.3, y));
  float outer = smoothstep(width, width * 0.25, abs(x)) * step(0.0, y) * step(y, 1.0);
  float inner = smoothstep(width * 0.5, width * 0.1, abs(x)) * smoothstep(0.7, 0.15, y);
  vec3 color = mix(uColor, uCore, inner) * uStrength;
  gl_FragColor = vec4(color, outer);
  #include <colorspace_fragment>
}
`;

const GLOW_FRAGMENT = /* glsl */ `
uniform vec3 uColor;
uniform float uTime;
uniform float uMotion;
uniform float uStrength;
varying vec2 vUv;
varying float vPhase;
void main() {
  float d = length(vUv - 0.5) * 2.0;
  float pulse = 1.0 + sin(uTime * uMotion * 9.0 + vPhase) * 0.1 * uMotion;
  float a = pow(max(1.0 - d, 0.0), 2.2) * 0.55 * pulse * uStrength;
  gl_FragColor = vec4(uColor, min(a, 1.0));
  #include <colorspace_fragment>
}
`;

function makeMaterial(
  fragmentShader: string,
  uniforms: ShaderMaterial["uniforms"],
): ShaderMaterial {
  return new ShaderMaterial({
    uniforms,
    vertexShader: VERTEX,
    fragmentShader,
    blending: AdditiveBlending,
    transparent: true,
    depthWrite: false,
    fog: false,
  });
}

/**
 * The flames and glows of the burning candles, from `candleStore`, as two instanced meshes (two
 * draw calls). Super light draws the still flame and no glow. Reduced motion keeps both still.
 * Both follow the lighting mood's lamp strength.
 */
export function CandleGlow() {
  const { candleGlow } = useGraphicsSettings();
  const reducedMotion = useReducedMotion();
  const motion = candleGlow && !reducedMotion;

  const flameRef = useRef<InstancedMesh>(null);
  const glowRef = useRef<InstancedMesh>(null);
  const burning = useRef(0);

  const resources = useMemo(() => {
    const flameUniforms = {
      uSize: { value: new Vector2(CANDLE_FLAME_HEIGHT * 0.9, CANDLE_FLAME_HEIGHT * 1.7) },
      uSpherical: { value: 0 },
      uColor: { value: new Color(CANDLE_COLORS.flame).multiplyScalar(CANDLE_FLAME_BRIGHTNESS) },
      uCore: { value: new Color("#FFFFFF").multiplyScalar(CANDLE_FLAME_BRIGHTNESS) },
      uTime: { value: 0 },
      uMotion: { value: 0 },
      uStrength: { value: 1 },
    };
    const glowUniforms = {
      uSize: { value: new Vector2(CANDLE_GLOW_SIZE, CANDLE_GLOW_SIZE) },
      uSpherical: { value: 1 },
      uColor: { value: new Color(CANDLE_COLORS.glow) },
      uTime: flameUniforms.uTime,
      uMotion: flameUniforms.uMotion,
      uStrength: { value: 1 },
    };
    return {
      geometry: new PlaneGeometry(1, 1),
      flameMaterial: makeMaterial(FLAME_FRAGMENT, flameUniforms),
      glowMaterial: makeMaterial(GLOW_FRAGMENT, glowUniforms),
      matrix: new Matrix4(),
    };
  }, []);

  useEffect(
    () => () => {
      resources.geometry.dispose();
      resources.flameMaterial.dispose();
      resources.glowMaterial.dispose();
    },
    [resources],
  );

  useEffect(() => {
    setUniform(resources.flameMaterial, "uMotion", motion ? 1 : 0);
  }, [resources, motion]);

  // Rebuild the instances when a candle appears or goes out. Net events only, never per frame.
  useLayoutEffect(() => {
    const rebuild = (candles: ReadonlyMap<string, unknown>) => {
      const flame = flameRef.current;
      const glow = glowRef.current;
      if (!flame || !glow) return;
      let count = 0;
      for (const slotId of candles.keys()) {
        const at = candlePosition(slotId);
        if (!at || count >= CANDLE_MAX) continue;
        resources.matrix.makeTranslation(
          at.x,
          CANDLE_FLAME_BASE_Y + CANDLE_FLAME_HEIGHT * 0.85,
          at.z,
        );
        flame.setMatrixAt(count, resources.matrix);
        glow.setMatrixAt(count, resources.matrix);
        count++;
      }
      burning.current = count;
      flame.count = count;
      glow.count = count;
      flame.instanceMatrix.needsUpdate = true;
      glow.instanceMatrix.needsUpdate = true;
    };
    rebuild(useCandleStore.getState().candles);
    return useCandleStore.subscribe((state, previous) => {
      if (state.candles !== previous.candles) rebuild(state.candles);
    });
  }, [resources]);

  useFrame(({ clock }) => {
    if (burning.current === 0) return;
    const lamp = moodRuntime.values.lampScale;
    setUniform(resources.flameMaterial, "uStrength", lamp);
    setUniform(resources.glowMaterial, "uStrength", lamp);
    if (motion) setUniform(resources.flameMaterial, "uTime", clock.elapsedTime);
  });

  return (
    <>
      <instancedMesh
        ref={flameRef}
        args={[resources.geometry, resources.flameMaterial, CANDLE_MAX]}
        count={0}
        frustumCulled={false}
        renderOrder={2}
      />
      <instancedMesh
        ref={glowRef}
        args={[resources.geometry, resources.glowMaterial, CANDLE_MAX]}
        count={0}
        frustumCulled={false}
        renderOrder={2}
        visible={candleGlow}
      />
    </>
  );
}
