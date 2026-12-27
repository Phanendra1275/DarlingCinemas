"use client";

import React, { useEffect, useRef, useState } from "react";
import { X } from "lucide-react";

interface SwipeSheetProps {
  isOpen: boolean;
  onClose: () => void;
  eyebrow?: string;
  title: string;
  subtitle?: string;
  children: React.ReactNode;
  zIndex?: number;
}

export function SwipeSheet({
  isOpen,
  onClose,
  eyebrow,
  title,
  subtitle,
  children,
  zIndex = 80,
}: SwipeSheetProps) {
  const sheetRef = useRef<HTMLDivElement>(null);
  const startYRef = useRef<number | null>(null);
  const startTimeRef = useRef<number>(0);
  const [dragY, setDragY] = useState(0);
  const [isDragging, setIsDragging] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    const prev = document.activeElement as HTMLElement | null;
    sheetRef.current?.querySelector<HTMLButtonElement>(".ed-sheet-close")?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      prev?.focus?.();
    };
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const handleTouchStart = (e: React.TouchEvent) => {
    startYRef.current = e.touches[0].clientY;
    startTimeRef.current = Date.now();
    setIsDragging(true);
  };

  const handleTouchMove = (e: React.TouchEvent) => {
    if (startYRef.current === null) return;
    const delta = e.touches[0].clientY - startYRef.current;
    if (delta > 0) {
      setDragY(delta);
    } else {
      setDragY(0);
    }
  };

  const handleTouchEnd = () => {
    if (startYRef.current === null) return;
    const elapsed = Math.max(1, Date.now() - startTimeRef.current);
    const velocity = dragY / elapsed;
    startYRef.current = null;
    setIsDragging(false);
    if (dragY > 105 || (dragY > 45 && velocity > 0.55)) {
      setDragY(0);
      onClose();
    } else {
      setDragY(0);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key !== "Tab") return;
    const focusable = sheetRef.current?.querySelectorAll<HTMLElement>(
      'button:not(:disabled), input:not(:disabled), select:not(:disabled), textarea:not(:disabled), [tabindex="0"]'
    );
    if (!focusable?.length) return;
    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    if (e.shiftKey && document.activeElement === first) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault();
      first.focus();
    }
  };

  return (
    <div
      className="ed-sheet-backdrop"
      style={{ zIndex }}
      data-ui-control
      onClick={onClose}
    >
      <div
        ref={sheetRef}
        className="ed-sheet"
        role="dialog"
        aria-modal="true"
        aria-label={title}
        onClick={(e) => e.stopPropagation()}
        onKeyDown={handleKeyDown}
        style={{
          transform: dragY > 0 ? `translateY(${dragY}px)` : undefined,
          transition: isDragging ? "none" : "transform 0.24s cubic-bezier(0.16, 1, 0.3, 1)",
        }}
      >
        <div
          className="ed-sheet-handle-area"
          onTouchStart={handleTouchStart}
          onTouchMove={handleTouchMove}
          onTouchEnd={handleTouchEnd}
          onTouchCancel={handleTouchEnd}
        >
          <span className="ed-sheet-handle" />
        </div>

        <header
          className="ed-sheet-header"
          onTouchStart={handleTouchStart}
          onTouchMove={handleTouchMove}
          onTouchEnd={handleTouchEnd}
          onTouchCancel={handleTouchEnd}
        >
          <div style={{ minWidth: 0 }}>
            {eyebrow && <span className="ed-sheet-eyebrow">{eyebrow}</span>}
            <h2 className="ed-sheet-title">{title}</h2>
            {subtitle && <p className="ed-sheet-sub">{subtitle}</p>}
          </div>
          <button
            type="button"
            className="ed-sheet-close"
            onClick={onClose}
            aria-label={`Close ${title}`}
          >
            <X size={18} />
          </button>
        </header>

        <div className="ed-sheet-body">{children}</div>
      </div>
    </div>
  );
}
