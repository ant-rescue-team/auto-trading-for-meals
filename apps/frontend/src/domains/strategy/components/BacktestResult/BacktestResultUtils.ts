import { StrategyBacktestEventsResult } from '@/domains/strategy/api/strategyBacktestApi';

export const formatCurrency = (value: number | null | undefined): string => {
  if (value == null) return '0원';
  return new Intl.NumberFormat('ko-KR', { style: 'currency', currency: 'KRW' }).format(value);
};

export const formatPercent = (value: number | null | undefined): string => {
  if (value == null) return '0.00%';
  return `${value.toFixed(2)}%`;
};

export const formatDateTime = (value: string | null | undefined): string => {
  if (!value) return '-';
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return value;
  return parsed.toLocaleString('ko-KR', {
    hour12: false,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
};

export const formatElapsed = (elapsedMs: number | null | undefined): string => {
  if (elapsedMs == null || elapsedMs < 0) return '-';
  if (elapsedMs < 1000) return `${elapsedMs}ms`;
  return `${(elapsedMs / 1000).toFixed(2)}s`;
};

export function getColorByCode(code: string): string {
  if (!code || code === 'cash') return '#f3f4f6';

  let hash = 0;
  for (let i = 0; i < code.length; i++) {
    hash = code.charCodeAt(i) + ((hash << 5) - hash);
  }
  const absHash = Math.abs(hash);

  // 12 distinct professional base hues to ensure variety
  const baseHues = [
    215, // Blue (Samsung style)
    350, // Crimson/Soft Red (Hyundai style)
    42, // Gold/Mustard (Lotte style)
    165, // Emerald Green
    25, // Terracotta/Orange
    275, // Muted Purple
    195, // Sky Blue/Cyan
    85, // Muted Lime
    10, // Deep Sienna/Brown
    320, // Berry/Rose
    245, // Indigo
    130, // Forest Green
  ];

  const hue = baseHues[absHash % baseHues.length];

  // Tonal variation index (0: Base, 1: Deep, 2: Light)
  const toneIndex = Math.floor(absHash / baseHues.length) % 3;

  let s = 50;
  let l = 55;

  // Adjust for visibility of light hues
  if (hue === 42 || hue === 85) {
    s = 60;
    l = 50;
  }

  // Apply tonal variations to double the distinct color space
  if (toneIndex === 1) {
    s += 15; // More vibrant
    l -= 10; // Darker
  } else if (toneIndex === 2) {
    s -= 15; // More muted
    l += 15; // Lighter
  }

  return `hsl(${hue}, ${s}%, ${l}%)`;
}

export function getMonochromaticColors(
  events: StrategyBacktestEventsResult['events'],
): Record<string, string> {
  const maxWeights = new Map<string, number>();

  events.forEach((event) => {
    event.positions.forEach((pos) => {
      const currentMax = maxWeights.get(pos.code) || 0;
      if (pos.weight > currentMax) {
        maxWeights.set(pos.code, pos.weight);
      }
    });
  });

  const sortedCodes = Array.from(maxWeights.entries())
    .sort((a, b) => b[1] - a[1])
    .map((e) => e[0]);

  const colorMap: Record<string, string> = {};
  colorMap['cash'] = '#E8E3D6'; // Requested Beige

  const palette = [
    '#2C465D', // Muted Deep Navy
    '#E7DECB', // Muted Cream / Sand
    '#DF9A38', // Muted Golden Yellow
    '#C56F35', // Muted Terracotta
    '#9B3330', // Muted Deep Red
  ];

  sortedCodes.forEach((code, index) => {
    colorMap[code] = palette[index % palette.length];
  });

  return colorMap;
}
