'use client';

import React, { useState, useRef, useEffect, useCallback } from 'react';
import { createPortal } from 'react-dom';

interface TooltipProps {
  content: React.ReactNode;
  children: React.ReactNode;
  className?: string;
  isNested?: boolean;
  position?: 'top' | 'bottom' | 'right' | 'left';
  theme?: 'dark' | 'light';
  openOnClick?: boolean;
}

// Global event system to manage active root-level pins
const TooltipManager = {
  listeners: new Set<() => void>(),
  unpinAllRoots: () => {
    TooltipManager.listeners.forEach((fn) => fn());
  },
  subscribe: (fn: () => void) => {
    TooltipManager.listeners.add(fn);
    return () => {
      TooltipManager.listeners.delete(fn);
    };
  },
};

export default function Tooltip({
  content,
  children,
  className = '',
  isNested = false,
  position = 'top',
  theme = 'dark',
  openOnClick = false,
}: TooltipProps) {
  const [isVisible, setIsVisible] = useState(false);
  const [isPinned, setIsPinned] = useState(false);

  const timeoutRef = useRef<NodeJS.Timeout | null>(null);
  const rafRef = useRef<number | null>(null);

  const tooltipRef = useRef<HTMLDivElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  // cursor ratio without causing re-render
  const mouseRatioXRef = useRef(0.5);

  const hideTooltip = useCallback(() => {
    setIsVisible(false);
    setIsPinned(false);
  }, []);

  // Subscribe to global unpin events if we are a root tooltip
  useEffect(() => {
    if (!isNested && isVisible) {
      const unsubscribe = TooltipManager.subscribe(hideTooltip);
      return () => {
        unsubscribe();
      };
    }
  }, [hideTooltip, isNested, isVisible]);

  const cancelRaf = useCallback(() => {
    if (rafRef.current != null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
  }, []);

  const applyPosition = useCallback(() => {
    const anchor = containerRef.current;
    const tip = tooltipRef.current;
    if (!anchor || !tip) return;

    const rect = anchor.getBoundingClientRect();
    const assumedWidth = tip.offsetWidth || 0;
    const assumedHeight = tip.offsetHeight || 0;

    let finalLeft = 0;
    let finalTop = 0;
    let arrowShift = 0;

    const mouseRatioX = mouseRatioXRef.current;

    if (position === 'top' || position === 'bottom') {
      finalLeft = rect.left + rect.width * mouseRatioX;
      finalTop = position === 'top' ? rect.top - 8 : rect.bottom + 8;

      if (assumedWidth > 0) {
        if (finalLeft + assumedWidth / 2 > window.innerWidth - 16) {
          const overflow = finalLeft + assumedWidth / 2 - (window.innerWidth - 16);
          finalLeft -= overflow;
          arrowShift = overflow;
        } else if (finalLeft - assumedWidth / 2 < 16) {
          const overflow = 16 - (finalLeft - assumedWidth / 2);
          finalLeft += overflow;
          arrowShift = -overflow;
        }
      }
    } else if (position === 'right') {
      finalLeft = rect.right + 12;
      finalTop = rect.top + rect.height / 2;

      if (assumedHeight > 0) {
        if (finalTop + assumedHeight / 2 > window.innerHeight - 16) {
          const overflow = finalTop + assumedHeight / 2 - (window.innerHeight - 16);
          finalTop -= overflow;
          arrowShift = overflow;
        } else if (finalTop - assumedHeight / 2 < 16) {
          const overflow = 16 - (finalTop - assumedHeight / 2);
          finalTop += overflow;
          arrowShift = -overflow;
        }
      }
    }

    // update DOM (external system) instead of setState
    tip.style.top = `${finalTop}px`;
    tip.style.left = `${finalLeft}px`;
    tip.style.setProperty('--arrow-offset', `${arrowShift}px`);
  }, [position]);

  const scheduleApplyPosition = useCallback(() => {
    cancelRaf();
    rafRef.current = requestAnimationFrame(() => {
      rafRef.current = null;
      applyPosition();
    });
  }, [applyPosition, cancelRaf]);

  const handleMouseMove = useCallback(
    (e: React.MouseEvent) => {
      const anchor = containerRef.current;
      if (!anchor) return;

      const rect = anchor.getBoundingClientRect();
      const rawRatio = (e.clientX - rect.left) / rect.width;
      mouseRatioXRef.current = Math.max(0, Math.min(1, rawRatio));

      if (isVisible) scheduleApplyPosition();
    },
    [isVisible, scheduleApplyPosition],
  );

  const handleMouseEnter = useCallback(
    (e: React.MouseEvent) => {
      if (timeoutRef.current) clearTimeout(timeoutRef.current);
      if (!isNested && !openOnClick) TooltipManager.unpinAllRoots();

      handleMouseMove(e);
      setIsVisible(true);

      // after mount/measure
      scheduleApplyPosition();
    },
    [handleMouseMove, isNested, openOnClick, scheduleApplyPosition],
  );

  const handleMouseLeave = useCallback(() => {
    if (isPinned) return;
    timeoutRef.current = setTimeout(() => setIsVisible(false), 200);
  }, [isPinned]);

  const handleClick = useCallback(
    (e: React.MouseEvent) => {
      if (!openOnClick) return;
      e.stopPropagation();
      if (timeoutRef.current) clearTimeout(timeoutRef.current);

      setIsPinned((prev) => {
        const next = !prev;
        if (next) {
          if (!isNested) TooltipManager.unpinAllRoots();
          setIsVisible(true);
          scheduleApplyPosition();
        } else {
          setIsVisible(false);
        }
        return next;
      });
    },
    [isNested, openOnClick, scheduleApplyPosition],
  );

  // Clear timeout/raf on unmount
  useEffect(() => {
    return () => {
      if (timeoutRef.current) clearTimeout(timeoutRef.current);
      cancelRaf();
    };
  }, [cancelRaf]);

  // Hide tooltip on scroll or resize
  useEffect(() => {
    const hide = () => {
      setIsVisible(false);
      setIsPinned(false);
    };

    if (isVisible) {
      window.addEventListener('scroll', hide, true);
      window.addEventListener('resize', hide);
    }
    return () => {
      window.removeEventListener('scroll', hide, true);
      window.removeEventListener('resize', hide);
    };
  }, [isVisible]);

  // Hide pinned tooltip when clicking outside
  useEffect(() => {
    if (!isPinned) return;
    const handlePointerDown = (event: PointerEvent) => {
      const target = event.target as Node | null;
      if (!target) return;
      const insideTrigger = containerRef.current?.contains(target);
      const insideTooltip = tooltipRef.current?.contains(target);
      if (insideTrigger || insideTooltip) return;
      hideTooltip();
    };

    document.addEventListener('pointerdown', handlePointerDown, true);
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown, true);
    };
  }, [hideTooltip, isPinned]);

  const renderTooltip = () => {
    if (!isVisible) return null;
    if (typeof document === 'undefined') return null;

    const themeClasses =
      theme === 'dark'
        ? 'text-white bg-gray-800'
        : 'bg-white text-gray-800 border border-gray-200 shadow-xl';

    const getTransform = () => {
      if (position === 'top') return 'translate(-50%, -100%)';
      if (position === 'bottom') return 'translate(-50%, 0)';
      if (position === 'right') return 'translate(0, -50%)';
      return 'none';
    };

    const tooltipStyle: React.CSSProperties & { ['--arrow-offset']: string } = {
      // initial values; will be overridden by applyPosition()
      top: 0,
      left: 0,
      transform: getTransform(),
      ['--arrow-offset']: '0px',
    };

    const arrowThemeClass = theme === 'dark' ? 'border-gray-800' : 'border-white';

    let arrowClasses = '';
    let arrowStyle: React.CSSProperties = {};

    if (position === 'top') {
      arrowClasses = `absolute left-1/2 top-full border-x-[5px] border-t-[5px] border-x-transparent border-b-transparent ${arrowThemeClass.replace(
        'border-',
        'border-t-',
      )}`;
      arrowStyle = { transform: 'translate(calc(-50% + var(--arrow-offset)), 0)' };
    } else if (position === 'bottom') {
      arrowClasses = `absolute left-1/2 bottom-full border-x-[5px] border-b-[5px] border-x-transparent border-t-transparent ${arrowThemeClass.replace(
        'border-',
        'border-b-',
      )}`;
      arrowStyle = { transform: 'translate(calc(-50% + var(--arrow-offset)), 0)' };
    } else if (position === 'right') {
      arrowClasses = `absolute top-1/2 right-full border-y-[5px] border-r-[5px] border-y-transparent border-l-transparent ${arrowThemeClass.replace(
        'border-',
        'border-r-',
      )}`;
      arrowStyle = { transform: 'translate(0, calc(-50% + var(--arrow-offset)))' };
    }

    return createPortal(
      <div
        ref={tooltipRef}
        className={`pointer-events-auto fixed z-[9999] overflow-visible rounded-lg px-3 py-2 text-xs font-medium whitespace-nowrap shadow-md transition-opacity duration-150 ${themeClasses}`}
        style={tooltipStyle}
        onMouseEnter={() => {
          if (timeoutRef.current) clearTimeout(timeoutRef.current);
          setIsVisible(true);
        }}
        onMouseLeave={handleMouseLeave}
      >
        <div className="relative z-[1000] flex items-center justify-between gap-3 overflow-visible">
          {content}
        </div>

        {theme === 'dark' && <div className={arrowClasses} style={arrowStyle} />}
      </div>,
      document.fullscreenElement || document.body,
    );
  };

  return (
    <div
      ref={containerRef}
      className={`relative inline-flex cursor-help items-center ${className}`}
      onMouseEnter={handleMouseEnter}
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
      onClick={handleClick}
    >
      {children}
      {renderTooltip()}
    </div>
  );
}
