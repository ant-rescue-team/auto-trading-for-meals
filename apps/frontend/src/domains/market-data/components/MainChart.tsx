"use client";

import React, { useMemo, useState, useEffect, useRef } from "react";

// Types
export interface CustomCandle {
    time: string;
    open: number;
    high: number;
    low: number;
    close: number;
    volume: number;
}

interface MainChartProps {
    timeframe?: "1D" | "1W" | "1M" | "1m";
    allData: CustomCandle[];
    visibleCount: number;
    startIndex: number;
    onPan: (shift: number) => void;
    onZoom?: (deltaY: number, anchorIndex: number) => void;
    crosshairIdx: number | null;
    onCrosshairChange: (idx: number | null) => void;
    activeIndicators: {
        ma5: boolean; ma20: boolean; ma60: boolean;
        ema12: boolean; ema26: boolean; bb: boolean; vwap: boolean;
    };
    onToggleIndicator?: (key: 'ma5' | 'ma20' | 'ma60' | 'ema12' | 'ema26' | 'bb' | 'vwap') => void;
    onChartReadyChange?: (ready: boolean) => void;
}

const ChevronDown = () => <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polyline points="6 9 12 15 18 9"></polyline></svg>;
const ChevronRight = () => <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polyline points="9 18 15 12 9 6"></polyline></svg>;
const XIcon = () => <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>;

export default function MainChart({
    timeframe = "1D",
    allData,
    visibleCount,
    startIndex,
    onPan,
    onZoom,
    crosshairIdx,
    onCrosshairChange,
    activeIndicators,
    onToggleIndicator,
    onChartReadyChange
}: MainChartProps) {
    const rootRef = useRef<HTMLDivElement>(null);
    const containerRef = useRef<HTMLDivElement>(null);
    const [dimensions, setDimensions] = useState({ width: 800, height: 350 });
    const [hasMeasured, setHasMeasured] = useState(false);

    // Local Drag State
    const [isDragging, setIsDragging] = useState(false);
    const [dragStartX, setDragStartX] = useState(0);

    // Crosshair exact Y position (only when hovering MainChart)
    const [localMouseY, setLocalMouseY] = useState<number | null>(null);

    // Filter expansions
    const [expandedBlocks, setExpandedBlocks] = useState({
        ohlc: true,
        ma: true,
        ema: true,
        bb: true,
        vwap: true,
    });
    const toggleBlock = (key: keyof typeof expandedBlocks) => {
        setExpandedBlocks(prev => ({ ...prev, [key]: !prev[key] }));
    };

    // Derived Visible Data
    const data = useMemo(() => {
        const start = Math.max(0, Math.min(startIndex, allData.length - visibleCount));
        return allData.slice(start, start + visibleCount);
    }, [allData, startIndex, visibleCount]);

    // Custom Colors from globals.css
    const [themeColors, setThemeColors] = useState({
        positive: "#f02828",
        negative: "#2b28f0"
    });

    useEffect(() => {
        if (!containerRef.current) return;
        const resizeObserver = new ResizeObserver(entries => {
            if (!entries || entries.length === 0) return;
            const { width, height } = entries[0].contentRect;
            // Prevent setting height to 0 when rendering
            setDimensions({ width: width || 800, height: height || 350 });
            if (width > 0 && height > 0) {
                setHasMeasured(true);
            }
        });
        resizeObserver.observe(containerRef.current);

        // Read CSS variables once mounted
        const rootStyle = getComputedStyle(document.documentElement);
        setThemeColors({
            positive: rootStyle.getPropertyValue('--color-positive').trim() || "#f02828",
            negative: rootStyle.getPropertyValue('--color-negative').trim() || "#2b28f0"
        });

        return () => resizeObserver.disconnect();
    }, []);

    useEffect(() => {
        const element = rootRef.current;
        if (!element) {
            return;
        }

        const preventWheelDefault = (event: WheelEvent) => {
            event.preventDefault();
        };

        element.addEventListener("wheel", preventWheelDefault, { passive: false });
        return () => {
            element.removeEventListener("wheel", preventWheelDefault);
        };
    }, []);

    const { width, height } = dimensions;
    const padding = { top: 50, right: 10, bottom: 10, left: 50 }; // y-axis on the left
    const innerWidth = width - padding.left - padding.right;
    const innerHeight = Math.max(1, height - padding.top - padding.bottom);

    // Compute Min/Max for Scales
    const { minPrice, maxPrice } = useMemo(() => {
        const lows = data.map(d => d.low);
        const highs = data.map(d => d.high);
        const minP = Math.min(...lows);
        const maxP = Math.max(...highs);
        const paddingP = (maxP - minP) * 0.1; // 10% padding
        return {
            minPrice: minP - paddingP,
            maxPrice: maxP + paddingP,
        };
    }, [data]);
    const isScaleReady =
        hasMeasured &&
        data.length > 0 &&
        Number.isFinite(minPrice) &&
        Number.isFinite(maxPrice) &&
        maxPrice >= minPrice;

    useEffect(() => {
        onChartReadyChange?.(isScaleReady);
    }, [isScaleReady, onChartReadyChange]);

    // Scaling helpers
    const mapY = (price: number) => {
        if (maxPrice === minPrice) return padding.top + innerHeight / 2;
        return padding.top + (1 - (price - minPrice) / (maxPrice - minPrice)) * innerHeight;
    };

    const candleWidth = (innerWidth / data.length) * 0.72;
    const mapX = (index: number) => {
        return padding.left + (index + 0.5) * (innerWidth / data.length);
    };

    // Calculate All Indicators
    const indicators = useMemo(() => {
        const calcSMA = (period: number) => {
            return allData.map((d, i) => {
                if (i < period - 1) return null;
                let sum = 0;
                for (let j = 0; j < period; j++) sum += allData[i - j].close;
                return sum / period;
            });
        };

        const calcEMA = (period: number) => {
            const k = 2 / (period + 1);
            let prevEma: number | null = null;
            return allData.map((d, i) => {
                if (i === 0) { prevEma = d.close; return d.close; }
                if (prevEma === null) return null; // Shouldn't happen
                const ema = (d.close - prevEma) * k + prevEma;
                prevEma = ema;
                return ema;
            });
        };

        const calcBB = (period: number, multiplier: number) => {
            const sma = calcSMA(period);
            return allData.map((d, i) => {
                if (i < period - 1 || sma[i] === null) return { upper: null, lower: null, middle: null };

                let sumSquare = 0;
                for (let j = 0; j < period; j++) {
                    const diff = allData[i - j].close - sma[i]!;
                    sumSquare += diff * diff;
                }
                const variance = sumSquare / period;
                const stdDev = Math.sqrt(variance);
                return {
                    middle: sma[i],
                    upper: sma[i]! + stdDev * multiplier,
                    lower: sma[i]! - stdDev * multiplier
                };
            });
        };

        const calcVWAP = () => {
            // In realistic scenarios, VWAP resets daily or weekly. For this chart, we'll calculate a cumulative VWAP for the entire dataset provided, or a rolling 20-period for visualization similarity.
            // We will do a 20-period rolling VWAP for demonstration
            const period = 20;
            return allData.map((d, i) => {
                if (i < period - 1) return null;
                let sumVP = 0;
                let sumV = 0;
                for (let j = 0; j < period; j++) {
                    const typicalPrice = (allData[i - j].high + allData[i - j].low + allData[i - j].close) / 3;
                    sumVP += typicalPrice * allData[i - j].volume;
                    sumV += allData[i - j].volume;
                }
                return sumV === 0 ? d.close : sumVP / sumV;
            });
        };

        const fullMa5 = activeIndicators.ma5 ? calcSMA(5) : [];
        const fullMa20 = activeIndicators.ma20 ? calcSMA(20) : [];
        const fullMa60 = activeIndicators.ma60 ? calcSMA(60) : [];
        const fullEma12 = activeIndicators.ema12 ? calcEMA(12) : [];
        const fullEma26 = activeIndicators.ema26 ? calcEMA(26) : [];
        const fullBb = activeIndicators.bb ? calcBB(20, 2) : [];
        const fullVwap = activeIndicators.vwap ? calcVWAP() : [];

        const start = Math.max(0, Math.min(startIndex, allData.length - visibleCount));
        const end = start + visibleCount;

        return {
            ma5: fullMa5.slice(start, end),
            ma20: fullMa20.slice(start, end),
            ma60: fullMa60.slice(start, end),
            ema12: fullEma12.slice(start, end),
            ema26: fullEma26.slice(start, end),
            bb: fullBb.slice(start, end),
            vwap: fullVwap.slice(start, end)
        };
    }, [allData, startIndex, visibleCount, activeIndicators]);

    const getPath = (values: number[]) => {
        return values.map((val, i) => `${i === 0 ? 'M' : 'L'} ${mapX(i)} ${mapY(val)}`).join(" ");
    };

    // Y-Axis Grid calculation
    const yTickCount = 5;
    const yTicks = Array.from({ length: yTickCount }).map((_, i) => minPrice + (maxPrice - minPrice) * (i / (yTickCount - 1)));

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
            // Save global data index
            onCrosshairChange(startIndex + clampedIndex);
            setLocalMouseY(mouseY);
        } else {
            onCrosshairChange(null);
            setLocalMouseY(null);
        }
    };

    const handleWheel = (e: React.WheelEvent) => {
        e.preventDefault();
        e.stopPropagation();

        if (!containerRef.current || !onZoom || data.length === 0) {
            return;
        }

        const rect = containerRef.current.getBoundingClientRect();
        const mouseX = e.clientX - rect.left;
        const mouseY = e.clientY - rect.top;

        if (
            mouseX < padding.left || mouseX > width - padding.right ||
            mouseY < padding.top || mouseY > height - padding.bottom
        ) {
            return;
        }

        const rawIndex = Math.floor(((mouseX - padding.left) / innerWidth) * data.length);
        const clampedIndex = Math.max(0, Math.min(data.length - 1, rawIndex));
        const anchorIndex = startIndex + clampedIndex;
        onCrosshairChange(anchorIndex);
        onZoom(e.deltaY, anchorIndex);
    };

    const handleMouseUp = () => {
        setIsDragging(false);
    };

    const handleMouseLeave = () => {
        setIsDragging(false);
        onCrosshairChange(null);
        setLocalMouseY(null);
    };

    // Derived crosshair local position
    const localCrosshairIdx = crosshairIdx !== null ? crosshairIdx - startIndex : null;
    const isCrosshairVisible = localCrosshairIdx !== null && localCrosshairIdx >= 0 && localCrosshairIdx < data.length;
    const crosshairX = isCrosshairVisible ? mapX(localCrosshairIdx) : 0;
    const crosshairCandle = isCrosshairVisible ? data[localCrosshairIdx] : null;
    const latestCandle = data.length > 0 ? data[data.length - 1] : null;
    const latestLineColor = latestCandle
        ? (latestCandle.close >= latestCandle.open ? themeColors.positive : themeColors.negative)
        : "#111111";
    const latestPriceYRaw = latestCandle ? mapY(latestCandle.close) : null;
    const latestPriceY = latestPriceYRaw === null
        ? null
        : Math.max(padding.top + 11, Math.min(height - padding.bottom - 11, latestPriceYRaw));

    // Derived Legend Data (fallback to latest visible candle if not hovering)
    const legendIdx = (isCrosshairVisible && localCrosshairIdx !== null) ? localCrosshairIdx : data.length - 1;
    const legendCandle = data[legendIdx];

    return (
        <div ref={rootRef} className="bg-white flex-1 flex flex-col w-full p-4 relative pt-6 select-none"
            onMouseUp={handleMouseUp}
            onMouseLeave={handleMouseLeave}>

            {/* SVG Container */}
            <div ref={containerRef} className="flex-1 w-full relative overflow-hidden cursor-crosshair">
                <svg width={width} height={height} className="absolute inset-0"
                    onMouseDown={handleMouseDown}
                    onMouseMove={handleMouseMove}
                    onWheel={handleWheel}>
                    {/* Y-Axis Guidelines & Labels */}
                    {yTicks.map((tick, i) => {
                        const y = mapY(tick);
                        return (
                            <g key={`y-tick-${i}`}>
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
                                    {(tick / 1000).toFixed(1)}K
                                </text>
                            </g>
                        );
                    })}

                    {/* Moving Averages */}
                    {/* Indicators Output */}

                    {/* Bollinger Bands Background Area */}
                    {activeIndicators.bb && indicators.bb.length > 0 && (
                        <path
                            d={indicators.bb.map((val, i) => val.upper !== null ? `${i === 0 || indicators.bb[i - 1].upper === null ? "M" : "L"} ${mapX(i)} ${mapY(val.upper)}` : "").join(" ") +
                                indicators.bb.slice().reverse().map((val, i) => {
                                    const realIdx = indicators.bb.length - 1 - i;
                                    return val.lower !== null ? ` L ${mapX(realIdx)} ${mapY(val.lower)}` : "";
                                }).join("") + " Z"
                            }
                            fill="rgba(99, 102, 241, 0.05)" // indigo-500 light
                        />
                    )}

                    {/* Standard MA Lines */}
                    {activeIndicators.ma5 && (
                        <path
                            d={indicators.ma5.map((val, i) => val !== null ? `${i === 0 || indicators.ma5[i - 1] === null ? "M" : "L"} ${mapX(i)} ${mapY(val)}` : "").join(" ")}
                            fill="none" stroke="#F59E0B" strokeWidth="1.5" strokeLinejoin="round" />
                    )}
                    {activeIndicators.ma20 && (
                        <path
                            d={indicators.ma20.map((val, i) => val !== null ? `${i === 0 || indicators.ma20[i - 1] === null ? "M" : "L"} ${mapX(i)} ${mapY(val)}` : "").join(" ")}
                            fill="none" stroke="#10b981" strokeWidth="1.5" strokeLinejoin="round" />
                    )}
                    {activeIndicators.ma60 && (
                        <path
                            d={indicators.ma60.map((val, i) => val !== null ? `${i === 0 || indicators.ma60[i - 1] === null ? "M" : "L"} ${mapX(i)} ${mapY(val)}` : "").join(" ")}
                            fill="none" stroke="#ef4444" strokeWidth="1.5" strokeLinejoin="round" />
                    )}

                    {/* Exponential MA Lines */}
                    {activeIndicators.ema12 && (
                        <path
                            d={indicators.ema12.map((val, i) => val !== null ? `${i === 0 || indicators.ema12[i - 1] === null ? "M" : "L"} ${mapX(i)} ${mapY(val)}` : "").join(" ")}
                            fill="none" stroke="#3b82f6" strokeWidth="1.5" strokeLinejoin="round" />
                    )}
                    {activeIndicators.ema26 && (
                        <path
                            d={indicators.ema26.map((val, i) => val !== null ? `${i === 0 || indicators.ema26[i - 1] === null ? "M" : "L"} ${mapX(i)} ${mapY(val)}` : "").join(" ")}
                            fill="none" stroke="#a855f7" strokeWidth="1.5" strokeLinejoin="round" />
                    )}

                    {/* Bollinger Bands Lines */}
                    {activeIndicators.bb && (
                        <g>
                            <path
                                d={indicators.bb.map((val, i) => val.upper !== null ? `${i === 0 || indicators.bb[i - 1].upper === null ? "M" : "L"} ${mapX(i)} ${mapY(val.upper)}` : "").join(" ")}
                                fill="none" stroke="#6366f1" strokeWidth="1" strokeDasharray="4 4" strokeLinejoin="round" />
                            <path
                                d={indicators.bb.map((val, i) => val.middle !== null ? `${i === 0 || indicators.bb[i - 1].middle === null ? "M" : "L"} ${mapX(i)} ${mapY(val.middle)}` : "").join(" ")}
                                fill="none" stroke="#6366f1" strokeWidth="1" strokeLinejoin="round" />
                            <path
                                d={indicators.bb.map((val, i) => val.lower !== null ? `${i === 0 || indicators.bb[i - 1].lower === null ? "M" : "L"} ${mapX(i)} ${mapY(val.lower)}` : "").join(" ")}
                                fill="none" stroke="#6366f1" strokeWidth="1" strokeDasharray="4 4" strokeLinejoin="round" />
                        </g>
                    )}

                    {/* VWAP Line */}
                    {activeIndicators.vwap && (
                        <path
                            d={indicators.vwap.map((val, i) => val !== null ? `${i === 0 || indicators.vwap[i - 1] === null ? "M" : "L"} ${mapX(i)} ${mapY(val)}` : "").join(" ")}
                            fill="none" stroke="#ca8a04" strokeWidth="2" strokeDasharray="2 2" strokeLinejoin="round" />
                    )}

                    {/* Candlesticks & X-Axis Labels */}
                    {data.map((d, i) => {
                        const x = mapX(i);
                        const isUp = d.close >= d.open;
                        const color = isUp ? themeColors.positive : themeColors.negative;
                        const bodyTop = Math.min(mapY(d.open), mapY(d.close));
                        const bodyBottom = Math.max(mapY(d.open), mapY(d.close));
                        const bodyHeight = Math.max(1.5, bodyBottom - bodyTop); // Must have at least 1px height
                        const candleWidth = (innerWidth / data.length) * 0.72;

                        // Show X label less frequently
                        const showLabel = i % Math.max(1, Math.floor(visibleCount / 10)) === 0;

                        return (
                            <g key={`candle-${i}`}>
                                {/* Wick */}
                                <line
                                    x1={x}
                                    y1={mapY(d.high)}
                                    x2={x}
                                    y2={mapY(d.low)}
                                    stroke={color}
                                    strokeWidth="1.5"
                                />

                                {/* Body */}
                                <rect
                                    x={x - candleWidth / 2}
                                    y={bodyTop}
                                    width={candleWidth}
                                    height={bodyHeight}
                                    fill={color}
                                    rx="1"
                                />
                            </g>
                        );
                    })}

                    {/* Always-on Latest Price Line + Left Tag */}
                    {latestCandle && latestPriceY !== null && (
                        <g>
                            <line
                                x1={padding.left}
                                y1={latestPriceY}
                                x2={width - padding.right}
                                y2={latestPriceY}
                                stroke={latestLineColor}
                                strokeWidth="2.2"
                                opacity="0.95"
                            />
                            <rect
                                x={0}
                                y={latestPriceY - 11}
                                width={padding.left - 4}
                                height={22}
                                fill={latestLineColor}
                                rx="2"
                            />
                            <text
                                x={padding.left - 8}
                                y={latestPriceY + 4}
                                fill="#FFFFFF"
                                fontSize="11"
                                fontFamily="sans-serif"
                                textAnchor="end"
                                fontWeight="600"
                            >
                                {Math.round(latestCandle.close).toLocaleString()}
                            </text>
                        </g>
                    )}

                    {/* Interactive Crosshair overlay */}
                    {isCrosshairVisible && crosshairCandle && (
                        <g>
                            {/* Vertical Line */}
                            <line
                                x1={crosshairX} y1={padding.top}
                                x2={crosshairX} y2={height - padding.bottom}
                                stroke="#4B5563" strokeDasharray="4 4" strokeWidth="1"
                            />
                            {/* Horizontal Line at Exact Mouse Y (Upbit style) */}
                            {localMouseY !== null && (
                                <line
                                    x1={padding.left} y1={localMouseY}
                                    x2={width - padding.right} y2={localMouseY}
                                    stroke="#888" strokeDasharray="4 4" strokeWidth="1"
                                />
                            )}

                            {/* Horizontal Price Tag (Left Y-Axis, Exact Mouse Y) */}
                            {localMouseY !== null && (() => {
                                const priceAtY = maxPrice - ((localMouseY - padding.top) / innerHeight) * (maxPrice - minPrice);
                                const hoverPriceTagColor = crosshairCandle
                                    ? (crosshairCandle.close >= crosshairCandle.open ? themeColors.positive : themeColors.negative)
                                    : "#111111";
                                return (
                                    <g>
                                        <rect
                                            x={0} y={localMouseY - 10}
                                            width={padding.left - 4} height={20}
                                            fill={hoverPriceTagColor} rx="2"
                                        />
                                        <text
                                            x={padding.left - 8} y={localMouseY + 4}
                                            fill="#FFFFFF" fontSize="11"
                                            fontFamily="sans-serif" textAnchor="end" fontWeight="500"
                                        >
                                            {Math.round(priceAtY).toLocaleString()}
                                        </text>
                                    </g>
                                );
                            })()}
                        </g>
                    )}
                </svg>
            </div>
            {/* Absolute overlay for hovered/latest values overlay */}
            {legendCandle && legendIdx !== null && (
                <div className="absolute top-2 left-[60px] flex flex-col gap-1 text-[11px] pointer-events-none z-10" style={{ fontFamily: 'sans-serif' }}>

                    {/* OHLC Block */}
                    <div className="flex gap-2 items-center group pointer-events-auto">
                        <button onClick={() => toggleBlock('ohlc')} className="text-gray-400 hover:text-gray-800 transition-colors">
                            {expandedBlocks.ohlc ? <ChevronDown /> : <ChevronRight />}
                        </button>
                        {expandedBlocks.ohlc && (
                            <>
                                <span className="font-semibold text-gray-700">{legendCandle.time}</span>
                                <span className="text-gray-500">시 <span className={legendCandle.open > legendCandle.close ? "text-negative" : "text-positive"}>{legendCandle.open.toLocaleString()}</span></span>
                                <span className="text-gray-500">고 <span className="text-positive">{legendCandle.high.toLocaleString()}</span></span>
                                <span className="text-gray-500">저 <span className="text-negative">{legendCandle.low.toLocaleString()}</span></span>
                                <span className="text-gray-500">종 <span className={legendCandle.close >= legendCandle.open ? "text-positive" : "text-negative"}>{legendCandle.close.toLocaleString()}</span></span>
                            </>
                        )}
                    </div>

                    {/* MA Block */}
                    {(activeIndicators.ma5 || activeIndicators.ma20 || activeIndicators.ma60) && (
                        <div className="flex gap-2 items-center group pointer-events-auto">
                            <button onClick={() => toggleBlock('ma')} className="text-gray-400 hover:text-gray-800 transition-colors">
                                {expandedBlocks.ma ? <ChevronDown /> : <ChevronRight />}
                            </button>
                            {expandedBlocks.ma && (
                                <>
                                    <span className="font-semibold text-gray-700">MA</span>
                                    {activeIndicators.ma5 && indicators.ma5[legendIdx] && (
                                        <span style={{ color: '#F59E0B' }}>5: {indicators.ma5[legendIdx]!.toFixed(2)}</span>
                                    )}
                                    {activeIndicators.ma20 && indicators.ma20[legendIdx] && (
                                        <span style={{ color: '#10b981' }}>20: {indicators.ma20[legendIdx]!.toFixed(2)}</span>
                                    )}
                                    {activeIndicators.ma60 && indicators.ma60[legendIdx] && (
                                        <span style={{ color: '#ef4444' }}>60: {indicators.ma60[legendIdx]!.toFixed(2)}</span>
                                    )}
                                </>
                            )}
                            <div className="flex items-center opacity-0 group-hover:opacity-100 transition-opacity gap-1 ml-1 text-gray-400 cursor-pointer hover:text-red-500">
                                <button onClick={() => { if (onToggleIndicator) { if (activeIndicators.ma5) onToggleIndicator('ma5'); if (activeIndicators.ma20) onToggleIndicator('ma20'); if (activeIndicators.ma60) onToggleIndicator('ma60'); } }} title="Delete All MA">
                                    <XIcon />
                                </button>
                            </div>
                        </div>
                    )}

                    {/* EMA Block */}
                    {(activeIndicators.ema12 || activeIndicators.ema26) && (
                        <div className="flex gap-2 items-center group pointer-events-auto">
                            <button onClick={() => toggleBlock('ema')} className="text-gray-400 hover:text-gray-800 transition-colors">
                                {expandedBlocks.ema ? <ChevronDown /> : <ChevronRight />}
                            </button>
                            {expandedBlocks.ema && (
                                <>
                                    <span className="font-semibold text-gray-700">EMA</span>
                                    {activeIndicators.ema12 && indicators.ema12[legendIdx] && (
                                        <span style={{ color: '#3b82f6' }}>12: {indicators.ema12[legendIdx]!.toFixed(2)}</span>
                                    )}
                                    {activeIndicators.ema26 && indicators.ema26[legendIdx] && (
                                        <span style={{ color: '#a855f7' }}>26: {indicators.ema26[legendIdx]!.toFixed(2)}</span>
                                    )}
                                </>
                            )}
                            <div className="flex items-center opacity-0 group-hover:opacity-100 transition-opacity gap-1 ml-1 text-gray-400 cursor-pointer hover:text-red-500">
                                <button onClick={() => { if (onToggleIndicator) { if (activeIndicators.ema12) onToggleIndicator('ema12'); if (activeIndicators.ema26) onToggleIndicator('ema26'); } }} title="Delete All EMA">
                                    <XIcon />
                                </button>
                            </div>
                        </div>
                    )}

                    {/* BB Block */}
                    {activeIndicators.bb && (
                        <div className="flex gap-2 items-center group pointer-events-auto">
                            <button onClick={() => toggleBlock('bb')} className="text-gray-400 hover:text-gray-800 transition-colors">
                                {expandedBlocks.bb ? <ChevronDown /> : <ChevronRight />}
                            </button>
                            {expandedBlocks.bb && indicators.bb[legendIdx] && indicators.bb[legendIdx].middle !== null && (
                                <span style={{ color: '#6366f1' }}>
                                    BB(20,2) 상 {indicators.bb[legendIdx].upper?.toFixed(2)} / 중 {indicators.bb[legendIdx].middle?.toFixed(2)} / 하 {indicators.bb[legendIdx].lower?.toFixed(2)}
                                </span>
                            )}
                            <div className="flex items-center opacity-0 group-hover:opacity-100 transition-opacity gap-1 ml-1 text-gray-400 cursor-pointer hover:text-red-500">
                                <button onClick={() => { if (onToggleIndicator) onToggleIndicator('bb'); }} title="Delete BB">
                                    <XIcon />
                                </button>
                            </div>
                        </div>
                    )}

                    {/* VWAP Block */}
                    {activeIndicators.vwap && (
                        <div className="flex gap-2 items-center group pointer-events-auto">
                            <button onClick={() => toggleBlock('vwap')} className="text-gray-400 hover:text-gray-800 transition-colors">
                                {expandedBlocks.vwap ? <ChevronDown /> : <ChevronRight />}
                            </button>
                            <span className="font-semibold text-gray-700">VWAP</span>
                            {expandedBlocks.vwap && indicators.vwap[legendIdx] && (
                                <span style={{ color: '#ca8a04' }}>{indicators.vwap[legendIdx]!.toFixed(2)}</span>
                            )}
                            <div className="flex items-center opacity-0 group-hover:opacity-100 transition-opacity gap-1 ml-1 text-gray-400 cursor-pointer hover:text-red-500">
                                <button onClick={() => { if (onToggleIndicator) onToggleIndicator('vwap'); }} title="Delete VWAP">
                                    <XIcon />
                                </button>
                            </div>
                        </div>
                    )}
                </div>
            )}
        </div>
    );
}
