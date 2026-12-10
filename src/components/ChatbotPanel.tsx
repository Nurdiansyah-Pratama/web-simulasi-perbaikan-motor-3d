import { useEffect, useRef, useState } from 'react';
import {
  Bot,
  Code2,
  Coins,
  Send,
  Sparkles,
  User,
  Wrench,
} from 'lucide-react';
import type { ChatMessage } from '../types/repair';

interface ChatbotPanelProps {
  messages: ChatMessage[];
  onSendMessage: (text: string) => void;
  showJsonInspector: boolean;
  onToggleJsonInspector: () => void;
}

function renderFormattedText(text: string) {
  // Lightweight safe bold/italic/newline renderer without innerHTML
  return text.split('\n').map((line, lineIdx) => {
    const tokens = line.split(/(\*\*[^*]+\*\*|\*[^*]+\*)/g);
    return (
      <p key={lineIdx} className={lineIdx > 0 ? 'mt-1.5' : ''}>
        {tokens.map((tok, i) => {
          if (tok.startsWith('**') && tok.endsWith('**')) {
            return (
              <strong key={i} className="font-semibold text-white">
                {tok.slice(2, -2)}
              </strong>
            );
          }
          if (tok.startsWith('*') && tok.endsWith('*')) {
            return (
              <em key={i} className="text-slate-300">
                {tok.slice(1, -1)}
              </em>
            );
          }
          return <span key={i}>{tok}</span>;
        })}
      </p>
    );
  });
}

export function ChatbotPanel({
  messages,
  onSendMessage,
  showJsonInspector,
  onToggleJsonInspector,
}: ChatbotPanelProps) {
  const [input, setInput] = useState('');
  const bottomRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = input.trim();
    if (!trimmed) return;
    onSendMessage(trimmed);
    setInput('');
  };

  return (
    <aside className="flex h-full w-full lg:w-[400px] xl:w-[430px] shrink-0 flex-col border-l border-slate-800 bg-slate-900/95">
      {/* Chatbot Header */}
      <div className="flex items-center justify-between border-b border-slate-800 px-4 py-3">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-cyan-400 to-blue-600 text-slate-950 shadow-lg shadow-cyan-500/20">
            <Bot className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-1.5">
              <h2 className="text-sm font-bold text-white">
                Asisten Mekanik AI
              </h2>
              <span className="inline-flex h-2 w-2 rounded-full bg-emerald-400" />
            </div>
            <p className="text-[11px] text-slate-400">
              Diagnostik keluhan → kendali animasi 3D otomatis
            </p>
          </div>
        </div>

        <button
          onClick={onToggleJsonInspector}
          title="Tampilkan / Sembunyikan Payload JSON Tool-Calling"
          className={`inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-[11px] font-medium transition cursor-pointer ${
            showJsonInspector
              ? 'border-cyan-400/60 bg-cyan-500/15 text-cyan-300'
              : 'border-slate-700 bg-slate-800 text-slate-400 hover:text-slate-200'
          }`}
        >
          <Code2 className="w-3.5 h-3.5" />
          <span>JSON</span>
        </button>
      </div>

      {/* Chat Messages Stream */}
      <div className="flex-1 overflow-y-auto px-4 py-4 space-y-4">
        {messages.map((msg) => {
          const isUser = msg.role === 'user';
          return (
            <div
              key={msg.id}
              className={`flex gap-2.5 ${isUser ? 'flex-row-reverse' : ''}`}
            >
              <div
                className={`mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg ${
                  isUser
                    ? 'bg-slate-700 text-slate-200'
                    : 'bg-cyan-500/15 text-cyan-300 border border-cyan-500/30'
                }`}
              >
                {isUser ? (
                  <User className="w-4 h-4" />
                ) : (
                  <Sparkles className="w-3.5 h-3.5" />
                )}
              </div>

              <div
                className={`max-w-[85%] space-y-2 ${isUser ? 'items-end' : 'items-start'}`}
              >
                <div
                  className={`rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed ${
                    isUser
                      ? 'bg-cyan-500 text-slate-950 font-medium rounded-tr-sm'
                      : 'bg-slate-800/90 text-slate-200 border border-slate-700/70 rounded-tl-sm'
                  }`}
                >
                  {isUser ? msg.text : renderFormattedText(msg.text)}
                </div>

                {/* Tools & Cost Diagnostic Card */}
                {!isUser && (msg.tools || msg.estimatedCost) && (
                  <div className="rounded-xl border border-slate-700/70 bg-slate-950/75 p-3 text-[11px] space-y-2">
                    {msg.estimatedCost && (
                      <div className="flex items-center gap-1.5 text-emerald-300 font-medium">
                        <Coins className="w-3.5 h-3.5 shrink-0" />
                        <span>Estimasi: {msg.estimatedCost}</span>
                      </div>
                    )}
                    {msg.tools && msg.tools.length > 0 && (
                      <div>
                        <div className="flex items-center gap-1.5 text-slate-300 font-semibold mb-1">
                          <Wrench className="w-3.5 h-3.5 text-amber-400" />
                          Alat yang Dibutuhkan:
                        </div>
                        <ul className="list-disc pl-4 space-y-0.5 text-slate-400">
                          {msg.tools.map((tool, i) => (
                            <li key={i}>{tool}</li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </div>
                )}

                {/* Developer AI Action JSON Payload (simulating LLM Tool Calling) */}
                {!isUser && showJsonInspector && msg.actionCommand && (
                  <div className="rounded-xl border border-cyan-500/30 bg-slate-950 p-2.5 font-mono text-[10px] text-cyan-200/90 overflow-x-auto">
                    <div className="mb-1 flex items-center justify-between text-[9px] uppercase tracking-wider text-cyan-400">
                      <span>AI Tool-Call Command → 3D Engine</span>
                      <span>{msg.actionCommand.action}</span>
                    </div>
                    <pre className="whitespace-pre-wrap break-all leading-relaxed">
                      {JSON.stringify(msg.actionCommand, null, 2)}
                    </pre>
                  </div>
                )}

                {/* Quick Reply Chips */}
                {!isUser && msg.quickReplies && msg.quickReplies.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 pt-0.5">
                    {msg.quickReplies.map((qr) => (
                      <button
                        key={qr}
                        onClick={() => onSendMessage(qr)}
                        className="rounded-full border border-slate-700 bg-slate-800/80 px-2.5 py-1 text-[11px] text-slate-200 transition hover:border-cyan-400/60 hover:bg-cyan-500/15 hover:text-cyan-200 cursor-pointer"
                      >
                        {qr}
                      </button>
                    ))}
                  </div>
                )}

                <div
                  className={`text-[10px] text-slate-500 ${
                    isUser ? 'text-right' : 'text-left'
                  }`}
                >
                  {msg.timestamp}
                </div>
              </div>
            </div>
          );
        })}
        <div ref={bottomRef} />
      </div>

      {/* Input Composer */}
      <form
        onSubmit={handleSubmit}
        className="border-t border-slate-800 bg-slate-950/80 p-3"
      >
        <div className="flex items-center gap-2 rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 focus-within:border-cyan-400/70 transition">
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Tulis keluhan motor (mis: NMAX gredek tarikan awal)..."
            className="flex-1 bg-transparent text-xs text-white placeholder-slate-500 focus:outline-none"
          />
          <button
            type="submit"
            disabled={!input.trim()}
            className="flex h-8 w-8 items-center justify-center rounded-lg bg-cyan-400 text-slate-950 transition hover:bg-cyan-300 disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
            title="Kirim Keluhan"
          >
            <Send className="w-4 h-4" />
          </button>
        </div>
      </form>
    </aside>
  );
}
