"use client";

import React, { useMemo, useState, useEffect, useRef } from "react";
import { CustomCandle } from "./MainChart";

interface ChartXAxisProps {
    timeframe?: "1D" | "1W" | "1M" | "1m";
    allData: CustomCandle[];
    visibleCount: number;
    startIndex: number;
    crosshairIdx: number | null;
    onCrosshairChange: (idx: number | null) => void;
    onPan: (shift: number) => void;
}

export default function ChartXAxis({
    timeframe = "1D",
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

    const formatMinuteTickLabel = (rawTime: string): string | null => {
        const matched = rawTime.match(/(?:\d{4}-\d{2}-\d{2}\s+)?(\d{2}):(\d{2}):(\d{2})$/);
        if (!matched) {
            return null;
        }

        const hh = matched[1];
        const mm = matched[2];
        const ss = matched[3];
        if (ss !== "00" || Number(mm) % 15 !== 0) {
            return null;
        }

        return `${hh}:${mm}`;
    };

    const formatMinuteLastLabel = (rawTime: string): string => {
        const matched = rawTime.match(/(?:\d{4}-\d{2}-\d{2}\s+)?(\d{2}):(\d{2})(?::\d{2})?$/);
        if (!matched) {
            return rawTime;
        }
        return `${matched[1]}:${matched[2]}`;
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
    const crosshairX = isCrosshairVisible ? mapX(localCrosshairIdx) : 0;
    const crosshairCandle = isCrosshairVisible ? data[localCrosshairIdx] : null;
    const labelEntries = useMemo(() => {
        if (data.length === 0) {
            return [] as Array<{ index: number; x: number; text: string; anchor: "middle" | "end" }>;
        }

        const isMinute = timeframe === "1m";
        const step = Math.max(1, Math.floor(visibleCount / 10));
        const minGapPx = isMinute ? 54 : 86;
        const lastIndex = data.length - 1;

        const candidates: Array<{ index: number; x: number; text: string; anchor: "middle" | "end" }> = [];
        const candidateIndices: number[] = [];

        if (isMinute) {
            for (let i = lastIndex; i >= 0; i--) {
                const minuteTickLabel = formatMinuteTickLabel(data[i].time);
                if (minuteTickLabel !== null || i === lastIndex) {
                    candidateIndices.push(i);
                }
            }
        } else {
            for (let i = lastIndex; i >= 0; i -= step) {
                candidateIndices.push(i);
            }
            if (candidateIndices[candidateIndices.length - 1] !== 0) {
                candidateIndices.push(0);
            }
        }

        for (const i of candidateIndices) {
            const isLast = i === lastIndex;
            const raw = data[i].time;
            const minuteTickLabel = isMinute ? formatMinuteTickLabel(raw) : null;
            const text = isMinute ? (minuteTickLabel ?? formatMinuteLastLabel(raw)) : raw;
            const x = isLast ? width - padding.right : mapX(i);
            const anchor: "middle" | "end" = isLast ? "end" : "middle";
            candidates.push({ index: i, x, text, anchor });
        }

        const accepted: Array<{ index: number; x: number; text: string; anchor: "middle" | "end" }> = [];
        let rightMostX = Number.POSITIVE_INFINITY;
        for (const candidate of candidates) {
            if (rightMostX - candidate.x < minGapPx) {
                continue;
            }
            accepted.push(candidate);
            rightMostX = candidate.x;
        }

        return accepted.sort((a, b) => a.index - b.index);
    }, [data, timeframe, visibleCount, width, mapX, padding.right]);

    return (
        <div
            ref={containerRef}
            className="w-full flex-1 relative overflow-hidden cursor-crosshair select-none bg-white px-4"
            onMouseUp={handleMouseUp}
            onMouseLeave={handleMouseLeave}
        >
            <svg width={width} height={height} className="absolute inset-x-0 bottom-0"
                onMouseDown={handleMouseDown}
                onMouseMove={handleMouseMove}>

                {labelEntries.map((entry) => {
                    return (
                        <g key={`xaxis-${entry.index}`}>
                            <text
                                x={entry.x}
                                y={height / 2 + 4}
                                fontSize="11"
                                fill="#9CA3AF"
                                textAnchor={entry.anchor}
                                fontFamily="sans-serif"
                            >
                                {entry.text}
                            </text>
                        </g>
                    );
                })}

                {/* Vertical Time Tag for Crosshair */}
                {isCrosshairVisible && crosshairCandle && (
                    <g>
                        {(() => {
                            const boxWidth = timeframe === "1m" ? 150 : 90;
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
