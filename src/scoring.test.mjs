import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  bowlerOvers, defaultMaxPerBowler, editSetup, formatElapsed, minutesSincePrevious, nearestDay, newMatch,
  oversText, overWarnings, removeBowler, score, setLimits, suggestedBowler, summary, wicketWarnings,
} from './scoring.ts';

const setup = { teams: ['Reds', 'Blues'], date: 0, tossWonBy: 0, elected: 'bowl' };
const match = () => newMatch('m', setup, 20, 4);
const over = (bowler, total, balls = 6) => ({ bowler, total, balls });
const innings = (extra) => ({ ...match().innings[0], bowlers: ['Ali', 'Bo', 'Cy'], ...extra });

test('bowler limit is a fifth of the overs, rounded up', () => {
  assert.deepEqual([20, 50, 12, 5, 1].map(defaultMaxPerBowler), [4, 10, 3, 1, 1]);
});

test('toss decides who bats first, and correcting it swaps the innings', () => {
  assert.deepEqual(match().innings.map((i) => i.batting), [1, 0]);
  const fixed = editSetup(match(), { ...setup, elected: 'bat' });
  assert.deepEqual(fixed.innings.map((i) => i.batting), [0, 1]);
});

test('first-innings limits carry to the second only before it begins', () => {
  assert.deepEqual(setLimits(match(), 0, 12, 3).innings.map((i) => i.maxOvers), [12, 12]);
  assert.deepEqual(setLimits(match(), 1, 12, 3).innings.map((i) => i.maxOvers), [20, 12]);
  const begun = match();
  begun.innings[1].start = 1;
  assert.deepEqual(setLimits(begun, 0, 12, 3).innings.map((i) => i.maxOvers), [12, 20]);
});

test('score and overs follow the latest over or wicket', () => {
  assert.equal(score(innings({})), 0);
  assert.equal(oversText(innings({})), '0');
  const inn = innings({ overs: [over(0, 5), over(1, 9)] });
  assert.equal(oversText(inn), '2');
  const w = { ...inn, wickets: [{ score: 12, over: 2, ball: 3, time: 0 }] };
  assert.equal(score(w), 12);
  assert.equal(oversText(w), '2.3');
  assert.equal(oversText({ ...w, overs: [...w.overs, over(0, 14)] }), '3');
  assert.equal(oversText(innings({ overs: [over(0, 5), over(1, 9, 4)] })), '1.4');
});

test('bowler figures come from the running totals', () => {
  const inn = innings({ overs: [over(0, 5), over(1, 9), over(0, 9)] });
  assert.deepEqual(bowlerOvers(inn, 0), [{ over: 1, runs: 5, balls: 6 }, { over: 3, runs: 0, balls: 6 }]);
});

test('suggests the bowler from the same end until they are bowled out', () => {
  const inn = innings({ overs: [over(0, 5), over(1, 9)] });
  assert.equal(suggestedBowler(inn), 0);
  assert.equal(suggestedBowler({ ...inn, maxPerBowler: 1 }), null);
  assert.equal(suggestedBowler(innings({})), null);
});

test('over warnings', () => {
  const inn = innings({ maxPerBowler: 1, overs: [over(0, 5), over(1, 9)] });
  assert.deepEqual(overWarnings(inn, 2, over(2, 9)), []);
  assert.equal(overWarnings(inn, 2, over(1, 12)).length, 2); // over limit and consecutive
  assert.match(overWarnings(inn, 2, over(2, 8))[0], /already reached 9/);
  assert.match(overWarnings(inn, 0, over(0, 10))[0], /only 9 later/);
  assert.deepEqual(overWarnings(inn, 1, over(1, 9)), []); // re-saving an over does not count it twice
  const w = { ...inn, wickets: [{ score: 14, over: 2, ball: 1, time: 0 }] };
  assert.match(overWarnings(w, 2, over(2, 13))[0], /already reached 14/);
  assert.match(overWarnings(w, 1, over(1, 15))[0], /only 14 later/);
});

test('wicket warnings', () => {
  const inn = innings({ overs: [over(0, 5), over(1, 9)], wickets: [{ score: 7, over: 1, ball: 4, time: 0 }] });
  const w = (score, over, ball) => ({ score, over, ball, time: 0 });
  assert.deepEqual(wicketWarnings(inn, 1, w(9, 2, 1)), []);
  assert.match(wicketWarnings(inn, 1, w(8, 2, 1))[0], /already reached 9/);
  assert.match(wicketWarnings(inn, 0, w(10, 1, 4))[0], /only 9 later/);
  assert.match(wicketWarnings(inn, 1, w(8, 1, 2))[0], /earlier than the previous/);
});

test('minutes between wickets, the first from the start of the innings', () => {
  const at = (min) => ({ score: 0, over: 0, ball: 1, time: min * 60_000 });
  const inn = innings({ start: 60_000, wickets: [at(13), at(15)] });
  assert.deepEqual([0, 1].map((i) => minutesSincePrevious(inn, i)), [12, 2]);
  assert.equal(minutesSincePrevious({ ...inn, start: null }, 0), null);
  const late = innings({ start: 12 * 60_000, wickets: [{ ...at(14), time: 14 * 60_000 + 50_000 }] });
  assert.equal(minutesSincePrevious(late, 0), 2); // 3:12 to 3:14 reads as 2, whatever the seconds
});

test('removing a bowler keeps overs with the right people', () => {
  const inn = removeBowler(innings({ overs: [over(0, 5), over(2, 9)] }), 1);
  assert.deepEqual(inn.bowlers, ['Ali', 'Cy']);
  assert.deepEqual(inn.overs.map((o) => inn.bowlers[o.bowler]), ['Ali', 'Cy']);
});

test('editing a time across midnight picks the nearest day', () => {
  const t = (d, h, m) => new Date(2026, 5, d, h, m).getTime();
  assert.equal(nearestDay(t(2, 23, 58), t(2, 0, 5)), t(1, 23, 58));
  assert.equal(nearestDay(t(1, 0, 5), t(1, 23, 58)), t(2, 0, 5));
  assert.equal(nearestDay(t(1, 14, 40), t(1, 14, 35)), t(1, 14, 40));
});

test('elapsed time', () => {
  assert.deepEqual([0, 65_000, 3_661_000, -5].map(formatElapsed), ['00:00', '01:05', '1:01:01', '00:00']);
});

test('summary covers an innings and skips one not begun', () => {
  const m = match();
  m.innings[0] = innings({ batting: 1, overs: [over(0, 5), over(1, 9, 3)], wickets: [{ score: 9, over: 1, ball: 3, time: 0 }] });
  const text = summary(m);
  assert.match(text, /Blues: 9 for 1 in 1\.3 overs/);
  assert.match(text, /Bo: over 2 \(3 balls\): 4/);
  assert.match(text, /1-9 \(1\.3 ov/);
  assert.doesNotMatch(text, /Reds: /);
});
