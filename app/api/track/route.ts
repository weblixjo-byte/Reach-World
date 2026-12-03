import { NextRequest, NextResponse } from "next/server";
import mongoose from "mongoose";
import { connectToDatabase } from "@/lib/db";
import Card from "@/models/Card";
import { BIO_CHANNEL_DEFS } from "@/lib/bio-defaults";

export const runtime = "nodejs";

// In-memory rate limiting map: ip -> { count, resetTime }
const rateLimitMap = new Map<string, { count: number; resetTime: number }>();

function isRateLimited(ip: string, limit = 120, windowMs = 60000): boolean {
  const now = Date.now();
  const record = rateLimitMap.get(ip);

  if (!record || now > record.resetTime) {
    rateLimitMap.set(ip, { count: 1, resetTime: now + windowMs });
    return false;
  }

  if (record.count >= limit) {
    return true;
  }

  record.count += 1;
  return false;
}

// Cleanup rate limit map every 10 minutes to prevent memory leaks
if (typeof setInterval !== "undefined") {
  setInterval(() => {
    const now = Date.now();
    for (const [ip, record] of rateLimitMap.entries()) {
      if (now > record.resetTime) {
        rateLimitMap.delete(ip);
      }
    }
  }, 600000);
}

const noStoreHeaders = {
  "Cache-Control": "no-store, no-cache, must-revalidate",
};

/**
 * Pure fire-and-forget view/click counter with exact matching and race-safe atomic fallback push.
 */
export async function POST(req: NextRequest) {
  try {
    const clientIp =
      req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
      req.headers.get("x-real-ip") ||
      "127.0.0.1";

    if (isRateLimited(clientIp, 120, 60000)) {
      return NextResponse.json({ error: "Too many requests" }, { status: 429, headers: noStoreHeaders });
    }

    const body = await req.json().catch(() => null);
    if (!body || typeof body !== "object") {
      return NextResponse.json({ error: "Invalid payload" }, { status: 400, headers: noStoreHeaders });
    }

    const { slug, cardId, type, linkId, icon } = body;

    if (!slug && !cardId) {
      return NextResponse.json({ error: "Missing identifier" }, { status: 400, headers: noStoreHeaders });
    }

    const cleanCardId = typeof cardId === "string" ? cardId.trim().slice(0, 50) : null;
    const cleanSlug = typeof slug === "string" ? slug.trim().toLowerCase().slice(0, 50) : null;

    let query: Record<string, unknown> | null = null;
    if (cleanCardId && mongoose.Types.ObjectId.isValid(cleanCardId)) {
      query = { _id: cleanCardId };
    } else if (cleanSlug) {
      query = { slug: cleanSlug };
    }

    if (!query) {
      return NextResponse.json({ error: "Invalid identifier" }, { status: 400, headers: noStoreHeaders });
    }

    await connectToDatabase();

    let tracked = false;

    if (type === "view") {
      const res = await Card.updateOne(
        { ...query, isActive: true },
        { $inc: { views: 1 }, $set: { lastTappedAt: new Date() } }
      );
      tracked = res.matchedCount > 0;
    } else if (type === "click") {
      // 1. Try updating by subdocument _id if valid ObjectId and card is active
      if (linkId && typeof linkId === "string") {
        const cleanLinkId = linkId.trim().slice(0, 50);
        if (mongoose.Types.ObjectId.isValid(cleanLinkId)) {
          const res = await Card.updateOne(
            { ...query, isActive: true, "links._id": cleanLinkId } as any,
            { $inc: { "links.$.clicks": 1 } }
          );
          if (res.matchedCount > 0) tracked = true;
        }
      }

      // 2. Match by canonical icon key if not matched by _id
      if (!tracked && icon && typeof icon === "string") {
        const cleanIcon = icon.trim().slice(0, 40);
        const res = await Card.updateOne(
          { ...query, isActive: true, "links.icon": cleanIcon } as any,
          { $inc: { "links.$.clicks": 1 } }
        );
        if (res.matchedCount > 0) tracked = true;

        // 3. Race-safe auto-heal: push channel only if icon is absent; retry increment if lost race
        if (!tracked) {
          const def = BIO_CHANNEL_DEFS.find((d) => d.icon === cleanIcon);
          if (def) {
            const pushRes = await Card.updateOne(
              { ...query, isActive: true, "links.icon": { $ne: cleanIcon } } as any,
              {
                $push: {
                  links: {
                    title: def.title,
                    subtitle: def.subtitle,
                    url: def.url,
                    icon: def.icon,
                    isActive: true,
                    clicks: 1,
                  },
                },
              } as any
            );
            if (pushRes.matchedCount > 0) {
              tracked = true;
            } else {
              const retryRes = await Card.updateOne(
                { ...query, isActive: true, "links.icon": cleanIcon } as any,
                { $inc: { "links.$.clicks": 1 } }
              );
              if (retryRes.matchedCount > 0) tracked = true;
            }
          }
        }
      }
    }

    return NextResponse.json({ success: true, tracked }, { headers: noStoreHeaders });
  } catch {
    return NextResponse.json({ success: false, error: "Internal error" }, { status: 500, headers: noStoreHeaders });
  }
}
