import { NextResponse } from "next/server";
import { GroupFullError, PersistenceError } from "@/data/store";

export function handleRouteError(err: unknown): NextResponse {
  if (err instanceof GroupFullError) {
    return NextResponse.json({ error: err.message }, { status: 409 });
  }
  if (err instanceof PersistenceError) {
    return NextResponse.json(
      { error: "Database service unavailable. Please try again later." },
      { status: 503 },
    );
  }
  return NextResponse.json(
    { error: "Unexpected server error." },
    { status: 500 },
  );
}
