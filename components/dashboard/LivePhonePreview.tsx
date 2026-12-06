"use client";

import React, { useState, useMemo } from "react";
import {
  Check,
  Globe,
  ExternalLink,
  BarChart3,
  Smartphone,
  MousePointerClick,
  MapPin,
  Star,
  ArrowUpRight,
  Copy,
  PauseCircle,
} from "lucide-react";
import { LinkIconType, CardModeType } from "@/models/Card";
import { SocialIcon, ReachWorldLogo } from "@/components/icons/SocialIcons";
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
}

export function getLinkIcon(iconType: LinkIconType | string, className = "w-4 h-4") {
  return <SocialIcon type={iconType} className={className} />;
}

export default function LivePhonePreview({ card }: LivePhonePreviewProps) {
  const [copied, setCopied] = useState(false);
  const [activeTab, setActiveTab] = useState<"preview" | "analytics">("preview");

  const cardNumber = card.cardNumber || 1;
  const paddedSlot = cardNumber < 10 ? `0${cardNumber}` : `${cardNumber}`;
  const slugPath = card.slug || `${cardNumber}`;

  const resolvedChannels = useMemo(
    () => resolveBioChannels(card.links),
    [card.links]
  );

  const totalClicks = useMemo(
    () => resolvedChannels.reduce((acc, ch) => acc + (ch.clicks || 0), 0),
    [resolvedChannels]
  );

  const rreReview = resolvedChannels.find((c) => c.icon === "rre_review");
  const rreSocials = resolvedChannels.filter(
    (c) => c.brand === "rre" && c.kind === "social" && c.isActive
  );
  const riReview = resolvedChannels.find((c) => c.icon === "ri_review");
  const riSocials = resolvedChannels.filter(
    (c) => c.brand === "ri" && c.kind === "social" && c.isActive
  );
  const rwWebsite = resolvedChannels.find((c) => c.icon === "rw_website");

  const handleCopy = () => {
    const url =
      typeof window !== "undefined"
        ? `${window.location.origin}/${slugPath}`
        : `https://reachworld.com/${slugPath}`;
    navigator.clipboard.writeText(url);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="flex flex-col h-full">
      {/* Top Bar */}
      <div className="flex items-center justify-between gap-2 pb-3 mb-3 border-b border-slate-200">
        <div className="flex items-center gap-2 min-w-0">
          <span className="px-2 py-0.5 rounded-md bg-[#0A192F] text-white font-mono text-[11px] font-bold">
            Card #{paddedSlot}
          </span>
          {card.country || card.branch ? (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-slate-100 border border-slate-200 text-[11px] font-semibold text-slate-700 truncate">
              <MapPin className="w-3 h-3 text-slate-500 shrink-0" />
              {card.country && card.branch
                ? `${card.country} · ${card.branch}`
                : card.country || card.branch}
            </span>
          ) : (
            <span className="text-[11px] text-slate-400 font-medium">Unassigned</span>
          )}
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <div className="flex items-center p-0.5 rounded-lg bg-slate-100 border border-slate-200">
            <button
              type="button"
              onClick={() => setActiveTab("preview")}
              className={`inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-bold transition-colors ${
                activeTab === "preview"
                  ? "bg-white text-[#0A192F] shadow-sm"
                  : "text-slate-500 hover:text-slate-800"
              }`}
            >
              <Smartphone className="w-3 h-3" />
              Preview
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("analytics")}
              className={`inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-bold transition-colors ${
                activeTab === "analytics"
                  ? "bg-white text-[#0A192F] shadow-sm"
                  : "text-slate-500 hover:text-slate-800"
              }`}
            >
              <BarChart3 className="w-3 h-3" />
              Stats
            </button>
          </div>

          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-[11px] font-bold text-[#0F172A] transition-colors"
            title="Copy card link"
          >
            {copied ? (
              <>
                <Check className="w-3 h-3 text-emerald-600" />
                Copied
              </>
            ) : (
              <>
                <Copy className="w-3 h-3" />
                /{slugPath}
              </>
            )}
          </button>
        </div>
      </div>

      {activeTab === "analytics" ? (
        <div className="flex-1 overflow-y-auto space-y-3">
          <div className="grid grid-cols-2 gap-2.5">
            <div className="rounded-xl border border-slate-200 bg-white p-3">
              <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                NFC TAPS
              </p>
              <p className="text-xl font-extrabold text-[#0F172A] mt-0.5">
                {(card.views || 0).toLocaleString()}
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-3">
              <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                LINK CLICKS
              </p>
              <p className="text-xl font-extrabold text-[#0F172A] mt-0.5">
                {totalClicks.toLocaleString()}
              </p>
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white divide-y divide-slate-100">
            {resolvedChannels.map((ch) => (
              <div
                key={ch.icon}
                className="flex items-center justify-between px-3 py-2 text-xs"
              >
                <div className="flex items-center gap-2 min-w-0">
                  <span className="w-6 h-6 rounded-md bg-slate-100 text-[#0A192F] flex items-center justify-center shrink-0">
                    <SocialIcon type={ch.platform} className="w-3.5 h-3.5" />
                  </span>
                  <span className="font-semibold text-[#0F172A] truncate">
                    {ch.title}
                  </span>
                </div>
                <span className="inline-flex items-center gap-1 font-mono font-bold text-sky-700 bg-sky-50 px-2 py-0.5 rounded-md border border-sky-200/70 shrink-0">
                  <MousePointerClick className="w-3 h-3" />
                  {ch.clicks || 0}
                </span>
              </div>
            ))}
          </div>
        </div>
      ) : (
        <div className="flex-1 flex justify-center overflow-y-auto py-1">
          {/* Phone Frame */}
          <div className="w-full max-w-[310px] rounded-[28px] border-[6px] border-[#0A192F] bg-[#F5F4F0] shadow-xl overflow-hidden flex flex-col">
            {card.isActive === false ? (
              <div className="flex-1 min-h-[430px] flex flex-col items-center justify-center p-6 text-center bg-slate-900 text-white">
                <PauseCircle className="w-10 h-10 text-rose-400 mb-3" />
                <p className="text-sm font-bold">Card Paused</p>
                <p className="text-[11px] text-slate-400 font-mono mt-1">
                  /{slugPath}
                </p>
              </div>
            ) : card.mode === "redirect" ? (
              <div className="flex-1 min-h-[430px] flex flex-col items-center justify-center p-6 text-center bg-[#06090F] text-white">
                <div className="w-14 h-14 rounded-2xl bg-white/10 border border-white/15 flex items-center justify-center mb-4">
                  <ExternalLink className="w-6 h-6 text-white" />
                </div>
                <p className="text-xs font-bold uppercase tracking-widest text-slate-400 mb-1">
                  Custom Link Mode
                </p>
                <p className="text-xs font-mono text-sky-300 break-all bg-white/5 border border-white/10 rounded-xl px-3 py-2 w-full">
                  {card.redirectUrl || "No redirect URL set"}
                </p>
              </div>
            ) : (
              <div className="flex-1 overflow-y-auto bg-[#F5F4F0] text-[#0A192F]">
                {/* Dark Navy Hero (Synced with BioCardView) */}
                <div className="relative bg-[#0A192F] text-white px-5 py-7 text-center">
                  <span
                    dir="ltr"
                    className="absolute top-2.5 left-3 inline-flex items-center gap-0.5 px-2 py-0.5 rounded-full border border-white/15 bg-white/5 text-[9px] font-semibold tracking-wider text-white/65 select-none"
                  >
                    <span className="opacity-55">#</span>
                    {paddedSlot}
                  </span>
                  <div className="flex items-center justify-center gap-2 mb-2">
                    <ReachWorldLogo className="w-5 h-5 text-white" />
                    <span className="text-xs font-bold tracking-[0.22em] uppercase">
                      REACH WORLD
                    </span>
                  </div>
                  <p className="text-[10px] tracking-[0.18em] uppercase text-slate-300">
                    Share Your Experience
                  </p>
                </div>

                {/* Brand Cards */}
                <div className="p-3.5 space-y-3">
                  {/* Reach Real Estate */}
                  {(rreReview?.isActive || rreSocials.length > 0) && (
                    <div className="rounded-2xl bg-white border border-black/10 p-3.5 shadow-sm space-y-2.5">
                      <div className="flex items-center justify-between">
                        <div>
                          <p className="text-xs font-extrabold text-[#0A192F]">
                            Reach Real Estate
                          </p>
                          <p className="text-[10px] text-slate-500">
                            Luxury Property & Investment
                          </p>
                        </div>
                      </div>

                      {rreReview?.isActive && (
                        <div className="flex items-center justify-between px-3 py-2 rounded-xl bg-[#0A192F] text-white text-[11px] font-bold">
                          <span className="inline-flex items-center gap-1.5">
                            <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
                            Review on Google
                          </span>
                          <ArrowUpRight className="w-3.5 h-3.5 opacity-80" />
                        </div>
                      )}

                      {rreSocials.length > 0 && (
                        <div className="flex flex-wrap gap-1.5 pt-0.5">
                          {rreSocials.map((s) => (
                            <span
                              key={s.icon}
                              title={s.title}
                              className="w-7 h-7 rounded-lg bg-slate-100 border border-slate-200/80 text-[#0A192F] flex items-center justify-center"
                            >
                              <SocialIcon type={s.platform} className="w-3.5 h-3.5" />
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                  )}

                  {/* Reach Immigration */}
                  {(riReview?.isActive || riSocials.length > 0) && (
                    <div className="rounded-2xl bg-white border border-black/10 p-3.5 shadow-sm space-y-2.5">
                      <div>
                        <p className="text-xs font-extrabold text-[#0A192F]">
                          Reach Immigration
                        </p>
                        <p className="text-[10px] text-slate-500">
                          Citizenship & Residency Advisory
                        </p>
                      </div>

                      {riReview?.isActive && (
                        <div className="flex items-center justify-between px-3 py-2 rounded-xl bg-[#0A192F] text-white text-[11px] font-bold">
                          <span className="inline-flex items-center gap-1.5">
                            <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
                            Review on Google
                          </span>
                          <ArrowUpRight className="w-3.5 h-3.5 opacity-80" />
                        </div>
                      )}

                      {riSocials.length > 0 && (
                        <div className="flex flex-wrap gap-1.5 pt-0.5">
                          {riSocials.map((s) => (
                            <span
                              key={s.icon}
                              title={s.title}
                              className="w-7 h-7 rounded-lg bg-slate-100 border border-slate-200/80 text-[#0A192F] flex items-center justify-center"
                            >
                              <SocialIcon type={s.platform} className="w-3.5 h-3.5" />
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                  )}

                  {/* Footer Website */}
                  {rwWebsite?.isActive && (
                    <div className="pt-1 pb-2 text-center">
                      <span className="inline-flex items-center gap-1 text-[10px] font-bold text-[#0A192F]/80">
                        <Globe className="w-3 h-3" />
                        {rwWebsite.subtitle || "www.reachworld.com"}
                      </span>
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
