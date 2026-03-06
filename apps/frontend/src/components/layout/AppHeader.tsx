import SearchBar from '@/components/layout/SearchBar';

/** 메인 앱 공용 헤더 (로그인 후 - SideNavigation과 함께 사용) */
export default function AppHeader() {
  return (
    <header className="flex h-14 shrink-0 items-center border-b border-gray-200 bg-white px-4">
      <SearchBar />
    </header>
  );
}
