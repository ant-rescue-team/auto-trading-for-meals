'use client';

import React, { useMemo } from 'react';
import { usePathname } from 'next/navigation';
import { ChatbotContainer } from '@/domains/strategy/components/chatbot/ChatbotContainer';
import { useHoldings } from '@/domains/trading/hooks/useHoldings';
import { useAccountSummary } from '@/domains/dashboard/hooks/useAccountSummary';
import { useBrokerStore } from '@/domains/broker/store/brokerStore';

const EXCLUDED_PATH_PREFIXES = ['/strategy', '/glossary'];

const isExcludedPath = (pathname: string): boolean =>
  EXCLUDED_PATH_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`),
  );

export default function GlobalChatbot() {
  const pathname = usePathname();
  const investmentMode = useBrokerStore((s) => s.investmentMode);
  const paperConnection = useBrokerStore((s) => s.paperConnection);
  const liveConnection = useBrokerStore((s) => s.liveConnection);

  const tradingMode = investmentMode === 'live' ? 'LIVE' : 'PAPER';
  const currentConnection = tradingMode === 'LIVE' ? liveConnection : paperConnection;
  const isConnected = currentConnection.connectionStatus === 'connected';

  const holdingsQuery = useHoldings();
  const accountSummaryQuery = useAccountSummary();

  const strategyId = useMemo(() => {
    if (!pathname) return 'NONE';
    return `PAGE:${pathname}`;
  }, [pathname]);

  const strategyContext = useMemo(() => {
    const holdings = holdingsQuery.data ?? [];
    const accountSummary = accountSummaryQuery.data ?? null;

    const totalEvaluationAmount = holdings.reduce((sum, item) => sum + item.evaluationAmount, 0);
    const weightedPnlRate =
      totalEvaluationAmount > 0
        ? holdings.reduce((sum, item) => sum + item.pnlRate * item.evaluationAmount, 0) /
          totalEvaluationAmount
        : 0;

    const rankedByPnl = [...holdings].sort((a, b) => b.pnlRate - a.pnlRate);
    const rankedByValue = [...holdings]
      .sort((a, b) => b.evaluationAmount - a.evaluationAmount)
      .slice(0, 8)
      .map((item) => ({
        symbolCode: item.symbolCode,
        symbolName: item.symbolName,
        holdingQty: item.holdingQty,
        avgBuyPrice: item.avgBuyPrice,
        currentPrice: item.currentPrice,
        pnlRate: item.pnlRate,
        evaluationAmount: item.evaluationAmount,
      }));

    return JSON.stringify({
      mode: 'global',
      pathname: pathname ?? '/',
      portfolioSnapshot: {
        asOf: new Date().toISOString(),
        tradingMode,
        connectionStatus: currentConnection.connectionStatus,
        marketStatus: currentConnection.marketStatus,
        connected: isConnected,
        accountSummary:
          isConnected && accountSummary
            ? {
                totalAsset: accountSummary.totalAsset,
                stockValue: accountSummary.stockValue,
                todayPnl: accountSummary.todayPnl,
                todayPnlRate: accountSummary.todayPnlRate,
                cumulativeReturn: accountSummary.cumulativeReturn,
                mdd: accountSummary.mdd,
              }
            : null,
        holdings:
          isConnected && holdings.length > 0
            ? {
                count: holdings.length,
                totalEvaluationAmount,
                weightedPnlRate: Number(weightedPnlRate.toFixed(2)),
                topByEvaluationAmount: rankedByValue,
                bestPerformer:
                  rankedByPnl.length > 0
                    ? {
                        symbolCode: rankedByPnl[0].symbolCode,
                        symbolName: rankedByPnl[0].symbolName,
                        pnlRate: rankedByPnl[0].pnlRate,
                      }
                    : null,
                worstPerformer:
                  rankedByPnl.length > 0
                    ? {
                        symbolCode: rankedByPnl[rankedByPnl.length - 1].symbolCode,
                        symbolName: rankedByPnl[rankedByPnl.length - 1].symbolName,
                        pnlRate: rankedByPnl[rankedByPnl.length - 1].pnlRate,
                      }
                    : null,
              }
            : null,
        note: !isConnected ? 'BROKER_NOT_CONNECTED' : holdings.length === 0 ? 'NO_HOLDINGS' : null,
      },
    });
  }, [
    pathname,
    tradingMode,
    currentConnection.connectionStatus,
    currentConnection.marketStatus,
    isConnected,
    holdingsQuery.data,
    accountSummaryQuery.data,
  ]);

  if (!pathname || isExcludedPath(pathname)) {
    return null;
  }

  return (
    <ChatbotContainer
      strategyId={strategyId}
      strategyContext={strategyContext}
      disableInitialGreeting
    />
  );
}
