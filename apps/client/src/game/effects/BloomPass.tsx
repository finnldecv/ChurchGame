import { Bloom, EffectComposer, ToneMapping } from "@react-three/postprocessing";
import { ToneMappingMode } from "postprocessing";

const BLOOM_INTENSITY = 0.35;
const BLOOM_LUMINANCE_THRESHOLD = 0.9;
const BLOOM_LUMINANCE_SMOOTHING = 0.25;

// Own module so `PostEffects` can load it on demand: only the Beautiful preset
// downloads this chunk. The composer replaces the default tone mapping, so it
// is applied here again to keep the look the same across presets.
export function BloomPass() {
  return (
    <EffectComposer>
      <Bloom
        intensity={BLOOM_INTENSITY}
        luminanceThreshold={BLOOM_LUMINANCE_THRESHOLD}
        luminanceSmoothing={BLOOM_LUMINANCE_SMOOTHING}
        mipmapBlur
      />
      <ToneMapping mode={ToneMappingMode.ACES_FILMIC} />
    </EffectComposer>
  );
}
