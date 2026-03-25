'use client';

import React, { useState, useRef } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useAuthStore } from '@/domains/auth/store/authStore';
import { EasterEggOverlay } from '@/components/common/EasterEgg/EasterEggOverlay';
import { MiniGameModal } from '@/components/common/EasterEgg/MiniGameModal';
import {
  Menu,
  LayoutDashboard,
  FlaskConical,
  TrendingUp,
  Link as LinkIcon,
  Settings,
  MessageCircle,
  Trophy,
  BookOpen,
} from 'lucide-react';
import Image from 'next/image';
import SettingsModal from '../settings/SettingsModal';

const NAV_ITEMS = [
  { name: '대시보드', href: '/dashboard', icon: LayoutDashboard },
  { name: '전략 / 백테스트', href: '/strategy', icon: FlaskConical },
  { name: '시장 데이터', href: '/market-data', icon: TrendingUp },
  { name: '커뮤니티', href: '/community', icon: MessageCircle },
  { name: '리더보드', href: '/leaderboard', icon: Trophy },
  { name: '자동매매', href: '/broker', icon: LinkIcon },
  { name: '용어집', href: '/glossary', icon: BookOpen },
];

const SideNavigation = () => {
  const [isOpen, setIsOpen] = useState(true);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const pathname = usePathname();
  const router = useRouter();
  const { isLoggedIn } = useAuthStore();

  // Easter Egg States
  const [showEasterEgg, setShowEasterEgg] = useState(false);
  const [showMiniGame, setShowMiniGame] = useState(false);
  const clickCountRef = useRef(0);
  const lastClickTimeRef = useRef(0);

  const handleLogoClick = () => {
    if (!isLoggedIn) return;

    const now = Date.now();
    if (now - lastClickTimeRef.current > 4000) {
      clickCountRef.current = 1;
      lastClickTimeRef.current = now;
    } else {
      clickCountRef.current += 1;
      if (clickCountRef.current >= 12) {
        setShowEasterEgg(true);
        clickCountRef.current = 0;
      }
    }
  };

  return (
    <>
      <aside
        className={`fixed top-0 left-0 z-50 flex h-screen flex-col border-r border-zinc-200 bg-white text-zinc-600 shadow-sm transition-all duration-300 ease-in-out ${
          isOpen ? 'w-[220px]' : 'w-[70px]'
        }`}
      >
        {/* Top Section */}
        <div className="flex flex-col border-b border-zinc-100">
          <div className="flex h-16 min-h-[64px] items-center overflow-hidden px-4 py-4">
            <div
              onClick={() => {
                if (isLoggedIn) {
                  handleLogoClick();
                } else {
                  router.push('/');
                }
              }}
              className={`flex cursor-pointer items-center gap-2 overflow-hidden transition-all duration-300 ${!isOpen ? 'w-0 opacity-0' : 'w-full opacity-100'}`}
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
        </div>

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

        <div className="flex flex-shrink-0 flex-col border-t border-zinc-100 p-3">
          <button
            onClick={() => setIsSettingsOpen(true)}
            className={`group flex w-full items-center gap-3 overflow-hidden rounded-lg px-3 py-3 text-left font-medium whitespace-nowrap text-zinc-500 transition-all duration-300 hover:bg-zinc-100 hover:text-zinc-900`}
            title={!isOpen ? '설정' : undefined}
          >
            <Settings
              size={20}
              className="flex-shrink-0 text-zinc-400 transition-colors group-hover:text-zinc-600"
            />
            <span
              className={`overflow-hidden text-sm transition-all duration-300 ${
                !isOpen ? 'w-0 opacity-0' : 'w-full opacity-100'
              }`}
            >
              설정
            </span>
          </button>
        </div>
      </aside>

      <div
        className={`flex-shrink-0 transition-all duration-300 ease-in-out ${
          isOpen ? 'w-[220px]' : 'w-[70px]'
        }`}
      />

      {/* Easter Egg Overlay Component */}
      {showEasterEgg && (
        <EasterEggOverlay
          onClose={() => setShowEasterEgg(false)}
          onStartGame={() => {
            setShowEasterEgg(false);
            setShowMiniGame(true);
          }}
        />
      )}

      {/* Easter Egg Mini Game Modal */}
      {showMiniGame && <MiniGameModal onClose={() => setShowMiniGame(false)} />}

      <SettingsModal isOpen={isSettingsOpen} onClose={() => setIsSettingsOpen(false)} />
    </>
  );
};

export default SideNavigation;
