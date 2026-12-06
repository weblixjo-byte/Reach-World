"use client";

import React, { useState, useMemo, useEffect } from "react";
import {
  Check,
  ExternalLink,
  BarChart3,
  Smartphone,
  MousePointerClick,
  MapPin,
  Star,
  Copy,
  PauseCircle,
  X,
  Loader2,
} from "lucide-react";
import { LinkIconType, CardModeType } from "@/models/Card";
import { SocialIcon } from "@/components/icons/SocialIcons";
import { resolveBioChannels } from "@/lib/bio-defaults";

export interface PhoneCardData {
  cardNumber?: number;
  name?: string;
  country?: string;
  branch?: string;
  jobTitle?: string;
  department?: string;
  headline?: string;
  location?: string;
  avatarUrl?: string;
  themeColor?: string;
  phone?: string;
  email?: string;
  mode?: CardModeType;
  redirectUrl?: string;
  isActive?: boolean;
  slug?: string;
  views?: number;
  vcardClicks?: number;
  updatedAt?: string;
  links?: {
    _id?: string;
    title: string;
    subtitle?: string;
    url: string;
    icon: LinkIconType;
    isActive: boolean;
    clicks?: number;
  }[];
}

interface LivePhonePreviewProps {
  card: PhoneCardData;
  onClose?: () => void;
}

export function getLinkIcon(iconType: LinkIconType | string, className = "w-4 h-4") {
  return <SocialIcon type={iconType} className={className} />;
}

export default function LivePhonePreview({ card, onClose }: LivePhonePreviewProps) {
  const [copied, setCopied] = useState(false);
  const [activeTab, setActiveTab] = useState<"preview" | "analytics">("preview");
  const [iframeLoaded, setIframeLoaded] = useState(false);

  const cardNumber = card.cardNumber || 1;
  const paddedSlot = cardNumber < 10 ? `0${cardNumber}` : `${cardNumber}`;
  const slugPath = card.slug || `${cardNumber}`;

  useEffect(() => {
    setIframeLoaded(false);
  }, [slugPath, card.mode, card.isActive]);

  const resolvedChannels = useMemo(
    () => resolveBioChannels(card.links),
    [card.links]
  );

  const totalClicks = useMemo(
    () => resolvedChannels.reduce((acc, ch) => acc + (ch.clicks || 0), 0),
    [resolvedChannels]
  );

  const locationLabel =
    card.country && card.branch
      ? `${card.country} · ${card.branch}`
      : card.country || card.branch || "";

  const handleCopy = () => {
    const url =
      typeof window !== "undefined"
        ? `${window.location.origin}/${slugPath}`
        : `/${slugPath}`;
    navigator.clipboard.writeText(url);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="flex flex-col flex-1 min-h-0">
      {/* Row 1: Crisp White Header (Zero Overlapping Controls) */}
      <div className="shrink-0 px-5 py-3.5 bg-white border-b border-slate-200/80 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <span className="px-2.5 py-1 rounded-lg bg-[#0A192F] text-white font-mono text-xs font-bold shrink-0">
            Card #{paddedSlot}
          </span>
          {locationLabel ? (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-slate-100 border border-slate-200 text-[11px] font-semibold text-slate-700 truncate">
              <MapPin className="w-3 h-3 text-slate-500 shrink-0" />
              <span className="truncate">{locationLabel}</span>
            </span>
          ) : (
            <span className="text-[11px] text-slate-400 font-medium truncate">
              Unassigned
            </span>
          )}
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={handleCopy}
            className="h-8 px-2.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-[11px] font-bold text-[#0F172A] inline-flex items-center gap-1.5 transition-colors cursor-pointer"
            title="Copy card URL"
          >
            {copied ? (
              <>
                <Check className="w-3.5 h-3.5 text-emerald-600" />
                <span>Copied</span>
              </>
            ) : (
              <>
                <Copy className="w-3.5 h-3.5 text-slate-500" />
                <span>Copy</span>
              </>
            )}
          </button>

          <a
            href={`/${slugPath}`}
            target="_blank"
            rel="noopener noreferrer"
            className="w-8 h-8 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-600 hover:text-[#0A192F] inline-flex items-center justify-center transition-colors"
            title="Open live page"
          >
            <ExternalLink className="w-3.5 h-3.5" />
          </a>

          {onClose && (
            <button
              type="button"
              onClick={onClose}
              className="w-8 h-8 rounded-lg text-slate-400 hover:text-slate-900 hover:bg-slate-100 inline-flex items-center justify-center transition-colors cursor-pointer"
              aria-label="Close preview"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {/* Row 2: Clean Sub-Bar */}
      <div className="shrink-0 px-5 py-2.5 bg-slate-50/80 border-b border-slate-200/70 flex items-center justify-between gap-2">
        <div className="flex items-center p-0.5 rounded-xl bg-slate-200/70">
          <button
            type="button"
            onClick={() => setActiveTab("preview")}
            className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-lg text-[11px] font-bold transition-all cursor-pointer ${
              activeTab === "preview"
                ? "bg-white text-[#0A192F] shadow-2xs"
                : "text-slate-500 hover:text-slate-800"
            }`}
          >
            <Smartphone className="w-3.5 h-3.5" />
            <span>Preview</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("analytics")}
            className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-lg text-[11px] font-bold transition-all cursor-pointer ${
              activeTab === "analytics"
                ? "bg-white text-[#0A192F] shadow-2xs"
                : "text-slate-500 hover:text-slate-800"
            }`}
          >
            <BarChart3 className="w-3.5 h-3.5" />
            <span>Stats</span>
          </button>
        </div>

        <div className="flex items-center gap-2 min-w-0">
          <span className="font-mono text-[11px] text-slate-500 truncate">
            /{slugPath}
          </span>
          <span
            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold border shrink-0 ${
              card.isActive !== false
                ? "bg-emerald-50 text-emerald-700 border-emerald-200/80"
                : "bg-rose-50 text-rose-700 border-rose-200/80"
            }`}
          >
            <span
              className={`w-1.5 h-1.5 rounded-full ${
                card.isActive !== false ? "bg-emerald-500" : "bg-rose-500"
              }`}
            />
            {card.isActive !== false ? "Active" : "Paused"}
          </span>
        </div>
      </div>

      {/* Body */}
      <div className="flex-1 min-h-0 overflow-y-auto bg-[#F8FAFC]">
        {activeTab === "analytics" ? (
          <div className="p-5 space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-2xs">
                <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                  NFC TAPS
                </p>
                <p className="text-2xl font-extrabold text-[#0F172A] mt-1 font-mono">
                  {(card.views || 0).toLocaleString()}
                </p>
              </div>
              <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-2xs">
                <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                  LINK CLICKS
                </p>
                <p className="text-2xl font-extrabold text-[#0F172A] mt-1 font-mono">
                  {totalClicks.toLocaleString()}
                </p>
              </div>
            </div>

            <div className="rounded-2xl border border-slate-200/80 bg-white divide-y divide-slate-100 overflow-hidden shadow-2xs">
              {resolvedChannels.map((ch) => {
                const clicks = ch.clicks || 0;
                const isReview = ch.kind === "review";
                return (
                  <div
                    key={ch.icon}
                    className="flex items-center justify-between gap-3 px-4 py-2.5 text-xs"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className="w-7 h-7 rounded-lg bg-[#0A192F] text-white flex items-center justify-center shrink-0">
                        {isReview ? (
                          <Star className="w-3.5 h-3.5 fill-amber-300 text-amber-300" />
                        ) : (
                          <SocialIcon type={ch.platform} className="w-3.5 h-3.5" />
                        )}
                      </span>
                      <span className="font-semibold text-[#0F172A] truncate">
                        {ch.title}
                      </span>
                    </div>
                    <span
                      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md font-mono text-[11px] font-semibold border shrink-0 ${
                        clicks > 0
                          ? "bg-sky-50 text-sky-700 border-sky-200/70"
                          : "bg-slate-100 text-slate-400 border-transparent"
                      }`}
                    >
                      <MousePointerClick className="w-3 h-3" />
                      {clicks}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        ) : (
          <div className="flex justify-center px-4 py-4">
            {/* Sleek iPhone Bezel */}
            <div className="w-[340px] max-w-full h-[590px] max-h-[67vh] rounded-[36px] bg-[#0B1220] p-[8px] shadow-[0_20px_50px_-15px_rgba(10,25,47,0.38)] ring-1 ring-black/10">
              <div className="w-full h-full rounded-[28px] overflow-hidden bg-[#0B2240] relative">
                {card.isActive === false ? (
                  <div className="w-full h-full flex flex-col items-center justify-center p-6 text-center bg-[#060C18] text-white">
                    <div className="w-14 h-14 rounded-2xl bg-rose-500/10 border border-rose-400/25 flex items-center justify-center mb-4">
                      <PauseCircle className="w-7 h-7 text-rose-400" />
                    </div>
                    <p className="text-sm font-bold tracking-tight">Card Paused</p>
                    <p className="text-[11px] text-slate-400 font-mono mt-1.5">
                      /{slugPath}
                    </p>
                  </div>
                ) : card.mode === "redirect" ? (
                  <div className="w-full h-full flex flex-col items-center justify-center p-6 text-center bg-[#06090F] text-white">
                    <div className="w-14 h-14 rounded-2xl bg-white/10 border border-white/15 flex items-center justify-center mb-4">
                      <ExternalLink className="w-6 h-6 text-white" />
                    </div>
                    <p className="text-[11px] font-bold uppercase tracking-widest text-slate-400 mb-2">
                      Custom Link Mode
                    </p>
                    <p className="text-xs font-mono text-sky-300 break-all bg-white/5 border border-white/10 rounded-xl px-3.5 py-2.5 w-full">
                      {card.redirectUrl || "No redirect URL set"}
                    </p>
                    {card.redirectUrl?.trim() && (
                      <a
                        href={card.redirectUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="mt-4 inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-white text-[#0A192F] text-xs font-bold hover:bg-slate-100 transition-colors"
                      >
                        <span>Visit Link</span>
                        <ExternalLink className="w-3.5 h-3.5" />
                      </a>
                    )}
                  </div>
                ) : (
                  <>
                    {!iframeLoaded && (
                      <div className="absolute inset-0 z-10 flex flex-col items-center justify-center bg-[#0B2240] text-white/75 gap-2.5">
                        <Loader2 className="w-5 h-5 animate-spin" />
                        <span className="text-[11px] font-medium tracking-wider uppercase text-white/60">
                          Loading Live Bio
                        </span>
                      </div>
                    )}
                    <iframe
                      key={slugPath}
                      src={`/${slugPath}?preview=1`}
                      title={`Card #${paddedSlot} Bio Preview`}
                      className="w-full h-full border-0 bg-[#0B2240]"
                      onLoad={() => setIframeLoaded(true)}
                    />
                  </>
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
