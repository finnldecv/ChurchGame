import { Sky } from "@react-three/drei";
import type { Sky as SkyObject } from "three-stdlib";
import { useFrame, useThree } from "@react-three/fiber";
import { useEffect, useLayoutEffect, useRef } from "react";
import {
  Mesh,
  type DirectionalLight,
  type Fog,
  type HemisphereLight,
  type Material,
  type Object3D,
} from "three";
import { FOG_NEAR_RATIO } from "../../settings/graphicsPresets";
import { LIGHTING_PARAMETERS } from "../../settings/lightingMoods";
import { MOOD_TRANSITION_SECONDS } from "../../settings/lightingMoods";
import { useGraphicsSettings, useLighting } from "../useGraphicsSettings";
import { useReducedMotion } from "../useReducedMotion";
import { LIGHT_BASE_KEY } from "../assets/applyLightmap";
import { MOOD_VALUES, blendMood, moodTarget, stepBlend } from "./moodBlend";
import { moodRuntime } from "./moodRuntime";
import {
  SHADOW_CAMERA_EXTENT,
  SHADOW_CAMERA_FAR,
  SHADOW_NORMAL_BIAS,
  SHADOW_CAMERA_NEAR,
  SUN_DIRECTION,
} from "./sceneConstants";

const MOOD_FOG_HEX = LIGHTING_PARAMETERS.day.fogColor;
const SUN_POSITION = [...SUN_DIRECTION] as [number, number, number];

/** Scratch for the lightmap walk, so the traversal callback is one function and allocates nothing. */
let lightmapScale = 1;

function rescaleLightmap(object: Object3D): void {
  if (!(object instanceof Mesh)) return;
  const material = object.material as Material | Material[];
  if (Array.isArray(material)) {
    for (const m of material) rescaleMaterial(m);
  } else {
    rescaleMaterial(material);
  }
}

function rescaleMaterial(material: Material): void {
  const base = material.userData[LIGHT_BASE_KEY] as number | undefined;
  if (base === undefined) return;
  (material as Material & { lightMapIntensity: number }).lightMapIntensity = base * lightmapScale;
}

/**
 * Sun, hemisphere light, fog, sky and the baked-light strength, moved toward the chosen mood (Spec 36).
 * The blend runs in one `useFrame` over `MOOD_TRANSITION_SECONDS` by mutating the light, fog and
 * sky objects through refs. It does not allocate and does not call a store `set`. With reduced
 * motion the change is instant. The preset decides the shadow map and the draw distance as before.
 */
export function LightingRig() {
  const { shadowMapSize, drawDistance } = useGraphicsSettings();
  const lighting = useLighting();
  const reducedMotion = useReducedMotion();
  const scene = useThree((state) => state.scene);

  const sunRef = useRef<DirectionalLight>(null);
  const hemiRef = useRef<HemisphereLight>(null);
  const fogRef = useRef<Fog>(null);
  const skyRef = useRef<SkyObject>(null);
  const targetRef = useRef(moodTarget(lighting));
  const reducedRef = useRef(reducedMotion);
  const lastLightmapScale = useRef(NaN);

  const apply = () => {
    const v = blendMood(
      MOOD_VALUES.day,
      MOOD_VALUES.evening,
      moodRuntime.blend,
      moodRuntime.values,
    );
    const sun = sunRef.current;
    if (sun) {
      sun.color.setRGB(v.sunColor[0], v.sunColor[1], v.sunColor[2]);
      sun.intensity = v.sunIntensity;
      sun.position.set(v.sunDirection[0], v.sunDirection[1], v.sunDirection[2]);
    }
    const hemi = hemiRef.current;
    if (hemi) {
      hemi.color.setRGB(v.hemisphereSky[0], v.hemisphereSky[1], v.hemisphereSky[2]);
      hemi.groundColor.setRGB(v.hemisphereGround[0], v.hemisphereGround[1], v.hemisphereGround[2]);
      hemi.intensity = v.hemisphereIntensity;
    }
    fogRef.current?.color.setRGB(v.fogColor[0], v.fogColor[1], v.fogColor[2]);
    const sky = skyRef.current;
    if (sky) {
      const uniforms = sky.material.uniforms;
      uniforms.sunPosition!.value.set(v.sunDirection[0], v.sunDirection[1], v.sunDirection[2]);
      uniforms.rayleigh!.value = v.skyRayleigh;
    }
    if (lastLightmapScale.current !== v.lightmapScale) {
      lastLightmapScale.current = v.lightmapScale;
      lightmapScale = v.lightmapScale;
      scene.traverse(rescaleLightmap);
    }
  };

  useEffect(() => {
    targetRef.current = moodTarget(lighting);
    reducedRef.current = reducedMotion;
    if (reducedMotion) {
      moodRuntime.blend = targetRef.current;
      apply();
    }
    // `apply` only reads refs and module state.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lighting, reducedMotion]);

  // First paint shows the stored mood at once. A new light or fog (preset change) gets it too.
  useLayoutEffect(() => {
    moodRuntime.blend = targetRef.current;
    apply();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [shadowMapSize, drawDistance]);

  useFrame((_, delta) => {
    const target = targetRef.current;
    if (moodRuntime.blend === target) return;
    const duration = reducedRef.current ? 0 : MOOD_TRANSITION_SECONDS;
    moodRuntime.blend = stepBlend(moodRuntime.blend, target, delta, duration);
    apply();
  });

  return (
    <>
      <fog
        ref={fogRef}
        attach="fog"
        args={[MOOD_FOG_HEX, drawDistance * FOG_NEAR_RATIO, drawDistance]}
      />
      <directionalLight
        ref={sunRef}
        // A new shadow map size needs a new light: three keeps the old map.
        key={shadowMapSize}
        position={SUN_POSITION}
        castShadow={shadowMapSize > 0}
        shadow-mapSize={[shadowMapSize, shadowMapSize]}
        shadow-camera-left={-SHADOW_CAMERA_EXTENT}
        shadow-camera-right={SHADOW_CAMERA_EXTENT}
        shadow-camera-top={SHADOW_CAMERA_EXTENT}
        shadow-camera-bottom={-SHADOW_CAMERA_EXTENT}
        shadow-camera-near={SHADOW_CAMERA_NEAR}
        shadow-camera-far={SHADOW_CAMERA_FAR}
        shadow-normalBias={SHADOW_NORMAL_BIAS}
      />
      <hemisphereLight ref={hemiRef} />
      <Sky ref={skyRef} sunPosition={SUN_POSITION} rayleigh={MOOD_VALUES.day.skyRayleigh} />
    </>
  );
}
