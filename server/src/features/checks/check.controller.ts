import type { Request, Response } from "express";
import mongoose from "mongoose";

import Check from "@/features/checks/check.model.js";
import Monitor from "@/features/monitors/monitor.model.js";
import { performApiCheck } from "@/features/checks/check.service.js";
import { asyncWrapper } from "@/utils/asyncWrapper.js";

export const createCheck = asyncWrapper(async (req: Request, res: Response) => {
  const { monitorId } = req.params;
  const userId = req.user?._id;

  if (!userId) {
    return res.status(401).json({
      success: false,
      message: "Authentication required",
    });
  }

  if (
    typeof monitorId !== "string" ||
    !mongoose.Types.ObjectId.isValid(monitorId)
  ) {
    return res.status(400).json({
      success: false,
      message: "Invalid monitor ID",
    });
  }

  const monitor = await Monitor.findOne({
    _id: monitorId,
    userId,
  });

  if (!monitor) {
    return res.status(404).json({
      success: false,
      message: "Monitor not found",
    });
  }

  const outcome = await performApiCheck(monitor);

  const checkedAt = new Date();
  const check = await Check.create({
    monitorId: monitor._id,
    userId,
    ...outcome,
    checkedAt,
  });

  if (outcome.status !== "RATE_LIMITED") {
    // A 429 response does not replace the monitor's last known UP/DOWN state.
    monitor.currentStatus = outcome.status;
  }

  monitor.lastCheckedAt = checkedAt;
  const checkedMinute = new Date(
    Math.floor(checkedAt.getTime() / 60_000) * 60_000,
  );
  monitor.nextCheckAt = new Date(
    checkedMinute.getTime() + monitor.intervalSeconds * 1000,
  );
  await monitor.save();

  return res.status(201).json({
    success: true,
    data: check,
  });
});
