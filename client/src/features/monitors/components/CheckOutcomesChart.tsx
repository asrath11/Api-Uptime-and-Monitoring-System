import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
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
  buildChartData,
  formatOutcomeBucketTime,
  tooltipContentStyle,
} from "./chartUtils";

export function CheckOutcomesChart({
  trend,
  range,
}: {
  trend: MonitorAnalytics["trend"];
  range: AnalyticsRange;
}) {
  const chartData = buildChartData(trend, range);
  const bucketDescription = range === "24h" ? "Hourly" : "Daily";

  return (
    <Card className="min-w-0 overflow-hidden">
      <CardHeader>
        <CardTitle className="text-sm">Check outcomes</CardTitle>
        <CardDescription>
          {bucketDescription} successful, failed, and rate-limited checks
        </CardDescription>
      </CardHeader>

      <CardContent className="h-72 min-w-0 pr-4">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart
            data={chartData}
            margin={{ top: 8, right: 8, bottom: 4, left: 0 }}
          >
            <CartesianGrid
              stroke="var(--border)"
              strokeDasharray="3 3"
              vertical={false}
            />
            <XAxis
              dataKey="label"
              tickLine={false}
              axisLine={false}
              tick={axisTickStyle}
              minTickGap={24}
              interval="preserveStartEnd"
              fontSize={11}
            />
            <YAxis
              allowDecimals={false}
              tickLine={false}
              axisLine={false}
              tick={axisTickStyle}
              width={35}
              fontSize={11}
            />
            <Tooltip
              labelFormatter={(_, payload) =>
                formatOutcomeBucketTime(
                  payload?.[0]?.payload?.timestamp,
                  range,
                )
              }
              contentStyle={tooltipContentStyle}
            />
            <Legend wrapperStyle={{ fontSize: 12 }} />
            <Bar
              dataKey="successful"
              name="Successful"
              stackId="checks"
              fill="var(--success)"
              radius={[2, 2, 0, 0]}
              isAnimationActive={false}
            />
            <Bar
              dataKey="failed"
              name="Failed"
              stackId="checks"
              fill="var(--destructive)"
              isAnimationActive={false}
            />
            <Bar
              dataKey="rateLimited"
              name="Rate limited"
              stackId="checks"
              fill="var(--warning)"
              isAnimationActive={false}
            />
          </BarChart>
        </ResponsiveContainer>
      </CardContent>
    </Card>
  );
}
