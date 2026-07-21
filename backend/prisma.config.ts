import dotenv from "dotenv";
import path from "path";
import { defineConfig } from "prisma/config";

// Load .env relative to this config file location so running CLI from any directory works
dotenv.config({ path: path.resolve(import.meta.dirname, ".env") });

const databaseUrl = process.env["DATABASE_URL"] ?? "";

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    path: "prisma/migrations",
  },
  datasource: {
    url: databaseUrl,
  },
});

