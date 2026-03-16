import { formatKRW } from '../constants';

interface ChartTooltipProps {
  active?: boolean;
  payload?: Array<{ value: number }>;
  label?: string;
}

export function ChartTooltip({ active, payload, label }: ChartTooltipProps) {
  if (active && payload && payload.length) {
    return (
      <div className="rounded-lg border border-zinc-200 bg-white px-3 py-2 shadow-lg">
        <p className="text-xs text-zinc-500">{label}</p>
        <p className="font-mono text-sm font-semibold">₩{formatKRW(payload[0].value)}</p>
      </div>
    );
  }
  return null;
}
