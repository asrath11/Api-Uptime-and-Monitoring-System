import { Request, Response } from "express";
import {
  CreateMonitorInput,
  PartialUpdateMonitorInput,
} from "./monitor.schema.js";
import Monitor from "./monitor.model.js";
import { asyncWrapper } from "@/utils/asyncWrapper.js";
import mongoose from "mongoose";
import Check from "../checks/check.model.js";

export const createMonitor = asyncWrapper(
  async (req: Request, res: Response) => {
    const {
      name,
      url,
      method,
      intervalSeconds,
      timeoutSeconds,
      expectedStatusCode,
    } = req.body as CreateMonitorInput;
    const userId = req.user?._id;
    const currentMinute = new Date(
      Math.floor(Date.now() / 60_000) * 60_000,
    );
    const monitor = await Monitor.create({
      name,
      url,
      method,
      intervalSeconds,
      timeoutSeconds,
      expectedStatusCode,
      userId,
      nextCheckAt: new Date(
        currentMinute.getTime() + intervalSeconds * 1000,
      ),
    });
    res.status(201).json({
      success: true,
      data: monitor,
    });
  },
);

export const getMonitors = asyncWrapper(async (req: Request, res: Response) => {
  const userId = req.user?._id;
  const monitors = await Monitor.find({ userId });
  res.status(200).json({
    success: true,
    data: monitors,
  });
});

export const getMonitorById = asyncWrapper(
  async (req: Request, res: Response) => {
    const { id } = req.params;
    const monitor = await Monitor.findOne({ _id: id, userId: req.user?._id });
    if (!monitor) {
      return res.status(404).json({
        success: false,
        message: "Monitor not found",
      });
    }
    res.status(200).json({
      success: true,
      data: monitor,
    });
  },
);

export const partialUpdateMonitor = asyncWrapper(
  async (req: Request, res: Response) => {
    const { id } = req.params;
    const updates = req.body as PartialUpdateMonitorInput;
    const existing = await Monitor.findOne({
      _id: id,
      userId: req.user?._id,
    });

    if (!existing) {
      res.status(404).json({
        success: false,
        message: "Monitor not found",
      });
      return;
    }

    Object.assign(existing, updates);

    if (updates.isPaused === true) {
      existing.nextCheckAt = null;
    } else if (updates.isPaused === false) {
      const currentMinute = new Date(
        Math.floor(Date.now() / 60_000) * 60_000,
      );
      existing.nextCheckAt = new Date(
        currentMinute.getTime() + existing.intervalSeconds * 1000,
      );
    } else if (updates.intervalSeconds !== undefined && !existing.isPaused) {
      const currentMinute = new Date(
        Math.floor(Date.now() / 60_000) * 60_000,
      );
      existing.nextCheckAt = new Date(
        currentMinute.getTime() + existing.intervalSeconds * 1000,
      );
    }

    await existing.save();

    res.status(200).json({
      success: true,
      data: existing,
    });
  },
);

export const deleteMonitor = asyncWrapper(
  async (req: Request, res: Response) => {
    const { id } = req.params;

    if (typeof id !== "string" || !mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid monitor ID",
      });
    }

    const monitor = await Monitor.findOneAndDelete({
      _id: id,
      userId: req.user?._id,
    });
    if (!monitor) {
      return res.status(404).json({
        success: false,
        message: "Monitor not found",
      });
    }

    // The monitor and its historical check records are deleted together to avoid orphaned analytics data.
    await Check.deleteMany({
      monitorId: monitor._id,
      userId: req.user?._id,
    });

    res.status(200).json({
      success: true,
      message: "Monitor deleted successfully",
    });
  },
);

export const analyticsMonitor = asyncWrapper(
  async (req: Request, res: Response) => {
    const { id } = req.params;
    const range = req.query.range ?? "24h";
    if (range !== "24h" && range !== "7d" && range !== "30d") {
      return res.status(400).json({
        success: false,
        message: "Range must be one of: 24h, 7d, 30d",
      });
    }

    // 24h uses hourly buckets and 7d/30d use daily buckets; the range starts at a completed UTC bucket boundary.
    const match = {
      userId: new mongoose.Types.ObjectId(req.user?._id as string),
      monitorId: new mongoose.Types.ObjectId(id as string),
    };
    const now = Date.now();
    const bucketUnit = range === "24h" ? "hour" : "day";
    const bucketCount = range === "24h" ? 24 : range === "7d" ? 7 : 30;
    const bucketMilliseconds =
      bucketUnit === "hour" ? 60 * 60 * 1000 : 24 * 60 * 60 * 1000;
    const currentBucket =
      Math.floor(now / bucketMilliseconds) * bucketMilliseconds;
    const since = new Date(
      currentBucket - (bucketCount - 1) * bucketMilliseconds,
    );
    const rangeMatch = {
      ...match,
      checkedAt: { $gte: since, $lte: new Date(now) },
    };
    const [summary, hourlyTrend, latestResponseChecks] = await Promise.all([
      // Summary pipeline: filter the owner's checks, aggregate totals and response-time statistics, then calculate uptime.
      Check.aggregate([
        { $match: rangeMatch },
        {
          $group: {
            _id: null,
            count: { $sum: 1 },
            avgResponseTime: { $avg: "$responseTimeMs" },
            minResponseTime: { $min: "$responseTimeMs" },
            maxResponseTime: { $max: "$responseTimeMs" },
            success: {
              $sum: {
                $cond: [{ $eq: ["$status", "UP"] }, 1, 0],
              },
            },
            failure: {
              $sum: {
                $cond: [{ $eq: ["$status", "DOWN"] }, 1, 0],
              },
            },
            rateLimited: {
              $sum: {
                $cond: [{ $eq: ["$status", "RATE_LIMITED"] }, 1, 0],
              },
            },
          },
        },
        {
          $project: {
            _id: 0,
            status: 1,
            avgResponseTime: { $floor: "$avgResponseTime" },
            minResponseTime: 1,
            maxResponseTime: 1,
            success: 1,
            count: 1,
            failure: 1,
            rateLimited: 1,
            rateLimitedCount: "$rateLimited",
            upTimePercentage: {
              // Uptime excludes 429 responses because they are neither a successful check nor a failed target request.
              $cond: [
                { $gt: [{ $add: ["$success", "$failure"] }, 0] },
                {
                  $multiply: [
                    {
                      $divide: ["$success", { $add: ["$success", "$failure"] }],
                    },
                    100,
                  ],
                },
                0,
              ],
            },
          },
        },
      ]),
      Check.aggregate([
        // Trend pipeline: group checks into fixed time buckets and return average/minimum/maximum outcomes per bucket.
        { $match: rangeMatch },
        {
          $group: {
            _id: {
              $dateTrunc: {
                date: "$checkedAt",
                unit: bucketUnit,
                timezone: "UTC",
              },
            },
            avgResponseTime: { $avg: "$responseTimeMs" },
            minResponseTime: { $min: "$responseTimeMs" },
            maxResponseTime: { $max: "$responseTimeMs" },
            successful: {
              $sum: { $cond: [{ $eq: ["$status", "UP"] }, 1, 0] },
            },
            failed: {
              $sum: { $cond: [{ $eq: ["$status", "DOWN"] }, 1, 0] },
            },
            rateLimited: {
              $sum: { $cond: [{ $eq: ["$status", "RATE_LIMITED"] }, 1, 0] },
            },
            count: { $sum: 1 },
          },
        },
        {
          $project: {
            _id: 0,
            timestamp: "$_id",
            avgResponseTime: { $floor: "$avgResponseTime" },
            minResponseTime: { $floor: "$minResponseTime" },
            maxResponseTime: { $floor: "$maxResponseTime" },
            successful: 1,
            failed: 1,
            rateLimited: 1,
            count: 1,
          },
        },
        { $sort: { timestamp: 1 } },
        { $limit: bucketCount },
      ]),
      Check.aggregate([
        // Individual-response pipeline: keep only the latest 5,000 points so the chart does not receive an unbounded result.
        { $match: rangeMatch },
        { $sort: { checkedAt: -1 } },
        { $limit: 5000 },
        {
          $project: {
            _id: 0,
            timestamp: "$checkedAt",
            responseMs: "$responseTimeMs",
          },
        },
      ]),
    ]);
    const responseChecks = latestResponseChecks.reverse();
    const responseChecksTruncated =
      (summary[0]?.count ?? 0) > responseChecks.length;

    res.status(200).json({
      success: true,
      data: {
        monitorId: id,
        analytics: {
          ...(summary[0] || {
            count: 0,
            avgResponseTime: 0,
            minResponseTime: 0,
            maxResponseTime: 0,
            success: 0,
            failure: 0,
            rateLimited: 0,
            upTimePercentage: 0,
          }),
          range,
          trend: hourlyTrend,
          responseChecks,
          responseChecksTruncated,
        },
      },
    });
  },
);
