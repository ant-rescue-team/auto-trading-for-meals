import indicesData from '@/domains/market-data/mock/indicesData.json';

export default function IndicesBar() {
  /** 등락률에 따른 색상 (빨강=상승, 파랑=하락) */
  const getChangeColor = (rate: number) => {
    if (rate > 0) return 'text-[var(--color-positive)]';
    if (rate < 0) return 'text-[var(--color-negative)]';
    return 'text-gray-500';
  };

  /** 등락률 포맷 */
  const formatChangeRate = (rate: number) => {
    const sign = rate > 0 ? '+' : '';
    return `${sign}${rate.toFixed(2)}%`;
  };

  return (
    <div className="flex shrink-0 gap-2 border-b border-[var(--color-oatmeal-green-dark)] p-4">
      {indicesData.map((index) => (
        <div
          key={index.name}
          className="flex flex-1 flex-col items-center rounded-lg border border-[var(--color-oatmeal-green-dark)] bg-[#f8f6f0] p-2"
        >
          <span className="text-xs font-medium text-gray-500">{index.name}</span>
          <span className={`text-base font-bold ${getChangeColor(index.changeRate)}`}>
            {index.value.toLocaleString()}
          </span>
          <span className={`text-[11px] font-medium ${getChangeColor(index.changeRate)}`}>
            {formatChangeRate(index.changeRate)}
          </span>
        </div>
      ))}
    </div>
  );
}
