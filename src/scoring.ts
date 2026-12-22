// All times are epoch milliseconds.

/** One over. `total` is the team score when it ended; `balls` < 6 means a part over. */
export type Over = { bowler: number; total: number; balls: number };

/** `over` is the number of completed overs when the wicket fell, `ball` is 1-6 within the next one. */
export type Wicket = { score: number; over: number; ball: number; time: number };

export type Break = { start: number | null; end: number | null };

export type Innings = {
  batting: 0 | 1;
  maxOvers: number;
  maxPerBowler: number;
  bowlers: string[];
  overs: Over[];
  wickets: Wicket[];
  start: number | null;
  finish: number | null;
  breaks: Break[];
};

export type Match = {
  id: string;
  teams: [string, string];
  date: number;
  tossWonBy: 0 | 1;
  elected: 'bat' | 'bowl';
  innings: [Innings, Innings];
};

export type Setup = Pick<Match, 'teams' | 'date' | 'tossWonBy' | 'elected'>;

export const defaultMaxPerBowler = (overs: number) => Math.ceil(overs / 5);

const battingFirst = (s: Setup): 0 | 1 =>
  s.elected === 'bat' ? s.tossWonBy : s.tossWonBy === 0 ? 1 : 0;

export function newMatch(id: string, setup: Setup, maxOvers: number, maxPerBowler: number): Match {
  const first = battingFirst(setup);
  const innings = (batting: 0 | 1): Innings => ({
    batting,
    maxOvers,
    maxPerBowler,
    bowlers: [],
    overs: [],
    wickets: [],
    start: null,
    finish: null,
    breaks: [],
  });
  return { id, ...setup, innings: [innings(first), innings(first === 0 ? 1 : 0)] };
}

/** Changes the match details; a corrected toss also corrects who bats in each innings. */
export function editSetup(match: Match, setup: Setup): Match {
  const first = battingFirst(setup);
  const [a, b] = match.innings;
  return {
    ...match,
    ...setup,
    innings: [
      { ...a, batting: first },
      { ...b, batting: first === 0 ? 1 : 0 },
    ],
  };
}

/** Changes one innings' limits. Changing the first also applies to a second that has not begun. */
export function setLimits(match: Match, index: 0 | 1, maxOvers: number, maxPerBowler: number): Match {
  const [a, b] = match.innings;
  const limits = { maxOvers, maxPerBowler };
  const secondBegun = b.start !== null || b.overs.length > 0 || b.wickets.length > 0;
  return {
    ...match,
    innings: [
      index === 0 ? { ...a, ...limits } : a,
      index === 1 || !secondBegun ? { ...b, ...limits } : b,
    ],
  };
}

export const score = (inn: Innings) =>
  Math.max(0, inn.overs.at(-1)?.total ?? 0, inn.wickets.at(-1)?.score ?? 0);

/** Overs bowled as "18.3", from the later of the last over and the last wicket. */
export function oversText(inn: Innings): string {
  const last = inn.overs.at(-1);
  const byOvers = last ? (inn.overs.length - 1) * 6 + last.balls : 0;
  const w = inn.wickets.at(-1);
  const balls = Math.max(byOvers, w ? w.over * 6 + w.ball : 0);
  return balls % 6 ? `${Math.floor(balls / 6)}.${balls % 6}` : `${balls / 6}`;
}

export const runsInOver = (inn: Innings, i: number) =>
  inn.overs[i].total - (i > 0 ? inn.overs[i - 1].total : 0);

export type BowlerOver = { over: number; runs: number; balls: number };

/** The overs a bowler has bowled, with `over` counted from 1. */
export const bowlerOvers = (inn: Innings, bowler: number): BowlerOver[] =>
  inn.overs.flatMap((o, i) =>
    o.bowler === bowler ? [{ over: i + 1, runs: runsInOver(inn, i), balls: o.balls }] : [],
  );

/** Whoever bowled the over before last, if they have overs left: ends usually alternate. */
export function suggestedBowler(inn: Innings): number | null {
  const o = inn.overs.at(-2);
  return o && bowlerOvers(inn, o.bowler).length < inn.maxPerBowler ? o.bowler : null;
}

/** Reasons to double-check an over about to be saved at `index`. The umpire may save it anyway. */
export function overWarnings(inn: Innings, index: number, over: Over): string[] {
  const out: string[] = [];
  const name = inn.bowlers[over.bowler];
  const others = inn.overs.filter((o, i) => i !== index && o.bowler === over.bowler).length;
  if (others >= inn.maxPerBowler) out.push(`${name} has already bowled ${others} of ${inn.maxPerBowler} overs.`);
  if (inn.overs[index - 1]?.bowler === over.bowler) out.push(`${name} also bowled the previous over.`);
  if (inn.overs[index + 1]?.bowler === over.bowler) out.push(`${name} also bowled the next over.`);

  const before = Math.max(
    inn.overs[index - 1]?.total ?? 0,
    ...inn.wickets.filter((w) => w.over <= index).map((w) => w.score),
  );
  if (over.total < before) out.push(`The score had already reached ${before}.`);
  const after = Math.min(
    inn.overs[index + 1]?.total ?? Infinity,
    ...inn.wickets.filter((w) => w.over > index).map((w) => w.score),
  );
  if (over.total > after) out.push(`The score was only ${after} later in the innings.`);
  return out;
}

/** As `overWarnings`, for a wicket. */
export function wicketWarnings(inn: Innings, index: number, w: Wicket): string[] {
  const out: string[] = [];
  const prev = inn.wickets[index - 1];
  const next = inn.wickets[index + 1];
  const before = Math.max(prev?.score ?? 0, inn.overs[w.over - 1]?.total ?? 0);
  if (w.score < before) out.push(`The score had already reached ${before}.`);
  const after = Math.min(next?.score ?? Infinity, inn.overs[w.over]?.total ?? Infinity);
  if (w.score > after) out.push(`The score was only ${after} later in the innings.`);
  const ball = (x: Wicket) => x.over * 6 + x.ball;
  if (prev && ball(w) < ball(prev)) out.push('This is earlier than the previous wicket.');
  if (next && ball(w) > ball(next)) out.push('This is later than the next wicket.');
  return out;
}

/** Minutes from the previous wicket (or the start of the innings), matching the hh:mm times on screen. */
export function minutesSincePrevious(inn: Innings, index: number): number | null {
  const from = index > 0 ? inn.wickets[index - 1].time : inn.start;
  const minute = (t: number) => Math.floor(t / 60_000);
  return from === null ? null : minute(inn.wickets[index].time) - minute(from);
}

/** Removes a bowler who has no overs, keeping everyone else's overs attached to them. */
export function removeBowler(inn: Innings, bowler: number): Innings {
  return {
    ...inn,
    bowlers: inn.bowlers.filter((_, i) => i !== bowler),
    overs: inn.overs.map((o) => (o.bowler > bowler ? { ...o, bowler: o.bowler - 1 } : o)),
  };
}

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

export function summary(match: Match): string {
  const { teams } = match;
  const lines = [
    `${teams[0]} vs ${teams[1]}, ${formatDate(match.date)}`,
    `Toss: ${teams[match.tossWonBy]}, elected to ${match.elected}`,
  ];
  for (const inn of match.innings) {
    if (!inn.start && !inn.overs.length && !inn.wickets.length) continue;
    lines.push(
      '',
      `${teams[inn.batting]}: ${score(inn)} for ${inn.wickets.length} in ${oversText(inn)} overs (max ${inn.maxOvers})`,
      `Start ${formatTime(inn.start)}, finish ${formatTime(inn.finish)}`,
      ...inn.breaks.map((b) => `Break ${formatTime(b.start)} to ${formatTime(b.end)}`),
    );
    if (inn.overs.length) lines.push('', 'Score after each over:', inn.overs.map((o, i) => `${i + 1}: ${o.total}`).join(', '));
    if (inn.bowlers.length) lines.push('', 'Bowling:');
    inn.bowlers.forEach((name, b) => {
      const list = bowlerOvers(inn, b);
      const detail = list.map((o) => `over ${o.over}${o.balls < 6 ? ` (${o.balls} balls)` : ''}: ${o.runs}`);
      lines.push(`${name}: ${detail.join(', ') || 'no overs'}`);
    });
    if (inn.wickets.length) lines.push('', 'Fall of wickets:');
    inn.wickets.forEach((w, i) => {
      const gap = minutesSincePrevious(inn, i);
      const since = gap === null ? '' : `, ${gap} min after ${i ? 'previous' : 'start'}`;
      lines.push(`${i + 1}-${w.score} (${w.over}.${w.ball} ov, ${formatTime(w.time)}${since})`);
    });
  }
  return lines.join('\n');
}
