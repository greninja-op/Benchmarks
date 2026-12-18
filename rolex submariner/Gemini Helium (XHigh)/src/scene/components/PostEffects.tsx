import { EffectComposer, Bloom, ToneMapping } from '@react-three/postprocessing';
import { ToneMappingMode } from 'postprocessing';

/**
 * Selective post-processing pipeline (v002):
 * Raised luminanceThreshold (1.42) guarantees ONLY Chromalight luminous inserts
 * (emissiveIntensity = 2.6 in Phase 07) bloom softly — daylight steel, gold, and
 * unlit white markers stay crisp and razor-sharp without milky glare.
 * multisampling={0} accelerates software WebGL while preserving full viewport resolution.
 */
export function PostEffects() {
  return (
    <EffectComposer multisampling={0}>
      <Bloom
        mipmapBlur
        luminanceThreshold={1.42}
        luminanceSmoothing={0.22}
        intensity={0.42}
        radius={0.52}
      />
      <ToneMapping mode={ToneMappingMode.ACES_FILMIC} />
    </EffectComposer>
  );
}
