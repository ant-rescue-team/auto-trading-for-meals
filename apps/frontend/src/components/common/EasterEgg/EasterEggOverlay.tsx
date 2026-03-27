'use client';

import React, { useState, useEffect } from 'react';
import Image from 'next/image';

type CharacterType = 'bob' | 'yong';
type StepType =
  | 'INIT'
  | 'CHOICE_1'
  | 'TUTORIAL_1'
  | 'TUTORIAL_2'
  | 'IDENTITY'
  | 'CHOICE_2'
  | 'CLOSED';

interface EasterEggOverlayProps {
  onClose: () => void;
  onStartGame: () => void;
}

export const EasterEggOverlay: React.FC<EasterEggOverlayProps> = ({ onClose, onStartGame }) => {
  const [character, setCharacter] = useState<CharacterType>('bob');
  const [step, setStep] = useState<StepType>('INIT');
  const [isVisible, setIsVisible] = useState(false);
  const [canClose, setCanClose] = useState(false);

  useEffect(() => {
    // 95% Bob, 5% Yong
    const rand = Math.random();
    const newCharacter = rand < 0.95 ? 'bob' : 'yong';
    // Slide up animation trigger
    requestAnimationFrame(() => {
      setCharacter(newCharacter);
      setIsVisible(true);
    });

    const timer = setTimeout(() => {
      setCanClose(true);
    }, 2000);

    return () => clearTimeout(timer);
  }, []);

  const handleClose = () => {
    if (!canClose) return;
    setIsVisible(false);
    setTimeout(onClose, 300); // Wait for transition
  };

  const renderDialogContent = () => {
    switch (step) {
      case 'INIT':
        return (
          <div className="flex flex-col gap-4">
            <p className="text-lg font-medium text-zinc-900">
              로고를 문질러서 내가 나왔군! 궁금한 것이 있나?
            </p>
            <button
              onClick={() => setStep('CHOICE_1')}
              className="self-end rounded-lg bg-[var(--color-oatmeal-brown)] px-6 py-2.5 font-bold text-white transition-all hover:bg-orange-800"
            >
              다음으로
            </button>
          </div>
        );
      case 'CHOICE_1':
        return (
          <div className="flex flex-col gap-3">
            <button
              onClick={() => setStep('TUTORIAL_1')}
              className="w-full rounded-lg border-2 border-[var(--color-oatmeal-brown)] p-4 text-left font-semibold text-zinc-800 transition-all hover:bg-[var(--color-oatmeal-brown)] hover:text-white"
            >
              어떻게 자동매매를 하는지 궁금해요!
            </button>
            <button
              onClick={() => setStep('IDENTITY')}
              className="w-full rounded-lg border-2 border-[var(--color-oatmeal-brown)] p-4 text-left font-semibold text-zinc-800 transition-all hover:bg-[var(--color-oatmeal-brown)] hover:text-white"
            >
              다...당신은.... 누구죠??
            </button>
          </div>
        );
      case 'TUTORIAL_1':
        return (
          <div className="flex flex-col gap-4">
            <div className="space-y-3 text-base leading-relaxed text-zinc-800">
              <p className="text-lg font-bold">오트밀을 처음 시작하는구만!</p>
              <p>
                왼쪽 메뉴의 <strong>전략</strong> 탭에서 너만의 매매 규칙을 만들 수 있어. <br />
                먼저 후보 종목군인 <strong>[유니버스]</strong>를 고르고, 시장 상황을 판단하는{' '}
                <strong>[레짐]</strong>을 설정하게 되지. <br />그 다음 언제 사고팔지{' '}
                <strong>[진입/청산 조건]</strong>을 짜맞추면 하나의 전략이 완성된다네!
              </p>
            </div>
            <button
              onClick={() => setStep('TUTORIAL_2')}
              className="self-end rounded-lg bg-[var(--color-oatmeal-brown)] px-6 py-2.5 font-bold text-white transition-all hover:bg-orange-800"
            >
              알았어요!
            </button>
          </div>
        );
      case 'TUTORIAL_2':
        return (
          <div className="flex flex-col gap-4">
            <p className="text-base leading-relaxed text-zinc-800">
              만든 전략들은 <strong>백테스트</strong>를 통해 과거 수익률을 점검해보고, <br />
              확신이 든다면 <strong>모의투자</strong>나 <strong>실전투자</strong>로 굴려볼 수 있어!{' '}
              <br />
              <br />
              그리고 헷갈리는 내용들은 좌측 메뉴의 <strong>용어집</strong>에서 언제든지 상세히
              확인할 수 있으니까 꼭 참고해!
            </p>
            <button
              onClick={handleClose}
              className="self-end rounded-lg bg-zinc-600 px-6 py-2.5 font-bold text-white transition-all hover:bg-zinc-800"
            >
              튜토리얼 종료
            </button>
          </div>
        );
      case 'IDENTITY':
        return (
          <div className="flex flex-col gap-4">
            <p className="text-xl font-black text-zinc-900">
              {character === 'bob'
                ? '나는 오트밀의 수호자 밥보리야!'
                : '나는 오트밀의 창조자 이용훈이다!'}
            </p>
            <button
              onClick={() => setStep('CHOICE_2')}
              className="self-end rounded-lg bg-[var(--color-oatmeal-brown)] px-6 py-2.5 font-bold text-white transition-all hover:bg-orange-800"
            >
              오오.. 그렇군요!
            </button>
          </div>
        );
      case 'CHOICE_2':
        return (
          <div className="flex flex-col gap-3">
            <button
              onClick={() => setStep('TUTORIAL_1')}
              className="w-full rounded-lg border-2 border-[var(--color-oatmeal-brown)] bg-white p-4 text-left font-semibold text-zinc-800 transition-all hover:bg-[var(--color-oatmeal-brown)] hover:text-white"
            >
              어떻게 자동매매를 하는지 궁금해요!
            </button>
            <button
              onClick={() => {
                handleClose();
                setTimeout(onStartGame, 300);
              }}
              className="w-full rounded-lg border-2 border-[var(--color-oatmeal-brown)] bg-white p-4 text-left font-semibold text-zinc-800 transition-all hover:bg-[var(--color-oatmeal-brown)] hover:text-white"
            >
              모르겠고 게임이나 한 판 하고 싶어요!
            </button>
          </div>
        );
      default:
        return null;
    }
  };

  const imageSrc = character === 'bob' ? '/assets/bob.png' : '/assets/yong.png';

  return (
    <div className="pointer-events-none fixed inset-0 z-[100] flex items-end justify-start overflow-hidden">
      {/* Dim overlay */}
      <div
        className={`pointer-events-auto fixed inset-0 bg-black/30 transition-opacity duration-300 ${isVisible ? 'opacity-100' : 'opacity-0'}`}
        onClick={handleClose}
      />

      {/* Character and Dialog Container */}
      <div
        className={`pointer-events-auto relative z-[101] flex transform items-end pb-10 pl-10 transition-transform duration-300 ease-out ${isVisible ? 'translate-y-0' : 'translate-y-full'}`}
      >
        {/* Character */}
        <div className="animate-bounce-slow relative -mb-10 h-64 w-64">
          <Image
            src={imageSrc}
            alt="Easter Egg Character"
            fill
            className="object-contain"
            priority
          />
        </div>

        {/* Dialog Box */}
        <div className="relative mb-16 ml-4 w-96 shrink-0 rounded-2xl border-4 border-[var(--color-oatmeal-brown)] bg-white p-6 shadow-2xl">
          {/* Dialog tail */}
          <div className="absolute bottom-8 -left-5 h-0 w-0 border-t-[10px] border-r-[20px] border-b-[20px] border-t-transparent border-r-[var(--color-oatmeal-brown)] border-b-transparent"></div>
          <div className="absolute bottom-9 -left-3 z-10 h-0 w-0 border-t-[8px] border-r-[16px] border-b-[16px] border-t-transparent border-r-white border-b-transparent"></div>

          <div className="text-gray-800">{renderDialogContent()}</div>
        </div>
      </div>
    </div>
  );
};
