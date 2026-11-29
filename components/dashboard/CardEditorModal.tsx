"use client";

import React, { useState, useEffect, useMemo } from "react";
import {
  X,
  ExternalLink,
  Globe,
  MapPin,
  RotateCcw,
  Star,
  AlertCircle,
  Link2,
  MousePointerClick,
} from "lucide-react";
import { CardFormData } from "@/actions/card-actions";
import { CardModeType } from "@/models/Card";
import { SocialIcon } from "@/components/icons/SocialIcons";
import { normalizeRedirectUrl } from "@/lib/url-utils";
import {
  BIO_CHANNEL_DEFS,
  BioChannelKey,
  COMMON_COUNTRIES,
  extractDisplayHandle,
  resolveBioChannels,
} from "@/lib/bio-defaults";

interface CardEditorModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialData?: (CardFormData & { _id?: string; cardNumber?: number; slug?: string }) | null;
  onSave: (data: CardFormData, id?: string) => Promise<boolean | { success: boolean; error?: string }>;
  onLiveChange?: (data: CardFormData) => void;
}

interface EditableChannelState {
  _id?: string;
  icon: BioChannelKey;
  brand: "rre" | "ri" | "rw";
  kind: "review" | "social" | "website";
  platform: string;
  title: string;
  subtitle: string;
  url: string;
  isActive: boolean;
  clicks: number;
}

function normalizeChannelUrl(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return "";
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  return `https://${trimmed}`;
}

export default function CardEditorModal({
  isOpen,
  onClose,
  initialData,
  onSave,
  onLiveChange,
}: CardEditorModalProps) {
  const cardNumber =
    initialData?.cardNumber ||
    (initialData?.slug && /^\d+$/.test(initialData.slug)
      ? parseInt(initialData.slug, 10)
      : 1);
  const paddedSlot = cardNumber < 10 ? `0${cardNumber}` : `${cardNumber}`;

  const [mode, setMode] = useState<CardModeType>(initialData?.mode || "profile");
  const [redirectUrl, setRedirectUrl] = useState(initialData?.redirectUrl || "");
  const [country, setCountry] = useState(initialData?.country || "");
  const [slugVal, setSlugVal] = useState(() => {
    const raw = initialData?.slug;
    if (raw && (!/^\d+$/.test(raw) || initialData?.cardNumber === 2)) return raw;
    const chars = "abcdefghjkmnpqrstuvwxyz23456789";
    let token = "";
    for (let i = 0; i < 4; i++) {
      token += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    return `rw-${paddedSlot}-${token}`;
  });

  const [channels, setChannels] = useState<EditableChannelState[]>(() =>
    resolveBioChannels(initialData?.links).map((ch) => ({ ...ch }))
  );

  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");

  useEffect(() => {
    if (!isOpen) return;
    const num =
      initialData?.cardNumber ||
      (initialData?.slug && /^\d+$/.test(initialData.slug)
        ? parseInt(initialData.slug, 10)
        : 1);
    const pad = num < 10 ? `0${num}` : `${num}`;

    setMode(initialData?.mode || "profile");
    setRedirectUrl(initialData?.redirectUrl || "");
    setCountry(initialData?.country || "");
    setErrorMsg("");

    if (initialData?.slug && (!/^\d+$/.test(initialData.slug) || num === 2)) {
      setSlugVal(initialData.slug);
    } else {
      const chars = "abcdefghjkmnpqrstuvwxyz23456789";
      let token = "";
      for (let i = 0; i < 4; i++) {
        token += chars.charAt(Math.floor(Math.random() * chars.length));
      }
      setSlugVal(`rw-${pad}-${token}`);
    }

    setChannels(resolveBioChannels(initialData?.links).map((ch) => ({ ...ch })));
  }, [isOpen, initialData]);

  const buildLinksPayload = (list: EditableChannelState[]) =>
    list.map((ch) => {
      const def = BIO_CHANNEL_DEFS.find((d) => d.icon === ch.icon);
      const cleanUrl = normalizeChannelUrl(ch.url);
      const fallbackSub = def?.subtitle || ch.subtitle;
      return {
        ...(ch._id ? { _id: ch._id } : {}),
        title: ch.title,
        subtitle: extractDisplayHandle(cleanUrl, fallbackSub, ch.platform),
        url: cleanUrl,
        icon: ch.icon,
        isActive: ch.isActive,
        clicks: ch.clicks || 0,
      };
    });

  useEffect(() => {
    if (!isOpen || !onLiveChange) return;
    onLiveChange({
      name: `Card #${paddedSlot}`,
      country: country.trim(),
      jobTitle: "",
      department: "",
      headline: "",
      phone: "",
      email: "",
      cardNumber,
      slug: slugVal,
      mode,
      redirectUrl: mode === "redirect" ? redirectUrl.trim() : "",
      isActive: initialData?.isActive ?? true,
      links: buildLinksPayload(channels),
    });
  }, [isOpen, country, mode, redirectUrl, channels, slugVal, cardNumber, paddedSlot]);

  const rreChannels = useMemo(
    () => channels.filter((c) => c.brand === "rre"),
    [channels]
  );
  const riChannels = useMemo(
    () => channels.filter((c) => c.brand === "ri"),
    [channels]
  );
  const rwWebsite = useMemo(
    () => channels.find((c) => c.icon === "rw_website"),
    [channels]
  );

  if (!isOpen) return null;

  const updateChannelUrl = (icon: BioChannelKey, url: string) => {
    setChannels((prev) =>
      prev.map((ch) => (ch.icon === icon ? { ...ch, url } : ch))
    );
  };

  const toggleChannelActive = (icon: BioChannelKey) => {
    setChannels((prev) =>
      prev.map((ch) => (ch.icon === icon ? { ...ch, isActive: !ch.isActive } : ch))
    );
  };

  const handleResetDefaults = () => {
    setChannels((prev) =>
      BIO_CHANNEL_DEFS.map((def) => {
        const existing = prev.find((c) => c.icon === def.icon);
        return {
          _id: existing?._id,
          icon: def.icon,
          brand: def.brand,
          kind: def.kind,
          platform: def.platform,
          title: def.title,
          subtitle: def.subtitle,
          url: def.url,
          isActive: true,
          clicks: existing?.clicks || 0,
        };
      })
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg("");

    if (mode === "redirect" && !redirectUrl.trim()) {
      setErrorMsg("Enter a destination URL for Custom Link mode.");
      return;
    }

    setSaving(true);
    try {
      const payload: CardFormData = {
        name: `Card #${paddedSlot}`,
        country: country.trim(),
        jobTitle: "",
        department: "",
        headline: "",
        phone: "",
        email: "",
        cardNumber,
        slug: slugVal,
        mode,
        redirectUrl: mode === "redirect" ? normalizeRedirectUrl(redirectUrl) : "",
        isActive: initialData?.isActive ?? true,
        links: buildLinksPayload(channels),
      };

      const res = await onSave(payload, initialData?._id);
      if (typeof res === "object" && !res.success) {
        setErrorMsg(res.error || "Failed to save card configuration.");
        return;
      }
      if (res === false) {
        setErrorMsg("Failed to save card configuration.");
        return;
      }
      onClose();
    } catch (err: any) {
      setErrorMsg(err?.message || "Unexpected error while saving.");
    } finally {
      setSaving(false);
    }
  };

  const renderChannelRow = (ch: EditableChannelState) => {
    const isReview = ch.kind === "review";
    return (
      <div
        key={ch.icon}
        className={`rounded-xl border p-3 transition-colors ${
          ch.isActive
            ? "bg-white border-slate-200"
            : "bg-slate-50/70 border-slate-200/60 opacity-75"
        }`}
      >
        <div className="flex items-center justify-between gap-2 mb-2">
          <div className="flex items-center gap-2 min-w-0">
            <span className="w-7 h-7 rounded-lg bg-[#0A192F] text-white flex items-center justify-center shrink-0">
              {isReview ? (
                <Star className="w-3.5 h-3.5 fill-current" />
              ) : (
                <SocialIcon type={ch.platform} className="w-3.5 h-3.5" />
              )}
            </span>
            <div className="min-w-0">
              <p className="text-xs font-bold text-[#0F172A] truncate">
                {ch.title}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-sky-50 border border-sky-200/70 text-[11px] font-mono font-semibold text-sky-700">
              <MousePointerClick className="w-3 h-3" />
              {ch.clicks || 0}
            </span>

            <button
              type="button"
              onClick={() => toggleChannelActive(ch.icon)}
              aria-label={`Toggle ${ch.title}`}
              className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ${
                ch.isActive ? "bg-emerald-500" : "bg-slate-300"
              }`}
            >
              <span
                className={`pointer-events-none inline-block h-4 w-4 transform rounded-full bg-white shadow transition duration-200 ${
                  ch.isActive ? "translate-x-4" : "translate-x-0"
                }`}
              />
            </button>
          </div>
        </div>

        <input
          type="text"
          value={ch.url}
          onChange={(e) => updateChannelUrl(ch.icon, e.target.value)}
          placeholder="https://..."
          className="w-full px-3 py-2 rounded-lg bg-slate-50 border border-slate-200 text-xs font-mono text-[#0F172A] placeholder:text-slate-400 focus:outline-none focus:border-[#0A192F] focus:bg-white transition-all"
        />
      </div>
    );
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/55 backdrop-blur-sm">
      <div className="relative w-full max-w-2xl max-h-[90vh] flex flex-col rounded-2xl bg-white border border-slate-200 shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 bg-[#0A192F] text-white shrink-0">
          <div className="flex items-center gap-3">
            <span className="px-2.5 py-1 rounded-lg bg-white/10 border border-white/15 font-mono text-xs font-bold">
              Card #{paddedSlot}
            </span>
            <span className="font-mono text-xs text-slate-300">
              /{slugVal}
            </span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-300 hover:text-white hover:bg-white/10 transition-colors"
            aria-label="Close modal"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-6 space-y-6">
          {errorMsg && (
            <div className="flex items-center gap-2 p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs font-semibold text-rose-700">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          {/* Mode + Country (Dashboard Only) */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-2">
                CARD MODE
              </label>
              <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-slate-100 border border-slate-200">
                <button
                  type="button"
                  onClick={() => setMode("profile")}
                  className={`flex items-center justify-center gap-1.5 py-2 rounded-lg text-xs font-bold transition-all ${
                    mode === "profile"
                      ? "bg-[#0A192F] text-white shadow-sm"
                      : "text-slate-600 hover:text-[#0F172A]"
                  }`}
                >
                  <Globe className="w-3.5 h-3.5" />
                  Bio Profile
                </button>
                <button
                  type="button"
                  onClick={() => setMode("redirect")}
                  className={`flex items-center justify-center gap-1.5 py-2 rounded-lg text-xs font-bold transition-all ${
                    mode === "redirect"
                      ? "bg-[#0A192F] text-white shadow-sm"
                      : "text-slate-600 hover:text-[#0F172A]"
                  }`}
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  Custom Link
                </button>
              </div>
            </div>

            <div>
              <label
                htmlFor="card-country-input"
                className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-2"
              >
                <MapPin className="w-3.5 h-3.5" />
                COUNTRY (DASHBOARD ONLY)
              </label>
              <div className="relative">
                <input
                  id="card-country-input"
                  list="reach-world-countries"
                  type="text"
                  value={country}
                  onChange={(e) => setCountry(e.target.value)}
                  placeholder="Select or type country..."
                  className="w-full px-3.5 py-2.5 pr-8 rounded-xl bg-slate-50 border border-slate-200 text-xs font-semibold text-[#0F172A] placeholder:text-slate-400 focus:outline-none focus:border-[#0A192F] focus:bg-white transition-all"
                />
                {country && (
                  <button
                    type="button"
                    onClick={() => setCountry("")}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
                    aria-label="Clear country"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
              <datalist id="reach-world-countries">
                {COMMON_COUNTRIES.map((c) => (
                  <option key={c} value={c} />
                ))}
              </datalist>
            </div>
          </div>

          {mode === "redirect" ? (
            <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 space-y-3">
              <div className="flex items-center gap-2 text-xs font-bold text-[#0F172A] uppercase tracking-wider">
                <Link2 className="w-4 h-4 text-[#0A192F]" />
                DESTINATION URL
              </div>
              <input
                type="text"
                value={redirectUrl}
                onChange={(e) => setRedirectUrl(e.target.value)}
                placeholder="https://reachworld.com/..."
                className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-slate-200 text-xs font-mono text-[#0F172A] placeholder:text-slate-400 focus:outline-none focus:border-[#0A192F]"
              />
            </div>
          ) : (
            <div className="space-y-5">
              <div className="flex items-center justify-between border-b border-slate-200 pb-2.5">
                <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  BIO PAGE CHANNELS
                </span>
                <button
                  type="button"
                  onClick={handleResetDefaults}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-[11px] font-semibold text-slate-700 transition-colors"
                >
                  <RotateCcw className="w-3 h-3" />
                  Restore Defaults
                </button>
              </div>

              {/* Reach Real Estate */}
              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-extrabold uppercase tracking-wider text-[#0A192F]">
                    Reach Real Estate
                  </span>
                  <span className="text-[11px] font-mono text-slate-500">
                    {rreChannels.filter((c) => c.isActive).length}/{rreChannels.length} Active
                  </span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {rreChannels.map(renderChannelRow)}
                </div>
              </div>

              {/* Reach Immigration */}
              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-extrabold uppercase tracking-wider text-[#0A192F]">
                    Reach Immigration
                  </span>
                  <span className="text-[11px] font-mono text-slate-500">
                    {riChannels.filter((c) => c.isActive).length}/{riChannels.length} Active
                  </span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {riChannels.map(renderChannelRow)}
                </div>
              </div>

              {/* Reach World Website */}
              {rwWebsite && (
                <div className="space-y-2.5">
                  <span className="text-xs font-extrabold uppercase tracking-wider text-[#0A192F]">
                    Reach World Website
                  </span>
                  {renderChannelRow(rwWebsite)}
                </div>
              )}
            </div>
          )}

          {/* Footer Actions */}
          <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-200">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 rounded-xl border border-slate-200 bg-white text-xs font-bold text-slate-700 hover:bg-slate-50 transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2.5 rounded-xl bg-[#0A192F] hover:bg-[#112748] disabled:opacity-50 text-xs font-bold text-white shadow-sm transition-colors"
            >
              {saving ? "Saving..." : "Save Changes"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
