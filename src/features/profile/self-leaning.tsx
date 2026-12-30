import styled from "styled-components";
import { SIDE_NAMES, SIDES, type Side } from "@/entities/leaning";
import { Checkbox } from "@/shared/ui";

/** 스스로 고르는 좌, 중도, 우. 고른 쪽은 그 색으로 채운다. */
const Sides = styled.div`
  display:grid; grid-template-columns:repeat(auto-fit,minmax(min(100%,3.8rem),1fr)); gap:var(--space-2); margin-top:var(--space-2);
  button {
    --c:var(--unsure); min-height:52px; border:2px solid var(--c); border-radius:var(--radius-control);
    background:var(--surface); color:var(--c); font-weight:700;
  }
  [data-side=left] { --c:var(--left) }
  [data-side=right] { --c:var(--right) }
  [aria-pressed=true] { background:var(--c); color:var(--surface) }
`;

const Alternatives = styled(Sides)`
  grid-template-columns:repeat(auto-fit,minmax(min(100%,8rem),1fr));
  button { padding:var(--space-2) 4px }
`;

type Props = {
  value?: Side | "none" | "unsure";
  busy: boolean;
  consent: boolean;
  setConsent: (checked: boolean) => void;
  choose: (side: Side) => void;
  /** 가입할 때만 있다. 민감정보라 밝히지 않는 것도 같은 크기의 답으로 둔다. */
  decline?: () => void;
  /** 가입할 때만 있다. 자기 성향을 모르는 사람을 진단으로 이끈다. */
  unsure?: () => void;
  /** 프로필에서는 고르는 즉시 저장하므로 먼저 동의를 받는다. */
  agreed?: boolean;
};

export function SelfLeaning({ value, busy, consent, setConsent, choose, decline, unsure, agreed }: Props) {
  return <>
    <div role="group" aria-label="내가 고른 성향">
      <Sides>
        {SIDES.map(side => <button key={side} type="button" data-side={side} aria-haspopup={decline ? "dialog" : undefined} aria-pressed={value === side}
          disabled={busy || (agreed === false && !consent)} onClick={() => choose(side)}>{SIDE_NAMES[side]}</button>)}
      </Sides>
      {decline && <Alternatives>
        <button type="button" aria-haspopup="dialog" aria-pressed={value === "none"} disabled={busy} onClick={decline}>밝히지 않을게요</button>
        {unsure && <button type="button" aria-haspopup="dialog" aria-pressed={value === "unsure"} disabled={busy} onClick={unsure}>잘 모르겠어요</button>}
      </Alternatives>}
    </div>
    {!agreed && <Checkbox checked={consent} disabled={value === "none" || value === "unsure"} onChange={() => setConsent(!consent)}>민감정보인 정치 성향을 저장하고 성향별 의견과 지역 평균 성향 통계에 쓰는 데 동의해요.</Checkbox>}
  </>;
}
