import { Info } from 'lucide-react';

export interface FinancialTooltipData {
  title: string;
  desc: string;
  formula?: string;
  interpretation?: string;
}

export default function FinancialTooltipCard({ data }: { data: FinancialTooltipData }) {
  if (!data) return null;

  return (
    <div className="flex max-w-[320px] min-w-[280px] flex-col gap-2 p-1 whitespace-normal">
      <div className="mb-1 border-b border-gray-100 pb-2 font-bold text-gray-800">{data.title}</div>
      <p className="text-xs leading-relaxed text-gray-600">{data.desc}</p>

      {data.formula && (
        <div className="mt-1 flex items-center gap-2">
          <span className="shrink-0 rounded bg-gray-500 px-1.5 py-0.5 text-[10px] font-semibold tracking-wide text-white">
            산식
          </span>
          <code className="rounded bg-gray-100 px-2 py-0.5 text-xs break-all text-gray-700">
            {data.formula}
          </code>
        </div>
      )}

      {data.interpretation && (
        <div className="mt-2 flex items-start gap-1.5 rounded-md bg-emerald-50 p-2">
          <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600" />
          <p className="text-xs leading-snug text-emerald-800">{data.interpretation}</p>
        </div>
      )}
    </div>
  );
}
