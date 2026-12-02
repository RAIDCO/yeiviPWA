"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";

interface InstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

export interface CacheBucket {
  name: string;
  count: number;
}

interface PwaContextValue {
  isOnline: boolean;
  isStandalone: boolean;
  isIos: boolean;
  canInstall: boolean;
  swActive: boolean;
  swVersion: string;
  swCaches: CacheBucket[];
  updateAvailable: boolean;
  installApp: () => Promise<"accepted" | "dismissed" | "unavailable">;
  applyUpdate: () => void;
  checkUpdate: () => Promise<boolean>;
  refreshSwInfo: () => Promise<void>;
  onReconnectSync: (fn: () => void) => () => void;
}

const PwaContext = createContext<PwaContextValue | null>(null);

export function PwaProvider({ children }: { children: React.ReactNode }) {
  const [isOnline, setIsOnline] = useState(true);
  const [isStandalone, setIsStandalone] = useState(false);
  const [isIos, setIsIos] = useState(false);
  const [canInstall, setCanInstall] = useState(false);
  const [swActive, setSwActive] = useState(false);
  const [swVersion, setSwVersion] = useState("estante-v1.0.0");
  const [swCaches, setSwCaches] = useState<CacheBucket[]>([]);
  const [updateAvailable, setUpdateAvailable] = useState(false);

  const installRef = useRef<InstallPromptEvent | null>(null);
  const regRef = useRef<ServiceWorkerRegistration | null>(null);
  const syncCallbacksRef = useRef<Set<() => void>>(new Set());

  const fireSync = useCallback(() => {
    syncCallbacksRef.current.forEach((cb) => cb());
  }, []);

  const refreshSwInfo = useCallback(async () => {
    if (typeof window === "undefined") return;
    const worker = navigator.serviceWorker?.controller || regRef.current?.active;

    if (worker) {
      try {
        const info = await new Promise<{ version: string; caches: CacheBucket[] }>(
          (resolve, reject) => {
            const channel = new MessageChannel();
            const timer = setTimeout(() => reject(new Error("timeout")), 1500);
            channel.port1.onmessage = (e) => {
              clearTimeout(timer);
              resolve(e.data);
            };
            worker.postMessage({ type: "GET_INFO" }, [channel.port2]);
          }
        );
        setSwVersion(info.version);
        setSwCaches(info.caches || []);
        setSwActive(true);
        return;
      } catch {
        // Fall through to Cache Storage API
      }
    }

    if ("caches" in window) {
      const names = await caches.keys().catch(() => []);
      const buckets = await Promise.all(
        names.map(async (name) => {
          const c = await caches.open(name);
          const keys = await c.keys();
          return { name, count: keys.length };
        })
      );
      setSwCaches(buckets);
    }
  }, []);

  useEffect(() => {
    if (typeof window === "undefined") return;

    setIsOnline(navigator.onLine);
    setIsStandalone(
      window.matchMedia("(display-mode: standalone)").matches ||
        (navigator as Navigator & { standalone?: boolean }).standalone === true
    );
    setIsIos(/iPad|iPhone|iPod/.test(navigator.userAgent));

    const onOnline = () => {
      setIsOnline(true);
      fireSync();
    };
    const onOffline = () => setIsOnline(false);

    const onBeforeInstall = (e: Event) => {
      e.preventDefault();
      installRef.current = e as InstallPromptEvent;
      setCanInstall(true);
    };

    const onInstalled = () => {
      installRef.current = null;
      setCanInstall(false);
      setIsStandalone(true);
    };

    window.addEventListener("online", onOnline);
    window.addEventListener("offline", onOffline);
    window.addEventListener("beforeinstallprompt", onBeforeInstall);
    window.addEventListener("appinstalled", onInstalled);

    let reloaded = false;
    const onControllerChange = () => {
      if (reloaded) return;
      reloaded = true;
      window.location.reload();
    };

    const onSwMessage = (e: MessageEvent) => {
      if (e.data?.type === "SYNC_NOW") fireSync();
    };

    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.addEventListener(
        "controllerchange",
        onControllerChange
      );
      navigator.serviceWorker.addEventListener("message", onSwMessage);

      navigator.serviceWorker
        .register("/sw.js", { scope: "/" })
        .then((reg) => {
          regRef.current = reg;
          setSwActive(Boolean(reg.active));

          if (reg.waiting && navigator.serviceWorker.controller) {
            setUpdateAvailable(true);
          }

          reg.addEventListener("updatefound", () => {
            const installing = reg.installing;
            if (!installing) return;
            installing.addEventListener("statechange", () => {
              if (
                installing.state === "installed" &&
                navigator.serviceWorker.controller
              ) {
                setUpdateAvailable(true);
              }
              if (installing.state === "activated") {
                setSwActive(true);
                refreshSwInfo();
              }
            });
          });

          setTimeout(refreshSwInfo, 350);
        })
        .catch(() => setSwActive(false));
    }

    return () => {
      window.removeEventListener("online", onOnline);
      window.removeEventListener("offline", onOffline);
      window.removeEventListener("beforeinstallprompt", onBeforeInstall);
      window.removeEventListener("appinstalled", onInstalled);
      if ("serviceWorker" in navigator) {
        navigator.serviceWorker.removeEventListener(
          "controllerchange",
          onControllerChange
        );
        navigator.serviceWorker.removeEventListener("message", onSwMessage);
      }
    };
  }, [fireSync, refreshSwInfo]);

  const installApp = useCallback(async () => {
    if (!installRef.current) return "unavailable" as const;
    await installRef.current.prompt();
    const { outcome } = await installRef.current.userChoice;
    if (outcome === "accepted") {
      installRef.current = null;
      setCanInstall(false);
    }
    return outcome;
  }, []);

  const applyUpdate = useCallback(() => {
    if (regRef.current?.waiting) {
      regRef.current.waiting.postMessage({ type: "SKIP_WAITING" });
    } else {
      window.location.reload();
    }
  }, []);

  const checkUpdate = useCallback(async () => {
    if (!regRef.current) return false;
    try {
      await regRef.current.update();
      await refreshSwInfo();
      return Boolean(regRef.current.waiting);
    } catch {
      return false;
    }
  }, [refreshSwInfo]);

  const onReconnectSync = useCallback((fn: () => void) => {
    syncCallbacksRef.current.add(fn);
    return () => {
      syncCallbacksRef.current.delete(fn);
    };
  }, []);

  return (
    <PwaContext.Provider
      value={{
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
        refreshSwInfo,
        onReconnectSync,
      }}
    >
      {children}
    </PwaContext.Provider>
  );
}

export function usePwa() {
  const ctx = useContext(PwaContext);
  if (!ctx) throw new Error("usePwa must be inside PwaProvider");
  return ctx;
}
