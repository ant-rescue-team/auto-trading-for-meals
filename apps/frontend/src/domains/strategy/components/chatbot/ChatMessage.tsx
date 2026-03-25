import React from 'react';
import { User } from 'lucide-react';
import Image from 'next/image';

interface ChatMessageProps {
  role: 'user' | 'assistant';
  content: string;
  isTyping?: boolean;
}

export const ChatMessage: React.FC<ChatMessageProps> = ({ role, content, isTyping }) => {
  const isAssistant = role === 'assistant';
  const [displayedText, setDisplayedText] = React.useState('');

  React.useEffect(() => {
    if (!isAssistant) {
      setDisplayedText(content);
      return;
    }

    if (content.length < displayedText.length) {
      setDisplayedText(content);
      return;
    }

    if (displayedText.length === content.length) return;

    const interval = setInterval(() => {
      setDisplayedText((prev) => {
        if (prev.length >= content.length) {
          clearInterval(interval);
          return prev;
        }
        return content.substring(0, prev.length + 2);
      });
    }, 20);

    return () => clearInterval(interval);
  }, [content, isAssistant, displayedText.length]);

  // Function to render markdown-like styles (simple version for 💡/🛠️ and bold)
  const renderContent = (text: string) => {
    const cleanText = text.replace(/```json[\s\S]*?(```|$)/gi, '').trim();
    if (!cleanText && isTyping) {
      return (
        <div className="flex h-5 items-center gap-1.5 px-1 py-1">
          <style>{`
            @keyframes my-bounce {
              0%, 100% { transform: translateY(0); }
              50% { transform: translateY(-6px); }
            }
          `}</style>
          <span
            className="h-1.5 w-1.5 rounded-full bg-slate-400"
            style={{ animation: 'my-bounce 0.8s infinite ease-in-out both' }}
          ></span>
          <span
            className="h-1.5 w-1.5 rounded-full bg-slate-400"
            style={{
              animation: 'my-bounce 0.8s infinite ease-in-out both',
              animationDelay: '-0.15s',
            }}
          ></span>
          <span
            className="h-1.5 w-1.5 rounded-full bg-slate-400"
            style={{
              animation: 'my-bounce 0.8s infinite ease-in-out both',
              animationDelay: '-0.3s',
            }}
          ></span>
        </div>
      );
    }
    if (!cleanText) return null;

    return cleanText.split('\n').map((line, i) => {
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
          isAssistant ? 'border border-slate-200 bg-white' : 'bg-[#6F8F5B]'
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
          className={`px-4 py-2.5 text-sm leading-relaxed ${
            isAssistant
              ? 'rounded-2xl rounded-tl-[4px] border border-slate-100 bg-white text-slate-800 shadow-sm'
              : 'rounded-2xl rounded-tr-[4px] bg-[#6F8F5B] text-white shadow-sm'
          }`}
        >
          {renderContent(isAssistant ? displayedText : content)}
        </div>
      </div>
    </div>
  );
};
