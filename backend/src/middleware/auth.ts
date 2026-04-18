import { NextFunction, Request, Response } from "express";
import jwt from "jsonwebtoken";
import { AuthenticatedRequest, JwtPayload } from "../types";

const jwtSecret: string = process.env.JWT_SECRET ?? "";

if (!jwtSecret) {
  throw new Error("JWT_SECRET is required");
}

function isJwtPayload(value: unknown): value is JwtPayload {
  if (!value || typeof value !== "object") {
    return false;
  }

  const candidate = value as Partial<JwtPayload>;
  return (
    typeof candidate.voterId === "string" &&
    typeof candidate.email === "string" &&
    typeof candidate.isAdmin === "boolean"
  );
}

export function requireAuth(req: Request & AuthenticatedRequest, res: Response, next: NextFunction): void {
  const header = req.headers.authorization;
  if (!header?.startsWith("Bearer ")) {
    res.status(401).json({ error: "Missing bearer token" });
    return;
  }

  const token = header.replace("Bearer ", "");

  try {
    const payload = jwt.verify(token, jwtSecret);
    if (!isJwtPayload(payload)) {
      res.status(401).json({ error: "Invalid token payload" });
      return;
    }

    req.user = payload;
    next();
  } catch (_err) {
    res.status(401).json({ error: "Invalid token" });
  }
}

export function requireAdmin(req: Request & AuthenticatedRequest, res: Response, next: NextFunction): void {
  if (!req.user) {
    res.status(401).json({ error: "Unauthenticated" });
    return;
  }

  if (!req.user.isAdmin) {
    res.status(403).json({ error: "Admin only" });
    return;
  }

  next();
}
