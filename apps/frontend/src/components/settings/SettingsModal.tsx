import React, { useState } from 'react';
import { X, User, Link as LinkIcon } from 'lucide-react';
import ProfileSettingsTab from './ProfileSettingsTab';
import BrokerageSettingsTab from './BrokerageSettingsTab';

interface SettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export default function SettingsModal({ isOpen, onClose }: SettingsModalProps) {
  const [activeTab, setActiveTab] = useState<'profile' | 'brokerage'>('profile');

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center bg-black/40 p-4 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="animate-in fade-in zoom-in flex h-[660px] max-h-[90vh] w-full max-w-lg flex-col overflow-hidden rounded-2xl bg-white shadow-xl duration-200"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-zinc-100 px-6 py-4">
          <h2 className="text-xl font-bold text-zinc-900">설정</h2>
          <button
            onClick={onClose}
            className="rounded-lg p-2 text-zinc-400 transition-colors hover:bg-zinc-100 hover:text-zinc-600"
          >
            <X size={20} />
          </button>
        </div>

        <div className="px-6 pt-5 pb-2">
          <div className="flex rounded-xl bg-zinc-100 p-1">
            <button
              onClick={() => setActiveTab('profile')}
              className={`flex-1 rounded-lg py-2.5 text-sm font-bold transition-all ${
                activeTab === 'profile'
                  ? 'bg-white text-[var(--color-oatmeal-brown)] shadow-sm ring-1 ring-black/5'
                  : 'text-zinc-500 hover:text-zinc-700'
              }`}
            >
              프로필 설정
            </button>
            <button
              onClick={() => setActiveTab('brokerage')}
              className={`flex-1 rounded-lg py-2.5 text-sm font-bold transition-all ${
                activeTab === 'brokerage'
                  ? 'bg-white text-[var(--color-oatmeal-brown)] shadow-sm ring-1 ring-black/5'
                  : 'text-zinc-500 hover:text-zinc-700'
              }`}
            >
              증권사 연동
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto px-6 pt-2 pb-6 [scrollbar-gutter:stable] [&::-webkit-scrollbar]:w-1.5 [&::-webkit-scrollbar-thumb]:rounded-full [&::-webkit-scrollbar-thumb]:bg-transparent hover:[&::-webkit-scrollbar-thumb]:bg-zinc-300 [&::-webkit-scrollbar-track]:bg-transparent">
          {activeTab === 'profile' ? <ProfileSettingsTab /> : <BrokerageSettingsTab />}
        </div>
      </div>
    </div>
  );
}
