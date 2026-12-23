import Storage from 'expo-sqlite/kv-store';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import { Alert, BackHandler, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { Scorecard } from './src/Scorecard';
import { Setup } from './src/Setup';
import { formatDate, oversText, score, upgrade, wickets, type Match } from './src/scoring';
import { Button, colors } from './src/ui';

type Screen = { name: 'list' | 'new' } | { name: 'card' | 'details'; id: string };

const PREFIX = 'match:';

const loadMatches = (): Match[] =>
  Storage.getAllKeysSync()
    .filter((key) => key.startsWith(PREFIX))
    .map((key) => upgrade(JSON.parse(Storage.getItemSync(key)!)));

export default function App() {
  const [matches, setMatches] = useState(loadMatches);
  const [screen, setScreen] = useState<Screen>({ name: 'list' });
  const match = 'id' in screen ? matches.find((m) => m.id === screen.id) : undefined;

  const back = () => setScreen(screen.name === 'details' ? { name: 'card', id: screen.id } : { name: 'list' });

  useEffect(() => {
    if (screen.name === 'list') return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      back();
      return true;
    });
    return () => sub.remove();
  });

  const save = (next: Match) => {
    try {
      Storage.setItemSync(PREFIX + next.id, JSON.stringify(next));
    } catch (error) {
      Alert.alert('Not saved', `Your last change is on screen but could not be saved to this phone.\n\n${error}`);
    }
    setMatches((all) => [...all.filter((m) => m.id !== next.id), next]);
  };

  const remove = (m: Match) =>
    Alert.alert('Delete match?', `${m.teams[0]} vs ${m.teams[1]} will be deleted. This cannot be undone.`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: () => {
          try {
            Storage.removeItemSync(PREFIX + m.id);
            setMatches((all) => all.filter((x) => x.id !== m.id));
          } catch (error) {
            Alert.alert('Not deleted', String(error));
          }
        },
      },
    ]);

  const saveAndOpen = (m: Match) => {
    save(m);
    setScreen({ name: 'card', id: m.id });
  };

  return (
    <SafeAreaProvider>
      <StatusBar style="auto" />
      <SafeAreaView style={s.screen}>
        {screen.name === 'new' && <Setup onSave={saveAndOpen} onCancel={back} />}
        {screen.name === 'details' && match && <Setup match={match} onSave={saveAndOpen} onCancel={back} />}
        {screen.name === 'card' && match && (
          <Scorecard match={match} onChange={save} onBack={back} onEditSetup={() => setScreen({ name: 'details', id: match.id })} />
        )}
        {screen.name === 'list' && (
          <ScrollView contentContainerStyle={s.page}>
            <Text accessibilityRole="header" style={s.title}>Umpire Scorecard</Text>
            <Button label="New match" onPress={() => setScreen({ name: 'new' })} />
            {matches.length === 0 && <Text style={s.body}>No matches yet. They are saved on this phone only.</Text>}
            {[...matches].sort((a, b) => b.date - a.date).map((m) => (
              <View key={m.id} style={s.card}>
                <Pressable accessibilityRole="button" onPress={() => setScreen({ name: 'card', id: m.id })} style={{ flex: 1, gap: 3 }}>
                  <Text style={s.teams}>{m.teams[0]} vs {m.teams[1]}</Text>
                  <Text style={s.muted}>{formatDate(m.date)}</Text>
                  {m.innings.map((inn, i) => (
                    <Text key={i} style={s.body}>
                      {m.teams[inn.batting]}: {score(inn)} for {wickets(inn).length} in {oversText(inn)}
                    </Text>
                  ))}
                </Pressable>
                <Button kind="danger" label="Delete" onPress={() => remove(m)} />
              </View>
            ))}
          </ScrollView>
        )}
      </SafeAreaView>
    </SafeAreaProvider>
  );
}

const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.paper },
  page: { padding: 16, gap: 14 },
  title: { fontSize: 30, fontWeight: '800', color: colors.ink },
  card: {
    flexDirection: 'row', alignItems: 'center', gap: 10, padding: 14, borderRadius: 12, borderWidth: 1,
    borderColor: colors.line, backgroundColor: colors.card,
  },
  teams: { fontSize: 18, fontWeight: '700', color: colors.ink },
  body: { fontSize: 16, color: colors.ink },
  muted: { fontSize: 15, color: colors.muted },
});
