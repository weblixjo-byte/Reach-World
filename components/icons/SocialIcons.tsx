import React from "react";
import { Globe } from "lucide-react";

export interface SocialIconProps {
  type: string;
  className?: string;
  alt?: string;
}

/**
 * Crisp monochrome SVG glyphs for all Bio channels & legacy icons
 */
export function SocialIcon({
  type,
  className = "w-6 h-6",
}: SocialIconProps) {
  const t = (type || "").toLowerCase();

  if (t.includes("review") || t === "google") {
    return (
      <svg viewBox="0 0 24 24" fill="currentColor" className={`text-white ${className}`}>
        <path d="M12 17.27L18.18 21l-1.64-7.03L22 9.24l-7.19-.61L12 2 9.19 8.63 2 9.24l5.46 4.73L5.82 21z" />
      </svg>
    );
  }

  if (t.includes("facebook")) {
    return (
      <svg viewBox="0 0 24 24" fill="currentColor" className={`text-white ${className}`}>
        <path d="M13.5 21v-7.5h2.6l.4-3h-3V8.6c0-.9.3-1.5 1.5-1.5h1.6V4.4c-.3 0-1.2-.1-2.3-.1-2.3 0-3.9 1.4-3.9 4v2.2H7.8v3h2.6V21h3.1z" />
      </svg>
    );
  }

  if (t.includes("instagram")) {
    return (
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.9"
        className={`text-white ${className}`}
      >
        <rect x="3.5" y="3.5" width="17" height="17" rx="5" />
        <circle cx="12" cy="12" r="4" />
        <circle cx="17.2" cy="6.8" r="1" fill="currentColor" stroke="none" />
      </svg>
    );
  }

  if (t.endsWith("_x") || t === "x" || t.includes("twitter")) {
    return (
      <svg viewBox="0 0 24 24" fill="currentColor" className={`text-white ${className}`}>
        <path d="M17.2 3.5h2.9l-6.4 7.3 7.5 9.7h-5.9l-4.6-6-5.3 6H2.5l6.8-7.8L2.1 3.5h6l4.2 5.5 4.9-5.5zm-1 15.3h1.6L7.9 5.1H6.2l10 13.7z" />
      </svg>
    );
  }

  if (t.includes("youtube")) {
    return (
      <svg viewBox="0 0 24 24" fill="currentColor" className={`text-white ${className}`}>
        <path d="M21.6 7.2a2.6 2.6 0 0 0-1.8-1.8C18.2 5 12 5 12 5s-6.2 0-7.8.4A2.6 2.6 0 0 0 2.4 7.2C2 8.8 2 12 2 12s0 3.2.4 4.8a2.6 2.6 0 0 0 1.8 1.8C5.8 19 12 19 12 19s6.2 0 7.8-.4a2.6 2.6 0 0 0 1.8-1.8c.4-1.6.4-4.8.4-4.8s0-3.2-.4-4.8zM10 15V9l5.2 3L10 15z" />
      </svg>
    );
  }

  if (t.includes("linkedin")) {
    return (
      <svg viewBox="0 0 24 24" fill="currentColor" className={`text-white ${className}`}>
        <path d="M4.98 3.5a2.5 2.5 0 1 1 0 5 2.5 2.5 0 0 1 0-5zM3 9.75h4v11H3v-11zm6.5 0h3.8v1.6h.06c.53-.95 1.83-1.95 3.77-1.95 4.03 0 4.77 2.5 4.77 5.75v5.6h-4v-4.96c0-1.18-.02-2.7-1.7-2.7-1.7 0-1.95 1.28-1.95 2.6v5.06h-4v-11z" />
      </svg>
    );
  }

  return <Globe className={`text-white ${className}`} />;
}

/**
 * Reach World Signature Official Logo
 */
export function ReachWorldLogo({
  className = "w-44 h-auto",
}: {
  className?: string;
  layout?: "stacked" | "horizontal";
}) {
  return (
    <div className={`flex flex-col items-center justify-center select-none ${className}`}>
      <img
        src="/reach-world-logo.png"
        alt="Reach World"
        className="w-full h-auto object-contain brightness-0 invert drop-shadow-[0_8px_24px_rgba(0,0,0,0.6)]"
      />
    </div>
  );
}
