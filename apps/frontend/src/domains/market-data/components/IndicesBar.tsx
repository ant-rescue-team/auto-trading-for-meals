export default function IndicesBar() {
    return (
        <div className="p-4 border-b border-gray-200 flex gap-2 shrink-0">
            <div className="flex-1 bg-white rounded shadow-sm border border-gray-100 p-2 text-center text-sm">
                <span className="text-gray-400 block">KOSPI</span>
            </div>
            <div className="flex-1 bg-white rounded shadow-sm border border-gray-100 p-2 text-center text-sm">
                <span className="text-gray-400 block">KOSDAQ</span>
            </div>
            <div className="flex-1 bg-white rounded shadow-sm border border-gray-100 p-2 text-center text-sm">
                <span className="text-gray-400 block">KOSPI200</span>
            </div>
        </div>
    );
}
