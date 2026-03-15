'use client';

import React, { useEffect } from 'react';
import { useBrokerStore } from '@/domains/broker/store/brokerStore';
import InvestmentModeSelector from '@/domains/broker/components/InvestmentModeSelector';
import PaperTradingForm from '@/domains/broker/components/PaperTradingForm';
import LiveTradingForm from '@/domains/broker/components/LiveTradingForm';
import ConnectionStatus from '@/domains/broker/components/ConnectionStatus';
import IntegrationGuide from '@/domains/broker/components/IntegrationGuide';

export default function BrokerPage() {
  const investmentMode = useBrokerStore((s) => s.investmentMode);
  const initConnections = useBrokerStore((s) => s.initConnections);

  useEffect(() => {
    initConnections();
  }, [initConnections]);

  return (
    <div className="flex flex-col bg-[#f8f6f0]" style={{ height: 'calc(100vh - 3.5rem)' }}>
      {/* Mode Selector */}
      <InvestmentModeSelector />

      {/* Content Area */}
      <main className="flex flex-1 gap-6 overflow-y-auto px-8 pb-8">
        {/* Main Content with smooth transition */}
        <section className="flex-1">
          <div key={investmentMode} className="animate-fade-in">
            {investmentMode === 'paper' ? <PaperTradingForm /> : <LiveTradingForm />}
          </div>
        </section>

        {/* Right Sidebar */}
        <aside className="flex w-80 flex-shrink-0 flex-col gap-6">
          <ConnectionStatus />
          <IntegrationGuide />
        </aside>
      </main>
    </div>
  );
}
