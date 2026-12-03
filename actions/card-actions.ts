"use server";

import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { connectToDatabase } from "@/lib/db";
import Card, { ILink, CardModeType } from "@/models/Card";
import SiteSettings from "@/models/SiteSettings";
import { ensureSeedCards } from "@/lib/mock-data";
import { normalizeRedirectUrl, sanitizeLinkUrl } from "@/lib/url-utils";
import { requireAuth, ensureDefaultAdmin } from "@/lib/auth";
import { CountryReviewSettings, DEFAULT_COUNTRY_REVIEWS } from "@/lib/bio-defaults";

export interface CardListItem {
  _id: string;
  cardNumber: number;
  name: string;
  country: string;
  slug: string;
  jobTitle: string;
  department: string;
  headline?: string;
  location?: string;
  avatarUrl: string;
  themeColor?: string;
  phone?: string;
  email?: string;
  mode: CardModeType;
  redirectUrl?: string;
  isActive: boolean;
  views: number;
  vcardClicks?: number;
  lastTappedAt?: string;
  linksCount: number;
  links?: ILink[];
  updatedAt: string;
}

export interface GetCardsResponse {
  cards: CardListItem[];
  total: number;
  page: number;
  totalPages: number;
  countries: string[];
}

export interface RecentTapActivity {
  cardNumber: number;
  country: string;
  slug: string;
  mode: CardModeType;
  redirectUrl?: string;
  timestamp: string;
}

export interface AnalyticsSummary {
  totalCards: number;
  totalActive: number;
  totalTaps: number;
  totalClicks: number;
  totalCustomLinks: number;
  totalProfiles: number;
  topPerformer: {
    cardNumber: number;
    country: string;
    views: number;
    slug: string;
    mode: CardModeType;
  } | null;
  tapThroughRate: number;
  recentTaps: RecentTapActivity[];
}

export interface DashboardDataResponse {
  cards: CardListItem[];
  countries: string[];
  analytics: AnalyticsSummary;
  countryReviews: CountryReviewSettings;
}

function normalizeCountryReviewsDoc(doc?: any): CountryReviewSettings {
  return {
    Jordan: {
      rreReview:
        typeof doc?.Jordan?.rreReview === "string"
          ? doc.Jordan.rreReview
          : DEFAULT_COUNTRY_REVIEWS.Jordan.rreReview,
      riReview:
        typeof doc?.Jordan?.riReview === "string"
          ? doc.Jordan.riReview
          : DEFAULT_COUNTRY_REVIEWS.Jordan.riReview,
    },
    Egypt: {
      rreReview:
        typeof doc?.Egypt?.rreReview === "string"
          ? doc.Egypt.rreReview
          : DEFAULT_COUNTRY_REVIEWS.Egypt.rreReview,
      riReview:
        typeof doc?.Egypt?.riReview === "string"
          ? doc.Egypt.riReview
          : DEFAULT_COUNTRY_REVIEWS.Egypt.riReview,
    },
  };
}

/**
 * Public read for unified country Google Maps review URLs (Jordan & Egypt).
 */
export async function getCountryReviewSettings(): Promise<CountryReviewSettings> {
  try {
    await connectToDatabase();
    const doc = await SiteSettings.findOne({ key: "global" }).lean();
    return normalizeCountryReviewsDoc(doc);
  } catch (error) {
    console.error("Error fetching country review settings:", error);
    return DEFAULT_COUNTRY_REVIEWS;
  }
}

/**
 * Updates unified Google Maps review URLs for Jordan & Egypt across all cards.
 */
export async function updateCountryReviewSettings(
  settings: CountryReviewSettings
): Promise<{ success: boolean; settings?: CountryReviewSettings; error?: string }> {
  try {
    await requireAuth();
    await connectToDatabase();

    const cleanUrl = (val?: string) => {
      const trimmed = (val || "").trim();
      return trimmed ? normalizeRedirectUrl(trimmed) : "";
    };

    const normalized: CountryReviewSettings = {
      Jordan: {
        rreReview: cleanUrl(settings?.Jordan?.rreReview),
        riReview: cleanUrl(settings?.Jordan?.riReview),
      },
      Egypt: {
        rreReview: cleanUrl(settings?.Egypt?.rreReview),
        riReview: cleanUrl(settings?.Egypt?.riReview),
      },
    };

    await SiteSettings.findOneAndUpdate(
      { key: "global" },
      { $set: normalized },
      { upsert: true, new: true }
    );

    revalidatePath("/dashboard");
    revalidatePath("/", "layout");

    return { success: true, settings: normalized };
  } catch (error: any) {
    console.error("Error updating country review settings:", error);
    return { success: false, error: error.message };
  }
}

/**
 * Super-fast unified fetch: 1 single lean query that computes cards and analytics simultaneously.
 */
export async function getDashboardData(): Promise<DashboardDataResponse> {
  try {
    await requireAuth();
    await connectToDatabase();
    await ensureSeedCards();
    await ensureDefaultAdmin();

    const [rawCards, settingsDoc] = await Promise.all([
      Card.find()
        .select(
          "cardNumber name country slug jobTitle department headline location avatarUrl themeColor phone email mode redirectUrl isActive views vcardClicks lastTappedAt links updatedAt"
        )
        .sort({ cardNumber: 1 })
        .lean(),
      SiteSettings.findOne({ key: "global" }).lean(),
    ]);
    const countryReviews = normalizeCountryReviewsDoc(settingsDoc);

    // Auto-generate secure unguessable slug for any card with a sequential numeric slug
    const numericCards = rawCards.filter(
      (c: any) => !c.slug || /^\d+$/.test(c.slug)
    );
    if (numericCards.length > 0) {
      const chars = "abcdefghjkmnpqrstuvwxyz23456789";
      for (const nc of numericCards) {
        let token = "";
        for (let i = 0; i < 4; i++) {
          token += chars.charAt(Math.floor(Math.random() * chars.length));
        }
        const pad = nc.cardNumber < 10 ? `0${nc.cardNumber}` : `${nc.cardNumber}`;
        const autoSecureSlug = `rw-${pad}-${token}`;
        await Card.findByIdAndUpdate(nc._id, { $set: { slug: autoSecureSlug } });
        (nc as any).slug = autoSecureSlug;
      }
    }

    let totalTaps = 0;
    let totalClicks = 0;
    let totalActive = 0;
    let totalCustomLinks = 0;
    let totalProfiles = 0;
    const countrySet = new Set<string>();

    const cards: CardListItem[] = rawCards.map((doc: any) => {
      const num = doc.cardNumber || parseInt(doc.slug, 10) || 1;
      const padded = num < 10 ? `0${num}` : `${num}`;
      const v = Number(doc.views) || 0;
      totalTaps += v;
      if (doc.isActive) totalActive++;
      if (doc.mode === "redirect") totalCustomLinks++;
      else totalProfiles++;

      const country = (doc.country || "").trim();
      if (country) countrySet.add(country);

      const links = (doc.links || []).map((l: any) => {
        const c = Number(l.clicks) || 0;
        totalClicks += c;
        return {
          _id: l._id ? l._id.toString() : undefined,
          title: l.title || "",
          subtitle: l.subtitle || "",
          url: l.url || "",
          icon: l.icon || "website",
          isActive: l.isActive !== false,
          clicks: c,
        };
      });

      return {
        _id: doc._id.toString(),
        cardNumber: num,
        name: `Card #${padded}`,
        country,
        slug: doc.slug,
        jobTitle: "",
        department: "",
        headline: "",
        location: doc.location || "",
        avatarUrl: doc.avatarUrl || "",
        themeColor: doc.themeColor || "#0a192f",
        phone: "",
        email: "",
        mode: doc.mode === "redirect" ? "redirect" : "profile",
        redirectUrl: doc.redirectUrl || "",
        isActive: doc.isActive ?? true,
        views: v,
        vcardClicks: 0,
        lastTappedAt: doc.lastTappedAt ? new Date(doc.lastTappedAt).toISOString() : undefined,
        linksCount: links.length,
        links,
        updatedAt: doc.updatedAt ? new Date(doc.updatedAt).toISOString() : new Date().toISOString(),
      };
    });

    const sortedByViews = [...cards].sort((a, b) => b.views - a.views);
    const topDoc = sortedByViews[0] || null;

    const recentTapped = [...cards]
      .filter((c) => c.lastTappedAt)
      .sort((a, b) => new Date(b.lastTappedAt!).getTime() - new Date(a.lastTappedAt!).getTime())
      .slice(0, 8);

    const tapThroughRate =
      totalTaps > 0 ? Number(((totalClicks / totalTaps) * 100).toFixed(1)) : 0;

    return {
      cards,
      countries: Array.from(countrySet).sort((a, b) => a.localeCompare(b)),
      countryReviews,
      analytics: {
        totalCards: cards.length || 50,
        totalActive,
        totalTaps,
        totalClicks,
        totalCustomLinks,
        totalProfiles,
        topPerformer:
          topDoc && topDoc.views > 0
            ? {
                cardNumber: topDoc.cardNumber,
                country: topDoc.country,
                views: topDoc.views,
                slug: topDoc.slug,
                mode: topDoc.mode,
              }
            : null,
        tapThroughRate: tapThroughRate || 0,
        recentTaps: recentTapped.map((c) => ({
          cardNumber: c.cardNumber,
          country: c.country,
          slug: c.slug,
          mode: c.mode,
          redirectUrl: c.redirectUrl,
          timestamp: c.lastTappedAt!,
        })),
      },
    };
  } catch (error) {
    console.error("Error in getDashboardData:", error);
    return {
      cards: [],
      countries: [],
      countryReviews: DEFAULT_COUNTRY_REVIEWS,
      analytics: {
        totalCards: 50,
        totalActive: 0,
        totalTaps: 0,
        totalClicks: 0,
        totalCustomLinks: 0,
        totalProfiles: 0,
        topPerformer: null,
        tapThroughRate: 0,
        recentTaps: [],
      },
    };
  }
}

/**
 * Super-fast fetch of cards with indexes and lean query.
 */
export async function getCards({
  page = 1,
  limit = 50,
  search = "",
  country = "all",
  status = "all",
  mode = "all",
}: {
  page?: number;
  limit?: number;
  search?: string;
  country?: string;
  status?: string;
  mode?: string;
}): Promise<GetCardsResponse> {
  try {
    await requireAuth();
    await connectToDatabase();
    await ensureSeedCards();
    await ensureDefaultAdmin();

    const query: Record<string, unknown> = {};

    if (search.trim()) {
      const trimmed = search.trim();
      const numMatch = trimmed.replace(/^[#\s]+/, "");
      const isNum = !isNaN(Number(numMatch)) && Number(numMatch) >= 1 && Number(numMatch) <= 50;

      const searchRegex = new RegExp(trimmed.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i");

      if (isNum) {
        query.$or = [
          { cardNumber: Number(numMatch) },
          { slug: numMatch },
          { country: searchRegex },
          { redirectUrl: searchRegex },
        ];
      } else {
        query.$or = [
          { slug: searchRegex },
          { country: searchRegex },
          { redirectUrl: searchRegex },
        ];
      }
    }

    if (country && country !== "all") {
      query.country = country;
    }

    if (status === "active") {
      query.isActive = true;
    } else if (status === "paused") {
      query.isActive = false;
    }

    if (mode === "redirect") {
      query.mode = "redirect";
    } else if (mode === "profile") {
      query.mode = "profile";
    }

    const skip = (page - 1) * limit;

    const [rawCards, total, distinctCountries] = await Promise.all([
      Card.find(query)
        .select(
          "cardNumber name country slug location avatarUrl themeColor mode redirectUrl isActive views lastTappedAt links updatedAt"
        )
        .sort({ cardNumber: 1 })
        .skip(skip)
        .limit(limit)
        .lean(),
      Card.countDocuments(query),
      Card.distinct("country"),
    ]);

    const cards: CardListItem[] = rawCards.map((doc: any) => {
      const num = doc.cardNumber || parseInt(doc.slug, 10) || 1;
      const padded = num < 10 ? `0${num}` : `${num}`;
      return {
        _id: doc._id.toString(),
        cardNumber: num,
        name: `Card #${padded}`,
        country: (doc.country || "").trim(),
        slug: doc.slug,
        jobTitle: "",
        department: "",
        headline: "",
        location: doc.location || "",
        avatarUrl: doc.avatarUrl || "",
        themeColor: doc.themeColor || "#0a192f",
        phone: "",
        email: "",
        mode: doc.mode === "redirect" ? "redirect" : "profile",
        redirectUrl: doc.redirectUrl || "",
        isActive: doc.isActive ?? true,
        views: Number(doc.views) || 0,
        vcardClicks: 0,
        lastTappedAt: doc.lastTappedAt ? new Date(doc.lastTappedAt).toISOString() : undefined,
        linksCount: Array.isArray(doc.links) ? doc.links.length : 0,
        links: (doc.links || []).map((l: any) => ({
          _id: l._id ? l._id.toString() : undefined,
          title: l.title || "",
          subtitle: l.subtitle || "",
          url: l.url || "",
          icon: l.icon || "website",
          isActive: l.isActive !== false,
          clicks: Number(l.clicks) || 0,
        })),
        updatedAt: doc.updatedAt ? new Date(doc.updatedAt).toISOString() : new Date().toISOString(),
      };
    });

    return {
      cards,
      total,
      page,
      totalPages: Math.ceil(total / limit) || 1,
      countries: (distinctCountries || []).filter(Boolean).sort((a: string, b: string) => a.localeCompare(b)) as string[],
    };
  } catch (error) {
    console.error("Error in getCards:", error);
    return {
      cards: [],
      total: 0,
      page: 1,
      totalPages: 1,
      countries: [],
    };
  }
}

/**
 * 100% Accurate, lightning-fast in-memory analytics computation across 50 cards.
 */
export async function getAnalyticsSummary(): Promise<AnalyticsSummary> {
  try {
    await requireAuth();
    await connectToDatabase();
    await ensureSeedCards();

    const allCards = await Card.find()
      .select("cardNumber country slug views lastTappedAt mode redirectUrl links isActive")
      .lean();

    let totalTaps = 0;
    let totalClicks = 0;
    let totalActive = 0;
    let totalCustomLinks = 0;
    let totalProfiles = 0;

    for (const c of allCards as any[]) {
      const v = Number(c.views) || 0;
      totalTaps += v;

      if (c.isActive) totalActive++;
      if (c.mode === "redirect") totalCustomLinks++;
      else totalProfiles++;

      if (Array.isArray(c.links)) {
        for (const l of c.links) {
          totalClicks += Number(l.clicks) || 0;
        }
      }
    }

    const sortedByViews = [...allCards].sort((a: any, b: any) => (b.views || 0) - (a.views || 0));
    const topPerformerDoc: any = sortedByViews[0] || null;

    const recentTappedDocs: any[] = [...allCards]
      .filter((c: any) => c.lastTappedAt)
      .sort((a: any, b: any) => new Date(b.lastTappedAt).getTime() - new Date(a.lastTappedAt).getTime())
      .slice(0, 8);

    const tapThroughRate =
      totalTaps > 0 ? Number(((totalClicks / totalTaps) * 100).toFixed(1)) : 0;

    const recentTaps: RecentTapActivity[] = recentTappedDocs.map((c: any) => ({
      cardNumber: c.cardNumber || parseInt(c.slug, 10) || 1,
      country: (c.country || "").trim(),
      slug: c.slug,
      mode: c.mode || "profile",
      redirectUrl: c.redirectUrl || "",
      timestamp: new Date(c.lastTappedAt).toISOString(),
    }));

    return {
      totalCards: allCards.length || 50,
      totalActive,
      totalTaps,
      totalClicks,
      totalCustomLinks,
      totalProfiles,
      topPerformer:
        topPerformerDoc && topPerformerDoc.views > 0
          ? {
              cardNumber: topPerformerDoc.cardNumber || 1,
              country: (topPerformerDoc.country || "").trim(),
              views: topPerformerDoc.views || 0,
              slug: topPerformerDoc.slug,
              mode: topPerformerDoc.mode || "profile",
            }
          : null,
      tapThroughRate: tapThroughRate || 0,
      recentTaps,
    };
  } catch (error) {
    console.error("Error in getAnalyticsSummary:", error);
    return {
      totalCards: 50,
      totalActive: 0,
      totalTaps: 0,
      totalClicks: 0,
      totalCustomLinks: 0,
      totalProfiles: 0,
      topPerformer: null,
      tapThroughRate: 0,
      recentTaps: [],
    };
  }
}

/**
 * Toggle card active status instantly.
 */
export async function toggleCardStatus(cardId: string, isActive: boolean) {
  try {
    await requireAuth();
    await connectToDatabase();
    const updated = await Card.findByIdAndUpdate(
      cardId,
      { $set: { isActive } },
      { new: true }
    ).select("slug cardNumber");

    revalidatePath("/dashboard");
    if (updated?.slug) {
      revalidatePath(`/${updated.slug}`);
    }
    return { success: true };
  } catch (error: any) {
    console.error("Error toggling card status:", error);
    return { success: false, error: error.message };
  }
}

export interface CardFormData {
  name?: string;
  country?: string;
  cardNumber?: number;
  slug?: string;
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
  links?: ILink[];
}

/**
 * Update card details (internal country + Bio channels / custom redirect mode).
 */
export async function updateCard(cardId: string, data: CardFormData) {
  try {
    await requireAuth();
    await connectToDatabase();

    const existing = await Card.findById(cardId);
    if (!existing) {
      return { success: false, error: "Card not found" };
    }

    const oldSlug = existing.slug;

    // Automatically ensure unguessable secure slug (prevents sequential URL guessing /1, /2, /3)
    if (!existing.slug || /^\d+$/.test(existing.slug)) {
      const chars = "abcdefghjkmnpqrstuvwxyz23456789";
      let token = "";
      for (let i = 0; i < 4; i++) {
        token += chars.charAt(Math.floor(Math.random() * chars.length));
      }
      const pad = existing.cardNumber < 10 ? `0${existing.cardNumber}` : `${existing.cardNumber}`;
      existing.slug = `rw-${pad}-${token}`;
    } else if (data.slug) {
      const cleanSlug = data.slug.trim().toLowerCase().replace(/[^a-z0-9._-]/g, "");
      if (cleanSlug && cleanSlug !== existing.slug) {
        existing.slug = cleanSlug;
      }
    }

    const cleanUrl = normalizeRedirectUrl(data.redirectUrl);
    const padNum = existing.cardNumber < 10 ? `0${existing.cardNumber}` : `${existing.cardNumber}`;

    const rawCountry = (data.country || "").trim().toLowerCase();
    existing.name = `Card #${padNum}`;
    existing.country =
      rawCountry === "egypt" ? "Egypt" : rawCountry === "jordan" ? "Jordan" : "";
    existing.jobTitle = "";
    existing.department = "";
    existing.headline = "";
    existing.location = "";
    existing.phone = "";
    existing.email = "";
    existing.mode = data.mode === "redirect" ? "redirect" : "profile";
    existing.redirectUrl = cleanUrl;

    if (typeof data.isActive === "boolean") {
      existing.isActive = data.isActive;
    }

    if (data.links && Array.isArray(data.links)) {
      const existingLinks = existing.links || [];
      existing.links = data.links.slice(0, 30).map((nl: any) => {
        const found = existingLinks.find(
          (ex: any) => (nl._id && ex._id?.toString() === nl._id) || ex.icon === nl.icon
        );
        const rawUrl = (nl.url || "").trim();
        return {
          _id: found?._id || nl._id || undefined,
          title: (nl.title || "").trim().slice(0, 80),
          subtitle: (nl.subtitle || "").trim().slice(0, 100),
          url: rawUrl ? sanitizeLinkUrl(rawUrl, nl.icon) : "",
          icon: nl.icon || "website",
          isActive: nl.isActive !== false,
          clicks: found ? Number(found.clicks) || 0 : Number(nl.clicks) || 0,
        };
      }) as any;
    }

    await existing.save();

    revalidatePath("/dashboard");
    revalidatePath(`/${existing.slug}`);
    if (oldSlug && oldSlug !== existing.slug) {
      revalidatePath(`/${oldSlug}`);
    }

    return { success: true, cardId: existing._id.toString(), slug: existing.slug };
  } catch (error: any) {
    console.error("Error updating card:", error);
    return { success: false, error: error.message };
  }
}

/**
 * Update card destination link.
 */
export async function updateCardDestination(
  cardId: string,
  mode: CardModeType,
  redirectUrl: string
) {
  try {
    await requireAuth();
    await connectToDatabase();

    const cleanUrl = normalizeRedirectUrl(redirectUrl);

    const updated = await Card.findByIdAndUpdate(
      cardId,
      {
        $set: {
          mode,
          redirectUrl: cleanUrl,
        },
      },
      { new: true }
    ).select("slug cardNumber");

    if (!updated) {
      return { success: false, error: "Card slot not found." };
    }

    revalidatePath("/dashboard");
    revalidatePath(`/${updated.slug}`);

    return { success: true };
  } catch (err: any) {
    console.error("Error updating card destination:", err);
    return { success: false, error: err.message };
  }
}

export async function createCard(_data: CardFormData) {
  return {
    success: false,
    error: "Reach World system is locked to 50 fixed NFC cards (Cards #1 to #50).",
  };
}

export async function deleteCard(_cardId: string) {
  return {
    success: false,
    error: "Fixed physical NFC cards (1 to 50) cannot be deleted.",
  };
}

/**
 * Reset a card slot to clean default Bio configuration without deleting the slot.
 */
export async function resetCard(cardId: string) {
  try {
    await requireAuth();
    await connectToDatabase();

    const card = await Card.findById(cardId);
    if (!card) {
      return { success: false, error: "Card slot not found" };
    }

    const padded = card.cardNumber < 10 ? `0${card.cardNumber}` : `${card.cardNumber}`;

    card.name = `Card #${padded}`;
    card.country = "";
    card.jobTitle = "";
    card.department = "";
    card.headline = "";
    card.location = "";
    card.avatarUrl = "";
    card.themeColor = "#0a192f";
    card.phone = "";
    card.email = "";
    card.mode = "profile";
    card.redirectUrl = "";
    card.isActive = true;
    card.links = [] as any;

    await card.save();

    revalidatePath("/dashboard");
    revalidatePath(`/${card.slug}`);

    return { success: true };
  } catch (err: any) {
    console.error("Error resetting card:", err);
    return { success: false, error: err.message };
  }
}

/**
 * Zero-out all views, scans, and link clicks across all 50 cards for client handover.
 */
export async function resetAllAnalyticsAction() {
  try {
    await requireAuth();
    await connectToDatabase();

    await Card.updateMany({}, {
      $set: {
        views: 0,
        vcardClicks: 0,
        lastTappedAt: null,
      },
    });

    const allCards = await Card.find().select("_id links").lean();
    for (const card of allCards as any[]) {
      if (Array.isArray(card.links) && card.links.length > 0) {
        const resetLinks = card.links.map((l: any) => ({ ...l, clicks: 0 }));
        await Card.updateOne({ _id: card._id }, { $set: { links: resetLinks } });
      }
    }

    revalidatePath("/dashboard");
    return { success: true };
  } catch (error: any) {
    console.error("Error resetting all analytics:", error);
    return { success: false, error: error.message };
  }
}

export async function getCardById(cardId: string) {
  try {
    await connectToDatabase();
    const doc = await Card.findById(cardId).lean();
    if (!doc) return null;
    return {
      ...doc,
      _id: (doc as any)._id.toString(),
      createdAt: (doc as any).createdAt?.toISOString(),
      updatedAt: (doc as any).updatedAt?.toISOString(),
    };
  } catch (error) {
    console.error("Error in getCardById:", error);
    return null;
  }
}

/**
 * Fetch card by slug (Strict slug routing to prevent sequential enumeration /1, /2, /3).
 */
export async function getCardBySlug(slug: string) {
  try {
    await connectToDatabase();

    const cleanSlug = (slug || "").trim().toLowerCase();

    // Strict slug match: prevents guessing other cards by changing URL numbers
    let doc = await Card.findOne({ slug: cleanSlug }).lean();

    // Fallback for default slots that haven't been assigned a secure custom handle yet
    if (!doc) {
      const num = parseInt(cleanSlug, 10);
      if (!isNaN(num)) {
        doc = await Card.findOne({ cardNumber: num, slug: String(num) }).lean();
      }
    }

    if (!doc) return null;

    return {
      ...doc,
      _id: (doc as any)._id.toString(),
      createdAt: (doc as any).createdAt?.toISOString(),
      updatedAt: (doc as any).updatedAt?.toISOString(),
    };
  } catch (error) {
    console.error("Error in getCardBySlug:", error);
    return null;
  }
}

/**
 * Accurately records an NFC tap in real-time, filtering crawler preview bots.
 * Only increments the view counter and updates lastTappedAt without saving any user device data or logs.
 */
export async function recordCardTap(cardId: string, userAgent?: string) {
  try {
    const ua = (userAgent || "").toLowerCase();

    // Ignore social/search/preview bot crawlers
    const isBot =
      ua.includes("bot") ||
      ua.includes("spider") ||
      ua.includes("crawl") ||
      ua.includes("facebookexternalhit") ||
      ua.includes("facebot") ||
      ua.includes("metainspector") ||
      ua.includes("whatsapp") ||
      ua.includes("twitterbot") ||
      ua.includes("linkedinbot") ||
      ua.includes("telegrambot") ||
      ua.includes("slackbot") ||
      ua.includes("discordbot") ||
      ua.includes("instagrambot") ||
      ua.includes("tiktok") ||
      ua.includes("snapchat") ||
      ua.includes("pinterest") ||
      ua.includes("skypeuripreview") ||
      ua.includes("embedly") ||
      ua.includes("applebot") ||
      ua.includes("googlebot") ||
      ua.includes("bingbot") ||
      ua.includes("duckduckbot") ||
      ua.includes("yandex") ||
      ua.includes("baiduspider") ||
      ua.includes("slurp") ||
      ua.includes("semrush") ||
      ua.includes("ahrefs") ||
      ua.includes("lighthouse") ||
      ua.includes("pagespeed") ||
      ua.includes("uptime") ||
      ua.includes("monitor") ||
      ua.includes("headless") ||
      ua.includes("preview") ||
      ua.includes("curl") ||
      ua.includes("wget");

    if (isBot) return;

    await connectToDatabase();

    await Card.findByIdAndUpdate(cardId, {
      $inc: { views: 1 },
      $set: { lastTappedAt: new Date() },
    });
  } catch (err) {
    console.error("Error recording card tap:", err);
  }
}

/**
 * Export all 50 cards with clean, company-safe columns (Country only, zero personal employee fields).
 */
export async function exportCardsToCSV(): Promise<string> {
  try {
    await requireAuth();
    await connectToDatabase();
    await ensureSeedCards();

    const reqHeaders = await headers();
    const fwdHost = reqHeaders.get("x-forwarded-host") || reqHeaders.get("host");
    const proto = reqHeaders.get("x-forwarded-proto") || "https";
    const baseUrl = (
      fwdHost && !fwdHost.includes("localhost") && !fwdHost.startsWith("127.0.0.1")
        ? `${proto}://${fwdHost}`
        : process.env.NEXT_PUBLIC_BASE_URL && !process.env.NEXT_PUBLIC_BASE_URL.includes("localhost")
        ? process.env.NEXT_PUBLIC_BASE_URL
        : process.env.VERCEL_PROJECT_PRODUCTION_URL
        ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
        : "https://reach-world.vercel.app"
    ).replace(/\/+$/, "");

    const cards = await Card.find()
      .select("cardNumber country slug mode redirectUrl isActive views links lastTappedAt")
      .sort({ cardNumber: 1 })
      .lean();

    const csvHeaders = [
      "Card Number",
      "Country",
      "Path (Slug)",
      "Card URL",
      "Mode",
      "Custom Link",
      "Status",
      "Total Taps",
      "Total Clicks",
      "Last Tapped At",
    ];

    const escape = (val: any) => `"${String(val ?? "").replace(/"/g, '""')}"`;

    const rows = cards.map((c: any) => {
      const nfcUrl = `${baseUrl}/${c.slug}`;
      const status = c.isActive ? "Active" : "Paused";
      const linkType = c.mode === "redirect" ? "Custom Link" : "Bio Profile";
      const totalClicks = Array.isArray(c.links)
        ? c.links.reduce((acc: number, l: any) => acc + (Number(l.clicks) || 0), 0)
        : 0;
      const lastTapped = c.lastTappedAt ? new Date(c.lastTappedAt).toLocaleString() : "Never";

      return [
        escape(c.cardNumber),
        escape(c.country || "Unassigned"),
        escape(c.slug),
        escape(nfcUrl),
        escape(linkType),
        escape(c.redirectUrl || ""),
        escape(status),
        escape(c.views || 0),
        escape(totalClicks),
        escape(lastTapped),
      ].join(",");
    });

    return [csvHeaders.join(","), ...rows].join("\r\n");
  } catch (error) {
    console.error("Error exporting CSV:", error);
    return "";
  }
}

/**
 * Batch update cards from CSV.
 */
export async function importCardsFromCSV(records: Array<{
  cardNumber?: number | string;
  country?: string;
  name?: string;
  jobTitle?: string;
  department?: string;
  email?: string;
  phone?: string;
  mode?: string;
  redirectUrl?: string;
  location?: string;
}>) {
  try {
    await requireAuth();
    await connectToDatabase();
    await ensureSeedCards();

    let updatedCount = 0;

    for (let i = 0; i < records.length; i++) {
      const r = records[i];
      const slotNum = r.cardNumber ? parseInt(String(r.cardNumber), 10) : i + 1;

      if (isNaN(slotNum) || slotNum < 1 || slotNum > 50) continue;

      const card = await Card.findOne({ cardNumber: slotNum });
      if (!card) continue;

      if (r.country && r.country.trim()) card.country = r.country.trim();

      if (r.mode) {
        const m = r.mode.toLowerCase();
        card.mode = m.includes("custom") || m.includes("link") || m.includes("redirect") ? "redirect" : "profile";
      }

      if (r.redirectUrl) {
        card.redirectUrl = normalizeRedirectUrl(r.redirectUrl);
      }

      await card.save();
      updatedCount++;
    }

    revalidatePath("/dashboard");

    return {
      success: true,
      count: updatedCount,
    };
  } catch (error: any) {
    console.error("Error importing cards:", error);
    return { success: false, error: error.message };
  }
}
