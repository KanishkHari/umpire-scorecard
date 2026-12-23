import * as Haptics from 'expo-haptics';
import { useState } from 'react';
import { Alert, Pressable, ScrollView, Text, View } from 'react-native';
import {
  addBall, availableBatters, ballLabel, batting, bowlerWarnings, bowling, describeBall, endOver, inningsOver, isFreeHit,
  overBalls, setBatter, setBowler, suggestedBowler, swapEnds,
  type Ball, type BallKind, type Innings, type Match,
} from './scoring';
import { Button, makeStyles, Field, Warnings } from './ui';

type Extra = 'wide' | 'noball' | 'bye' | 'legbye';
type Props = {
  match: Match;
  inn: Innings;
  /** The other innings, whose players are this one's bowlers and batters with the sides reversed. */
  other: Innings;
  canUndo: boolean;
  onUndo: () => void;
  onChange: (inn: Innings) => void;
  onOut: () => void;
  onMore: () => void;
  onBall: (index: number) => void;
};

/** Each kind of press feels different, so the umpire can tell them apart without looking. */
const feel = {
  ball: () => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy),
  choice: () => Haptics.selectionAsync(),
  out: () => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error),
  overEnded: () => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success),
  undo: () => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning),
};

const extraNames: Record<Extra, string> = { wide: 'Wide', noball: 'No ball', bye: 'Byes', legbye: 'Leg byes' };

export function ScorePad({ match, inn, other, canUndo, onUndo, onChange, onOut, onMore, onBall }: Props) {
  const { s, colors } = useStyles();
  const [extra, setExtra] = useState<Extra | null>(null);
  const [noBallFrom, setNoBallFrom] = useState<BallKind>('bat');

  const last = inn.overs.at(-1);
  const over = last && !last.done ? last : undefined;
  const finished = inningsOver(inn);
  const needsBatter = !finished && (inn.striker === null || inn.nonStriker === null);
  const needsBowler = !finished && !needsBatter && (!over || over.bowler === null);
  const bowled = over ? overBalls(over) : 0;
  const bowler = over?.bowler ?? null;

  const record = (kind: BallKind, runs: number, noBall?: boolean) => {
    const ball: Ball = { kind: runs || kind === 'wide' ? kind : 'bat', runs, noBall, bowler, batter: inn.striker };
    feel.ball();
    onChange(addBall(inn, ball));
    setExtra(null);
  };
  const choose = (next: Extra) => {
    feel.choice();
    setNoBallFrom('bat');
    setExtra(next);
  };
  const end = () => {
    feel.overEnded();
    onChange(endOver(inn));
  };
  const finishOver = () => {
    if (bowled >= 6) return end();
    Alert.alert('End the over early?', `Only ${bowled} of 6 balls have been bowled. It will still count as an over.`, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'End over', onPress: end },
    ]);
  };

  return (
    <View style={{ flex: 1 }}>
      <ScrollView automaticallyAdjustKeyboardInsets keyboardShouldPersistTaps="handled" contentContainerStyle={s.page}>
        <View style={s.panel}>
          <Batter inn={inn} index={inn.striker} facing />
          <Batter inn={inn} index={inn.nonStriker} />
          <View style={s.line}>
            <Text numberOfLines={1} style={[s.name, { flex: 1 }]}>{bowler === null ? 'No bowler' : inn.bowlers[bowler]}</Text>
            {bowler !== null && <Figures inn={inn} bowler={bowler} />}
          </View>
        </View>

        {over && (
          <View style={s.strip}>
            <Text style={s.small}>Over {inn.overs.length}</Text>
            {over.balls.map((b, i) => (
              <Pressable
                key={i}
                accessibilityRole="button"
                accessibilityLabel={`Ball ${i + 1}: ${describeBall(b)}. Edit`}
                hitSlop={4}
                onPress={() => onBall(i)}
                style={[s.ball, b.wicket ? s.ballWicket : (b.kind !== 'bat' || b.noBall) && s.ballExtra]}
              >
                <Text style={[s.ballText, b.wicket && { color: colors.onFill }]}>{ballLabel(b)}</Text>
              </Pressable>
            ))}
          </View>
        )}

        {finished && <Text style={s.notice}>{finished}. Record the finish time on the Card tab.</Text>}
        {needsBatter && (
          <Picker
            key={`batter${inn.batters.length}${inn.striker}`}
            title={inn.batters.length < 2 ? (inn.striker === null ? 'Who faces first?' : 'Who is at the other end?') : 'Next batter'}
            names={inn.batters}
            options={availableBatters(inn)}
            known={other.bowlers}
            placeholder={`Batter ${inn.batters.length + 1}`}
            onPick={(batters, i) => onChange(setBatter({ ...inn, batters }, i))}
          />
        )}
        {needsBowler && (
          <Picker
            key={`bowler${inn.overs.length}`}
            title={over ? 'Who finishes this over?' : `Who bowls over ${inn.overs.length + 1}?`}
            names={inn.bowlers}
            options={inn.bowlers.map((_, i) => i)}
            known={other.batters}
            placeholder={`Bowler ${inn.bowlers.length + 1}`}
            suggested={suggestedBowler(inn)}
            detail={(i) => `${bowling(inn, i).overs.length}/${inn.maxPerBowler}`}
            warnings={(i) => bowlerWarnings(inn, i)}
            onPick={(bowlers, i) => onChange(setBowler({ ...inn, bowlers }, i))}
          />
        )}

        {over && !finished && !needsBatter && !needsBowler && (
          <>
            {extra ? (
              <>
                <Text style={s.message}>
                  {extraNames[extra]}: {extra === 'wide' || extra === 'noball' ? 'any runs as well?' : 'how many?'}
                </Text>
                {extra === 'noball' && (
                  <View style={s.keys}>
                    {([['bat', 'Off the bat'], ['bye', 'Byes'], ['legbye', 'Leg byes']] as const).map(([kind, label]) => (
                      <Key key={kind} label={label} selected={noBallFrom === kind} wide onPress={() => { feel.choice(); setNoBallFrom(kind); }} />
                    ))}
                  </View>
                )}
                <View style={s.keys}>
                  {(extra === 'wide' || extra === 'noball' ? [0, 1, 2, 3, 4, 5, 6] : [1, 2, 3, 4, 5, 6]).map((n) => (
                    <Key
                      key={n}
                      label={extra === 'wide' || extra === 'noball' ? (n ? `+${n}` : 'None') : String(n)}
                      onPress={() => (extra === 'noball' ? record(noBallFrom, n, true) : record(extra, n))}
                    />
                  ))}
                  <Key label="Back" onPress={() => { feel.choice(); setExtra(null); }} />
                </View>
              </>
            ) : (
              <>
                <View style={s.status}>
                  {isFreeHit(match, inn) && <Text accessibilityRole="alert" style={s.freeHit}>FREE HIT</Text>}
                  <Text style={s.message}>
                    {bowled < 6 ? `${6 - bowled} ${bowled === 5 ? 'ball' : 'balls'} left` : bowled === 6 ? 'Six balls bowled' : `${bowled} balls bowled: one too many?`}
                  </Text>
                </View>
                <View style={s.keys}>
                  <Key label="•" spoken="Dot ball" onPress={() => record('bat', 0)} />
                  {[1, 2, 3, 4, 5, 6].map((n) => (
                    <Key key={n} label={String(n)} spoken={`${n} ${n === 1 ? 'run' : 'runs'}`} onPress={() => record('bat', n)} />
                  ))}
                  <Key label="Out" danger onPress={() => { feel.out(); onOut(); }} />
                  {(Object.keys(extraNames) as Extra[]).map((e) => (
                    <Key key={e} label={extraNames[e]} small onPress={() => choose(e)} />
                  ))}
                </View>
              </>
            )}
          </>
        )}
      </ScrollView>

      <View style={s.actions}>
        <Button grow kind="plain" label="Undo" disabled={!canUndo} onPress={() => { feel.undo(); onUndo(); }} />
        <Button grow kind="plain" label="Swap" disabled={inn.batters.length === 0} onPress={() => { feel.choice(); onChange(swapEnds(inn)); }} />
        <Button grow kind="plain" label="More" disabled={!last} onPress={onMore} />
        <Button grow kind={bowled >= 6 ? 'primary' : 'plain'} label="End over" disabled={!over} onPress={finishOver} />
      </View>
    </View>
  );
}

function Batter({ inn, index, facing }: { inn: Innings; index: number | null; facing?: boolean }) {
  const { s, colors } = useStyles();
  const stats = index === null ? null : batting(inn, index);
  return (
    <View accessible accessibilityLabel={index === null || !stats ? 'No batter' : `${inn.batters[index]}, ${stats.runs} from ${stats.balls} balls${facing ? ', facing' : ''}`} style={s.line}>
      <Text style={[s.name, { width: 18, color: colors.accent }]}>{facing ? '▸' : ''}</Text>
      <Text numberOfLines={1} style={[s.name, { flex: 1 }]}>{index === null ? 'No batter' : inn.batters[index]}</Text>
      {stats && <Text style={s.figures}>{stats.runs} ({stats.balls})</Text>}
    </View>
  );
}

function Figures({ inn, bowler }: { inn: Innings; bowler: number }) {
  const { s } = useStyles();
  const f = bowling(inn, bowler);
  return (
    <Text accessibilityLabel={`${f.text} overs, ${f.maidens} maidens, ${f.runs} runs, ${f.wickets} wickets`} style={s.figures}>
      {f.text}-{f.maidens}-{f.runs}-{f.wickets}
    </Text>
  );
}

type KeyProps = { label: string; spoken?: string; onPress: () => void; small?: boolean; wide?: boolean; danger?: boolean; selected?: boolean };

function Key({ label, spoken, onPress, small, wide, danger, selected }: KeyProps) {
  const { s, colors } = useStyles();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={spoken ?? label}
      accessibilityState={selected === undefined ? undefined : { selected }}
      onPress={onPress}
      style={({ pressed }) => [s.key, wide && { width: '32%', height: 48 }, selected && s.keyOn, danger && s.keyOut, pressed && { opacity: 0.45 }]}
    >
      <Text numberOfLines={1} adjustsFontSizeToFit style={[s.keyText, (small || wide) && { fontSize: 16 }, (danger || selected) && { color: colors.onFill }]}>{label}</Text>
    </Pressable>
  );
}

type PickerProps = {
  title: string;
  names: string[];
  options: number[];
  /** Names already used for this side in the other innings. */
  known: string[];
  placeholder: string;
  suggested?: number | null;
  detail?: (index: number) => string;
  warnings?: (index: number) => string[];
  onPick: (names: string[], index: number) => void;
};

/** Picks someone already on the list, or adds them. Anyone with a warning needs a second tap. */
function Picker({ title, names, options, known, placeholder, suggested, detail, warnings, onPick }: PickerProps) {
  const { s } = useStyles();
  const [name, setName] = useState('');
  const [checking, setChecking] = useState<number | null>(null);
  const pick = (i: number) => (warnings?.(i).length ? setChecking(i) : onPick(names, i));
  const add = (text: string) => {
    const clean = text.trim() || placeholder;
    const existing = names.findIndex((n) => n.toLowerCase() === clean.toLowerCase());
    if (options.includes(existing)) pick(existing);
    else onPick([...names, clean], names.length);
  };
  const fresh = known.filter((n) => !names.includes(n) && !/^(Batter|Bowler) \d+$/.test(n));
  return (
    <View style={s.picker}>
      <Text accessibilityRole="header" style={s.pickerTitle}>{title}</Text>
      <View style={s.wrap}>
        {options.map((i) => (
          <Button key={i} kind={i === suggested || i === checking ? 'primary' : 'plain'} label={detail ? `${names[i]} ${detail(i)}` : names[i]} onPress={() => pick(i)} />
        ))}
        {fresh.map((n) => <Button key={n} kind="plain" label={n} onPress={() => add(n)} />)}
      </View>
      {checking !== null && (
        <>
          <Warnings items={warnings?.(checking) ?? []} />
          <Button label={`Choose ${names[checking]} anyway`} onPress={() => onPick(names, checking)} />
        </>
      )}
      <View style={s.addRow}>
        <View style={{ flex: 1 }}>
          <Field label="New name or number" placeholder={placeholder} value={name} onChangeText={setName} autoCapitalize="words" autoCorrect={false} returnKeyType="done" onSubmitEditing={(e) => add(e.nativeEvent.text)} />
        </View>
        <Button label="Add" onPress={() => add(name)} />
      </View>
    </View>
  );
}

const useStyles = makeStyles((colors) => ({
  page: { padding: 12, gap: 10 },
  panel: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 12, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.card },
  line: { flexDirection: 'row', alignItems: 'center', minHeight: 32 },
  name: { fontSize: 17, fontWeight: '600', color: colors.ink },
  figures: { fontSize: 17, color: colors.ink, fontVariant: ['tabular-nums'] },
  small: { fontSize: 14, color: colors.muted },
  strip: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 6, minHeight: 40 },
  ball: { minWidth: 38, height: 38, paddingHorizontal: 6, borderRadius: 19, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.card, alignItems: 'center', justifyContent: 'center' },
  ballExtra: { backgroundColor: colors.extra },
  ballWicket: { backgroundColor: colors.danger, borderColor: colors.danger },
  ballText: { fontSize: 15, fontWeight: '700', color: colors.ink },
  message: { fontSize: 16, color: colors.ink },
  notice: { fontSize: 17, fontWeight: '600', color: colors.accent },
  status: { flexDirection: 'row', alignItems: 'center', gap: 10, height: 34 }, // fixed, so the pad never moves
  freeHit: { fontSize: 18, fontWeight: '800', paddingHorizontal: 12, paddingVertical: 5, borderRadius: 8, overflow: 'hidden', color: colors.onFill, backgroundColor: colors.danger },
  keys: { flexDirection: 'row', flexWrap: 'wrap', gap: '2%', rowGap: 8 },
  key: { width: '23.5%', height: 66, borderRadius: 12, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.card, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 4 },
  keyOn: { backgroundColor: colors.accent, borderColor: colors.accent },
  keyOut: { backgroundColor: colors.danger, borderColor: colors.danger },
  keyText: { fontSize: 24, fontWeight: '700', color: colors.ink },
  picker: { gap: 10, padding: 12, borderRadius: 12, borderWidth: 2, borderColor: colors.accent, backgroundColor: colors.card },
  pickerTitle: { fontSize: 20, fontWeight: '700', color: colors.ink },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  addRow: { flexDirection: 'row', alignItems: 'flex-end', gap: 10 },
  actions: { flexDirection: 'row', gap: 6, padding: 10, borderTopWidth: 1, borderColor: colors.line },
}));
