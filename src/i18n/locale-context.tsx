"use client";

import { createContext, useContext, useState, useEffect, ReactNode } from "react";

export type Locale = "en" | "ar";

const dictionaries: Record<Locale, unknown> = {
  en: {},
  ar: {},
};

interface LocaleContextValue {
  locale: Locale;
  setLocale: (l: Locale) => void;
  dir: "ltr" | "rtl";
  t: (key: string, params?: Record<string, string>) => string;
}

const LocaleContext = createContext<LocaleContextValue | null>(null);

// Removed global translations variable

export function LocaleProvider({
  children,
  initialLocale = "en",
  messages,
}: {
  children: ReactNode;
  initialLocale?: Locale;
  messages: { en: Record<string, unknown>; ar: Record<string, unknown> };
}) {
  const [locale, setLocaleState] = useState<Locale>(initialLocale);

  useEffect(() => {
    const stored = localStorage.getItem("locale") as Locale | null;
    if (stored === "en" || stored === "ar") {
      setLocaleState(stored);
    }
  }, []);

  const setLocale = (l: Locale) => {
    setLocaleState(l);
    localStorage.setItem("locale", l);
    document.documentElement.lang = l;
    document.documentElement.dir = l === "ar" ? "rtl" : "ltr";
  };

  // Set dir on mount
  useEffect(() => {
    document.documentElement.lang = locale;
    document.documentElement.dir = locale === "ar" ? "rtl" : "ltr";
  }, [locale]);

  const t = (key: string, params?: Record<string, string>): string => {
    const parts = key.split(".");
    let val: unknown = messages[locale];
    for (const part of parts) {
      if (val && typeof val === "object" && part in val) {
        val = (val as Record<string, unknown>)[part];
      } else {
        return key; // fallback to key
      }
    }
    let result = typeof val === "string" ? val : key;
    if (params) {
      for (const [k, v] of Object.entries(params)) {
        result = result.replace(`{${k}}`, v);
      }
    }
    return result;
  };

  return (
    <LocaleContext.Provider value={{ locale, setLocale, dir: locale === "ar" ? "rtl" : "ltr", t }}>
      {children}
    </LocaleContext.Provider>
  );
}

export function useLocale() {
  const ctx = useContext(LocaleContext);
  if (!ctx) {
    // Fallback when no provider (e.g., during SSR of unmounted components)
    return {
      locale: "en" as Locale,
      setLocale: () => {},
      dir: "ltr" as const,
      t: (key: string) => key,
    };
  }
  return ctx;
}

// Suppress unused warning
void dictionaries;
