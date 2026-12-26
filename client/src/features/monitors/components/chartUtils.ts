import type {
  AnalyticsRange,
  MonitorAnalytics,
} from "@/features/monitors/api/monitorApi";

export const tooltipContentStyle = {
  backgroundColor: "var(--popover)",
  borderColor: "var(--border)",
  borderRadius: "var(--radius)",
  color: "var(--popover-foreground)",
  fontSize: 12,
};

export const axisTickStyle = {
  fill: "var(--muted-foreground)",
  fontSize: 11,
};

export function buildChartData(
  trend: MonitorAnalytics["trend"],
  range: AnalyticsRange,
) {
  // Chart buckets are aligned to UTC boundaries and missing buckets are filled with zero so gaps remain visible.
  const isHourly = range === "24h";
  const bucketMilliseconds = isHourly ? 60 * 60 * 1000 : 24 * 60 * 60 * 1000;
  const now = new Date();
  const currentBucket = isHourly
    ? Date.UTC(
        now.getUTCFullYear(),
        now.getUTCMonth(),
        now.getUTCDate(),
        now.getUTCHours(),
      )
    : Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
  const bucketCount = isHourly ? 24 : range === "7d" ? 7 : 30;

  const buckets = new Map(
    trend.map((point) => [
      Math.floor(new Date(point.timestamp).getTime() / bucketMilliseconds) *
        bucketMilliseconds,
      point,
    ]),
  );

  return Array.from({ length: bucketCount }, (_, index) => {
    const timestamp =
      currentBucket - (bucketCount - 1 - index) * bucketMilliseconds;
    const point = buckets.get(timestamp);

    return {
      timestamp,
      label: new Intl.DateTimeFormat(
        undefined,
        isHourly
          ? { hour: "numeric", minute: "2-digit" }
          : { month: "short", day: "numeric" },
      ).format(timestamp),
      avgResponseTime: point?.avgResponseTime ?? null,
      minResponseTime: point?.minResponseTime ?? null,
      maxResponseTime: point?.maxResponseTime ?? null,
      successful: point?.successful ?? 0,
      failed: point?.failed ?? 0,
      rateLimited: point?.rateLimited ?? 0,
    };
  });
}

export function formatChartTime(
  timestamp: number | undefined,
  range: AnalyticsRange,
) {
  if (timestamp === undefined || !Number.isFinite(timestamp)) return "";

  return new Intl.DateTimeFormat(undefined, {
    month: "short",
    day: "numeric",
    ...(range === "24h"
      ? { hour: "numeric" as const, minute: "2-digit" as const }
      : {}),
  }).format(timestamp);
}

export function formatOutcomeBucketTime(
  timestamp: number | undefined,
  range: AnalyticsRange,
) {
  if (timestamp === undefined || !Number.isFinite(timestamp)) return "";
  if (range !== "24h") return formatChartTime(timestamp, range);

  const formatter = new Intl.DateTimeFormat(undefined, {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
    timeZoneName: "short",
  });

  return `${formatter.format(timestamp)} – ${formatter.format(timestamp + 60 * 60 * 1000)}`;
}

export function formatCheckTime(timestamp: number | undefined) {
  if (timestamp === undefined || !Number.isFinite(timestamp)) return "";

  return new Intl.DateTimeFormat(undefined, {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }).format(timestamp);
}
