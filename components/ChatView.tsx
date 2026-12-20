'use client';
import React, { useState } from 'react';
import { ArrowLeft, Send, MessageCircle } from 'lucide-react';

export interface ChatThread {
  id: string;
  name: string;
  topic: string;
  messages: { id: string; mine: boolean; text: string; at?: string }[];
}

const time = (iso?: string) => (iso ? new Date(iso).toLocaleTimeString('th-TH', { hour: '2-digit', minute: '2-digit' }) : '');

export default function ChatView({ threads, openId, onOpen, onSend }: { threads: ChatThread[]; openId: string | null; onOpen: (id: string | null) => void; onSend: (id: string, text: string) => void }) {
  const [draft, setDraft] = useState('');
  const active = threads.find((t) => t.id === openId);
  const send = () => {
    if (!active || !draft.trim()) return;
    onSend(active.id, draft.trim());
    setDraft('');
  };
  return (
    <div className="max-w-4xl mx-auto grid md:grid-cols-[280px_1fr] gap-4">
      <section className={'card p-2 ' + (active ? 'hidden md:block' : '')}>
        <h1 className="px-3 py-2 text-xl font-bold">แชท</h1>
        {!threads.length && <p className="px-3 py-8 text-center text-sm text-zinc-500">ยังไม่มีการสนทนา กด “แชทกับผู้ขาย” จากประกาศที่สนใจ</p>}
        {threads.map((t) => (
          <button key={t.id} type="button" onClick={() => onOpen(t.id)} className={'w-full flex items-center gap-3 p-3 rounded-2xl text-left cursor-pointer ' + (t.id === openId ? 'bg-red-50 dark:bg-red-950/40' : '')}>
            <span className="w-11 h-11 shrink-0 rounded-full bg-[#991B1B] text-white grid place-items-center font-bold">{t.name.charAt(0)}</span>
            <span className="min-w-0 flex-1">
              <span className="flex items-baseline justify-between gap-2"><span className="font-semibold truncate">{t.name}</span><span className="text-[11px] text-zinc-400 tabular-nums shrink-0">{time(t.messages[t.messages.length - 1]?.at)}</span></span>
              <span className="block text-xs text-[#991B1B] dark:text-red-400 truncate">{t.topic}</span>
              <span className="block text-sm text-zinc-500 truncate">{t.messages[t.messages.length - 1]?.text ?? 'ยังไม่มีข้อความ'}</span>
            </span>
          </button>
        ))}
      </section>
      <section className={'card flex-col h-[65vh] ' + (active ? 'flex' : 'hidden md:flex')}>
        {active ? (
          <>
            <header className="flex items-center gap-3 p-3 border-b border-zinc-200 dark:border-zinc-800">
              <button type="button" aria-label="กลับ" className="md:hidden p-2 cursor-pointer" onClick={() => onOpen(null)}><ArrowLeft className="w-5 h-5" /></button>
              <div className="min-w-0"><p className="font-semibold truncate">{active.name}</p><p className="text-xs text-zinc-500 truncate">{active.topic}</p></div>
            </header>
            <div className="flex-1 overflow-y-auto p-4 space-y-2" aria-live="polite">
              {active.messages.map((m) => (
                <div key={m.id} className={'max-w-[80%] w-fit px-4 py-2 rounded-2xl text-sm break-words ' + (m.mine ? 'ml-auto bg-[#991B1B] text-white rounded-br-md' : 'bg-zinc-100 dark:bg-zinc-800 rounded-bl-md')}>
                  {m.text}<span className="block text-[10px] opacity-70 text-right">{time(m.at)}</span>
                </div>
              ))}
              {!active.messages.length && <p className="text-center text-sm text-zinc-500 py-8">เริ่มคุยได้เลย อย่าส่งรหัสผ่านหรือโอนเงินนอกระบบ</p>}
            </div>
            <form className="flex gap-2 p-3" onSubmit={(e) => { e.preventDefault(); send(); }}>
              <input value={draft} onChange={(e) => setDraft(e.target.value)} placeholder="พิมพ์ข้อความ" aria-label="ข้อความ" className="flex-1 min-w-0 px-4 border border-zinc-200 dark:border-zinc-700 bg-transparent" />
              <button type="submit" aria-label="ส่ง" disabled={!draft.trim()} className="w-12 h-12 shrink-0 rounded-full bg-[#991B1B] disabled:bg-zinc-200 disabled:text-zinc-400 dark:disabled:bg-zinc-800 text-white grid place-items-center cursor-pointer"><Send className="w-5 h-5" /></button>
            </form>
          </>
        ) : (
          <div className="m-auto text-center text-zinc-500 text-sm"><MessageCircle className="w-10 h-10 mx-auto mb-2" />เลือกการสนทนา</div>
        )}
      </section>
    </div>
  );
}
