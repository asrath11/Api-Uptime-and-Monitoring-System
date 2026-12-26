import { memo } from "react";

import type {
  AnalyticsRange,
  MonitorAnalytics,
} from "@/features/monitors/api/monitorApi";
import { CheckOutcomesChart } from "./CheckOutcomesChart";
import { ResponseTimeChart } from "./ResponseTimeChart";

function MonitorAnalyticsCharts({
  analytics,
  range,
}: {
  analytics: MonitorAnalytics;
  range: AnalyticsRange;
}) {
  return (
    <div className="grid min-w-0 grid-cols-1 gap-4 xl:grid-cols-2">
      <ResponseTimeChart analytics={analytics} range={range} />
      <CheckOutcomesChart trend={analytics.trend} range={range} />
    </div>
  );
}

export default memo(MonitorAnalyticsCharts);
