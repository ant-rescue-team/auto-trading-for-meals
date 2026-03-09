'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  Menu,
  LayoutDashboard,
  FlaskConical,
  TrendingUp,
  Link as LinkIcon,
  Settings,
} from 'lucide-react';
import Image from 'next/image';
import { useAuthStore } from '@/domains/auth/store/authStore';

const NAV_ITEMS = [
  { name: '대시보드', href: '/dashboard', icon: LayoutDashboard },
  { name: '전략 / 백테스트', href: '/strategy', icon: FlaskConical },
  { name: '시장 데이터', href: '/market-data', icon: TrendingUp },
  { name: '증권사 연동', href: '/broker', icon: LinkIcon },
];

const SideNavigation = () => {
  const [isOpen, setIsOpen] = useState(true);
  const pathname = usePathname();
  const { user } = useAuthStore();

  return (
    <>
      {/* Sidebar Container */}
      <aside
        className={`fixed top-0 left-0 z-50 flex h-screen flex-col border-r border-zinc-200 bg-white text-zinc-600 shadow-sm transition-all duration-300 ease-in-out ${
          isOpen ? 'w-[260px]' : 'w-[70px]'
        }`}
      >
        {/* Top Section & Profile */}
        <div className="flex flex-col border-b border-zinc-100">
          <div className="flex h-16 min-h-[64px] items-center overflow-hidden px-4 py-4">
            <div
              className={`flex items-center gap-2 overflow-hidden transition-all duration-300 ${!isOpen ? 'w-0 opacity-0' : 'w-full opacity-100'}`}
            >
              <Image
                src="/logo.jpg"
                alt="오트밀 로고"
                width={28}
                height={28}
                className="flex-shrink-0 rounded"
              />
              <span className="text-xl font-bold tracking-tight whitespace-nowrap text-[var(--color-oatmeal-brown)]">
                오트밀
              </span>
            </div>

            <button
              onClick={() => setIsOpen(!isOpen)}
              className="flex-shrink-0 rounded-lg p-2 text-zinc-500 transition-colors hover:bg-zinc-100 hover:text-zinc-900"
              aria-label="Toggle Sidebar"
            >
              <Menu size={20} />
            </button>
          </div>

          {/* User Profile */}
          <div className="flex flex-shrink-0 flex-col p-3">
            <div
              className={`group flex cursor-pointer items-center gap-[6px] overflow-hidden rounded-lg py-2 pr-3 pl-[6px] whitespace-nowrap transition-all duration-300 hover:bg-[var(--color-oatmeal-green)]/30`}
            >
              <div
                className={`flex h-[32px] w-[32px] flex-shrink-0 items-center justify-center rounded-full bg-[var(--color-oatmeal-green)]/30 text-sm font-bold text-[var(--color-oatmeal-brown)] shadow-sm`}
                title={!isOpen ? user?.nickname || '사용자' : undefined}
              >
                {(user?.nickname || '사용자').charAt(0)}
              </div>
              <div
                className={`flex flex-col overflow-hidden transition-all duration-300 ${!isOpen ? 'w-0 opacity-0' : 'w-full opacity-100'}`}
              >
                <span className="truncate text-sm font-bold text-zinc-800 transition-colors group-hover:text-[var(--color-oatmeal-brown)]">
                  {user?.nickname || '사용자'}
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Main Navigation */}
        <nav className="flex flex-1 flex-col gap-1 overflow-y-auto px-3 py-4">
          {NAV_ITEMS.map((item) => {
            const isActive = pathname?.startsWith(item.href);

            return (
              <Link
                key={item.href}
                href={item.href}
                className={`group flex items-center gap-3 overflow-hidden rounded-lg px-3 py-3 whitespace-nowrap transition-all duration-300 ${
                  isActive
                    ? 'bg-[var(--color-oatmeal-green)]/30 font-semibold text-[var(--color-oatmeal-brown)]'
                    : 'font-medium text-zinc-500 hover:bg-zinc-100 hover:text-zinc-900'
                }`}
                title={!isOpen ? item.name : undefined}
              >
                <item.icon
                  size={20}
                  className={`flex-shrink-0 transition-colors ${isActive ? 'text-[var(--color-oatmeal-brown)]' : 'text-zinc-400 group-hover:text-zinc-600'}`}
                />
                <span
                  className={`overflow-hidden text-sm transition-all duration-300 ${
                    !isOpen ? 'w-0 opacity-0' : 'w-full opacity-100'
                  }`}
                >
                  {item.name}
                </span>
              </Link>
            );
          })}
        </nav>

        {/* Bottom Section: Settings */}
        <div className="flex flex-shrink-0 flex-col border-t border-zinc-100 p-3">
          <Link
            href="/settings"
            className={`group flex items-center gap-3 overflow-hidden rounded-lg px-3 py-3 whitespace-nowrap transition-all duration-300 ${
              pathname?.startsWith('/settings')
                ? 'bg-[var(--color-oatmeal-green)]/30 font-semibold text-[var(--color-oatmeal-brown)]'
                : 'font-medium text-zinc-500 hover:bg-zinc-100 hover:text-zinc-900'
            }`}
            title={!isOpen ? '설정' : undefined}
          >
            <Settings
              size={20}
              className={`flex-shrink-0 transition-colors ${pathname?.startsWith('/settings') ? 'text-[var(--color-oatmeal-brown)]' : 'text-zinc-400 group-hover:text-zinc-600'}`}
            />
            <span
              className={`overflow-hidden text-sm transition-all duration-300 ${
                !isOpen ? 'w-0 opacity-0' : 'w-full opacity-100'
              }`}
            >
              설정
            </span>
          </Link>
        </div>
      </aside>

      {/* Main Content Spacer */}
      <div
        className={`flex-shrink-0 transition-all duration-300 ease-in-out ${
          isOpen ? 'w-[260px]' : 'w-[70px]'
        }`}
      />
    </>
  );
};

export default SideNavigation;
