"use client";

import { useEffect, useRef, useState } from "react";
import { GoogleAuthProvider, reauthenticateWithPopup, type User } from "firebase/auth";
import { BarChart3, CalendarDays, RefreshCw } from "lucide-react";
import { fetchVisitors, propertyId, type Count, type Period } from "@/src/lib/visitorReports";

type Summary = Awaited<ReturnType<typeof fetchVisitors>>;
const number = new Intl.NumberFormat("en-US");
const panel = "rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-5 sm:p-6";

function Ranking({ title, items, total }: { title: string; items: Count[]; total: number }) {
  return <article className={panel}>
    <h2 className="text-lg font-black">{title}</h2>
    <ol className="mt-5 space-y-4">
      {items.map(({ label, value }) => (
        <li key={label}>
          <div className="flex justify-between gap-4 text-sm font-bold">
            <span className="break-all" dir="auto">{label === "(direct)" ? "Direct" : label}</span>
            <span className="shrink-0 tabular-nums">{number.format(value)} <span className="ml-2 text-xs text-[var(--muted)]">{Math.round(value / total * 100)}%</span></span>
          </div>
          <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-[var(--surface-soft)]"><div className="h-full rounded-full bg-[var(--accent)]" style={{ width: `${100 * value / total}%` }} /></div>
        </li>
      ))}
    </ol>
    {!items.length && <p className="mt-4">No breakdown available.</p>}
  </article>;
}

export function VisitorSummary({ data }: { data: Summary }) {
  const { trend, views } = data;
  const peak = Math.max(...trend.map(day => day.value), 1);
  const [selected, setSelected] = useState(trend.length - 1);
  const day = trend[selected] ?? trend[trend.length - 1];
  return <>
    <div className="grid gap-3 sm:grid-cols-3">
      {(["Visitors", "Sessions", "Page views"] as const).map((name, i) =>
        <article key={name} className={i === 0 ? "rounded-2xl bg-[#10243e] p-6 text-white" : panel}>
          <h2 className="text-sm font-bold">{name}</h2>
          <p className={`mt-3 text-4xl font-black tracking-tight tabular-nums ${i === 0 ? "text-[var(--lime)]" : ""}`}>{number.format([data.users, data.sessions, views][i])}</p>
        </article>)}
    </div>
    <p className="flex flex-wrap items-center gap-2 text-sm font-bold" role="status">
      <span className="h-2 w-2 rounded-full bg-[var(--accent)]" />
      Web stream · Last 30 minutes · {data.realtime == null ? "Realtime unavailable" : `${number.format(data.realtime)} views`}
    </p>
    {!views ? <p className={panel}>No recorded views for this period. New events can take time to appear.</p> : <>
      <section className={panel}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-lg font-black">Daily page views</h2>
          <output className="flex items-center gap-2 text-sm font-bold tabular-nums"><CalendarDays size={16} /> {day.label} · {number.format(day.value)} views</output>
        </div>
        <div className="mt-6 flex h-40 items-end gap-px border-b border-[var(--line)]" aria-hidden="true">
          {trend.map(({ label, value }, i) =>
            <div key={label} className="flex h-full flex-1 items-end justify-center" onPointerEnter={() => setSelected(i)} onClick={() => setSelected(i)}>
              <span className={`w-full max-w-14 rounded-t-sm ${i === selected ? "bg-[var(--accent)]" : "bg-[var(--ink)]"}`} style={{ height: value ? `max(2px, ${value / peak * 100}%)` : "0" }} />
            </div>)}
        </div>
        <input type="range" aria-label="Explore daily page views" aria-valuetext={`${day.label}: ${day.value} views`} min={0} max={trend.length - 1} value={selected} onChange={e => setSelected(+e.target.value)} className="mt-3 block w-full accent-[var(--accent)]" />
        <div className="mt-2 flex justify-between text-xs font-bold text-[var(--muted)]"><span>{trend[0].label}</span><span>{data.zone}</span><span>{trend.at(-1)?.label}</span></div>
      </section>
      <p className="text-sm font-bold text-[var(--muted)]">Top results by page views · Share of all views</p>
      <div className="grid gap-4 md:grid-cols-2">
        <Ranking title="Pages" items={data.pages} total={views} />
        <Ranking title="Traffic sources" items={data.sources} total={views} />
        <Ranking title="Devices" items={data.devices} total={views} />
        <Ranking title="Countries" items={data.countries} total={views} />
      </div>
    </>}
  </>;
}

export function Visitors({ user }: { user: User }) {
  const [period, setPeriod] = useState<Period>(30);
  const [data, setData] = useState<Summary>();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const token = useRef("");
  const request = useRef<AbortController | null>(null);
  useEffect(() => () => { request.current?.abort(); token.current = ""; }, []);

  async function load(days: Period) {
    const controller = new AbortController();
    request.current?.abort();
    request.current = controller;
    setPeriod(days);
    setBusy(true);
    setData(undefined);
    setError("");
    try {
      if (!token.current) {
        const provider = new GoogleAuthProvider();
        provider.addScope("https://www.googleapis.com/auth/analytics.readonly");
        const result = await reauthenticateWithPopup(user, provider);
        if (controller.signal.aborted) return;
        token.current = GoogleAuthProvider.credentialFromResult(result)?.accessToken ?? "";
        if (!token.current) throw new Error("Reconnect with read access to Google Analytics.");
      }
      const next = await fetchVisitors(token.current, days, controller.signal);
      if (controller.signal.aborted) return;
      setData(next);
    } catch (err) {
      if (controller.signal.aborted) return;
      token.current = "";
      setError(err instanceof Error && err.name === "Error" ? err.message : "Could not connect. Use the same Google account and allow read access to Analytics.");
    } finally {
      if (!controller.signal.aborted) setBusy(false);
    }
  }

  return <div className="mx-auto max-w-6xl space-y-5">
    <div className="admin-page-heading">
      <div><p className="section-eyebrow">seoz.com · Google Analytics</p><h1>Visitors</h1></div>
      <div className="flex flex-wrap gap-2">{([7, 30, 90] as const).map(days =>
        <button key={days} disabled={busy} aria-pressed={days === period} className={`admin-button ${days === period ? "primary" : "secondary"}`} onClick={() => data ? load(days) : setPeriod(days)}>{days} days</button>)}</div>
    </div>
    {data ? <div className="flex flex-wrap items-center gap-3">
      <button className="admin-button secondary" onClick={() => load(period)}><RefreshCw size={15} />Refresh</button>
      <button className="text-xs font-bold underline" onClick={() => { token.current = ""; setData(undefined); }}>Disconnect</button>
    </div> : !busy && <form className={panel} onSubmit={e => { e.preventDefault(); void load(period); }}>
      <h2 className="flex items-center gap-2 text-lg font-black"><BarChart3 /> Connect Google Analytics</h2>
      <p className="mt-3 text-sm leading-6 text-[var(--muted)]">Read visitor reports for seoz.com (GA4 property {propertyId}) with your approved Google account. Read-only access is required.</p>
      <div className="mt-5">
        <button className="admin-button primary">Connect with Google</button>
      </div>
    </form>}
    {busy && <p role="status">Loading visitor reports…</p>}
    {error && <p role="alert" className="text-sm font-bold text-[var(--accent)]">{error}</p>}
    {data && <VisitorSummary data={data} />}
    <p className="text-xs leading-5 text-[var(--muted)]">Public pages only. Visitors are distinct Analytics users over the selected period, including today. Reports may be delayed and exclude visits without analytics consent.</p>
  </div>;
}
