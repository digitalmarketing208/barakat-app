// design-b kit: components from the Fable UI/UX design (uiux/ui.css) used by the lens flow, lens guide, booking,
// insurance check, branches, try-in-branch, pickup and order tracking screens. Tokens come from src/theme.ts.
// Arabic first: every row uses useDir().row so the reading-start item comes first in both languages.
import React, { useState } from 'react';
import { Platform, Pressable, StyleProp, StyleSheet, Text, TextInput, TextInputProps, View, ViewStyle } from 'react-native';
import { Image, ImageSource } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { colors, font, gutter, radius } from '../../theme';
import { Icon, IconName } from '../../kit/Icon';
import { useDir } from '../../discovery/dir';
import { PressableScale } from '../../discovery/motion';
import { T } from '../../ui';

const W = '#FFFFFF';

/** Icon in a fixed box so a flexing neighbour (text input, long label) never squeezes the SVG. */
export function Ic(p: React.ComponentProps<typeof Icon>) {
  const n = p.size ?? 24;
  return <View style={{ width: n, height: n, flexShrink: 0 }}><Icon {...p} /></View>;
}
export const NUM = { fontFamily: font.medium, writingDirection: 'ltr' as const };

/** Price with a small currency label after the number (.pr). */
export function Pr({ amount, cur, size = 17, color = colors.ink, testID }: { amount: string | number; cur: string; size?: number; color?: string; testID?: string }) {
  const { row } = useDir();
  return (
    <View testID={testID} style={{ flexDirection: row, alignItems: 'baseline', gap: 4 }}>
      <Text style={{ fontFamily: font.bold, fontSize: size, lineHeight: Math.round(size * 1.3), color, writingDirection: 'ltr' }}>{amount}</Text>
      <Text style={{ fontFamily: font.regular, fontSize: Math.round(size * 0.72), color }}>{cur}</Text>
    </View>
  );
}

/** Radio disc (.rad): white ring, red dot when on (white disc on a red card). */
export function Rad({ on, onRed }: { on: boolean; onRed?: boolean }) {
  return (
    <View style={[k.rad, on && onRed && { borderColor: W, backgroundColor: W }, on && !onRed && { borderColor: colors.red }]}>
      {on ? <View style={k.radDot} /> : null}
    </View>
  );
}

/** Checkbox (.chk): red rounded square with a white tick. */
export function Chk({ on, label, onPress, bad, testID }: { on: boolean; label: string; onPress: () => void; bad?: boolean; testID?: string }) {
  const { row } = useDir();
  return (
    <Pressable testID={testID} onPress={onPress} accessibilityRole="checkbox" accessibilityState={{ checked: on }} accessibilityLabel={label}
      style={{ flexDirection: row, alignItems: 'center', gap: 12, minHeight: 44 }}>
      <View style={[k.chk, on && { backgroundColor: colors.red, borderColor: colors.red }, bad && !on && { borderColor: colors.red, borderWidth: 2 }]}>
        {on ? <Ic name="check" size={16} color={W} weight={2.4} /> : null}
      </View>
      <T style={{ flex: 1, fontSize: 14.5, color: colors.text }}>{label}</T>
    </Pressable>
  );
}

/** Option card (.opt): radio, title, description, optional side text / tag / price and end icon. Selected = red card. */
export function Opt({ on, title, desc, side, icon, onPress, disabled, children, testID, label, dim }: {
  on: boolean; title: string; desc?: string; side?: React.ReactNode; icon?: IconName; onPress: () => void; disabled?: boolean;
  children?: React.ReactNode; testID?: string; label?: string;
  /** Quiet look (e.g. not in stock at this branch) while staying selectable. */
  dim?: boolean;
}) {
  const { row, rtl } = useDir();
  const fg = on ? W : colors.ink;
  return (
    <PressableScale testID={testID} onPress={onPress} disabled={disabled} to={0.98} haptics accessibilityRole="radio"
      accessibilityState={{ checked: on, disabled: !!disabled }} accessibilityLabel={label ?? [title, desc].filter(Boolean).join('. ')}
      style={[k.opt, { flexDirection: row }, on && k.optOn, (disabled || (dim && !on)) && { opacity: 0.55 }]}>
      <View style={{ paddingTop: 2 }}><Rad on={on} onRed /></View>
      <View style={{ flex: 1, gap: 2 }}>
        <View style={{ flexDirection: row, alignItems: 'flex-start', gap: 8 }}>
          <T style={{ flex: 1, fontFamily: font.bold, fontSize: 15.5, lineHeight: rtl ? 25 : 24, color: fg }}>{title}</T>
          {typeof side === 'string' ? <T style={{ color: fg, fontSize: 15 }}>{side}</T> : side ?? null}
        </View>
        {desc ? <T style={{ fontSize: 13, lineHeight: 21, color: on ? 'rgba(255,255,255,0.92)' : colors.muted }}>{desc}</T> : null}
        {children}
      </View>
      {icon ? <View style={{ paddingTop: 2 }}><Ic name={icon} size={22} color={fg} flip={rtl} /></View> : null}
    </PressableScale>
  );
}

/** Small outlined label used inside a red card (and stage label on white): "Available in branches", "Recommended". */
export function OptTag({ text, on, tone = 'q', icon }: { text: string; on: boolean; tone?: 'q' | 'warn' | 'ok' | 'web'; icon?: IconName }) {
  const { row } = useDir();
  const bg = on ? 'transparent' : tone === 'warn' ? colors.warnBg : tone === 'ok' ? colors.successBg : tone === 'web' ? W : colors.stage;
  const fg = on ? W : tone === 'warn' ? colors.warn : tone === 'ok' ? colors.success : colors.text;
  return (
    <View style={[k.tag, { flexDirection: row, backgroundColor: bg }, on && { borderWidth: 1.2, borderColor: W }, tone === 'web' && !on && { borderWidth: 1.2, borderColor: '#C98A1B' }]}>
      {icon ? <Ic name={icon} size={14} color={fg} /> : null}
      <Text style={{ fontFamily: font.bold, fontSize: 12, lineHeight: 18, color: fg, writingDirection: 'ltr' }}>{text}</Text>
    </View>
  );
}

/** Online-exclusive tag (.tag.web, gold ring). */
export function WebTag({ text }: { text: string }) {
  return <View style={k.web}><Text style={{ fontFamily: font.bold, fontSize: 13, lineHeight: 20, color: colors.ink }}>{text}</Text></View>;
}

/** Step progress dots (.dots): current = red pill, done = ink, next = beige. Drawn from the reading start. */
export function Dots({ n, at }: { n: number; at: number }) {
  const { row } = useDir();
  return (
    <View style={{ flexDirection: row, gap: 6, alignItems: 'center' }} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      {Array.from({ length: n }, (_, i) => (
        <View key={i} style={[k.dot, i < at && { backgroundColor: colors.ink }, i === at && { backgroundColor: colors.red, width: 26, borderRadius: 5 }]} />
      ))}
    </View>
  );
}

/** "Step 1 of 3" + dots, then the H1 question and its helper line. */
export function StepTop({ step, total, title, sub, extra }: { step: number; total: number; title: string; sub?: string; extra?: React.ReactNode }) {
  const { row, lang } = useDir();
  return (
    <View style={{ paddingHorizontal: gutter, paddingTop: 16 }} accessibilityRole="header" accessibilityLabel={`${lang === 'ar' ? `الخطوة ${step} من ${total}` : `Step ${step} of ${total}`}. ${title}`}>
      <View style={{ flexDirection: row, alignItems: 'center', justifyContent: 'space-between' }}>
        <T style={{ fontFamily: font.bold, fontSize: 13, color: colors.muted }}>{lang === 'ar' ? `الخطوة ${step} من ${total}` : `Step ${step} of ${total}`}</T>
        <Dots n={total} at={step - 1} />
      </View>
      <T style={{ fontFamily: font.bold, fontSize: 24, lineHeight: 38, color: colors.ink, marginTop: 8 }}>{title}</T>
      {extra || sub ? (
        <View style={{ flexDirection: row, alignItems: 'center', gap: 8, marginTop: 4, flexWrap: 'wrap' }}>
          {extra}
          {sub ? <T style={{ flexShrink: 1, fontSize: 14, lineHeight: 22, color: colors.muted }}>{sub}</T> : null}
        </View>
      ) : null}
    </View>
  );
}

/** Numbered section heading (black disc with the number + H3 title), as in the booking form. */
export function NumHead({ n, title, style }: { n: number; title: string; style?: StyleProp<ViewStyle> }) {
  const { row } = useDir();
  return (
    <View style={[{ flexDirection: row, alignItems: 'center', gap: 12 }, style]} accessibilityRole="header">
      <View style={k.num}><Text style={{ fontFamily: font.bold, color: W, fontSize: 15 }}>{n}</Text></View>
      <T style={{ flex: 1, fontFamily: font.bold, fontSize: 20, lineHeight: 32, color: colors.ink }}>{title}</T>
    </View>
  );
}

/** Field label (.fld label), with an optional muted part. */
export function Lbl({ text, em }: { text: string; em?: string }) {
  return <T style={{ fontFamily: font.bold, fontSize: 14, color: colors.ink }}>{text}{em ? <Text style={{ fontFamily: font.regular, color: colors.muted }}> {em}</Text> : null}</T>;
}

/** Text input (.inp): 52 high, line-2 border, ink 2px when focused, red 2px on error. */
export function Inp({ bad, ltr, prefix, icon, style, ...p }: TextInputProps & { bad?: boolean; ltr?: boolean; prefix?: string; icon?: IconName }) {
  const { row, rtl } = useDir();
  const [foc, setFoc] = useState(false);
  const dirLtr = ltr || !rtl;
  return (
    <View style={[k.inp, { flexDirection: row }, foc && { borderWidth: 2, borderColor: colors.ink, paddingHorizontal: 13 }, bad && { borderWidth: 2, borderColor: colors.red, paddingHorizontal: 13 }, style as StyleProp<ViewStyle>]}>
      {icon ? <Ic name={icon} size={20} color={colors.muted} /> : null}
      {prefix ? (<><Text style={[NUM, { fontSize: 16, color: colors.ink }]}>{prefix}</Text><View style={k.inpSep} /></>) : null}
      <TextInput placeholderTextColor={colors.muted} {...p} onFocus={(e) => { setFoc(true); p.onFocus?.(e); }} onBlur={(e) => { setFoc(false); p.onBlur?.(e); }}
        style={[{ flex: 1, minWidth: 0, height: 48, fontFamily: font.regular, fontSize: 16, color: colors.ink, textAlign: p.textAlign ?? (rtl && !ltr ? 'right' : 'left'), writingDirection: dirLtr ? 'ltr' : 'rtl', paddingVertical: 0 }, noOutline]} />
    </View>
  );
}

/** Search pill (.inp.srch) with a red action on the reading end ("My location", "Nearest"). */
export function SearchPill({ value, onChangeText, placeholder, icon = 'search', action, onAction, actionBusy, testID }: {
  value: string; onChangeText: (s: string) => void; placeholder: string; icon?: IconName; action?: string; onAction?: () => void; actionBusy?: boolean; testID?: string;
}) {
  const { row, rtl } = useDir();
  return (
    <View style={[k.srch, { flexDirection: row }]}>
      <Ic name={icon} size={22} color={colors.muted} />
      <TextInput testID={testID} value={value} onChangeText={onChangeText} placeholder={placeholder} placeholderTextColor={colors.muted} returnKeyType="search" accessibilityLabel={placeholder}
        style={[{ flex: 1, minWidth: 0, height: 48, fontFamily: font.regular, fontSize: 16, color: colors.ink, textAlign: rtl ? 'right' : 'left', writingDirection: rtl ? 'rtl' : 'ltr', paddingVertical: 0 }, noOutline]} />
      {action && onAction ? (
        <Pressable onPress={onAction} disabled={actionBusy} accessibilityRole="button" accessibilityLabel={action} hitSlop={6} style={{ minHeight: 44, justifyContent: 'center', opacity: actionBusy ? 0.5 : 1 }}>
          <Text style={{ fontFamily: font.bold, fontSize: 16, color: colors.red }}>{action}</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

/** Banner (.ban): quiet stage, ok, warn or web (gold) with an icon. */
export function Ban({ icon = 'info', text, tone = 'q', onPress, children }: { icon?: IconName; text?: string; tone?: 'q' | 'ok' | 'warn' | 'web'; onPress?: () => void; children?: React.ReactNode }) {
  const { row } = useDir();
  const bg = tone === 'ok' ? colors.successBg : tone === 'warn' ? colors.warnBg : tone === 'web' ? colors.goldSoft : colors.stage;
  const fg = tone === 'ok' ? '#14532F' : tone === 'warn' ? '#5E3D00' : tone === 'web' ? colors.goldInk : colors.text;
  const body = (
    <View style={[k.ban, { flexDirection: row, backgroundColor: bg }, tone === 'web' && { borderWidth: 1, borderColor: colors.goldLine }]}>
      <Ic name={icon} size={22} color={fg} />
      <View style={{ flex: 1 }}>{text ? <T style={{ fontSize: 14, lineHeight: 22, color: fg }}>{text}</T> : null}{children}</View>
    </View>
  );
  return onPress ? <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={text}>{body}</Pressable> : body;
}

/** Disc with an icon (.ic in a stage circle): 40-56 size. */
export function IconDisc({ name, size = 48, bg = colors.stage, color = colors.ink }: { name: IconName; size?: number; bg?: string; color?: string }) {
  return <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: bg, alignItems: 'center', justifyContent: 'center' }}><Ic name={name} size={Math.round(size * 0.48)} color={color} /></View>;
}

/** Sticky bottom bar (.bar): total on the reading start, the one red button on the end. */
export function Bar({ children, pad = 0, style }: { children: React.ReactNode; pad?: number; style?: StyleProp<ViewStyle> }) {
  return <View style={[k.bar, { paddingBottom: 12 + pad }, style]}>{children}</View>;
}

/** Total block inside the bar: label, price, breakdown line. */
export function BarTotal({ label, amount, cur, note }: { label: string; amount: string; cur: string; note?: string }) {
  return (
    <View style={{ flex: 1, gap: 0 }}>
      <T style={{ fontSize: 12, lineHeight: 18, color: colors.muted }}>{label}</T>
      <Pr amount={amount} cur={cur} size={17} />
      {note ? <T numberOfLines={1} style={{ fontSize: 12, lineHeight: 18, color: colors.muted }}>{note}</T> : null}
    </View>
  );
}

/** Photo banner with a dark bottom gradient, a title and an optional gold tag (booking, insurance). */
export function PhotoHero({ source, title, tag, height = 150 }: { source: ImageSource | number; title: string; tag?: string; height?: number }) {
  const { alignStart } = useDir();
  return (
    <View style={[k.hero, { height }]} accessible accessibilityLabel={title}>
      <Image source={source} style={StyleSheet.absoluteFill} contentFit="cover" />
      <LinearGradient colors={['rgba(17,17,17,0)', 'rgba(17,17,17,0.62)']} style={StyleSheet.absoluteFill} start={{ x: 0, y: 0.35 }} end={{ x: 0, y: 1 }} />
      <View style={{ position: 'absolute', left: 16, right: 16, bottom: 12, gap: 6, alignItems: alignStart }}>
        {tag ? <View style={k.gold}><Text style={{ fontFamily: font.bold, fontSize: 12, lineHeight: 18, color: colors.ink }}>{tag}</Text></View> : null}
        <T style={{ fontFamily: font.bold, fontSize: 19, lineHeight: 28, color: W }}>{title}</T>
      </View>
    </View>
  );
}

/** Outline button with icon (.btn.s) sized for rows of 2 or 3. */
export function OutBtn({ title, icon, onPress, red, style, testID, small }: { title: string; icon?: IconName; onPress: () => void; red?: boolean; style?: StyleProp<ViewStyle>; testID?: string; small?: boolean }) {
  const { row, rtl } = useDir();
  const fg = red ? W : colors.ink;
  return (
    <PressableScale testID={testID} onPress={onPress} to={0.97} accessibilityRole="button" accessibilityLabel={title}
      style={[k.out, { flexDirection: row }, small && { gap: 6 }, red && { backgroundColor: colors.red, borderColor: colors.red }, style]}>
      {icon ? <Ic name={icon} size={small ? 18 : 20} color={fg} flip={rtl} /> : null}
      <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.85} style={{ flexShrink: 1, fontFamily: font.bold, fontSize: small ? 15 : 16, lineHeight: 24, color: fg }}>{title}</Text>
    </PressableScale>
  );
}

/** Red text action with an icon (.btn.q): "Send via WhatsApp", "New request". */
export function QBtn({ title, icon, onPress, testID }: { title: string; icon?: IconName; onPress: () => void; testID?: string }) {
  const { row } = useDir();
  return (
    <Pressable testID={testID} onPress={onPress} accessibilityRole="button" accessibilityLabel={title} style={{ flexDirection: row, alignItems: 'center', justifyContent: 'center', gap: 8, minHeight: 48 }}>
      {icon ? <Ic name={icon} size={22} color={colors.red} /> : null}
      <Text style={{ fontFamily: font.bold, fontSize: 16, color: colors.red }}>{title}</Text>
    </Pressable>
  );
}

/** Segmented progress (order tracking): n bars, the first `done` filled green (drawn from the reading start). */
export function Segments({ n, done }: { n: number; done: number }) {
  const { row } = useDir();
  return (
    <View style={{ flexDirection: row, gap: 6 }}>
      {Array.from({ length: n }, (_, i) => <View key={i} style={{ flex: 1, height: 6, borderRadius: 3, backgroundColor: i < done ? colors.success : colors.beige }} />)}
    </View>
  );
}

/** Vertical timeline (.tl): done = green disc with a tick, now = red ring, next = grey ring. */
export function Timeline({ steps }: { steps: { title: string; sub?: string; state: 'done' | 'now' | 'next' }[] }) {
  const { row } = useDir();
  return (
    <View>
      {steps.map((s, i) => (
        <View key={i} style={{ flexDirection: row, gap: 14, minHeight: 66 }} accessible accessibilityLabel={`${s.title}${s.sub ? `, ${s.sub}` : ''}`}>
          <View style={{ width: 24, alignItems: 'center' }}>
            <View style={[k.tdot, s.state === 'done' && { backgroundColor: colors.success, borderColor: colors.success }, s.state === 'now' && { borderWidth: 7, borderColor: colors.red }]}>
              {s.state === 'done' ? <Ic name="check" size={14} color={W} weight={2.4} /> : null}
            </View>
            {i < steps.length - 1 ? <View style={{ width: 2, flex: 1, backgroundColor: s.state === 'done' ? colors.success : colors.line, marginVertical: -1 }} /> : null}
          </View>
          <View style={{ flex: 1, paddingBottom: 18 }}>
            <T style={{ fontFamily: font.bold, fontSize: 16, color: s.state === 'next' ? colors.text : colors.ink }}>{s.title}</T>
            {s.sub ? <T style={{ fontSize: 14, color: colors.muted }}>{s.sub}</T> : null}
          </View>
        </View>
      ))}
    </View>
  );
}

/** White card with a hairline border (.card). */
export function Card({ children, style, testID }: { children: React.ReactNode; style?: StyleProp<ViewStyle>; testID?: string }) {
  return <View testID={testID} style={[k.card, style]}>{children}</View>;
}

/** Chip row (.chip) that scrolls from the reading start. */
export function ChipPill({ label, count, on, onPress, testID }: { label: string; count?: number; on: boolean; onPress: () => void; testID?: string }) {
  const { row } = useDir();
  return (
    <PressableScale testID={testID} onPress={onPress} to={0.95} haptics accessibilityRole="button" accessibilityState={{ selected: on }} accessibilityLabel={count != null ? `${label} ${count}` : label}
      style={[k.chip, { flexDirection: row }, on && { backgroundColor: colors.ink, borderColor: colors.ink }]}>
      <Text style={{ fontFamily: font.regular, fontSize: 15, color: on ? W : colors.ink }}>{label}</Text>
      {count != null ? <Text style={[NUM, { fontSize: 15, color: on ? 'rgba(255,255,255,0.75)' : colors.muted }]}>{count}</Text> : null}
    </PressableScale>
  );
}

const noOutline = (Platform.OS === 'web' ? { outlineStyle: 'none', outlineWidth: 0 } : {}) as object;

export const k = StyleSheet.create({
  rad: { width: 24, height: 24, borderRadius: 12, borderWidth: 1.5, borderColor: colors.line2, backgroundColor: W, alignItems: 'center', justifyContent: 'center' },
  radDot: { width: 10, height: 10, borderRadius: 5, backgroundColor: colors.red },
  chk: { width: 24, height: 24, borderRadius: 7, borderWidth: 1.5, borderColor: colors.line2, backgroundColor: W, alignItems: 'center', justifyContent: 'center' },
  opt: { gap: 12, alignItems: 'flex-start', padding: 14, borderWidth: 1, borderColor: colors.line2, borderRadius: radius.md, backgroundColor: W, minHeight: 64 },
  optOn: { borderWidth: 2, borderColor: colors.red, backgroundColor: colors.red, padding: 13 },
  tag: { alignItems: 'center', gap: 4, minHeight: 22, paddingHorizontal: 8, paddingVertical: 1, borderRadius: radius.xs },
  web: { paddingHorizontal: 8, minHeight: 22, borderRadius: radius.xs, borderWidth: 1.2, borderColor: '#C98A1B', backgroundColor: W, justifyContent: 'center' },
  dot: { width: 10, height: 10, borderRadius: 5, backgroundColor: colors.beige },
  num: { width: 28, height: 28, borderRadius: 14, backgroundColor: colors.ink, alignItems: 'center', justifyContent: 'center' },
  inp: { minHeight: 52, borderWidth: 1, borderColor: colors.line2, borderRadius: radius.sm, backgroundColor: W, alignItems: 'center', gap: 10, paddingHorizontal: 14 },
  inpSep: { width: 1, height: 28, backgroundColor: colors.line },
  srch: { height: 48, borderRadius: radius.pill, backgroundColor: colors.stage, alignItems: 'center', gap: 10, paddingHorizontal: 16 },
  ban: { gap: 10, alignItems: 'flex-start', paddingVertical: 12, paddingHorizontal: 14, borderRadius: 12 },
  bar: { backgroundColor: W, paddingTop: 12, paddingHorizontal: gutter, borderTopWidth: 1, borderTopColor: colors.line, shadowColor: '#111111', shadowOpacity: 0.06, shadowRadius: 20, shadowOffset: { width: 0, height: -6 }, elevation: 8 },
  hero: { borderRadius: radius.lg, overflow: 'hidden', backgroundColor: colors.stage },
  gold: { backgroundColor: colors.gold, borderRadius: radius.xs, paddingHorizontal: 8, minHeight: 22, justifyContent: 'center' },
  out: { height: 52, borderRadius: radius.md, borderWidth: 1.5, borderColor: colors.ink, backgroundColor: W, alignItems: 'center', justifyContent: 'center', gap: 8, paddingHorizontal: 12 },
  tdot: { width: 24, height: 24, borderRadius: 12, borderWidth: 2, borderColor: colors.line2, backgroundColor: W, alignItems: 'center', justifyContent: 'center' },
  card: { backgroundColor: W, borderWidth: 1, borderColor: colors.line, borderRadius: radius.md },
  chip: { height: 40, paddingHorizontal: 16, borderRadius: radius.pill, borderWidth: 1, borderColor: colors.line2, backgroundColor: W, alignItems: 'center', gap: 8 },
});
