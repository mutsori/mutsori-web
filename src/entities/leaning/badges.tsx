/** 인스타그램 인증 표시처럼 이름 옆에 붙는 배지. 진단을 마쳤다는 뜻이고 성향은 드러내지 않는다. */
export function DiagnosisMark({ size = 20 }: { size?: number }) {
  return (
    <svg style={{ flex: "none" }} width={size} height={size} viewBox="0 0 24 24" role="img" aria-label="성향 진단 완료">
      {[0, 30, 60].map((turn) => <rect key={turn} x="4" y="4" width="16" height="16" rx="2.5" fill="var(--ink)" transform={`rotate(${turn} 12 12)`} />)}
      <path d="M7.5 12.3l3 3 6-6.4" fill="none" stroke="var(--surface)" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
