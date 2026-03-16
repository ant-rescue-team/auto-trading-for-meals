function cn(...classes: (string | undefined | null | false)[]) {
  return classes.filter(Boolean).join(' ');
}

interface KpiCardProps {
  icon: React.ReactNode;
  iconBg: string;
  label: string;
  value: string;
  valueColor?: string;
}

export function KpiCard({ icon, iconBg, label, value, valueColor }: KpiCardProps) {
  return (
    <div className="flex items-center gap-3.5 rounded-xl border border-zinc-100 bg-zinc-50 p-4">
      <div className={cn('flex h-9 w-9 shrink-0 items-center justify-center rounded-lg', iconBg)}>
        {icon}
      </div>
      <div className="min-w-0">
        <p className="text-xs font-medium text-zinc-500">{label}</p>
        <p
          className="truncate font-mono text-base font-bold text-zinc-900"
          style={valueColor ? { color: valueColor } : undefined}
        >
          {value}
        </p>
      </div>
    </div>
  );
}

export function KpiSkeleton() {
  return (
    <div className="flex items-center gap-3.5 rounded-xl border border-zinc-100 bg-zinc-50 p-4">
      <div className="h-11 w-11 shrink-0 animate-pulse rounded-lg bg-zinc-200" />
      <div className="flex-1 space-y-1.5">
        <div className="h-2.5 w-12 animate-pulse rounded bg-zinc-200" />
        <div className="h-4 w-20 animate-pulse rounded bg-zinc-200" />
      </div>
    </div>
  );
}
