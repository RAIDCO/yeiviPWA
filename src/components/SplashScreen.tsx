"use client";

import React from "react";

export function SplashScreen({ visible }: { visible: boolean }) {
  if (!visible) return null;

  return (
    <div
      role="status"
      aria-label="Cargando Estante"
      className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-[#FAF8F4] px-6"
    >
      <div className="w-16 h-16 rounded-2xl bg-[#2B3A4A] shadow-lg shadow-[#2B3A4A]/15 flex items-center justify-center mb-4">
        <svg viewBox="0 0 120 120" className="w-10 h-10" aria-hidden="true">
          <rect x="26" y="20" width="68" height="80" rx="10" fill="#FAF8F4" />
          <rect x="37" y="20" width="4" height="80" fill="#E4DFD4" />
          <path d="M 67 20 L 83 20 L 83 47 L 75 41 L 67 47 Z" fill="#B5563C" />
        </svg>
      </div>
      <h1 className="font-serif text-3xl text-[#1E262F] tracking-tight">
        Estante
      </h1>
      <p className="text-xs text-[#5D656E] mt-1">
        Tu biblioteca personal, disponible incluso sin señal
      </p>
    </div>
  );
}
