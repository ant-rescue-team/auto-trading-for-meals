import React from 'react';
import { User } from 'lucide-react';
import Image from 'next/image';

interface ChatMessageProps {
  role: 'user' | 'assistant';
  content: string;
}

export const ChatMessage: React.FC<ChatMessageProps> = ({ role, content }) => {
  const isAssistant = role === 'assistant';

  // Function to render markdown-like styles (simple version for 💡/🛠️ and bold)
  const renderContent = (text: string) => {
    return text.split('\n').map((line, i) => {
      // Bold (using **bold**)
      if (line.includes('**')) {
        const parts = line.split('**');
        return (
          <div key={i} className="mb-1">
            {parts.map((part, idx) =>
              idx % 2 === 1 ? (
                <strong key={idx} className="font-bold text-slate-900">
                  {part}
                </strong>
              ) : (
                part
              ),
            )}
          </div>
        );
      }

      // Headers (### Header)
      if (line.startsWith('### ')) {
        return (
          <h3 key={i} className="mt-3 mb-1 font-bold text-slate-800">
            {line.replace('### ', '')}
          </h3>
        );
      }

      // Bullet points
      if (line.trim().startsWith('- ')) {
        return (
          <div key={i} className="mb-1 ml-2 flex gap-2">
            <span className="text-indigo-400">•</span>
            <span>{line.trim().replace('- ', '')}</span>
          </div>
        );
      }

      return (
        <div key={i} className="mb-1">
          {line}
        </div>
      );
    });
  };

  return (
    <div className={`flex w-full gap-3 ${isAssistant ? '' : 'flex-row-reverse'}`}>
      <div
        className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full ${
          isAssistant ? 'bg-[#dfd9bf]' : 'bg-[#b8b093]'
        }`}
      >
        {isAssistant ? (
          <Image
            src="/babbory.png"
            alt="Babbory"
            width={20}
            height={20}
            className="h-5 w-5 object-contain"
          />
        ) : (
          <User className="h-4 w-4 text-white" />
        )}
      </div>

      <div className={`flex max-w-[80%] flex-col ${isAssistant ? 'items-start' : 'items-end'}`}>
        <div
          className={`rounded-2xl px-4 py-2.5 text-sm leading-relaxed ${
            isAssistant
              ? 'rounded-tl-none border border-[#d8d2b8] bg-[#fcfaf2] text-slate-700 shadow-sm'
              : 'rounded-tr-none bg-[#8a8064] text-white shadow-sm'
          }`}
        >
          {renderContent(content)}
        </div>
      </div>
    </div>
  );
};
