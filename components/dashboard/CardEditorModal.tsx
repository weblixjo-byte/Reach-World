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

function getPlatformShortLabel(kind: EditableChannelState["kind"], platform: string): string {
  if (kind === "review") return "Google Review";
  switch (platform) {
    case "facebook":
      return "Facebook";
    case "instagram":
      return "Instagram";
    case "x":
      return "X (Twitter)";
    case "youtube":
      return "YouTube";
    case "linkedin":
      return "LinkedIn";
    case "website":
      return "Official Website";
    default:
      return platform;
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
  const [countryDirty, setCountryDirty] = useState(false);

  const [draftReviews, setDraftReviews] = useState<CountryReviewSettings>(
    () => countryReviews || DEFAULT_COUNTRY_REVIEWS
  );
  const [reviewsDirty, setReviewsDirty] = useState(false);

  const [activeBrandTab, setActiveBrandTab] = useState<BioBrandType>("rre");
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
    setCountryDirty(false);
    setDraftReviews({
      Jordan: { ...baseReviews.Jordan },
      Egypt: { ...baseReviews.Egypt },
    });
    setReviewsDirty(false);
    setActiveBrandTab("rre");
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

  const rreChannels = useMemo(() => channels.filter((c) => c.brand === "rre"), [channels]);
  const riChannels = useMemo(() => channels.filter((c) => c.brand === "ri"), [channels]);
  const rwChannels = useMemo(() => channels.filter((c) => c.brand === "rw"), [channels]);

  const visibleChannels = useMemo(() => {
    if (activeBrandTab === "rre") return rreChannels;
    if (activeBrandTab === "ri") return riChannels;
    return rwChannels;
  }, [activeBrandTab, rreChannels, riChannels, rwChannels]);

  if (!isOpen) return null;

  const updateChannelUrl = (icon: BioChannelKey, url: string) => {
    if (icon === "rre_review") {
      setReviewsDirty(true);
      setDraftReviews((prev) => ({
        ...prev,
        [activeCountry]: { ...prev[activeCountry], rreReview: url },
      }));
      return;
    }
    if (icon === "ri_review") {
      setReviewsDirty(true);
      setDraftReviews((prev) => ({
        ...prev,
        [activeCountry]: { ...prev[activeCountry], riReview: url },
      }));
      return;
    }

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

  const handleResetDefaults = () => {
    setChannelsDirty(true);
    if (activeCountry === "Jordan") {
      setReviewsDirty(true);
      setDraftReviews((prev) => ({
        ...prev,
        Jordan: { ...DEFAULT_COUNTRY_REVIEWS.Jordan },
      }));
    }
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
          setErrorMsg("Failed to save unified Google Maps review links.");
          return;
        }
      }

      const hasSavedLinks = Boolean(initialData?.links && initialData.links.length > 0);
      const effectiveCountry =
        mode === "profile" || countryDirty
          ? activeCountry
          : initialData?.country || "";

      const payload: CardFormData = {
        name: `Card #${paddedSlot}`,
        country: effectiveCountry,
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

  const brandTabs: {
    key: BioBrandType;
    label: string;
    dotColor: string;
    activeCount: number;
    totalCount: number;
  }[] = [
    {
      key: "rre",
      label: "Reach Real Estate",
      dotColor: "#DCC263",
      activeCount: rreChannels.filter((c) => c.isActive).length,
      totalCount: rreChannels.length,
    },
    {
      key: "ri",
      label: "Reach Immigration",
      dotColor: "#6F1D46",
      activeCount: riChannels.filter((c) => c.isActive).length,
      totalCount: riChannels.length,
    },
    {
      key: "rw",
      label: "Website",
      dotColor: "#0A192F",
      activeCount: rwChannels.filter((c) => c.isActive).length,
      totalCount: rwChannels.length,
    },
  ];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/55 backdrop-blur-sm"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="relative w-full max-w-[660px] max-h-[88vh] flex flex-col rounded-2xl bg-white border border-slate-200/90 shadow-[0_24px_60px_-15px_rgba(10,25,47,0.28)] overflow-hidden">
        {/* Header */}
        <div className="shrink-0 bg-white border-b border-slate-200/80 px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="px-2.5 py-1 rounded-lg bg-[#0A192F] text-white font-mono text-xs font-bold shrink-0">
              Card #{paddedSlot}
            </span>
            <span className="font-mono text-xs text-slate-500 truncate">
              /{slugVal}
            </span>
            <span
              className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[11px] font-semibold border shrink-0 ${
                isCardActive
                  ? "bg-emerald-50 text-emerald-700 border-emerald-200/80"
                  : "bg-rose-50 text-rose-700 border-rose-200/80"
              }`}
            >
              <span
                className={`w-1.5 h-1.5 rounded-full ${
                  isCardActive ? "bg-emerald-500" : "bg-rose-500"
                }`}
              />
              {isCardActive ? "Active" : "Paused"}
            </span>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-lg text-slate-400 hover:text-slate-800 hover:bg-slate-100 flex items-center justify-center transition-colors cursor-pointer"
            aria-label="Close modal"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Form Wrapping Body + Sticky Footer */}
        <form onSubmit={handleSubmit} className="flex-1 min-h-0 flex flex-col">
          {/* Scrollable Body */}
          <div className="flex-1 overflow-y-auto px-6 py-5 space-y-5 bg-[#F8FAFC]">
            {errorMsg && (
              <div className="flex items-center gap-2 p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs font-semibold text-rose-700">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{errorMsg}</span>
              </div>
            )}

            {/* Core Settings Card */}
            <div className="rounded-2xl bg-white border border-slate-200/80 p-4 grid grid-cols-1 sm:grid-cols-2 gap-4">
              {/* Mode Switcher */}
              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-2">
                  MODE
                </label>
                <div className="h-10 p-1 rounded-xl bg-slate-100/90 border border-slate-200/80 grid grid-cols-2 gap-1">
                  <button
                    type="button"
                    onClick={() => setMode("profile")}
                    className={`flex items-center justify-center gap-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                      mode === "profile"
                        ? "bg-[#0A192F] text-white shadow-xs"
                        : "text-slate-600 hover:text-[#0F172A]"
                    }`}
                  >
                    <Globe className="w-3.5 h-3.5" />
                    Bio Profile
                  </button>
                  <button
                    type="button"
                    onClick={() => setMode("redirect")}
                    className={`flex items-center justify-center gap-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                      mode === "redirect"
                        ? "bg-[#0A192F] text-white shadow-xs"
                        : "text-slate-600 hover:text-[#0F172A]"
                    }`}
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    Custom Link
                  </button>
                </div>
              </div>

              {/* Country Segmented Selector: Jordan / Egypt Only */}
              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-2">
                  COUNTRY
                </label>
                <div className="h-10 p-1 rounded-xl bg-slate-100/90 border border-slate-200/80 grid grid-cols-2 gap-1">
                  {SUPPORTED_COUNTRIES.map((item) => {
                    const selected = activeCountry === item;
                    return (
                      <button
                        key={item}
                        type="button"
                        onClick={() => {
                          setCountry(item);
                          setCountryDirty(true);
                        }}
                        className={`flex items-center justify-center gap-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                          selected
                            ? "bg-[#0A192F] text-white shadow-xs"
                            : "text-slate-600 hover:text-[#0F172A]"
                        }`}
                      >
                        {selected && <MapPin className="w-3.5 h-3.5" />}
                        <span>{item}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {mode === "redirect" ? (
              <div className="rounded-2xl bg-white border border-slate-200/80 p-5 space-y-3">
                <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  DESTINATION URL
                </label>
                <div className="relative flex items-center">
                  <Link2 className="w-4 h-4 text-slate-400 absolute left-3.5 pointer-events-none" />
                  <input
                    type="text"
                    value={redirectUrl}
                    onChange={(e) => setRedirectUrl(e.target.value)}
                    placeholder="https://www.reachworld.com/..."
                    className={`w-full h-11 pl-10 rounded-xl bg-slate-50/80 focus:bg-white border border-slate-200/90 focus:border-[#0A192F] focus:ring-2 focus:ring-[#0A192F]/10 text-xs font-mono text-[#0F172A] placeholder:text-slate-400 focus:outline-none transition-all ${
                      redirectUrl.trim() ? "pr-16" : "pr-4"
                    }`}
                  />
                  {redirectUrl.trim() && (
                    <div className="absolute right-2.5 flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => setRedirectUrl("")}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer"
                        aria-label="Clear destination URL"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                      <a
                        href={normalizeChannelUrl(redirectUrl)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="p-1.5 rounded-lg text-slate-400 hover:text-[#0A192F] hover:bg-slate-100 transition-colors"
                        title="Open URL"
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                      </a>
                    </div>
                  )}
                </div>
              </div>
            ) : (
              <div className="rounded-2xl bg-white border border-slate-200/80 overflow-hidden">
                {/* Brand Tab Bar */}
                <div className="px-3 py-2.5 bg-slate-50/80 border-b border-slate-200/80 flex items-center gap-1.5 overflow-x-auto">
                  {brandTabs.map((tab) => {
                    const isTabActive = activeBrandTab === tab.key;
                    return (
                      <button
                        key={tab.key}
                        type="button"
                        onClick={() => setActiveBrandTab(tab.key)}
                        className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap transition-all cursor-pointer ${
                          isTabActive
                            ? "bg-white text-[#0A192F] border border-slate-200/90 shadow-2xs"
                            : "text-slate-500 hover:text-[#0F172A] hover:bg-white/60 border border-transparent"
                        }`}
                      >
                        <span
                          className="w-2 h-2 rounded-full shrink-0"
                          style={{ backgroundColor: tab.dotColor }}
                        />
                        <span>{tab.label}</span>
                        <span
                          className={`text-[10px] font-mono px-1.5 py-0.5 rounded-md ${
                            isTabActive
                              ? "bg-slate-100 text-slate-700"
                              : "bg-slate-200/70 text-slate-500"
                          }`}
                        >
                          {tab.activeCount}/{tab.totalCount}
                        </span>
                      </button>
                    );
                  })}
                </div>

                {/* Single-Column Full-Width Channel List */}
                <div className="divide-y divide-slate-100">
                  {visibleChannels.map((ch) => {
                    const isReview = ch.kind === "review";
                    const channelUrl =
                      ch.icon === "rre_review"
                        ? currentCountryReviews.rreReview
                        : ch.icon === "ri_review"
                        ? currentCountryReviews.riReview
                        : ch.url;
                    const def = BIO_CHANNEL_DEFS.find((d) => d.icon === ch.icon);
                    const displayHandle = extractDisplayHandle(
                      channelUrl,
                      def?.subtitle || ch.subtitle,
                      ch.platform
                    );
                    const clicks = ch.clicks || 0;
                    const shortTitle = getPlatformShortLabel(ch.kind, ch.platform);

                    return (
                      <div
                        key={ch.icon}
                        className={`px-4 py-3.5 transition-colors ${
                          ch.isActive ? "bg-white" : "bg-slate-50/50"
                        }`}
                      >
                        {/* Top Row */}
                        <div className="flex items-center justify-between gap-3">
                          <div className="flex items-center gap-3 min-w-0">
                            <span
                              className={`w-8 h-8 rounded-lg bg-[#0A192F] flex items-center justify-center shrink-0 transition-opacity ${
                                ch.isActive ? "opacity-100" : "opacity-50"
                              }`}
                            >
                              {isReview ? (
                                <Star className="w-4 h-4 fill-amber-300 text-amber-300" />
                              ) : (
                                <SocialIcon type={ch.platform} className="w-4 h-4 text-white" />
                              )}
                            </span>

                            <div className="min-w-0 flex items-center gap-2 flex-wrap">
                              <span
                                className={`text-xs font-bold ${
                                  ch.isActive ? "text-[#0F172A]" : "text-slate-400"
                                }`}
                              >
                                {shortTitle}
                              </span>
                              {isReview ? (
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-slate-100 border border-slate-200 text-[10px] font-bold text-[#0A192F]">
                                  <MapPin className="w-2.5 h-2.5" />
                                  {activeCountry}
                                </span>
                              ) : (
                                displayHandle && (
                                  <span className="text-[11px] font-mono text-slate-400 truncate">
                                    {displayHandle}
                                  </span>
                                )
                              )}
                            </div>
                          </div>

                          <div className="flex items-center gap-2.5 shrink-0">
                            <span
                              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-mono font-semibold border ${
                                clicks > 0
                                  ? "bg-sky-50 text-sky-700 border-sky-200/70"
                                  : "bg-slate-100 text-slate-400 border-transparent"
                              }`}
                            >
                              <MousePointerClick className="w-3 h-3" />
                              {clicks}
                            </span>

                            <button
                              type="button"
                              onClick={() => toggleChannelActive(ch.icon)}
                              aria-label={`Toggle ${shortTitle}`}
                              className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ${
                                ch.isActive ? "bg-emerald-600" : "bg-slate-200"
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

                        {/* URL Input (Shown when active) */}
                        {ch.isActive && (
                          <div className="mt-2.5 relative flex items-center">
                            <Link2 className="w-3.5 h-3.5 text-slate-400 absolute left-3 pointer-events-none" />
                            <input
                              type="text"
                              value={channelUrl}
                              onChange={(e) => updateChannelUrl(ch.icon, e.target.value)}
                              placeholder={isReview ? "https://g.page/r/..." : "https://..."}
                              className="w-full h-9 pl-9 pr-9 font-mono text-xs bg-slate-50/80 focus:bg-white border border-slate-200/90 focus:border-[#0A192F] focus:ring-2 focus:ring-[#0A192F]/10 rounded-xl text-[#0F172A] placeholder:text-slate-400 focus:outline-none transition-all"
                            />
                            {channelUrl.trim() && (
                              <a
                                href={normalizeChannelUrl(channelUrl)}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="absolute right-2 p-1 rounded-lg text-slate-400 hover:text-[#0A192F] hover:bg-slate-100 transition-colors"
                                title="Open link"
                              >
                                <ExternalLink className="w-3.5 h-3.5" />
                              </a>
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          {/* Sticky Footer */}
          <div className="shrink-0 px-6 py-3.5 bg-white border-t border-slate-200/80 flex items-center justify-between gap-3">
            <div>
              {mode === "profile" && (
                <button
                  type="button"
                  onClick={handleResetDefaults}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold text-slate-600 hover:text-[#0F172A] hover:bg-slate-100 transition-colors cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  Restore Defaults
                </button>
              )}
            </div>

            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 rounded-xl border border-slate-200 bg-white text-xs font-bold text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="px-5 py-2 rounded-xl bg-[#0A192F] hover:bg-[#112748] disabled:opacity-50 text-xs font-bold text-white shadow-sm transition-colors cursor-pointer"
              >
                {saving ? "Saving..." : "Save Changes"}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
