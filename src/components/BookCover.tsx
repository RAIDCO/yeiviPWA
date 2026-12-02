"use client";

import React, { useState } from "react";

interface BookCoverProps {
  title: string;
  author: string;
  coverUrl: string | null;
  size?: "sm" | "md" | "lg";
}

const SPINE_PALETTES = [
  { bg: "#2B3A4A", accent: "#B5563C", text: "#FAF8F4" },
  { bg: "#3E4E43", accent: "#D4A36A", text: "#FAF8F4" },
  { bg: "#5B3D37", accent: "#E3B891", text: "#FAF8F4" },
  { bg: "#3F4659", accent: "#C98D63", text: "#FAF8F4" },
];

function pickPalette(seed: string) {
  let hash = 0;
  for (let i = 0; i < seed.length; i++) {
    hash = (hash * 31 + seed.charCodeAt(i)) % 997;
  }
  return SPINE_PALETTES[Math.abs(hash) % SPINE_PALETTES.length];
}

export function BookCover({
  title,
  author,
  coverUrl,
  size = "md",
}: BookCoverProps) {
  const [failed, setFailed] = useState(false);

  const dims =
    size === "sm"
      ? "w-12 h-[70px]"
      : size === "lg"
        ? "w-20 h-[116px]"
        : "w-16 h-[94px]";

  if (coverUrl && !failed) {
    return (
      <div
        className={`${dims} rounded-lg overflow-hidden shrink-0 border border-[#E5DFD3] bg-[#F1EDE4] shadow-xs`}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={coverUrl}
          alt={`Portada de ${title}`}
          loading="lazy"
          onError={() => setFailed(true)}
          className="w-full h-full object-cover"
        />
      </div>
    );
  }

  // Classy clothbound fallback when offline or book has no cover image
  const palette = pickPalette(title);
  return (
    <div
      className={`${dims} rounded-lg shrink-0 p-2 flex flex-col justify-between relative overflow-hidden shadow-xs`}
      style={{ backgroundColor: palette.bg, color: palette.text }}
      aria-label={`Portada de ${title}`}
    >
      <span
        className="w-1 inset-y-0 left-1.5 absolute opacity-25"
        style={{ backgroundColor: palette.text }}
      />
      <span
        className="w-2.5 h-4 absolute top-0 right-2 rounded-b-xs"
        style={{ backgroundColor: palette.accent }}
      />
      <span className="font-serif text-[10px] leading-tight font-medium line-clamp-3 pl-1.5 pr-2">
        {title}
      </span>
      <span className="text-[8px] opacity-75 truncate pl-1.5">{author}</span>
    </div>
  );
}
