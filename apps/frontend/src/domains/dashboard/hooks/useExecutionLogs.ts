'use client';

import { useQuery } from '@tanstack/react-query';
import {
  getTradingActivity,
  getTradingAuditLogs,
  type TradingMode,
} from '@/domains/trading/api/tradingApi';
import type { TerminalLog } from '../types';

function formatTime(isoString: string | null) {
  if (!isoString) return '';
  const date = new Date(isoString);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`;
}

export function useExecutionLogs(tradingMode: TradingMode, strategyId?: number, isTrading = false) {
  return useQuery({
    queryKey: ['executionLogs', tradingMode, strategyId],
    queryFn: async (): Promise<TerminalLog[]> => {
      // 1. Fetch Orders, Executions, and Audits concurrently
      const [activityReq, auditReq] = await Promise.allSettled([
        getTradingActivity(tradingMode, 50),
        getTradingAuditLogs(tradingMode, 30),
      ]);

      const logs: (TerminalLog & { timestamp: number })[] = [];

      // 2. Parse Audit Logs
      if (auditReq.status === 'fulfilled' && auditReq.value) {
        auditReq.value.forEach((audit) => {
          if (strategyId && audit.strategyId && audit.strategyId !== strategyId) return;

          let msg = '';
          switch (audit.action) {
            case 'START':
              msg = '전략 구동 시작';
              break;
            case 'STOP':
              msg = '전략 구동 중지';
              break;
            case 'PAUSE':
              msg = '전략 일시정지 (PAUSE)';
              break;
            case 'RESUME':
              msg = '전략 재개 (RESUME)';
              break;
            default:
              msg = `시스템 액션: ${audit.action}`;
          }
          if (audit.detail) {
            msg += ` — ${audit.detail}`;
          }

          logs.push({
            time: formatTime(audit.createdAt),
            level: 'INFO',
            category: 'SYS',
            msg,
            timestamp: new Date(audit.createdAt).getTime(),
          });
        });
      }

      // 3. Parse Orders and Executions
      if (activityReq.status === 'fulfilled' && activityReq.value) {
        const { orders, executions } = activityReq.value;

        // Map Orders
        orders.forEach((order) => {
          if (strategyId && order.strategyId !== strategyId) return;

          const sideText = order.side === 'BUY' ? '매수' : '매도';
          const time = order.sentAt || order.requestedAt;

          let msg = `[주문 전송] ${sideText} — ${order.symbolName} ${order.quantity}주`;
          let level: TerminalLog['level'] = 'INFO';

          if (order.status === 'FAILED') {
            msg = `[주문 실패] ${sideText} — ${order.symbolName} ${order.failReason || '원인 불명'}`;
            level = 'ERROR';
          } else if (order.status === 'CANCELED') {
            msg = `[주문 취소] ${sideText} — ${order.symbolName}`;
            level = 'WARN';
          }

          logs.push({
            time: formatTime(time),
            level,
            category: 'ORDER',
            msg,
            timestamp: new Date(time).getTime(),
          });
        });

        // Map Executions
        executions.forEach((exec) => {
          if (strategyId && exec.strategyId !== strategyId) return;

          const sideText = exec.side === 'BUY' ? '매수' : '매도';
          const msg = `[체결 완료] ${sideText} — ${exec.symbolName} ₩${exec.price?.toLocaleString() || 0} × ${exec.quantity}`;

          logs.push({
            time: formatTime(exec.executedAt),
            level: 'INFO',
            category: 'EXEC',
            msg,
            timestamp: new Date(exec.executedAt).getTime(),
          });
        });
      }

      // 4. Sort chronologically
      logs.sort((a, b) => a.timestamp - b.timestamp);

      // We drop the timestamp from output
      return logs.map(({ timestamp: _timestamp, ...rest }) => rest);
    },
    // If trading is active, refetch every 3 seconds to act as a real-time monitor
    refetchInterval: isTrading ? 3_000 : false,
    staleTime: 1_000,
  });
}
