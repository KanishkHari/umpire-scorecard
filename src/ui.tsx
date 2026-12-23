import DateTimePicker, { DateTimePickerAndroid } from '@react-native-community/datetimepicker';
import type { ReactNode } from 'react';
import {
  DynamicColorIOS, KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View,
  type ColorValue, type TextInputProps,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { formatDate, formatTime, nearestDay } from './scoring';

// shortcut: Android always gets the light colours, add a themed equivalent when Android is supported.
const themed = (light: string, dark: string): ColorValue => (Platform.OS === 'ios' ? DynamicColorIOS({ light, dark }) : light);

export const colors = {
  paper: themed('#FDF3E7', '#141311'),
  card: themed('#FFFFFF', '#23211E'),
  ink: themed('#1A1A1A', '#F4EFE8'),
  muted: themed('#5F5A54', '#B5ADA3'),
  line: themed('#CDBFAE', '#4A453E'),
  accent: themed('#14532D', '#7CCB98'),
  danger: themed('#A61B1B', '#FF9A90'),
  extra: themed('#FBE3B5', '#5A4316'),
  /** Text on top of ink, accent or danger. */
  onFill: themed('#FFFFFF', '#141311'),
};

/** Whole number typed by the user, or null if it is not one. */
export const parseWhole = (text: string) => (/^\d{1,4}$/.test(text.trim()) ? Number(text) : null);

type ButtonProps = {
  label: string;
  onPress: () => void;
  kind?: 'primary' | 'plain' | 'danger';
  disabled?: boolean;
  grow?: boolean;
};

export function Button({ label, onPress, kind = 'primary', disabled, grow }: ButtonProps) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: !!disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        s.button,
        kind === 'primary' && s.primary,
        grow && { flex: 1, paddingHorizontal: 6 },
        (pressed || disabled) && { opacity: 0.45 },
      ]}
    >
      <Text style={[s.buttonText, kind === 'primary' && { color: colors.onFill }, kind === 'danger' && { color: colors.danger }]}>
        {label}
      </Text>
    </Pressable>
  );
}

export function Field({ label, ...input }: { label: string } & TextInputProps) {
  return (
    <View style={s.field}>
      <Text style={s.label}>{label}</Text>
      <TextInput accessibilityLabel={label} placeholderTextColor={colors.muted} style={s.input} {...input} />
    </View>
  );
}

type ChoiceProps<T> = {
  label: string;
  options: { value: T; label: string }[];
  value: T | null;
  onChange: (value: T) => void;
};

export function Choice<T extends string | number>({ label, options, value, onChange }: ChoiceProps<T>) {
  return (
    <View style={s.field}>
      <Text style={s.label}>{label}</Text>
      <View style={s.wrap}>
        {options.map((o) => {
          const selected = o.value === value;
          return (
            <Pressable
              key={o.value}
              accessibilityRole="radio"
              accessibilityState={{ selected }}
              accessibilityLabel={`${label}: ${o.label}`}
              onPress={() => onChange(o.value)}
              style={[s.chip, selected && s.primary]}
            >
              <Text style={[s.chipText, selected && { color: colors.onFill }]}>{o.label}</Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

type WhenProps = { label: string; mode: 'date' | 'time'; value: number; onChange: (value: number) => void };

/** A date or time that opens the phone's own picker when tapped. */
export function When({ label, mode, value, onChange }: WhenProps) {
  const pick = (_: unknown, d: Date) => onChange(mode === 'time' ? nearestDay(d.getTime(), value) : d.getTime());
  const props = { value: new Date(value), mode, onValueChange: pick };
  if (Platform.OS === 'android') {
    const text = mode === 'time' ? formatTime(value) : formatDate(value);
    return <Button kind="plain" label={text} onPress={() => DateTimePickerAndroid.open(props)} />;
  }
  return <DateTimePicker {...props} display="compact" accentColor="#2E8B57" accessibilityLabel={label} />;
}

type StampProps = { label: string; value: number | null; onChange: (value: number | null) => void };

/** A time recorded with one tap, then editable. */
export function Stamp({ label, value, onChange }: StampProps) {
  return (
    <View style={s.stamp}>
      <Text style={[s.label, { flex: 1 }]}>{label}</Text>
      {value === null ? (
        <Button kind="plain" label={`Record ${label.toLowerCase()}`} onPress={() => onChange(Date.now())} />
      ) : (
        <>
          <When label={label} mode="time" value={value} onChange={onChange} />
          <Pressable accessibilityRole="button" accessibilityLabel={`Clear ${label.toLowerCase()}`} hitSlop={8} onPress={() => onChange(null)} style={s.clear}>
            <Text style={s.chipText}>✕</Text>
          </Pressable>
        </>
      )}
    </View>
  );
}

export function Sheet({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  const insets = useSafeAreaInsets();
  return (
    <Modal transparent animationType="slide" onRequestClose={onClose}>
      <KeyboardAvoidingView accessibilityViewIsModal behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={[s.backdrop, { paddingTop: insets.top }]}>
        <View style={s.sheet}>
          <View style={s.stamp}>
            <Text accessibilityRole="header" style={s.title}>{title}</Text>
            <Button kind="plain" label="Cancel" onPress={onClose} />
          </View>
          <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ gap: 14, paddingBottom: insets.bottom + 12 }}>
            {children}
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

export function Warnings({ items }: { items: string[] }) {
  return items.map((text) => (
    <Text key={text} accessibilityRole="alert" style={s.warning}>⚠ {text}</Text>
  ));
}

const s = StyleSheet.create({
  button: {
    minHeight: 48, paddingHorizontal: 16, borderRadius: 10, borderWidth: 1, borderColor: colors.line,
    backgroundColor: colors.card, alignItems: 'center', justifyContent: 'center',
  },
  primary: { backgroundColor: colors.accent, borderColor: colors.accent },
  buttonText: { fontSize: 17, fontWeight: '600', color: colors.ink },
  field: { gap: 6 },
  label: { fontSize: 15, fontWeight: '600', color: colors.muted },
  input: {
    minHeight: 48, paddingHorizontal: 12, borderRadius: 10, borderWidth: 1, borderColor: colors.line,
    backgroundColor: colors.card, fontSize: 18, color: colors.ink,
  },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: {
    minHeight: 44, minWidth: 44, paddingHorizontal: 14, borderRadius: 10, borderWidth: 1, borderColor: colors.line,
    backgroundColor: colors.card, alignItems: 'center', justifyContent: 'center',
  },
  chipText: { fontSize: 16, color: colors.ink },
  stamp: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 48 },
  clear: { width: 32, height: 44, alignItems: 'center', justifyContent: 'center' },
  backdrop: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(0,0,0,0.45)' },
  sheet: { maxHeight: '100%', padding: 16, gap: 10, borderTopLeftRadius: 18, borderTopRightRadius: 18, backgroundColor: colors.paper },
  title: { flex: 1, fontSize: 22, fontWeight: '700', color: colors.ink },
  warning: { fontSize: 15, fontWeight: '600', color: colors.danger },
});
