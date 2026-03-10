"use client";

import React from "react";
import Tooltip from "@/components/ui/Tooltip";

interface ChartControlBarProps {
    isFullscreen?: boolean;
    compact?: boolean;
    selectedTimeframe: "1D" | "1W" | "1M" | "1m";
    onTimeframeChange: (tf: "1D" | "1W" | "1M" | "1m") => void;
    onToggleFullscreen?: () => void;
    showVolume: boolean;
    onToggleVolume: () => void;
    showMacd: boolean;
    onToggleMacd: () => void;
    showRsi: boolean;
    onToggleRsi: () => void;
    showStoch: boolean;
    onToggleStoch: () => void;
    activeIndicators: {
        ma5: boolean; ma20: boolean; ma60: boolean;
        ema12: boolean; ema26: boolean; bb: boolean; vwap: boolean;
    };
    onToggleIndicator: (key: keyof ChartControlBarProps["activeIndicators"]) => void;
}

export default function ChartControlBar({
    isFullscreen = false,
    compact = false,
    selectedTimeframe, onTimeframeChange, onToggleFullscreen,
    showVolume, onToggleVolume,
    showMacd, onToggleMacd,
    showRsi, onToggleRsi,
    showStoch, onToggleStoch,
    activeIndicators, onToggleIndicator
}: ChartControlBarProps) {
    const timeframes: ("1D" | "1W" | "1M" | "1m")[] = ["1D", "1W", "1M", "1m"];
    const wrapperClassName = compact
        ? "flex items-center gap-3 min-h-0 bg-transparent p-0 mb-0 border-0 flex-nowrap overflow-x-auto hide-scrollbar"
        : `flex items-center gap-4 bg-gray-50 p-3 min-h-[56px] rounded-lg border border-gray-100 mb-2 ${
            isFullscreen ? "flex-wrap" : "flex-nowrap overflow-x-auto hide-scrollbar"
        }`;

    return (
        <div className={wrapperClassName}>
            {/* Timeframe Selector */}
            <div className="flex items-center bg-gray-900 rounded-lg p-1 gap-1 shadow-sm shrink-0">
                {timeframes.map((tf) => (
                    <button
                        key={tf}
                        onClick={() => onTimeframeChange(tf)}
                        className={`cursor-pointer px-3 py-1.5 text-xs font-semibold rounded-md transition-colors ${selectedTimeframe === tf
                            ? "bg-gray-800 text-white shadow"
                            : "text-gray-400 hover:text-gray-200"
                            }`}
                    >
                        {tf}
                    </button>
                ))}
            </div>

            <div className="w-px h-5 bg-gray-300 mx-3 flex-shrink-0" />

            {/* Indicators */}
            <div className="flex items-center gap-1.5 select-none overflow-x-auto hide-scrollbar shrink-0">
                <Tooltip position={isFullscreen ? "bottom" : "top"} content={<div className="font-sans"><strong>5일선</strong><br />단기 생명선. 단기적인 추세 방향을 나타냅니다.</div>}>
                    <button
                        onClick={() => onToggleIndicator('ma5')}
                        className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-semibold cursor-pointer transition-colors ${activeIndicators.ma5 ? 'bg-gray-900 text-white' : 'text-gray-500 hover:text-gray-700 hover:bg-gray-100'}`}>
                        <span className={`w-2 h-2 rounded-full ${activeIndicators.ma5 ? 'bg-orange-500' : 'bg-gray-300'}`} />
                        5
                    </button>
                </Tooltip>
                <Tooltip position={isFullscreen ? "bottom" : "top"} content={<div className="font-sans"><strong>20일선</strong><br />추세선. 중기적인 상승/하락 추세를 판단하는 핵심 기준입니다.</div>}>
                    <button
                        onClick={() => onToggleIndicator('ma20')}
                        className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-semibold cursor-pointer transition-colors ${activeIndicators.ma20 ? 'bg-gray-900 text-white' : 'text-gray-500 hover:text-gray-700 hover:bg-gray-100'}`}>
                        <span className={`w-2 h-2 rounded-full ${activeIndicators.ma20 ? 'bg-emerald-500' : 'bg-gray-300'}`} />
                        20
                    </button>
                </Tooltip>
                <Tooltip position={isFullscreen ? "bottom" : "top"} content={<div className="font-sans"><strong>60일선</strong><br />수급선. 중장기 수급 상태와 시장의 방향성을 보여줍니다.</div>}>
                    <button
                        onClick={() => onToggleIndicator('ma60')}
                        className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-semibold cursor-pointer transition-colors ${activeIndicators.ma60 ? 'bg-gray-900 text-white' : 'text-gray-500 hover:text-gray-700 hover:bg-gray-100'}`}>
                        <span className={`w-2 h-2 rounded-full ${activeIndicators.ma60 ? 'bg-red-500' : 'bg-gray-300'}`} />
                        60
                    </button>
                </Tooltip>

                <div className="w-px h-4 bg-gray-200 mx-1 flex-shrink-0" />

                <Tooltip position={isFullscreen ? "bottom" : "top"} content={<div className="font-sans"><strong>EMA 12</strong><br />지수이동평균. 최근 가격에 더 가중치를 두어 단기 추세 반전을 빠르게 포착합니다.</div>}>
                    <button
                        onClick={() => onToggleIndicator('ema12')}
                        className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-semibold cursor-pointer transition-colors ${activeIndicators.ema12 ? 'bg-gray-900 text-white' : 'text-gray-500 hover:text-gray-700 hover:bg-gray-100'}`}>
                        <span className={`w-2 h-2 rounded-full ${activeIndicators.ema12 ? 'bg-blue-500' : 'bg-gray-300'}`} />
                        E12
                    </button>
                </Tooltip>
                <Tooltip position={isFullscreen ? "bottom" : "top"} content={<div className="font-sans"><strong>EMA 26</strong><br />지수이동평균. MACD 계산의 기준이 되는 중기 추세선입니다.</div>}>
                    <button
                        onClick={() => onToggleIndicator('ema26')}
                        className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-semibold cursor-pointer transition-colors ${activeIndicators.ema26 ? 'bg-gray-900 text-white' : 'text-gray-500 hover:text-gray-700 hover:bg-gray-100'}`}>
                        <span className={`w-2 h-2 rounded-full ${activeIndicators.ema26 ? 'bg-purple-500' : 'bg-gray-300'}`} />
                        E26
                    </button>
                </Tooltip>
                <Tooltip position={isFullscreen ? "bottom" : "top"} content={<div className="font-sans"><strong>볼린저 밴드 (BB)</strong><br />주가 변동성에 따라 밴드가 수축/확장하며 과매수/과매도 및 추세 전환을 나타냅니다.</div>}>
                    <button
                        onClick={() => onToggleIndicator('bb')}
                        className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-semibold cursor-pointer transition-colors ${activeIndicators.bb ? 'bg-gray-900 text-white' : 'text-gray-500 hover:text-gray-700 hover:bg-gray-100'}`}>
                        <span className={`w-2 h-2 rounded-full ${activeIndicators.bb ? 'bg-indigo-500' : 'bg-gray-300'}`} />
                        BB
                    </button>
                </Tooltip>
                <Tooltip position={isFullscreen ? "bottom" : "top"} content={<div className="font-sans"><strong>VWAP</strong><br />거래량 가중 평균가. 실질적인 평균가 지지/저항선으로 기관 및 단타의 기준이 됩니다.</div>}>
                    <button
                        onClick={() => onToggleIndicator('vwap')}
                        className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-semibold cursor-pointer transition-colors ${activeIndicators.vwap ? 'bg-gray-900 text-white' : 'text-gray-500 hover:text-gray-700 hover:bg-gray-100'}`}>
                        <span className={`w-2 h-2 rounded-full ${activeIndicators.vwap ? 'bg-yellow-600' : 'bg-gray-300'}`} />
                        VW
                    </button>
                </Tooltip>
            </div>

            <div className="w-px h-5 bg-gray-300 mx-1 flex-shrink-0" />

            {/* Indicators */}
            <div className="flex items-center gap-1.5 shrink-0">
                <Tooltip position={isFullscreen ? "bottom" : "top"} content={<div className="font-sans"><strong>MACD (이동평균 수렴발산)</strong><br />단/장기 이평선의 교차와 이격도를 통해 새로운 추세의 시작과 강도를 포착합니다.</div>}>
                    <button
                        onClick={onToggleMacd}
                        className={`cursor-pointer flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-semibold mr-1 transition-colors
                        ${showMacd ? 'bg-gray-900 text-white' : 'bg-transparent text-gray-500 hover:text-gray-700'}`}>
                        <span className={`w-2 h-2 rounded-full ${showMacd ? 'bg-emerald-500' : 'bg-gray-400'}`} />
                        MACD
                    </button>
                </Tooltip>
                <div className="w-px h-4 bg-gray-200 mx-1 flex-shrink-0" />
                <Tooltip position={isFullscreen ? "bottom" : "top"} content={<div className="font-sans"><strong>RSI 14 (상대강도지수)</strong><br />상승/하락의 상대적 강도. 70 이상은 과매수, 30 이하는 과매도권으로 해석합니다.</div>}>
                    <button
                        onClick={onToggleRsi}
                        className={`cursor-pointer flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-semibold transition-colors
                        ${showRsi ? 'bg-gray-900 text-white' : 'bg-transparent text-gray-500 hover:text-gray-700'}`}>
                        <span className={`w-2 h-2 rounded-full ${showRsi ? 'bg-blue-500' : 'bg-gray-400'}`} />
                        RSI
                    </button>
                </Tooltip>
                <Tooltip position={isFullscreen ? "bottom" : "top"} content={<div className="font-sans"><strong>Stochastic (14,3,3)</strong><br />일정 기간의 최저/최고가 대비 현재가 위치로, 변곡점 및 과매수/과매도를 잡습니다.</div>}>
                    <button
                        onClick={onToggleStoch}
                        className={`cursor-pointer flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-semibold transition-colors
                        ${showStoch ? 'bg-gray-900 text-white' : 'bg-transparent text-gray-500 hover:text-gray-700'}`}>
                        <span className={`w-2 h-2 rounded-full ${showStoch ? 'bg-purple-500' : 'bg-gray-400'}`} />
                        Stoch
                    </button>
                </Tooltip>
                <div className="w-px h-4 bg-gray-200 mx-1 flex-shrink-0" />
                <Tooltip position={isFullscreen ? "bottom" : "top"} content={<div className="font-sans"><strong>거래량 (Volume)</strong><br />주가 이동의 신뢰도를 판별하는 필수 핵심 지표입니다.</div>}>
                    <button
                        onClick={onToggleVolume}
                        className={`cursor-pointer flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-semibold transition-colors
                        ${showVolume ? 'bg-gray-900 text-white' : 'bg-transparent text-gray-500 hover:text-gray-700'}`}>
                        <span className={`w-2 h-2 rounded-full ${showVolume ? 'bg-negative' : 'bg-gray-400'}`} />
                        Vol
                    </button>
                </Tooltip>
            </div>

            {/* Right Tools Icons */}
            <div className="flex items-center gap-3 pr-2 text-gray-400 shrink-0 ml-auto">
                <button className="cursor-pointer hover:text-gray-700 transition" onClick={onToggleFullscreen} title="전체화면">
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 14v6h6m10-10V4h-6m-4 10l8-8" />
                    </svg>
                </button>
            </div>
        </div>
    );
}
