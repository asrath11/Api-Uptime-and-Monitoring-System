import type {
  AnalyticsRange,
  MonitorAnalytics,
} from "@/features/monitors/api/monitorApi";

// Chart tooltip styling
export const tooltipContentStyle = {
  backgroundColor: "var(--popover)",
  borderColor: "var(--border)",
  borderRadius: "var(--radius)",
  color: "var(--popover-foreground)",
  fontSize: 12,
};

// Chart axis styling
export const axisTickStyle = {
  fill: "var(--muted-foreground)",
  fontSize: 11,
};

// Prepare data for the charts
export function buildChartData(
  trend: MonitorAnalytics["trend"],
  range: AnalyticsRange,
) {
  const isHourly = range === "24h";

  // Decide the time interval
  const interval = isHourly ? 60 * 60 * 1000 : 24 * 60 * 60 * 1000;

  // Decide how many buckets the chart needs
  let count = 30;

  if (range === "24h") {
    count = 24;
  } else if (range === "7d") {
    count = 7;
  }

  // Get the current UTC hour or day
  const now = new Date();

  let currentBucket: number;

  if (isHourly) {
    currentBucket = Date.UTC(
      now.getUTCFullYear(),
      now.getUTCMonth(),
      now.getUTCDate(),
      now.getUTCHours(),
    );
  } else {
    currentBucket = Date.UTC(
      now.getUTCFullYear(),
      now.getUTCMonth(),
      now.getUTCDate(),
    );
  }

  // Store existing data using its time as the key
  const buckets = new Map();

  for (const point of trend) {
    const timestamp = new Date(point.timestamp).getTime();
    const bucketTime = Math.floor(timestamp / interval) * interval;

    buckets.set(bucketTime, point);
  }

  // Create all required time buckets
  const chartData = [];

  for (let i = 0; i < count; i++) {
    const timestamp = currentBucket - (count - 1 - i) * interval;

    const point = buckets.get(timestamp);

    chartData.push({
      timestamp,

      label: isHourly
        ? new Date(timestamp).toLocaleTimeString([], {
            hour: "numeric",
            minute: "2-digit",
            timeZone: "UTC",
          })
        : new Date(timestamp).toLocaleDateString([], {
            month: "short",
            day: "numeric",
            timeZone: "UTC",
          }),

      avgResponseTime: point?.avgResponseTime ?? null,
      minResponseTime: point?.minResponseTime ?? null,
      maxResponseTime: point?.maxResponseTime ?? null,

      successful: point?.successful ?? 0,
      failed: point?.failed ?? 0,
      rateLimited: point?.rateLimited ?? 0,
    });
  }

  return chartData;
}

// Format timestamps for chart tooltips
export function formatChartTime(
  timestamp: number | undefined,
  range: AnalyticsRange,
) {
  if (timestamp === undefined || !Number.isFinite(timestamp)) {
    return "";
  }

  const date = new Date(timestamp);

  if (range === "24h") {
    return date.toLocaleString([], {
      month: "short",
      day: "numeric",
      hour: "numeric",
      minute: "2-digit",
    });
  }

  return date.toLocaleDateString([], {
    month: "short",
    day: "numeric",
  });
}

export function formatOutcomeBucketTime(
  timestamp: number | undefined,
  range: AnalyticsRange,
) {
  if (timestamp === undefined || !Number.isFinite(timestamp)) {
    return "";
  }

  return formatChartTime(timestamp, range);
}

export function formatCheckTime(timestamp: number | undefined) {
  if (timestamp === undefined || !Number.isFinite(timestamp)) {
    return "";
  }

  return new Intl.DateTimeFormat(undefined, {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }).format(timestamp);
}
