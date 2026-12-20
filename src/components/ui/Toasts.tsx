"use client";
import { AnimatePresence, motion } from "motion/react";
import { useUI } from "@/store/useUI";

export function Toasts() {
  const toasts = useUI((s) => s.toasts);
  const dismiss = useUI((s) => s.dismissToast);
  return (
    <div className="pointer-events-none absolute inset-x-0 z-[70] flex flex-col items-center gap-2 px-6" style={{ bottom: "calc(var(--safe-bottom) + 104px)" }}>
      <AnimatePresence>
        {toasts.map((t) => (
          <motion.div
            key={t.id}
            layout
            initial={{ opacity: 0, y: 24, scale: 0.9, filter: "blur(6px)" }}
            animate={{ opacity: 1, y: 0, scale: 1, filter: "blur(0px)" }}
            exit={{ opacity: 0, y: 10, scale: 0.94, filter: "blur(4px)" }}
            transition={{ type: "spring", stiffness: 480, damping: 30 }}
            className="glass-dark pointer-events-auto flex items-center gap-3 rounded-full py-2.5 pl-4 pr-2 text-[13.5px]"
            role="status"
          >
            <span className="max-w-[220px] truncate">{t.text}</span>
            {t.action ? (
              <button className="rounded-full bg-white/15 px-3 py-1 text-[12.5px] font-medium" onClick={() => { t.action!.run(); dismiss(t.id); }}>
                {t.action.label}
              </button>
            ) : <span className="w-2" />}
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  );
}
