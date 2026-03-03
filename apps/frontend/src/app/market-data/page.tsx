import SymbolSummary from "@/domains/market-data/components/SymbolSummary";
import MainChart from "@/domains/market-data/components/MainChart";
import FinancialTableTabs from "@/domains/market-data/components/FinancialTableTabs";
import IndicesBar from "@/domains/market-data/components/IndicesBar";
import Watchlist from "@/domains/market-data/components/Watchlist";

export default function MarketDataPage() {
    return (
        <div className="flex flex-col h-screen bg-[#FDFCF9]">
            {/* 
        This is a placeholder for the top navigation / search bar area 
        spanning the full width.
      */}
            <header className="h-16 border-b border-gray-200 flex items-center px-4 shrink-0 bg-white">
                <div className="text-gray-500 font-medium">
                    Header Component (Search & Menus)
                </div>
            </header>

            {/* Main Content Area */}
            <main className="flex flex-1 overflow-hidden">
                {/* Left Column (Chart & Details) */}
                <section className="flex-1 flex flex-col overflow-y-auto border-r border-gray-200 p-4">
                    <SymbolSummary />
                    <MainChart />
                    <FinancialTableTabs />
                </section>

                {/* Right Column (Sidebar: Indices & Watchlist) */}
                <aside className="w-80 flex flex-col overflow-y-auto bg-gray-50 shrink-0 border-l border-gray-200">
                    <IndicesBar />
                    <Watchlist />
                </aside>
            </main>
        </div>
    );
}
