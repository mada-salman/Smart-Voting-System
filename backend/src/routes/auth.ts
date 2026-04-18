import bcrypt from "bcryptjs";
import { randomUUID } from "crypto";
import { Request } from "express";
import { Router } from "express";
import jwt from "jsonwebtoken";
import { query } from "../db";
import { requireAuth } from "../middleware/auth";
import { AuthenticatedRequest } from "../types";

const router = Router();

const jwtSecret: string = process.env.JWT_SECRET ?? "";
const adminEmails = (process.env.ADMIN_EMAILS ?? "")
  .split(",")
  .map((e) => e.trim().toLowerCase())
  .filter(Boolean);
const adminPassword = process.env.ADMIN_PASSWORD ?? "";

if (!jwtSecret) {
  throw new Error("JWT_SECRET is required");
}

function createToken(voterId: string, email: string): string {
  const isAdmin = adminEmails.includes(email.toLowerCase());
  return jwt.sign({ voterId, email, isAdmin }, jwtSecret, { expiresIn: "12h" });
}

async function ensureAdminVoterRecord(email: string): Promise<{ id: string; email: string }> {
  const normalized = email.toLowerCase();
  const existing = await query<{ id: string; email: string }>(
    "SELECT id, email FROM voters WHERE email = $1",
    [normalized]
  );

  if ((existing.rowCount ?? 0) > 0) {
    return existing.rows[0];
  }

  const passwordHash = await bcrypt.hash(adminPassword, 10);
  const inserted = await query<{ id: string; email: string }>(
    `INSERT INTO voters (email, national_id, password_hash)
     VALUES ($1, $2, $3)
     RETURNING id, email`,
    [normalized, `admin-${randomUUID()}`, passwordHash]
  );

  return inserted.rows[0];
}

router.post("/register", async (req, res, next) => {
  try {
    const { email, national_id, password } = req.body as {
      email?: string;
      national_id?: string;
      password?: string;
    };

    if (!email || !national_id || !password) {
      res.status(400).json({ error: "email, national_id and password are required" });
      return;
    }

    if (adminEmails.includes(email.toLowerCase())) {
      res.status(403).json({ error: "Admin accounts are configured by environment and cannot self-register" });
      return;
    }

    const passwordHash = await bcrypt.hash(password, 10);

    const inserted = await query<{ id: string }>(
      `INSERT INTO voters (email, national_id, password_hash)
       VALUES ($1, $2, $3)
       RETURNING id`,
      [email.toLowerCase(), national_id, passwordHash]
    );

    const voterId = inserted.rows[0].id;
    const token = createToken(voterId, email);

    res.json({ token });
  } catch (err) {
    next(err);
  }
});

router.post("/login", async (req, res, next) => {
  try {
    const { email, password } = req.body as { email?: string; password?: string };

    if (!email || !password) {
      res.status(400).json({ error: "email and password are required" });
      return;
    }

    const normalizedEmail = email.toLowerCase();
    if (adminEmails.includes(normalizedEmail)) {
      if (!adminPassword) {
        res.status(500).json({ error: "ADMIN_PASSWORD is not configured" });
        return;
      }

      if (password !== adminPassword) {
        res.status(401).json({ error: "Invalid credentials" });
        return;
      }

      const adminRecord = await ensureAdminVoterRecord(normalizedEmail);
      const token = createToken(adminRecord.id, adminRecord.email);
      res.json({ token });
      return;
    }

    const voter = await query<{
      id: string;
      email: string;
      password_hash: string;
    }>("SELECT id, email, password_hash FROM voters WHERE email = $1", [normalizedEmail]);

    if (voter.rowCount === 0) {
      res.status(401).json({ error: "Invalid credentials" });
      return;
    }

    const row = voter.rows[0];
    const ok = await bcrypt.compare(password, row.password_hash);
    if (!ok) {
      res.status(401).json({ error: "Invalid credentials" });
      return;
    }

    const token = createToken(row.id, row.email);
    res.json({ token });
  } catch (err) {
    next(err);
  }
});

router.get("/me", requireAuth, (req: Request & AuthenticatedRequest, res) => {
  const user = req.user;
  if (!user) {
    res.status(401).json({ error: "Unauthenticated" });
    return;
  }

  res.json({
    voterId: user.voterId,
    email: user.email,
    isAdmin: user.isAdmin,
  });
});

export default router;
