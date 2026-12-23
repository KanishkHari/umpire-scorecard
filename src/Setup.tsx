import { useState } from 'react';
import { ScrollView, Text, View } from 'react-native';
import { defaultMaxPerBowler, editSetup, newMatch, type Match } from './scoring';
import { Button, Choice, makeStyles, Field, parseWhole, When } from './ui';

type Props = { match?: Match; onSave: (match: Match) => void; onCancel: () => void };

export function Setup({ match, onSave, onCancel }: Props) {
  const { s } = useStyles();
  const [teamA, setTeamA] = useState(match?.teams[0] ?? '');
  const [teamB, setTeamB] = useState(match?.teams[1] ?? '');
  const [date, setDate] = useState(match?.date ?? Date.now());
  const [oversText, setOversText] = useState('20');
  const [limitText, setLimitText] = useState<string | null>(null); // null until changed from the default
  const [tossWonBy, setTossWonBy] = useState<0 | 1 | null>(match?.tossWonBy ?? null);
  const [elected, setElected] = useState<'bat' | 'bowl' | null>(match?.elected ?? null);
  const [freeHits, setFreeHits] = useState(match?.freeHits ?? true);

  const overs = parseWhole(oversText);
  const limit = limitText === null ? overs && defaultMaxPerBowler(overs) : parseWhole(limitText);
  const a = teamA.trim();
  const b = teamB.trim();
  const ready = a && b && overs && limit && tossWonBy !== null && elected;

  const save = () => {
    if (!ready) return;
    const setup = { teams: [a, b] as [string, string], date, tossWonBy, elected, freeHits };
    onSave(match ? editSetup(match, setup) : newMatch(String(Date.now()), setup, overs, limit));
  };

  return (
    <ScrollView automaticallyAdjustKeyboardInsets keyboardShouldPersistTaps="handled" contentContainerStyle={s.page}>
      <View style={s.row}>
        <Text accessibilityRole="header" style={s.title}>{match ? 'Match details' : 'New match'}</Text>
        <Button kind="plain" label="Cancel" onPress={onCancel} />
      </View>
      <Field label="First team" value={teamA} onChangeText={setTeamA} autoCapitalize="words" autoCorrect={false} />
      <Field label="Second team" value={teamB} onChangeText={setTeamB} autoCapitalize="words" autoCorrect={false} />
      <View style={s.row}>
        <Text style={s.label}>Date</Text>
        <When label="Date" mode="date" value={date} onChange={setDate} />
      </View>
      {!match && (
        <View style={s.row}>
          <View style={{ flex: 1 }}>
            <Field label="Overs per innings" value={oversText} onChangeText={setOversText} keyboardType="number-pad" selectTextOnFocus />
          </View>
          <View style={{ flex: 1 }}>
            <Field label="Max per bowler" value={limitText ?? String(limit || '')} onChangeText={setLimitText} keyboardType="number-pad" selectTextOnFocus />
          </View>
        </View>
      )}
      <Choice
        label="Toss won by"
        options={[{ value: 0, label: a || 'First team' }, { value: 1, label: b || 'Second team' }]}
        value={tossWonBy}
        onChange={(v) => setTossWonBy(v as 0 | 1)}
      />
      <Choice
        label="Elected to"
        options={[{ value: 'bat', label: 'Bat' }, { value: 'bowl', label: 'Bowl' }]}
        value={elected}
        onChange={(v) => setElected(v as 'bat' | 'bowl')}
      />
      <Choice
        label="Free hit after a no ball"
        options={[{ value: 1, label: 'Yes' }, { value: 0, label: 'No' }]}
        value={freeHits ? 1 : 0}
        onChange={(v) => setFreeHits(v === 1)}
      />
      {!ready && <Text style={s.label}>Enter both teams, the overs and the toss to continue.</Text>}
      <Button label={match ? 'Save' : 'Start match'} disabled={!ready} onPress={save} />
    </ScrollView>
  );
}

const useStyles = makeStyles((colors) => ({
  page: { padding: 16, gap: 16 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  title: { flex: 1, fontSize: 28, fontWeight: '700', color: colors.ink },
  label: { fontSize: 15, fontWeight: '600', color: colors.muted },
}));
