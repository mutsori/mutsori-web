import { BANDS, type Band } from "@/entities/leaning";

/** 다섯 판정에 같은 얼굴을 쓰고 고개와 시선만 돌린다. 화면과 PNG가 같은 그림을 쓴다. */
export function Listener({ band, id, width = 480 }: { band?: Band; id: string; width?: number }) {
  const tilt = band ? BANDS.indexOf(band) - 2 : 0;
  const paint = (name: string) => `url(#${id}-${name})`;
  const ink = "#161e30";
  return (
    <svg aria-hidden="true" width={width} height={width * 0.75} viewBox="0 0 480 360" fill="none">
      <defs>
        <radialGradient id={id + "-face"} cx="44%" cy="35%" r="67%">
          <stop stopColor="white" /><stop offset=".66" stopColor="#f7fbff" />
          <stop offset=".89" stopColor="#cedbed" /><stop offset="1" stopColor="#a1b2ce" />
        </radialGradient>
        <linearGradient id={id + "-chrome"} x2="1" y2="0.4">
          <stop stopColor="#6c7e9e" /><stop offset=".24" stopColor="#ffffff" />
          <stop offset=".48" stopColor="#b6c6dd" /><stop offset=".82" stopColor="#edf7ff" /><stop offset="1" stopColor="#7991b2" />
        </linearGradient>
        <linearGradient id={id + "-pad"} x2="1" y2=".1">
          <stop stopColor="#14213a" /><stop offset=".5" stopColor="#52617b" /><stop offset="1" stopColor={ink} />
        </linearGradient>
        <radialGradient id={id + "-shadow"}>
          <stop stopColor="#657b9e" stopOpacity=".35" /><stop offset="1" stopColor="#657b9e" stopOpacity="0" />
        </radialGradient>
      </defs>
      <ellipse cx="240" cy="329" rx="121" ry="14" fill={paint("shadow")} />
      <g transform={`rotate(${tilt * 7} 240 184)`}>
        <path d="M107 196 C87 -19 393 -19 373 196" stroke={ink} strokeWidth="30" />
        <path d="M107 188 C87 -27 393 -27 373 188" stroke={paint("chrome")} strokeWidth="13" />
        <path d="M123 147 C116 111 150 87 184 98 C203 64 263 61 286 94 C324 80 362 111 355 149 C391 174 375 230 340 244 C331 278 292 285 268 278 L232 301 Q220 308 223 292 L226 280 C192 293 155 277 150 252 C105 248 87 184 123 147Z"
          fill={paint("face")} stroke={ink} strokeWidth="5" strokeLinejoin="round" />
        <path d="M146 134 Q152 116 171 116 M212 101 Q226 87 248 89" stroke="white" strokeWidth="9" strokeLinecap="round" />
        <g transform={`translate(${tilt * 10} 0)`}>
          {[-1, 1].map(side => <g key={side} transform={`translate(${240 + side * 38} 180)`}>
            <ellipse rx="12" ry="20" fill={ink} />
            <circle cx="-3" cy="-9" r="4" fill="white" />
            <ellipse cx={side * 19} cy="30" rx="14" ry="6" fill="#becce0" />
          </g>)}
          <path d="M225 210 Q240 232 255 210" stroke={ink} strokeWidth="7" strokeLinecap="round" />
        </g>
        {[-1, 1].map(side => <g key={side} transform={`translate(240 0) scale(${side} 1) rotate(12 135 192)`}>
          <rect x="102" y="134" width="51" height="117" rx="26" fill={paint("pad")} stroke={ink} strokeWidth="5" />
          <rect x="132" y="145" width="39" height="95" rx="19" fill={paint("chrome")} stroke={ink} strokeWidth="5" />
          <path d="M142 162 V199" stroke="white" strokeWidth="5" strokeLinecap="round" />
        </g>)}
      </g>
      {[-1, 1].map(side => <g key={side} transform={`translate(240 0) scale(${side} 1)`}>
        {[11, 36, 64, 26].map((h, i) => <rect key={i} x={189 + i * 12} y={188 - h / 2} width="7" height={h} rx="3.5" fill="#8194b1" />)}
        <path transform={side === 1 ? "translate(158 77)" : "translate(164 280) scale(.8)"} d="M0 -27 Q3 -3 23 0 Q3 3 0 27 Q-3 3 -23 0 Q-3 -3 0 -27" fill="#7186aa" />
        <circle cx="182" cy={side === 1 ? 52 : 260} r="5" fill="#98acc8" />
      </g>)}
    </svg>
  );
}
