import { afterEach, describe, expect, it } from "vitest";
import { resolveSeedMode, runSeedImport } from "./seed-import";

const originalDatabaseUrl = process.env.DATABASE_URL;

afterEach(() => {
  if (originalDatabaseUrl === undefined) {
    delete process.env.DATABASE_URL;
  } else {
    process.env.DATABASE_URL = originalDatabaseUrl;
  }
});

describe("Seed import command modes", () => {
  it("parses explicit --mode=demo and --mode=pilot flags", () => {
    expect(resolveSeedMode(["--mode=demo"])).toBe("demo");
    expect(resolveSeedMode(["--mode=pilot"])).toBe("pilot");
    expect(resolveSeedMode(["--mode=reference"])).toBe("reference");
    expect(() => resolveSeedMode(["--mode=invalid"])).toThrow(/Invalid catalog seed mode/);
  });

  it("pilot seed path rejects demo_only records and placeholder example.org URLs", async () => {
    await expect(runSeedImport({ mode: "pilot" })).rejects.toThrow(
      /Seed validation failed \(pilot mode\)/,
    );
    await expect(runSeedImport({ mode: "pilot" })).rejects.toThrow(/demo_only/);
    await expect(runSeedImport({ mode: "pilot" })).rejects.toThrow(/example\.org/);
  });

  it("demo seed path passes validation and requires DATABASE_URL only for DB writes", async () => {
    delete process.env.DATABASE_URL;
    await expect(runSeedImport({ mode: "demo" })).rejects.toThrow(
      /DATABASE_URL is not configured/,
    );
  });

  it("reference seed skips demo validation and only needs a database to write", async () => {
    delete process.env.DATABASE_URL;
    await expect(runSeedImport({ mode: "reference" })).rejects.toThrow(/DATABASE_URL is not configured/);
  });
});
