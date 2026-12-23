import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import {
  allowedDismissals, ballLabel, ballRuns, canScoreRuns, defaultMaxPerBowler, describeBall, isDelivery, isFreeHit,
  overBalls, overRuns, overTotals,
  type Ball, type BallKind, type How, type Innings, type Match,
} from './scoring';
import { Button, Choice, makeStyles, Field, parseWhole, Warnings, When } from './ui';

const numbers = (from: number, to: number) =>
  Array.from({ length: to - from + 1 }, (_, i) => ({ value: from + i, label: String(from + i) }));
const people = (names: string[], only?: number[]) =>
  names.map((label, value) => ({ value, label })).filter((o) => !only || only.includes(o.value));
const capital = (text: string) => text[0].toUpperCase() + text.slice(1);

type BallFormProps = {
  match: Match;
  inn: Innings;
  over: number;
  index: number;
  /** The ball being corrected, or null for a new one. */
  ball: Ball | null;
  /** Opened from the pad's Out button. */
  isWicket?: boolean;
  onSave: (ball: Ball) => void;
  onDelete?: () => void;
};

export function BallForm({ match, inn, over, index, ball, isWicket, onSave, onDelete }: BallFormProps) {
  const { s } = useStyles();
  const [openedAt] = useState(Date.now); // a wicket is timed from the tap on Out, not from Save
  const [type, setType] = useState<'normal' | 'wide' | 'noball'>(ball?.noBall ? 'noball' : ball?.kind === 'wide' ? 'wide' : 'normal');
  const [runs, setRuns] = useState(ball?.runs ?? 0);
  const [from, setFrom] = useState<BallKind>(ball && ball.kind !== 'wide' ? ball.kind : 'bat');
  const [how, setHow] = useState<How | null>(ball?.wicket?.how ?? null);
  const [batter, setBatter] = useState(ball ? ball.batter : inn.striker);
  const [bowler, setBowler] = useState(ball ? ball.bowler : inn.overs[over].bowler);
  const [out, setOut] = useState(ball?.wicket ? ball.wicket.out : batter);
  const [fielder, setFielder] = useState(ball?.wicket?.fielder ?? '');
  const [time, setTime] = useState(ball?.wicket?.time ?? openedAt);

  if (ball && !isDelivery(ball)) {
    return (
      <>
        <Text style={s.body}>{capital(describeBall(ball))}</Text>
        {ball.wicket && <TimeRow value={time} onChange={setTime} />}
        {ball.wicket && <Button label="Save" onPress={() => onSave({ ...ball, wicket: { ...ball.wicket!, time } })} />}
        {onDelete && <Button kind="danger" label="Delete" onPress={onDelete} />}
      </>
    );
  }

  const freeHit = isFreeHit(match, inn, over, index);
  const allowed = allowedDismissals(type, freeHit);
  const wicket = how !== null && allowed.includes(how);
  const scoresRuns = wicket ? canScoreRuns(how) : !isWicket;
  const chosenRuns = scoresRuns ? runs : 0;
  const eitherOut = wicket && canScoreRuns(how);
  const result: Ball = {
    kind: type === 'wide' ? 'wide' : chosenRuns ? from : 'bat',
    runs: chosenRuns,
    noBall: type === 'noball' || undefined,
    bowler,
    batter,
    wicket: wicket ? { how, out: eitherOut ? out : batter, fielder: fielder.trim() || undefined, time } : undefined,
  };
  const atCrease = [inn.striker, inn.nonStriker].filter((i) => i !== null);
  const howOptions = allowed.map((value) => ({ value: value as string, label: value === 'lbw' ? 'LBW' : capital(value) }));

  return (
    <>
      {freeHit && <Text style={s.freeHit}>Free hit</Text>}
      <Choice
        label="Delivery"
        options={[{ value: 'normal', label: 'Fair' }, { value: 'wide', label: 'Wide' }, { value: 'noball', label: 'No ball' }]}
        value={type}
        onChange={(v) => setType(v as typeof type)}
      />
      <Choice
        label={isWicket ? 'How out' : 'Wicket'}
        options={isWicket ? howOptions : [{ value: '', label: 'None' }, ...howOptions]}
        value={wicket ? how : isWicket ? null : ''}
        onChange={(v) => setHow((v || null) as How | null)}
      />
      {eitherOut && inn.batters.length > 0 && (
        <Choice label="Who is out" options={people(inn.batters, ball ? undefined : atCrease)} value={out} onChange={setOut} />
      )}
      {wicket && ['caught', 'stumped', 'run out'].includes(how) && (
        <Field label="Fielder (optional)" value={fielder} onChangeText={setFielder} autoCapitalize="words" autoCorrect={false} />
      )}
      {scoresRuns && (
        <Choice
          label={type === 'normal' ? 'Runs' : `Runs as well as the 1 for the ${type === 'wide' ? 'wide' : 'no ball'}`}
          options={numbers(0, 6)}
          value={runs}
          onChange={setRuns}
        />
      )}
      {type !== 'wide' && chosenRuns > 0 && (
        <Choice
          label="Runs from"
          options={[{ value: 'bat', label: 'The bat' }, { value: 'bye', label: 'Byes' }, { value: 'legbye', label: 'Leg byes' }]}
          value={from as string}
          onChange={(v) => setFrom(v as BallKind)}
        />
      )}
      {wicket && <TimeRow value={time} onChange={setTime} />}
      {!isWicket && inn.batters.length > 0 && (
        <Choice label="Batter facing" options={people(inn.batters)} value={batter} onChange={setBatter} />
      )}
      {!isWicket && <Choice label="Bowler" options={people(inn.bowlers)} value={bowler} onChange={setBowler} />}
      <Button label={isWicket ? 'Save wicket' : 'Save ball'} disabled={isWicket && !wicket} onPress={() => onSave(result)} />
      {onDelete && <Button kind="danger" label="Delete this ball" onPress={onDelete} />}
    </>
  );
}

function TimeRow({ value, onChange }: { value: number; onChange: (value: number) => void }) {
  const { s } = useStyles();
  return (
    <View style={[s.row, { alignItems: 'center' }]}>
      <Text style={[s.strong, { flex: 1 }]}>Time</Text>
      <When label="Time of wicket" mode="time" value={value} onChange={onChange} />
    </View>
  );
}

type OverFormProps = {
  inn: Innings;
  over: number;
  onBall: (index: number) => void;
  onBowler: (bowler: number) => void;
  onReopen: () => void;
  onDelete: () => void;
};

export function OverForm({ inn, over, onBall, onBowler, onReopen, onDelete }: OverFormProps) {
  const { s } = useStyles();
  const o = inn.overs[over];
  const isLast = over === inn.overs.length - 1;
  return (
    <>
      <Text style={s.body}>{overRuns(o)} runs from the over. Score {overTotals(inn)[over]}.</Text>
      {o.balls.map((b, i) => (
        <Pressable key={i} accessibilityRole="button" accessibilityHint="Edits this ball" onPress={() => onBall(i)} style={s.ball}>
          <Text style={[s.strong, { width: 64 }]}>{ballLabel(b)}</Text>
          <Text style={[s.body, { flex: 1 }]}>
            {capital(describeBall(b))}
            {b.batter !== null && isDelivery(b) ? ` (${inn.batters[b.batter]})` : ''}
            {b.wicket && b.wicket.out !== null && b.wicket.out !== b.batter ? `. ${inn.batters[b.wicket.out]} left` : ''}
          </Text>
          <Text style={s.body}>{ballRuns(b)}</Text>
        </Pressable>
      ))}
      <Button kind="plain" label="Add a ball" onPress={() => onBall(o.balls.length)} />
      <Choice label="Bowler" options={people(inn.bowlers)} value={o.bowler} onChange={onBowler} />
      {isLast && o.done && <Button kind="plain" label="Reopen this over" onPress={onReopen} />}
      {isLast && <Button kind="danger" label="Delete this over" onPress={onDelete} />}
    </>
  );
}

type MoreFormProps = {
  inn: Innings;
  teams: { batting: string; fielding: string };
  onEvent: (ball: Ball) => void;
  onFieldingPenalty: () => void;
  onTimedOut: (name: string) => void;
  onChangeBowler: () => void;
  onOverTotal: (runs: number, balls: number) => void;
};

/** The less common things: penalties, batters leaving, sharing an over and losing track. */
export function MoreForm({ inn, teams, onEvent, onFieldingPenalty, onTimedOut, onChangeBowler, onOverTotal }: MoreFormProps) {
  const { s } = useStyles();
  const over = inn.overs[inn.overs.length - 1];
  const before = overTotals(inn).at(-2) ?? inn.penaltyBefore;
  const [name, setName] = useState('');
  const [total, setTotal] = useState('');
  const [balls, setBalls] = useState(6);
  const leave = (out: number, how: How) =>
    onEvent({ kind: 'none', runs: 0, bowler: null, batter: null, wicket: { how, out, time: Date.now() } });
  const value = parseWhole(total);
  const tooLow = value !== null && value - before < overRuns(over);
  const tooFew = balls < overBalls(over);

  return (
    <>
      <Text accessibilityRole="header" style={s.heading}>5 penalty runs</Text>
      <Button kind="plain" label={`To ${teams.batting}`} onPress={() => onEvent({ kind: 'penalty', runs: 5, bowler: null, batter: null })} />
      <Button kind="plain" label={`To ${teams.fielding}`} onPress={onFieldingPenalty} />

      <Text accessibilityRole="header" style={s.heading}>Batter leaving</Text>
      {[inn.striker, inn.nonStriker].map((i) => i !== null && (
        <View key={i} style={{ gap: 8 }}>
          <Button kind="plain" label={`${inn.batters[i]} retired hurt`} onPress={() => leave(i, 'retired hurt')} />
          <Button kind="plain" label={`${inn.batters[i]} retired out`} onPress={() => leave(i, 'retired out')} />
        </View>
      ))}
      {(inn.striker === null || inn.nonStriker === null) && (
        <View style={s.row}>
          <View style={{ flex: 1 }}>
            <Field label="Next batter" placeholder="Name" value={name} onChangeText={setName} autoCapitalize="words" autoCorrect={false} />
          </View>
          <Button kind="plain" label="Timed out" onPress={() => onTimedOut(name)} />
        </View>
      )}

      {!over.done && (
        <>
          <Text accessibilityRole="header" style={s.heading}>This over</Text>
          {over.balls.length > 0 && over.bowler !== null && <Button kind="plain" label="Another bowler finishes the over" onPress={onChangeBowler} />}
          <Text style={s.body}>Lost track? Enter the team score now and how many balls have been bowled.</Text>
          <Field label="Team score now" value={total} onChangeText={setTotal} keyboardType="number-pad" />
          <Choice label="Balls bowled" options={numbers(0, 6)} value={balls} onChange={setBalls} />
          <Warnings
            items={[
              ...(tooLow ? [`The balls already recorded take the score to ${before + overRuns(over)}. Correct those first.`] : []),
              ...(tooFew ? [`${overBalls(over)} balls are already recorded.`] : []),
            ]}
          />
          <Button label="Fill in the gap" disabled={value === null || tooLow || tooFew} onPress={() => value !== null && onOverTotal(value - before, balls)} />
        </>
      )}
    </>
  );
}

export function NameForm({ name, onSave }: { name: string; onSave: (name: string) => void }) {
  const [text, setText] = useState(name);
  return (
    <>
      <Field label="Name or number" value={text} onChangeText={setText} autoCapitalize="words" autoCorrect={false} autoFocus selectTextOnFocus />
      <Button label="Save" disabled={!text.trim()} onPress={() => onSave(text.trim())} />
    </>
  );
}

type LimitsFormProps = { inn: Innings; first: boolean; onSave: (overs: number, limit: number) => void };

export function LimitsForm({ inn, first, onSave }: LimitsFormProps) {
  const { s } = useStyles();
  const [oversInput, setOversInput] = useState(String(inn.maxOvers));
  const [limitInput, setLimitInput] = useState(String(inn.maxPerBowler));
  const overs = parseWhole(oversInput);
  const limit = parseWhole(limitInput);
  const least = Math.max(1, inn.overs.length);
  const valid = overs !== null && overs >= least;
  const changeOvers = (text: string) => {
    setOversInput(text);
    const n = parseWhole(text);
    if (n) setLimitInput(String(defaultMaxPerBowler(n)));
  };
  return (
    <>
      <Field label="Overs in this innings" value={oversInput} onChangeText={changeOvers} keyboardType="number-pad" selectTextOnFocus />
      <Field label="Max per bowler" value={limitInput} onChangeText={setLimitInput} keyboardType="number-pad" selectTextOnFocus />
      {first && <Text style={s.body}>The second innings changes too, unless it has already begun.</Text>}
      {!valid && <Warnings items={[`Enter at least ${least}: play has already reached over ${least}.`]} />}
      <Button label="Save" disabled={!valid || !limit} onPress={() => valid && limit && onSave(overs, limit)} />
    </>
  );
}

const useStyles = makeStyles((colors) => ({
  row: { flexDirection: 'row', alignItems: 'flex-end', gap: 10 },
  body: { fontSize: 16, color: colors.ink },
  strong: { fontSize: 17, fontWeight: '700', color: colors.ink },
  heading: { fontSize: 18, fontWeight: '700', color: colors.ink, marginTop: 6 },
  freeHit: { fontSize: 17, fontWeight: '800', color: colors.danger },
  ball: { flexDirection: 'row', alignItems: 'center', minHeight: 48, borderBottomWidth: 1, borderColor: colors.line },
}));
