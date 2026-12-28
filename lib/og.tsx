import { ImageResponse } from "next/og";

export const ogSize = { width: 1200, height: 630 };

// Image rendering cannot read CSS variables, so the brand colours are listed here.
const c = { petrol: "#0F5257", white: "#FFFFFF", saffron: "#F2B455", mist: "#CDEBE8" };

export function ogImage(title: string, line: string) {
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "space-between", padding: 80, background: c.petrol, color: c.white }}>
        <div style={{ display: "flex", alignItems: "center", gap: 20, fontSize: 40, fontWeight: 700 }}>
          <div style={{ display: "flex", padding: "10px 16px", borderRadius: 18, background: c.white, color: c.petrol }}>77</div>
          Career77
        </div>
        <div style={{ display: "flex", flexDirection: "column" }}>
          <div style={{ display: "flex", fontSize: 92, fontWeight: 700, lineHeight: 1.05, letterSpacing: -3 }}>{title}</div>
          <div style={{ display: "flex", width: 280, height: 16, background: c.saffron, margin: "28px 0" }} />
          <div style={{ display: "flex", fontSize: 34, color: c.mist }}>{line}</div>
        </div>
      </div>
    ),
    ogSize,
  );
}
