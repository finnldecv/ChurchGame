import { useFrame, useThree } from "@react-three/fiber";
import { useEffect, useRef } from "react";

const REFRESH_SECONDS = 0.5;

/**
 * Dev-only FPS and renderer stats. Rendered only when `import.meta.env.DEV`,
 * so production builds drop it. Writes straight to a DOM node: no React state
 * is touched per frame.
 */
export function DevStats() {
  const gl = useThree((state) => state.gl);
  const get = useThree((state) => state.get);
  const el = useRef<HTMLDivElement | null>(null);
  const frames = useRef(0);
  const elapsed = useRef(0);

  useEffect(() => {
    const node = document.createElement("div");
    node.className =
      "bg-bg-hud text-text-inverse pointer-events-none absolute right-3 bottom-3 z-(--z-hud) rounded-lg px-3 py-2 font-mono text-xs whitespace-pre";
    node.setAttribute("aria-hidden", "true");
    gl.domElement.parentElement?.parentElement?.appendChild(node);
    el.current = node;
    const renderer = get().gl;
    renderer.info.autoReset = false;
    return () => {
      renderer.info.autoReset = true;
      node.remove();
      el.current = null;
    };
  }, [gl, get]);

  useFrame((_, delta) => {
    frames.current += 1;
    elapsed.current += delta;
    const { calls, triangles } = gl.info.render;
    // autoReset is off (see effect), so the counts cover every render pass of
    // the previous frame, including the effect composer's. Reset for the next.
    gl.info.reset();
    if (elapsed.current < REFRESH_SECONDS || !el.current) return;
    const fps = Math.round(frames.current / elapsed.current);
    el.current.textContent = `${fps} fps\n${calls} calls\n${triangles} tris`;
    frames.current = 0;
    elapsed.current = 0;
  });

  return null;
}
