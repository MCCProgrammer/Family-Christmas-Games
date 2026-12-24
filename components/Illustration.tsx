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
function Bow({ x, y, fill = '#d33e32' }: { x: number; y: number; fill?: string }) {
  return (
    <g transform={`translate(${x} ${y})`} fill={fill}>
      <path d="M-3 2L-15 21L-7 19L-3 25L3 4ZM3 2L15 21L7 19L3 25L-3 4Z" />
      <path d="M0 0Q-14-19-26-12Q-31 0-26 12Q-14 17 0 0ZM0 0Q14-19 26-12Q31 0 26 12Q14 17 0 0Z" />
      <path d="M-7-2L-20-5M-7 2L-20 5M7-2L20-5M7 2L20 5" stroke="#fff" strokeWidth="2" opacity=".5" />
      <rect x="-6" y="-7" width="12" height="14" rx="4" />
      <rect x="-6" y="-7" width="12" height="14" rx="4" fill="#fff" opacity=".3" />
    </g>
  )
}
function Upright({ x, y, turn = 0 }: { x: number; y: number; turn?: number }) {
  return (
    <g transform={`translate(${x} ${y}) rotate(${180 + turn})`}>
      <Cup x={0} y={0} />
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
      {art === 'swing' ? (
        <g>
          <path d="M62 30H150" stroke="#365677" strokeWidth="8" strokeLinecap="round" />
          <path d="M106 32L172 66" stroke="#365677" strokeWidth="3" />
          <path
            d="M70 92Q84 128 134 122M70 92l-2 15M70 92l14 7"
            fill="none"
            stroke="currentColor"
            strokeWidth="5"
            strokeLinecap="round"
          />
          <g transform="translate(182 72) rotate(-62)">
            <rect x="-7" y="-28" width="14" height="10" rx="3" fill="#ffca59" />
            <circle r="21" fill="#24735b" />
            <path d="M-20-4Q0 8 20-4M-20 5Q0 17 20 5" fill="none" stroke="#ffdf84" strokeWidth="3" />
          </g>
          <g transform="translate(206 92) scale(1.4)">
            <Upright x={0} y={0} />
          </g>
        </g>
      ) : art === 'flip' ? (
        <g>
          <path
            d="M127 32V152M175 32V152M82 72H220M82 112H220"
            stroke="#365677"
            strokeWidth="6"
            strokeLinecap="round"
          />
          {[
            [104, 66],
            [151, 106],
            [198, 146],
          ].map(([x, y]) => (
            <g key={x} transform={`translate(${x} ${y}) scale(.75)`}>
              <Cup x={0} y={0} />
            </g>
          ))}
          <g fill="none" stroke="#24735b" strokeWidth="8">
            <circle cx="198" cy="52" r="13" />
            <circle cx="104" cy="132" r="13" />
          </g>
        </g>
      ) : art === 'snow' ? (
        <g>
          <path
            d="M70 60Q96 62 118 140Q138 44 186 76"
            fill="none"
            stroke="#365677"
            strokeWidth="4"
            strokeDasharray="2 10"
            strokeLinecap="round"
          />
          <Ball x={70} y={58} />
          <Ball x={150} y={62} />
          <Ball x={197} y={84} />
          <g transform="translate(200 92) scale(1.35)">
            <Upright x={0} y={0} />
          </g>
          <g transform="translate(84 92) scale(1.35)">
            <Upright x={0} y={0} />
          </g>
        </g>
      ) : art === 'blow' ? (
        <g>
          <g fill="none" stroke="#fff" strokeWidth="7" strokeLinecap="round">
            <path d="M52 82H118Q136 80 132 66Q124 54 113 65" />
            <path d="M44 101H140" />
            <path d="M58 120H116Q132 122 127 135Q119 144 110 135" />
          </g>
          <Bow x={170} y={128} />
          <Bow x={206} y={88} fill="#24735b" />
          <Bow x={236} y={126} fill="#d08a20" />
        </g>
      ) : art === 'spatula' ? (
        <g>
          {[-1, 1].map((side) => (
            <g key={side} transform={`translate(${150 + side * 30} 92) scale(${side} 1) rotate(30)`}>
              <rect x="-5" y="-92" width="10" height="52" rx="5" fill="#985023" />
              <rect x="-3" y="-44" width="6" height="22" fill="#8ba3b0" />
              <rect x="-15" y="-25" width="30" height="42" rx="6" fill="#b9ccd6" />
              <path d="M-6-17V8M0-17V8M6-17V8" stroke="#7f99a7" strokeWidth="3" strokeLinecap="round" />
            </g>
          ))}
          <Ball x={150} y={84} />
          <Ball x={100} y={134} />
          <Ball x={150} y={138} />
          <Ball x={200} y={134} />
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
