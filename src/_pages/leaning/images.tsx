import { ImageResponse } from "next/og";
import { BAND_NAMES, BANDS, hue, type Band } from "@/entities/leaning";
import { SITE_NAME, SITE_URL } from "@/shared/config";
import { ogFonts } from "@/shared/lib/og";
import { Listener } from "./listener";
import { sharedBand, type ResultProps } from "./sharing";

const ink = "#17181c";
const colors = { left: "#1746a2", right: "#c2202b", center: ink };
const style = {
  display: "flex", alignItems: "center", justifyContent: "center", width: "100%", height: "100%",
  background: "linear-gradient(155deg, #ffffff 5%, #eaf2ff 55%, #cddff9 100%)",
  fontFamily: "PlexLatin, PlexKorean", color: ink, fontWeight: 700, letterSpacing: "-0.04em",
} as const;
const headers = { "Cache-Control": "public, max-age=86400, s-maxage=2592000", "X-Robots-Tag": "noindex" };

function Dial({ band }: { band: Band }) {
  return <div style={{ display: "flex", alignItems: "center", gap: 16, fontSize: 40 }}>
    <span>좌</span>
    {BANDS.map(item => <div key={item} style={{
      width: 82, borderRadius: 20, height: item === band ? 32 : 12,
      background: item === band ? colors[hue(item) ?? "center"] : "#a8b9d2",
    }} />)}
    <span>우</span>
  </div>;
}

async function landscape(band?: Band) {
  return new ImageResponse(
    <div style={style}>
      <div style={{ display: "flex", flexDirection: "column", width: 536, height: 478, justifyContent: "space-between", alignItems: "flex-start" }}>
        <span style={{ fontSize: 46 }}>{SITE_NAME}</span>
        {band ? <div style={{ display: "flex", flexDirection: "column" }}>
          <span style={{ fontSize: 59 }}>내 정치 성향은</span>
          <span style={{ fontSize: 142, lineHeight: 1.12, color: colors[hue(band) ?? "center"] }}>{BAND_NAMES[band]}</span>
        </div> : <div style={{ display: "flex", flexDirection: "column", fontSize: 86, lineHeight: 1.18 }}>
          <span>내 정치 성향은</span><span>어디쯤일까요?</span>
        </div>}
        <span style={{ fontSize: 41, color: "#374960" }}>{band ? "우리 둘은 같은 쪽일까요?" : "10개 분야  ·  30문항  ·  약 5분"}</span>
      </div>
      <Listener id="cover" band={band} width={568} />
    </div>,
    { width: 1200, height: 630, fonts: await ogFonts(), headers }
  );
}

export const surveyImage = () => landscape();
export const resultImage = async (_: Request, props: ResultProps) => landscape(await sharedBand(props));
export async function storyImage(_: Request, props: ResultProps) {
  const band = await sharedBand(props);
  const address = new URL(SITE_URL).host + "/leaning";
  return new ImageResponse(
    <div style={{ ...style, flexDirection: "column" }}>
      <span style={{ fontSize: 66 }}>내 정치 성향은</span>
      <span style={{ fontSize: 192, lineHeight: 1.15, color: colors[hue(band) ?? "center"] }}>{BAND_NAMES[band]}</span>
      <Listener id="story" band={band} width={924} />
      <Dial band={band} />
      <span style={{ marginTop: 102, fontSize: 56 }}>우리 둘은 같은 쪽일까요?</span>
      <span style={{ fontSize: Math.min(42, Math.floor(1370 / address.length)), color: "#374960", letterSpacing: 0 }}>{SITE_NAME} · {address}</span>
    </div>,
    { width: 1080, height: 1920, fonts: await ogFonts(), headers }
  );
}
