"use client";

import React, { createContext, useCallback, useContext, useState } from "react";
import { AlertCircle, CheckCircle2, Info, X } from "lucide-react";
import { cn } from "@/lib/utils";

type ToastType = "success" | "error" | "info";

interface ToastItem {
  id: number;
  title: string;
  type: ToastType;
}

interface ToastContextValue {
  notify: (title: string, type?: ToastType) => void;
}

const ToastContext = createContext<ToastContextValue>({
  notify: () => {},
});

export function useToast() {
  return useContext(ToastContext);
}

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const notify = useCallback((title: string, type: ToastType = "info") => {
    const id = Date.now() + Math.floor(Math.random() * 1000);
    setToasts((prev) => [...prev, { id, title, type }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((item) => item.id !== id));
    }, 4500);
  }, []);

  const dismiss = (id: number) => {
    setToasts((prev) => prev.filter((item) => item.id !== id));
  };

  return (
    <ToastContext.Provider value={{ notify }}>
      {children}
      <div
        aria-live="polite"
        className="fixed bottom-4 right-4 z-50 flex max-w-sm flex-col gap-2"
      >
        {toasts.map((toast) => (
          <div
            key={toast.id}
            className={cn(
              "flex items-start gap-2.5 rounded-xl border px-4 py-3 text-sm font-medium shadow-lg",
              toast.type === "success" && "border-emerald-300 bg-emerald-50 text-emerald-950",
              toast.type === "error" && "border-red-300 bg-red-50 text-red-950",
              toast.type === "info" && "border-[#7046A8]/30 bg-[#EDE5FA] text-[#252338]"
            )}
          >
            {toast.type === "success" && <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />}
            {toast.type === "error" && <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />}
            {toast.type === "info" && <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#7046A8]" />}
            <span className="flex-1">{toast.title}</span>
            <button
              type="button"
              aria-label="Dismiss notification"
              onClick={() => dismiss(toast.id)}
              className="rounded p-0.5 opacity-70 hover:opacity-100"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}
