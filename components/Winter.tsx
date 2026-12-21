const rand = (i: number) => Math.abs(Math.sin(i * 37.27) * 17427) % 1

function Pine({
  x,
  y,
  size = 1,
  shade = '#174b42',
  snow = true,
}: {
  x: number
  y: number
  size?: number
  shade?: string
  snow?: boolean
}) {
  return (
    <g transform={`translate(${x} ${y}) scale(${size})`}>
      <path d="M-4 0L-2-65H2L4 0Z" fill="#573e32" />
      {[0, 1, 2, 3].map((i) => (
        <g key={i} transform={`translate(0 ${-i * 22}) scale(${1 - i * 0.15})`}>
          <path
            d="M0-83Q-12-47-39-18L-29-19L-43-9Q-19-7 0-15Q22-6 43-10L29-21L38-19Q13-48 0-83Z"
            fill={shade}
          />
          <path d="M0-80L0-16Q20-7 43-10L29-21L38-19Q16-42 0-80" fill="#032e32" opacity=".34" />
          {snow && (
            <path
              d="M0-84Q-12-48-36-23Q-42-15-29-18L-14-25Q-18-17-10-19L3-27Q16-18 17-24Q35-14 35-21Q14-47 0-84"
              fill="#edf6e9"
            />
          )}
        </g>
      ))}
    </g>
  )
}
function Cabin({ x, y, s, color }: { x: number; y: number; s: number; color: string }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      <path d="M42-106C11-145 86-146 58-180C99-144 43-140 55-107" fill="#fff" opacity=".28" />
      <path fill="#8f4836" d="M36-72V-118H55V-72Z" />
      <rect x="32" y="-122" width="27" height="9" rx="4" fill="ivory" />
      <path fill="#853630" d="M-65 0V-63H85V0Z" />
      <path fill={color} d="M-70 0V-63L-21-115L28-63V0Z" />
      <path d="M-21-118H46L98-57H27Z" fill="#9ebaba" />
      <path
        d="M-82-56L-21-122H48L101-60Q103-50 86-54L73-56Q60-49 48-54Q28-48 22-57L-21-104L-72-49Q-86-44-82-56"
        fill="#fff9ed"
      />
      <path d="M-66-43V-4M19-45V-3" stroke="#ffe0a6" strokeWidth="4" />
      <path d="M-38 0V-39Q-38-53-24-53Q-9-53-9-39V0" fill="#462e29" />
      <circle cx="-24" cy="-77" r="13" fill="#fcb346" stroke="#fff4cc" strokeWidth="3" />
      <path d="M-24-89V-65M-36-77H-12" stroke="#a75433" strokeWidth="3" />
      <circle cx="-24" cy="-77" r="35" fill="url(#glow)" />
      {[-56, 4, 43, 69].map((n) => (
        <g key={n}>
          <rect
            x={n - 7}
            y="-39"
            width="15"
            height="26"
            fill="#ffca59"
            stroke="#fff4d6"
            strokeWidth="3"
          />
          <path d={`M${n}-39v26m-8-13h16`} stroke="#a75433" strokeWidth="2" />
          <circle cx={n} cy="-25" r="29" fill="url(#glow)" />
        </g>
      ))}
      <rect x="-32" y="-42" width="16" height="15" rx="3" fill="#ffd47e" />
      <path d="M-83 2Q-53-9-22-3T45-5T98 3" fill="#fbfcf1" />
    </g>
  )
}
export function Star({ x, y, r = 1 }: { x: number; y: number; r?: number }) {
  return (
    <path
      transform={`translate(${x} ${y}) scale(${r})`}
      d="M0-10Q1-1 7 0Q1 1 0 10Q-1 1-7 0Q-1-1 0-10"
      fill="currentColor"
    />
  )
}
export default function Winter() {
  return (
    <svg
      className="winter"
      viewBox="0 0 1200 350"
      preserveAspectRatio="xMaxYMax slice"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="sky" x2="95%" y2="35%">
          <stop stopColor="#0d3a32" />
          <stop offset="60%" stopColor="#115044" />
          <stop offset="1" stopColor="#38766a" />
        </linearGradient>
        <radialGradient id="glow">
          <stop stopColor="#ffc552" stopOpacity=".75" />
          <stop offset="1" stopColor="#ffc552" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="fade">
          <stop offset=".54" stopColor="#103f36" />
          <stop offset="1" stopColor="#103f36" stopOpacity="0" />
        </linearGradient>
      </defs>
      <path fill="url(#sky)" d="M0 0H1200V350H0Z" />
      <circle cx="993" cy="99" r="117" fill="url(#glow)" opacity=".55" />
      <circle cx="993" cy="99" r="55" fill="#ffebba" />
      <g color="#ffdb88">
        {[
          [544, 68, 1],
          [763, 58, 0.85],
          [1091, 66, 1.3],
          [889, 110, 0.6],
          [637, 153, 0.65],
          [571, 246, 1],
          [1146, 32, 0.5],
          [154, 31, 0.6],
        ].map(([x, y, r]) => (
          <Star key={x} x={x} y={y} r={r} />
        ))}
      </g>
      {Array.from({ length: 155 }, (_, i) => (
        <circle
          key={i}
          cx={rand(i) * 1200}
          cy={rand(i + 191) * 335}
          r={rand(i + 403) * 1.8 + 0.5}
          fill="white"
          opacity={rand(i + 321) * 0.75 + 0.15}
        />
      ))}
      <path d="M413 302Q589 231 692 199T846 165Q998 227 1200 104V350H413" fill="#629182" />
      <path d="M450 310L720 236Q944 130 1020 152T1200 180V350H450" fill="#a5c4ba" />
      {Array.from({ length: 35 }, (_, i) => (
        <Pine
          key={i}
          x={540 + 20 * i}
          y={284 - 47 * Math.sin(i / 15) - i * 1.6}
          size={0.2 + 0.49 * rand(i)}
          snow={false}
          shade={i % 2 ? '#2a6255' : '#3e7868'}
        />
      ))}
      <path d="M451 341Q648 218 866 238T1200 180V350H451" fill="#d3e6dc" />
      <Cabin x={763} y={258} s={0.57} color="#c47b3a" />
      <Pine x={1071} y={250} size={1.65} />
      <Pine x={1128} y={238} size={1.16} />
      <Pine x={819} y={270} size={0.93} />
      <Cabin x={955} y={274} s={1.06} color="#d8543d" />
      <path d="M448 347Q711 221 868 263T1200 235V350H448" fill="#fffdf3" />
      <path d="M913 271Q1027 284 941 303T934 350H790Q737 312 893 302T913 271" fill="#c4dcd9" />
      <Pine x={634} y={315} size={1.05} />
      <Pine x={707} y={325} size={1.85} snow={false} shade="#20624d" />
      <g transform="translate(707 121)">
        <path d="M0-19L5-6L19-5L8 4L12 18L0 10L-12 18L-8 4L-19-5L-5-6Z" fill="#ffda81" />
        {[0, 1, 2, 3].map((i) => (
          <g key={i} transform={`translate(0 ${52 + i * 37}) scale(${0.55 + i * 0.24})`}>
            <path d="M-49-12Q0 24 48-9" fill="none" stroke="#f4c778" strokeWidth="2" />
            {Array.from({ length: 7 }, (_, j) => (
              <g key={j} transform={`translate(${(j - 3) * 15} ${6 - (j - 3) ** 2 * 1.6})`}>
                <circle r="13" fill="url(#glow)" />
                <circle r="3.6" fill={j % 3 === 0 ? '#ff604c' : '#ffed97'} />
              </g>
            ))}
          </g>
        ))}
      </g>
      <Pine x={1177} y={304} size={2.25} />
      <Pine x={1110} y={319} size={1.19} />
      <path d="M837 350Q1065 279 1200 315V350M300 350Q549 259 804 350" fill="#e0ede7" />
      <path fill="url(#fade)" d="M0 0H660V350H0Z" />
    </svg>
  )
}
