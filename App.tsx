import { Directory, File, Paths } from 'expo-file-system';
import Storage from 'expo-sqlite/kv-store';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import { Alert, Appearance, BackHandler, KeyboardAvoidingView, Platform, Pressable, ScrollView, Share, Text, View } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { Scorecard } from './src/Scorecard';
import { Setup } from './src/Setup';
import { formatDate, oversText, readBackup, score, upgrade, wickets, writeBackup, type Match } from './src/scoring';
import { Button, Choice, makeStyles } from './src/ui';

type Screen = { name: 'list' | 'new' } | { name: 'card' | 'details'; id: string };

const PREFIX = 'match:';
// Folder that Export opens first on Android. Downloads is no good: Android refuses access to it.
const DOCUMENTS = 'content://com.android.externalstorage.documents/document/primary%3ADocuments';

/** One bad entry must not stop the app from opening, so it is counted and left in storage. */
const loadMatches = () => {
  const matches: Match[] = [];
  let unreadable = 0;
  for (const key of Storage.getAllKeysSync().filter((k) => k.startsWith(PREFIX))) {
    try {
      matches.push(upgrade(JSON.parse(Storage.getItemSync(key)!)));
    } catch {
      unreadable++;
    }
  }
  return { matches, unreadable };
};

type Theme = 'unspecified' | 'light' | 'dark';

const loadTheme = (): Theme => {
  const saved = Storage.getItemSync('theme');
  return saved === 'light' || saved === 'dark' ? saved : 'unspecified';
};

Appearance.setColorScheme(loadTheme()); // before the first screen is drawn

export default function App() {
  const { s } = useStyles();
  const [theme, setTheme] = useState(loadTheme);
  const [loaded] = useState(loadMatches);
  const [matches, setMatches] = useState(loaded.matches);
  const [unreadable, setUnreadable] = useState(loaded.unreadable);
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

  const exportAll = async () => {
    try {
      const day = new Date().toLocaleDateString('en-CA'); // 2026-12-31
      const name = `Umpire Scorecard ${day}.json`;
      // Android's share menu has no way to save to the phone, so ask for a folder instead.
      if (Platform.OS === 'android') {
        const folder = await Directory.pickDirectoryAsync(DOCUMENTS);
        const saved = folder.createFile(name, 'application/json');
        saved.writeSync(writeBackup(matches));
        return Alert.alert('Export finished', `Saved as ${saved.name}.`);
      }
      const file = new File(Paths.cache, name);
      file.create({ overwrite: true });
      file.writeSync(writeBackup(matches));
      await Share.share({ url: file.uri });
    } catch (error) {
      if ((error as { code?: string }).code === 'ERR_PICKER_CANCELLED') return;
      Alert.alert('Not exported', String(error));
    }
  };

  const importFile = async () => {
    try {
      const picked = await File.pickFileAsync({ mimeTypes: ['application/json'] });
      if (picked.canceled) return;
      const found = readBackup(picked.result.textSync());
      const onPhone = new Map(matches.map((m) => [m.id, m]));
      const added = found.filter((m) => !onPhone.has(m.id));
      const changed = found.filter((m) => onPhone.has(m.id) && JSON.stringify(onPhone.get(m.id)) !== JSON.stringify(m));
      if (changed.length === 0) return addMatches(added);
      Alert.alert(
        'Replace matches?',
        `These are already on this phone, but are different in the file:\n\n${changed.map((m) => `${m.teams.join(' vs ')}, ${formatDate(m.date)}`).join('\n')}\n\nReplacing cannot be undone.`,
        [
          { text: 'Keep the ones on this phone', onPress: () => addMatches(added) },
          { text: 'Replace with the file', style: 'destructive', onPress: () => addMatches([...added, ...changed]) },
          { text: 'Cancel import', style: 'cancel' },
        ],
      );
    } catch (error) {
      Alert.alert('Not imported', error instanceof Error ? error.message : String(error));
    }
  };

  const addMatches = (list: Match[]) => {
    if (list.length === 0) return Alert.alert('Nothing imported', 'No matches were added or changed.');
    const saved: Match[] = [];
    let problem = '';
    try {
      for (const m of list) {
        Storage.setItemSync(PREFIX + m.id, JSON.stringify(m));
        saved.push(m);
      }
    } catch (error) {
      problem = `\n\nThe rest could not be saved to this phone.\n\n${error}`;
    }
    setMatches((all) => [...all.filter((m) => !saved.some((x) => x.id === m.id)), ...saved]);
    if (unreadable > 0) setUnreadable(loadMatches().unreadable); // the file may have held a good copy
    Alert.alert(problem ? 'Import stopped' : 'Import finished', `Matches imported: ${saved.length}.${problem}`);
  };

  const changeTheme = (next: Theme) => {
    Appearance.setColorScheme(next);
    setTheme(next);
    Storage.setItemSync('theme', next);
  };

  const saveAndOpen = (m: Match) => {
    save(m);
    setScreen({ name: 'card', id: m.id });
  };

  return (
    <SafeAreaProvider>
      <StatusBar style="auto" />
      <SafeAreaView style={s.screen}>
        {/* iPhone lists already move for the keyboard with automaticallyAdjustKeyboardInsets */}
        <KeyboardAvoidingView enabled={Platform.OS === 'android'} behavior="padding" style={{ flex: 1 }}>
          {screen.name === 'new' && <Setup onSave={saveAndOpen} onCancel={back} />}
          {screen.name === 'details' && match && <Setup match={match} onSave={saveAndOpen} onCancel={back} />}
          {screen.name === 'card' && match && (
            <Scorecard match={match} onChange={save} onBack={back} onEditSetup={() => setScreen({ name: 'details', id: match.id })} />
          )}
          {screen.name === 'list' && (
            <ScrollView contentContainerStyle={s.page}>
              <Text accessibilityRole="header" style={s.title}>Umpire Scorecard</Text>
              <Button label="New match" onPress={() => setScreen({ name: 'new' })} />
              {unreadable > 0 && (
                <Text style={s.body}>
                  {unreadable === 1
                    ? '1 match could not be read. It is still on this phone, but Export all leaves it out. Do not delete the app.'
                    : `${unreadable} matches could not be read. They are still on this phone, but Export all leaves them out. Do not delete the app.`}
                </Text>
              )}
              {matches.length === 0 && unreadable === 0 && <Text style={s.body}>No matches yet. They are saved on this phone only.</Text>}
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
              <View style={s.files}>
                <Button grow kind="plain" label="Export all" disabled={matches.length === 0} onPress={exportAll} />
                <Button grow kind="plain" label="Import" onPress={importFile} />
              </View>
              <Choice
                label="Appearance"
                options={[{ value: 'unspecified', label: 'Phone setting' }, { value: 'light', label: 'Light' }, { value: 'dark', label: 'Dark' }]}
                value={theme}
                onChange={changeTheme}
              />
            </ScrollView>
          )}
        </KeyboardAvoidingView>
      </SafeAreaView>
    </SafeAreaProvider>
  );
}

const useStyles = makeStyles((colors) => ({
  screen: { flex: 1, backgroundColor: colors.paper },
  page: { padding: 16, gap: 14 },
  title: { fontSize: 30, fontWeight: '800', color: colors.ink },
  card: {
    flexDirection: 'row', alignItems: 'center', gap: 10, padding: 14, borderRadius: 12, borderWidth: 1,
    borderColor: colors.line, backgroundColor: colors.card,
  },
  files: { flexDirection: 'row', gap: 10 },
  teams: { fontSize: 18, fontWeight: '700', color: colors.ink },
  body: { fontSize: 16, color: colors.ink },
  muted: { fontSize: 15, color: colors.muted },
}));
