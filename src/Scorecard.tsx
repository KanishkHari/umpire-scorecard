import { useEffect, useState } from 'react';
import { Pressable, ScrollView, Share, StyleSheet, Text, View } from 'react-native';
import {
  bowlerOvers, defaultMaxPerBowler, formatElapsed, formatTime, minutesSincePrevious, oversText, overWarnings,
  removeBowler, runsInOver, score, setLimits, suggestedBowler, summary, wicketWarnings,
  type Innings, type Match, type Over, type Wicket,
} from './scoring';
import { Button, Choice, colors, Field, parseWhole, Sheet, Stamp, Warnings, When } from './ui';

type Open = { sheet: 'over' | 'wicket' | 'bowler'; index: number } | { sheet: 'limits' } | null;
type Past = { match: Match; tab: 0 | 1; key?: string };
type Props = { match: Match; onChange: (match: Match) => void; onBack: () => void; onEditSetup: () => void };

export function Scorecard({ match, onChange, onBack, onEditSetup }: Props) {
  const [tab, setTab] = useState<0 | 1>(0);
  const [open, setOpen] = useState<Open>(null);
  const [past, setPast] = useState<Past[]>([]);
  const inn = match.innings[tab];

  // A picker reports every step it spins through; changes sharing a key undo as one.
  const commit = (next: Match, key?: string) => {
    if (!key || past.at(-1)?.key !== key) setPast([...past, { match, tab, key }]);
    onChange(next);
    setOpen(null);
  };
  const update = (changes: Partial<Innings>, key?: string) => {
    const next = { ...inn, ...changes };
    commit({ ...match, innings: tab === 0 ? [next, match.innings[1]] : [match.innings[0], next] }, key);
  };
  const undo = () => {
    const last = past.at(-1);
    if (!last) return;
    setPast(past.slice(0, -1));
    setTab(last.tab);
    onChange(last.match);
  };

  const lastOver = inn.overs.at(-1);
  const partOver = !!lastOver && lastOver.balls < 6;
  const overIndex = partOver ? inn.overs.length - 1 : inn.overs.length;
  const oversDone = !partOver && inn.overs.length >= inn.maxOvers;
  const allOut = inn.wickets.length >= 10;
  const close = () => setOpen(null);

  return (
    <View style={{ flex: 1 }}>
      <View style={s.bar}>
        <Button kind="plain" label="‹ Matches" onPress={onBack} />
        <View style={{ flex: 1 }} />
        <Button kind="plain" label="Details" onPress={onEditSetup} />
        <Button kind="plain" label="Share" onPress={() => Share.share({ message: summary(match) })} />
      </View>

      <View style={s.tabs}>
        {([0, 1] as const).map((i) => (
          <Pressable
            key={i}
            accessibilityRole="tab"
            accessibilityState={{ selected: tab === i }}
            onPress={() => setTab(i)}
            style={[s.tab, tab === i && s.tabOn]}
          >
            <Text numberOfLines={1} style={[s.tabText, tab === i && { color: '#FFF' }]}>
              {i + 1}. {match.teams[match.innings[i].batting]}
            </Text>
          </Pressable>
        ))}
      </View>

      <View style={s.scoreRow}>
        <View style={{ flex: 1 }}>
          <Text style={s.score}>{score(inn)} for {inn.wickets.length}</Text>
          <Text style={s.body}>in {oversText(inn)} of {inn.maxOvers} overs</Text>
        </View>
        {inn.wickets.length > 0 && !allOut && inn.finish === null && <SinceWicket from={inn.wickets[inn.wickets.length - 1].time} />}
      </View>

      <ScrollView contentContainerStyle={s.page}>
        {(oversDone || allOut) && inn.finish === null && (
          <Text style={s.notice}>{allOut ? 'All out.' : 'All overs bowled.'} Record the finish time below.</Text>
        )}

        <View style={s.section}>
          <Stamp label="Start" value={inn.start} onChange={(start) => update({ start }, 'start')} />
          <Stamp label="Finish" value={inn.finish} onChange={(finish) => update({ finish }, 'finish')} />
          {inn.breaks.map((b, i) => {
            const set = (change: Partial<typeof b>, key: string) =>
              update({ breaks: inn.breaks.map((x, j) => (j === i ? { ...x, ...change } : x)) }, `${key}${i}`);
            return (
              <View key={i} style={s.breakRow}>
                <Stamp label={`Break ${i + 1} start`} value={b.start} onChange={(start) => set({ start }, 'breakStart')} />
                <Stamp label={`Break ${i + 1} end`} value={b.end} onChange={(end) => set({ end }, 'breakEnd')} />
                <Button kind="danger" label={`Remove break ${i + 1}`} onPress={() => update({ breaks: inn.breaks.filter((_, j) => j !== i) })} />
              </View>
            );
          })}
          <Button kind="plain" label="Start a break" onPress={() => update({ breaks: [...inn.breaks, { start: Date.now(), end: null }] })} />
        </View>

        <View style={s.heading}>
          <Text accessibilityRole="header" style={s.h2}>Score after each over</Text>
          <Button kind="plain" label="Change overs" onPress={() => setOpen({ sheet: 'limits' })} />
        </View>
        <View style={s.grid}>
          {Array.from({ length: inn.maxOvers }, (_, i) => {
            const o = inn.overs[i];
            return (
              <Pressable
                key={i}
                disabled={!o}
                accessibilityRole={o ? 'button' : undefined}
                accessibilityLabel={o ? `Over ${i + 1}: score ${o.total}, ${inn.bowlers[o.bowler]}. Edit` : `Over ${i + 1}: not bowled`}
                onPress={() => setOpen({ sheet: 'over', index: i })}
                style={s.cell}
              >
                <Text style={s.small}>{i + 1}{o && o.balls < 6 ? ` (${o.balls}b)` : ''}</Text>
                <Text style={s.cellText}>{o?.total ?? ''}</Text>
              </Pressable>
            );
          })}
        </View>

        <Text accessibilityRole="header" style={s.h2}>Bowlers used: {inn.bowlers.filter((_, b) => bowlerOvers(inn, b).length > 0).length}</Text>
        <View style={s.section}>
          {inn.bowlers.length === 0 && <Text style={s.body}>Bowlers appear here as you record overs.</Text>}
          {inn.bowlers.map((name, b) => {
            const list = bowlerOvers(inn, b);
            const boxes = Math.max(inn.maxPerBowler, list.length);
            return (
              <View key={b} style={s.bowler}>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={`${name}, ${list.length} of ${inn.maxPerBowler} overs. Edit`}
                  onPress={() => setOpen({ sheet: 'bowler', index: b })}
                  style={s.bowlerName}
                >
                  <Text numberOfLines={2} style={s.strong}>{name}</Text>
                  <Text style={[s.small, list.length > inn.maxPerBowler && { color: colors.danger }]}>
                    {list.length} of {inn.maxPerBowler} overs
                  </Text>
                </Pressable>
                <View style={s.boxes}>
                  {Array.from({ length: boxes }, (_, i) => {
                    const o = list[i];
                    return (
                      <View
                        key={i}
                        accessible={!!o}
                        accessibilityLabel={o && `Over ${o.over}: ${o.runs} runs`}
                        style={[s.box, i >= inn.maxPerBowler && { borderColor: colors.danger }]}
                      >
                        <Text style={s.small}>{o ? `Ov ${o.over}` : ''}</Text>
                        <Text style={s.strong}>{o?.runs ?? ''}</Text>
                      </View>
                    );
                  })}
                </View>
              </View>
            );
          })}
        </View>

        <Text accessibilityRole="header" style={s.h2}>Fall of wickets</Text>
        <View style={s.section}>
          {inn.wickets.length === 0 && <Text style={s.body}>No wickets yet.</Text>}
          {inn.wickets.map((w, i) => {
            const gap = minutesSincePrevious(inn, i);
            return (
              <Pressable
                key={i}
                accessibilityRole="button"
                accessibilityHint="Edits this wicket"
                onPress={() => setOpen({ sheet: 'wicket', index: i })}
                style={s.wicket}
              >
                <Text style={[s.strong, { width: 72 }]}>{i + 1} – {w.score}</Text>
                <Text style={[s.body, { width: 64 }]}>{w.over}.{w.ball} ov</Text>
                <View style={{ flex: 1, alignItems: 'flex-end' }}>
                  <Text style={s.body}>{formatTime(w.time)}</Text>
                  {gap !== null && <Text style={s.small}>{gap} min after {i ? `wicket ${i}` : 'start'}</Text>}
                </View>
              </Pressable>
            );
          })}
        </View>
      </ScrollView>

      <View style={s.actions}>
        <Button kind="plain" label="Undo" disabled={past.length === 0} onPress={undo} />
        <Button grow kind="plain" label="Wicket" disabled={allOut} onPress={() => setOpen({ sheet: 'wicket', index: inn.wickets.length })} />
        <Button grow label={partOver ? 'Finish over' : 'End over'} disabled={oversDone} onPress={() => setOpen({ sheet: 'over', index: overIndex })} />
      </View>

      {open?.sheet === 'over' && (
        <OverSheet
          inn={inn}
          index={open.index}
          onClose={close}
          onSave={(bowlers, over) => update({ bowlers, overs: [...inn.overs.slice(0, open.index), over, ...inn.overs.slice(open.index + 1)] })}
          onDelete={() => update({ overs: inn.overs.slice(0, -1) })}
        />
      )}
      {open?.sheet === 'wicket' && (
        <WicketSheet
          inn={inn}
          index={open.index}
          over={overIndex}
          onClose={close}
          onSave={(w) => update({ wickets: [...inn.wickets.slice(0, open.index), w, ...inn.wickets.slice(open.index + 1)] })}
          onDelete={() => update({ wickets: inn.wickets.filter((_, i) => i !== open.index) })}
        />
      )}
      {open?.sheet === 'bowler' && (
        <BowlerSheet
          name={inn.bowlers[open.index]}
          onClose={close}
          onSave={(name) => update({ bowlers: inn.bowlers.map((n, i) => (i === open.index ? name : n)) })}
          onRemove={bowlerOvers(inn, open.index).length ? undefined : () => update(removeBowler(inn, open.index))}
        />
      )}
      {open?.sheet === 'limits' && (
        <LimitsSheet inn={inn} first={tab === 0} onClose={close} onSave={(overs, limit) => commit(setLimits(match, tab, overs, limit))} />
      )}
    </View>
  );
}

function SinceWicket({ from }: { from: number }) {
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);
  return (
    <View style={{ alignItems: 'flex-end' }}>
      <Text style={s.small}>Since last wicket</Text>
      <Text style={s.timer}>{formatElapsed(now - from)}</Text>
    </View>
  );
}

const ballOptions = [1, 2, 3, 4, 5, 6].map((value) => ({ value, label: String(value) }));

type OverSheetProps = {
  inn: Innings;
  index: number;
  onClose: () => void;
  onSave: (bowlers: string[], over: Over) => void;
  onDelete: () => void;
};

function OverSheet({ inn, index, onClose, onSave, onDelete }: OverSheetProps) {
  const existing = inn.overs[index];
  const isLast = index >= inn.overs.length - 1;
  const [total, setTotal] = useState(existing ? String(existing.total) : '');
  const [bowlers, setBowlers] = useState(inn.bowlers);
  const [bowler, setBowler] = useState(existing?.bowler ?? suggestedBowler(inn));
  const [balls, setBalls] = useState(existing?.balls ?? 6);
  const [name, setName] = useState('');

  const value = parseWhole(total);
  const over = value !== null && bowler !== null ? { bowler, total: value, balls } : null;
  const warnings = over ? overWarnings({ ...inn, bowlers }, index, over) : [];
  const before = index > 0 ? inn.overs[index - 1].total : 0;
  const addBowler = () => {
    setBowlers([...bowlers, name.trim() || `Bowler ${bowlers.length + 1}`]);
    setBowler(bowlers.length);
    setName('');
  };

  return (
    <Sheet title={`Over ${index + 1}`} onClose={onClose}>
      <Field label={`Team score at the end of the over (was ${before})`} value={total} onChangeText={setTotal} keyboardType="number-pad" autoFocus={!existing} selectTextOnFocus />
      {value !== null && <Text style={s.body}>{value - before} runs from this over</Text>}
      {bowlers.length > 0 && (
        <Choice
          label="Bowler (overs bowled)"
          options={bowlers.map((n, i) => ({ value: i, label: `${n} (${bowlerOvers(inn, i).length})` }))}
          value={bowler}
          onChange={setBowler}
        />
      )}
      <View style={s.addRow}>
        <View style={{ flex: 1 }}>
          <Field label="New bowler" placeholder="Name or number" value={name} onChangeText={setName} autoCapitalize="words" autoCorrect={false} onSubmitEditing={addBowler} />
        </View>
        <Button kind="plain" label="Add" onPress={addBowler} />
      </View>
      {isLast && <Choice label="Balls bowled" options={ballOptions} value={balls} onChange={setBalls} />}
      <Warnings items={warnings} />
      <Button label={warnings.length ? 'Save anyway' : 'Save over'} disabled={!over} onPress={() => over && onSave(bowlers, over)} />
      {existing && isLast && <Button kind="danger" label="Delete this over" onPress={onDelete} />}
    </Sheet>
  );
}

type WicketSheetProps = {
  inn: Innings;
  index: number;
  over: number;
  onClose: () => void;
  onSave: (wicket: Wicket) => void;
  onDelete: () => void;
};

function WicketSheet({ inn, index, over, onClose, onSave, onDelete }: WicketSheetProps) {
  const existing = inn.wickets[index];
  const [time, setTime] = useState(existing?.time ?? Date.now()); // stamped as the sheet opens, not on save
  const [scoreText, setScoreText] = useState(existing ? String(existing.score) : '');
  const [overText, setOverText] = useState(String((existing?.over ?? Math.min(over, inn.maxOvers - 1)) + 1));
  const [ball, setBall] = useState<number | null>(existing?.ball ?? null);

  const value = parseWhole(scoreText);
  const overNumber = parseWhole(overText);
  const validOver = overNumber !== null && overNumber >= 1 && overNumber <= inn.maxOvers;
  const wicket = value !== null && validOver && ball !== null ? { score: value, over: overNumber - 1, ball, time } : null;
  const warnings = wicket ? wicketWarnings(inn, index, wicket) : [];

  return (
    <Sheet title={`Wicket ${index + 1}`} onClose={onClose}>
      <View style={s.addRow}>
        <View style={{ flex: 1 }}>
          <Field label="Team score" value={scoreText} onChangeText={setScoreText} keyboardType="number-pad" autoFocus={!existing} selectTextOnFocus />
        </View>
        <View style={{ flex: 1 }}>
          <Field label="During over" value={overText} onChangeText={setOverText} keyboardType="number-pad" selectTextOnFocus />
        </View>
      </View>
      <Choice label="Ball" options={ballOptions} value={ball} onChange={setBall} />
      <View style={s.addRow}>
        <Text style={[s.strong, { flex: 1 }]}>Time</Text>
        <When label="Time of wicket" mode="time" value={time} onChange={setTime} />
      </View>
      {!validOver && <Warnings items={[`Enter an over from 1 to ${inn.maxOvers}.`]} />}
      <Warnings items={warnings} />
      <Button label={warnings.length ? 'Save anyway' : 'Save wicket'} disabled={!wicket} onPress={() => wicket && onSave(wicket)} />
      {existing && <Button kind="danger" label="Delete this wicket" onPress={onDelete} />}
    </Sheet>
  );
}

type BowlerSheetProps = { name: string; onClose: () => void; onSave: (name: string) => void; onRemove?: () => void };

function BowlerSheet({ name, onClose, onSave, onRemove }: BowlerSheetProps) {
  const [text, setText] = useState(name);
  return (
    <Sheet title="Bowler" onClose={onClose}>
      <Field label="Name or number" value={text} onChangeText={setText} autoCapitalize="words" autoCorrect={false} autoFocus />
      <Button label="Save" disabled={!text.trim()} onPress={() => onSave(text.trim())} />
      {onRemove && <Button kind="danger" label="Remove bowler" onPress={onRemove} />}
    </Sheet>
  );
}

type LimitsSheetProps = { inn: Innings; first: boolean; onClose: () => void; onSave: (overs: number, limit: number) => void };

function LimitsSheet({ inn, first, onClose, onSave }: LimitsSheetProps) {
  const [oversInput, setOversInput] = useState(String(inn.maxOvers));
  const [limitInput, setLimitInput] = useState(String(inn.maxPerBowler));
  const overs = parseWhole(oversInput);
  const limit = parseWhole(limitInput);
  const least = Math.max(1, inn.overs.length, ...inn.wickets.map((w) => w.over + 1));
  const valid = overs !== null && overs >= least;
  const changeOvers = (text: string) => {
    setOversInput(text);
    const n = parseWhole(text);
    if (n) setLimitInput(String(defaultMaxPerBowler(n)));
  };
  return (
    <Sheet title="Change overs" onClose={onClose}>
      <Field label="Overs in this innings" value={oversInput} onChangeText={changeOvers} keyboardType="number-pad" selectTextOnFocus />
      <Field label="Max per bowler" value={limitInput} onChangeText={setLimitInput} keyboardType="number-pad" selectTextOnFocus />
      {first && <Text style={s.body}>The second innings changes too, unless it has already begun.</Text>}
      {!valid && <Warnings items={[`Enter at least ${least}: play has already reached over ${least}.`]} />}
      <Button label="Save" disabled={!valid || !limit} onPress={() => valid && limit && onSave(overs, limit)} />
    </Sheet>
  );
}

const s = StyleSheet.create({
  bar: { flexDirection: 'row', gap: 8, paddingHorizontal: 12, paddingBottom: 8 },
  tabs: { flexDirection: 'row', gap: 8, paddingHorizontal: 12 },
  tab: { flex: 1, minHeight: 44, paddingHorizontal: 10, justifyContent: 'center', alignItems: 'center', borderRadius: 10, borderWidth: 1, borderColor: colors.line },
  tabOn: { backgroundColor: colors.ink, borderColor: colors.ink },
  tabText: { fontSize: 16, fontWeight: '600', color: colors.ink },
  scoreRow: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 10, borderBottomWidth: 1, borderColor: colors.line },
  score: { fontSize: 32, fontWeight: '800', color: colors.ink },
  timer: { fontSize: 28, fontWeight: '700', color: colors.accent, fontVariant: ['tabular-nums'] },
  page: { padding: 12, gap: 12 },
  section: { gap: 8, padding: 12, borderRadius: 12, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.card },
  heading: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  h2: { fontSize: 19, fontWeight: '700', color: colors.ink, flexShrink: 1 },
  body: { fontSize: 16, color: colors.ink },
  strong: { fontSize: 17, fontWeight: '700', color: colors.ink },
  small: { fontSize: 13, color: colors.muted },
  notice: { fontSize: 16, fontWeight: '600', color: colors.accent },
  breakRow: { gap: 4, paddingVertical: 8, borderTopWidth: 1, borderColor: colors.line },
  grid: { flexDirection: 'row', flexWrap: 'wrap', borderTopWidth: 1, borderLeftWidth: 1, borderColor: colors.line, backgroundColor: colors.card },
  cell: { width: '20%', minHeight: 56, padding: 5, borderRightWidth: 1, borderBottomWidth: 1, borderColor: colors.line },
  cellText: { fontSize: 20, fontWeight: '700', textAlign: 'center', color: colors.ink },
  bowler: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  bowlerName: { width: 96, minHeight: 48, justifyContent: 'center' },
  boxes: { flex: 1, flexDirection: 'row', flexWrap: 'wrap', gap: 4 },
  box: { width: 52, minHeight: 48, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderRadius: 6, borderColor: colors.line },
  wicket: { flexDirection: 'row', alignItems: 'center', minHeight: 48 },
  actions: { flexDirection: 'row', gap: 8, padding: 12, borderTopWidth: 1, borderColor: colors.line },
  addRow: { flexDirection: 'row', alignItems: 'flex-end', gap: 10 },
});
