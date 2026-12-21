import type { WebGLRenderer } from "three";
import { DRACOLoader } from "three/examples/jsm/loaders/DRACOLoader.js";
import type { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { KTX2Loader } from "three/examples/jsm/loaders/KTX2Loader.js";
import type { Texture } from "three";

// Loader setup (Spec 30). Draco and KTX2 decode with the decoders the asset pipeline copies into
// `public/assets/decoders/` (Spec 33), served from this origin. Nothing here uses a CDN: drei's
// `useGLTF` points at gstatic by default, so the app uses R3F `useLoader` with these loaders.

let dracoLoader: DRACOLoader | null = null;
let dracoPath = "";
let ktx2: { gl: WebGLRenderer; path: string; loader: KTX2Loader } | null = null;

export function getDracoLoader(path: string): DRACOLoader {
  if (!dracoLoader || dracoPath !== path) {
    dracoLoader?.dispose();
    dracoLoader = new DRACOLoader();
    dracoLoader.setDecoderPath(path);
    dracoPath = path;
  }
  return dracoLoader;
}

export function getKtx2Loader(gl: WebGLRenderer, path: string): KTX2Loader {
  if (!ktx2 || ktx2.gl !== gl || ktx2.path !== path) {
    ktx2?.loader.dispose();
    const loader = new KTX2Loader();
    loader.setTranscoderPath(path);
    loader.detectSupport(gl);
    ktx2 = { gl, path, loader };
  }
  return ktx2.loader;
}

export interface DecoderPaths {
  draco: string;
  basis: string;
}

/** The function `useLoader` runs on each new `GLTFLoader`. */
export function createLoaderExtension(
  gl: WebGLRenderer,
  paths: DecoderPaths,
): (loader: GLTFLoader) => void {
  return (loader) => {
    loader.setDRACOLoader(getDracoLoader(paths.draco));
    loader.setKTX2Loader(getKtx2Loader(gl, paths.basis));
  };
}

const lightmaps = new Map<string, Promise<Texture>>();

/** Loads one KTX2 lightmap. The promise is cached, so React's `use` gets a stable one. */
export function loadLightmap(gl: WebGLRenderer, basisPath: string, url: string): Promise<Texture> {
  let promise = lightmaps.get(url);
  if (!promise) {
    promise = getKtx2Loader(gl, basisPath).loadAsync(url);
    lightmaps.set(url, promise);
  }
  return promise;
}

/** Frees the decoders and the lightmaps (the renderer is gone or the app unmounts). */
export function disposeLoaders(): void {
  dracoLoader?.dispose();
  dracoLoader = null;
  dracoPath = "";
  ktx2?.loader.dispose();
  ktx2 = null;
  for (const promise of lightmaps.values())
    void promise.then(
      (texture) => texture.dispose(),
      () => undefined,
    );
  lightmaps.clear();
}
