"use client";

import React, { useState, useRef, useEffect, useCallback } from "react";
import { createPortal } from "react-dom";

interface TooltipProps {
    content: React.ReactNode;
    children: React.ReactNode;
    className?: string; // allow overrides
    isNested?: boolean; // Determine if this is a tooltip within a tooltip
}

// Global event system to manage active root-level pins
const TooltipManager = {
    listeners: new Set<() => void>(),
    unpinAllRoots: () => {
        TooltipManager.listeners.forEach(fn => fn());
    },
    subscribe: (fn: () => void) => {
        TooltipManager.listeners.add(fn);
        return () => TooltipManager.listeners.delete(fn);
    }
};

export default function Tooltip({ content, children, className = "", isNested = false }: TooltipProps) {
    const [isVisible, setIsVisible] = useState(false);
    const [mounted, setMounted] = useState(false);

    const tooltipRef = useRef<HTMLDivElement>(null);
    const containerRef = useRef<HTMLDivElement>(null);

    const [coords, setCoords] = useState({ left: 0, top: 0, arrowOffset: 0 });
    const [mouseRatioX, setMouseRatioX] = useState(0.5);

    useEffect(() => {
        setMounted(true);
    }, []);

    // Subscribe to global unpin events if we are a root tooltip
    useEffect(() => {
        if (!isNested && isVisible) {
            const unsubscribe = TooltipManager.subscribe(() => {
                setIsVisible(false);
            });
            return () => {
                unsubscribe();
            };
        }
    }, [isNested, isVisible]);

    const updatePosition = useCallback(() => {
        if (!containerRef.current) return;
        const rect = containerRef.current.getBoundingClientRect();

        // Exact horizontal point based on mouse hover position
        let leftPos = rect.left + (rect.width * mouseRatioX);
        const topPos = rect.top - 8;
        let arrowShift = 0;

        const assumedWidth = Math.max(260, tooltipRef.current?.offsetWidth || 0); // fallback width if unmeasured

        if (leftPos + (assumedWidth / 2) > window.innerWidth - 16) {
            const overflow = (leftPos + (assumedWidth / 2)) - (window.innerWidth - 16);
            leftPos -= overflow;
            arrowShift = overflow;
        } else if (leftPos - (assumedWidth / 2) < 16) {
            const overflow = 16 - (leftPos - (assumedWidth / 2));
            leftPos += overflow;
            arrowShift = -overflow;
        }

        setCoords({ left: leftPos, top: topPos, arrowOffset: arrowShift });
    }, [mouseRatioX]);

    const handleMouseMove = useCallback((e: React.MouseEvent) => {
        if (!containerRef.current) return;

        const rect = containerRef.current.getBoundingClientRect();
        const rawRatio = (e.clientX - rect.left) / rect.width;
        setMouseRatioX(Math.max(0, Math.min(1, rawRatio)));
    }, []);

    const handleMouseEnter = useCallback((e: React.MouseEvent) => {
        if (!isNested) TooltipManager.unpinAllRoots(); // Clean slate on hover for roots
        handleMouseMove(e);
        setIsVisible(true);
    }, [isNested, handleMouseMove]);

    const handleMouseLeave = useCallback(() => {
        setIsVisible(false);
    }, []);

    // Hide tooltip on scroll or resize 
    useEffect(() => {
        const handleScrollOrResize = () => {
            setIsVisible(false);
        };

        if (isVisible) {
            window.addEventListener("scroll", handleScrollOrResize, true);
            window.addEventListener('resize', handleScrollOrResize);
        }
        return () => {
            window.removeEventListener("scroll", handleScrollOrResize, true);
            window.removeEventListener('resize', handleScrollOrResize);
        };
    }, [isVisible]);

    // Update coordinates immediately when mouseRatioX changes
    useEffect(() => {
        if (isVisible) {
            updatePosition();
        }
    }, [isVisible, mouseRatioX, updatePosition]);

    const renderTooltip = () => {
        if (!mounted || !isVisible) return null;

        return createPortal(
            <div
                ref={tooltipRef}
                className="fixed px-3 py-2 text-xs font-medium text-white bg-gray-800 rounded shadow-md whitespace-nowrap pointer-events-auto transition-opacity duration-150 overflow-visible z-[9999]"
                style={{
                    top: coords.top,
                    left: coords.left,
                    transform: 'translate(-50%, -100%)'
                }}
                onMouseEnter={() => {
                    setIsVisible(true);
                }}
                onMouseLeave={handleMouseLeave}
            >
                <div className="relative z-[1000] flex items-center justify-between gap-3 overflow-visible">
                    {content}
                </div>

                {/* Tooltip Arrow */}
                <div
                    className="absolute top-full left-1/2 border-[5px] border-solid border-t-gray-800 border-x-transparent border-b-transparent z-[1000]"
                    style={{
                        transform: `translate(calc(-50% + ${coords.arrowOffset}px), 0)`
                    }}
                />
            </div>,
            document.body
        );
    };

    return (
        <div
            ref={containerRef}
            className={`relative inline-flex items-center cursor-help ${className}`}
            onMouseEnter={handleMouseEnter}
            onMouseMove={handleMouseMove}
            onMouseLeave={handleMouseLeave}
        >
            {children}
            {renderTooltip()}
        </div>
    );
}
