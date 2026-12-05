import { ImageResponse } from "next/og";

export const alt = "Rally: press record on tonight";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

/** Share card: a cassette on the night deck. Drawn with plain shapes (no external assets). */
export default function OpengraphImage() {
  const reel = (
    <div style={{ width: 92, height: 92, borderRadius: 46, background: "#f4ecda", display: "flex", alignItems: "center", justifyContent: "center" }}>
      <div style={{ width: 38, height: 38, borderRadius: 19, background: "#15111e" }} />
    </div>
  );
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", background: "#15111e", display: "flex", alignItems: "center", padding: 70, gap: 60 }}>
        <div style={{ display: "flex", flexDirection: "column", flex: 1 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 14, color: "#c9f25d", fontSize: 30, letterSpacing: 4 }}>
            <div style={{ width: 22, height: 22, borderRadius: 11, background: "#ff4f8b" }} />
            REC - HYDERABAD
          </div>
          <div style={{ display: "flex", flexDirection: "column", color: "#f4ecda", fontSize: 104, fontWeight: 800, lineHeight: 0.95, marginTop: 24 }}>
            <span>Press</span>
            <span style={{ color: "#ff4f8b" }}>record</span>
            <span>on tonight.</span>
          </div>
          <div style={{ display: "flex", color: "#a79fbb", fontSize: 32, marginTop: 30 }}>Group plans nobody has to sit out.</div>
        </div>
        <div
          style={{
            width: 440,
            height: 280,
            borderRadius: 28,
            background: "#ff4f8b",
            border: "6px solid #0b0910",
            display: "flex",
            flexDirection: "column",
            padding: 26,
            transform: "rotate(-6deg)",
          }}
        >
          <div style={{ flex: 1, borderRadius: 14, background: "#f4ecda", display: "flex", flexDirection: "column", padding: 18 }}>
            <div style={{ display: "flex", fontSize: 30, fontWeight: 700, color: "#1b1626" }}>RALLY MIX - vol. 1</div>
            <div style={{ display: "flex", marginTop: 14, background: "#15111e", borderRadius: 60, height: 110, alignItems: "center", justifyContent: "space-around" }}>
              {reel}
              {reel}
            </div>
          </div>
        </div>
      </div>
    ),
    size,
  );
}
