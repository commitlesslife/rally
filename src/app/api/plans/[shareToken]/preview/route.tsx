import { ImageResponse } from "next/og";
import { NextResponse } from "next/server";
import sharp from "sharp";
import { getPlanPicks, photoCaption } from "@/data/plan-picks";
import { handleRouteError } from "@/lib/api-errors";
import { checkRateLimit, getClientIp, tooManyRequests } from "@/lib/rate-limit";

/**
 * Link-preview image (1200×630) for a shared results link: the group's top
 * pick with its photo. Shows no names. WhatsApp, LinkedIn etc. fetch this.
 */
const NIGHT = "#15111e";
const PAPER = "#f4ecda";
const MAGENTA = "#ff4f8b";
const LIME = "#c9f25d";
const FOG = "#a79fbb";

export async function GET(request: Request, context: { params: Promise<{ shareToken: string }> }) {
  const rl = await checkRateLimit(`preview:${getClientIp(request)}`, 30);
  if (!rl.allowed) return tooManyRequests("Too many previews. Give it a moment.", rl);

  try {
    const { shareToken } = await context.params;
    const picks = await getPlanPicks(shareToken);
    // Gone or nothing picked yet: fall back to the generic Rally card.
    if (!picks?.top) return NextResponse.redirect(new URL("/opengraph-image", request.url), 302);

    const a = picks.top.activity;
    const photo = a.imageUrl ? new URL(a.imageUrl, request.url).toString() : null;
    const caption = photoCaption(a);
    const more = picks.rest.length;

    const png = new ImageResponse(
      (
        <div style={{ width: 1200, height: 630, background: NIGHT, display: "flex", color: PAPER }}>
          {photo && (
            <div style={{ display: "flex", position: "relative", width: 560, height: 630 }}>
              {/* eslint-disable-next-line @next/next/no-img-element -- rendered by next/og */}
              <img src={photo} alt="" width={560} height={630} style={{ objectFit: "cover" }} />
              {caption && (
                <div style={{ display: "flex", position: "absolute", left: 0, right: 0, bottom: 0, padding: "10px 18px", background: "rgba(0,0,0,0.55)", color: "#fff", fontSize: 18 }}>
                  {caption}
                </div>
              )}
            </div>
          )}
          <div style={{ display: "flex", flexDirection: "column", flex: 1, padding: 56 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 12, color: LIME, fontSize: 24, letterSpacing: 4 }}>
              <div style={{ width: 18, height: 18, borderRadius: 9, background: MAGENTA }} />
              OUR RALLY MIX
            </div>
            <div style={{ display: "flex", color: MAGENTA, fontSize: 26, marginTop: 40, letterSpacing: 2 }}>TOP PICK</div>
            <div style={{ display: "flex", fontSize: photo ? 56 : 72, fontWeight: 800, lineHeight: 1.08, marginTop: 10 }}>{a.title}</div>
            {a.localityName && <div style={{ display: "flex", fontSize: 28, color: FOG, marginTop: 16 }}>{a.localityName}</div>}
            <div style={{ display: "flex", flex: 1 }} />
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", fontSize: 28 }}>
              <div style={{ display: "flex", color: FOG }}>
                {more > 0 ? `+ ${more} more pick${more > 1 ? "s" : ""} · tap to vote` : "Tap to vote"}
              </div>
              <div style={{ display: "flex", color: MAGENTA, fontWeight: 700 }}>Rally</div>
            </div>
          </div>
        </div>
      ),
      { width: 1200, height: 630 },
    );
    // Chat apps skip large previews (WhatsApp ~300 KB), so send a JPEG instead of the PNG.
    const jpeg = await sharp(Buffer.from(await png.arrayBuffer())).jpeg({ quality: 78, mozjpeg: true }).toBuffer();
    return new Response(new Uint8Array(jpeg), {
      headers: { "Content-Type": "image/jpeg", "Cache-Control": "public, max-age=600" },
    });
  } catch (err) {
    return handleRouteError(err);
  }
}
