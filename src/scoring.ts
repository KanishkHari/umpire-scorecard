// All times are epoch milliseconds. Bowlers and batters are indexes into the innings' name lists.

/**
 * What happened. `wide`, `bye` and `legbye` say where `runs` came from. The last three are not deliveries:
 * `penalty` runs, `none` for a batter leaving between balls, and `missed` for balls the umpire lost track of.
 */
const kinds = ['bat', 'wide', 'bye', 'legbye', 'penalty', 'none', 'missed'] as const;
export type BallKind = (typeof kinds)[number];

const hows = [
  'bowled', 'caught', 'lbw', 'run out', 'stumped', 'hit wicket', 'obstructing the field', 'hit the ball twice',
  'timed out', 'retired out', 'retired hurt', 'unknown',
] as const;
export type How = (typeof hows)[number];

/** `at` is only on wickets from version 1 matches, which stored the position instead of the ball. */
export type Dismissal = {
  how: How;
  out: number | null;
  fielder?: string;
  time: number;
  at?: { score: number; over: number; ball: number };
};

/** `runs` leaves out the automatic run for a wide or no ball. `balls` is only used by `missed`. */
export type Ball = {
  kind: BallKind;
  runs: number;
  noBall?: boolean;
  balls?: number;
  bowler: number | null;
  batter: number | null;
  wicket?: Dismissal;
};

/** `bowler` is whoever is bowling now; each ball keeps its own, so an over can be shared. */
export type Over = { bowler: number | null; balls: Ball[]; done: boolean };

export type Break = { start: number | null; end: number | null; reason?: string };

export type Innings = {
  batting: 0 | 1;
  maxOvers: number;
  maxPerBowler: number;
  bowlers: string[];
  batters: string[];
  striker: number | null;
  nonStriker: number | null;
  overs: Over[];
  /** Penalty runs won while fielding, before or after this side batted. */
  penaltyBefore: number;
  penaltyAfter: number;
  start: number | null;
  finish: number | null;
  breaks: Break[];
};

export type Match = {
  v: 2;
  id: string;
  teams: [string, string];
  date: number;
  tossWonBy: 0 | 1;
  elected: 'bat' | 'bowl';
  freeHits: boolean;
  innings: [Innings, Innings];
};

export type Setup = Pick<Match, 'teams' | 'date' | 'tossWonBy' | 'elected' | 'freeHits'>;

// ---------- Match setup ----------

export const defaultMaxPerBowler = (overs: number) => Math.ceil(overs / 5);

const battingFirst = (s: Pick<Setup, 'tossWonBy' | 'elected'>): 0 | 1 =>
  s.elected === 'bat' ? s.tossWonBy : s.tossWonBy === 0 ? 1 : 0;

export function newMatch(id: string, setup: Setup, maxOvers: number, maxPerBowler: number): Match {
  const first = battingFirst(setup);
  const innings = (batting: 0 | 1): Innings => ({
    batting, maxOvers, maxPerBowler, bowlers: [], batters: [], striker: null, nonStriker: null, overs: [],
    penaltyBefore: 0, penaltyAfter: 0, start: null, finish: null, breaks: [],
  });
  return { v: 2, id, ...setup, innings: [innings(first), innings(first === 0 ? 1 : 0)] };
}

/** Changes the match details; a corrected toss also corrects who bats in each innings. */
export function editSetup(match: Match, setup: Setup): Match {
  const first = battingFirst(setup);
  const [a, b] = match.innings;
  return { ...match, ...setup, innings: [{ ...a, batting: first }, { ...b, batting: first === 0 ? 1 : 0 }] };
}

const begun = (inn: Innings) => inn.start !== null || inn.overs.length > 0;

/** Changes one innings' limits. Changing the first also applies to a second that has not begun. */
export function setLimits(match: Match, index: 0 | 1, maxOvers: number, maxPerBowler: number): Match {
  const [a, b] = match.innings;
  const limits = { maxOvers, maxPerBowler };
  return {
    ...match,
    innings: [index === 0 ? { ...a, ...limits } : a, index === 1 || !begun(b) ? { ...b, ...limits } : b],
  };
}

/** Penalty runs to the side in the field go to that side's own innings. */
export function penaltyToFielders(match: Match, battingIndex: 0 | 1, runs: number): Match {
  const add = (inn: Innings): Innings =>
    inn.overs.length ? { ...inn, penaltyAfter: inn.penaltyAfter + runs } : { ...inn, penaltyBefore: inn.penaltyBefore + runs };
  const [a, b] = match.innings;
  return { ...match, innings: battingIndex === 0 ? [a, add(b)] : [add(a), b] };
}

// ---------- One ball ----------

export const isDelivery = (b: Ball) => b.kind === 'bat' || b.kind === 'wide' || b.kind === 'bye' || b.kind === 'legbye';

/** How many of the over's six this uses up: none for a wide, no ball or anything that is not a delivery. */
export const legalBalls = (b: Ball) =>
  b.kind === 'missed' ? (b.balls ?? 0) : isDelivery(b) && b.kind !== 'wide' && !b.noBall ? 1 : 0;

export const ballRuns = (b: Ball) => b.runs + (b.kind === 'wide' || b.noBall ? 1 : 0);

/** Runs charged to the bowler: not byes, leg byes or penalties, but always the extra for a no ball. */
export const conceded = (b: Ball) =>
  b.kind === 'penalty' || b.kind === 'none' ? 0 : b.kind === 'bye' || b.kind === 'legbye' ? (b.noBall ? 1 : 0) : ballRuns(b);

const countsAsWicket = (w?: Dismissal) => !!w && w.how !== 'retired hurt';
const bowlersWickets: How[] = ['bowled', 'caught', 'lbw', 'stumped', 'hit wicket'];
/** Dismissals where completed runs still count. */
export const canScoreRuns = (how: How) => how === 'run out' || how === 'obstructing the field';

export function allowedDismissals(type: 'normal' | 'wide' | 'noball', freeHit: boolean): How[] {
  const always: How[] = ['run out', 'obstructing the field'];
  if (type === 'wide') return freeHit ? always : ['stumped', 'run out', 'hit wicket', 'obstructing the field'];
  if (type === 'noball' || freeHit) return [...always, 'hit the ball twice'];
  return ['bowled', 'caught', 'lbw', 'run out', 'stumped', 'hit wicket', 'obstructing the field', 'hit the ball twice'];
}

/** Short form for the ball row, such as "•", "4", "Wd+1", "Nb+2lb" or "1W". */
export function ballLabel(b: Ball): string {
  if (b.kind === 'penalty') return `P${b.runs}`;
  if (b.kind === 'missed') return `?${b.runs}`;
  if (b.kind === 'none') return countsAsWicket(b.wicket) ? 'W' : 'Ret';
  const from = b.kind === 'bye' ? 'b' : b.kind === 'legbye' ? 'lb' : '';
  const prefix = b.kind === 'wide' ? 'Wd' : b.noBall ? 'Nb' : '';
  const runs = b.runs ? `${prefix && '+'}${b.runs}${from}` : '';
  const text = prefix + runs;
  return b.wicket ? `${text}W` : text || '•';
}

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`;

/** The same ball in words, for lists and VoiceOver. */
export function describeBall(b: Ball): string {
  if (b.kind === 'penalty') return `${b.runs} penalty runs`;
  if (b.kind === 'missed') return `${plural(b.runs, 'run')} from ${plural(b.balls ?? 0, 'ball')} not recorded`;
  if (b.kind === 'none') return b.wicket!.how === 'unknown' ? 'wicket' : b.wicket!.how;
  const from = b.kind === 'bye' ? 'bye' : b.kind === 'legbye' ? 'leg bye' : 'run';
  const type = b.kind === 'wide' ? 'wide' : b.noBall ? 'no ball' : '';
  const runs = b.runs ? plural(b.runs, from) : type || b.wicket ? '' : 'dot ball';
  return [type, runs, b.wicket && `wicket, ${b.wicket.how}`].filter(Boolean).join(', ');
}

// ---------- Totals ----------

const sum = (list: number[]) => list.reduce((a, b) => a + b, 0);

export const overRuns = (o: Over) => sum(o.balls.map(ballRuns));
export const overBalls = (o: Over) => sum(o.balls.map(legalBalls));

/** The team score at the end of each over. */
export function overTotals(inn: Innings): number[] {
  let total = inn.penaltyBefore;
  return inn.overs.map((o) => (total += overRuns(o)));
}

export const score = (inn: Innings) => (overTotals(inn).at(-1) ?? inn.penaltyBefore) + inn.penaltyAfter;

/** Overs bowled, such as "18.3". An over the umpire has ended counts as one, even if it was miscounted. */
export function oversText(inn: Innings): string {
  const last = inn.overs.at(-1);
  if (!last || last.done) return `${inn.overs.length}`;
  const balls = overBalls(last);
  return balls >= 6 ? `${inn.overs.length}` : balls ? `${inn.overs.length - 1}.${balls}` : `${inn.overs.length - 1}`;
}

export type FallenWicket = Dismissal & { score: number; over: number; ball: number; bowler: number | null };

/** Fall of wickets in order. `over` is completed overs, so over 7 ball 3 reads 7.3. */
export function wickets(inn: Innings): FallenWicket[] {
  const out: FallenWicket[] = [];
  let total = inn.penaltyBefore;
  inn.overs.forEach((o, over) => {
    let ball = 0;
    for (const b of o.balls) {
      total += ballRuns(b);
      ball += legalBalls(b);
      if (b.wicket && countsAsWicket(b.wicket)) out.push({ score: total, over, ball, ...b.wicket.at, ...b.wicket, bowler: b.bowler });
    }
  });
  return out;
}

export function extras(inn: Innings) {
  const balls = inn.overs.flatMap((o) => o.balls);
  const of = (kind: BallKind) => sum(balls.filter((b) => b.kind === kind).map((b) => b.runs));
  const wides = sum(balls.filter((b) => b.kind === 'wide').map(ballRuns));
  const noBalls = balls.filter((b) => b.noBall).length;
  const byes = of('bye');
  const legByes = of('legbye');
  const penalties = of('penalty') + inn.penaltyBefore + inn.penaltyAfter;
  return { wides, noBalls, byes, legByes, penalties, total: wides + noBalls + byes + legByes + penalties };
}

/** Minutes from the previous wicket (or the start of the innings), matching the hh:mm times on screen. */
export function minutesSincePrevious(inn: Innings, index: number): number | null {
  const list = wickets(inn);
  const from = index > 0 ? list[index - 1].time : inn.start;
  const minute = (t: number) => Math.floor(t / 60_000);
  return from === null ? null : minute(list[index].time) - minute(from);
}

export const inningsOver = (inn: Innings): 'All out' | 'All overs bowled' | null =>
  wickets(inn).length >= 10 ? 'All out'
    : inn.overs.length >= inn.maxOvers && inn.overs.every((o) => o.done) ? 'All overs bowled'
      : null;

/** After a no ball the next delivery is a free hit, and stays one through any wides or further no balls. */
export function isFreeHit(match: Pick<Match, 'freeHits'>, inn: Innings, over = inn.overs.length, ball = 0): boolean {
  if (!match.freeHits) return false;
  const before = inn.overs.flatMap((o, i) => (i < over ? o.balls : i === over ? o.balls.slice(0, ball) : []));
  for (const b of before.filter(isDelivery).reverse()) {
    if (b.noBall) return true;
    if (b.kind !== 'wide') return false;
  }
  return false;
}

// ---------- Players ----------

const bowledIn = (o: Over, bowler: number) =>
  o.bowler === bowler || o.balls.some((b) => b.bowler === bowler && (isDelivery(b) || b.kind === 'missed'));

export type BowlerOver = { over: number; runs: number; balls: number };

export function bowling(inn: Innings, bowler: number) {
  const overs: BowlerOver[] = [];
  let maidens = 0;
  let taken = 0;
  inn.overs.forEach((o, i) => {
    if (!bowledIn(o, bowler)) return;
    const mine = o.balls.filter((b) => b.bowler === bowler);
    const runs = sum(mine.map(conceded));
    const balls = sum(mine.map(legalBalls));
    overs.push({ over: i + 1, runs, balls });
    taken += mine.filter((b) => b.wicket && bowlersWickets.includes(b.wicket.how)).length;
    if (o.done && runs === 0 && balls >= 6 && !mine.some((b) => b.kind === 'missed')) maidens++;
  });
  const balls = sum(overs.map((o) => o.balls));
  const text = balls % 6 ? `${Math.floor(balls / 6)}.${balls % 6}` : `${balls / 6}`;
  return { overs, text, maidens, runs: sum(overs.map((o) => o.runs)), wickets: taken };
}

export function batting(inn: Innings, batter: number) {
  const events = inn.overs.flatMap((o) => o.balls);
  const faced = events.filter((b) => b.batter === batter && isDelivery(b) && b.kind !== 'wide');
  const left = events.filter((b) => b.wicket?.out === batter).at(-1);
  const atCrease = inn.striker === batter || inn.nonStriker === batter;
  return {
    runs: sum(faced.filter((b) => b.kind === 'bat').map((b) => b.runs)),
    balls: faced.length,
    out: countsAsWicket(left?.wicket),
    status: atCrease || !left ? 'not out' : dismissalText(inn, left),
  };
}

function dismissalText(inn: Innings, b: Ball): string {
  const { how, fielder } = b.wicket!;
  const by = b.bowler === null ? '' : ` b ${inn.bowlers[b.bowler]}`;
  if (how === 'bowled') return by.trim() || how;
  if (how === 'caught') return `c ${fielder || '?'}${by}`;
  if (how === 'stumped') return `st ${fielder || '?'}${by}`;
  if (how === 'lbw' || how === 'hit wicket') return how + by;
  return how === 'run out' && fielder ? `run out (${fielder})` : how;
}

/** Batters who could come in: neither batting nor out. Someone who retired hurt may return. */
export const availableBatters = (inn: Innings) =>
  inn.batters.map((_, i) => i).filter((i) => i !== inn.striker && i !== inn.nonStriker && !batting(inn, i).out);

/** Whoever bowled the over before last, if they have overs left: ends usually alternate. */
export function suggestedBowler(inn: Innings): number | null {
  const last = inn.overs.at(-1);
  const bowler = last?.done ? (inn.overs.at(-2)?.bowler ?? null) : null;
  return bowler !== null && bowlerWarnings(inn, bowler).length === 0 ? bowler : null;
}

/** Reasons to double-check who bowls next (or takes over this over). The umpire may go ahead anyway. */
export function bowlerWarnings(inn: Innings, bowler: number): string[] {
  const last = inn.overs.at(-1);
  const index = last && !last.done ? inn.overs.length - 1 : inn.overs.length;
  const bowled = inn.overs.filter((o, i) => i !== index && bowledIn(o, bowler)).length;
  const name = inn.bowlers[bowler];
  const out: string[] = [];
  if (bowled >= inn.maxPerBowler) out.push(`${name} has already bowled ${bowled} of ${inn.maxPerBowler} overs.`);
  if (index > 0 && bowledIn(inn.overs[index - 1], bowler)) out.push(`${name} also bowled the previous over.`);
  return out;
}

// ---------- Scoring ----------

const swap = (inn: Innings): Innings => ({ ...inn, striker: inn.nonStriker, nonStriker: inn.striker });
export const swapEnds = swap;

/** Someone given out cannot still be batting, for example after a correction. */
function clearDismissed(inn: Innings): Innings {
  const keep = (i: number | null) => (i !== null && batting(inn, i).out ? null : i);
  return { ...inn, striker: keep(inn.striker), nonStriker: keep(inn.nonStriker) };
}

const withLastOver = (inn: Innings, change: (o: Over) => Over): Innings => ({
  ...inn,
  overs: inn.overs.map((o, i) => (i === inn.overs.length - 1 ? change(o) : o)),
});

/** Records the next ball or event: odd runs change the strike, and a batter who leaves makes a gap. */
export function addBall(inn: Innings, ball: Ball): Innings {
  let next = withLastOver(inn, (o) => ({ ...o, balls: [...o.balls, ball] }));
  if (isDelivery(ball) && ball.runs % 2) next = swap(next);
  const gone = ball.wicket?.out ?? null;
  if (gone === null) return next;
  return {
    ...next,
    striker: next.striker === gone ? null : next.striker,
    nonStriker: next.nonStriker === gone ? null : next.nonStriker,
  };
}

export const endOver = (inn: Innings) => swap(withLastOver(inn, (o) => ({ ...o, done: true })));
export const reopenOver = (inn: Innings) => swap(withLastOver(inn, (o) => ({ ...o, done: false })));

/** Starts the next over, or hands the current one to another bowler. */
export function setBowler(inn: Innings, bowler: number): Innings {
  const last = inn.overs.at(-1);
  if (!last || last.done) return { ...inn, overs: [...inn.overs, { bowler, balls: [], done: false }] };
  return withLastOver(inn, (o) => ({
    ...o,
    bowler,
    balls: o.balls.map((b) => (b.bowler === null ? { ...b, bowler } : b)),
  }));
}

/** Puts a batter in the empty place, the striker's first. */
export const setBatter = (inn: Innings, batter: number): Innings =>
  inn.striker === null ? { ...inn, striker: batter } : { ...inn, nonStriker: batter };

/** Adds the difference when the umpire knows an over's total but not every ball. */
export function setOverTotal(inn: Innings, runs: number, balls: number): Innings {
  return withLastOver(inn, (o) => {
    const missed: Ball = { kind: 'missed', runs: runs - overRuns(o), balls: balls - overBalls(o), bowler: o.bowler, batter: null };
    return { ...o, balls: [...o.balls, missed] };
  });
}

/** Corrects one ball, adds one at the end of the over, or deletes one (null). The strike is left alone. */
export function editBall(inn: Innings, over: number, index: number, ball: Ball | null): Innings {
  return clearDismissed({
    ...inn,
    overs: inn.overs.map((o, i) =>
      i === over ? { ...o, balls: [...o.balls.slice(0, index), ...(ball ? [ball] : []), ...o.balls.slice(index + 1)] } : o,
    ),
  });
}

/** Corrects who bowled an over. Balls bowled by someone else in a shared over are left alone. */
export const changeOverBowler = (inn: Innings, over: number, bowler: number): Innings => ({
  ...inn,
  overs: inn.overs.map((o, i) =>
    i === over ? { ...o, bowler, balls: o.balls.map((b) => (b.bowler === o.bowler ? { ...b, bowler } : b)) } : o,
  ),
});

// ---------- Matches saved by version 1 ----------

type OldInnings = Pick<Innings, 'batting' | 'maxOvers' | 'maxPerBowler' | 'bowlers' | 'start' | 'finish' | 'breaks'> & {
  overs: { bowler: number; total: number; balls: number }[];
  wickets: { score: number; over: number; ball: number; time: number }[];
};
type OldMatch = Omit<Match, 'v' | 'freeHits' | 'innings'> & { v?: undefined; innings: [OldInnings, OldInnings] };

function upgradeInnings(old: OldInnings): Innings {
  const { overs: oldOvers, wickets: oldWickets, ...rest } = old;
  const count = Math.max(oldOvers.length, ...oldWickets.map((w) => w.over + 1));
  let total = 0;
  const overs = Array.from({ length: count }, (_, i): Over => {
    const o = oldOvers[i];
    const fell = oldWickets.filter((w) => w.over === i);
    const end = o?.total ?? fell.at(-1)?.score ?? total;
    const bowler = o?.bowler ?? null;
    const missed: Ball = { kind: 'missed', runs: end - total, balls: o?.balls ?? fell.at(-1)?.ball ?? 0, bowler, batter: null };
    total = end;
    const events = fell.map(({ time, ...at }): Ball => ({
      kind: 'none', runs: 0, bowler, batter: null, wicket: { how: 'unknown', out: null, time, at },
    }));
    return { bowler, balls: [missed, ...events], done: i < count - 1 || o?.balls === 6 };
  });
  return { ...rest, batters: [], striker: null, nonStriker: null, overs, penaltyBefore: 0, penaltyAfter: 0 };
}

/** Opens a saved match of either version. */
export function upgrade(saved: Match | OldMatch): Match {
  if (saved.v === 2) return saved;
  const [a, b] = saved.innings;
  return { ...saved, v: 2, freeHits: true, innings: [upgradeInnings(a), upgradeInnings(b)] };
}

// ---------- Backup files ----------

const APP = 'umpire-scorecard';

export const writeBackup = (matches: Match[]) => JSON.stringify({ app: APP, matches });

/** Reads a backup file, or throws a message for the umpire. Checks everything: a bad match would crash the app on opening. */
export function readBackup(text: string): Match[] {
  let file: any;
  try {
    file = JSON.parse(text);
  } catch {
    // reported below
  }
  if (file?.app !== APP || !Array.isArray(file.matches)) throw new Error('This is not an Umpire Scorecard export.');
  if (file.matches.some((m: any) => m?.v > 2)) throw new Error('This file was made by a newer version of the app. Update the app first.');
  if (!file.matches.every(isMatch)) throw new Error('This file is damaged, so nothing was imported.');
  return [...new Map<string, Match>(file.matches.map((m: Match) => [m.id, m])).values()];
}

const isText = (x: any) => typeof x === 'string';
const isWhole = (x: any, min = -9999, max = 9999) => Number.isInteger(x) && x >= min && x <= max;
const isTime = (x: any) => Number.isFinite(x) && Math.abs(x) <= 8.64e15; // the range of a Date
const isIndex = (x: any, list: unknown[]) => x === null || isWhole(x, 0, list.length - 1);
const isList = (x: any, check: (item: any) => boolean) => Array.isArray(x) && x.every(check);
const optional = (x: any, check: (x: any) => boolean) => x === undefined || check(x);

// The ID is part of the storage key. Phones cut a key at a null character, so it could name another match or none.
const isId = (x: any) => isText(x) && /^\w+$/.test(x);

const isMatch = (m: any) =>
  m?.v === 2 && isId(m.id) && isList(m.teams, isText) && m.teams.length === 2 && isTime(m.date) &&
  isWhole(m.tossWonBy, 0, 1) && ['bat', 'bowl'].includes(m.elected) && typeof m.freeHits === 'boolean' &&
  isList(m.innings, isInnings) && m.innings.length === 2;

const isInnings = (i: any) =>
  isWhole(i?.batting, 0, 1) && isWhole(i.maxOvers, 1) && isWhole(i.maxPerBowler, 1) &&
  isList(i.bowlers, isText) && isList(i.batters, isText) && isIndex(i.striker, i.batters) && isIndex(i.nonStriker, i.batters) &&
  isWhole(i.penaltyBefore) && isWhole(i.penaltyAfter) && (i.start === null || isTime(i.start)) && (i.finish === null || isTime(i.finish)) &&
  isList(i.breaks, (b) => !!b && [b.start, b.end].every((t) => t === null || isTime(t)) && optional(b.reason, isText)) &&
  isList(i.overs, (o) => isIndex(o?.bowler, i.bowlers) && typeof o.done === 'boolean' && isList(o.balls, (b) => isBall(b, i)));

const isBall = (b: any, i: Innings) =>
  kinds.includes(b?.kind) && isWhole(b.runs) && optional(b.noBall, (x) => typeof x === 'boolean') && optional(b.balls, isWhole) &&
  isIndex(b.bowler, i.bowlers) && isIndex(b.batter, i.batters) && (b.kind === 'none' ? isWicket(b.wicket, i) : optional(b.wicket, (w) => isWicket(w, i)));

const isWicket = (w: any, i: Innings) =>
  hows.includes(w?.how) && isIndex(w.out, i.batters) && optional(w.fielder, isText) && isTime(w.time) &&
  optional(w.at, (at) => !!at && [at.score, at.over, at.ball].every((n) => isWhole(n)));

// ---------- Text ----------

/** A time picker keeps the old date, so editing 00:05 to 23:58 would land a day late. */
export function nearestDay(picked: number, previous: number): number {
  const d = new Date(picked);
  const days = Math.round((previous - picked) / 86_400_000);
  d.setDate(d.getDate() + days);
  return d.getTime();
}

export const formatTime = (t: number | null) =>
  t === null ? '–' : new Date(t).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });

export const formatDate = (t: number) =>
  new Date(t).toLocaleDateString([], { day: 'numeric', month: 'short', year: 'numeric' });

export const formatElapsed = (ms: number) => {
  const s = Math.max(0, Math.floor(ms / 1000));
  const two = (n: number) => String(n).padStart(2, '0');
  const h = Math.floor(s / 3600);
  return `${h ? `${h}:` : ''}${two(Math.floor(s / 60) % 60)}:${two(s % 60)}`;
};

export function extrasText(inn: Innings): string {
  const e = extras(inn);
  const parts = [[e.wides, 'wd'], [e.noBalls, 'nb'], [e.byes, 'b'], [e.legByes, 'lb'], [e.penalties, 'pen']] as const;
  const detail = parts.filter(([n]) => n).map(([n, name]) => `${n} ${name}`).join(', ');
  return detail ? `${e.total} (${detail})` : '0';
}

export function summary(match: Match): string {
  const { teams } = match;
  const lines = [
    `${teams[0]} vs ${teams[1]}, ${formatDate(match.date)}`,
    `Toss: ${teams[match.tossWonBy]}, elected to ${match.elected}`,
  ];
  for (const inn of match.innings) {
    if (!begun(inn)) continue;
    const fell = wickets(inn);
    const totals = overTotals(inn);
    lines.push(
      '',
      `${teams[inn.batting]}: ${score(inn)} for ${fell.length} in ${oversText(inn)} overs (max ${inn.maxOvers})`,
      `Start ${formatTime(inn.start)}, finish ${formatTime(inn.finish)}`,
      ...inn.breaks.map((b) => `Break${b.reason?.trim() ? ` (${b.reason.trim()})` : ''} ${formatTime(b.start)} to ${formatTime(b.end)}`),
    );
    if (inn.batters.length) lines.push('', 'Batting:');
    inn.batters.forEach((name, i) => {
      const s = batting(inn, i);
      lines.push(`${name}: ${s.runs} (${s.balls}), ${s.status}`);
    });
    lines.push(`Extras: ${extrasText(inn)}`);
    if (inn.bowlers.length) lines.push('', 'Bowling (overs-maidens-runs-wickets):');
    inn.bowlers.forEach((name, i) => {
      const s = bowling(inn, i);
      if (s.overs.length) lines.push(`${name}: ${s.text}-${s.maidens}-${s.runs}-${s.wickets}`);
    });
    if (inn.overs.length) lines.push('', 'Overs:');
    inn.overs.forEach((o, i) => {
      const name = o.bowler === null ? '' : ` ${inn.bowlers[o.bowler]}`;
      lines.push(`${i + 1}.${name}: ${o.balls.map(ballLabel).join(' ')} = ${totals[i]}`);
    });
    if (fell.length) lines.push('', 'Fall of wickets:');
    fell.forEach((w, i) => {
      const gap = minutesSincePrevious(inn, i);
      const since = gap === null ? '' : `, ${gap} min after ${i ? 'previous' : 'start'}`;
      const name = w.out === null ? '' : ` ${inn.batters[w.out]}`;
      lines.push(`${i + 1}-${w.score}${name} (${w.over}.${w.ball} ov, ${formatTime(w.time)}${since})`);
    });
  }
  return lines.join('\n');
}
