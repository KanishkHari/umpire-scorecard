import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  addBall, allowedDismissals, availableBatters, ballLabel, batting, bowlerWarnings, bowling, changeOverBowler,
  defaultMaxPerBowler, editBall, editSetup, endOver, extras, formatElapsed, inningsOver, isFreeHit, minutesSincePrevious,
  nearestDay, newMatch, readBackup, oversText, overBalls, overTotals, penaltyToFielders, reopenOver, score, setBowler, setLimits,
  setOverTotal, suggestedBowler, summary, upgrade, wickets, writeBackup,
} from './scoring.ts';

const setup = { teams: ['Reds', 'Blues'], date: 0, tossWonBy: 0, elected: 'bowl', freeHits: true };
const match = () => newMatch('m', setup, 20, 4);
const ready = () => ({ ...match().innings[0], bowlers: ['Ali', 'Bo', 'Cy'], batters: ['Dee', 'Eli', 'Fay'], striker: 0, nonStriker: 1 });

/** Bowls balls written as "." "4" "wd" "wd+1" "nb+4" "nb+1b" "2b" "1lb"; whoever is on strike faces. */
const bowl = (inn, text) => text.split(' ').reduce((i, t) => addBall(i, parse(i, t)), inn);
const parse = (inn, t) => {
  const [, type, runs, from] = t.match(/^(wd|nb)?\+?(\d*)(lb|b)?/);
  return {
    kind: type === 'wd' ? 'wide' : from === 'b' ? 'bye' : from === 'lb' ? 'legbye' : 'bat',
    runs: Number(runs), noBall: type === 'nb' || undefined, bowler: inn.overs.at(-1).bowler, batter: inn.striker,
  };
};
const out = (inn, how, extra = {}, time = 0) =>
  addBall(inn, { ...parse(inn, '.'), ...extra, wicket: { how, out: inn.striker, time, ...extra.wicket } });

test('the over from the brief: dot dot 2 1 4 dot, with a wide extending it', () => {
  let inn = bowl(setBowler(ready(), 0), '. . 2 1 4 .');
  assert.deepEqual([score(inn), oversText(inn), overBalls(inn.overs[0])], [7, '1', 6]);
  inn = bowl(setBowler(ready(), 0), '. . 2 1 4 wd');
  assert.deepEqual([score(inn), oversText(inn)], [8, '0.5']);
  inn = bowl(inn, '.');
  assert.deepEqual([score(inn), oversText(inn), inn.overs[0].balls.length], [8, '1', 7]);
});

test('extras go to the right totals', () => {
  const inn = bowl(setBowler(ready(), 0), 'wd wd+2 nb nb+4 nb+2b 3b 1lb');
  assert.equal(score(inn), 1 + 3 + 1 + 5 + 3 + 3 + 1);
  assert.deepEqual(extras(inn), { wides: 4, noBalls: 3, byes: 5, legByes: 1, penalties: 0, total: 13 });
  assert.equal(bowling(inn, 0).runs, 1 + 3 + 1 + 5 + 1); // byes and leg byes are not the bowler's
  assert.equal(overBalls(inn.overs[0]), 2);
  assert.equal(batting(inn, 0).runs + batting(inn, 1).runs, 4);
  assert.equal(batting(inn, 0).balls + batting(inn, 1).balls, 5); // a no ball is faced, a wide is not
  assert.deepEqual(inn.overs[0].balls.map(ballLabel), ['Wd', 'Wd+2', 'Nb', 'Nb+4', 'Nb+2b', '3b', '1lb']);
});

test('strike changes on odd runs and at the end of an over', () => {
  const start = setBowler(ready(), 0);
  assert.equal(bowl(start, '1').striker, 1);
  assert.equal(bowl(start, '2').striker, 0);
  assert.equal(bowl(start, 'wd').striker, 0);
  assert.equal(bowl(start, 'wd+1').striker, 1);
  assert.equal(bowl(start, '1lb').striker, 1);
  assert.equal(endOver(bowl(start, '. . . . . 1')).striker, 0);
  const inn = endOver(bowl(start, '. . . . . .'));
  assert.equal(inn.striker, 1);
  assert.equal(reopenOver(inn).striker, 0);
});

test('an over ended early still counts as an over', () => {
  const inn = endOver(bowl(setBowler(ready(), 0), '. . . . 4'));
  assert.equal(oversText(inn), '1');
  assert.equal(oversText(setBowler(inn, 1)), '1');
  assert.equal(oversText(bowl(setBowler(inn, 1), '1')), '1.1');
});

test('free hits follow a no ball until a fair ball is bowled', () => {
  const m = match();
  const hit = (text) => isFreeHit(m, bowl(setBowler(ready(), 0), text));
  assert.deepEqual(['nb', 'nb+4 wd', 'nb nb', 'nb .', '.', 'wd'].map(hit), [true, true, true, false, false, false]);
  const inn = bowl(setBowler(ready(), 0), 'nb . .');
  assert.deepEqual([0, 1, 2].map((i) => isFreeHit(m, inn, 0, i)), [false, true, false]);
  assert.equal(isFreeHit({ freeHits: false }, bowl(setBowler(ready(), 0), 'nb')), false);
});

test('only legal dismissals are offered', () => {
  assert.ok(allowedDismissals('normal', false).includes('bowled'));
  assert.ok(allowedDismissals('wide', false).includes('stumped'));
  assert.ok(!allowedDismissals('wide', true).includes('stumped'));
  for (const list of [allowedDismissals('noball', false), allowedDismissals('normal', true)]) {
    assert.ok(list.includes('run out'));
    assert.ok(!list.some((h) => ['bowled', 'caught', 'lbw', 'stumped', 'hit wicket'].includes(h)));
  }
});

test('wickets record score, position, batter and bowler', () => {
  let inn = out(bowl(setBowler(ready(), 0), '4 .'), 'caught', { wicket: { fielder: 'Gus' } });
  assert.deepEqual([inn.striker, inn.nonStriker], [null, 1]);
  const [w] = wickets(inn);
  assert.deepEqual([w.score, w.over, w.ball, w.out], [4, 0, 3, 0]);
  assert.equal(batting(inn, 0).status, 'c Gus b Ali');
  assert.equal(bowling(inn, 0).wickets, 1);
  assert.deepEqual(availableBatters(inn), [2]);
  // A run out counts the completed run, changes ends and is not the bowler's.
  inn = out({ ...inn, striker: 2 }, 'run out', { runs: 1, wicket: { out: 1 } });
  assert.deepEqual([score(inn), wickets(inn)[1].score, bowling(inn, 0).wickets], [5, 5, 1]);
  assert.deepEqual([inn.striker, inn.nonStriker], [null, 2]);
  assert.equal(ballLabel(inn.overs[0].balls.at(-1)), '1W');
});

test('a wicket on a wide keeps the ball count', () => {
  const inn = out(bowl(setBowler(ready(), 0), '. .'), 'stumped', { kind: 'wide' });
  assert.deepEqual([score(inn), oversText(inn), wickets(inn)[0].ball], [1, '0.2', 2]);
});

test('retired hurt is not a wicket and the batter may return', () => {
  const inn = addBall(bowl(setBowler(ready(), 0), '4'), { kind: 'none', runs: 0, bowler: 0, batter: null, wicket: { how: 'retired hurt', out: 0, time: 0 } });
  assert.equal(wickets(inn).length, 0);
  assert.equal(oversText(inn), '0.1');
  assert.equal(batting(inn, 0).status, 'retired hurt');
  assert.ok(availableBatters(inn).includes(0));
  assert.equal(batting({ ...inn, striker: 0 }, 0).status, 'not out');
});

test('penalty runs', () => {
  const inn = addBall(bowl(setBowler(ready(), 0), '1'), { kind: 'penalty', runs: 5, bowler: null, batter: null });
  assert.deepEqual([score(inn), oversText(inn), bowling(inn, 0).runs, inn.striker], [6, '0.1', 1, 1]);
  const m = penaltyToFielders({ ...match(), innings: [inn, match().innings[1]] }, 0, 5);
  assert.equal(score(m.innings[1]), 5); // they start on 5
  const batted = { ...ready(), overs: inn.overs };
  const after = penaltyToFielders({ ...match(), innings: [batted, ready()] }, 1, 5);
  assert.deepEqual([score(after.innings[0]), overTotals(after.innings[0])[0]], [11, 6]); // added at the end
});

test('an over shared by two bowlers', () => {
  let inn = bowl(setBowler(ready(), 0), '1 1');
  inn = setBowler({ ...inn, overs: [{ ...inn.overs[0], bowler: null }] }, 1);
  inn = endOver(bowl(inn, '2 . . .'));
  assert.deepEqual([bowling(inn, 0).text, bowling(inn, 0).runs], ['0.2', 2]);
  assert.deepEqual([bowling(inn, 1).text, bowling(inn, 1).runs], ['0.4', 2]);
  assert.equal(bowlerWarnings(inn, 0).length, 1); // both bowled the previous over
  assert.equal(bowlerWarnings(inn, 1).length, 1);
});

test('maidens allow byes but not wides', () => {
  assert.equal(bowling(endOver(bowl(setBowler(ready(), 0), '. . 4b . . .')), 0).maidens, 1);
  assert.equal(bowling(endOver(bowl(setBowler(ready(), 0), '. . wd . . . .')), 0).maidens, 0);
});

test('bowler warnings and suggestion', () => {
  const over = (inn, b) => endOver(bowl(setBowler(inn, b), '. . . . . .'));
  const two = over(over(ready(), 0), 1);
  assert.equal(suggestedBowler(two), 0);
  assert.equal(suggestedBowler({ ...two, maxPerBowler: 1 }), null);
  assert.match(bowlerWarnings({ ...two, maxPerBowler: 1 }, 0)[0], /already bowled 1 of 1/);
  assert.match(bowlerWarnings(two, 1)[0], /previous over/);
  assert.deepEqual(bowlerWarnings(two, 2), []);
});

test('losing track: an over total fills the gap', () => {
  const inn = setOverTotal(bowl(setBowler(ready(), 0), '1 .'), 9, 6);
  assert.deepEqual([score(inn), oversText(inn), bowling(inn, 0).runs], [9, '1', 9]);
  assert.equal(ballLabel(inn.overs[0].balls.at(-1)), '?8');
});

test('correcting balls updates later totals', () => {
  let inn = endOver(bowl(setBowler(ready(), 0), '. . . . . .'));
  inn = endOver(bowl(setBowler(inn, 1), '1 . . . . .'));
  inn = editBall(inn, 0, 2, { ...inn.overs[0].balls[2], runs: 4 });
  assert.deepEqual(overTotals(inn), [4, 5]);
  assert.equal(editBall(inn, 0, 2, null).overs[0].balls.length, 5);
  assert.equal(editBall(inn, 0, 6, inn.overs[0].balls[2]).overs[0].balls.length, 7);
  assert.equal(bowling(changeOverBowler(inn, 0, 2), 2).runs, 4);
  const batter = inn.striker;
  const gone = editBall(inn, 0, 0, { ...inn.overs[0].balls[0], wicket: { how: 'bowled', out: batter, time: 0 } });
  assert.equal(gone.striker, null);
});

test('innings end', () => {
  assert.equal(inningsOver(ready()), null);
  const last = bowl(setBowler({ ...ready(), maxOvers: 1 }, 0), '. . . . . .');
  assert.equal(inningsOver(last), null); // until the umpire ends the over
  assert.equal(inningsOver(endOver(last)), 'All overs bowled');
  let inn = setBowler(ready(), 0);
  for (let i = 0; i < 10; i++) inn = { ...out(inn, 'bowled'), striker: 0 };
  assert.equal(inningsOver(inn), 'All out');
});

test('minutes between wickets match the clock', () => {
  const s = 1000;
  let inn = setBowler({ ...ready(), start: 12 * 60 * s }, 0);
  inn = { ...out(inn, 'bowled', {}, (14 * 60 + 50) * s), striker: 2 };
  inn = out(inn, 'bowled', {}, 17 * 60 * s);
  assert.deepEqual([0, 1].map((i) => minutesSincePrevious(inn, i)), [2, 3]);
  assert.equal(minutesSincePrevious({ ...inn, start: null }, 0), null);
});

test('setup, limits, dates and elapsed time', () => {
  assert.deepEqual([20, 50, 12, 5, 1].map(defaultMaxPerBowler), [4, 10, 3, 1, 1]);
  assert.deepEqual(match().innings.map((i) => i.batting), [1, 0]);
  assert.deepEqual(editSetup(match(), { ...setup, elected: 'bat' }).innings.map((i) => i.batting), [0, 1]);
  assert.deepEqual(setLimits(match(), 0, 12, 3).innings.map((i) => i.maxOvers), [12, 12]);
  const started = match();
  started.innings[1].start = 1;
  assert.deepEqual(setLimits(started, 0, 12, 3).innings.map((i) => i.maxOvers), [12, 20]);
  const t = (d, h, m) => new Date(2026, 5, d, h, m).getTime();
  assert.equal(nearestDay(t(2, 23, 58), t(2, 0, 5)), t(1, 23, 58));
  assert.deepEqual([0, 65_000, 3_661_000, -5].map(formatElapsed), ['00:00', '01:05', '1:01:01', '00:00']);
});

test('matches saved by the first version open with the same scores', () => {
  const inn = (extra) => ({ batting: 0, maxOvers: 20, maxPerBowler: 4, bowlers: ['Khan', 'Patel'], overs: [], wickets: [], start: 60_000, finish: null, breaks: [], ...extra });
  const old = {
    id: 'old', teams: ['A', 'B'], date: 0, tossWonBy: 0, elected: 'bat',
    innings: [
      inn({ overs: [{ bowler: 0, total: 7, balls: 6 }, { bowler: 1, total: 12, balls: 6 }], wickets: [{ score: 5, over: 0, ball: 4, time: 120_000 }, { score: 14, over: 2, ball: 3, time: 300_000 }] }),
      inn({ batting: 1 }),
    ],
  };
  const m = upgrade(JSON.parse(JSON.stringify(old)));
  const [a, b] = m.innings;
  assert.deepEqual([score(a), oversText(a), overTotals(a)], [14, '2.3', [7, 12, 14]]);
  assert.deepEqual(wickets(a).map((w) => [w.score, w.over, w.ball]), [[5, 0, 4], [14, 2, 3]]);
  assert.deepEqual([bowling(a, 0).runs, bowling(a, 0).text], [7, '1']);
  assert.deepEqual([score(b), oversText(b)], [0, '0']);
  assert.equal(upgrade(m), m);
  // Scoring carries on from there.
  const on = bowl(setBowler({ ...a, batters: ['X', 'Y'], striker: 0, nonStriker: 1 }, 0), '4');
  assert.deepEqual([score(on), oversText(on)], [18, '2.4']);
});

test('summary names the reason for a break', () => {
  const m = match();
  m.innings[0] = { ...ready(), start: 1, breaks: [{ start: null, end: null, reason: 'Rain ' }, { start: null, end: null }] };
  assert.match(summary(m), /Break \(Rain\) – to –\nBreak – to –/);
});

test('summary', () => {
  const m = match();
  m.innings[0] = endOver(out(bowl(setBowler(ready(), 0), '. nb+4 wd 2b . .'), 'bowled'));
  const text = summary(m);
  for (const part of ['Blues: 8 for 1 in 1 overs', 'Dee: 4 (6), b Ali', 'Extras: 4 (1 wd, 1 nb, 2 b)', 'Ali: 0.5-0-6-1', '1. Ali: • Nb+4 Wd 2b • • W = 8', '1-8 Dee (0.5 ov'])
    assert.ok(text.includes(part), `${part}\n---\n${text}`);
  assert.ok(!text.includes('Reds: '));
});

test('a backup reads back exactly, and bad files are refused', () => {
  const m = match();
  let inn = out(bowl(setBowler(ready(), 0), '1 nb+4 wd 2b'), 'caught', { wicket: { fielder: 'Gus' } }, 5);
  inn = setOverTotal({ ...inn, striker: 2, breaks: [{ start: 1, end: null, reason: 'Rain' }] }, 20, 6);
  m.innings[0] = addBall(inn, { kind: 'none', runs: 0, bowler: null, batter: null, wicket: { how: 'retired hurt', out: 2, time: 9 } });
  const text = writeBackup([m]);
  assert.deepEqual(JSON.parse(writeBackup(readBackup(text))), JSON.parse(text));
  assert.equal(readBackup(writeBackup([m, m])).length, 1);
  assert.deepEqual(readBackup(writeBackup([])), []);

  for (const bad of ['', 'hello', 'null', '[]', '{}', '{"app":"other","matches":[]}']) assert.throws(() => readBackup(bad), /not an Umpire/);
  assert.throws(() => readBackup(writeBackup([{ ...m, v: 3 }])), /newer version/);

  for (const id of ['', 'm\0', 'm\0x', '\0m', 'm\n', 'a b']) assert.throws(() => readBackup(writeBackup([{ ...m, id }])), /damaged/, JSON.stringify(id));
  assert.equal(readBackup(writeBackup([{ ...m, id: '1767000000000' }])).length, 1);

  // Removing or spoiling any single required value must be caught.
  const mayBeMissing = ['noBall', 'balls', 'fielder', 'reason', 'at'];
  const paths = [];
  const walk = (x, path) => Object.entries(x).forEach(([k, v]) => {
    paths.push([...path, k]);
    if (v && typeof v === 'object') walk(v, [...path, k]);
  });
  const clean = JSON.parse(text).matches[0];
  walk(clean, []);
  for (const path of paths) {
    for (const bad of [undefined, { odd: 1 }, -1.5]) {
      const copy = structuredClone(clean);
      const last = path.at(-1);
      path.slice(0, -1).reduce((x, k) => x[k], copy)[last] = bad;
      if (bad === undefined && (mayBeMissing.includes(last) || last === 'wicket')) continue;
      if (bad === -1.5 && ['date', 'start', 'end', 'finish', 'time'].includes(last)) continue;
      assert.throws(() => readBackup(writeBackup([copy])), /damaged/, `${path.join('.')} = ${JSON.stringify(bad)}`);
    }
  }
});

test('converted version 1 matches can be exported', () => {
  const old = { batting: 0, maxOvers: 20, maxPerBowler: 4, bowlers: ['Khan'], start: null, finish: null, breaks: [],
    overs: [{ bowler: 0, total: 7, balls: 6 }, { bowler: 0, total: 5, balls: 6 }], wickets: [{ score: 6, over: 0, ball: 4, time: 1 }] };
  const m = upgrade({ id: 'old', teams: ['A', 'B'], date: 0, tossWonBy: 0, elected: 'bat', innings: [old, { ...old, batting: 1 }] });
  assert.equal(readBackup(writeBackup([m])).length, 1);
});
