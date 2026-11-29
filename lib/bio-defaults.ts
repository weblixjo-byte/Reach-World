import type { ILink } from "@/models/Card";

export type BioChannelKey =
  | "rre_review"
  | "rre_facebook"
  | "rre_instagram"
  | "rre_x"
  | "rre_youtube"
  | "rre_linkedin"
  | "ri_review"
  | "ri_facebook"
  | "ri_instagram"
  | "ri_x"
  | "ri_youtube"
  | "ri_linkedin"
  | "rw_website";

export type BioBrandType = "rre" | "ri" | "rw";
export type BioChannelKind = "review" | "social" | "website";
export type BioPlatformType =
  | "google"
  | "facebook"
  | "instagram"
  | "x"
  | "youtube"
  | "linkedin"
  | "website";

export interface BioChannelDef {
  icon: BioChannelKey;
  brand: BioBrandType;
  kind: BioChannelKind;
  platform: BioPlatformType;
  title: string;
  subtitle: string;
  url: string;
}

export const BIO_CHANNEL_DEFS: readonly BioChannelDef[] = [
  // Reach Real Estate
  {
    icon: "rre_review",
    brand: "rre",
    kind: "review",
    platform: "google",
    title: "Reach Real Estate — Google Review",
    subtitle: "Google Review",
    url: "https://g.page/r/CVG1j9dlmMX3EAE/review",
  },
  {
    icon: "rre_facebook",
    brand: "rre",
    kind: "social",
    platform: "facebook",
    title: "Real Estate — Facebook",
    subtitle: "realestate.reach",
    url: "https://www.facebook.com/realestate.reach",
  },
  {
    icon: "rre_instagram",
    brand: "rre",
    kind: "social",
    platform: "instagram",
    title: "Real Estate — Instagram",
    subtitle: "@reach_realestate",
    url: "https://www.instagram.com/reach_realestate/",
  },
  {
    icon: "rre_x",
    brand: "rre",
    kind: "social",
    platform: "x",
    title: "Real Estate — X",
    subtitle: "@ReachEstate",
    url: "https://x.com/ReachEstate",
  },
  {
    icon: "rre_youtube",
    brand: "rre",
    kind: "social",
    platform: "youtube",
    title: "Real Estate — YouTube",
    subtitle: "Reach Real Estate",
    url: "https://www.youtube.com/channel/UCCcIpIM96FzJVnQ7oPH1-HQ",
  },
  {
    icon: "rre_linkedin",
    brand: "rre",
    kind: "social",
    platform: "linkedin",
    title: "Real Estate — LinkedIn",
    subtitle: "Reach Real Estate",
    url: "https://www.linkedin.com/company/reachrealestate/",
  },
  // Reach Immigration
  {
    icon: "ri_review",
    brand: "ri",
    kind: "review",
    platform: "google",
    title: "Reach Immigration — Google Review",
    subtitle: "Google Review",
    url: "https://g.page/r/CXbxA9woktnQEAE/review",
  },
  {
    icon: "ri_facebook",
    brand: "ri",
    kind: "social",
    platform: "facebook",
    title: "Immigration — Facebook",
    subtitle: "ReachImmigration",
    url: "https://www.facebook.com/ReachImmigration/",
  },
  {
    icon: "ri_instagram",
    brand: "ri",
    kind: "social",
    platform: "instagram",
    title: "Immigration — Instagram",
    subtitle: "@reachimmigration",
    url: "https://www.instagram.com/reachimmigration/",
  },
  {
    icon: "ri_x",
    brand: "ri",
    kind: "social",
    platform: "x",
    title: "Immigration — X",
    subtitle: "@reachmigration",
    url: "https://x.com/reachmigration",
  },
  {
    icon: "ri_youtube",
    brand: "ri",
    kind: "social",
    platform: "youtube",
    title: "Immigration — YouTube",
    subtitle: "Reach Immigration",
    url: "https://www.youtube.com/channel/UCTaovttUyZak_jhj11Ryp8g",
  },
  {
    icon: "ri_linkedin",
    brand: "ri",
    kind: "social",
    platform: "linkedin",
    title: "Immigration — LinkedIn",
    subtitle: "Reach Immigration – RI",
    url: "https://www.linkedin.com/company/reach-immigration---ri",
  },
  // Reach World Website
  {
    icon: "rw_website",
    brand: "rw",
    kind: "website",
    platform: "website",
    title: "Reach World Website",
    subtitle: "www.reachworld.com",
    url: "https://www.reachworld.com",
  },
] as const;

export const BIO_CHANNEL_KEYS = BIO_CHANNEL_DEFS.map((d) => d.icon);

export const SUPPORTED_COUNTRIES = ["Jordan", "Egypt"] as const;
export type SupportedCountry = (typeof SUPPORTED_COUNTRIES)[number];

export const COMMON_COUNTRIES: string[] = ["Jordan", "Egypt"];

export interface CountryReviewLinks {
  rreReview: string;
  riReview: string;
}

export interface CountryReviewSettings {
  Jordan: CountryReviewLinks;
  Egypt: CountryReviewLinks;
}

export const DEFAULT_COUNTRY_REVIEWS: CountryReviewSettings = {
  Jordan: {
    rreReview: "https://g.page/r/CVG1j9dlmMX3EAE/review",
    riReview: "https://g.page/r/CXbxA9woktnQEAE/review",
  },
  Egypt: {
    rreReview: "",
    riReview: "",
  },
};

export interface ResolvedBioChannel extends BioChannelDef {
  _id?: string;
  isActive: boolean;
  clicks: number;
}

/**
 * Generates a fresh copy of all 13 official Bio channels with 0 clicks.
 */
export function createDefaultBioLinks(): ILink[] {
  return BIO_CHANNEL_DEFS.map((def) => ({
    title: def.title,
    subtitle: def.subtitle,
    url: def.url,
    icon: def.icon,
    isActive: true,
    clicks: 0,
  }));
}

/**
 * Resolves a card's saved links against canonical BIO_CHANNEL_DEFS,
 * applying unified country Google Maps review URLs and preserving _id, active status, and click counters.
 */
export function resolveBioChannels(
  cardLinks?: any[],
  country?: string,
  countryReviews?: CountryReviewSettings
): ResolvedBioChannel[] {
  const linkMap = new Map<string, any>();
  if (Array.isArray(cardLinks)) {
    for (const l of cardLinks) {
      if (l && l.icon) {
        linkMap.set(String(l.icon), l);
      }
    }
  }

  const effectiveCountry: SupportedCountry =
    country?.trim().toLowerCase() === "egypt" ? "Egypt" : "Jordan";
  const reviews =
    countryReviews?.[effectiveCountry] ?? DEFAULT_COUNTRY_REVIEWS[effectiveCountry];

  return BIO_CHANNEL_DEFS.map((def) => {
    const saved = linkMap.get(def.icon);
    const unifiedUrl =
      def.icon === "rre_review"
        ? reviews.rreReview
        : def.icon === "ri_review"
        ? reviews.riReview
        : saved && typeof saved.url === "string"
        ? saved.url
        : def.url;

    if (saved) {
      return {
        ...def,
        _id: saved._id ? String(saved._id) : undefined,
        title: saved.title || def.title,
        subtitle: saved.subtitle || def.subtitle,
        url: unifiedUrl,
        isActive: saved.isActive !== false,
        clicks: Number(saved.clicks) || 0,
      };
    }
    return {
      ...def,
      url: unifiedUrl,
      isActive: true,
      clicks: 0,
    };
  });
}

/**
 * Extracts a clean human-readable handle or domain from a URL
 * when the admin edits a social/website link in the Dashboard.
 */
export function extractDisplayHandle(
  url: string,
  fallback: string,
  platform: BioPlatformType | string
): string {
  const trimmed = (url || "").trim();
  if (!trimmed) return fallback;

  try {
    const parsed = new URL(trimmed.startsWith("http") ? trimmed : `https://${trimmed}`);
    const segments = parsed.pathname.split("/").filter(Boolean);
    const lastSeg = segments[segments.length - 1] || "";

    if (platform === "website") {
      return parsed.host || fallback;
    }
    if (platform === "instagram" || platform === "x") {
      if (!lastSeg) return fallback;
      const clean = lastSeg.replace(/^@/, "");
      return `@${clean}`;
    }
    if (platform === "facebook") {
      return lastSeg || fallback;
    }
    if (platform === "youtube") {
      if (lastSeg.startsWith("@")) return lastSeg;
      return fallback;
    }
    if (platform === "linkedin") {
      if (lastSeg && !lastSeg.startsWith("reach-immigration") && !lastSeg.startsWith("reachrealestate")) {
        return lastSeg;
      }
      return fallback;
    }
  } catch {
    return fallback;
  }

  return fallback;
}
