// Colour option value (Arabic or English, as written in Shopify) -> swatch colour for product cards. Unknown names are skipped.
const MAP: [RegExp, string][] = [
  [/black|أسود|اسود/i, '#111111'], [/white|أبيض|ابيض/i, '#F3F1EA'], [/tortoise|havana|هافان|تورت|سلحفا/i, '#7A4B22'],
  [/brown|بني/i, '#7A3B1E'], [/honey|عسلي|caramel|كراميل/i, '#8A5A2B'], [/gold|ذهبي/i, '#C9A54A'], [/silver|فضي/i, '#C9CDD2'],
  [/gun|رصاصي/i, '#5E6369'], [/gr[ae]y|رمادي/i, '#8FA3A8'], [/navy|كحلي/i, '#1F2E4D'], [/blue|أزرق|ازرق/i, '#2F5D9E'],
  [/green|olive|أخضر|اخضر|زيتي/i, '#3B5B3A'], [/red|أحمر|احمر/i, '#B0322B'], [/burgundy|wine|عنابي/i, '#5A1F2B'],
  [/pink|rose|وردي|زهري/i, '#D9A3A8'], [/purple|violet|بنفسجي/i, '#6B4A8A'], [/beige|nude|بيج/i, '#D8C3A5'],
  [/crystal|clear|transparent|شفاف/i, '#E9EEF0'], [/yellow|أصفر|اصفر/i, '#E0B93A'], [/orange|برتقالي/i, '#D9762B'],
];
export const swatchOf = (value: string): string | null => {
  for (const [re, c] of MAP) if (re.test(value)) return c;
  return null;
};
