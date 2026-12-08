import { ImageResponse } from "next/og";
import { NextResponse } from "next/server";
import { getPlanByShareToken } from "@/data/store";
import { getTravelAdjustedCatalog } from "@/data/travel";
import { generateRecommendations } from "@/domain/ranking";
import { handleRouteError } from "@/lib/api-errors";
import { checkRateLimit, getClientIp, tooManyRequests } from "@/lib/rate-limit";

/**
 * A story-sized picture of the plan (1080×1920 PNG) to share on WhatsApp or
 * Instagram. It never shows the share link or anyone's name: posting it
 * publicly must not give strangers a way into the plan.
 */
const W = 1080;
const H = 1920;
const NIGHT = "#15111e";
const PAPER = "#f4ecda";
const MAGENTA = "#ff4f8b";
const LIME = "#c9f25d";
const FOG = "#a79fbb";

function when(d: Date): string {
  return d.toLocaleString("en-IN", {
    weekday: "long",
    day: "numeric",
    month: "short",
    hour: "numeric",
    minute: "2-digit",
    timeZone: "Asia/Kolkata",
  });
}

export async function GET(request: Request, context: { params: Promise<{ shareToken: string }> }) {
  const rl = await checkRateLimit(`card:${getClientIp(request)}`, 20);
  if (!rl.allowed) return tooManyRequests("Too many pictures. Give it a moment.", rl);

  try {
    const { shareToken } = await context.params;
    const record = await getPlanByShareToken(shareToken);
    if (!record) return NextResponse.json({ error: "This plan was not found or has expired." }, { status: 404 });

    const catalog = await getTravelAdjustedCatalog(record.plan.constraints);
    const result = generateRecommendations(catalog, record.plan.constraints, record.participants);
    const top = result.featured;
    const rest = result.alternates.slice(0, 3);
    const photo = top?.activity.imageUrl ? new URL(top.activity.imageUrl, request.url).toString() : null;
    const credit =
      top?.activity.imageUrl && top.activity.imageCredit
        ? top.activity.imageSourceUrl
          ? `Photo: ${top.activity.imageCredit} · ${top.activity.imageLicense ?? ""}`
          : top.activity.imageCredit
        : null;

    return new ImageResponse(
      (
        <div style={{ width: W, height: H, background: NIGHT, display: "flex", flexDirection: "column", padding: 80, color: PAPER }}>
          <div style={{ display: "flex", alignItems: "center", gap: 16, color: LIME, fontSize: 34, letterSpacing: 5 }}>
            <div style={{ width: 26, height: 26, borderRadius: 13, background: MAGENTA }} />
            REC · RALLY MIX
          </div>
          <div style={{ display: "flex", fontSize: 44, color: FOG, marginTop: 36 }}>Our plan for</div>
          <div style={{ display: "flex", fontSize: 64, fontWeight: 800, marginTop: 6 }}>
            {when(record.plan.constraints.outingStart)}
          </div>

          {top ? (
            <div style={{ display: "flex", flexDirection: "column", marginTop: 56, background: PAPER, color: "#1b1626", borderRadius: 40, overflow: "hidden" }}>
              {photo && (
                <div style={{ display: "flex", position: "relative", width: W - 160, height: 620 }}>
                  {/* eslint-disable-next-line @next/next/no-img-element -- rendered by next/og, not the browser */}
                  <img src={photo} alt="" width={W - 160} height={620} style={{ objectFit: "cover" }} />
                  {credit && (
                    <div style={{ display: "flex", position: "absolute", left: 0, right: 0, bottom: 0, padding: "14px 24px", background: "rgba(0,0,0,0.55)", color: "#fff", fontSize: 22 }}>
                      {credit}
                    </div>
                  )}
                </div>
              )}
              <div style={{ display: "flex", flexDirection: "column", padding: 48 }}>
                <div style={{ display: "flex", color: "#c2185b", fontSize: 30, fontWeight: 700, letterSpacing: 3 }}>TITLE TRACK</div>
                <div style={{ display: "flex", fontSize: 68, fontWeight: 800, lineHeight: 1.05, marginTop: 12 }}>{top.activity.title}</div>
                <div style={{ display: "flex", fontSize: 34, color: "#4a4358", marginTop: 18 }}>
                  {[top.activity.localityName, top.cost.displayLabel.replace(/₹/g, "Rs ")].filter(Boolean).join(" · ")}
                </div>
              </div>
            </div>
          ) : (
            <div style={{ display: "flex", fontSize: 52, marginTop: 80 }}>Still mixing. Add your vibe!</div>
          )}

          {rest.length > 0 && (
            <div style={{ display: "flex", flexDirection: "column", marginTop: 48, gap: 22 }}>
              {rest.map((r, i) => (
                <div key={r.activity.id} style={{ display: "flex", alignItems: "baseline", gap: 24, fontSize: 40 }}>
                  <div style={{ display: "flex", color: FOG, fontSize: 34, width: 60 }}>{String(i + 2).padStart(2, "0")}</div>
                  <div style={{ display: "flex", fontWeight: 700 }}>{r.activity.title}</div>
                </div>
              ))}
            </div>
          )}

          <div style={{ display: "flex", flex: 1 }} />
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", fontSize: 32, color: FOG }}>
            <div style={{ display: "flex" }}>Group plans nobody has to sit out.</div>
            <div style={{ display: "flex", color: MAGENTA, fontWeight: 700 }}>Rally</div>
          </div>
        </div>
      ),
      { width: W, height: H, headers: { "Cache-Control": "private, max-age=60" } },
    );
  } catch (err) {
    return handleRouteError(err);
  }
}
