import { Request, Response, NextFunction } from "express";

// Async controller errors are forwarded to the global Express error handler.
export function asyncWrapper(fn: Function) {
  return function (req: Request, res: Response, next: NextFunction) {
    Promise.resolve(fn(req, res, next)).catch(next);
  }}