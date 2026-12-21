import { useFrame } from "@react-three/fiber";
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef } from "react";
import {
  AdditiveBlending,
  BoxGeometry,
  CanvasTexture,
  Color,
  ConeGeometry,
  Euler,
  Matrix4,
  MeshBasicMaterial,
  MeshStandardMaterial,
  PlaneGeometry,
  Quaternion,
  Vector3,
  type InstancedMesh,
  type PointLight,
} from "three";
import { useCandleStore } from "../../stores/candleStore";
import { useSettingsStore } from "../../stores/settingsStore";
import { CANDLE_COLORS } from "../scenes/palette";
import { CANDLE_FLAME_BRIGHTNESS } from "../scenes/sceneConstants";
import {
  CANDLE_BODY_HEIGHT,
  CANDLE_BODY_WIDTH,
  CANDLE_FLAME_BASE_Y,
  CANDLE_FLAME_HEIGHT,
  CANDLE_GLOW_SIZE,
  CANDLE_MAX,
  STAND_TOP_Y,
  candleLightIntensity,
  candleLightPosition,
  candlePosition,
  type CandlePosition,
} from "./candleLayout";

const FLICKER_SPEED = 9;
const FLICKER_AMOUNT = 0.14;

const IDENTITY_ROTATION = new Quaternion();

function makeGlowTexture(): CanvasTexture {
  const size = 64;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const context = canvas.getContext("2d");
  if (context) {
    const gradient = context.createRadialGradient(
      size / 2,
      size / 2,
      0,
      size / 2,
      size / 2,
      size / 2,
    );
    gradient.addColorStop(0, "rgba(255,255,255,0.9)");
    gradient.addColorStop(0.4, "rgba(255,255,255,0.25)");
    gradient.addColorStop(1, "rgba(255,255,255,0)");
    context.fillStyle = gradient;
    context.fillRect(0, 0, size, size);
  }
  return new CanvasTexture(canvas);
}

/**
 * The burning candles on the stand (Spec 25), from `candleStore`: instanced bodies, instanced
 * flames and, from Balanced up, instanced additive glow quads that face the camera. That is three
 * draw calls whatever the preset. Super light draws bodies and flames only, with no flicker.
 * Balanced adds the glow and a small flicker written straight into the instance matrices in one
 * `useFrame` (no allocation). Beautiful adds at most one point light above the stand, its strength
 * following the candle count (never one light per candle). Bloom is its own pass, on that preset.
 */
export function Candles() {
  const preset = useSettingsStore((state) => state.preset);
  const glowOn = preset !== "super-light";
  const flicker = glowOn;
  const lightOn = preset === "beautiful";

  const bodyRef = useRef<InstancedMesh>(null);
  const flameRef = useRef<InstancedMesh>(null);
  const glowRef = useRef<InstancedMesh>(null);
  const lightRef = useRef<PointLight>(null);
  // The candles being drawn, in instance order. Rebuilt on net events only.
  const drawn = useRef<CandlePosition[]>([]);

  const resources = useMemo(() => {
    const flameColor = new Color(CANDLE_COLORS.flame).multiplyScalar(CANDLE_FLAME_BRIGHTNESS);
    const glowTexture = makeGlowTexture();
    return {
      bodyGeometry: new BoxGeometry(CANDLE_BODY_WIDTH, CANDLE_BODY_HEIGHT, CANDLE_BODY_WIDTH),
      bodyMaterial: new MeshStandardMaterial({ color: CANDLE_COLORS.body }),
      flameGeometry: new ConeGeometry(0.03, CANDLE_FLAME_HEIGHT, 6),
      flameMaterial: new MeshBasicMaterial({ color: flameColor, toneMapped: false }),
      glowGeometry: new PlaneGeometry(CANDLE_GLOW_SIZE, CANDLE_GLOW_SIZE),
      glowTexture,
      glowMaterial: new MeshBasicMaterial({
        map: glowTexture,
        color: CANDLE_COLORS.glow,
        blending: AdditiveBlending,
        transparent: true,
        depthWrite: false,
        toneMapped: false,
      }),
      matrix: new Matrix4(),
      position: new Vector3(),
      scale: new Vector3(),
      quaternion: new Quaternion(),
      euler: new Euler(),
    };
  }, []);

  useEffect(
    () => () => {
      resources.bodyGeometry.dispose();
      resources.bodyMaterial.dispose();
      resources.flameGeometry.dispose();
      resources.flameMaterial.dispose();
      resources.glowGeometry.dispose();
      resources.glowMaterial.dispose();
      resources.glowTexture.dispose();
    },
    [resources],
  );

  /** Writes one candle's flame and glow matrices. `t` is the flicker time in seconds (0 for none). */
  const writeLight = useCallback(
    (index: number, at: CandlePosition, t: number, cameraQuaternion: Quaternion) => {
      const { matrix, position, scale } = resources;
      const wobble = flicker ? Math.sin(t * FLICKER_SPEED + at.phase) : 0;
      const wobble2 = flicker ? Math.sin(t * FLICKER_SPEED * 1.7 + at.phase * 2.3) : 0;
      const stretch = 1 + wobble * FLICKER_AMOUNT;
      position.set(
        at.x + wobble2 * 0.004,
        CANDLE_FLAME_BASE_Y + (CANDLE_FLAME_HEIGHT * stretch) / 2,
        at.z,
      );
      scale.set(1 - wobble * 0.05, stretch, 1 - wobble * 0.05);
      flameRef.current?.setMatrixAt(index, matrix.compose(position, IDENTITY_ROTATION, scale));
      if (glowOn) {
        const pulse = 1 + wobble * FLICKER_AMOUNT * 0.8;
        position.set(at.x, CANDLE_FLAME_BASE_Y + CANDLE_FLAME_HEIGHT * 0.5, at.z);
        scale.set(pulse, pulse, pulse);
        glowRef.current?.setMatrixAt(index, matrix.compose(position, cameraQuaternion, scale));
      }
    },
    [resources, flicker, glowOn],
  );

  // Rebuild the instances when a candle appears or goes out, or the preset changes.
  useLayoutEffect(() => {
    const rebuild = (candles: ReadonlyMap<string, unknown>) => {
      const list: CandlePosition[] = [];
      for (const slotId of candles.keys()) {
        const at = candlePosition(slotId);
        if (at && list.length < CANDLE_MAX) list.push(at);
      }
      drawn.current = list;
      const body = bodyRef.current;
      const flame = flameRef.current;
      const glow = glowRef.current;
      if (!body || !flame || !glow) return;
      const { matrix, position, scale } = resources;
      list.forEach((at, index) => {
        position.set(at.x, STAND_TOP_Y + CANDLE_BODY_HEIGHT / 2, at.z);
        body.setMatrixAt(index, matrix.compose(position, IDENTITY_ROTATION, scale.set(1, 1, 1)));
        writeLight(index, at, 0, IDENTITY_ROTATION);
      });
      body.count = list.length;
      flame.count = list.length;
      glow.count = glowOn ? list.length : 0;
      body.instanceMatrix.needsUpdate = true;
      flame.instanceMatrix.needsUpdate = true;
      glow.instanceMatrix.needsUpdate = true;
      const light = lightRef.current;
      if (light) light.intensity = candleLightIntensity(list.length);
    };
    rebuild(useCandleStore.getState().candles);
    return useCandleStore.subscribe((state, previous) => {
      if (state.candles !== previous.candles) rebuild(state.candles);
    });
  }, [resources, glowOn, lightOn, writeLight]);

  // The flicker and the camera-facing glow. Skipped on Super light and while nothing burns.
  useFrame(({ clock, camera }) => {
    const list = drawn.current;
    if (!flicker || list.length === 0) return;
    const t = clock.elapsedTime;
    for (let i = 0; i < list.length; i++) writeLight(i, list[i]!, t, camera.quaternion);
    if (flameRef.current) flameRef.current.instanceMatrix.needsUpdate = true;
    if (glowRef.current) glowRef.current.instanceMatrix.needsUpdate = true;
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
      <instancedMesh
        ref={flameRef}
        args={[resources.flameGeometry, resources.flameMaterial, CANDLE_MAX]}
        count={0}
        frustumCulled={false}
      />
      <instancedMesh
        ref={glowRef}
        args={[resources.glowGeometry, resources.glowMaterial, CANDLE_MAX]}
        count={0}
        frustumCulled={false}
        renderOrder={2}
        visible={glowOn}
      />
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
