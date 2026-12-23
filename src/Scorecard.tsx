import { useEffect, useState } from 'react';
import { Pressable, Share, Text, View } from 'react-native';
import { Card } from './Card';
import { ScorePad } from './ScorePad';
import {
  addBall, changeOverBowler, editBall, formatElapsed, inningsOver, overTotals, oversText, penaltyToFielders, reopenOver,
  score, setLimits, setOverTotal, summary, wickets,
  type Innings, type Match,
} from './scoring';
import { BallForm, LimitsForm, MoreForm, NameForm, OverForm } from './sheets';
import { Button, makeStyles, Sheet } from './ui';

type Open =
  | { sheet: 'out' | 'more' | 'limits' }
  | { sheet: 'over'; over: number }
  | { sheet: 'ball'; over: number; index: number }
  | { sheet: 'name'; list: 'batters' | 'bowlers'; index: number };
type Past = { match: Match; tab: 0 | 1; key?: string };
type Props = { match: Match; onChange: (match: Match) => void; onBack: () => void; onEditSetup: () => void };

const hasBalls = (inn: Innings) => inn.overs.some((o) => o.balls.length > 0);

export function Scorecard({ match, onChange, onBack, onEditSetup }: Props) {
  const { s } = useStyles();
  const [tab, setTab] = useState<0 | 1>(match.innings[1].overs.length || match.innings[0].finish !== null ? 1 : 0);
  const [view, setView] = useState<'score' | 'card'>('score');
  const [open, setOpen] = useState<Open | null>(null);
  const [past, setPast] = useState<Past[]>([]);
  const inn = match.innings[tab];
  const other = match.innings[tab === 0 ? 1 : 0];
  const lastOver = inn.overs.length - 1;

  // A picker reports every step it spins through; changes sharing a key undo as one.
  const commit = (next: Match, key?: string) => {
    if (!key || past.at(-1)?.key !== key) setPast([...past, { match, tab, key }]);
    onChange(next);
    setOpen(null);
  };
  const update = (changed: Innings, key?: string) => {
    // The first ball starts the innings clock, unless the umpire already has.
    const began = changed.start === null && !hasBalls(inn) && hasBalls(changed);
    const next = began ? { ...changed, start: Date.now() } : changed;
    commit({ ...match, innings: tab === 0 ? [next, match.innings[1]] : [match.innings[0], next] }, key);
  };
  const undo = () => {
    const last = past.at(-1);
    if (!last) return;
    setPast(past.slice(0, -1));
    setTab(last.tab);
    onChange(last.match);
  };

  const fell = wickets(inn);
  const lastWicket = fell.at(-1);

  const titles = { out: 'Wicket', more: 'More', limits: 'Change overs', over: 'Over', ball: 'Ball', name: 'Name' };
  const title = !open ? '' : open.sheet === 'over' ? `Over ${open.over + 1}` : open.sheet === 'ball' ? `Over ${open.over + 1}, ball ${open.index + 1}` : titles[open.sheet];

  return (
    <View style={{ flex: 1 }}>
      <View style={s.bar}>
        <Button kind="plain" label="‹ Matches" onPress={onBack} />
        <View style={{ flex: 1 }} />
        <Tab label="Score" selected={view === 'score'} onPress={() => setView('score')} />
        <Tab label="Card" selected={view === 'card'} onPress={() => setView('card')} />
      </View>
      <View style={s.bar}>
        {([0, 1] as const).map((i) => (
          <Tab key={i} grow label={`${i + 1}. ${match.teams[match.innings[i].batting]}`} selected={tab === i} onPress={() => setTab(i)} />
        ))}
      </View>

      <View style={s.scoreRow}>
        <View accessible accessibilityLiveRegion="polite" style={{ flex: 1 }}>
          <Text style={s.score}>{score(inn)} for {fell.length}</Text>
          <Text style={s.body}>in {oversText(inn)} of {inn.maxOvers} overs</Text>
        </View>
        {lastWicket && !inningsOver(inn) && inn.finish === null && <SinceWicket from={lastWicket.time} />}
      </View>

      {view === 'score' ? (
        <ScorePad
          key={tab}
          match={match}
          inn={inn}
          other={other}
          canUndo={past.length > 0}
          onUndo={undo}
          onChange={update}
          onOut={() => setOpen({ sheet: 'out' })}
          onMore={() => setOpen({ sheet: 'more' })}
          onBall={(index) => setOpen({ sheet: 'ball', over: lastOver, index })}
        />
      ) : (
        <Card
          inn={inn}
          onChange={(changes, key) => update({ ...inn, ...changes }, key)}
          onLimits={() => setOpen({ sheet: 'limits' })}
          onOver={(over) => setOpen({ sheet: 'over', over })}
          onName={(list, index) => setOpen({ sheet: 'name', list, index })}
          onDetails={onEditSetup}
          onShare={() => Share.share({ message: summary(match) })}
        />
      )}

      {open && (
        <Sheet title={title} onClose={() => setOpen(null)}>
          {open.sheet === 'out' && (
            <BallForm match={match} inn={inn} over={lastOver} index={inn.overs[lastOver].balls.length} ball={null} isWicket onSave={(ball) => update(addBall(inn, ball))} />
          )}
          {open.sheet === 'ball' && (
            <BallForm
              key={open.index}
              match={match}
              inn={inn}
              over={open.over}
              index={open.index}
              ball={inn.overs[open.over].balls[open.index] ?? null}
              onSave={(ball) => update(editBall(inn, open.over, open.index, ball))}
              onDelete={inn.overs[open.over].balls[open.index] && (() => update(editBall(inn, open.over, open.index, null)))}
            />
          )}
          {open.sheet === 'over' && (
            <OverForm
              inn={inn}
              over={open.over}
              onBall={(index) => setOpen({ sheet: 'ball', over: open.over, index })}
              onBowler={(bowler) => update(changeOverBowler(inn, open.over, bowler))}
              onReopen={() => update(reopenOver(inn))}
              onDelete={() => update({ ...inn, overs: inn.overs.slice(0, -1) })}
            />
          )}
          {open.sheet === 'more' && (
            <MoreForm
              inn={inn}
              teams={{ batting: match.teams[inn.batting], fielding: match.teams[other.batting] }}
              onEvent={(ball) => update(addBall(inn, ball))}
              onFieldingPenalty={() => commit(penaltyToFielders(match, tab, 5))}
              onTimedOut={(name) => {
                const batters = [...inn.batters, name.trim() || `Batter ${inn.batters.length + 1}`];
                const wicket = { how: 'timed out' as const, out: inn.batters.length, time: Date.now() };
                update(addBall({ ...inn, batters }, { kind: 'none', runs: 0, bowler: null, batter: null, wicket }));
              }}
              onChangeBowler={() => update({ ...inn, overs: inn.overs.map((o, i) => (i === lastOver ? { ...o, bowler: null } : o)) })}
              onOverTotal={(runs, balls) => update(setOverTotal(inn, runs, balls))}
            />
          )}
          {open.sheet === 'name' && (
            <NameForm
              name={inn[open.list][open.index]}
              onSave={(name) => update({ ...inn, [open.list]: inn[open.list].map((n, i) => (i === open.index ? name : n)) })}
            />
          )}
          {open.sheet === 'limits' && (
            <LimitsForm inn={inn} first={tab === 0} onSave={(overs, limit) => commit(setLimits(match, tab, overs, limit))} />
          )}
        </Sheet>
      )}
    </View>
  );
}

function Tab({ label, selected, grow, onPress }: { label: string; selected: boolean; grow?: boolean; onPress: () => void }) {
  const { s, colors } = useStyles();
  return (
    <Pressable accessibilityRole="tab" accessibilityState={{ selected }} onPress={onPress} style={[s.tab, grow && { flex: 1 }, selected && s.tabOn]}>
      <Text numberOfLines={1} style={[s.tabText, selected && { color: colors.onFill }]}>{label}</Text>
    </Pressable>
  );
}

function SinceWicket({ from }: { from: number }) {
  const { s } = useStyles();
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

const useStyles = makeStyles((colors) => ({
  bar: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 12, paddingBottom: 8 },
  tab: { minHeight: 44, paddingHorizontal: 16, justifyContent: 'center', alignItems: 'center', borderRadius: 10, borderWidth: 1, borderColor: colors.line },
  tabOn: { backgroundColor: colors.ink, borderColor: colors.ink },
  tabText: { fontSize: 16, fontWeight: '600', color: colors.ink },
  scoreRow: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingBottom: 8, borderBottomWidth: 1, borderColor: colors.line },
  score: { fontSize: 32, fontWeight: '800', color: colors.ink },
  timer: { fontSize: 28, fontWeight: '700', color: colors.accent, fontVariant: ['tabular-nums'] },
  body: { fontSize: 16, color: colors.ink },
  small: { fontSize: 13, color: colors.muted },
}));
