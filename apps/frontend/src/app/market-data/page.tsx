'use client';

import React, { useState } from 'react';
import SymbolSummary from '@/domains/market-data/components/SymbolSummary';
import MainChart from '@/domains/market-data/components/MainChart';
import VolumeChart from '@/domains/market-data/components/VolumeChart';
import MacdChart from '@/domains/market-data/components/MacdChart';
import RsiChart from '@/domains/market-data/components/RsiChart';
import StochChart from '@/domains/market-data/components/StochChart';
import ChartXAxis from '@/domains/market-data/components/ChartXAxis';
import FinancialTableTabs from '@/domains/market-data/components/FinancialTableTabs';
import IndicesBar from '@/domains/market-data/components/IndicesBar';
import Watchlist from '@/domains/market-data/watchlist/components/Watchlist';
import ChartControlBar from '@/domains/market-data/components/ChartControlBar';
import { getMockDataByTimeframe } from '@/domains/market-data/components/MainChart';

export type TimeframeType = '1D' | '1W' | '1M';

export default function MarketDataPage() {
  const [timeframe, setTimeframe] = useState<TimeframeType>('1D');

  // Shared Chart State
  const allData = React.useMemo(() => getMockDataByTimeframe(timeframe), [timeframe]);
  const [visibleCount, setVisibleCount] = useState(60);
  const [startIndex, setStartIndex] = useState(Math.max(0, allData.length - 60));
  const [crosshairIdx, setCrosshairIdx] = useState<number | null>(null);
  const [showVolume, setShowVolume] = useState(true);
  const [showMacd, setShowMacd] = useState(false);
  const [showRsi, setShowRsi] = useState(false);
  const [showStoch, setShowStoch] = useState(false);

  // Indicator States
  const [activeIndicators, setActiveIndicators] = useState({
    ma5: true,
    ma20: true,
    ma60: false,
    ema12: false,
    ema26: false,
    bb: false,
    vwap: false,
  });

  const toggleIndicator = (key: keyof typeof activeIndicators) => {
    setActiveIndicators((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  // Reset view when timeframe changes
  React.useEffect(() => {
    setStartIndex(Math.max(0, allData.length - 60));
    setCrosshairIdx(null);
  }, [allData]);

  const handlePan = (shiftDataCount: number) => {
    setStartIndex((prev) =>
      Math.max(0, Math.min(allData.length - visibleCount, prev - shiftDataCount)),
    );
  };

  const chartContainerRef = React.useRef<HTMLDivElement>(null);

  const [isFullscreen, setIsFullscreen] = useState(false);

  React.useEffect(() => {
    const handleFullscreenChange = () => {
      setIsFullscreen(!!document.fullscreenElement);
    };
    document.addEventListener('fullscreenchange', handleFullscreenChange);
    return () => document.removeEventListener('fullscreenchange', handleFullscreenChange);
  }, []);

  const handleToggleFullscreen = () => {
    if (!document.fullscreenElement) {
      chartContainerRef.current?.requestFullscreen().catch((err) => {
        console.error(`Error attempting to enable fullscreen: ${err.message}`);
      });
    } else {
      document.exitFullscreen();
    }
  };

  return (
    <div className="flex h-screen flex-col bg-[#FDFCF9]">
      {/* 
        This is a placeholder for the top navigation / search bar area 
        spanning the full width.
      */}
      <header className="flex h-16 shrink-0 items-center border-b border-gray-200 bg-white px-4">
        <div className="font-medium text-gray-500">Header Component (Search & Menus)</div>
      </header>

      {/* Main Content Area */}
      <main className="flex flex-1 overflow-hidden">
        {/* Left Column (Chart & Details) */}
        <section className="flex flex-1 flex-col overflow-y-auto border-r border-gray-200 p-4">
          <SymbolSummary />

          <div ref={chartContainerRef} className="flex min-h-[580px] flex-1 flex-col bg-white p-2">
            <ChartControlBar
              isFullscreen={isFullscreen}
              selectedTimeframe={timeframe}
              onTimeframeChange={setTimeframe}
              onToggleFullscreen={handleToggleFullscreen}
              showVolume={showVolume}
              onToggleVolume={() => setShowVolume(!showVolume)}
              showMacd={showMacd}
              onToggleMacd={() => setShowMacd(!showMacd)}
              showRsi={showRsi}
              onToggleRsi={() => setShowRsi(!showRsi)}
              showStoch={showStoch}
              onToggleStoch={() => setShowStoch(!showStoch)}
              activeIndicators={activeIndicators}
              onToggleIndicator={toggleIndicator}
            />
            <div className="mb-1 flex min-h-[200px] w-full flex-1">
              <MainChart
                timeframe={timeframe}
                allData={allData}
                visibleCount={visibleCount}
                startIndex={startIndex}
                onPan={handlePan}
                crosshairIdx={crosshairIdx}
                onCrosshairChange={setCrosshairIdx}
                activeIndicators={activeIndicators}
                onToggleIndicator={toggleIndicator}
              />
            </div>
            {showVolume && (
              <div className="flex h-[120px] w-full shrink-0">
                <VolumeChart
                  timeframe={timeframe}
                  allData={allData}
                  visibleCount={visibleCount}
                  startIndex={startIndex}
                  onPan={handlePan}
                  crosshairIdx={crosshairIdx}
                  onCrosshairChange={setCrosshairIdx}
                  onClose={() => setShowVolume(false)}
                />
              </div>
            )}
            {showRsi && (
              <div className="flex h-[120px] w-full shrink-0">
                <RsiChart
                  timeframe={timeframe}
                  allData={allData}
                  visibleCount={visibleCount}
                  startIndex={startIndex}
                  onPan={handlePan}
                  crosshairIdx={crosshairIdx}
                  onCrosshairChange={setCrosshairIdx}
                  onClose={() => setShowRsi(false)}
                />
              </div>
            )}
            {showMacd && (
              <div className="flex h-[120px] w-full shrink-0">
                <MacdChart
                  timeframe={timeframe}
                  allData={allData}
                  visibleCount={visibleCount}
                  startIndex={startIndex}
                  onPan={handlePan}
                  crosshairIdx={crosshairIdx}
                  onCrosshairChange={setCrosshairIdx}
                  onClose={() => setShowMacd(false)}
                />
              </div>
            )}
            {showStoch && (
              <div className="mb-1 flex h-[120px] w-full shrink-0">
                <StochChart
                  timeframe={timeframe}
                  allData={allData}
                  visibleCount={visibleCount}
                  startIndex={startIndex}
                  onPan={handlePan}
                  crosshairIdx={crosshairIdx}
                  onCrosshairChange={setCrosshairIdx}
                  onClose={() => setShowStoch(false)}
                />
              </div>
            )}
            <div className="mt-[-4px] flex h-[30px] w-full shrink-0">
              <ChartXAxis
                allData={allData}
                visibleCount={visibleCount}
                startIndex={startIndex}
                crosshairIdx={crosshairIdx}
                onCrosshairChange={setCrosshairIdx}
                onPan={handlePan}
              />
            </div>
          </div>

          <FinancialTableTabs />
        </section>

        {/* Right Column (Sidebar: Indices & Watchlist) */}
        <aside className="flex w-80 shrink-0 flex-col overflow-y-auto border-l border-gray-200 bg-gray-50">
          <IndicesBar />
          <Watchlist />
        </aside>
      </main>
    </div>
  );
}
