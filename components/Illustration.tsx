import { Star } from './Winter'

function Cup({ x, y }: { x: number; y: number }) {
  return (
    <g transform={`translate(${x} ${y})`}>
      <path d="M-21 0L-15-40Q0-45 15-40L21 0Z" fill="#d33e32" />
      <path d="M-20 0L-14-40L-4-41L-9 0Z" fill="#fa6651" />
      <path d="M8-41L15-40L21 0H12" fill="#ac2c2d" />
      <ellipse cy="-40" rx="15" ry="3" fill="#ff9778" />
      <rect x="-23" y="-4" width="46" height="6" rx="3" fill="#fff9e9" />
      <path d="M-17-31H17" stroke="#fff1d3" strokeWidth="3" />
    </g>
  )
}
function Ball({ x, y }: { x: number; y: number }) {
  return (
    <g transform={`translate(${x} ${y})`}>
      <circle r="19" fill="#c1d9e8" />
      <circle cx="-2" cy="-3" r="17" fill="#fffdf7" />
      <path d="M-11 0l3 2M0-10l4 2" stroke="#d7e9ef" strokeWidth="3" strokeLinecap="round" />
    </g>
  )
}
export default function Illustration({ art }: { art?: string }) {
  return (
    <svg viewBox="0 0 300 180" aria-hidden="true">
      <g opacity=".8">
        <Star x={59} y={65} r={1.2} />
        <Star x={226} y={42} />
        <Star x={248} y={115} r={0.7} />
        <Star x={82} y={111} r={0.55} />
      </g>
      {[
        [68, 133],
        [96, 40],
        [236, 77],
        [196, 31],
        [45, 101],
        [212, 126],
        [117, 18],
        [261, 57],
      ].map(([x, y]) => (
        <circle key={x} cx={x} cy={y} r={2.6} fill="white" />
      ))}
      <ellipse cx="153" cy="151" rx="85" ry="10" fill="currentColor" opacity=".23" />
      {art === 'cups' ? (
        <g>
          {[0, 1, 2].map((i) =>
            Array.from({ length: 3 - i }, (_, j) => (
              <Cup key={i + '-' + j} x={102 + 48 * j + 24 * i} y={149 - i * 43} />
            )),
          )}
        </g>
      ) : art === 'snow' ? (
        <g>
          <path d="M117 88Q77 177 202 118Q245 100 188 85" fill="none" stroke="#365677" strokeWidth="5" />
          <path d="M103 80L116 147Q154 159 190 147L203 80Z" fill="#3774a0" />
          <path d="M115 82L127 149L142 151L133 85" fill="#538eb5" />
          <ellipse cx="153" cy="80" rx="52" ry="12" fill="#224965" />
          <Ball x={126} y={70} />
          <Ball x={182} y={68} />
          <Ball x={155} y={48} />
          <Ball x={153} y={78} />
          <path
            d="M103 80Q154 98 203 80"
            fill="none"
            stroke="#609ac1"
            strokeWidth="10"
            strokeLinecap="round"
          />
          <path
            d="M102 75Q142 88 199 76"
            fill="none"
            stroke="white"
            strokeWidth="7"
            strokeLinecap="round"
          />
          <path
            d="M153 98v42m-18-32 36 22m-36 0 36-22"
            stroke="white"
            strokeWidth="4"
            strokeLinecap="round"
          />
          <Ball x={207} y={136} />
          <Ball x={92} y={132} />
          <Ball x={117} y={141} />
        </g>
      ) : art === 'cookie' ? (
        <g transform="translate(149 89) rotate(12)" strokeLinejoin="round" strokeLinecap="round">
          {['#985023', '#d88944'].map((c, i) => (
            <g key={c} transform={`translate(0 ${i ? 0 : 6})`} fill={c}>
              <path d="M0-7L-46-17M0-7L46-17M0-5V18L-27 49M0 17L27 49" stroke={c} strokeWidth="34" />
              <circle cy="-38" r="32" />
            </g>
          ))}
          <g fill="#40281e">
            <circle cx="-12" cy="-42" r="3.5" />
            <circle cx="12" cy="-42" r="3.5" />
          </g>
          <path
            d="M-10-30Q0-19 10-30M-36-30l4 8-7 7 4 11M36-30l-4 8 7 7-4 11M-33 32l10 1 1 9 10 5M33 32l-10 1-1 9-10 5"
            stroke="ivory"
            fill="none"
            strokeWidth="4"
          />
          <circle r="6" fill="#c83b30" />
          <circle cy="17" r="6" fill="#237659" />
        </g>
      ) : (
        <g transform="rotate(-8 150 100)">
          <rect x="94" y="71" width="112" height="78" rx="6" fill="#cb3737" />
          <path d="M103 76v73h22V76M176 76v73h21V76" fill="#e24f42" />
          <rect x="87" y="57" width="126" height="28" rx="5" fill="#f35d48" />
          <path d="M94 85h112v6H94" fill="#a02a32" />
          <path d="M139 58h22v91h-22" fill="#ffc758" />
          <path
            d="M148 55C68 60 124-17 150 52C178-15 232 58 148 55Z"
            fill="none"
            stroke="#ee9c24"
            strokeWidth="12"
          />
          <path
            d="M148 50C68 55 124-22 150 47C178-20 232 53 148 50Z"
            fill="none"
            stroke="#ffca59"
            strokeWidth="9"
          />
          <rect x="138" y="42" width="24" height="17" rx="7" fill="#ffdf84" />
        </g>
      )}
    </svg>
  )
}
