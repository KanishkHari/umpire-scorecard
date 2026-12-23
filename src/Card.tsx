import { Pressable, ScrollView, Text, View } from 'react-native';
import {
  batting, bowling, extrasText, formatTime, minutesSincePrevious, overBalls, overTotals, wickets,
  type Innings,
} from './scoring';
import { Button, Choice, makeStyles, Field, Stamp } from './ui';

type Props = {
  inn: Innings;
  onChange: (changes: Partial<Innings>, key?: string) => void;
  onLimits: () => void;
  onOver: (index: number) => void;
  onName: (list: 'batters' | 'bowlers', index: number) => void;
  onDetails: () => void;
  onShare: () => void;
};

const breakReasons = ['Drinks', 'Rain', 'Bad light', 'Injury'].map((r) => ({ value: r, label: r }));

/** The full scorecard. Everything on it can be tapped to correct it. */
export function Card({ inn, onChange, onLimits, onOver, onName, onDetails, onShare }: Props) {
  const { s, colors } = useStyles();
  const totals = overTotals(inn);
  const fell = wickets(inn);
  const bowlers = inn.bowlers.map((name, index) => ({ name, index, ...bowling(inn, index) })).filter((b) => b.overs.length > 0);
  const penalties = inn.penaltyBefore + inn.penaltyAfter;

  return (
    <ScrollView automaticallyAdjustKeyboardInsets keyboardShouldPersistTaps="handled" contentContainerStyle={s.page}>
      <View style={s.row}>
        <Button grow kind="plain" label="Match details" onPress={onDetails} />
        <Button grow kind="plain" label="Share" onPress={onShare} />
      </View>

      <View style={s.section}>
        <Stamp label="Start" value={inn.start} onChange={(start) => onChange({ start }, 'start')} />
        <Stamp label="Finish" value={inn.finish} onChange={(finish) => onChange({ finish }, 'finish')} />
        {inn.breaks.map((b, i) => {
          const set = (change: Partial<typeof b>, key: string) =>
            onChange({ breaks: inn.breaks.map((x, j) => (j === i ? { ...x, ...change } : x)) }, `${key}${i}`);
          return (
            <View key={i} style={s.breakRow}>
              <Text accessibilityRole="header" style={s.strong}>Break {i + 1}{b.reason?.trim() ? `: ${b.reason.trim()}` : ''}</Text>
              <Choice label={`Break ${i + 1} reason`} options={breakReasons} value={b.reason ?? null} onChange={(reason) => set({ reason }, 'breakReason')} />
              <Field label="Or type a reason" value={b.reason ?? ''} onChangeText={(reason) => set({ reason }, 'breakReason')} returnKeyType="done" />
              <Stamp label={`Break ${i + 1} start`} value={b.start} onChange={(start) => set({ start }, 'breakStart')} />
              <Stamp label={`Break ${i + 1} end`} value={b.end} onChange={(end) => set({ end }, 'breakEnd')} />
              <Button kind="danger" label={`Remove break ${i + 1}`} onPress={() => onChange({ breaks: inn.breaks.filter((_, j) => j !== i) })} />
            </View>
          );
        })}
        <Button kind="plain" label="Start a break" onPress={() => onChange({ breaks: [...inn.breaks, { start: Date.now(), end: null }] })} />
      </View>

      <View style={[s.row, { justifyContent: 'space-between' }]}>
        <Text accessibilityRole="header" style={s.h2}>Score after each over</Text>
        <Button kind="plain" label="Change overs" onPress={onLimits} />
      </View>
      <View style={s.grid}>
        {Array.from({ length: inn.maxOvers }, (_, i) => {
          const o = inn.overs[i];
          const name = o?.bowler == null ? '' : `, ${inn.bowlers[o.bowler]}`;
          return (
            <Pressable
              key={i}
              disabled={!o}
              accessibilityRole={o ? 'button' : undefined}
              accessibilityLabel={o ? `Over ${i + 1}: score ${totals[i]}${name}. Edit` : `Over ${i + 1}: not bowled`}
              onPress={() => onOver(i)}
              style={s.cell}
            >
              <Text style={s.small}>{i + 1}{o && !o.done ? ` (${overBalls(o)}b)` : ''}</Text>
              <Text style={[s.cellText, o && !o.done && { color: colors.muted }]}>{o ? totals[i] : ''}</Text>
            </Pressable>
          );
        })}
      </View>

      <Text accessibilityRole="header" style={s.h2}>Batting</Text>
      <View style={s.section}>
        {inn.batters.length === 0 && <Text style={s.body}>Batters appear here once they are in.</Text>}
        {inn.batters.map((name, i) => {
          const b = batting(inn, i);
          return (
            <Pressable key={i} accessibilityRole="button" accessibilityHint="Edits the name" onPress={() => onName('batters', i)} style={s.item}>
              <View style={{ flex: 1 }}>
                <Text style={s.strong}>{name}</Text>
                <Text style={s.small}>{b.status}</Text>
              </View>
              <Text style={s.body}>{b.runs} ({b.balls})</Text>
            </Pressable>
          );
        })}
        <Text style={s.body}>Extras: {extrasText(inn)}</Text>
        {penalties > 0 && (
          <Button kind="danger" label={`Remove ${penalties} penalty runs won in the field`} onPress={() => onChange({ penaltyBefore: 0, penaltyAfter: 0 })} />
        )}
      </View>

      <Text accessibilityRole="header" style={s.h2}>Bowlers used: {bowlers.length}</Text>
      <View style={s.section}>
        {bowlers.length === 0 && <Text style={s.body}>Bowlers appear here once they bowl.</Text>}
        {bowlers.map((b) => (
          <View key={b.index} style={s.bowler}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`${b.name}, ${b.text} overs, ${b.maidens} maidens, ${b.runs} runs, ${b.wickets} wickets. Edit name`}
              onPress={() => onName('bowlers', b.index)}
              style={s.bowlerName}
            >
              <Text numberOfLines={2} style={s.strong}>{b.name}</Text>
              <Text style={s.small}>{b.text}-{b.maidens}-{b.runs}-{b.wickets}</Text>
              <Text style={[s.small, b.overs.length > inn.maxPerBowler && { color: colors.danger }]}>{b.overs.length} of {inn.maxPerBowler} overs</Text>
            </Pressable>
            <View style={s.boxes}>
              {Array.from({ length: Math.max(inn.maxPerBowler, b.overs.length) }, (_, i) => {
                const o = b.overs[i];
                return (
                  <View key={i} accessible={!!o} accessibilityLabel={o && `Over ${o.over}: ${o.runs} runs`} style={[s.box, i >= inn.maxPerBowler && { borderColor: colors.danger }]}>
                    <Text style={s.small}>{o ? `Ov ${o.over}` : ''}</Text>
                    <Text style={s.strong}>{o?.runs ?? ''}</Text>
                  </View>
                );
              })}
            </View>
          </View>
        ))}
      </View>

      <Text accessibilityRole="header" style={s.h2}>Fall of wickets</Text>
      <View style={s.section}>
        {fell.length === 0 && <Text style={s.body}>No wickets yet.</Text>}
        {fell.map((w, i) => {
          const gap = minutesSincePrevious(inn, i);
          return (
            <Pressable key={i} accessibilityRole="button" accessibilityHint="Opens the over" onPress={() => onOver(Math.min(w.over, inn.overs.length - 1))} style={s.item}>
              <View style={{ flex: 1 }}>
                <Text style={s.strong}>{i + 1} – {w.score}{w.out === null ? '' : `  ${inn.batters[w.out]}`}</Text>
                <Text style={s.small}>{w.over}.{w.ball} ov{w.how === 'unknown' ? '' : `, ${w.how}`}</Text>
              </View>
              <View style={{ alignItems: 'flex-end' }}>
                <Text style={s.body}>{formatTime(w.time)}</Text>
                {gap !== null && <Text style={s.small}>{gap} min after {i ? `wicket ${i}` : 'start'}</Text>}
              </View>
            </Pressable>
          );
        })}
      </View>
    </ScrollView>
  );
}

const useStyles = makeStyles((colors) => ({
  page: { padding: 12, gap: 12 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  section: { gap: 8, padding: 12, borderRadius: 12, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.card },
  h2: { fontSize: 19, fontWeight: '700', color: colors.ink, flexShrink: 1 },
  body: { fontSize: 16, color: colors.ink },
  strong: { fontSize: 17, fontWeight: '700', color: colors.ink },
  small: { fontSize: 13, color: colors.muted },
  breakRow: { gap: 8, paddingVertical: 8, borderTopWidth: 1, borderColor: colors.line },
  grid: { flexDirection: 'row', flexWrap: 'wrap', borderTopWidth: 1, borderLeftWidth: 1, borderColor: colors.line, backgroundColor: colors.card },
  cell: { width: '20%', minHeight: 56, padding: 5, borderRightWidth: 1, borderBottomWidth: 1, borderColor: colors.line },
  cellText: { fontSize: 20, fontWeight: '700', textAlign: 'center', color: colors.ink },
  item: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 48 },
  bowler: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  bowlerName: { width: 104, minHeight: 48, justifyContent: 'center' },
  boxes: { flex: 1, flexDirection: 'row', flexWrap: 'wrap', gap: 4 },
  box: { width: 50, minHeight: 48, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderRadius: 6, borderColor: colors.line },
}));
