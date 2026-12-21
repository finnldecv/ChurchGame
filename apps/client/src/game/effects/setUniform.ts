import type { ShaderMaterial } from "three";

/** Writes a number uniform. Allocation-free, so it is safe inside `useFrame`. */
export function setUniform(material: ShaderMaterial, name: string, value: number): void {
  const uniform = material.uniforms[name];
  if (uniform) uniform.value = value;
}
