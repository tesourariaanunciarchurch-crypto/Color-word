import { View } from 'react-native';
import type { SkinAnalysis } from '@/color-engine/analyzers/skin';
import type { HairAnalysis } from '@/color-engine/analyzers/hair';
import type { EyeAnalysis } from '@/color-engine/analyzers/eyes';
import type { CompleteAnalysis } from '@/color-engine/pipeline';
import { SEASON_LABELS_PT } from '@/color-engine/classification/seasons';
import { AppText } from '@/ui/components/AppText';
import { AxisBar } from '@/ui/components/AxisBar';
import { Card, Row } from '@/ui/components/Card';
import { labHex, Swatch, SwatchGrid } from '@/ui/components/Swatch';
import { useTheme } from '@/ui/theme/ThemeProvider';
import {
  AXIS_PT, confidencePT, DEPTH_PT, EYE_FAMILY_PT, HAIR_LEVEL_PT, REFLECT_PT, TEMPERATURE_PT,
} from './labels';

function Measured({ hex, caption }: { hex: string; caption: string }) {
  const t = useTheme();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: t.spacing.md }}>
      <Swatch hex={hex} size={52} />
      <AppText variant="caption" muted style={{ flex: 1 }}>{caption}</AppText>
    </View>
  );
}

export function SkinResult({ r }: { r: SkinAnalysis }) {
  return (
    <Card title="Pele" testID="result-skin">
      <Measured hex={labHex(r.stats.median)} caption="Cor mediana medida nas bochechas e na testa." />
      <Row label="Profundidade" value={DEPTH_PT[r.depth]} />
      <Row label="Subtom" value={TEMPERATURE_PT[r.undertone]} />
      <Row label="ITA°" value={r.ita.toFixed(1)} />
    </Card>
  );
}

export function HairResult({ r }: { r: HairAnalysis }) {
  return (
    <Card title="Cabelo" testID="result-hair">
      <Measured hex={labHex(r.stats.median)} caption="Cor mediana medida no interior do cabelo." />
      <Row label="Nível" value={`${r.level} · ${HAIR_LEVEL_PT[r.level] ?? ''}`} />
      <Row label="Reflexo" value={REFLECT_PT[r.reflect]} />
      <Row label="Temperatura" value={TEMPERATURE_PT[r.temperature]} />
    </Card>
  );
}

export function EyesResult({ r }: { r: EyeAnalysis }) {
  return (
    <Card title="Olhos" testID="result-eyes">
      <Measured hex={labHex(r.dominant)} caption="Tom predominante da íris." />
      <Row label="Cor" value={EYE_FAMILY_PT[r.family]} />
      <Row label="Temperatura" value={TEMPERATURE_PT[r.temperature]} />
    </Card>
  );
}

export function CompleteResult({ r }: { r: CompleteAnalysis }) {
  const t = useTheme();
  const { season, palette } = r;
  return (
    <View style={{ gap: t.spacing.lg }}>
      <Card testID="result-season">
        <AppText variant="caption" muted>Sua estação</AppText>
        <AppText variant="display">{SEASON_LABELS_PT[season.season]}</AppText>
        <Row label="Confiança" value={confidencePT(season.confidence)} />
        {season.alternative && (
          <AppText muted testID="season-alternative">
            Resultado de fronteira: também pode combinar com {SEASON_LABELS_PT[season.alternative]}.
          </AppText>
        )}
      </Card>
      <Card title="Suas características">
        {(['temperature', 'value', 'chroma'] as const).map((axis) => (
          <AxisBar key={axis} {...AXIS_PT[axis]} value={season.axes[axis]} />
        ))}
      </Card>
      <Card title="Cores recomendadas">
        <SwatchGrid colors={palette.recommended.map((c) => c.hex)} testID="palette-recommended" />
      </Card>
      <Card title="Neutros">
        <SwatchGrid colors={palette.neutrals.map((c) => c.hex)} />
      </Card>
      <Card title="Cores para usar com cautela">
        <SwatchGrid colors={palette.avoid.map((c) => c.hex)} size={32} />
      </Card>
      <SkinResult r={r.skin} />
      <HairResult r={r.hair} />
      <EyesResult r={r.eyes} />
    </View>
  );
}
