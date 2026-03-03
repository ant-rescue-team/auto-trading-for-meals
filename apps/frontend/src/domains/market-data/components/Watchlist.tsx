export default function Watchlist() {
    return (
        <div className="flex-1 p-4 flex flex-col gap-2">
            <div className="font-medium text-gray-500 mb-2 flex justify-between items-center text-sm">
                <span>관심 종목</span>
                <span className="text-xs">12종목</span>
            </div>
            <div className="bg-white rounded-lg border border-gray-200 min-h-[400px] flex flex-col items-center justify-center p-4">
                <span className="text-gray-400 text-center">
                    Watchlist (List of favorite stocks)
                </span>
            </div>
        </div>
    );
}
