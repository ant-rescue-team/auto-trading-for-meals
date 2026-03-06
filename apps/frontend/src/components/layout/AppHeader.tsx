import SearchBar from "@/components/layout/SearchBar";

export default function AppHeader() {
  return (
    <header className="flex h-14 shrink-0 items-center border-b border-gray-200 bg-white px-4">
      <div className="min-w-0 w-full max-w-xl">
        <SearchBar />
      </div>
    </header>
  );
}
