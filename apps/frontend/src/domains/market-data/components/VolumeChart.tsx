"use client";

import React, { useMemo, useState, useEffect, useRef } from "react";
import { getMockDataByTimeframe, CustomCandle } from "./MainChart";

interface VolumeChartProps {
    timeframe?: "1D" | "1W" | "1M";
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

export default function VolumeChart({
    timeframe = "1D",
    allData,
    visibleCount,
    startIndex,
    onPan,
    crosshairIdx,
    onCrosshairChange,
    onClose
}: VolumeChartProps) {
    const containerRef = useRef<HTMLDivElement>(null);
    const [dimensions, setDimensions] = useState({ width: 800, height: 150 });

    // Local Drag State
    const [isDragging, setIsDragging] = useState(false);
    const [dragStartX, setDragStartX] = useState(0);

    const [isExpanded, setIsExpanded] = useState(true);

    // Derived Visible Data
    const data = useMemo(() => {
        const start = Math.max(0, Math.min(startIndex, allData.length - visibleCount));
        return allData.slice(start, start + visibleCount);
    }, [allData, startIndex, visibleCount]);

    // Custom Colors from globals.css
    const [themeColors, setThemeColors] = useState({
        positive: "#f02828", // fallback
        negative: "#2b28f0"  // fallback
    });

    useEffect(() => {
        if (!containerRef.current) return;
        const resizeObserver = new ResizeObserver(entries => {
            if (!entries || entries.length === 0) return;
            const { width, height } = entries[0].contentRect;
            setDimensions({ width: width || 800, height: height || 150 });
        });
        resizeObserver.observe(containerRef.current);

        // Read CSS variables
        const rootStyle = getComputedStyle(document.documentElement);
        setThemeColors({
            positive: rootStyle.getPropertyValue('--color-positive').trim() || "#f02828",
            negative: rootStyle.getPropertyValue('--color-negative').trim() || "#2b28f0"
        });

        return () => resizeObserver.disconnect();
    }, []);

    // Volume MA20 calculation
    const volumeMA = useMemo(() => {
        const period = 20;
        return allData.map((d, i) => {
            if (i < period - 1) return null;
            let sum = 0;
            for (let j = 0; j < period; j++) sum += allData[i - j].volume;
            return sum / period;
        });
    }, [allData]);

    const visibleVolumeMA = useMemo(() => {
        const start = Math.max(0, Math.min(startIndex, allData.length - visibleCount));
        return volumeMA.slice(start, start + visibleCount);
    }, [volumeMA, startIndex, visibleCount]);

    const { width, height } = dimensions;
    const padding = { top: 10, right: 10, bottom: 10, left: 50 };
    const innerWidth = width - padding.left - padding.right;
    const innerHeight = Math.max(1, height - padding.top - padding.bottom);

    const { maxVolume } = useMemo(() => {
        if (data.length === 0) return { maxVolume: 1 };
        const vols = data.map(d => d.volume);
        return {
            maxVolume: Math.max(...vols) * 1.1, // Add 10% headroom
        };
    }, [data]);

    const formatVolume = (vol: number) => {
        if (vol >= 1000000) return (vol / 1000000).toFixed(1) + 'M';
        if (vol >= 1000) return (vol / 1000).toFixed(1) + 'K';
        return vol.toString();
    };

    const mapX = (index: number) => {
        return padding.left + (index + 0.5) * (innerWidth / data.length);
    };

    const mapVolY = (vol: number) => {
        return padding.top + innerHeight - (vol / maxVolume) * innerHeight;
    };

    // Y-Axis Grid calculation (Volume)
    const yTickCount = 3;
    const yTicks = Array.from({ length: yTickCount }).map((_, i) => maxVolume * (i / (yTickCount - 1)));

    // Interaction Handlers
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

        // Crosshair logic
        if (mouseX >= padding.left && mouseX <= width - padding.right &&
            mouseY >= padding.top && mouseY <= height - padding.bottom) {

            const rawIndex = Math.floor(((mouseX - padding.left) / innerWidth) * data.length);
            const clampedIndex = Math.max(0, Math.min(data.length - 1, rawIndex));
            onCrosshairChange(startIndex + clampedIndex);
        } else {
            onCrosshairChange(null);
        }
    };

    const handleMouseUp = () => {
        setIsDragging(false);
    };

    const handleMouseLeave = () => {
        setIsDragging(false);
        onCrosshairChange(null);
    };

    // Derived crosshair local position
    const localCrosshairIdx = crosshairIdx !== null ? crosshairIdx - startIndex : null;
    const isCrosshairVisible = localCrosshairIdx !== null && localCrosshairIdx >= 0 && localCrosshairIdx < data.length;
    const crosshairX = isCrosshairVisible ? mapX(localCrosshairIdx) : 0;
    const crosshairCandle = isCrosshairVisible ? data[localCrosshairIdx] : null;

    // Derived Legend Data
    const legendIdx = (isCrosshairVisible && localCrosshairIdx !== null) ? localCrosshairIdx : data.length - 1;
    const legendCandle = data[legendIdx];
    const legendVolMA = visibleVolumeMA[legendIdx];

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
                    <span className="font-semibold text-gray-700">Vol</span>
                    {isExpanded && (
                        <>
                            {legendCandle && <span className="text-gray-500">{formatVolume(legendCandle.volume)}</span>}
                            {legendVolMA && <span style={{ color: '#F59E0B' }}>MA20 {formatVolume(legendVolMA)}</span>}
                        </>
                    )}
                    <div className="flex items-center opacity-0 group-hover:opacity-100 transition-opacity gap-1 ml-1 text-gray-400 cursor-pointer hover:text-red-500">
                        <button onClick={onClose} title="Close Volume">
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
                    {/* Y-Axis Guidelines & Labels */}
                    {yTicks.map((tick, i) => {
                        const y = mapVolY(tick);
                        return (
                            <g key={`y-tick-vol-${i}`}>
                                <line
                                    x1={padding.left}
                                    y1={y}
                                    x2={width - padding.right}
                                    y2={y}
                                    stroke="#F3F4F6"
                                    strokeDasharray="4 4"
                                />
                                <text
                                    x={padding.left - 8}
                                    y={y + 4}
                                    fontSize="11"
                                    fill="#9CA3AF"
                                    fontFamily="sans-serif"
                                    textAnchor="end"
                                >
                                    {formatVolume(tick)}
                                </text>
                            </g>
                        );
                    })}

                    {/* Volume Histogram */}
                    {data.map((d, i) => {
                        const x = mapX(i);
                        const isUp = d.close >= d.open;
                        // Hex + opacity: append '66' for 40% opacity
                        const volColor = isUp ? `${themeColors.positive}66` : `${themeColors.negative}66`;
                        const candleWidth = (innerWidth / data.length) * 0.6;

                        // Height of the bar is simply the mapped scale subtracted from bottom
                        const yPos = mapVolY(d.volume);
                        const volH = (padding.top + innerHeight) - yPos;

                        // Show X label less frequently
                        const showLabel = i % Math.max(1, Math.floor(visibleCount / 10)) === 0;

                        return (
                            <g key={`vol-${i}`}>
                                <rect
                                    x={x - candleWidth / 2}
                                    y={yPos}
                                    width={candleWidth}
                                    height={Math.max(1, volH)}
                                    fill={volColor}
                                />

                                {/* Time Labels for sync with MainChart */}
                                {showLabel && (
                                    <text
                                        x={x}
                                        y={height - padding.bottom + 15}
                                        fontSize="11"
                                        fill="#9CA3AF"
                                        textAnchor="middle"
                                        fontFamily="sans-serif"
                                    >
                                        {d.time}
                                    </text>
                                )}
                            </g>
                        );
                    })}

                    {/* Volume MA Line */}
                    <polyline
                        points={visibleVolumeMA.map((val, i) => val !== null ? `${mapX(i)},${mapVolY(val)}` : "").filter(p => p !== "").join(" ")}
                        fill="none"
                        stroke="#F59E0B"
                        strokeWidth="1.5"
                    />

                    {/* Interactive Crosshair overlay */}
                    {isCrosshairVisible && crosshairCandle && (
                        <g>
                            {/* Vertical Line */}
                            <line
                                x1={crosshairX} y1={padding.top}
                                x2={crosshairX} y2={height - padding.bottom}
                                stroke="#4B5563" strokeDasharray="4 4" strokeWidth="1"
                            />

                            {/* Horizontal Line at hovered Volume */}
                            <line
                                x1={padding.left} y1={mapVolY(crosshairCandle.volume)}
                                x2={width - padding.right} y2={mapVolY(crosshairCandle.volume)}
                                stroke="#4B5563" strokeDasharray="2 2" strokeWidth="1"
                            />

                            {/* Horizontal Volume Tag (Left Y-Axis) */}
                            {(() => {
                                const cy = mapVolY(crosshairCandle.volume);
                                return (
                                    <g>
                                        <rect
                                            x={0} y={cy - 10}
                                            width={padding.left - 4} height={20}
                                            fill="#111111" rx="2"
                                        />
                                        <text
                                            x={padding.left - 8} y={cy + 4}
                                            fill="#FFFFFF" fontSize="11"
                                            fontFamily="sans-serif" textAnchor="end" fontWeight="500"
                                        >
                                            {(crosshairCandle.volume / 1000).toFixed(1)}K
                                        </text>
                                    </g>
                                );
                            })()}


                        </g>
                    )}
                </svg>
            </div>
        </div>
    );
}
