import React from 'react';
import SideNavigation from '@/components/layout/SideNavigation';

const MainLayout = ({ children }: { children: React.ReactNode }) => {
  return (
    <div className="flex min-h-screen bg-[#f8f6f0] text-zinc-900">
      <SideNavigation />
      <main className="flex min-h-screen w-full flex-1 flex-col overflow-x-hidden">{children}</main>
    </div>
  );
};

export default MainLayout;
