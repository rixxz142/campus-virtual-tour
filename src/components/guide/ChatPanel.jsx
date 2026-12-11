import { useEffect, useRef, useState } from 'react';
import { askGuide } from '../../utils/api.js';
import { CHAT_SUGGESTIONS } from '../../constants/guide.js';
import { IconSend } from '../icons.jsx';

export default function ChatPanel({ location, pois = [], mode, onReply, onTalking }) {
  const [messages, setMessages] = useState([]);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const listRef = useRef(null);

  useEffect(() => {
    setMessages([]);
    setError('');
  }, [location.id]);

  useEffect(() => {
    listRef.current?.scrollTo({ top: listRef.current.scrollHeight, behavior: 'smooth' });
  }, [messages, busy]);

  async function send(message) {
    const q = message.trim();
    if (!q || busy) return;
    setError('');
    setText('');
    const history = messages.map((m) => ({ role: m.role, content: m.content }));
    setMessages((m) => [...m, { role: 'user', content: q }]);
    setBusy(true);
    try {
      const { reply, source } = await askGuide({ locationId: location.id, message: q, history });
      setMessages((m) => [...m, { role: 'assistant', content: reply, source }]);
      onReply?.(reply);
      if (onTalking) {
        onTalking(true);
        setTimeout(() => onTalking(false), Math.min(6000, 1200 + reply.length * 35));
      }
    } catch (e) {
      setError(mode === 'offline'
        ? 'Server pemandu belum berjalan. Jalankan API dengan npm run api.'
        : `Pemandu tidak bisa menjawab: ${e.message}`);
      setMessages((m) => m.slice(0, -1));
      setText(q);
    } finally {
      setBusy(false);
    }
  }

  const suggestions = CHAT_SUGGESTIONS[location.id]
    || pois.slice(0, 2).map((p) => `Ceritakan soal ${/^[A-Z][a-z]/.test(p.name) && !/^BINUS/.test(p.name) ? p.name.charAt(0).toLowerCase() + p.name.slice(1) : p.name}`);

  return (
    <div className="chat">
      <div className="chat-list" ref={listRef} aria-live="polite">
        {messages.length === 0 && (
          <div className="chat-suggest">
            {suggestions.map((s) => (
              <button key={s} type="button" className="chip" onClick={() => send(s)} disabled={busy}>{s}</button>
            ))}
          </div>
        )}
        {messages.map((m, i) => (
          <div key={i} className={`msg msg-${m.role}`}>{m.content}</div>
        ))}
        {busy && <div className="msg msg-assistant is-typing" aria-label="Pemandu sedang menjawab"><i /><i /><i /></div>}
      </div>
      {error && <p className="chat-error" role="alert">{error}</p>}
      <form className="chat-form" onSubmit={(e) => { e.preventDefault(); send(text); }}>
        <label className="sr-only" htmlFor="chat-input">Tanya pemandu tentang {location.name}</label>
        <input
          id="chat-input"
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder={`Tanya soal ${location.name.toLowerCase()}`}
          maxLength={500}
          autoComplete="off"
        />
        <button type="submit" className="btn-icon btn-send" disabled={busy || !text.trim()} aria-label="Kirim pertanyaan">
          <IconSend />
        </button>
      </form>
      <p className="chat-mode">
        {mode === 'qwen' && 'Dijawab oleh Qwen lokal dari data kampus.'}
        {mode === 'knowledge' && 'Dijawab dari data kampus. Qwen lokal belum diaktifkan.'}
        {mode === 'offline' && 'Server pemandu tidak terhubung.'}
      </p>
    </div>
  );
}
