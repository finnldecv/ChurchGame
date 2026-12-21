import { useFrame } from "@react-three/fiber";
import { useEffect, useLayoutEffect, useMemo, useRef } from "react";
import {
  BoxGeometry,
  Matrix4,
  MeshStandardMaterial,
  Quaternion,
  Vector3,
  type InstancedMesh,
  type PointLight,
} from "three";
import { useCandleStore } from "../../stores/candleStore";
import { useSettingsStore } from "../../stores/settingsStore";
import { CandleGlow } from "../effects/CandleGlow";
import { moodRuntime } from "../scenes/moodRuntime";
import { CANDLE_COLORS } from "../scenes/palette";
import {
  CANDLE_BODY_HEIGHT,
  CANDLE_BODY_WIDTH,
  CANDLE_MAX,
  STAND_TOP_Y,
  candleLightIntensity,
  candleLightPosition,
  candlePosition,
} from "./candleLayout";

const IDENTITY_ROTATION = new Quaternion();
const UNIT_SCALE = new Vector3(1, 1, 1);

/**
 * The burning candles on the stand (Spec 25), from `candleStore`: instanced bodies here, and the
 * flames and glows in `CandleGlow` (Spec 36, shader-driven, two more draw calls). Beautiful adds at
 * most one point light above the stand, its strength following the candle count and the lighting
 * mood (never one light per candle). Bloom is its own pass, on that preset.
 */
export function Candles() {
  const lightOn = useSettingsStore((state) => state.preset) === "beautiful";

  const bodyRef = useRef<InstancedMesh>(null);
  const lightRef = useRef<PointLight>(null);
  const burning = useRef(0);

  const resources = useMemo(
    () => ({
      bodyGeometry: new BoxGeometry(CANDLE_BODY_WIDTH, CANDLE_BODY_HEIGHT, CANDLE_BODY_WIDTH),
      bodyMaterial: new MeshStandardMaterial({ color: CANDLE_COLORS.body }),
      matrix: new Matrix4(),
      position: new Vector3(),
    }),
    [],
  );

  useEffect(
    () => () => {
      resources.bodyGeometry.dispose();
      resources.bodyMaterial.dispose();
    },
    [resources],
  );

  // Rebuild the bodies when a candle appears or goes out.
  useLayoutEffect(() => {
    const rebuild = (candles: ReadonlyMap<string, unknown>) => {
      const body = bodyRef.current;
      if (!body) return;
      const { matrix, position } = resources;
      let count = 0;
      for (const slotId of candles.keys()) {
        const at = candlePosition(slotId);
        if (!at || count >= CANDLE_MAX) continue;
        position.set(at.x, STAND_TOP_Y + CANDLE_BODY_HEIGHT / 2, at.z);
        body.setMatrixAt(count, matrix.compose(position, IDENTITY_ROTATION, UNIT_SCALE));
        count++;
      }
      burning.current = count;
      body.count = count;
      body.instanceMatrix.needsUpdate = true;
    };
    rebuild(useCandleStore.getState().candles);
    return useCandleStore.subscribe((state, previous) => {
      if (state.candles !== previous.candles) rebuild(state.candles);
    });
  }, [resources, lightOn]);

  // The one point light follows the candle count and the mood (stronger in the evening).
  useFrame(() => {
    const light = lightRef.current;
    if (light) {
      light.intensity = candleLightIntensity(burning.current) * moodRuntime.values.lampScale;
    }
  });

  const light = candleLightPosition();

  return (
    <>
      <instancedMesh
        ref={bodyRef}
        args={[resources.bodyGeometry, resources.bodyMaterial, CANDLE_MAX]}
        count={0}
        frustumCulled={false}
      />
      <CandleGlow />
      {lightOn && (
        <pointLight
          ref={lightRef}
          position={[light.x, light.y, light.z]}
          color={CANDLE_COLORS.glow}
          intensity={0}
          distance={6}
          decay={2}
        />
      )}
    </>
  );
}
