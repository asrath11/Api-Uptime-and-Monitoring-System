import cron from "node-cron";
import Monitor from "@/features/monitors/monitor.model.js";
import Check from "@/features/checks/check.model.js";
import { performApiCheck } from "@/features/checks/check.service.js";

export function startMonitorScheduler() {
  cron.schedule(
    "* * * * *",
    async () => {
      try {
        const now = new Date(
          Math.floor(Date.now() / 60_000) * 60_000,
        );

        // MongoDB applies each monitor's own interval in the query, including monitors that have never been checked.
        const monitors = await Monitor.find({
          isPaused: { $ne: true },
          $or: [
              { nextCheckAt: { $lte: now } },
              {
                nextCheckAt: null,
                lastCheckedAt: null,
              },
              { nextCheckAt: { $exists: false }, lastCheckedAt: null },
              { nextCheckAt: { $exists: false }, lastCheckedAt: { $exists: false } },
              {
                nextCheckAt: { $exists: false },
                $expr: {
                  $lte: [
                    {
                      $add: [
                        "$lastCheckedAt",
                        { $multiply: ["$intervalSeconds", 1000] },
                      ],
                    },
                    now,
                  ],
                },
              },
          ],
        });

        for (const monitor of monitors) {
          try {
            const activeMonitor = await Monitor.findOne({
              _id: monitor._id,
              isPaused: { $ne: true },
            });
            if (!activeMonitor) continue;

            const outcome = await performApiCheck(activeMonitor);
            const checkedAt = new Date();

            await Check.create({
              monitorId: activeMonitor._id,
              userId: activeMonitor.userId,
              ...outcome,
              checkedAt,
            });

            if (outcome.status !== "RATE_LIMITED") {
              // Preserve the last UP/DOWN result when the target returns HTTP 429.
              activeMonitor.currentStatus = outcome.status;
            }

            activeMonitor.lastCheckedAt = checkedAt;
            activeMonitor.nextCheckAt = new Date(
              now.getTime() + activeMonitor.intervalSeconds * 1000,
            );
            await activeMonitor.save();

            console.log(
              `Monitor ${activeMonitor._id}: ${outcome.status}, ` +
                `${outcome.responseTimeMs} ms`,
            );
          } catch (error) {
            console.error(`Failed to check monitor ${monitor._id}:`, error);
          }
        }
      } catch (error) {
        console.error("Monitor scheduler failed:", error);
      }
    },
    {
      noOverlap: true,
    },
  );

  console.log("Monitor scheduler started.");
}
