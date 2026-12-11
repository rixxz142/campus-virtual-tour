import { forwardRef, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { IconClose } from '../icons.jsx';

const reduce = typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

// What the fairy says, typed out next to her head. PanoramaViewer moves the outer
// element every frame; this component only owns the text and the buttons.
const FairyBubble = forwardRef(function FairyBubble({ say, name, onClose, onTyping }, ref) {
  const [shown, setShown] = useState(0);
  const [scroll, setScroll] = useState(false);
  const textRef = useRef(null);
  const text = say?.text || '';

  // a note longer than the card scrolls; start each new note at the top
  useLayoutEffect(() => {
    const el = textRef.current;
    if (!el) return;
    el.scrollTop = 0;
    setScroll(el.scrollHeight > el.clientHeight + 1);
  }, [say?.id]);

  useEffect(() => {
    if (!say) return undefined;
    if (reduce) {
      setShown(text.length);
      onTyping?.(false);
      return undefined;
    }
    setShown(0);
    onTyping?.(true);
    let n = 0;
    const id = setInterval(() => {
      n += 2;
      setShown(n);
      if (n >= text.length) {
        clearInterval(id);
        setTimeout(() => onTyping?.(false), 500);
      }
    }, 28);
    return () => { clearInterval(id); onTyping?.(false); };
  }, [say?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!say) return <div ref={ref} className="fairy-say" hidden />;
  const done = shown >= text.length;

  return (
    <div ref={ref} className="fairy-say" role="status" aria-live="polite">
      <span className="fairy-puff is-big" aria-hidden="true" />
      <span className="fairy-puff is-small" aria-hidden="true" />
      <div className="fairy-say-card" key={say.id}>
        <div className="fairy-say-head">
          <span className="fairy-say-who">{name}{say.step && <span className="fairy-say-step"> · {say.step}</span>}</span>
          <button type="button" className="fairy-say-close" onClick={onClose} aria-label="Tutup ucapan peri"><IconClose /></button>
        </div>
        {say.title && <strong className="fairy-say-title">{say.title}</strong>}
        <p ref={textRef} className={scroll ? 'is-scroll' : undefined}>
          <span aria-hidden="true">{text.slice(0, shown)}</span>
          <span className="fairy-say-rest" aria-hidden="true">{text.slice(shown)}</span>
          <span className="sr-only">{text}</span>
        </p>
        {say.actions?.length > 0 && (
          <div className={`fairy-say-actions${done ? ' is-ready' : ''}`}>
            {say.actions.map((a) => (
              <button key={a.label} type="button" className={`fairy-act${a.primary ? ' is-primary' : ''}`} onClick={a.run}>
                {a.label}
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
});

export default FairyBubble;
