"use client";

import React, { useState, useEffect, useMemo } from "react";
import { X, ExternalLink, Check, ChevronDown } from "lucide-react";
import { CardFormData } from "@/actions/card-actions";
import { CardModeType } from "@/models/Card";
import { normalizeRedirectUrl } from "@/lib/url-utils";
import {
  BIO_CHANNEL_DEFS,
  BioBrandType,
  BioChannelKey,
  CountryReviewSettings,
  DEFAULT_COUNTRY_REVIEWS,
  SUPPORTED_COUNTRIES,
  SupportedCountry,
  extractDisplayHandle,
  resolveBioChannels,
} from "@/lib/bio-defaults";

interface CardEditorModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialData?: (CardFormData & { _id?: string; cardNumber?: number; slug?: string }) | null;
  onSave: (data: CardFormData, id?: string) => Promise<boolean | { success: boolean; error?: string }>;
  onLiveChange?: (data: CardFormData) => void;
  countryReviews?: CountryReviewSettings;
  onSaveCountryReviews?: (settings: CountryReviewSettings) => Promise<boolean>;
}

interface EditableChannelState {
  _id?: string;
  icon: BioChannelKey;
  brand: BioBrandType;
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

function getPlatformName(platform: string): string {
  switch (platform) {
    case "facebook":
      return "Facebook";
    case "instagram":
      return "Instagram";
    case "x":
      return "X";
    case "youtube":
      return "YouTube";
    case "linkedin":
      return "LinkedIn";
    case "website":
      return "Website";
    default:
      return platform;
  }
}

function formatCompactUrl(url: string): string {
  const clean = (url || "").trim();
  if (!clean) return "Not set";
  try {
    const parsed = new URL(clean.startsWith("http") ? clean : `https://${clean}`);
    const path = parsed.pathname === "/" ? "" : parsed.pathname;
    const text = `${parsed.host}${path}`;
    return text.length > 34 ? `${text.slice(0, 32)}…` : text;
  } catch {
    return clean.length > 34 ? `${clean.slice(0, 32)}…` : clean;
  }
}

export default function CardEditorModal({
  isOpen,
  onClose,
  initialData,
  onSave,
  onLiveChange,
  countryReviews,
  onSaveCountryReviews,
}: CardEditorModalProps) {
  const cardNumber =
    initialData?.cardNumber ||
    (initialData?.slug && /^\d+$/.test(initialData.slug)
      ? parseInt(initialData.slug, 10)
      : 1);
  const paddedSlot = cardNumber < 10 ? `0${cardNumber}` : `${cardNumber}`;
  const isCardActive = initialData?.isActive !== false;

  const [mode, setMode] = useState<CardModeType>(initialData?.mode || "profile");
  const [redirectUrl, setRedirectUrl] = useState(initialData?.redirectUrl || "");
  const [country, setCountry] = useState<SupportedCountry>(() =>
    initialData?.country?.trim().toLowerCase() === "egypt" ? "Egypt" : "Jordan"
  );

  const [draftReviews, setDraftReviews] = useState<CountryReviewSettings>(
    () => countryReviews || DEFAULT_COUNTRY_REVIEWS
  );
  const [reviewsDirty, setReviewsDirty] = useState(false);
  const [editingReviews, setEditingReviews] = useState(false);

  const [socialOpen, setSocialOpen] = useState(false);
  const [activeSocialTab, setActiveSocialTab] = useState<BioBrandType>("rre");
  const [channelsDirty, setChannelsDirty] = useState(false);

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
    resolveBioChannels(
      initialData?.links,
      initialData?.country,
      countryReviews || DEFAULT_COUNTRY_REVIEWS
    ).map((ch) => ({ ...ch }))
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
    const initCountry: SupportedCountry =
      initialData?.country?.trim().toLowerCase() === "egypt" ? "Egypt" : "Jordan";
    const baseReviews = countryReviews || DEFAULT_COUNTRY_REVIEWS;

    setMode(initialData?.mode || "profile");
    setRedirectUrl(initialData?.redirectUrl || "");
    setCountry(initCountry);
    setDraftReviews({
      Jordan: { ...baseReviews.Jordan },
      Egypt: { ...baseReviews.Egypt },
    });
    setReviewsDirty(false);
    setEditingReviews(
      !baseReviews[initCountry]?.rreReview?.trim() ||
        !baseReviews[initCountry]?.riReview?.trim()
    );
    setSocialOpen(false);
    setActiveSocialTab("rre");
    setChannelsDirty(false);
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

    setChannels(
      resolveBioChannels(initialData?.links, initCountry, baseReviews).map((ch) => ({
        ...ch,
      }))
    );
  }, [isOpen, initialData, countryReviews]);

  const activeCountry: SupportedCountry = country === "Egypt" ? "Egypt" : "Jordan";
  const currentCountryReviews = draftReviews[activeCountry];

  const handleSelectCountry = (nextCountry: SupportedCountry) => {
    setCountry(nextCountry);
    const rev = draftReviews[nextCountry];
    setEditingReviews(!rev?.rreReview?.trim() || !rev?.riReview?.trim());
  };

  const buildLinksPayload = (list: EditableChannelState[]) =>
    list.map((ch) => {
      const def = BIO_CHANNEL_DEFS.find((d) => d.icon === ch.icon);
      const rawUrl =
        ch.icon === "rre_review"
          ? currentCountryReviews.rreReview
          : ch.icon === "ri_review"
          ? currentCountryReviews.riReview
          : ch.url;
      const cleanUrl = normalizeChannelUrl(rawUrl);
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
      country: activeCountry,
      jobTitle: "",
      department: "",
      headline: "",
      location: "",
      phone: "",
      email: "",
      cardNumber,
      slug: slugVal,
      mode,
      redirectUrl: mode === "redirect" ? redirectUrl.trim() : "",
      isActive: isCardActive,
      links: buildLinksPayload(channels),
    });
  }, [
    isOpen,
    activeCountry,
    mode,
    redirectUrl,
    channels,
    draftReviews,
    slugVal,
    cardNumber,
    paddedSlot,
    isCardActive,
  ]);

  const visibleSocialChannels = useMemo(
    () =>
      channels.filter(
        (c) => c.brand === activeSocialTab && c.kind !== "review"
      ),
    [channels, activeSocialTab]
  );

  if (!isOpen) return null;

  const updateChannelUrl = (icon: BioChannelKey, url: string) => {
    setChannelsDirty(true);
    setChannels((prev) =>
      prev.map((ch) => (ch.icon === icon ? { ...ch, url } : ch))
    );
  };

  const toggleChannelActive = (icon: BioChannelKey) => {
    setChannelsDirty(true);
    setChannels((prev) =>
      prev.map((ch) => (ch.icon === icon ? { ...ch, isActive: !ch.isActive } : ch))
    );
  };

  const updateCountryReviewUrl = (field: "rreReview" | "riReview", val: string) => {
    setReviewsDirty(true);
    setDraftReviews((prev) => ({
      ...prev,
      [activeCountry]: {
        ...prev[activeCountry],
        [field]: val,
      },
    }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg("");

    if (mode === "redirect" && !redirectUrl.trim()) {
      setErrorMsg("Enter a destination URL.");
      return;
    }

    setSaving(true);
    try {
      if (reviewsDirty && onSaveCountryReviews) {
        const cleanSettings: CountryReviewSettings = {
          Jordan: {
            rreReview: normalizeChannelUrl(draftReviews.Jordan.rreReview),
            riReview: normalizeChannelUrl(draftReviews.Jordan.riReview),
          },
          Egypt: {
            rreReview: normalizeChannelUrl(draftReviews.Egypt.rreReview),
            riReview: normalizeChannelUrl(draftReviews.Egypt.riReview),
          },
        };
        const savedReviews = await onSaveCountryReviews(cleanSettings);
        if (!savedReviews) {
          setErrorMsg("Failed to save Google Maps links.");
          return;
        }
      }

      const hasSavedLinks = Boolean(initialData?.links && initialData.links.length > 0);
      const payload: CardFormData = {
        name: `Card #${paddedSlot}`,
        country: activeCountry,
        jobTitle: "",
        department: "",
        headline: "",
        location: "",
        phone: "",
        email: "",
        cardNumber,
        slug: slugVal,
        mode,
        redirectUrl: mode === "redirect" ? normalizeRedirectUrl(redirectUrl) : "",
        isActive: isCardActive,
        ...(channelsDirty || hasSavedLinks ? { links: buildLinksPayload(channels) } : {}),
      };

      const res = await onSave(payload, initialData?._id);
      if (typeof res === "object" && !res.success) {
        setErrorMsg(res.error || "Failed to save.");
        return;
      }
      if (res === false) {
        setErrorMsg("Failed to save.");
        return;
      }
      onClose();
    } catch (err: any) {
      setErrorMsg(err?.message || "Unexpected error.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/45 backdrop-blur-[2px]"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="relative w-full max-w-[440px] max-h-[86vh] flex flex-col rounded-2xl bg-white border border-neutral-200 shadow-[0_20px_50px_-12px_rgba(0,0,0,0.22)] overflow-hidden">
        {/* Header */}
        <div className="shrink-0 px-6 py-4 border-b border-neutral-100 flex items-center justify-between">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="text-sm font-semibold text-neutral-950 tracking-tight">
              Card #{paddedSlot}
            </span>
            <span className="text-xs font-mono text-neutral-400 truncate">
              /{slugVal}
            </span>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="w-7 h-7 rounded-lg text-neutral-400 hover:text-neutral-950 hover:bg-neutral-100 flex items-center justify-center transition-colors cursor-pointer"
            aria-label="Close"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex-1 min-h-0 flex flex-col">
          {/* Body */}
          <div className="flex-1 overflow-y-auto px-6 py-5 space-y-5">
            {errorMsg && (
              <div className="text-xs text-neutral-900 bg-neutral-100 border border-neutral-300 rounded-xl px-3.5 py-2.5 font-medium">
                {errorMsg}
              </div>
            )}

            {/* Mode Segmented Control */}
            <div className="space-y-2">
              <label className="block text-[11px] font-medium text-neutral-500">
                Mode
              </label>
              <div className="p-1 rounded-xl bg-neutral-100 grid grid-cols-2 gap-1">
                <button
                  type="button"
                  onClick={() => setMode("profile")}
                  className={`h-8 rounded-lg text-xs transition-all cursor-pointer ${
                    mode === "profile"
                      ? "bg-white text-neutral-950 shadow-[0_1px_2px_rgba(0,0,0,0.08)] font-semibold"
                      : "text-neutral-500 hover:text-neutral-900 font-medium"
                  }`}
                >
                  Bio
                </button>
                <button
                  type="button"
                  onClick={() => setMode("redirect")}
                  className={`h-8 rounded-lg text-xs transition-all cursor-pointer ${
                    mode === "redirect"
                      ? "bg-white text-neutral-950 shadow-[0_1px_2px_rgba(0,0,0,0.08)] font-semibold"
                      : "text-neutral-500 hover:text-neutral-900 font-medium"
                  }`}
                >
                  Redirect
                </button>
              </div>
            </div>

            {mode === "redirect" ? (
              <div className="space-y-2">
                <label className="block text-[11px] font-medium text-neutral-500">
                  Destination
                </label>
                <div className="relative flex items-center">
                  <input
                    type="text"
                    value={redirectUrl}
                    onChange={(e) => setRedirectUrl(e.target.value)}
                    placeholder="https://www.reachworld.com"
                    className={`w-full h-10 px-3.5 rounded-xl bg-white border border-neutral-200 focus:border-neutral-950 focus:outline-none text-xs font-mono text-neutral-950 placeholder:text-neutral-400 transition-colors ${
                      redirectUrl.trim() ? "pr-10" : ""
                    }`}
                  />
                  {redirectUrl.trim() && (
                    <a
                      href={normalizeChannelUrl(redirectUrl)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="absolute right-2.5 p-1 rounded-lg text-neutral-400 hover:text-neutral-950 transition-colors"
                      title="Open"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  )}
                </div>
              </div>
            ) : (
              <>
                {/* Country Selection: Jordan & Egypt Only */}
                <div className="space-y-2">
                  <label className="block text-[11px] font-medium text-neutral-500">
                    Country
                  </label>
                  <div className="grid grid-cols-2 gap-2.5">
                    {SUPPORTED_COUNTRIES.map((item) => {
                      const selected = activeCountry === item;
                      return (
                        <button
                          key={item}
                          type="button"
                          onClick={() => handleSelectCountry(item)}
                          className={`h-10 px-3.5 rounded-xl border text-xs font-medium flex items-center justify-between transition-all cursor-pointer ${
                            selected
                              ? "bg-neutral-950 text-white border-neutral-950"
                              : "bg-white text-neutral-700 border-neutral-200 hover:border-neutral-400 hover:text-neutral-950"
                          }`}
                        >
                          <span>{item}</span>
                          {selected && <Check className="w-3.5 h-3.5 shrink-0" />}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Unified Google Maps Review Links for Selected Country */}
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-medium text-neutral-500">
                      Google Maps · {activeCountry}
                    </span>
                    <button
                      type="button"
                      onClick={() => setEditingReviews((v) => !v)}
                      className="text-[11px] font-medium text-neutral-900 hover:underline underline-offset-2 cursor-pointer"
                    >
                      {editingReviews ? "Done" : "Edit"}
                    </button>
                  </div>

                  {editingReviews ? (
                    <div className="space-y-3 rounded-xl border border-neutral-200 p-3.5">
                      <div className="space-y-1.5">
                        <label className="block text-[11px] font-medium text-neutral-600">
                          Reach Real Estate
                        </label>
                        <input
                          type="text"
                          value={currentCountryReviews.rreReview}
                          onChange={(e) => updateCountryReviewUrl("rreReview", e.target.value)}
                          placeholder="https://g.page/r/..."
                          className="w-full h-9 px-3 rounded-xl bg-white border border-neutral-200 focus:border-neutral-950 focus:outline-none text-xs font-mono text-neutral-950 placeholder:text-neutral-400 transition-colors"
                        />
                      </div>

                      <div className="space-y-1.5">
                        <label className="block text-[11px] font-medium text-neutral-600">
                          Reach Immigration
                        </label>
                        <input
                          type="text"
                          value={currentCountryReviews.riReview}
                          onChange={(e) => updateCountryReviewUrl("riReview", e.target.value)}
                          placeholder="https://g.page/r/..."
                          className="w-full h-9 px-3 rounded-xl bg-white border border-neutral-200 focus:border-neutral-950 focus:outline-none text-xs font-mono text-neutral-950 placeholder:text-neutral-400 transition-colors"
                        />
                      </div>
                    </div>
                  ) : (
                    <div className="rounded-xl border border-neutral-200 divide-y divide-neutral-100">
                      <div className="px-3.5 py-2.5 flex items-center justify-between gap-3">
                        <span className="text-xs font-medium text-neutral-900 shrink-0">
                          Reach Real Estate
                        </span>
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="text-[11px] font-mono text-neutral-400 truncate">
                            {formatCompactUrl(currentCountryReviews.rreReview)}
                          </span>
                          {currentCountryReviews.rreReview.trim() && (
                            <a
                              href={normalizeChannelUrl(currentCountryReviews.rreReview)}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="text-neutral-400 hover:text-neutral-950 shrink-0"
                              title="Open"
                            >
                              <ExternalLink className="w-3 h-3" />
                            </a>
                          )}
                        </div>
                      </div>

                      <div className="px-3.5 py-2.5 flex items-center justify-between gap-3">
                        <span className="text-xs font-medium text-neutral-900 shrink-0">
                          Reach Immigration
                        </span>
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="text-[11px] font-mono text-neutral-400 truncate">
                            {formatCompactUrl(currentCountryReviews.riReview)}
                          </span>
                          {currentCountryReviews.riReview.trim() && (
                            <a
                              href={normalizeChannelUrl(currentCountryReviews.riReview)}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="text-neutral-400 hover:text-neutral-950 shrink-0"
                              title="Open"
                            >
                              <ExternalLink className="w-3 h-3" />
                            </a>
                          )}
                        </div>
                      </div>
                    </div>
                  )}
                </div>

                {/* Collapsed Disclosure: Social links */}
                <div className="pt-2 border-t border-neutral-100">
                  <button
                    type="button"
                    onClick={() => setSocialOpen((v) => !v)}
                    className="w-full flex items-center justify-between py-1 text-xs font-medium text-neutral-500 hover:text-neutral-950 transition-colors cursor-pointer"
                  >
                    <span>Social links</span>
                    <ChevronDown
                      className={`w-4 h-4 transition-transform duration-150 ${
                        socialOpen ? "rotate-180 text-neutral-950" : ""
                      }`}
                    />
                  </button>

                  {socialOpen && (
                    <div className="mt-3 space-y-3">
                      {/* Minimal Monochrome Underline Tabs */}
                      <div className="flex items-center gap-5 border-b border-neutral-200">
                        {(
                          [
                            { key: "rre", label: "Real Estate" },
                            { key: "ri", label: "Immigration" },
                            { key: "rw", label: "Website" },
                          ] as const
                        ).map((t) => {
                          const active = activeSocialTab === t.key;
                          return (
                            <button
                              key={t.key}
                              type="button"
                              onClick={() => setActiveSocialTab(t.key)}
                              className={`pb-2 text-xs transition-colors cursor-pointer border-b-2 -mb-px ${
                                active
                                  ? "border-neutral-950 text-neutral-950 font-semibold"
                                  : "border-transparent text-neutral-400 hover:text-neutral-800 font-medium"
                              }`}
                            >
                              {t.label}
                            </button>
                          );
                        })}
                      </div>

                      {/* Clean Single-Column Channel List */}
                      <div className="divide-y divide-neutral-100 rounded-xl border border-neutral-200">
                        {visibleSocialChannels.map((ch) => (
                          <div key={ch.icon} className="px-3.5 py-2.5 space-y-2">
                            <div className="flex items-center justify-between gap-3">
                              <span
                                className={`text-xs font-medium ${
                                  ch.isActive ? "text-neutral-900" : "text-neutral-400"
                                }`}
                              >
                                {getPlatformName(ch.platform)}
                              </span>

                              <button
                                type="button"
                                onClick={() => toggleChannelActive(ch.icon)}
                                aria-label={`Toggle ${ch.platform}`}
                                className={`relative inline-flex h-4.5 w-8 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-150 ${
                                  ch.isActive ? "bg-neutral-900" : "bg-neutral-200"
                                }`}
                              >
                                <span
                                  className={`pointer-events-none inline-block h-3.5 w-3.5 transform rounded-full bg-white shadow-2xs transition duration-150 ${
                                    ch.isActive ? "translate-x-3.5" : "translate-x-0"
                                  }`}
                                />
                              </button>
                            </div>

                            {ch.isActive && (
                              <input
                                type="text"
                                value={ch.url}
                                onChange={(e) => updateChannelUrl(ch.icon, e.target.value)}
                                placeholder="https://..."
                                className="w-full h-8 px-2.5 rounded-lg bg-neutral-50 focus:bg-white border border-neutral-200 focus:border-neutral-950 focus:outline-none text-[11px] font-mono text-neutral-900 placeholder:text-neutral-400 transition-colors"
                              />
                            )}
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              </>
            )}
          </div>

          {/* Footer */}
          <div className="shrink-0 px-6 py-4 border-t border-neutral-100 bg-white flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="h-9 px-4 rounded-xl text-xs font-medium text-neutral-600 hover:text-neutral-950 hover:bg-neutral-100 transition-colors cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="h-9 px-5 rounded-xl bg-neutral-950 hover:bg-neutral-800 disabled:opacity-50 text-xs font-medium text-white transition-colors cursor-pointer"
            >
              {saving ? "Saving..." : "Save"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
