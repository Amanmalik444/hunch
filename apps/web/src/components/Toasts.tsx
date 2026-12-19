import { AnimatePresence, m } from "motion/react";
import { useEffect, useState } from "react";

export interface ToastItem {
  key: string;
  text: string;
}

const TOAST_MS = 3_500;

function Toast({ text }: { text: string }) {
  const [visible, setVisible] = useState(true);
  useEffect(() => {
    const timer = setTimeout(() => {
      setVisible(false);
    }, TOAST_MS);
    return () => {
      clearTimeout(timer);
    };
  }, []);
  return (
    <AnimatePresence>
      {visible && (
        <m.p
          className="rounded-xl border border-muted bg-panel px-3 py-2 text-sm shadow-lg"
          initial={{ opacity: 0, y: -8 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -8 }}
          transition={{ duration: 0.18 }}
        >
          {text}
        </m.p>
      )}
    </AnimatePresence>
  );
}

/** Each item shows once for a few seconds; a new key replaces it. */
export function Toasts({ items }: { items: readonly ToastItem[] }) {
  return (
    <div
      aria-live="polite"
      className="pointer-events-none fixed inset-x-0 top-[max(4rem,calc(env(safe-area-inset-top)+3.5rem))] z-10 mx-auto grid w-full max-w-[430px] justify-items-center gap-2 px-4"
    >
      {items.map((item) => (
        <Toast key={item.key} text={item.text} />
      ))}
    </div>
  );
}
