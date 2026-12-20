export const propertyId = "552109283";
const streamId = "15526364649";

export type Period = 7 | 30 | 90;
type Row = { dimensionValues?: { value: string }[]; metricValues: { value: string }[] };
type Report = { rows?: Row[]; metadata?: { timeZone?: string } };
export type Count = { label: string; value: number };

const breakdowns = ["date", "pagePath", "sessionSource", "deviceCategory", "country"];
export function reportRequests(period: Period) {
  const dateRanges = [{ startDate: `${period - 1}daysAgo`, endDate: "today" }];
  const dimensionFilter = { andGroup: { expressions: [
    { filter: { fieldName: "hostName", inListFilter: { values: ["seoz.com", "www.seoz.com"] } } },
    { filter: { fieldName: "pagePath", inListFilter: { values: ["/", "/careers", "/careers/", "/portfolio", "/portfolio/"] } } },
    { filter: { fieldName: "eventName", stringFilter: { matchType: "EXACT", value: "page_view" } } },
  ] } };
  const base = { dateRanges, dimensionFilter };
  return [
    { ...base, metrics: ["totalUsers", "sessions", "screenPageViews"].map(name => ({ name })) },
    ...breakdowns.map(name => ({
      ...base, dimensions: [{ name }], metrics: [{ name: "screenPageViews" }],
      orderBys: [{ metric: { metricName: "screenPageViews" }, desc: true }], limit: name === "date" ? "90" : "10",
    })),
  ];
}

export function summarize(reports: Report[], period: Period, now = new Date()) {
  if (reports.length !== 6) throw new Error("Incomplete Analytics response.");
  const zone = reports[0].metadata?.timeZone || "UTC";
  const end = new Date(now.toLocaleDateString("sv-SE", { timeZone: zone }) + "T00:00:00Z");
  const totals = reports[0].rows?.[0]?.metricValues.map(metric => Number(metric.value)) ?? [0, 0, 0];
  const [daily, pages, sources, devices, countries] = reports.slice(1).map(report => {
    const counts = new Map<string, number>();
    for (const row of report.rows ?? []) {
      const key = row.dimensionValues?.[0].value || "(not set)";
      const label = key.startsWith("/") ? key.replace(/\/$/, "") || "/" : key;
      counts.set(label, (counts.get(label) ?? 0) + Number(row.metricValues[0].value));
    }
    return [...counts].map(([label, value]) => ({ label, value })).sort((a, b) => b.value - a.value);
  });
  const trend = Array.from({ length: period }, (_, i) => {
    const label = new Date(end.getTime() - (period - i - 1) * 86400000).toISOString().slice(0, 10);
    return { label, value: daily.find(d => d.label === label.replaceAll("-", ""))?.value ?? 0 };
  });
  return { users: totals[0], sessions: totals[1], views: totals[2], zone, trend, pages, sources, devices, countries };
}

export async function fetchVisitors(token: string, period: Period, signal: AbortSignal) {
  const requests = reportRequests(period);
  async function query<T>(method: "runRealtimeReport" | "batchRunReports", payload: object): Promise<T> {
    const response = await fetch(`https://analyticsdata.googleapis.com/v1beta/properties/${propertyId}:${method}`, {
      method: "POST", redirect: "error", cache: "no-store", signal,
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    if (response.status === 401) throw new Error("Access expired. Connect again.");
    if (response.status === 403) throw new Error("Check your GA4 Viewer permission and allow read access.");
    if (response.status === 429) throw new Error("Analytics is busy. Try again later.");
    if (!response.ok) throw new Error("The Analytics request failed. Try again.");
    return await response.json() as T;
  }
  const realtime = query<Report>("runRealtimeReport", {
    metrics: [{ name: "screenPageViews" }],
    dimensionFilter: { filter: { fieldName: "streamId", stringFilter: { matchType: "EXACT", value: streamId } } },
  }).then(report => Number(report.rows?.[0]?.metricValues[0].value ?? 0)).catch(() => null);
  const reports = await Promise.all([requests.slice(0, 1), requests.slice(1)].map(async batch => {
    const body = await query<{ reports?: Report[] }>("batchRunReports", { requests: batch });
    if (!Array.isArray(body.reports) || body.reports.length !== batch.length) throw new Error("Incomplete Analytics response.");
    return body.reports;
  }));
  return { ...summarize(reports.flat(), period), realtime: await realtime };
}
