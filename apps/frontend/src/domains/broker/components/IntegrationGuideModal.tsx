import React, { useState, useEffect } from 'react';
import Image from 'next/image';
import { X, ChevronLeft, ChevronRight, Lock, ExternalLink, ArrowRight, ZoomIn } from 'lucide-react';
import { KIS_API_PORTAL_URL } from '../constants/brokerConstants';

interface StepInfo {
  title: string;
  description: string;
  images: string[];
  isSequential?: boolean;
  lineStart?: number;
  lineEnd?: number;
}

interface IntegrationGuideModalProps {
  isOpen: boolean;
  onClose: () => void;
}

const steps: StepInfo[] = [
  {
    title: '한국투자증권 API 포털 접속 및 로그인',
    description:
      '먼저 한국투자증권 API 포털에 접속하여 로그인해 주세요. 스마트폰 인증이나 ID 로그인을 통해 간편하게 접속할 수 있습니다.',
    images: ['/images/tutorial/1.png', '/images/tutorial/7.png'],
  },
  {
    title: 'KIS Developers 서비스 신청 및 조회',
    description: '본인 인증을 통해 개발자 서비스 사용을 신청합니다.',
    images: ['/images/tutorial/3.png'],
  },
  {
    title: '(API키가 없는 경우) 추가 신청하기',
    description: '추가 신청하기를 누릅니다.',
    images: ['/images/tutorial/8.png'],
  },
  {
    title: '계좌 선택',
    description:
      '나의 계좌를 선택합니다. 모의투자가 없는 경우에는 (모의투자 신청 바로가기)를 누릅니다.',
    images: ['/images/tutorial/4.png', '/images/tutorial/4-1.png'],
    isSequential: true,
    lineStart: 10,
    lineEnd: 62,
  },
  {
    title: '리그와 투자 기간 선택',
    description:
      '리그와 투자 기간을 선택하여 신청을 완료해 주세요. (이미 계좌가 있다면 이 단계는 건너뛰셔도 됩니다.)',
    images: ['/images/tutorial/5.png'],
  },
  {
    title: 'APP Key 및 APP Secret 확인',
    description:
      '신청이 완료되면 [마이페이지 > KIS Developers 서비스 신청/조회] 메뉴에서 발급된 키를 확인할 수 있습니다.',
    images: ['/images/tutorial/6.png', '/images/tutorial/6-1.png'],
    isSequential: true,
    lineStart: 45,
    lineEnd: 85,
  },
  {
    title: '우리 서비스에 정보 입력',
    description:
      '확인한 정보(계좌번호, APP KEY 및 APP Secret) 를 복사하여 우리 서비스의 입력창에 붙여넣어 주세요.\n\n자동매매 준비가 완료됩니다!',
    images: [],
  },
];

export default function IntegrationGuideModal({ isOpen, onClose }: IntegrationGuideModalProps) {
  const [currentStep, setCurrentStep] = useState(0);

  if (!isOpen) return null;

  const handleNext = () => {
    if (currentStep < steps.length - 1) {
      setCurrentStep(currentStep + 1);
    }
  };

  const handlePrev = () => {
    setCurrentStep((prev: number) => Math.max(0, prev - 1));
  };

  const stepInfo = steps[currentStep];

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/50 p-4">
      <div className="animate-in fade-in zoom-in-95 relative flex h-[80vh] min-h-[600px] w-full max-w-5xl flex-col rounded-2xl bg-white shadow-2xl duration-200">
        {/* Header */}
        <div className="relative flex items-center justify-between border-b border-zinc-100 px-6 py-4">
          <h2 className="text-xl font-bold text-zinc-900">연동 가이드</h2>
          <span className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 text-sm font-semibold text-zinc-500">
            {currentStep + 1} / {steps.length}
          </span>
          <button
            onClick={onClose}
            className="rounded-full p-2 text-zinc-400 transition hover:bg-zinc-100 hover:text-zinc-600"
          >
            <X size={20} />
          </button>
        </div>

        {/* Content */}
        <div className="flex flex-1 flex-col overflow-y-auto p-6 md:p-8">
          <div className="mb-6 shrink-0">
            <div className="mb-2 flex items-center justify-between">
              <h3 className="text-xl font-bold text-[var(--color-oatmeal-brown)]">
                Step {currentStep + 1}. {stepInfo.title}
              </h3>
              {currentStep === 0 && (
                <a
                  href={KIS_API_PORTAL_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-200 bg-white px-3 py-1.5 text-sm font-bold text-zinc-700 shadow-sm transition hover:bg-zinc-50"
                >
                  <ExternalLink size={14} className="text-zinc-500" />
                  한국투자증권 API 포털
                </a>
              )}
            </div>
            <p className="text-sm leading-relaxed font-bold whitespace-pre-wrap text-zinc-700">
              {stepInfo.description}
            </p>
          </div>

          {stepInfo.images.length > 0 && (
            <div
              className={
                stepInfo.isSequential
                  ? 'flex min-h-0 flex-1 items-stretch gap-4 md:gap-6'
                  : `grid min-h-0 flex-1 gap-6 ${stepInfo.images.length > 1 ? 'grid-cols-2' : 'grid-cols-1'}`
              }
            >
              {stepInfo.images.map((src, idx) => (
                <React.Fragment key={idx}>
                  <div
                    className={`relative flex h-full w-full flex-1 items-center justify-center overflow-hidden rounded-xl border-2 bg-zinc-50 shadow-inner ${
                      stepInfo.isSequential && idx === 1
                        ? 'border-green-400/50 bg-green-50/30'
                        : 'border-zinc-200'
                    }`}
                  >
                    <Image
                      src={src}
                      alt={`${stepInfo.title} 이미지 ${idx + 1}`}
                      fill
                      className="object-contain p-2"
                    />
                  </div>
                  {stepInfo.isSequential && idx < stepInfo.images.length - 1 && (
                    <div className="relative flex w-16 shrink-0 flex-col items-center">
                      {/* 지시선 SVG: y1 값을 위 하이라이트 박스의 top(19%) 및 bottom(19+34=53%) 위치와 일치시켜야 합니다. */}
                      <svg
                        className="pointer-events-none absolute inset-0 h-full w-full"
                        preserveAspectRatio="none"
                      >
                        <line
                          x1="0"
                          y1={`${stepInfo.lineStart || 19}%`}
                          x2="100%"
                          y2="0%"
                          stroke="#22c55e"
                          strokeWidth="2"
                          strokeDasharray="4 4"
                          opacity="0.6"
                        />
                        <line
                          x1="0"
                          y1={`${stepInfo.lineEnd || 53}%`}
                          x2="100%"
                          y2="100%"
                          stroke="#22c55e"
                          strokeWidth="2"
                          strokeDasharray="4 4"
                          opacity="0.6"
                        />
                      </svg>

                      <div
                        className="absolute left-1/2 z-10 flex -translate-x-1/2 -translate-y-1/2 flex-col items-center"
                        style={{ top: `${((stepInfo.lineStart || 19) + (stepInfo.lineEnd || 53)) / 2}%` }}
                      >
                        <div className="flex whitespace-nowrap items-center gap-1.5 rounded-full border border-green-200 bg-white px-3.5 py-1.5 text-xs font-bold text-green-600 shadow-sm">
                          <ZoomIn size={14} />
                          확대
                        </div>
                      </div>
                    </div>
                  )}
                </React.Fragment>
              ))}
            </div>
          )}

          {currentStep === steps.length - 1 && (
            <div className="mt-8 flex items-start gap-2.5 rounded-xl border border-green-200 bg-green-50 px-5 py-4">
              <Lock size={18} className="mt-0.5 shrink-0 text-green-700" />
              <p className="text-sm leading-relaxed font-medium text-green-900">
                입력하신 키는{' '}
                <span className="font-bold underline decoration-green-400 underline-offset-2">
                  AES-256 암호화
                </span>
                로 안전하게 보호되며, 오직 본인의 거래 실행에만 사용됩니다.
              </p>
            </div>
          )}
        </div>

        {/* Footer controls */}
        <div className="flex items-center justify-between border-t border-zinc-100 px-6 py-4">
          <button
            type="button"
            onClick={handlePrev}
            disabled={currentStep === 0}
            className="flex items-center gap-2 rounded-lg bg-[var(--color-oatmeal-brown)] px-6 py-2 text-sm font-bold text-white shadow-sm transition hover:bg-[#6c5943] disabled:invisible"
          >
            <ChevronLeft size={16} />
            이전 단계
          </button>

          <button
            type="button"
            onClick={currentStep === steps.length - 1 ? onClose : handleNext}
            className="flex items-center gap-2 rounded-lg bg-[var(--color-oatmeal-brown)] px-6 py-2 text-sm font-bold text-white shadow-sm transition hover:bg-[#6c5943]"
          >
            {currentStep === steps.length - 1 ? '완료' : '다음 단계'}
            {currentStep !== steps.length - 1 && <ChevronRight size={16} />}
          </button>
        </div>
      </div>
    </div>
  );
}
