"use client";

import React, { useMemo, useState, useEffect, useRef } from "react";
import { CustomCandle } from "./MainChart";

interface RsiChartProps {
    timeframe: "1D" | "1W" | "1M";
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

export default function RsiChart({
    timeframe,
    allData,
    visibleCount,
    startIndex,
    onPan,
    crosshairIdx,
    onCrosshairChange,
    onClose
}: RsiChartProps) {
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

    // RSI 14 Calculation
    const rsiData = useMemo(() => {
        const period = 14;
        const rsiArray: (number | null)[] = new Array(allData.length).fill(null);

        if (allData.length <= period) return rsiArray;

        let gains = 0;
        let losses = 0;

        for (let i = 1; i <= period; i++) {
            const diff = allData[i].close - allData[i - 1].close;
            if (diff >= 0) gains += diff;
            else losses -= diff;
        }

        let avgGain = gains / period;
        let avgLoss = losses / period;

        for (let i = period; i < allData.length; i++) {
            if (i > period) {
                const diff = allData[i].close - allData[i - 1].close;
                avgGain = ((avgGain * (period - 1)) + (diff > 0 ? diff : 0)) / period;
                avgLoss = ((avgLoss * (period - 1)) + (diff < 0 ? -diff : 0)) / period;
            }

            if (avgLoss === 0) {
                rsiArray[i] = 100;
            } else {
                const rs = avgGain / avgLoss;
                rsiArray[i] = 100 - (100 / (1 + rs));
            }
        }
        return rsiArray;
    }, [allData]);

    const visibleRsi = useMemo(() => {
        const start = Math.max(0, Math.min(startIndex, allData.length - visibleCount));
        return rsiData.slice(start, start + visibleCount);
    }, [rsiData, startIndex, visibleCount]);

    const { width, height } = dimensions;
    const padding = { top: 10, right: 10, bottom: 10, left: 50 };
    const innerWidth = width - padding.left - padding.right;
    const innerHeight = Math.max(1, height - padding.top - padding.bottom);

    const mapX = (index: number) => padding.left + (index + 0.5) * (innerWidth / data.length);
    const mapY = (val: number) => padding.top + innerHeight - (val / 100) * innerHeight;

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
    const legendVal = visibleRsi[legendIdx];

    return (
        <div className="bg-white rounded-lg flex-1 flex flex-col w-full mb-1 border border-gray-100 px-4 py-2 relative select-none"
            onMouseUp={handleMouseUp}
            onMouseLeave={handleMouseLeave}>

            {/* Legend UI */}
            <div className="absolute top-2 left-14 flex flex-col gap-1 text-[11px] pointer-events-none z-20" style={{ fontFamily: 'sans-serif' }}>
                <div className="flex gap-2 items-center group pointer-events-auto">
                    <button onClick={(e) => { e.preventDefault(); e.stopPropagation(); setIsExpanded(p => !p); }} className="text-gray-400 hover:text-gray-800 transition-colors">
                        {isExpanded ? <ChevronDown /> : <ChevronRight />}
                    </button>
                    <span className="font-semibold text-gray-700">RSI 14</span>
                    {isExpanded && legendVal !== null && (
                        <span style={{ color: '#8b5cf6' }}>{legendVal.toFixed(2)}</span>
                    )}
                    <div className="flex items-center opacity-0 group-hover:opacity-100 transition-opacity gap-1 ml-1 text-gray-400 cursor-pointer hover:text-red-500">
                        <button onClick={onClose} title="Close RSI">
                            <XIcon />
                        </button>
                    </div>
                </div>
            </div>

            <div className="flex justify-between items-center mb-0 z-10 shrink-0 h-4"></div>

            <div ref={containerRef} className="flex-1 w-full relative overflow-hidden cursor-crosshair">
                <svg width={width} height={height} className="absolute inset-0"
                    onMouseDown={handleMouseDown}
                    onMouseMove={handleMouseMove}>

                    {/* Y-Axis Guidelines (30, 70) */}
                    {[30, 70].map(tick => {
                        const y = mapY(tick);
                        return (
                            <g key={`rsi-tick-${tick}`}>
                                <line x1={padding.left} y1={y} x2={width - padding.right} y2={y} stroke="#E5E7EB" strokeDasharray="4 4" />
                                <text x={padding.left - 8} y={y + 4} fontSize="11" fill="#9CA3AF" fontFamily="sans-serif" textAnchor="end">
                                    {tick}
                                </text>
                            </g>
                        );
                    })}

                    {/* Fill Area between 30 and 70 (Optional but Binance style) */}
                    <rect
                        x={padding.left} y={mapY(70)}
                        width={innerWidth} height={mapY(30) - mapY(70)}
                        fill="#8b5cf6" fillOpacity="0.05"
                    />

                    {/* RSI Line */}
                    <polyline
                        points={visibleRsi.map((val, i) => val !== null ? `${mapX(i)},${mapY(val)}` : "").filter(p => p !== "").join(" ")}
                        fill="none"
                        stroke="#8b5cf6"
                        strokeWidth="1.5"
                    />

                    {/* Crosshair */}
                    {isCrosshairVisible && (
                        <g>
                            <line x1={crosshairX} y1={padding.top} x2={crosshairX} y2={height - padding.bottom} stroke="#4B5563" strokeDasharray="4 4" strokeWidth="1" />
                            {visibleRsi[localCrosshairIdx!] !== null && (
                                <g>
                                    <line x1={padding.left} y1={mapY(visibleRsi[localCrosshairIdx!]!)} x2={width - padding.right} y2={mapY(visibleRsi[localCrosshairIdx!]!)} stroke="#4B5563" strokeDasharray="2 2" strokeWidth="1" />
                                    {/* Y-Axis Label */}
                                    <rect x={0} y={mapY(visibleRsi[localCrosshairIdx!]!) - 10} width={padding.left - 4} height={20} fill="#111111" rx="2" />
                                    <text x={(padding.left - 4) / 2} y={mapY(visibleRsi[localCrosshairIdx!]!) + 4} fill="#FFFFFF" fontSize="11" fontFamily="sans-serif" textAnchor="middle" fontWeight="500">
                                        {visibleRsi[localCrosshairIdx!]!.toFixed(2)}
                                    </text>
                                </g>
                            )}


                        </g>
                    )}
                </svg>
            </div>
        </div>
    );
}
