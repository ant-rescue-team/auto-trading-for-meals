"use client";

import React, { useMemo, useState, useEffect, useRef } from "react";
import { CustomCandle } from "./MainChart";

interface StochChartProps {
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

export default function StochChart({
    timeframe,
    allData,
    visibleCount,
    startIndex,
    onPan,
    crosshairIdx,
    onCrosshairChange,
    onClose
}: StochChartProps) {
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

    // Stochastic Oscillator (14, 3, 3) Calculation
    const stochData = useMemo(() => {
        const nK = 14;
        const nD1 = 3;
        const nD2 = 3;

        const fastKArray: (number | null)[] = new Array(allData.length).fill(null);

        // 1. Calculate Fast %K
        for (let i = nK - 1; i < allData.length; i++) {
            let highestHigh = -Infinity;
            let lowestLow = Infinity;
            for (let j = 0; j < nK; j++) {
                const candle = allData[i - j];
                if (candle.high > highestHigh) highestHigh = candle.high;
                if (candle.low < lowestLow) lowestLow = candle.low;
            }
            const currentClose = allData[i].close;
            if (highestHigh !== lowestLow) {
                fastKArray[i] = ((currentClose - lowestLow) / (highestHigh - lowestLow)) * 100;
            } else {
                fastKArray[i] = 100;
            }
        }

        // 2. Slow %K (which is SMA of Fast %K with period nD1)
        const slowKArray: (number | null)[] = new Array(allData.length).fill(null);
        for (let i = nK - 1 + nD1 - 1; i < allData.length; i++) {
            let sum = 0;
            for (let j = 0; j < nD1; j++) {
                sum += fastKArray[i - j]!;
            }
            slowKArray[i] = sum / nD1;
        }

        // 3. Slow %D (which is SMA of Slow %K with period nD2)
        const slowDArray: (number | null)[] = new Array(allData.length).fill(null);
        for (let i = nK - 1 + nD1 - 1 + nD2 - 1; i < allData.length; i++) {
            let sum = 0;
            for (let j = 0; j < nD2; j++) {
                sum += slowKArray[i - j]!;
            }
            slowDArray[i] = sum / nD2;
        }

        return { slowKArray, slowDArray };
    }, [allData]);

    const visibleStochK = useMemo(() => {
        const start = Math.max(0, Math.min(startIndex, allData.length - visibleCount));
        return stochData.slowKArray.slice(start, start + visibleCount);
    }, [stochData.slowKArray, startIndex, visibleCount]);

    const visibleStochD = useMemo(() => {
        const start = Math.max(0, Math.min(startIndex, allData.length - visibleCount));
        return stochData.slowDArray.slice(start, start + visibleCount);
    }, [stochData.slowDArray, startIndex, visibleCount]);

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
    const legendK = visibleStochK[legendIdx];
    const legendD = visibleStochD[legendIdx];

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
                    <span className="font-semibold text-gray-700">Stoch (14, 3, 3)</span>
                    {isExpanded && (
                        <>
                            {legendK !== null && <span style={{ color: '#3b82f6' }}>%K {legendK.toFixed(2)}</span>}
                            {legendD !== null && <span style={{ color: '#f97316' }}>%D {legendD.toFixed(2)}</span>}
                        </>
                    )}
                    <div className="flex items-center opacity-0 group-hover:opacity-100 transition-opacity gap-1 ml-1 text-gray-400 cursor-pointer hover:text-red-500">
                        <button onClick={onClose} title="Close Stoch">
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

                    {/* Y-Axis Guidelines (20, 80) */}
                    {[20, 80].map(tick => {
                        const y = mapY(tick);
                        return (
                            <g key={`stoch-tick-${tick}`}>
                                <line x1={padding.left} y1={y} x2={width - padding.right} y2={y} stroke="#E5E7EB" strokeDasharray="4 4" />
                                <text x={padding.left - 8} y={y + 4} fontSize="11" fill="#9CA3AF" fontFamily="sans-serif" textAnchor="end">
                                    {tick}
                                </text>
                            </g>
                        );
                    })}

                    {/* Fill Area between 20 and 80 */}
                    <rect
                        x={padding.left} y={mapY(80)}
                        width={innerWidth} height={mapY(20) - mapY(80)}
                        fill="#3b82f6" fillOpacity="0.05"
                    />

                    {/* Stoch %K Line */}
                    <polyline
                        points={visibleStochK.map((val, i) => val !== null ? `${mapX(i)},${mapY(val)}` : "").filter(p => p !== "").join(" ")}
                        fill="none"
                        stroke="#3b82f6"
                        strokeWidth="1.5"
                    />

                    {/* Stoch %D Line */}
                    <polyline
                        points={visibleStochD.map((val, i) => val !== null ? `${mapX(i)},${mapY(val)}` : "").filter(p => p !== "").join(" ")}
                        fill="none"
                        stroke="#f97316"
                        strokeWidth="1.5"
                    />

                    {/* Crosshair */}
                    {isCrosshairVisible && (
                        <g>
                            <line x1={crosshairX} y1={padding.top} x2={crosshairX} y2={height - padding.bottom} stroke="#4B5563" strokeDasharray="4 4" strokeWidth="1" />
                            {visibleStochK[localCrosshairIdx!] !== null && (
                                <g>
                                    <line x1={padding.left} y1={mapY(visibleStochK[localCrosshairIdx!]!)} x2={width - padding.right} y2={mapY(visibleStochK[localCrosshairIdx!]!)} stroke="#4B5563" strokeDasharray="2 2" strokeWidth="1" />
                                </g>
                            )}


                        </g>
                    )}
                </svg>
            </div>
        </div>
    );
}
