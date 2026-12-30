import "server-only";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";
import { SITE_NAME } from "../config";
import { fitQuestion } from "./og-text";

const font = (subset: string) => readFile(join(process.cwd(), "assets/fonts", `ibm-plex-sans-kr-${subset}-700-normal.woff`));

export async function ogFonts() {
  const [korean, latin] = await Promise.all([font("korean"), font("latin")]);
  return [
    { name: "PlexLatin", data: latin, weight: 700 as const },
    { name: "PlexKorean", data: korean, weight: 700 as const },
  ];
}

export async function issueImage(topic: string, question: string, headers?: HeadersInit) {
  const { lines, size } = fitQuestion(question);
  const answer = { display: "flex", alignItems: "center", width: 400, height: 150, paddingLeft: 48 } as const;
  return new ImageResponse(
    (
      <div style={{ display: "flex", flexDirection: "column", justifyContent: "space-between", width: "100%", height: "100%", background: "#ffffff", color: "#17181c", fontFamily: "PlexLatin, PlexKorean", fontWeight: 700 }}>
        <div style={{ display: "flex", flexDirection: "column", padding: "48px 64px 0" }}>
          <div style={{ display: "flex", justifyContent: "space-between", fontSize: 38 }}>
            <span>{SITE_NAME}</span>
            <span style={{ color: "#4a4d57" }}>{topic}</span>
          </div>
          <div style={{ display: "flex", flexDirection: "column", marginTop: 40, fontSize: size, lineHeight: 1.25 }}>
            {lines.map((line, k) => <span key={k}>{line}</span>)}
          </div>
        </div>
        <div style={{ display: "flex", fontSize: 42 }}>
          <div style={{ ...answer, background: "#0b7a5e", color: "#ffffff" }}>1 찬성</div>
          <div style={{ ...answer, background: "#9579d8", color: "#17181c", borderLeft: "2px solid white" }}>2 반대</div>
          <div style={{ ...answer, background: "#d9dce3" }}>3 잘 모르겠음</div>
        </div>
      </div>
    ),
    {
      width: 1200, height: 630, headers,
      fonts: await ogFonts(),
    },
  );
}
