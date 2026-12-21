import { useLoader, useThree } from "@react-three/fiber";
import { Suspense, use, useEffect, useLayoutEffect, useMemo, type ReactNode } from "react";
import type { AnimationClip, Group, WebGLRenderer } from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import type { AssetEntry } from "@church/shared";
import { useAssetStore } from "../../stores/assetStore";
import { applyLightmap, removeLightmap } from "./applyLightmap";
import { warnOnce } from "./assetManifest";
import { createLoaderExtension, loadLightmap, type DecoderPaths } from "./loaders";
import { ModelBoundary } from "./ModelBoundary";
import { prepareModel } from "./prepareModel";
import { slotMode } from "./slotMode";

export interface SlotModel {
  /** The cached scene. Shared: never modify it beyond flags, never dispose it. */
  scene: Group;
  /** The clips of the file (empty for a static model). Shared, like the scene. */
  animations: AnimationClip[];
  entry: AssetEntry;
}

interface ModelSlotProps {
  /** Manifest name, for example `area-nave`. */
  name: string;
  /** Drawn while the model is not there (missing, waiting, loading, failed). */
  fallback: ReactNode;
  children: (model: SlotModel) => ReactNode;
}

/**
 * One asset on screen. It draws `fallback` (the grey-box) until the model is loaded, and for good
 * if the manifest has no entry or the file fails: the game never breaks on an asset.
 */
export function ModelSlot({ name, fallback, children }: ModelSlotProps) {
  const manifest = useAssetStore((state) => state.manifest);
  const released = useAssetStore((state) => state.released);
  const mode = slotMode(manifest, name, released);

  useEffect(() => {
    if (mode !== "missing") return;
    // A manifest that exists but lacks this asset: not delivered yet. Settle so the first screen never waits for it.
    if (manifest && Object.keys(manifest.assets).length > 0) {
      warnOnce(`missing:${name}`, `${name} is not in the asset manifest, using the grey-box`);
    }
    useAssetStore.getState().markSettled(name, "fallback");
  }, [mode, manifest, name]);

  if (mode !== "model" || !manifest) return fallback;
  const entry = manifest.assets[name];
  if (!entry) return fallback;

  return (
    <ModelBoundary
      key={entry.url}
      name={name}
      fallback={fallback}
      onFail={() => useAssetStore.getState().markSettled(name, "fallback")}
    >
      <Suspense fallback={fallback}>
        <LoadedModel name={name} entry={entry} decoders={manifest.decoders}>
          {children}
        </LoadedModel>
      </Suspense>
    </ModelBoundary>
  );
}

interface LoadedModelProps {
  name: string;
  entry: AssetEntry;
  decoders: DecoderPaths;
  children: (model: SlotModel) => ReactNode;
}

function LoadedModel({ name, entry, decoders, children }: LoadedModelProps) {
  const gl = useThree((state) => state.gl);
  const extension = useMemo(
    () => createLoaderExtension(gl, decoders),
    [gl, decoders.draco, decoders.basis], // eslint-disable-line react-hooks/exhaustive-deps
  );
  const gltf = useLoader(GLTFLoader, entry.url, extension);
  const scene = useMemo(() => prepareModel(gltf.scene) as Group, [gltf.scene]);

  useEffect(() => {
    useAssetStore.getState().markSettled(name, "loaded");
  }, [name]);

  return (
    <>
      {entry.lightmap && (
        <ModelBoundary name={`${name} lightmap`} fallback={null}>
          <Lightmap
            root={scene}
            gl={gl}
            basisPath={decoders.basis}
            url={entry.lightmap.url}
            intensity={entry.lightmap.intensity}
            name={name}
          />
        </ModelBoundary>
      )}
      {children({ scene, animations: gltf.animations, entry })}
    </>
  );
}

interface LightmapProps {
  root: Group;
  gl: WebGLRenderer;
  basisPath: string;
  url: string;
  intensity: number;
  name: string;
}

/** Suspends until the KTX2 lightmap is ready, then bakes it onto the model's materials. */
function Lightmap({ root, gl, basisPath, url, intensity, name }: LightmapProps) {
  const texture = use(loadLightmap(gl, basisPath, url));
  useLayoutEffect(() => {
    const result = applyLightmap(root, texture, intensity);
    if (result.skipped.length > 0) {
      warnOnce(
        `lightmap-uv:${name}`,
        `${name}: ${result.skipped.length} mesh(es) have no second UV set (uv1) and stay unlit: ${result.skipped.slice(0, 5).join(", ")}`,
      );
    }
    return () => removeLightmap(root, texture);
  }, [root, texture, intensity, name]);
  return null;
}
