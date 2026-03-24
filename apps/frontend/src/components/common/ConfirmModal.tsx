import React from 'react';

interface ConfirmModalProps {
  isOpen: boolean;
  title: string;
  message: string;
  confirmText?: string;
  cancelText?: string;
  onConfirm: () => void;
  onCancel: () => void;
  isNested?: boolean;
}

export default function ConfirmModal({
  isOpen,
  title,
  message,
  confirmText = '삭제',
  cancelText = '취소',
  onConfirm,
  onCancel,
  isNested = false,
}: ConfirmModalProps) {
  if (!isOpen) return null;

  return (
    <div
      className={`fixed inset-0 z-[100] flex items-center justify-center p-4 transition-all duration-200 ${
        isNested ? 'bg-black/20' : 'bg-black/40 backdrop-blur-sm'
      }`}
    >
      <div className="animate-in fade-in zoom-in w-full max-w-sm overflow-hidden rounded-2xl bg-white shadow-xl duration-200">
        <div className="p-6 pb-4">
          <h2 className="mb-2 text-xl font-bold text-zinc-900">{title}</h2>
          <p className="text-[15px] leading-relaxed font-medium whitespace-pre-wrap text-zinc-600">
            {message}
          </p>
        </div>

        <div className="flex justify-end gap-2 p-4 pt-2">
          <button
            onClick={onCancel}
            className="rounded-xl px-4 py-2 text-[15px] font-bold text-zinc-500 transition-colors hover:bg-zinc-100"
          >
            {cancelText}
          </button>
          <button
            onClick={onConfirm}
            className="rounded-xl bg-[#ef4444] px-4 py-2 text-[15px] font-bold text-white shadow-sm transition-colors hover:bg-[#dc2626]"
          >
            {confirmText}
          </button>
        </div>
      </div>
    </div>
  );
}
