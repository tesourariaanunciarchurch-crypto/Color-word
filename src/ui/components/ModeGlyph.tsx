import { StyleSheet, View } from 'react-native';
import type { AnalysisMode } from '@/color-engine/pipeline';

/** Marca visual de cada modalidade: amostras de cor sobrepostas (sem dependência de ícones). */
const SWATCHES: Record<AnalysisMode, string[]> = {
  skin: ['#F2C9A8', '#D9A07A', '#A86B4C'],
  hair: ['#E6C27A', '#8B5A2B', '#2E211B'],
  eyes: ['#6C8FB3', '#6F8B4E', '#5A3A24'],
  complete: ['#E7B49A', '#7B4A2F', '#6C8FB3'],
};

export function ModeGlyph({ mode, size = 52 }: { mode: AnalysisMode; size?: number }) {
  const d = size * 0.56;
  return (
    <View style={{ width: size, height: size }} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      {SWATCHES[mode].map((c, i) => (
        <View
          key={c}
          style={[
            styles.dot,
            {
              width: d,
              height: d,
              borderRadius: d / 2,
              backgroundColor: c,
              left: i === 1 ? size - d : i === 2 ? (size - d) / 2 : 0,
              top: i === 2 ? size - d : 0,
            },
          ]}
        />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({ dot: { position: 'absolute', borderWidth: 2, borderColor: 'rgba(255,255,255,0.85)' } });
