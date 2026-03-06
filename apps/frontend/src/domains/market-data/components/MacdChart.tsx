"use client";

import React, { useMemo, useState, useEffect, useRef } from "react";
import Tooltip from "@/components/ui/Tooltip";
import { CustomCandle } from "./MainChart";

interface MacdChartProps {
    timeframe: "1D" | "1W" | "1M" | "1m";
    allData: CustomCandle[];
    visibleCount: number;
    startIndex: number;
    onPan: (shift: number) => void;
    crosshairIdx: number | null;
    onCrosshairChange: (idx: number | null) => void;
    onClose?: () => void;
}

const ChevronDown = () => <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polyline points="6 9 12 15 18 9"></polyline></svg>;
const ChevronRight = () => <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polyline points="9 18 15 12 9 6"></polyline></svg>;
const XIcon = () => <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>;

export default function MacdChart({
    timeframe,
    allData,
    visibleCount,
    startIndex,
    onPan,
    crosshairIdx,
    onCrosshairChange,
    onClose
}: MacdChartProps) {
    const containerRef = useRef<HTMLDivElement>(null);
    const [dimensions, setDimensions] = useState({ width: 800, height: 140 });

    const [isDragging, setIsDragging] = useState(false);
    const [dragStartX, setDragStartX] = useState(0);
    const [isExpanded, setIsExpanded] = useState(true);

    const data = useMemo(() => {
        const start = Math.max(0, Math.min(startIndex, allData.length - visibleCount));
        return allData.slice(start, start + visibleCount);
    }, [allData, startIndex, visibleCount]);

    useEffect(() => {
        if (!containerRef.current) return;
        const resizeObserver = new ResizeObserver(entries => {
            if (!entries || entries.length === 0) return;
            const { width, height } = entries[0].contentRect;
            setDimensions({ width: width || 800, height: height || 140 });
        });
        resizeObserver.observe(containerRef.current);
        return () => resizeObserver.disconnect();
    }, []);

    // MACD (12, 26, 9) Calculation
    const macdData = useMemo(() => {
        const fastPeriod = 12;
        const slowPeriod = 26;
        const signalPeriod = 9;

        const calcEMA = (period: number) => {
            const k = 2 / (period + 1);
            let prevEma: number | null = null;
            return allData.map((d, i) => {
                if (i === 0) { prevEma = d.close; return d.close; }
                if (prevEma === null) return null;
                const ema = (d.close - prevEma) * k + prevEma;
                prevEma = ema;
                return ema;
            });
        };

        const fastEMA = calcEMA(fastPeriod);
        const slowEMA = calcEMA(slowPeriod);

        const macdLine = allData.map((_, i) => {
            if (fastEMA[i] === null || slowEMA[i] === null) return null;
            return fastEMA[i]! - slowEMA[i]!;
        });

        // Calculate Signal Line (EMA of MACD Line)
        const kSignal = 2 / (signalPeriod + 1);
        let prevSignal: number | null = null;
        let signalCount = 0;

        const signalLine = macdLine.map((val, i) => {
            if (val === null) return null;
            if (prevSignal === null) {
                signalCount++;
                if (signalCount === signalPeriod) {
                    // Simple average for first value
                    let sum = 0;
                    for (let j = 0; j < signalPeriod; j++) sum += macdLine[i - j]!;
                    prevSignal = sum / signalPeriod;
                    return prevSignal;
                }
                return null;
            }
            const ema = (val - prevSignal) * kSignal + prevSignal;
            prevSignal = ema;
            return ema;
        });

        const histogram = macdLine.map((val, i) => {
            if (val === null || signalLine[i] === null) return null;
            return val - signalLine[i]!;
        });

        return { macdLine, signalLine, histogram };
    }, [allData]);

    const visibleMACD = useMemo(() => {
        const start = Math.max(0, Math.min(startIndex, allData.length - visibleCount));
        return {
            macd: macdData.macdLine.slice(start, start + visibleCount),
            signal: macdData.signalLine.slice(start, start + visibleCount),
            hist: macdData.histogram.slice(start, start + visibleCount)
        };
    }, [macdData, startIndex, visibleCount]);

    const { width, height } = dimensions;
    const padding = { top: 10, right: 10, bottom: 10, left: 50 };
    const innerWidth = width - padding.left - padding.right;
    const innerHeight = Math.max(1, height - padding.top - padding.bottom);

    // Y Scale:
    // - Mixed +/- values: symmetric around 0 (current behavior)
    // - All positive: move 0-line near bottom (about lower 1/5)
    // - All negative: move 0-line near top (about upper 1/5)
    const yDomain = useMemo(() => {
        const values: number[] = [];
        visibleMACD.macd.forEach((v) => { if (v !== null) values.push(v); });
        visibleMACD.signal.forEach((v) => { if (v !== null) values.push(v); });
        visibleMACD.hist.forEach((v) => { if (v !== null) values.push(v); });

        if (values.length === 0) {
            return { min: -1, max: 1 };
        }

        const minRaw = Math.min(...values);
        const maxRaw = Math.max(...values);

        // All positive: give small negative space to push 0-line downward.
        if (minRaw >= 0) {
            const upper = maxRaw === 0 ? 1 : maxRaw * 1.08;
            const lower = -upper * 0.25;
            return { min: lower, max: upper };
        }

        // All negative: give small positive space to push 0-line upward.
        if (maxRaw <= 0) {
            const lower = minRaw * 1.08;
            const upper = Math.abs(lower) * 0.25;
            return { min: lower, max: upper };
        }

        const absMax = Math.max(Math.abs(minRaw), Math.abs(maxRaw)) * 1.08;
        return { min: -absMax, max: absMax };
    }, [visibleMACD]);

    const mapX = (index: number) => padding.left + (index + 0.5) * (innerWidth / data.length);
    const mapY = (val: number) => {
        const range = yDomain.max - yDomain.min || 1;
        return padding.top + ((yDomain.max - val) / range) * innerHeight;
    };

    const handleMouseDown = (e: React.MouseEvent) => {
        setIsDragging(true);
        setDragStartX(e.clientX);
    };

    const handleMouseMove = (e: React.MouseEvent) => {
        if (!containerRef.current) return;
        const rect = containerRef.current.getBoundingClientRect();
        const mouseX = e.clientX - rect.left;
        const mouseY = e.clientY - rect.top;

        if (isDragging) {
            const dx = e.clientX - dragStartX;
            const candlesShifted = Math.round((dx / innerWidth) * visibleCount);

            if (candlesShifted !== 0) {
                onPan(candlesShifted);
                setDragStartX(e.clientX);
            }
        }

        if (mouseX >= padding.left && mouseX <= width - padding.right &&
            mouseY >= padding.top && mouseY <= height - padding.bottom) {
            const rawIndex = Math.floor(((mouseX - padding.left) / innerWidth) * data.length);
            const clampedIndex = Math.max(0, Math.min(data.length - 1, rawIndex));
            onCrosshairChange(startIndex + clampedIndex);
        } else {
            onCrosshairChange(null);
        }
    };

    const handleMouseUp = () => setIsDragging(false);
    const handleMouseLeave = () => {
        setIsDragging(false);
        onCrosshairChange(null);
    };

    const localCrosshairIdx = crosshairIdx !== null ? crosshairIdx - startIndex : null;
    const isCrosshairVisible = localCrosshairIdx !== null && localCrosshairIdx >= 0 && localCrosshairIdx < data.length;
    const crosshairX = isCrosshairVisible ? mapX(localCrosshairIdx!) : 0;

    const legendIdx = (isCrosshairVisible && localCrosshairIdx !== null) ? localCrosshairIdx : data.length - 1;
    const legendMacd = visibleMACD.macd[legendIdx];
    const legendSignal = visibleMACD.signal[legendIdx];
    const legendHist = visibleMACD.hist[legendIdx];

    const candleWidth = (innerWidth / data.length) * 0.6;

    return (
        <div className="bg-white flex-1 flex flex-col w-full px-4 py-0 relative select-none"
            onMouseUp={handleMouseUp}
            onMouseLeave={handleMouseLeave}>

            {/* Legend UI */}
            <div className="absolute top-2 left-14 flex flex-col gap-1 text-[11px] pointer-events-none z-20" style={{ fontFamily: 'sans-serif' }}>
                <div className="flex gap-2 items-center group pointer-events-auto">
                    <button onClick={(e) => { e.preventDefault(); e.stopPropagation(); setIsExpanded(p => !p); }} className="text-gray-400 hover:text-gray-800 transition-colors">
                        {isExpanded ? <ChevronDown /> : <ChevronRight />}
                    </button>
                    <span className="font-semibold text-gray-700">MACD (12, 26, 9)</span>
                    {isExpanded && (
                        <>
                            {legendMacd !== null && (
                                <Tooltip className="px-1 py-0.5 rounded hover:bg-gray-100 transition-colors" position="bottom" content={<div className="font-sans"><strong>MACD 선</strong><br />단기(12) EMA와 장기(26) EMA의 차이입니다.</div>}>
                                    <span style={{ color: '#3b82f6' }} className="cursor-help">MACD {legendMacd.toFixed(2)}</span>
                                </Tooltip>
                            )}
                            {legendSignal !== null && (
                                <Tooltip className="px-1 py-0.5 rounded hover:bg-gray-100 transition-colors" position="bottom" content={<div className="font-sans"><strong>Signal 선</strong><br />MACD 선의 9일 이동평균입니다. 교차에 의미가 있습니다.</div>}>
                                    <span style={{ color: '#f59e0b' }} className="cursor-help">Signal {legendSignal.toFixed(2)}</span>
                                </Tooltip>
                            )}
                            {legendHist !== null && (
                                <Tooltip className="px-1 py-0.5 rounded hover:bg-gray-100 transition-colors" position="bottom" content={<div className="font-sans"><strong>Histogram</strong><br />MACD 선과 Signal 선의 차이입니다. 추세의 강도를 보여줍니다.</div>}>
                                    <span style={{ color: legendHist >= 0 ? '#10b981' : '#ef4444' }} className="cursor-help">Hist {legendHist.toFixed(2)}</span>
                                </Tooltip>
                            )}
                        </>
                    )}
                    <div className="flex items-center opacity-0 group-hover:opacity-100 transition-opacity gap-1 ml-1 text-gray-400 cursor-pointer hover:text-red-500">
                        <button onClick={onClose} title="Close MACD">
                            <XIcon />
                        </button>
                    </div>
                </div>
            </div>

            <div ref={containerRef} className="flex-1 w-full relative overflow-hidden cursor-crosshair">
                <svg width={width} height={height} className="absolute inset-0"
                    onMouseDown={handleMouseDown}
                    onMouseMove={handleMouseMove}>

                    {/* Zero Line */}
                    <line x1={padding.left} y1={mapY(0)} x2={width - padding.right} y2={mapY(0)} stroke="#E5E7EB" strokeDasharray="4 4" />
                    <text x={padding.left - 8} y={mapY(0) + 4} fontSize="11" fill="#9CA3AF" fontFamily="sans-serif" textAnchor="end">0</text>

                    {/* MACD Histogram */}
                    {visibleMACD.hist.map((val, i) => {
                        if (val === null) return null;
                        const x = mapX(i);
                        const yZero = mapY(0);
                        const yVal = mapY(val);
                        const histColor = val >= 0 ? '#10b981' : '#ef4444';

                        return (
                            <rect
                                key={`hist-${i}`}
                                x={x - candleWidth / 2}
                                y={val >= 0 ? yVal : yZero}
                                width={candleWidth}
                                height={Math.abs(yVal - yZero)}
                                fill={histColor}
                                fillOpacity={0.6}
                            />
                        );
                    })}

                    {/* MACD Line */}
                    <polyline
                        points={visibleMACD.macd.map((val, i) => val !== null ? `${mapX(i)},${mapY(val)}` : "").filter(p => p !== "").join(" ")}
                        fill="none"
                        stroke="#3b82f6"
                        strokeWidth="1.5"
                    />

                    {/* Signal Line */}
                    <polyline
                        points={visibleMACD.signal.map((val, i) => val !== null ? `${mapX(i)},${mapY(val)}` : "").filter(p => p !== "").join(" ")}
                        fill="none"
                        stroke="#f59e0b"
                        strokeWidth="1.5"
                    />

                    {/* Crosshair */}
                    {isCrosshairVisible && (
                        <g>
                            <line x1={crosshairX} y1={padding.top} x2={crosshairX} y2={height - padding.bottom} stroke="#4B5563" strokeDasharray="4 4" strokeWidth="1" />
                            {visibleMACD.macd[localCrosshairIdx!] !== null && (
                                <g>
                                    <line x1={padding.left} y1={mapY(visibleMACD.macd[localCrosshairIdx!]!)} x2={width - padding.right} y2={mapY(visibleMACD.macd[localCrosshairIdx!]!)} stroke="#4B5563" strokeDasharray="2 2" strokeWidth="1" />
                                </g>
                            )}


                        </g>
                    )}
                </svg>
            </div>
        </div>
    );
}
