"use client";

import React, { useMemo, useState, useEffect, useRef } from "react";
import { CustomCandle } from "./MainChart";

interface ChartXAxisProps {
    allData: CustomCandle[];
    visibleCount: number;
    startIndex: number;
    crosshairIdx: number | null;
    onCrosshairChange: (idx: number | null) => void;
    onPan: (shift: number) => void;
}

export default function ChartXAxis({
    allData,
    visibleCount,
    startIndex,
    crosshairIdx,
    onCrosshairChange,
    onPan
}: ChartXAxisProps) {
    const containerRef = useRef<HTMLDivElement>(null);
    const [dimensions, setDimensions] = useState({ width: 800, height: 30 });

    const [isDragging, setIsDragging] = useState(false);
    const [dragStartX, setDragStartX] = useState(0);

    const data = useMemo(() => {
        const start = Math.max(0, Math.min(startIndex, allData.length - visibleCount));
        return allData.slice(start, start + visibleCount);
    }, [allData, startIndex, visibleCount]);

    useEffect(() => {
        if (!containerRef.current) return;
        const resizeObserver = new ResizeObserver(entries => {
            if (!entries || entries.length === 0) return;
            const { width, height } = entries[0].contentRect;
            setDimensions({ width: width || 800, height: height || 30 });
        });
        resizeObserver.observe(containerRef.current);
        return () => resizeObserver.disconnect();
    }, []);

    const { width, height } = dimensions;
    const padding = { top: 0, right: 10, bottom: 0, left: 50 };
    const innerWidth = width - padding.left - padding.right;

    const mapX = (index: number) => padding.left + (index + 0.5) * (innerWidth / data.length);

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
    const crosshairX = isCrosshairVisible ? mapX(localCrosshairIdx) : 0;
    const crosshairCandle = isCrosshairVisible ? data[localCrosshairIdx] : null;

    return (
        <div
            ref={containerRef}
            className="w-full flex-1 relative overflow-hidden cursor-crosshair select-none bg-white rounded-b-lg border-x border-b border-gray-100 px-4 pb-2"
            onMouseUp={handleMouseUp}
            onMouseLeave={handleMouseLeave}
        >
            <svg width={width} height={height} className="absolute inset-x-0 bottom-0"
                onMouseDown={handleMouseDown}
                onMouseMove={handleMouseMove}>

                {data.map((d, i) => {
                    const x = mapX(i);
                    const showLabel = i % Math.max(1, Math.floor(visibleCount / 10)) === 0;

                    return (
                        <g key={`xaxis-${i}`}>
                            {/* Time Labels */}
                            {showLabel && (
                                <text
                                    x={x}
                                    y={height / 2 + 4}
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

                {/* Vertical Time Tag for Crosshair */}
                {isCrosshairVisible && crosshairCandle && (
                    <g>
                        {(() => {
                            const boxWidth = 90;
                            const halfBox = boxWidth / 2;
                            // Clamp X position
                            const clampedX = Math.max(
                                padding.left + halfBox,
                                Math.min(width - padding.right - halfBox, crosshairX)
                            );
                            return (
                                <g>
                                    <rect
                                        x={clampedX - halfBox} y={height / 2 - 10}
                                        width={boxWidth} height={20}
                                        fill="#111111" rx="2"
                                    />
                                    <text
                                        x={clampedX} y={height / 2 + 4}
                                        fill="#FFFFFF" fontSize="11"
                                        fontFamily="sans-serif" textAnchor="middle" fontWeight="500"
                                    >
                                        {crosshairCandle.time}
                                    </text>
                                </g>
                            );
                        })()}
                    </g>
                )}
            </svg>
        </div>
    );
}

