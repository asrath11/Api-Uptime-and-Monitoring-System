import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import type {
  AnalyticsRange,
  MonitorAnalytics,
} from "@/features/monitors/api/monitorApi";
import {
  axisTickStyle,
  formatChartTime,
  formatCheckTime,
  tooltipContentStyle,
} from "./chartUtils";

export function ResponseTimeChart({
  analytics,
  range,
}: {
  analytics: MonitorAnalytics;
  range: AnalyticsRange;
}) {
  const responseTimeData = analytics.responseChecks
    .map((check) => ({
      timestamp: new Date(check.timestamp).getTime(),
      responseMs: check.responseMs,
    }))
    .filter(
      (check) =>
        Number.isFinite(check.timestamp) && Number.isFinite(check.responseMs),
    )
    .sort((a, b) => a.timestamp - b.timestamp);

  return (
    <Card className="min-w-0 overflow-hidden">
      <CardHeader>
        <CardTitle className="text-sm">Response times</CardTitle>
        <CardDescription>
          Individual check response times in milliseconds
        </CardDescription>
      </CardHeader>

      <CardContent className="min-w-0 space-y-3 pr-4">
        <div className="h-56 w-full min-w-0">
          {responseTimeData.length > 0 ? (
            <ResponsiveContainer width="100%" height="100%">
              <LineChart
                data={responseTimeData}
                margin={{ top: 8, right: 12, bottom: 4, left: 4 }}
              >
                <CartesianGrid
                  stroke="var(--border)"
                  strokeDasharray="3 3"
                  vertical={false}
                />
                <XAxis
                  dataKey="timestamp"
                  type="number"
                  scale="time"
                  domain={["dataMin", "dataMax"]}
                  tickFormatter={(value) =>
                    formatChartTime(Number(value), range)
                  }
                  tickCount={5}
                  minTickGap={32}
                  tickLine={true}
                  axisLine={true}
                  tick={axisTickStyle}
                  fontSize={11}
                  padding={{ left: 4, right: 4 }}
                />
                <YAxis
                  width={48}
                  tickLine={true}
                  axisLine={true}
                  tick={axisTickStyle}
                  tickFormatter={(value) => `${value} ms`}
                  domain={[0, "auto"]}
                  allowDecimals={false}
                  fontSize={11}
                />
                <Tooltip
                  labelFormatter={(value) => formatCheckTime(Number(value))}
                  formatter={(value) => [
                    value == null ? "No data" : `${value} ms`,
                    "Response time",
                  ]}
                  contentStyle={tooltipContentStyle}
                />
                <Line
                  type="monotone"
                  dataKey="responseMs"
                  name="Response time"
                  stroke="var(--chart-1)"
                  strokeWidth={2}
                  dot={false}
                  activeDot={{ r: 4 }}
                  connectNulls={false}
                  isAnimationActive={false}
                />
              </LineChart>
            </ResponsiveContainer>
          ) : (
            <div className="flex h-full items-center justify-center rounded-md border border-dashed text-sm text-muted-foreground">
              No response-time data available for this period.
            </div>
          )}
        </div>

        {analytics.responseChecksTruncated && (
          <p className="text-center text-xs text-muted-foreground">
            Showing the latest 5,000 checks in this range.
          </p>
        )}

        <div
          className="grid grid-cols-1 gap-2 sm:grid-cols-3"
          role="group"
          aria-label="Response time summary"
        >
          {[
            {
              label: "Average",
              value: analytics.avgResponseTime,
              className:
                "bg-secondary border-secondary-foreground/30 text-secondary-foreground",
            },
            {
              label: "Minimum",
              value: analytics.minResponseTime,
              className:
                "bg-success/10 border-success/30 text-success-foreground",
            },
            {
              label: "Maximum",
              value: analytics.maxResponseTime,
              className:
                "bg-destructive/10 border-destructive/30 text-destructive-foreground",
            },
          ].map(({ label, value, className }) => (
            <div
              key={label}
              className={`min-w-0 rounded-md border px-3 py-2 ${className}`}
            >
              <p className="text-[11px] opacity-80">{label}</p>
              <p className="mt-1 text-sm font-semibold tabular-nums">
                {analytics.count > 0 && value != null ? (
                  <>
                    {value}
                    <span className="ml-1 text-xs font-normal opacity-70">
                      ms
                    </span>
                  </>
                ) : (
                  "—"
                )}
              </p>
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}
