import type { ReactNode } from 'react';

function cn(...classes: (string | undefined | null | false)[]) {
  return classes.filter(Boolean).join(' ');
}

interface KpiCardProps {
  icon: ReactNode;
  iconBg: string;
  label: string;
  value: string;
  subValue?: string; // 보조 수치 (예: 퍼센트)
  valueColor?: string;
  subValueColor?: string;
}

export function KpiCard({
  icon,
  iconBg,
  label,
  value,
  subValue,
  valueColor,
  subValueColor,
}: KpiCardProps) {
  return (
    <div className="flex flex-col gap-2.5 rounded-xl border border-zinc-100 bg-zinc-50 p-3 lg:p-3.5">
      {/* 레이블 행: 아이콘 + 레이블 */}
      <div className="flex items-center gap-1.5">
        <div className={cn('flex h-6 w-6 shrink-0 items-center justify-center rounded-md', iconBg)}>
          {icon}
        </div>
        <p className="text-[11px] font-medium text-zinc-500">{label}</p>
      </div>
      {/* 값 행 */}
      <div className="min-w-0">
        <p
          className="font-mono text-sm leading-snug font-bold break-all text-zinc-900 lg:text-[15px]"
          style={valueColor ? { color: valueColor } : undefined}
        >
          {value}
        </p>
        {subValue && (
          <p
            className="mt-0.5 font-mono text-xs font-semibold"
            style={
              subValueColor
                ? { color: subValueColor }
                : valueColor
                  ? { color: valueColor }
                  : { color: '#71717a' }
            }
          >
            {subValue}
          </p>
        )}
      </div>
    </div>
  );
}

export function KpiSkeleton() {
  return (
    <div className="flex flex-col gap-2.5 rounded-xl border border-zinc-100 bg-zinc-50 p-3 lg:p-3.5">
      <div className="flex items-center gap-1.5">
        <div className="h-6 w-6 shrink-0 animate-pulse rounded-md bg-zinc-200" />
        <div className="h-2.5 w-14 animate-pulse rounded bg-zinc-200" />
      </div>
      <div className="space-y-1">
        <div className="h-4 w-full animate-pulse rounded bg-zinc-200" />
        <div className="h-3 w-10 animate-pulse rounded bg-zinc-200" />
      </div>
    </div>
  );
}
