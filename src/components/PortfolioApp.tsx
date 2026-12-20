"use client";
/* eslint-disable @next/next/no-img-element -- Vinext serves local and Firebase-hosted images directly. */

import { isImagePath, isWebUrl } from "@/src/lib/publicUrls";
import { AnalyticsConsent } from "./AnalyticsConsent";
import { Projects } from "@/src/components/Projects";
import { PhotoGallery } from "@/src/components/PhotoGallery";
import { entryImages, filterTalkEntries } from "@/src/lib/talkEntries";
import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import ReactMarkdown from "react-markdown";
import {
  ArrowUpRight,
  BookOpen,
  Building2,
  ChevronDown,
  ExternalLink,
  Github,
  Linkedin,
  Moon,
  Newspaper,
  Play,
  Search,
  Sparkles,
  Sun,
  UsersRound,
} from "lucide-react";
import { usePortfolioContent } from "@/src/hooks/usePortfolioContent";
import { seedProfile } from "@/src/data/seed";
import { getTalkMetrics } from "@/src/lib/talkMetrics";
import { DEFAULT_LANGUAGE, localize, normalizeLanguage, uiCopy } from "@/src/lib/i18n";
import type { Language, PortfolioContent, TimelineItem } from "@/src/types/content";

type PortfolioAppProps = {
  previewContent?: PortfolioContent;
  portrait?: { avatar: string } | null;
  page?: "home" | "careers" | "portfolio";
};


const archiveSectionAccents: Record<string, string> = {
  career: "#2c61b7",
  talks: "#7755d9",
  mentoring: "#b87113",
  "open-source": "#547c1f",
  publications: "#bd4f80",
  awards: "#9b6a16",
  education: "#476174",
};

function readPreference(key: "language" | "theme") {
  try {
    return window.localStorage.getItem(`portfolio-${key}`);
  } catch {
    return null;
  }
}

function ProfileImage({ src, name }: { src: string; name: string }) {
  const [failed, setFailed] = useState(false);

  if (!isImagePath(src) || failed) {
    return (
      <div className="flex h-44 items-center justify-center bg-[var(--surface-soft)] text-4xl font-black text-[var(--ink)] sm:h-56 lg:h-full lg:min-h-[496px] lg:text-6xl">
        {name
          .split(" ")
          .map((part) => part[0])
          .slice(0, 2)
          .join("")}
      </div>
    );
  }

  const base = src === "/portrait-live.webp" || src === "/portrait-seed.webp" ? src.slice(0, -5) : null;
  return (
    <img
      srcSet={base ? `${base}-384.webp 384w, ${base}-640.webp 640w, ${src} 960w` : undefined}
      sizes={base ? "(min-width: 1024px) 360px, (min-width: 640px) 168px, 128px" : undefined}
      className="h-44 w-full object-cover object-top grayscale-[8%] sm:h-56 lg:h-full lg:min-h-[496px]"
      src={src}
      fetchPriority="high"
      alt={`Portrait of ${name}`}
      onError={() => setFailed(true)}
    />
  );
}

// Native lazy loading can start well before Press is visible, even for hidden seed cards.
function PressImage({ src, alt, className }: { src: string; alt: string; className: string }) {
  const frame = useRef<HTMLSpanElement>(null);
  const [nearby, setNearby] = useState(false);

  useEffect(() => {
    if (nearby || !frame.current) return;
    if (!("IntersectionObserver" in window)) {
      const timer = setTimeout(() => setNearby(true), 0);
      return () => clearTimeout(timer);
    }
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) setNearby(true);
    }, { rootMargin: "200px" });
    observer.observe(frame.current);
    return () => observer.disconnect();
  }, [nearby]);

  return (
    <span ref={frame} className="block h-full w-full">
      {nearby && <img className={className} src={src} alt={alt} decoding="async" />}
      <noscript><img className={className} src={src} alt={alt} loading="lazy" /></noscript>
    </span>
  );
}

function TimelineCard({
  item,
  language,
  labelLookup,
  featuredLabel,
  expanded,
  onToggle,
  detailsLabel,
  collapseLabel,
}: {
  item: TimelineItem;
  language: Language;
  labelLookup: Map<string, { name: string; accent: string }>;
  featuredLabel: string;
  expanded: boolean;
  onToggle: () => void;
  detailsLabel: string;
  collapseLabel: string;
}) {
  const detailsId = `timeline-details-${item.id}`;
  const highlights = item.highlights ?? [];
  const itemAccent = archiveSectionAccents[item.section] ?? "var(--accent)";
  const isCareerItem = item.section === "career";
  const isSingleYear = /^\d{4}$/.test(item.period.trim());
  const isTalkDigest = item.section === "talks" && isSingleYear;

  return (
    <article className={`group border-t border-[var(--line)] py-5 first:border-t-0 md:py-6 ${isTalkDigest ? "grid grid-cols-[minmax(0,1fr)_auto] gap-x-4 md:grid-cols-[132px_minmax(0,1fr)_auto] md:gap-x-6" : ""}`}>
      <div className={isTalkDigest ? "contents" : "grid gap-4 md:grid-cols-[132px_minmax(0,1fr)_auto] md:gap-6"}>
        <div>
          <p
            className={`inline-flex border px-2.5 py-1 font-mono font-black tracking-tight ${isSingleYear ? "min-w-24 justify-center text-2xl sm:text-3xl" : "text-[11px]"}`}
            style={{
              borderColor: itemAccent,
              color: itemAccent,
              backgroundColor: `color-mix(in srgb, ${itemAccent} 8%, var(--surface))`,
            }}
          >
            {item.period}
          </p>
          {item.location.en.trim().toLowerCase() !== "various locations" && item.location.ko.trim() !== "여러 지역" && (
            <p className="mt-1.5 text-[11px] font-bold uppercase tracking-[0.12em] text-[var(--accent)]">
              {localize(item.location, language)}
            </p>
          )}
        </div>

        {!isTalkDigest && <div className="min-w-0">
          <div className="mb-2 flex flex-wrap items-center gap-1.5">
            {item.featured && (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--lime)] px-2.5 py-0.5 text-[10px] font-black uppercase tracking-[0.09em] text-[#10243e]">
                <Sparkles size={11} aria-hidden="true" /> {featuredLabel}
              </span>
            )}
            {item.tags.map((tag) => {
              const label = labelLookup.get(tag);
              return (
                <span
                  key={tag}
                  className="rounded-full border border-[var(--line)] px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-[0.07em] text-[var(--muted)]"
                >
                  <span
                    className="mr-1.5 inline-block h-1.5 w-1.5 rounded-full"
                    style={{ backgroundColor: label?.accent ?? "var(--accent)" }}
                  />
                  {label?.name ?? tag}
                </span>
              );
            })}
          </div>

          {isCareerItem && (
              <span
                className="mb-2 inline-flex items-center gap-1.5 border px-2.5 py-1 text-xs font-black sm:text-sm"
                style={{
                  borderColor: itemAccent,
                  color: "white",
                  backgroundColor: itemAccent,
                }}
              >
                <Building2 size={14} aria-hidden="true" />
                {localize(item.organization, language)}
              </span>
          )}
          <h3 className="text-balance text-xl font-black leading-tight tracking-[-0.03em] text-[var(--ink)] transition-colors group-hover:text-[var(--accent)] md:text-2xl">
            {localize(isCareerItem ? item.role : item.title, language)}
          </h3>
          {isCareerItem ? (
            <div className="mt-2 flex flex-wrap items-center gap-2.5">
              <p className="text-xs font-bold text-[var(--ink)] sm:text-sm">{localize(item.title, language)}</p>
            </div>
          ) : (
            <p className="mt-1.5 text-xs font-bold text-[var(--ink)] sm:text-sm">
              {localize(item.role, language)}
              <span className="px-2 text-[var(--muted)]">·</span>
              <span className="text-[var(--muted)]">{localize(item.organization, language)}</span>
            </p>
          )}
        </div>}

        <div className={`flex items-start justify-between gap-3 md:justify-end ${isTalkDigest ? "col-start-2 row-start-1 md:col-start-3" : ""}`}>
          <button
            className="inline-flex min-h-10 items-center gap-2 rounded-full border border-[var(--line)] px-3 text-xs font-black text-[var(--muted)] transition hover:border-[var(--ink)] hover:text-[var(--ink)]"
            type="button"
            aria-label={`${expanded ? collapseLabel : detailsLabel}: ${isTalkDigest ? item.period : localize(item.title, language)}`}
            aria-expanded={expanded}
            aria-controls={detailsId}
            onClick={onToggle}
          >
            {expanded ? collapseLabel : detailsLabel}
            <ChevronDown className={`transition-transform ${expanded ? "rotate-180" : ""}`} size={15} aria-hidden="true" />
          </button>
        </div>
      </div>

      {entryImages(item).length > 0 && <div className="col-span-full mt-4 md:ml-[158px]"><PhotoGallery images={entryImages(item)} title={localize(item.title, language)} language={language} /></div>}

      {expanded && (
        <div id={detailsId} className={isTalkDigest ? "col-span-2 row-start-2 mt-4 min-w-0 md:col-span-1 md:col-start-2 md:row-start-1 md:mt-0" : "mt-4 border-t border-dashed border-[var(--line)] pt-4 md:ml-[158px]"}>
          {highlights.length > 0 ? (
            <ol className="max-w-4xl divide-y divide-[var(--line)]" aria-label={localize(item.title, language)}>
              {highlights.map((highlight, index) => {
                const highlightTitle = localize(highlight.title, language);
                const highlightDescription = localize(highlight.description, language);
                const highlightLinks = highlight.links.filter((link) => link.url.trim());

                return (
                  <li key={highlight.id} className="grid gap-3 py-3 first:pt-0 sm:grid-cols-[2rem_minmax(0,1fr)] sm:gap-4">
                    <span className="font-mono text-[10px] font-black leading-6 text-[var(--accent)]" aria-hidden="true">
                      {String(index + 1).padStart(2, "0")}
                    </span>
                    <div className="min-w-0">
                      <div className="prose-copy text-base font-extrabold leading-7 text-[var(--ink)] sm:text-lg [&_p]:inline">
                        <ReactMarkdown components={{ a: ({ children, href, title }) => <a href={href} title={title} target="_blank" rel="noopener noreferrer">{children}</a> }}>{highlightTitle}</ReactMarkdown>
                        {(highlight.tags ?? []).map((tag) => (
                          <span key={tag} className="ml-2 inline-flex h-6 items-center whitespace-nowrap rounded-full border border-[var(--line)] px-2 align-middle text-[10px] font-bold leading-none text-[var(--muted)]">
                            {labelLookup.get(tag)?.name ?? tag}
                          </span>
                        ))}
                      </div>
                      {highlightDescription && (
                        <div className="prose-copy mt-1 text-xs leading-5 text-[var(--muted)]">
                          <ReactMarkdown>{highlightDescription}</ReactMarkdown>
                        </div>
                      )}
                      {highlightLinks.length > 0 && (
                        <div className="mt-2 flex flex-wrap gap-x-4 gap-y-2">
                          {highlightLinks.map((link) => (
                            <a
                              key={link.id}
                              className="inline-flex items-center gap-1 text-xs font-black text-[var(--ink)] underline decoration-[var(--accent)] decoration-2 underline-offset-4 transition hover:text-[var(--accent)]"
                              href={isWebUrl(link.url) ? link.url : undefined}
                              target="_blank"
                              rel="noreferrer"
                            >
                              {localize(link.label, language)} <ExternalLink size={12} aria-hidden="true" />
                            </a>
                          ))}
                        </div>
                      )}
                    </div>
                    {entryImages(highlight).length > 0 && <PhotoGallery images={entryImages(highlight)} title={highlightTitle} language={language} />}
                  </li>
                );
              })}
            </ol>
          ) : (
            <div className="prose-copy max-w-3xl text-sm leading-6 text-[var(--muted)]">
              <ReactMarkdown>{localize(item.description, language)}</ReactMarkdown>
            </div>
          )}
          {item.links.length > 0 && (
            <div className="mt-4 flex flex-wrap gap-3">
              {item.links.map((link) => (
                <a
                  key={link.id}
                  className="inline-flex items-center gap-1.5 text-sm font-black text-[var(--ink)] underline decoration-[var(--accent)] decoration-2 underline-offset-4 transition hover:text-[var(--accent)]"
                  href={isWebUrl(link.url) ? link.url : undefined}
                  target="_blank"
                  rel="noreferrer"
                >
                  {localize(link.label, language)} <ExternalLink size={14} aria-hidden="true" />
                </a>
              ))}
            </div>
          )}
        </div>
      )}
    </article>
  );
}

export function PortfolioApp({ previewContent, page = "home", portrait }: PortfolioAppProps) {
  const portfolio = usePortfolioContent(page);
  const content = previewContent ?? portfolio.content;
  const loading = previewContent ? false : portfolio.loading;
  const [language, setLanguage] = useState<Language>(DEFAULT_LANGUAGE);
  const [theme, setTheme] = useState<"light" | "dark">("light");
  const [activeTag, setActiveTag] = useState("all");
  const [grouped, setGrouped] = useState(true);
  const [search, setSearch] = useState("");
  const [expandedItems, setExpandedItems] = useState<Set<string>>(
    () => new Set(content.timeline.filter((item) => item.section === "talks").map((item) => item.id)),
  );
  const [preferencesReady, setPreferencesReady] = useState(false);

  useEffect(() => {
    let cancelled = false;
    queueMicrotask(() => {
      if (cancelled) return;
      const query = normalizeLanguage(new URLSearchParams(window.location.search).get("lang"));
      const next = query ?? normalizeLanguage(readPreference("language")) ?? DEFAULT_LANGUAGE;
      const saved = readPreference("theme");
      const dark = saved === "dark" || (!saved && window.matchMedia("(prefers-color-scheme: dark)").matches);
      document.documentElement.dataset.starting = "ready";
      document.documentElement.dataset.theme = dark ? "dark" : "light";
      document.documentElement.lang = next;
      setLanguage(next);
      setTheme(dark ? "dark" : "light");
      setPreferencesReady(true);
    });
    return () => { cancelled = true; };
  }, []);

  useEffect(() => {
    if (!preferencesReady) return;
    document.documentElement.lang = language;
    document.documentElement.dataset.theme = theme;
    const url = new URL(window.location.href);
    if (url.searchParams.get("lang") !== language) {
      url.searchParams.set("lang", language);
      window.history.replaceState(window.history.state, "", url);
    }
    try {
      window.localStorage.setItem("portfolio-language", language);
      window.localStorage.setItem("portfolio-theme", theme);
      document.cookie = `portfolio-language=${language}; path=/; max-age=31536000; SameSite=Lax`;
    } catch {
      // The current page still works when browser storage is blocked.
    }
  }, [language, theme, preferencesReady]);

  const changeLanguage = (next: Language) => {
    setLanguage(next);
  };

  const toggleTheme = () => {
    const next = theme === "light" ? "dark" : "light";
    setTheme(next);
  };

  const copy = uiCopy[language];
  const profile = content.profile;
  const waiting = !preferencesReady || (page === "home" && loading);
  const optimized = portrait?.avatar && (loading || portrait.avatar === profile.avatarUrl.split("?")[0]);
  const avatarUrl = optimized ? "/portrait-live.webp" :
    portrait && profile.avatarUrl === "/seoz.jpg" ? "/portrait-seed.webp" : profile.avatarUrl;
  const visibleSections = useMemo(
    () => {
      const sections = content.sections.filter((section) => section.visible).sort((a, b) => a.order - b.order);
      const careerIndex = sections.findIndex((section) => section.id === "career");
      const talksIndex = sections.findIndex((section) => section.id === "talks");
      if (careerIndex !== -1 && talksIndex !== -1) {
        const [talks] = sections.splice(talksIndex, 1);
        sections.splice(sections.findIndex((section) => section.id === "career") + 1, 0, talks);
      }
      return sections;
    },
    [content.sections],
  );
  const labels = useMemo(() => [...content.labels].sort((a, b) => a.order - b.order), [content.labels]);
  const labelLookup = useMemo(
    () => new Map(labels.map((label) => [label.id, { name: localize(label.name, language), accent: label.accent }])),
    [labels, language],
  );
  const filteredItems = useMemo(() => {
    const queryText = search.trim().toLocaleLowerCase();
    return [...content.timeline]
      .sort((a, b) => a.order - b.order)
      .map((item) => filterTalkEntries(item, activeTag, queryText, language))
      .filter((item) => item.section === "talks" && item.highlights !== undefined
        ? item.highlights.length > 0 : activeTag === "all" || item.tags.includes(activeTag))
      .filter((item) => {
        if (!queryText) return true;
        const haystack = [
          localize(item.title, language),
          localize(item.role, language),
          localize(item.organization, language),
          localize(item.description, language),
          ...(item.highlights ?? []).flatMap((highlight) => [
            localize(highlight.title, language),
            localize(highlight.description, language),
          ]),
          item.period,
        ]
          .join(" ")
          .toLocaleLowerCase();
        return haystack.includes(queryText);
      });
  }, [activeTag, content.timeline, language, search]);
  const allVisibleExpanded = filteredItems.length > 0 && filteredItems.every((item) => expandedItems.has(item.id));
  const toggleItem = (itemId: string) => {
    setExpandedItems((current) => {
      const next = new Set(current);
      if (next.has(itemId)) next.delete(itemId);
      else next.add(itemId);
      return next;
    });
  };
  const toggleAllVisible = () => {
    setExpandedItems((current) => {
      const next = new Set(current);
      filteredItems.forEach((item) => {
        if (allVisibleExpanded) next.delete(item.id);
        else next.add(item.id);
      });
      return next;
    });
  };
  const groupedArchive = useMemo(() => {
    const groups = visibleSections
      .map((section) => ({
        section,
        items: filteredItems.filter((item) => item.section === section.id),
      }))
      .filter((group) => group.items.length > 0);

    const configuredSectionIds = new Set(content.sections.map((section) => section.id));
    const fallbackItems = groups.length === 0
      ? filteredItems
      : filteredItems.filter((item) => !configuredSectionIds.has(item.section));

    if (fallbackItems.length > 0) {
      groups.push({
        section: {
          id: "archive-more",
          title: { en: "More from the archive", ko: "아카이브 더보기" },
          eyebrow: { en: "More milestones", ko: "더 많은 발자취" },
          order: Number.MAX_SAFE_INTEGER,
          visible: true,
          updatedAt: "",
        },
        items: fallbackItems,
      });
    }

    return groups;
  }, [content.sections, filteredItems, visibleSections]);

  const talkEngagementMetrics = useMemo(() => getTalkMetrics(content.timeline), [content.timeline]);
  const focus = profile.focus ?? seedProfile.focus!;
  const press = content.press;
  const headline = localize(profile.headline, language);
  const headlineWords = headline.split(" ");
  const emphasisTerm = language === "en" ? "impact" : "영향력";
  const emphasisIndex = headlineWords.findIndex((word) => word.toLowerCase().includes(emphasisTerm));
  const today = new Date();
  const googleYears = Math.max(0, today.getFullYear() - 2015 - (today.getMonth() < 2 ? 1 : 0));

  return (
    <div data-initializing={waiting || undefined} className="min-h-screen overflow-x-clip bg-[var(--canvas)] text-[var(--ink)]">
      <header className="site-header sticky top-0 z-50 border-b border-[var(--line)] bg-[color-mix(in_srgb,var(--canvas)_88%,transparent)] backdrop-blur-xl">
        <div className="mx-auto flex w-full max-w-[1480px] flex-wrap items-center justify-between gap-2 px-3 py-2 md:flex-nowrap md:py-0 sm:px-5 md:h-[72px] md:px-8 lg:px-12">
          <Link className="min-w-0 max-w-[50%] truncate text-sm font-black tracking-[0.04em] md:max-w-none md:text-xl md:tracking-[0.12em]" href={`/?lang=${language}`}>
            {localize(profile.name, language)}<span className="text-[var(--accent)]">.</span>
          </Link>

          <nav className="primary-navigation order-last flex w-full min-w-0 md:order-none md:w-auto shrink-0 items-center justify-start gap-0 overflow-x-auto whitespace-nowrap md:flex-none md:justify-center md:gap-1" aria-label={copy.navigation}>
            <Link className="nav-link" href={`/?lang=${language}`} aria-current={page === "home" ? "page" : undefined}>{copy.navHome}</Link>
            <Link className="nav-link" href={`/careers/?lang=${language}`} aria-current={page === "careers" ? "page" : undefined}>{copy.navCareers}</Link>
            <Link className="nav-link" href={`/portfolio/?lang=${language}`} aria-current={page === "portfolio" ? "page" : undefined}>{copy.navPortfolio}</Link>
          </nav>

          <div className="flex shrink-0 items-center gap-1 md:gap-2">
            <button
              className="icon-button"
              type="button"
              aria-label={theme === "light" ? copy.themeDark : copy.themeLight}
              onClick={toggleTheme}
            >
              {theme === "light" ? <Moon size={17} /> : <Sun size={17} />}
            </button>
            <div className="flex items-center rounded-full border border-[var(--line)] bg-[var(--surface-soft)] p-1">
              {(["en", "ko"] as const).map((option) => (
                <button
                  key={option}
                  className={`rounded-full px-1.5 py-1.5 text-[10px] font-black transition md:px-3 md:text-xs ${language === option ? "bg-[var(--ink)] text-[var(--canvas)]" : "text-[var(--muted)] hover:text-[var(--ink)]"}`}
                  type="button"
                  onClick={() => changeLanguage(option)}
                  aria-pressed={language === option}
                >
                  {option === "en" ? "EN" : "한국어"}
                </button>
              ))}
            </div>
          </div>
        </div>

      </header>

      <main>
      {page === "home" && <>
      <section id="top" className="mx-auto grid w-full max-w-[1480px] gap-6 px-5 pb-8 pt-7 lg:gap-8 sm:px-8 lg:grid-cols-[minmax(0,1.45fr)_minmax(340px,.55fr)] lg:gap-y-6 lg:px-12 lg:pb-12 lg:pt-12">
        <p className="flex items-center gap-3 text-xs font-black uppercase tracking-[0.2em] text-[var(--accent)] lg:col-start-1 lg:row-start-1">
              <span className="h-2 w-2 rounded-full bg-[var(--accent)]" />
              {localize(profile.location, language)} · {language === "en" ? "Global technology leader" : "글로벌 테크놀로지 리더"}
            </p>
        <aside className="relative w-full max-w-xl justify-self-center lg:min-h-[520px] lg:max-w-none lg:p-3 lg:col-start-2 lg:row-span-2 lg:row-start-1">
          <div className="absolute inset-3 hidden translate-x-4 translate-y-4 border border-[var(--line-strong)] bg-[var(--surface-soft)] lg:block" aria-hidden="true" />
          <div className="absolute -left-1 top-14 z-20 hidden h-28 w-1 bg-[var(--accent)] lg:block" aria-hidden="true" />
          <div className="relative grid grid-cols-[128px_minmax(0,1fr)] items-center overflow-hidden rounded-xl border border-[var(--line-strong)] bg-[var(--surface)] shadow-[0_8px_24px_rgba(16,36,62,0.06)] sm:grid-cols-[168px_minmax(0,1fr)] lg:block lg:h-full lg:rounded-none lg:shadow-[0_28px_70px_rgba(16,36,62,0.16)]">
            <div className="relative col-start-2 row-start-1 p-4 text-[var(--ink)] sm:p-5 lg:absolute lg:left-0 lg:right-0 lg:bottom-0 lg:z-10 lg:border-t lg:border-white/15 lg:bg-[#10243e]/95 lg:p-6 lg:text-white lg:backdrop-blur">
              <div>
                <p className="text-[11px] font-black uppercase tracking-[0.15em] text-[var(--accent)] lg:text-[#ff7a68]">{copy.current}</p>
                <p className="mt-1 text-lg font-black sm:text-xl">YouTube · Google</p>
                <p className="mt-1.5 max-w-sm text-xs font-semibold leading-5 text-[var(--muted)] sm:text-sm lg:mt-2 lg:text-base lg:leading-6 lg:text-white/70">{localize(profile.title, language)}</p>
              </div>
            </div>
            <div className="col-start-1 row-start-1 self-stretch lg:h-full">
              <ProfileImage src={avatarUrl} name={localize(profile.name, language)} />
            </div>
          </div>
        </aside>
        <div className="flex min-w-0 flex-col lg:col-start-1 lg:row-start-2">
          <div>

            {headline.trim() && <h1 className="max-w-5xl text-[clamp(3.15rem,7.5vw,7.8rem)] font-black leading-[0.92] tracking-[-0.025em]">
              {headlineWords.map((word, index) => (
                <span key={`${word}-${index}`} className={index === emphasisIndex ? "text-[var(--accent)]" : ""}>
                  {word}{index < headlineWords.length - 1 ? " " : ""}
                </span>
              ))}
            </h1>}
            <p className="mt-7 max-w-3xl text-lg leading-8 text-[var(--muted)] md:text-xl">
              {localize(profile.summary, language)}
            </p>
            <a className="mt-4 inline-flex min-h-11 items-center gap-2 text-sm font-black text-[var(--ink)] underline decoration-[var(--accent)] decoration-2 underline-offset-4 transition hover:text-[var(--accent)]" href="https://www.linkedin.com/in/seoz" target="_blank" rel="noopener noreferrer">
              <Linkedin size={17} aria-hidden="true" />
              {copy.heroLinkedin}
              <ArrowUpRight size={15} aria-hidden="true" />
            </a>
          </div>

          <div className="mt-6">
            <Link className="primary-button" href={`/careers/?lang=${language}`}>
              {copy.explore} <ArrowUpRight size={16} aria-hidden="true" />
            </Link>
          </div>

          {focus.items.length > 0 && <div className="mt-auto pt-8">
            <div className="flex flex-wrap items-center gap-x-5 gap-y-2 border-y border-[var(--line)] py-4">
              <p className="text-[10px] font-black uppercase tracking-[0.16em] text-[var(--accent)]">{localize(focus.label, language)}</p>
              <ul className="flex flex-wrap gap-x-5 gap-y-2">
                {focus.items.map((area, index) => (
                  <li key={index} className="flex items-center gap-2 text-xs font-extrabold text-[var(--muted)] sm:text-sm">
                    <span className="h-1.5 w-1.5 rounded-full bg-[var(--ink)]" aria-hidden="true" />
                    {localize(area, language)}
                  </li>
                ))}
              </ul>
            </div>
          </div>}
        </div>


      </section>

      <section className="border-y border-[var(--line)] bg-[var(--surface-soft)]">
        <div className="mx-auto grid max-w-[1480px] grid-cols-1 gap-px bg-[var(--line)] sm:grid-cols-2">
          <div className="flex min-h-28 flex-wrap items-center justify-between gap-4 bg-[var(--surface)] px-5 py-5 sm:px-7 lg:px-8">
            <p className="whitespace-nowrap text-[clamp(2rem,3.2vw,3rem)] font-black leading-none tracking-[-0.06em] text-[var(--accent)]">{copy.experienceDuration}</p>
            <p className={`ml-auto text-right text-base font-bold leading-6 text-[var(--muted)] lg:text-lg ${language === "ko" ? "shrink-0 whitespace-nowrap" : "max-w-28"}`}>{copy.stats[0]}</p>
          </div>

          <div className="grid min-h-28 grid-cols-[auto_minmax(0,1fr)] items-center gap-3 bg-[var(--surface)] px-5 py-5 sm:gap-4 lg:px-8">
            <div>
              <p className="whitespace-nowrap text-[clamp(2rem,3.2vw,3rem)] font-black leading-none tracking-[-0.06em] text-[var(--accent)]">{googleYears}{copy.yearsOrMore}</p>
              <p className="mt-1.5 text-base font-black leading-6 text-[var(--ink)]">{copy.stats[1]}</p>
            </div>
            <div className="grid gap-3 border-l border-[var(--line-strong)] pl-4">
              <div className={`flex ${language === "ko" ? "flex-col items-end gap-1 text-right" : "flex-wrap items-baseline justify-end gap-2"}`}>
                <p className="text-[26px] font-black leading-none text-[var(--ink)]">{copy.samsungDuration}</p>
                <p className="max-w-24 text-right text-[13px] font-bold leading-5 text-[var(--muted)]">{copy.stats[2]}</p>
              </div>
              <div className={`flex ${language === "ko" ? "flex-col items-end gap-1 text-right" : "flex-wrap items-baseline justify-end gap-2"}`}>
                <p className={`whitespace-nowrap ${language === "ko" ? "text-xl" : "text-[26px]"} font-black leading-none text-[var(--ink)]`}>6{copy.yearsOrMore}</p>
                <p className="max-w-24 text-right text-[13px] font-bold leading-5 text-[var(--muted)]">{copy.stats[3]}</p>
              </div>
            </div>
          </div>




        </div>
          <dl className="mx-auto grid max-w-[1480px] grid-cols-1 gap-px border-t border-[var(--line)] bg-[var(--line)] sm:grid-cols-2" aria-label={copy.talkMetricsLabel}>
            {[
              [talkEngagementMetrics.talksLecturesPresentations, copy.talkMetricTalks],
              ["3,250+", copy.stats[5]],
            ].map(([value, label]) => (
              <div key={label} className="flex min-h-28 flex-wrap items-center justify-between gap-4 bg-[var(--surface)] px-5 py-5 sm:px-7 lg:px-8">
                <dt className="order-2 max-w-44 text-right text-sm font-bold leading-6 text-[var(--muted)]">{label}</dt>
                <dd className="order-1 text-[clamp(2rem,3.2vw,3rem)] font-black leading-none tracking-[-0.04em] text-[var(--accent)]">{value}</dd>
              </div>
            ))}
          </dl>
      </section>

      <section id="press" className="scroll-mt-24 border-b border-[var(--line)] bg-[var(--surface-soft)] px-5 pb-10 pt-14 sm:px-8 sm:pt-16 lg:px-12 lg:pb-12 lg:pt-20">
        <div className="mx-auto max-w-[1384px]">
          <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(320px,.62fr)] lg:items-end">
            <div>
              <p className="section-eyebrow">{localize(press.eyebrow, language)}</p>
              <h2 className="mt-3 max-w-3xl text-[clamp(2rem,3.4vw,3.5rem)] font-black leading-[1.05] tracking-[-0.035em] text-balance">{localize(press.title, language)}</h2>
            </div>
            <p className="max-w-xl text-base leading-7 text-[var(--muted)] lg:justify-self-end">{localize(press.body, language)}</p>
          </div>

          <div className="mt-8 grid gap-px border border-[var(--line)] bg-[var(--line)] md:grid-cols-2 lg:grid-cols-3">
              {press.cards.map((item) => {
                const ItemIcon = item.kind === "linkedin" ? Linkedin : item.kind === "book" ? BookOpen : item.kind === "video" ? Play : Newspaper;

                return (
                  <a
                    key={item.id}
                    className="group flex min-h-full flex-col bg-[var(--surface)] transition-colors hover:bg-[var(--canvas)] focus-visible:bg-[var(--canvas)]"
                    href={item.url}
                    target="_blank"
                    rel="noreferrer"
                    aria-label={`${localize(item.title, language)} — ${copy.pressOpen}`}
                  >
                    <span className={`relative block aspect-video overflow-hidden ${item.kind === "book" ? "bg-white p-4" : "bg-[var(--surface-soft)]"}`}>
                      {item.image && <PressImage
                        className={`h-full w-full transition duration-500 group-hover:scale-[1.025] ${item.kind === "book" ? "object-contain object-center" : item.kind === "article" ? "object-cover object-top" : item.kind === "linkedin" ? "object-cover object-[center_28%]" : "object-cover object-center"}`}
                        src={portrait && item.image === "/seoz.jpg" ? "/portrait-seed.webp" : item.image}
                        alt={localize(item.imageAlt, language)}
                      />}
                      <span className="absolute bottom-3 left-3 flex h-9 w-9 items-center justify-center rounded-full bg-[#10243e] text-white shadow-lg" aria-hidden="true">
                        <ItemIcon size={16} />
                      </span>
                    </span>
                    <span className="flex grow flex-col p-5">
                      <span className="block text-[10px] font-black uppercase tracking-[0.13em] text-[var(--accent)]">{localize(item.meta, language)}</span>
                      <span className="mt-2 block text-balance text-lg font-black leading-snug tracking-[-0.03em] text-[var(--ink)] transition-colors group-hover:text-[var(--accent)] sm:text-xl">
                        {localize(item.title, language)}
                      </span>
                      <span className="mt-5 flex items-center justify-between border-t border-[var(--line)] pt-3 text-[11px] font-black uppercase tracking-[0.1em] text-[var(--muted)]">
                        {copy.pressOpen}
                        <ArrowUpRight className="transition group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-[var(--accent)]" size={18} aria-hidden="true" />
                      </span>
                    </span>
                  </a>
                );
              })}
          </div>
        </div>
      </section>

      </>}

      {page === "portfolio" && <Projects language={language} />}

      {page === "careers" && <section id="work" className="scroll-mt-24 bg-[var(--canvas)] px-5 pb-16 pt-8 sm:px-8 lg:px-12 lg:pb-20 lg:pt-12">
        <div className="mx-auto max-w-[1384px]">
          <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(320px,.62fr)] lg:items-end">
            <div>
              <p className="section-eyebrow">{copy.archiveEyebrow}</p>
              <h1 className="mt-3 max-w-3xl text-[clamp(2.4rem,5vw,5rem)] font-black leading-[0.95] tracking-[-0.055em] text-balance">{copy.archiveTitle}</h1>
            </div>
            <p className="max-w-xl text-sm leading-6 text-[var(--muted)] lg:justify-self-end">{copy.archiveBody}</p>
          </div>

          <div className="mt-8 border-y border-[var(--line)] py-3">
            <div className="flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
              <div className="scrollbar-none flex max-w-full gap-2 overflow-x-auto pb-1">
                <button className={`filter-button ${activeTag === "all" ? "active" : ""}`} onClick={() => setActiveTag("all")}>{copy.all}</button>
                {labels.map((label) => (
                  <button key={label.id} className={`filter-button ${activeTag === label.id ? "active" : ""}`} onClick={() => setActiveTag(label.id)}>
                    <span className="h-2 w-2 rounded-full" style={{ backgroundColor: label.accent }} />
                    {localize(label.name, language)} <span className="font-mono">{content.timeline.reduce((count, item) => count + (item.section === "talks" && item.highlights !== undefined ? item.highlights.filter((entry) => (entry.tags ?? item.tags).includes(label.id)).length : Number(item.tags.includes(label.id))), 0)}</span>
                  </button>
                ))}
              </div>

              <div className="flex items-center gap-2">
                <button
                  className="inline-flex min-h-[2.55rem] shrink-0 items-center gap-2 rounded-full border border-[var(--line)] px-3 text-xs font-black text-[var(--muted)] transition hover:border-[var(--ink)] hover:text-[var(--ink)]"
                  type="button"
                  onClick={toggleAllVisible}
                  aria-pressed={allVisibleExpanded}
                >
                  {allVisibleExpanded ? copy.collapseAll : copy.expandAll}
                  <ChevronDown className={`transition-transform ${allVisibleExpanded ? "rotate-180" : ""}`} size={15} aria-hidden="true" />
                </button>
                <label className="relative min-w-0 flex-1 sm:min-w-[240px]">
                  <span className="sr-only">{copy.search}</span>
                  <Search className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--muted)]" size={16} />
                  <input className="search-input" value={search} onChange={(event) => setSearch(event.target.value)} placeholder={copy.search} />
                </label>
                <div className="flex shrink-0 rounded-full border border-[var(--line)] p-1">
                  <button className={`view-button ${grouped ? "active" : ""}`} onClick={() => setGrouped(true)}>{copy.grouped}</button>
                  <button className={`view-button ${!grouped ? "active" : ""}`} onClick={() => setGrouped(false)}>{copy.chronological}</button>
                </div>
              </div>
            </div>
          </div>

          {grouped && filteredItems.length > 0 && (
            <nav className="mt-4 flex items-center gap-4 overflow-hidden border-b border-[var(--line)] pb-4" aria-label={copy.archiveSections}>
              <span className="shrink-0 text-[11px] font-black uppercase tracking-[0.14em] text-[var(--muted)]">{copy.archiveSections}</span>
              <div className="scrollbar-none flex min-w-0 gap-2 overflow-x-auto pb-1">
                {groupedArchive.map(({ section }) => {
                  const sectionAccent = archiveSectionAccents[section.id] ?? "var(--accent)";

                  return (
                    <a
                      key={section.id}
                      className="inline-flex min-h-9 shrink-0 items-center gap-2 rounded-full border border-[var(--line)] bg-[var(--surface)] px-3 text-xs font-extrabold text-[var(--muted)] no-underline transition hover:border-[var(--line-strong)] hover:text-[var(--ink)]"
                      href={`#archive-section-${section.id}`}
                    >
                      <span className="h-2 w-2 rounded-full" style={{ backgroundColor: sectionAccent }} aria-hidden="true" />
                      {localize(section.title, language)}
                    </a>
                  );
                })}
              </div>
            </nav>
          )}

          {loading && filteredItems.length === 0 ? (
            <div className="space-y-4 py-10" aria-label="Loading portfolio items">
              {[0, 1, 2, 3].map((item) => <div key={item} className="skeleton h-36 w-full" />)}
            </div>
          ) : filteredItems.length === 0 ? (
            <div className="my-10 border border-dashed border-[var(--line-strong)] py-16 text-center">
              <p className="text-xl font-black">{copy.noResults}</p>
              <button className="mt-4 text-sm font-black text-[var(--accent)] underline underline-offset-4" onClick={() => { setActiveTag("all"); setSearch(""); }}>{copy.clear}</button>
            </div>
          ) : grouped ? (
            <div className="mt-7 space-y-7">
              {groupedArchive.map(({ section, items }, sectionIndex) => {
                const sectionAccent = archiveSectionAccents[section.id] ?? "var(--accent)";
                const isTalksSection = section.id === "talks";
                const talkEngagementMetrics = getTalkMetrics(items);
                const countLabel = isTalksSection
                  ? language === "en"
                    ? `${talkEngagementMetrics.engagements} engagements · ${talkEngagementMetrics.activeYears} years`
                    : `${talkEngagementMetrics.engagements}개 활동 · ${talkEngagementMetrics.activeYears}년`
                  : language === "en"
                  ? `${items.length} ${items.length === 1 ? copy.archiveEntry : copy.archiveEntries}`
                  : `${items.length}${copy.archiveEntries}`;
                const talkMetrics = [
                  [talkEngagementMetrics.talksLecturesPresentations, copy.talkMetricTalks],
                ] as const;

                return (
                  <section
                    key={section.id}
                    id={`archive-section-${section.id}`}
                    className="scroll-mt-28 overflow-hidden border border-l-4 border-[var(--line-strong)] bg-[var(--surface)]"
                    style={{ borderLeftColor: sectionAccent }}
                    aria-labelledby={`section-${section.id}`}
                  >
                    <div className="flex flex-wrap items-center gap-4 border-b border-[var(--line)] bg-[var(--surface-soft)] px-5 py-4 sm:flex-nowrap sm:px-6 lg:px-7">
                      <span
                        className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-[var(--line-strong)] bg-[var(--surface)] font-mono text-xs font-black"
                        style={{ color: sectionAccent }}
                        aria-hidden="true"
                      >
                        {String(sectionIndex + 1).padStart(2, "0")}
                      </span>
                      <div className="min-w-[12rem] flex-1">
                        <p className="text-[10px] font-black uppercase tracking-[0.14em]" style={{ color: sectionAccent }}>{localize(section.eyebrow, language)}</p>
                        <h3 id={`section-${section.id}`} className="mt-1 text-xl font-black tracking-[-0.03em] sm:text-2xl">{localize(section.title, language)}</h3>
                      </div>
                      <span className="ml-14 rounded-full border border-[var(--line)] bg-[var(--surface)] px-3 py-1.5 text-[11px] font-black text-[var(--muted)] sm:ml-0">
                        {countLabel}
                      </span>
                    </div>
                    {isTalksSection && (
                      <div className="border-b border-[var(--line)] bg-[var(--surface)]" aria-label={copy.talkMetricsLabel}>
                        {talkMetrics.map(([value, label]) => (
                          <div
                            key={label}
                            className="px-5 py-4 sm:px-6"
                          >
                            <p className="text-2xl font-black leading-none tracking-[-0.045em]" style={{ color: sectionAccent }}>{value}</p>
                            <p className="mt-1.5 text-[11px] font-bold leading-4 text-[var(--muted)]">{label}</p>
                          </div>
                        ))}
                      </div>
                    )}
                    <div className="px-5 sm:px-6 lg:px-7">{items.map((item) => <TimelineCard key={item.id} item={item} language={language} labelLookup={labelLookup} featuredLabel={copy.featured} expanded={expandedItems.has(item.id)} onToggle={() => toggleItem(item.id)} detailsLabel={copy.details} collapseLabel={copy.collapse} />)}</div>
                  </section>
                );
              })}
            </div>
          ) : (
            <div className="mt-6">{filteredItems.map((item) => <TimelineCard key={item.id} item={item} language={language} labelLookup={labelLookup} featuredLabel={copy.featured} expanded={expandedItems.has(item.id)} onToggle={() => toggleItem(item.id)} detailsLabel={copy.details} collapseLabel={copy.collapse} />)}</div>
          )}
        </div>
      </section>}

      {page === "home" && <>
      <section id="story" className="scroll-mt-24 border-y border-[var(--line)] bg-[var(--ink)] px-5 py-12 text-[var(--canvas)] sm:px-8 lg:px-12 lg:py-16">
        <div className="mx-auto max-w-[1384px]">
          <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(320px,.7fr)] lg:items-end">
            <div>
              <p className="text-xs font-black uppercase tracking-[0.18em] text-[var(--lime)]">{copy.storyEyebrow}</p>
              <h2 className="mt-3 max-w-4xl text-[clamp(2.65rem,4.4vw,4.5rem)] font-black leading-[0.94] tracking-[-0.055em]">{copy.storyTitle}</h2>
            </div>
            <p className="max-w-xl text-base leading-7 text-[color-mix(in_srgb,var(--canvas)_68%,transparent)]">{copy.storyBody}</p>
          </div>

          <a
            className="group mt-8 grid items-center gap-5 border border-[color-mix(in_srgb,var(--canvas)_22%,transparent)] bg-[color-mix(in_srgb,var(--canvas)_5%,transparent)] p-5 transition-colors hover:bg-[color-mix(in_srgb,var(--canvas)_9%,transparent)] focus-visible:bg-[color-mix(in_srgb,var(--canvas)_9%,transparent)] sm:grid-cols-[auto_minmax(0,1fr)_auto] sm:p-6"
            href="https://donation-mentoring.org/?m=d9mm9slu"
            target="_blank"
            rel="noreferrer"
          >
            <span className="flex h-12 w-12 items-center justify-center rounded-full bg-[var(--lime)] text-[#10243e]" aria-hidden="true">
              <UsersRound size={22} />
            </span>
            <span>
              <span className="block text-xs font-black uppercase tracking-[0.16em] text-[var(--lime)]">{copy.mentoringProgram}</span>
              <span className="mt-2 block max-w-3xl text-base font-semibold leading-7 text-[color-mix(in_srgb,var(--canvas)_72%,transparent)] sm:text-lg">
                {copy.mentoringProgramBody}
              </span>
            </span>
            <span className="flex items-center gap-3 text-sm font-black text-[var(--canvas)] sm:justify-self-end">
              {copy.mentoringProfile}
              <ArrowUpRight className="transition group-hover:-translate-y-0.5 group-hover:translate-x-0.5" size={19} aria-hidden="true" />
            </span>
          </a>
        </div>
      </section>

      <section id="connect" className="scroll-mt-24 border-y border-[var(--line-strong)] bg-[var(--surface)] px-5 py-12 sm:px-8 lg:px-12 lg:py-16">
        <div className="mx-auto max-w-[1384px]">
          <p className="section-eyebrow">{copy.connectEyebrow}</p>
          <div className="mt-3 grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(320px,.55fr)] lg:items-end">
            <h2 className="text-[clamp(2.75rem,5vw,5rem)] font-black leading-[0.9] tracking-[-0.06em]">{copy.connectTitle}</h2>
            <div className="lg:justify-self-end">
              <p className="max-w-lg text-base leading-7 text-[var(--muted)]">{copy.connectBody}</p>
              <a className="primary-button mt-5" href={`mailto:${profile.contactEmail}`}>{profile.contactEmail} <ArrowUpRight size={16} /></a>
            </div>
          </div>
        </div>
      </section>

      </>}
      </main>

      <footer className="border-t border-[var(--line)] px-5 py-8 sm:px-8 lg:px-12">
        <div className="mx-auto flex max-w-[1384px] flex-col gap-8 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-sm font-black tracking-[0.14em]">{localize(profile.name, language)}<span className="text-[var(--accent)]">.</span></p>
            <p className="mt-2 text-xs font-semibold text-[var(--muted)]">© {new Date().getFullYear()} Daniel Juyung Seo.</p>
            {!previewContent && !waiting && <AnalyticsConsent language={language} page={page} />}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {profile.socialLinks.map((social) => (
              <a key={social.id} className="social-link" href={isWebUrl(social.url) ? social.url : undefined} target="_blank" rel="noreferrer">
                {social.id === "linkedin" ? <Linkedin size={16} /> : social.id === "github" ? <Github size={16} /> : <ExternalLink size={16} />}
                {social.label}
              </a>
            ))}
          </div>
        </div>
      </footer>
    </div>
  );
}
