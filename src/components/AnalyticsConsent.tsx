"use client";

import { useEffect, useState } from "react";
import Script from "next/script";
import type { Language } from "@/src/types/content";

const id = process.env.NEXT_PUBLIC_FIREBASE_MEASUREMENT_ID;
const key = "portfolio-analytics";
const copy = {
  en: { prompt: "Allow Google Analytics cookies to measure visits, traffic sources and device types?", yes: "Allow", no: "Decline", settings: "Analytics settings" },
  ko: { prompt: "방문 수, 유입 경로, 기기 유형을 분석하기 위해 Google Analytics 쿠키 사용에 동의하시나요?", yes: "동의", no: "거절", settings: "방문 통계 설정" },
};

type Choice = "yes" | "no";
type AnalyticsWindow = Window & { dataLayer?: unknown[]; gtag?: (...args: unknown[]) => void };

export function AnalyticsConsent({ language, page }: { language: Language; page: string }) {
  const [choice, setChoice] = useState<Choice | null | undefined>();
  const [editing, setEditing] = useState(false);
  const text = copy[language];
  useEffect(() => {
    if (!id || !/^G-[A-Z0-9]+$/.test(id) || !["seoz.com", "www.seoz.com"].includes(location.hostname)) return;
    if (navigator.doNotTrack === "1" || (navigator as Navigator & { globalPrivacyControl?: boolean }).globalPrivacyControl) return;
    let saved: string | null = null;
    try { saved = localStorage.getItem(key); } catch { /* Ask for this visit only. */ }
    const initial = saved === "yes" || saved === "no" ? saved : null;
    const timer = setTimeout(() => setChoice(initial), 0);
    return () => clearTimeout(timer);
  }, []);

  useEffect(() => {
    if (choice !== "yes" || !id) return;
    const target = window as AnalyticsWindow;
    target.dataLayer ??= [];
    if (!target.gtag) {
      target.gtag = function () {
        // gtag expects the arguments object rather than a plain array.
        // eslint-disable-next-line prefer-rest-params
        target.dataLayer!.push(arguments);
      };
      target.gtag("js", new Date());
      target.gtag("config", id, { send_page_view: false, allow_google_signals: false, allow_ad_personalization_signals: false });
    }
    const path = page === "home" ? "/" : `/${page}/`;
    let referrer = "";
    try { referrer = new URL(document.referrer).origin; } catch { /* Direct visit. */ }
    target.gtag("event", "page_view", { page_location: location.origin + path, page_referrer: referrer, send_to: id });
  }, [choice, page]);

  function choose(next: Choice) {
    try { localStorage.setItem(key, next); } catch { /* Keep the in-memory choice. */ }
    if (choice === "yes" && next === "no") {
      Reflect.set(window, `ga-disable-${id}`, true);
      location.reload();
    }
    setChoice(next);
    setEditing(false);
  }

  if (choice === undefined) return null;
  return <>
    {choice === "yes" && <Script src={`https://www.googletagmanager.com/gtag/js?id=${id}`} strategy="lazyOnload" />}
    {choice === null || editing ? <section aria-label={text.settings} className="fixed inset-x-3 bottom-3 z-50 mx-auto flex max-w-2xl flex-wrap items-center gap-3 rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-4 shadow-lg">
      <p className="min-w-48 flex-1 text-sm leading-5">{text.prompt}</p>
      <div className="flex gap-2">
        <button className="admin-button secondary" onClick={() => choose("no")}>{text.no}</button>
        <button className="admin-button secondary" onClick={() => choose("yes")}>{text.yes}</button>
      </div>
    </section> : <button className="mt-3 text-xs font-bold underline" onClick={() => setEditing(true)}>{text.settings}</button>}
  </>;
}
