// Spin colours. Red, maroon and white come from src/theme.ts; gold is spin-only (the theme has no gold token).
import { colors } from '../theme';
import { luminance, segmentColors } from './wheel';

export const GOLD = '#C9A24D';
export const GOLD_LIGHT = '#F2D78C';
export const GOLD_DEEP = '#8E6B22';
/** pale gold surface (discount code box) */
export const CREAM = '#FFF9EA';

/** Default segment fills: red / white / gold / white …, maroon closes an odd circle. */
export const defaultColors = (n: number) => segmentColors(n, [colors.red, colors.card, GOLD, colors.maroon]);

/** Label colour that reads on a segment fill. */
export const labelOn = (fill: string) => (luminance(fill) > 0.3 ? colors.maroon : colors.card);
