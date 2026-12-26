// design-c kit: account, support, assistant and state screens, built to the Fable app design (uiux/ui.css).
// One red #DD1721, warm neutrals, "Barakat Sans" (Almarai + Outfit). Every row is flipped by hand for Arabic (useDir).
import React from 'react';
import { ActivityIndicator, Pressable, StyleProp, StyleSheet, Text, TextStyle, View, ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Ionicons from '../../kit/Ion';
import { Icon, IconName } from '../../kit/Icon';
import { colors, e1, font } from '../../theme';
import { useDir } from '../../discovery/dir';
import { PressableScale } from '../../discovery/motion';
import { FocusedStatusBar } from '../../ui';

export type Glyph = IconName | `ion:${string}`;
const white = '#FFFFFF';

/** Icon from the design kit, or an Ionicons glyph written as `ion:logo-whatsapp` (brand marks only). */
export function G({ name, size = 22, color = colors.ink }: { name: Glyph; size?: number; color?: string }) {
  const { rtl } = useDir();
  if (name.startsWith('ion:')) return <Ionicons name={name.slice(4) as keyof typeof Ionicons.glyphMap} size={size} color={color} />;
  return <Icon name={name as IconName} size={size} color={color} flip={rtl} />;
}

/** Text in the design scale: Arabic uses Almarai weights, English Outfit (same merged family). */
export function Tx({ v = 'body', style, children, numberOfLines, testID, center }: {
  v?: 'disp' | 'h1' | 'h2' | 'h3' | 'body' | 'b' | 'sm' | 'smb' | 'mi' | 'lg';
  style?: StyleProp<TextStyle>; children: React.ReactNode; numberOfLines?: number; testID?: string; center?: boolean;
}) {
  const { rtl } = useDir();
  const map: Record<string, TextStyle> = {
    disp: { fontFamily: font.black, fontSize: 30, lineHeight: 40, color: colors.ink },
    h1: { fontFamily: font.bold, fontSize: 24, lineHeight: 34, color: colors.ink },
    h2: { fontFamily: font.bold, fontSize: 20, lineHeight: 30, color: colors.ink },
    h3: { fontFamily: font.bold, fontSize: 17, lineHeight: 26, color: colors.ink },
    lg: { fontFamily: font.regular, fontSize: 16, lineHeight: 26, color: colors.text },
    body: { fontFamily: font.regular, fontSize: 15, lineHeight: 24, color: colors.text },
    b: { fontFamily: font.bold, fontSize: 15, lineHeight: 24, color: colors.ink },
    sm: { fontFamily: font.regular, fontSize: 13, lineHeight: 20, color: colors.muted },
    smb: { fontFamily: font.bold, fontSize: 13, lineHeight: 20, color: colors.muted },
    mi: { fontFamily: font.bold, fontSize: 11, lineHeight: 16, color: colors.muted },
  };
  return (
    <Text testID={testID} numberOfLines={numberOfLines}
      style={[map[v], { textAlign: center ? 'center' : rtl ? 'right' : 'left', writingDirection: rtl ? 'rtl' : 'ltr' }, style]}>
      {children}
    </Text>
  );
}

/** Numbers, phone numbers and order ids: always left to right, Outfit digits. */
export const Num = ({ children, style }: { children: React.ReactNode; style?: StyleProp<TextStyle> }) => (
  <Text style={[{ fontFamily: font.regular, writingDirection: 'ltr' }, style]}>{'\u2066'}{children}{'\u2069'}</Text>
);

/** Status bar spacer + 56dp app bar (.abar): back arrow on the reading-start side, centred title, optional end action. */
export function Bar({ title, onBack, right, close, red, testID }: {
  title?: string; onBack?: () => void; right?: React.ReactNode; close?: boolean; red?: boolean; testID?: string;
}) {
  const insets = useSafeAreaInsets();
  const { row, lang } = useDir();
  const fg = red ? white : colors.ink;
  return (
    <View testID={testID} style={{ paddingTop: insets.top, backgroundColor: red ? colors.red : colors.bg }}>
      <FocusedStatusBar style={red ? 'light' : 'dark'} />
      <View style={{ height: 56, flexDirection: row, alignItems: 'center', gap: 4, paddingHorizontal: 6 }}>
        {onBack ? (
          <IconBtn name={close ? 'x' : 'back'} color={fg} onPress={onBack} label={lang === 'ar' ? (close ? 'إغلاق' : 'رجوع') : close ? 'Close' : 'Back'} testID="header-back" />
        ) : <View style={{ width: 44 }} />}
        <Text testID="header-title" accessibilityRole="header" numberOfLines={1}
          style={{ flex: 1, textAlign: 'center', fontFamily: font.bold, fontSize: 17, lineHeight: 26, color: fg }}>{title}</Text>
        {right ?? <View style={{ width: 44 }} />}
      </View>
    </View>
  );
}

/** Round 44dp icon button (.ib); `line` adds the hairline ring (.ib.ln). */
export function IconBtn({ name, onPress, label, line, color = colors.ink, size = 24, dot, testID }: {
  name: Glyph; onPress: () => void; label: string; line?: boolean; color?: string; size?: number; dot?: boolean; testID?: string;
}) {
  const { end } = useDir();
  return (
    <PressableScale testID={testID} to={0.9} onPress={onPress} accessibilityRole="button" accessibilityLabel={label}
      style={[k.ib, line && { borderWidth: 1, borderColor: colors.line }]}>
      <G name={name} size={size} color={color} />
      {dot ? <View style={[k.dot, end(9)]} /> : null}
    </PressableScale>
  );
}

/** White card with a hairline (.card); `lift` = elevation 1 with no border (.card.e1). */
export function Card({ children, style, lift, testID, onPress, label }: {
  children: React.ReactNode; style?: StyleProp<ViewStyle>; lift?: boolean; testID?: string; onPress?: () => void; label?: string;
}) {
  const st = [k.card, lift && [{ borderWidth: 0 }, e1], style];
  if (onPress) return <PressableScale testID={testID} to={0.98} onPress={onPress} accessibilityRole="button" accessibilityLabel={label} style={st}>{children}</PressableScale>;
  return <View testID={testID} style={st}>{children}</View>;
}

/** Small bold grey heading above a card (".sm b px mt16"). */
export const Label = ({ children, style }: { children: React.ReactNode; style?: StyleProp<TextStyle> }) => (
  <Tx v="smb" style={[{ marginTop: 16, marginBottom: 8, marginHorizontal: 16 }, style]}>{children}</Tx>
);

/** Rows that share a card, split by hairlines (rows hidden by a flag leave no gap). */
export function List({ children, style, testID }: { children: React.ReactNode; style?: StyleProp<ViewStyle>; testID?: string }) {
  const items = React.Children.toArray(children).filter(Boolean);
  if (!items.length) return null;
  return (
    <Card testID={testID} style={[{ marginHorizontal: 16, overflow: 'hidden' }, style]}>
      {items.map((c, i) => (
        <React.Fragment key={i}>
          {i > 0 ? <View style={k.sep} /> : null}
          {c}
        </React.Fragment>
      ))}
    </Card>
  );
}

/** List row (.lr): 40dp stage icon disc, bold title, optional grey line, tag or value, chevron. */
export function Row({ icon, title, sub, onPress, right, value, chevron = true, testID, tone, iconBg, danger }: {
  icon?: Glyph; title: string; sub?: React.ReactNode; onPress?: () => void; right?: React.ReactNode; value?: string;
  chevron?: boolean; testID?: string; tone?: string; iconBg?: string; danger?: boolean;
}) {
  const { row } = useDir();
  const body = (
    <>
      {icon ? <View style={[k.icw, iconBg ? { backgroundColor: iconBg } : null]}><G name={icon} size={22} color={tone ?? (danger ? colors.red : colors.ink)} /></View> : null}
      <View style={{ flex: 1 }}>
        <Tx v="b" style={danger ? { color: colors.red } : null}>{title}</Tx>
        {sub ? (typeof sub === 'string' ? <Tx v="sm">{sub}</Tx> : sub) : null}
      </View>
      {value ? <Tx v="sm" style={{ color: colors.muted }}>{value}</Tx> : null}
      {right}
      {onPress && chevron ? <G name="chev" size={18} color={colors.line2} /> : null}
    </>
  );
  if (!onPress) return <View testID={testID} style={[k.lr, { flexDirection: row }]}>{body}</View>;
  return (
    <Pressable testID={testID} onPress={onPress} accessibilityRole="button" accessibilityLabel={typeof sub === 'string' ? `${title}, ${sub}` : title}
      style={({ pressed }) => [k.lr, { flexDirection: row }, pressed && { backgroundColor: colors.stage }]}>
      {body}
    </Pressable>
  );
}

/** Switch as drawn in the design (.tgl): 50x30, green when on, grey when off. */
export function Toggle({ value, onChange, label, disabled, testID }: { value: boolean; onChange: (v: boolean) => void; label: string; disabled?: boolean; testID?: string }) {
  return (
    <Pressable testID={testID} onPress={() => !disabled && onChange(!value)} hitSlop={8} accessibilityRole="switch" accessibilityLabel={label}
      accessibilityState={{ checked: value, disabled: !!disabled }}
      style={[k.tgl, { backgroundColor: value ? colors.success : colors.line2, opacity: disabled ? 0.5 : 1, alignItems: value ? 'flex-end' : 'flex-start' }]}>
      <View style={k.knob} />
    </Pressable>
  );
}

/** Two-way segmented control (stage track, white selected pill). */
export function Seg<V extends string>({ value, items, onChange, testID, big }: { value: V; items: { id: V; label: string; disabled?: boolean }[]; onChange: (v: V) => void; testID?: string; big?: boolean }) {
  const { row } = useDir();
  return (
    <View testID={testID} accessibilityRole="radiogroup" style={[k.seg, { flexDirection: row }, big && { height: 52, borderRadius: 14 }]}>
      {items.map((it) => {
        const on = it.id === value;
        return (
          <Pressable key={it.id} testID={testID ? `${testID}-${it.id}` : undefined} onPress={() => !it.disabled && onChange(it.id)} accessibilityRole="radio"
            accessibilityState={{ selected: on, disabled: !!it.disabled }} accessibilityLabel={it.label}
            style={[k.segItem, big && { borderRadius: 11 }, on && [k.segOn, e1]]}>
            <Text style={{ fontFamily: on ? font.bold : font.regular, fontSize: big ? 16 : 13, color: on ? colors.ink : colors.muted }}>{it.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

/** Small label (.tag): ok green, warn amber, gold, ink, sale red, line (white with a red ring). */
export function Tag({ label, tone = 'ink', testID }: { label: string; tone?: 'ok' | 'warn' | 'gold' | 'ink' | 'sale' | 'line' | 'quiet'; testID?: string }) {
  const m = {
    ok: [colors.successBg, colors.success], warn: [colors.warnBg, colors.warn], gold: [colors.gold, colors.ink], ink: [colors.ink, white],
    sale: [colors.red, white], line: ['transparent', white], quiet: [colors.stage, colors.text],
  } as const;
  const [bg, fg] = m[tone];
  return (
    <View testID={testID} style={[k.tag, { backgroundColor: bg }, tone === 'line' && { borderWidth: 1, borderColor: white }]}>
      <Text style={{ fontFamily: font.bold, fontSize: 11, lineHeight: 16, color: fg }}>{label}</Text>
    </View>
  );
}

/** Red initial disc used for the customer (the design's avatar). */
export function Avatar({ name, size = 56 }: { name: string; size?: number }) {
  const ch = (name.trim()[0] ?? '').toUpperCase();
  return (
    <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: colors.red, alignItems: 'center', justifyContent: 'center' }}>
      {ch ? <Text style={{ fontFamily: font.bold, fontSize: size * 0.36, color: white }}>{ch}</Text> : <G name="user" size={size * 0.45} color={white} />}
    </View>
  );
}

/** Buttons as in the spec (.btn): 52 high, 14 radius. p = red, line = ink outline, k = ink, w = white. */
export function Btn({ title, onPress, icon, kind = 'p', loading, disabled, style, testID, small }: {
  title: string; onPress: () => void; icon?: Glyph; kind?: 'p' | 'line' | 'k' | 'w' | 'ghost'; loading?: boolean; disabled?: boolean;
  style?: StyleProp<ViewStyle>; testID?: string; small?: boolean;
}) {
  const { row } = useDir();
  const bg = disabled ? colors.beige : kind === 'p' ? colors.red : kind === 'k' ? colors.ink : kind === 'ghost' ? 'transparent' : colors.card;
  const fg = disabled ? colors.muted : kind === 'p' || kind === 'k' ? white : kind === 'ghost' ? colors.red : colors.ink;
  return (
    <PressableScale testID={testID} to={0.97} onPress={onPress} disabled={disabled || loading} accessibilityRole="button" accessibilityLabel={title}
      accessibilityState={{ disabled: !!(disabled || loading), busy: !!loading }}
      style={[k.btn, small && { height: 44, borderRadius: 12 }, { backgroundColor: bg, flexDirection: row }, kind === 'line' && !disabled && { borderWidth: 1.5, borderColor: colors.ink }, style]}>
      {loading ? <ActivityIndicator color={fg} /> : (<>
        {icon ? <G name={icon} size={20} color={fg} /> : null}
        <Text numberOfLines={1} style={{ fontFamily: font.bold, fontSize: small ? 15 : 16, lineHeight: 24, color: fg }}>{title}</Text>
      </>)}
    </PressableScale>
  );
}

/** Text link in red (or ink) with an optional icon, 44dp touch area. */
export function Link({ title, onPress, icon, color = colors.red, testID, center }: { title: string; onPress: () => void; icon?: Glyph; color?: string; testID?: string; center?: boolean }) {
  const { row } = useDir();
  return (
    <Pressable testID={testID} onPress={onPress} hitSlop={8} accessibilityRole="button" accessibilityLabel={title}
      style={({ pressed }) => ({ flexDirection: row, alignItems: 'center', justifyContent: center ? 'center' : undefined, gap: 6, minHeight: 44, opacity: pressed ? 0.6 : 1 })}>
      {icon ? <G name={icon} size={18} color={color} /> : null}
      <Text style={{ fontFamily: font.bold, fontSize: 15, color }}>{title}</Text>
    </Pressable>
  );
}

/** Chip (.chip): 36 pill with a grey ring, or 40 with an ink ring for quick replies (`qr`). */
export function Chip({ label, onPress, icon, qr, testID, dark }: { label: string; onPress: () => void; icon?: Glyph; qr?: boolean; testID?: string; dark?: boolean }) {
  const { row } = useDir();
  return (
    <PressableScale testID={testID} to={0.96} onPress={onPress} accessibilityRole="button" accessibilityLabel={label}
      style={[k.chip, { flexDirection: row }, qr && { height: 40, borderColor: colors.ink }, dark && { backgroundColor: colors.ink, borderColor: colors.ink }]}>
      {icon ? <G name={icon} size={18} color={dark ? white : colors.ink} /> : null}
      <Text style={{ fontFamily: font.regular, fontSize: 14, lineHeight: 20, color: dark ? white : colors.ink }}>{label}</Text>
    </PressableScale>
  );
}

/** Progress bar (.prog): beige track, green fill. */
export const Prog = ({ value, style }: { value: number; style?: StyleProp<ViewStyle> }) => {
  const { flip } = useDir();
  return (
    <View style={[k.prog, { alignItems: flip ? 'flex-end' : 'flex-start' }, style]}>
      <View style={{ width: `${Math.max(0, Math.min(1, value)) * 100}%`, height: '100%', backgroundColor: colors.success, borderRadius: 3 }} />
    </View>
  );
};

/** Segmented progress (order tracking card): `n` bars, the first `done` green. */
export function Steps({ n, done }: { n: number; done: number }) {
  const { row } = useDir();
  return (
    <View style={{ flexDirection: row, gap: 6 }}>
      {Array.from({ length: n }, (_, i) => <View key={i} style={{ flex: 1, height: 6, borderRadius: 3, backgroundColor: i < done ? colors.success : colors.beige }} />)}
    </View>
  );
}

/** Empty / error / offline state (acct 13–17): two overlapping rings (red and grey) round the icon, title, line, actions. */
export function EmptyState({ icon, title, sub, action, link, testID, children }: {
  icon: Glyph; title: string; sub?: string; action?: { label: string; onPress: () => void; icon?: Glyph; kind?: 'p' | 'line' };
  link?: { label: string; onPress: () => void; icon?: Glyph }; testID?: string; children?: React.ReactNode;
}) {
  return (
    <View testID={testID} style={{ paddingHorizontal: 40, paddingVertical: 32, alignItems: 'center' }}>
      <View style={{ width: 168, height: 124, alignItems: 'center', justifyContent: 'center', marginBottom: 18 }}>
        <View style={[k.ring, { borderColor: colors.red, opacity: 0.55, left: 4 }]} />
        <View style={[k.ring, { borderColor: colors.line2, right: 4 }]} />
        <G name={icon} size={26} color={colors.ink} />
      </View>
      <Tx v="h2" center>{title}</Tx>
      {sub ? <Tx v="body" center style={{ color: colors.muted, marginTop: 6 }}>{sub}</Tx> : null}
      {action ? <Btn title={action.label} onPress={action.onPress} icon={action.icon} kind={action.kind ?? 'p'} style={{ alignSelf: 'stretch', marginTop: 20 }} /> : null}
      {link ? <Link title={link.label} onPress={link.onPress} icon={link.icon} center /> : null}
      {children}
    </View>
  );
}

/** Dark toast pinned above the tab bar (offline notice). */
export function Toast({ text, icon = 'wifi' }: { text: string; icon?: Glyph }) {
  const { row } = useDir();
  return (
    <View style={[k.toast, { flexDirection: row }]} accessibilityLiveRegion="polite">
      <G name={icon} size={20} color={white} />
      <Text style={{ flex: 1, fontFamily: font.regular, fontSize: 14, lineHeight: 20, color: white, textAlign: 'auto' }}>{text}</Text>
    </View>
  );
}

/** Info / error line in a soft box. */
export function Note({ text, tone = 'info', icon }: { text: string; tone?: 'info' | 'bad' | 'ok' | 'warn'; icon?: Glyph }) {
  const { row } = useDir();
  const m = { info: [colors.stage, colors.text], bad: ['#FDECEC', colors.red], ok: [colors.successBg, colors.success], warn: [colors.warnBg, colors.warn] } as const;
  return (
    <View accessibilityLiveRegion="polite" style={{ flexDirection: row, gap: 10, alignItems: 'center', backgroundColor: m[tone][0], borderRadius: 14, paddingHorizontal: 14, paddingVertical: 12 }}>
      <G name={icon ?? (tone === 'bad' ? 'alert' : tone === 'ok' ? 'check' : 'info')} size={18} color={m[tone][1]} />
      <Tx v="sm" style={{ flex: 1, color: m[tone][1] === colors.text ? colors.text : m[tone][1] }}>{text}</Tx>
    </View>
  );
}

export const k = StyleSheet.create({
  ib: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  dot: { position: 'absolute', top: 9, width: 8, height: 8, borderRadius: 4, backgroundColor: colors.red, borderWidth: 1.5, borderColor: white },
  card: { backgroundColor: colors.card, borderWidth: 1, borderColor: colors.line, borderRadius: 14 },
  sep: { height: StyleSheet.hairlineWidth, backgroundColor: colors.line },
  lr: { alignItems: 'center', gap: 12, minHeight: 56, paddingVertical: 8, paddingHorizontal: 16 },
  icw: { width: 40, height: 40, borderRadius: 20, backgroundColor: colors.stage, alignItems: 'center', justifyContent: 'center' },
  tgl: { width: 50, height: 30, borderRadius: 15, padding: 3, justifyContent: 'center' },
  knob: { width: 24, height: 24, borderRadius: 12, backgroundColor: white, shadowColor: '#000', shadowOpacity: 0.15, shadowRadius: 2, shadowOffset: { width: 0, height: 1 }, elevation: 1 },
  seg: { height: 40, borderRadius: 10, backgroundColor: colors.stage, padding: 3, gap: 3 },
  segItem: { flex: 1, borderRadius: 8, alignItems: 'center', justifyContent: 'center' },
  segOn: { backgroundColor: white },
  tag: { height: 22, paddingHorizontal: 8, borderRadius: 6, alignItems: 'center', justifyContent: 'center', alignSelf: 'center' },
  btn: { height: 52, borderRadius: 14, paddingHorizontal: 20, alignItems: 'center', justifyContent: 'center', gap: 8 },
  chip: { height: 36, paddingHorizontal: 14, borderRadius: 999, borderWidth: 1, borderColor: colors.line2, backgroundColor: white, alignItems: 'center', gap: 6 },
  prog: { height: 6, borderRadius: 3, backgroundColor: colors.beige, overflow: 'hidden' },
  ring: { position: 'absolute', top: 2, width: 120, height: 120, borderRadius: 60, borderWidth: 1.5 },
  toast: { position: 'absolute', left: 16, right: 16, bottom: 16, backgroundColor: colors.ink, borderRadius: 14, paddingHorizontal: 14, paddingVertical: 12, alignItems: 'center', gap: 10, ...{ shadowColor: '#111', shadowOpacity: 0.14, shadowRadius: 28, shadowOffset: { width: 0, height: 8 }, elevation: 8 } },
});
