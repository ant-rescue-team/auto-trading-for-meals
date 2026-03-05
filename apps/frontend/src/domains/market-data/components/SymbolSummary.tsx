import Tooltip from "@/components/ui/Tooltip";
import InfoTooltip from "@/components/ui/InfoTooltip";

export default function SymbolSummary() {
    return (
        <div className="bg-white rounded-lg p-5 border border-gray-100 w-full mb-4 shadow-sm flex flex-col gap-6">
            <div className="flex justify-between items-start">
                {/* Left: Name, Code, Price */}
                <div className="flex flex-col gap-2">
                    <div className="flex items-center gap-2">
                        <h1 className="text-2xl font-bold text-gray-900 tracking-tight">삼성전자</h1>
                        <span className="px-2 py-0.5 text-sm rounded border border-gray-300 text-gray-600 font-medium tracking-wider">005930</span>
                        <span className="px-2 py-0.5 text-sm rounded bg-gray-900 text-white font-medium">반도체</span>
                    </div>
                    <div className="flex items-baseline gap-3 mt-1">
                        <span className="text-4xl font-extrabold text-gray-900 tracking-tighter">80,800</span>
                        <div className="flex items-center text-positive font-semibold text-lg tracking-tight">
                            <span>▲</span>
                            <span className="ml-1">1,850 (+2.34%)</span>
                        </div>
                    </div>
                </div>

                {/* Right: Stats Grid */}
                <div className="grid grid-cols-3 gap-x-10 gap-y-3 text-sm mt-1">
                    <div className="flex justify-between w-full items-center">
                        <span className="flex items-center gap-1 text-gray-400 font-medium">
                            시가총액
                            <InfoTooltip content="발행 주식수 × 현재 주가 (기업의 시장 가치)" />
                        </span>
                        <span className="text-gray-800 font-semibold">482.5조</span>
                    </div>

                    <div className="flex justify-between w-full items-center">
                        <span className="flex items-center gap-1 text-gray-400 font-medium">
                            PER
                            <InfoTooltip
                                content={
                                    <span className="flex items-center gap-1">
                                        주가수익비율 (주가를
                                        <Tooltip content="당기순이익을 주식수로 나눈 값 (EPS)" isNested>
                                            <span className="underline decoration-dashed decoration-gray-400 cursor-help underline-offset-[3px]">주당순이익</span>
                                        </Tooltip>
                                        으로 나눈 값)
                                    </span>
                                }
                            />
                        </span>
                        <span className="text-gray-800 font-semibold">12.8</span>
                    </div>

                    <div className="flex justify-between w-full items-center">
                        <span className="flex items-center gap-1 text-gray-400 font-medium">
                            외국인
                            <InfoTooltip content="외국인 투자자의 보유 주식 비율" />
                        </span>
                        <span className="text-gray-800 font-semibold">55.2%</span>
                    </div>

                    <div className="flex justify-between w-full items-center">
                        <span className="flex items-center gap-1 text-gray-400 font-medium">
                            거래량
                            <InfoTooltip content="하루 동안 거래된 주식의 총 수량" />
                        </span>
                        <span className="text-gray-800 font-semibold">15,420K</span>
                    </div>

                    <div className="flex justify-between w-full items-center">
                        <span className="flex items-center gap-1 text-gray-400 font-medium">
                            PBR
                            <InfoTooltip
                                content={
                                    <span className="flex items-center gap-1">
                                        주가순자산비율 (주가를
                                        <Tooltip content="순자산을 주식수로 나눈 값 (BPS)" isNested>
                                            <span className="underline decoration-dashed decoration-gray-400 cursor-help underline-offset-[3px]">주당순자산</span>
                                        </Tooltip>
                                        으로 나눈 값)
                                    </span>
                                }
                            />
                        </span>
                        <span className="text-gray-800 font-semibold">1.21</span>
                    </div>

                    <div className="flex justify-between w-full items-center">
                        <span className="flex items-center gap-1 text-gray-400 font-medium">
                            EPS
                            <InfoTooltip
                                content={
                                    <span className="flex items-center gap-1">
                                        주당순이익 (
                                        <Tooltip content="기업이 경영 활동을 통해 얻은 최종 순수익" isNested>
                                            <span className="underline decoration-dashed decoration-gray-400 cursor-help underline-offset-[3px]">당기순이익</span>
                                        </Tooltip>
                                        을 주식수로 나눈 값)
                                    </span>
                                }
                            />
                        </span>
                        <span className="text-gray-800 font-semibold">6,312</span>
                    </div>
                </div>
            </div>

            {/* Bottom: 52-Week Range */}
            <div className="flex items-center gap-4 w-full">
                <span className="text-xs font-bold text-gray-300 w-8">52W</span>
                <span className="text-sm font-semibold text-negative w-14 text-right">59,000</span>

                {/* Range Slider Visualization */}
                <div className="flex-1 relative h-1.5 bg-gray-100 rounded-full mx-2 flex items-center">
                    {/* Filled bar representing current price position */}
                    <div
                        className="absolute left-0 top-0 h-full bg-positive rounded-l-full"
                        style={{ width: '73%' }}
                    />
                    {/* Position Knob */}
                    <div
                        className="absolute w-3 h-3 bg-positive border-2 border-white rounded-full shadow-sm"
                        style={{ left: '73%', transform: 'translate(-50%, 0)' }}
                    />
                </div>

                <span className="text-sm font-semibold text-positive w-14">88,900</span>
            </div>
        </div>
    );
}
