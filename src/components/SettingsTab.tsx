"use client";

import React, { useState } from "react";
import {
  CheckCircle2,
  Database,
  Download,
  FileDown,
  Globe,
  Loader2,
  LogOut,
  RefreshCw,
  ShieldCheck,
  Smartphone,
  User,
  Wifi,
  WifiOff,
} from "lucide-react";
import { usePwa } from "./PwaContext";
import type { UserProfileDTO } from "@/lib/types";

interface SettingsTabProps {
  profile: UserProfileDTO | null;
  totalBooks: number;
  pendingCount: number;
  syncing: boolean;
  onSaveGoal: (goal: number) => Promise<void>;
  onSyncNow: () => Promise<void>;
  onExportCsv: () => void;
  onAuthChanged: () => Promise<void>;
  onToast: (msg: string) => void;
}

export function SettingsTab({
  profile,
  totalBooks,
  pendingCount,
  syncing,
  onSaveGoal,
  onSyncNow,
  onExportCsv,
  onAuthChanged,
  onToast,
}: SettingsTabProps) {
  const {
    isOnline,
    isStandalone,
    isIos,
    canInstall,
    swActive,
    swVersion,
    swCaches,
    updateAvailable,
    installApp,
    applyUpdate,
    checkUpdate,
  } = usePwa();

  const [goalStr, setGoalStr] = useState(String(profile?.annualGoal ?? 12));
  const [savingGoal, setSavingGoal] = useState(false);

  const [authMode, setAuthMode] = useState<"closed" | "login" | "register">(
    "closed"
  );
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [authBusy, setAuthBusy] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const [dbCheck, setDbCheck] = useState<string | null>(null);
  const [apiCheck, setApiCheck] = useState<string | null>(null);
  const [checkingDb, setCheckingDb] = useState(false);
  const [checkingApi, setCheckingApi] = useState(false);
  const [checkingUpdate, setCheckingUpdate] = useState(false);

  const cachedTotal = swCaches.reduce((sum, b) => sum + b.count, 0);

  async function handleGoalSubmit(e: React.FormEvent) {
    e.preventDefault();
    const val = Number.parseInt(goalStr, 10);
    if (Number.isNaN(val) || val < 1 || val > 365) {
      onToast("Elige una meta entre 1 y 365 libros al año.");
      return;
    }
    setSavingGoal(true);
    try {
      await onSaveGoal(val);
    } finally {
      setSavingGoal(false);
    }
  }

  async function handleAuthSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!isOnline) {
      setAuthError("Necesitas conexión a internet para cambiar de cuenta.");
      return;
    }
    setAuthBusy(true);
    setAuthError(null);
    try {
      const url =
        authMode === "login" ? "/api/auth/login" : "/api/auth/register";
      const body =
        authMode === "login"
          ? { email, password }
          : { name, email, password, annualGoal: Number(goalStr) || 12 };

      const res = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Error al iniciar sesión");

      setAuthMode("closed");
      setName("");
      setEmail("");
      setPassword("");
      await onAuthChanged();
      onToast(`Bienvenido, ${data.profile.name}.`);
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : "Error inesperado");
    } finally {
      setAuthBusy(false);
    }
  }

  async function handleLogout() {
    await fetch("/api/auth/logout", { method: "POST" }).catch(() => {});
    await onAuthChanged();
    onToast("Volviste a la biblioteca de demostración.");
  }

  async function handleTestDb() {
    setCheckingDb(true);
    try {
      const res = await fetch("/api/health", { cache: "no-store" });
      const data = await res.json();
      if (!res.ok || !data.ok) throw new Error();
      setDbCheck(
        `Conectada · ${data.latencyMs} ms · ${data.totalBooks} libros en Supabase`
      );
    } catch {
      setDbCheck("Sin conexión con Supabase (usando IndexedDB local)");
    } finally {
      setCheckingDb(false);
    }
  }

  async function handleTestApi() {
    setCheckingApi(true);
    const t0 = performance.now();
    try {
      const res = await fetch("/api/search?q=principito", { cache: "no-store" });
      const data = await res.json();
      if (!res.ok) throw new Error();
      const ms = Math.round(performance.now() - t0);
      setApiCheck(
        `Open Library OK · ${ms} ms · ${data.results?.length ?? 0} resultados`
      );
    } catch {
      setApiCheck("API externa no disponible sin conexión");
    } finally {
      setCheckingApi(false);
    }
  }

  async function handleCheckUpdate() {
    setCheckingUpdate(true);
    const found = await checkUpdate();
    setCheckingUpdate(false);
    onToast(
      found
        ? "Hay una nueva versión lista para activar."
        : "Ya tienes la versión más reciente."
    );
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="font-serif text-2xl text-[#1E262F] tracking-tight">
            Ajustes y Estado PWA
          </h2>
          <p className="text-xs text-[#5D656E] mt-0.5">
            Meta de lectura, cuenta personal y verificación offline
          </p>
        </div>

        <button
          type="button"
          onClick={onExportCsv}
          disabled={totalBooks === 0}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-[#DFD9CC] bg-white text-xs font-semibold text-[#1E262F] hover:bg-[#F3EFE7] disabled:opacity-45"
        >
          <FileDown className="w-3.5 h-3.5 text-[#2B3A4A]" />
          Exportar biblioteca CSV
        </button>
      </div>

      {/* 1. Annual Reading Goal */}
      <section className="rounded-2xl bg-white border border-[#E7E2D8] p-5">
        <h3 className="text-sm font-semibold text-[#1E262F]">
          Meta de lectura anual
        </h3>
        <p className="text-xs text-[#5D656E] mt-0.5 mb-3">
          ¿Cuántos libros te gustaría terminar este año?
        </p>

        <form onSubmit={handleGoalSubmit} className="flex gap-2.5 max-w-sm">
          <input
            type="number"
            min="1"
            max="365"
            value={goalStr}
            onChange={(e) => setGoalStr(e.target.value)}
            className="w-28 rounded-xl border border-[#DFD9CC] bg-[#FAF8F4] px-3.5 py-2.5 text-sm font-semibold tabular-nums text-[#1E262F] focus:bg-white focus:outline-none focus:border-[#2B3A4A]"
          />
          <button
            type="submit"
            disabled={savingGoal}
            className="px-4 py-2.5 rounded-xl bg-[#2B3A4A] text-white text-xs font-semibold hover:bg-[#1E2B38] disabled:opacity-60"
          >
            {savingGoal ? "Guardando..." : "Guardar meta"}
          </button>
        </form>
      </section>

      {/* 2. Simple Account */}
      <section className="rounded-2xl bg-white border border-[#E7E2D8] p-5 space-y-3">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-[#EDF1F5] text-[#2B3A4A] flex items-center justify-center">
              <User className="w-5 h-5" />
            </div>
            <div>
              <div className="text-sm font-semibold text-[#1E262F]">
                {profile?.name || "Alex Rivera"}
              </div>
              <div className="text-xs text-[#5D656E]">
                {profile?.isLoggedIn
                  ? profile.email
                  : "Biblioteca de demostración · demo@estante.app"}
              </div>
            </div>
          </div>

          {profile?.isLoggedIn ? (
            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-[#DFD9CC] text-xs font-semibold text-[#5D656E] hover:bg-[#F3EFE7]"
            >
              <LogOut className="w-3.5 h-3.5" />
              Salir
            </button>
          ) : (
            <button
              type="button"
              onClick={() =>
                setAuthMode(authMode === "closed" ? "login" : "closed")
              }
              className="px-3.5 py-2 rounded-xl border border-[#DFD9CC] bg-[#FAF8F4] text-xs font-semibold text-[#1E262F] hover:bg-[#F1ECE2]"
            >
              {authMode === "closed" ? "Usar mi cuenta" : "Cerrar"}
            </button>
          )}
        </div>

        {authMode !== "closed" && (
          <form
            onSubmit={handleAuthSubmit}
            className="pt-3 border-t border-[#EFEAE0] space-y-3"
          >
            {authError && (
              <div className="px-3 py-2 rounded-xl bg-[#FDF0EE] text-[#A23B35] text-xs">
                {authError}
              </div>
            )}

            {authMode === "register" && (
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Tu nombre"
                className="w-full rounded-xl border border-[#DFD9CC] bg-[#FAF8F4] px-3.5 py-2 text-xs focus:bg-white focus:outline-none focus:border-[#2B3A4A]"
              />
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="correo@ejemplo.com"
                className="w-full rounded-xl border border-[#DFD9CC] bg-[#FAF8F4] px-3.5 py-2 text-xs focus:bg-white focus:outline-none focus:border-[#2B3A4A]"
              />
              <input
                type="password"
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Contraseña (mín. 6)"
                className="w-full rounded-xl border border-[#DFD9CC] bg-[#FAF8F4] px-3.5 py-2 text-xs focus:bg-white focus:outline-none focus:border-[#2B3A4A]"
              />
            </div>

            <div className="flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => {
                  setAuthMode(authMode === "login" ? "register" : "login");
                  setAuthError(null);
                }}
                className="text-xs text-[#B5563C] font-semibold hover:underline"
              >
                {authMode === "login"
                  ? "Crear cuenta nueva"
                  : "Ya tengo una cuenta"}
              </button>

              <button
                type="submit"
                disabled={authBusy}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#2B3A4A] text-white text-xs font-semibold hover:bg-[#1E2B38] disabled:opacity-60"
              >
                {authBusy && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                {authMode === "login" ? "Entrar" : "Registrarme"}
              </button>
            </div>
          </form>
        )}
      </section>

      {/* 3. Clear PWA Status */}
      <section className="rounded-2xl bg-white border border-[#E7E2D8] p-5 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-semibold text-[#1E262F]">
              Estado de la Aplicación Web Progresiva
            </h3>
            <p className="text-xs text-[#5D656E] mt-0.5">
              Sincronización offline, Service Worker, Supabase y Open Library
            </p>
          </div>
          <span
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold ${
              isOnline
                ? "bg-[#EBF5F0] text-[#245C46]"
                : "bg-[#FBF0EC] text-[#9A4C34]"
            }`}
          >
            {isOnline ? (
              <Wifi className="w-3.5 h-3.5" />
            ) : (
              <WifiOff className="w-3.5 h-3.5" />
            )}
            {isOnline ? "En línea" : "Sin conexión"}
          </span>
        </div>

        <div className="divide-y divide-[#EFEAE0] rounded-xl border border-[#E7E2D8] bg-[#FAF8F4] text-xs">
          {/* IndexedDB Sync */}
          <div className="p-3.5 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <RefreshCw className="w-4 h-4 text-[#2B3A4A] shrink-0" />
              <div>
                <div className="font-semibold text-[#1E262F]">
                  Almacenamiento local y cola offline (IndexedDB)
                </div>
                <div className="text-[#5D656E]">
                  {pendingCount === 0
                    ? `${totalBooks} libros sincronizados al día`
                    : `${pendingCount} cambio${pendingCount > 1 ? "s" : ""} esperando reconexión`}
                </div>
              </div>
            </div>
            <button
              type="button"
              disabled={!isOnline || syncing || pendingCount === 0}
              onClick={onSyncNow}
              className="px-3 py-1.5 rounded-lg bg-[#2B3A4A] text-white font-semibold disabled:opacity-40 shrink-0"
            >
              {syncing ? "Sincronizando..." : "Sincronizar"}
            </button>
          </div>

          {/* Supabase DB Check */}
          <div className="p-3.5 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <Database className="w-4 h-4 text-[#2B3A4A] shrink-0" />
              <div>
                <div className="font-semibold text-[#1E262F]">
                  Base de datos remota (Supabase)
                </div>
                <div className="text-[#5D656E]">
                  {dbCheck || "PostgreSQL vía Supavisor Pooler (:6543)"}
                </div>
              </div>
            </div>
            <button
              type="button"
              disabled={checkingDb}
              onClick={handleTestDb}
              className="px-3 py-1.5 rounded-lg border border-[#DFD9CC] bg-white text-[#1E262F] font-semibold hover:bg-[#F3EFE7] shrink-0"
            >
              {checkingDb ? "Probando..." : "Probar BD"}
            </button>
          </div>

          {/* Open Library API Check */}
          <div className="p-3.5 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <Globe className="w-4 h-4 text-[#2B3A4A] shrink-0" />
              <div>
                <div className="font-semibold text-[#1E262F]">
                  API externa (Open Library)
                </div>
                <div className="text-[#5D656E]">
                  {apiCheck || "Búsqueda de catálogo y portadas en caché"}
                </div>
              </div>
            </div>
            <button
              type="button"
              disabled={checkingApi}
              onClick={handleTestApi}
              className="px-3 py-1.5 rounded-lg border border-[#DFD9CC] bg-white text-[#1E262F] font-semibold hover:bg-[#F3EFE7] shrink-0"
            >
              {checkingApi ? "Probando..." : "Probar API"}
            </button>
          </div>

          {/* Service Worker Info */}
          <div className="p-3.5 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <ShieldCheck className="w-4 h-4 text-[#2B3A4A] shrink-0" />
              <div>
                <div className="font-semibold text-[#1E262F]">
                  Service Worker y caché de portadas
                </div>
                <div className="text-[#5D656E]">
                  {swActive ? "Activo" : "Registrado"} · {swVersion} ·{" "}
                  {cachedTotal} elementos en caché
                </div>
              </div>
            </div>
            <CheckCircle2 className="w-4 h-4 text-[#245C46] shrink-0" />
          </div>
        </div>

        {/* Install & Update Controls */}
        <div className="flex flex-wrap items-center gap-2 pt-1">
          {canInstall && !isStandalone && (
            <button
              type="button"
              onClick={async () => {
                const res = await installApp();
                if (res === "accepted") onToast("Instalando Estante...");
              }}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#2B3A4A] text-white text-xs font-semibold hover:bg-[#1E2B38]"
            >
              <Download className="w-3.5 h-3.5" />
              Instalar aplicación
            </button>
          )}

          {isStandalone && (
            <span className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#EBF5F0] text-[#245C46] text-xs font-semibold">
              <Smartphone className="w-3.5 h-3.5" />
              App instalada en modo independiente
            </span>
          )}

          {updateAvailable ? (
            <button
              type="button"
              onClick={applyUpdate}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#B5563C] text-white text-xs font-semibold"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              Aplicar actualización
            </button>
          ) : (
            <button
              type="button"
              disabled={checkingUpdate}
              onClick={handleCheckUpdate}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-[#DFD9CC] bg-white text-xs font-semibold text-[#1E262F] hover:bg-[#F3EFE7]"
            >
              <RefreshCw
                className={`w-3.5 h-3.5 ${checkingUpdate ? "animate-spin" : ""}`}
              />
              Buscar actualización
            </button>
          )}
        </div>

        {isIos && !isStandalone && (
          <p className="text-[11px] text-[#5D656E] bg-[#FAF8F4] border border-[#E7E2D8] rounded-xl p-3">
            En Safari (iPhone/iPad): toca <strong>Compartir</strong> y elige{" "}
            <strong>Agregar a inicio</strong> para instalar Estante.
          </p>
        )}
      </section>
    </div>
  );
}
