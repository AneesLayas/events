"use client";

import { useState, useRef, useCallback, useEffect } from "react";
import { Html5Qrcode, Html5QrcodeSupportedFormats } from "html5-qrcode";
import { signOutAction as signOut } from "@/components/layout/auth-actions";

interface ScannerAppProps {
  user: { id: string; name: string; role: string };
}

interface ValidateResponse {
  ok: boolean;
  result: string;
  message?: string;
  registration?: {
    id: string;
    status: string;
    scheduledDays: {
      id: string;
      attendanceDate: string;
      checkedInAt: string | null;
      checkedInByName: string | null;
    }[];
  };
  doctor?: {
    id: string;
    name: string;
    specialty: string | null;
    photoUrl: string | null;
    whatsappNumber: string;
  };
  event?: {
    id: string;
    name: string;
    timezone: string;
  };
}

type ScanState =
  | { phase: "scanning" }
  | { phase: "validating" }
  | { phase: "confirm"; data: ValidateResponse; token: string }
  | { phase: "done"; data: ValidateResponse }
  | { phase: "error"; message: string; data?: ValidateResponse };

export function ScannerApp({ user }: ScannerAppProps) {
  const [state, setState] = useState<ScanState>({ phase: "scanning" });
  const stateRef = useRef(state.phase);
  useEffect(() => { stateRef.current = state.phase; }, [state.phase]);
  const cooldownRef = useRef(false);
  const lastScannedRef = useRef<{ token: string; time: number } | null>(null);
  const [manualMode, setManualMode] = useState(false);
  const [manualToken, setManualToken] = useState("");
  const [online, setOnline] = useState(true);
  const [pendingQueue, setPendingQueue] = useState<string[]>([]);
  const scannerRef = useRef<Html5Qrcode | null>(null);
  const scannerDivId = "qr-reader";

  // Online/offline tracking
  useEffect(() => {
    const update = () => setOnline(navigator.onLine);
    update();
    window.addEventListener("online", update);
    window.addEventListener("offline", update);
    return () => {
      window.removeEventListener("online", update);
      window.removeEventListener("offline", update);
    };
  }, []);

  // Load pending queue from IndexedDB on mount
  useEffect(() => {
    loadQueue().then(setPendingQueue);
  }, []);

  // Start camera scanner
  useEffect(() => {
    if (manualMode) return;
    let mounted = true;

    const start = async () => {
      try {
        const scanner = new Html5Qrcode(scannerDivId, {
          formatsToSupport: [Html5QrcodeSupportedFormats.QR_CODE],
          verbose: false
        });
        scannerRef.current = scanner;
        await scanner.start(
          { facingMode: "environment" },
          { fps: 10 },
          (decoded) => {
            if (!mounted || stateRef.current !== "scanning" || cooldownRef.current) return;
            
            const now = Date.now();
            if (lastScannedRef.current && lastScannedRef.current.token === decoded) {
              if (now - lastScannedRef.current.time < 5000) {
                return; // Ignore exact same QR code for 5 seconds
              }
            }
            lastScannedRef.current = { token: decoded, time: now };
            handleToken(decoded);
          },
          () => {}
        );
      } catch (e) {
        console.error("Camera error:", e);
      }
    };
    start();

    return () => {
      mounted = false;
      if (scannerRef.current) {
        try {
          if (scannerRef.current.isScanning) {
            scannerRef.current.stop().catch(() => {});
          }
        } catch (e) {
          // Ignore synchronous throw if not scanning
        }
        try {
          scannerRef.current.clear();
        } catch (e) {}
        scannerRef.current = null;
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [manualMode]);

  const handleToken = useCallback(async (token: string) => {
    setState({ phase: "validating" });

    if (!navigator.onLine) {
      // Queue offline — will sync when back online
      await addToQueue(token);
      setPendingQueue(await loadQueue());
      setState({ phase: "error", message: "Offline — scan queued. Will sync when back online." });
      setTimeout(() => setState({ phase: "scanning" }), 2000);
      return;
    }

    try {
      const res = await fetch("/api/checkin/validate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token }),
      });
      const data: ValidateResponse = await res.json();

      if (data.result === "SUCCESS") {
        setState({ phase: "confirm", data, token });
      } else if (data.result === "ALREADY_CHECKED_IN") {
        setState({ phase: "done", data });
      } else {
        setState({ phase: "error", message: data.message || "Cannot check in", data });
      }
    } catch {
      // Network failed — queue it
      await addToQueue(token);
      setPendingQueue(await loadQueue());
      setState({ phase: "error", message: "Network error — scan queued for sync." });
      setTimeout(() => setState({ phase: "scanning" }), 2000);
    }
  }, [state.phase]);

  const handleConfirm = async () => {
    if (state.phase !== "confirm") return;
    const attendanceId = state.data.registration!.id;
    const token = state.token;
    try {
      const res = await fetch("/api/checkin/confirm", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ attendanceId, method: "QR_SCAN", token }),
      });
      const data: ValidateResponse = await res.json();
      setState({ phase: "done", data });
    } catch {
      setState({ phase: "error", message: "Confirm failed — try again" });
    }
  };

  const handleManualSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!manualToken.trim()) return;
    handleToken(manualToken.trim());
    setManualToken("");
  };

  const reset = () => {
    cooldownRef.current = true;
    setState({ phase: "scanning" });
    setTimeout(() => { cooldownRef.current = false; }, 1500);
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col">
      {/* Header */}
      <header className="bg-white border-b border-slate-200 px-5 py-4 flex items-center justify-between sticky top-0 z-10 shadow-sm">
        <div>
          <h1 className="text-lg font-bold tracking-tight text-slate-900">
            Med Rep Scanner
          </h1>
          <p className="text-sm text-slate-500 mt-0.5">{user.name} · {user.role}</p>
        </div>
        <div className="flex flex-col items-end gap-2">
          <div className="flex gap-2 items-center">
            <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium ${
              online
                ? "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-600/20"
                : "bg-red-50 text-red-700 ring-1 ring-red-600/20"
            }`}>
              <span className={`size-1.5 rounded-full ${online ? "bg-emerald-500" : "bg-red-500"}`} />
              {online ? "Online" : "Offline"}
            </span>
            {pendingQueue.length > 0 && (
              <span className="inline-flex items-center rounded-full bg-brand-50 px-2.5 py-0.5 text-xs font-medium text-brand-700 ring-1 ring-brand-600/20">
                {pendingQueue.length} queued
              </span>
            )}
          </div>
          <form action={signOut}>
            <button type="submit" className="text-sm font-medium text-slate-600 hover:text-slate-900 transition-colors">
              Sign Out
            </button>
          </form>
        </div>
      </header>

      <main className="flex-1 w-full max-w-md mx-auto p-5 flex flex-col justify-center space-y-6">

        {/* ── Camera Feed ── */}
        <div className={state.phase === "scanning" && !manualMode ? "block" : "hidden"}>
          <div className="space-y-4">
            <div className="relative rounded-2xl overflow-hidden aspect-square border-4 border-slate-200 bg-black shadow-sm">
              <div id={scannerDivId} className="w-full h-full object-cover" />
              {/* Optional simple overlay could go here, but omitted for maximum stability and clean UI */}
            </div>
            <p className="text-center text-sm font-medium text-slate-500">
              Align the QR code within the frame
            </p>
          </div>
        </div>

        {/* ── Validating spinner ── */}
        {state.phase === "validating" && (
          <div className="flex flex-col items-center justify-center py-24">
            <div className="size-10 border-4 border-slate-200 border-t-brand-600 rounded-full animate-spin mb-4" />
            <p className="text-sm font-medium text-slate-500 uppercase tracking-wider">Validating token...</p>
          </div>
        )}

        {/* ── Confirm identity card ── */}
        {state.phase === "confirm" && state.data.doctor && (
          <div className="rounded-2xl bg-white p-6 space-y-6 border border-slate-200 shadow-sm">
            <p className="text-xs font-bold uppercase tracking-widest text-slate-500 text-center">Confirm Identity</p>
            
            <div className="flex flex-col items-center gap-4 text-center">
              {state.data.doctor.photoUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={state.data.doctor.photoUrl}
                  alt={state.data.doctor.name}
                  className="size-24 rounded-full object-cover ring-4 ring-slate-50 shadow-sm"
                />
              ) : (
                <div className="size-24 rounded-full bg-brand-50 flex items-center justify-center text-3xl font-bold text-brand-700 shadow-sm">
                  {state.data.doctor.name.charAt(0)}
                </div>
              )}
              
              <div>
                <p className="text-xl font-bold text-slate-900">{state.data.doctor.name}</p>
                {state.data.doctor.specialty && (
                  <p className="text-sm font-medium text-slate-500 mt-1">{state.data.doctor.specialty}</p>
                )}
                <p className="text-sm text-slate-500 font-mono mt-1">{state.data.doctor.whatsappNumber}</p>
              </div>
            </div>

            {state.data.event && (
              <div className="rounded-lg bg-slate-50 px-4 py-3 text-sm text-slate-700 border border-slate-100 text-center font-medium">
                {state.data.event.name}
                <br />
                <span className="text-slate-500 text-xs">
                  {state.data.registration?.scheduledDays.map(d => d.attendanceDate.slice(0, 10)).join(" & ")}
                </span>
              </div>
            )}
            
            <div className="flex flex-col gap-3 pt-2">
              <button
                onClick={handleConfirm}
                className="w-full rounded-lg bg-brand-600 px-4 py-3 text-sm font-semibold text-white shadow transition-colors hover:bg-brand-700"
              >
                Confirm Check-In
              </button>
              <button 
                onClick={reset} 
                className="w-full rounded-lg bg-white border border-slate-200 px-4 py-3 text-sm font-semibold text-slate-700 shadow-sm transition-colors hover:bg-slate-50"
              >
                Cancel
              </button>
            </div>
          </div>
        )}

        {/* ── Success card ── */}
        {state.phase === "done" && state.data.doctor && (
          <div className="rounded-2xl bg-emerald-50 p-8 text-center space-y-6 border border-emerald-100 shadow-sm">
            <div className="size-20 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center mx-auto text-4xl">
              ✓
            </div>
            <div>
              <p className="text-2xl font-bold text-slate-900">{state.data.doctor.name}</p>
              <p className="text-emerald-700 font-medium mt-2">
                {state.data.result === "ALREADY_CHECKED_IN"
                  ? state.data.message || "Already checked in"
                  : "Attendance successfully recorded!"}
              </p>
            </div>
            <button 
              onClick={reset} 
              className="w-full rounded-lg bg-emerald-600 px-4 py-3 text-sm font-semibold text-white shadow transition-colors hover:bg-emerald-700"
            >
              Scan Next
            </button>
          </div>
        )}

        {/* ── Error card ── */}
        {state.phase === "error" && (
          <div className="rounded-2xl bg-red-50 p-8 text-center space-y-6 border border-red-100 shadow-sm">
            <div className="size-20 rounded-full bg-red-100 text-red-600 flex items-center justify-center mx-auto text-4xl">
              ✗
            </div>
            <div>
              <p className="text-lg font-bold text-slate-900">{state.message}</p>
              {state.data?.doctor && (
                <p className="text-sm font-medium text-red-700 mt-2">Doctor: {state.data.doctor.name}</p>
              )}
            </div>
            <button 
              onClick={reset} 
              className="w-full rounded-lg bg-red-600 px-4 py-3 text-sm font-semibold text-white shadow transition-colors hover:bg-red-700"
            >
              Try Again
            </button>
          </div>
        )}

        {/* ── Manual token entry ── */}
        <div className="pt-4 mt-auto">
          <div className="border-t border-slate-200 pt-6">
            <button
              onClick={() => { setManualMode(!manualMode); reset(); }}
              className="w-full text-center text-sm font-medium text-slate-500 hover:text-slate-900 transition-colors"
            >
              {manualMode ? "← Back to Camera Scanner" : "Manual token entry instead?"}
            </button>
            {manualMode && (
              <form onSubmit={handleManualSubmit} className="mt-4 space-y-3">
                <input
                  type="text"
                  placeholder="Paste QR token string..."
                  value={manualToken}
                  onChange={(e) => setManualToken(e.target.value)}
                  className="h-12 w-full rounded-lg border border-slate-200 bg-white px-4 text-sm text-slate-900 placeholder:text-slate-400 focus:border-brand-500 focus:outline-none focus:ring-1 focus:ring-brand-500"
                />
                <button
                  type="submit"
                  disabled={!manualToken.trim()}
                  className="w-full rounded-lg bg-brand-600 px-4 py-3 text-sm font-semibold text-white shadow transition-colors hover:bg-brand-700 disabled:opacity-50"
                >
                  Validate Token
                </button>
              </form>
            )}
          </div>
        </div>

        {/* ── Offline sync banner ── */}
        {pendingQueue.length > 0 && online && (
          <div className="rounded-xl border border-brand-200 bg-brand-50 p-4 shadow-sm mt-4">
            <div className="flex items-center justify-between mb-3">
              <p className="text-sm font-semibold text-brand-900">
                {pendingQueue.length} pending offline scan(s)
              </p>
            </div>
            <SyncQueueButton onSynced={() => { loadQueue().then(setPendingQueue); }} />
          </div>
        )}
      </main>
    </div>
  );
}

function SyncQueueButton({ onSynced }: { onSynced: () => void }) {
  const [syncing, setSyncing] = useState(false);
  const handleSync = async () => {
    setSyncing(true);
    const queue = await loadQueue();
    for (const token of queue) {
      try {
        const validateRes = await fetch("/api/checkin/validate", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ token }),
        });
        const data: ValidateResponse = await validateRes.json();
        
        if (data.result === "SUCCESS" && data.registration) {
          await fetch("/api/checkin/confirm", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ attendanceId: data.registration.id, method: "QR_SCAN", token }),
          });
        }
        await removeFromQueue(token);
      } catch { /* keep in queue */ }
    }
    setSyncing(false);
    onSynced();
  };
  return (
    <button 
      onClick={handleSync} 
      disabled={syncing} 
      className="w-full rounded-md bg-brand-600 px-3 py-2 text-sm font-medium text-white transition-colors hover:bg-brand-700 disabled:opacity-50 shadow-sm"
    >
      {syncing ? "Syncing..." : "Sync Now"}
    </button>
  );
}

// --- IndexedDB offline queue ---
const DB_NAME = "scanner-queue";
const STORE = "pending-tokens";

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => {
      req.result.createObjectStore(STORE);
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function addToQueue(token: string): Promise<void> {
  const db = await openDb();
  const tx = db.transaction(STORE, "readwrite");
  const existing = (await loadQueue());
  if (!existing.includes(token)) {
    tx.objectStore(STORE).add(token, token);
  }
  return new Promise((res) => { tx.oncomplete = () => res(); });
}

async function removeFromQueue(token: string): Promise<void> {
  const db = await openDb();
  const tx = db.transaction(STORE, "readwrite");
  tx.objectStore(STORE).delete(token);
  return new Promise((res) => { tx.oncomplete = () => res(); });
}

async function loadQueue(): Promise<string[]> {
  try {
    const db = await openDb();
    const tx = db.transaction(STORE, "readonly");
    return new Promise((resolve) => {
      const req = tx.objectStore(STORE).getAll();
      req.onsuccess = () => resolve(req.result as string[]);
      req.onerror = () => resolve([]);
    });
  } catch {
    return [];
  }
}
