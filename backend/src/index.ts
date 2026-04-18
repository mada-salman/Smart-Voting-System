import "dotenv/config";
import cors from "cors";
import express from "express";
import { ensureSchema, query, waitForDbConnection } from "./db";
import authRoutes from "./routes/auth";
import electionRoutes from "./routes/election";
import voteRoutes from "./routes/vote";

const app = express();
const port = Number(process.env.PORT || 4000);

app.use(cors());
app.use(express.json());

app.get("/health", (_req, res) => {
  res.json({ status: "ok" });
});

app.use("/api/auth", authRoutes);
app.use("/api/election", electionRoutes);
app.use("/api/vote", voteRoutes);
app.get("/api/verify/:receipt_hash", async (req, res, next) => {
  try {
    const found = await query("SELECT 1 FROM ballots WHERE receipt_hash = $1", [req.params.receipt_hash]);
    res.json({ counted: (found.rowCount ?? 0) > 0 });
  } catch (err) {
    next(err);
  }
});

app.use((err: Error, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  const message = err.message || "Internal server error";
  const detail = process.env.NODE_ENV === "production" ? undefined : message;
  res.status(500).json({ error: "Internal server error", detail });
});

waitForDbConnection()
  .then(() => ensureSchema())
  .then(() => {
    app.listen(port, () => {
      console.log(`Backend listening on ${port}`);
    });
  })
  .catch((err) => {
    console.error("Database connection failed", err);
    process.exit(1);
  });
