"use client";

import React from "react";
import LivePhonePreview, { PhoneCardData } from "@/components/dashboard/LivePhonePreview";

interface CardPreviewModalProps {
  isOpen: boolean;
  onClose: () => void;
  card: PhoneCardData | null;
}

export default function CardPreviewModal({
  isOpen,
  onClose,
  card,
}: CardPreviewModalProps) {
  if (!isOpen || !card) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-sm animate-in fade-in duration-150"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-[430px] max-h-[92vh] rounded-3xl bg-white border border-slate-200/90 shadow-[0_28px_70px_-15px_rgba(10,25,47,0.32)] overflow-hidden flex flex-col animate-in zoom-in-95 duration-150"
        onClick={(e) => e.stopPropagation()}
      >
        <LivePhonePreview card={card} onClose={onClose} />
      </div>
    </div>
  );
}
