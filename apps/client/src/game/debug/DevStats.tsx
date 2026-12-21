import { useFrame, useThree } from "@react-three/fiber";
import { useEffect, useRef } from "react";
import { createFrameSampler, type PerfReport } from "./frameSampler";

const REFRESH_SECONDS = 0.5;

interface ChromeMemory {
  usedJSHeapSize: number;
}

/** Chromium only; other browsers have no heap number (reported as 0). */
function heapMb(): number {
  const memory = (performance as Performance & { memory?: ChromeMemory }).memory;
  return memory ? Math.round((memory.usedJSHeapSize / 1048576) * 10) / 10 : 0;
}

declare global {
  interface Window {
    /** Dev only. `sample(30)` resolves with the Unit 5.20 measurement row after 30 s. */
    __churchPerf?: { sample: (seconds: number) => Promise<PerfReport> };
  }
}

/**
 * Dev-only FPS and renderer stats. Rendered only when `import.meta.env.DEV`,
 * so production builds drop it. Writes straight to a DOM node: no React state
 * is touched per frame.
 *
 * Also installs `window.__churchPerf.sample(seconds)`, the measurement script of Spec 37
 * (average fps, 1 percent low, draw calls and triangles including the shadow pass, GPU
 * resource counts and the JS heap), so every spot and preset is recorded the same way.
 */
export function DevStats() {
  const gl = useThree((state) => state.gl);
  const get = useThree((state) => state.get);
  const el = useRef<HTMLDivElement | null>(null);
  const frames = useRef(0);
  const elapsed = useRef(0);
  const sampler = useRef(createFrameSampler());

  useEffect(() => {
    const node = document.createElement("div");
    node.className =
      "bg-bg-hud text-text-inverse pointer-events-none absolute right-3 bottom-3 z-(--z-hud) rounded-lg px-3 py-2 font-mono text-xs whitespace-pre";
    node.setAttribute("aria-hidden", "true");
    gl.domElement.parentElement?.parentElement?.appendChild(node);
    el.current = node;
    const renderer = get().gl;
    renderer.info.autoReset = false;
    const active = sampler.current;
    window.__churchPerf = {
      sample: (seconds) =>
        new Promise((resolve) => {
          active.start();
          window.setTimeout(() => {
            const { geometries, textures } = renderer.info.memory;
            resolve(active.finish({ geometries, textures, heapMb: heapMb() }));
          }, seconds * 1000);
        }),
    };
    return () => {
      renderer.info.autoReset = true;
      delete window.__churchPerf;
      node.remove();
      el.current = null;
    };
  }, [gl, get]);

  useFrame((_, delta) => {
    frames.current += 1;
    elapsed.current += delta;
    const { calls, triangles } = gl.info.render;
    sampler.current.frame(delta, calls, triangles);
    // autoReset is off (see effect), so the counts cover every render pass of
    // the previous frame, including the effect composer's. Reset for the next.
    gl.info.reset();
    if (elapsed.current < REFRESH_SECONDS || !el.current) return;
    const fps = Math.round(frames.current / elapsed.current);
    const { geometries, textures } = gl.info.memory;
    el.current.textContent = `${fps} fps\n${calls} calls\n${triangles} tris\n${geometries} geo ${textures} tex`;
    frames.current = 0;
    elapsed.current = 0;
  });

  return null;
}
