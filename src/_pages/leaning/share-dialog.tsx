"use client";
import { useEffect, useRef, useState } from "react";
import styled from "styled-components";
import type { Band } from "@/entities/leaning";
import { Button, Checkbox, Input, Modal, Segments, Sub, TextButton } from "@/shared/ui";
import { resultPath, resultTitle, shareUrl, surveyTitle } from "./sharing";

const Choices = styled(Segments)`
  button { padding:0 2px; font-size:var(--text-sm) }
`;
const Preview = styled.div`
  display:flex; flex-direction:column; gap:var(--space-3); text-align:center; margin-top:var(--space-4);
  img { align-self:center; width:100%; height:auto; border-radius:var(--radius-panel); -webkit-touch-callout:default }
  img[data-story] { width:min(100%, 24dvh, 218px) }
  output { color:var(--sub); min-height:1.5em; font-size:var(--text-sm) }
  p { user-select:all; overflow-wrap:anywhere }
  label { justify-content:center; text-align:left }
`;

type Mode = "link" | "story" | "survey";

/** code는 분야별 성향을 담은 값이다. 주소의 # 뒤에만 붙이고 그림 주소에는 넣지 않는다. */
export function ShareDialog({ band, code }: { band: Band | null; code?: string }) {
  const [mode, choose] = useState<Mode | null>(null);
  const [detailed, setDetailed] = useState(true);
  const trigger = useRef<HTMLButtonElement>(null);
  return <>
    <Button ref={trigger} type="button" data-variant={band ? "solid" : undefined}
      aria-haspopup="dialog" onClick={() => choose(band ? "link" : "survey")}>
      <svg aria-hidden width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M12 15V3m-5 5 5-5 5 5M5 12H3v9h18v-9h-2" />
      </svg>
      {band ? "내 결과 공유하기" : "진단만 보내기"}
    </Button>
    <Modal open={!!mode} title="공유 미리보기" onDismiss={() => {
      choose(null);
      requestAnimationFrame(() => trigger.current?.focus({ preventScroll: true }));
    }}>
      {band && <Choices role="group" aria-label="공유할 내용">
        <button type="button" aria-pressed={mode === "link"} onClick={() => choose("link")}>결과 링크</button>
        <button type="button" aria-pressed={mode === "story"} onClick={() => choose("story")}>스토리 이미지</button>
        <button type="button" aria-pressed={mode === "survey"} onClick={() => choose("survey")}>진단만</button>
      </Choices>}
      {mode && <SharePreview key={mode} band={mode === "survey" ? null : band} mode={mode}
        code={detailed ? code : undefined} toggle={code ? () => setDetailed(!detailed) : undefined} />}
    </Modal>
  </>;
}

function SharePreview({ mode, band, code, toggle }: { mode: Mode; band: Band | null; code?: string; toggle?: () => void }) {
  const story = mode === "story";
  const native = typeof navigator.share === "function";
  const path = band ? resultPath(band) : "/leaning";
  const url = shareUrl(location.origin, band, code);
  const title = band ? resultTitle(band) : surveyTitle;
  const src = path + (story ? "/story.png" : "/og.png");
  const [file, setFile] = useState<File | null>();
  const preparing = story && native && typeof navigator.canShare === "function" && file === undefined;
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);
  const [manual, setManual] = useState(false);
  const [message, setMessage] = useState("");
  // 파일을 먼저 준비해 두어 공유 단추를 누른 동작 안에서 바로 공유 창을 열 수 있게 한다.
  useEffect(() => {
    if (!preparing) return;
    const controller = new AbortController();
    fetch(src, { signal: controller.signal })
      .then(response => response.blob())
      .then(blob => {
        const image = new File([blob], "mutsori.png", { type: "image/png" });
        setFile(blob.type === image.type && navigator.canShare({ files: [image] }) ? image : null);
      }).catch(() => { if (!controller.signal.aborted) setFile(null); });
    return () => controller.abort();
  }, [src, preparing]);

  async function copy() {
    try {
      await navigator.clipboard.writeText(url);
      setMessage(band ? "결과 링크를 복사했어요." : "진단 주소를 복사했어요.");
    } catch {
      setManual(true);
      setMessage("주소를 직접 복사해 주세요.");
    }
  }
  async function share() {
    if (native && (!story || file)) {
      try {
        await navigator.share(file ? { files: [file] } : { title, url });
        return;
      } catch (error) {
        if (error instanceof Error && error.name === "AbortError") return;
      }
    }
    if (!story) return copy();
    const link = document.createElement("a");
    link.href = src;
    link.download = "mutsori.png";
    link.click();
  }

  return <Preview>
    {failed ? <Sub role="alert">그림을 불러오지 못했어요. 다시 열어 주세요.</Sub> :
      <img src={src} data-story={story || undefined} width={story ? 1080 : 1200} height={story ? 1920 : 630}
        alt={title} onLoad={() => setReady(true)} onError={() => setFailed(true)} />}
    <div>
      <b>{!band ? "내 결과는 보내지 않아요." : story ? "그림에는 전체 성향만 보여요." : code ? "링크를 열면 분야별 성향도 보여요." : "전체 성향만 보여요."}</b>
      {story && <Sub>그림을 길게 눌러 저장할 수도 있어요.</Sub>}
      {band && toggle && <Checkbox checked={!!code} onChange={toggle}>{story ? "스티커 주소에 분야별 성향도 담기" : "분야별 성향도 담기"}</Checkbox>}
      <Sub>{url}</Sub>
    </div>
    <Button type="button" data-variant="solid" disabled={preparing || (!ready && !!band)} onClick={share}>
      {preparing ? "그림을 준비하고 있어요" : story ? (file ? "결과 이미지 공유하기" : "결과 이미지 저장하기") :
        band ? (native ? "결과 링크 보내기" : "결과 링크 복사하기") : (native ? "진단만 보내기" : "진단 주소 복사하기")}
    </Button>
    {(story || native) && <TextButton type="button" disabled={!ready && !!band} onClick={copy}>
      {story ? "링크 스티커용 결과 주소 복사" : band ? "결과 링크 복사" : "진단 주소 복사"}
    </TextButton>}
    <output>{message}</output>
    {manual && <Input aria-label="공유 주소" readOnly value={url} onFocus={event => event.target.select()} />}
  </Preview>;
}
