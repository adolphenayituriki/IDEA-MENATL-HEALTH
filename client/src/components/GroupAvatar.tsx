import type { ReactNode } from 'react';

/**
 * Illustrated avatars for the peer-support groups. They all share one figure (same head,
 * hair, shirt and line style) so they line up as a set; only the gesture and a small prop
 * change to suggest what each group is about. Decorative only: the group name is always
 * shown next to them, so they are hidden from screen readers.
 */

const INK = '#1f140e';
const SKIN = ['#8d5524', '#a0673a'];
const OUTLINE = '#a3b3c1';

const color = {
  blue: '#078ACB',
  rose: '#a84a44',
  gold: '#e6a33f',
  green: '#5ab83d',
  navy: '#2e4d6b',
  violet: '#6d4c9f',
  sun: '#FFC15B',
  petal: '#d99a92',
  cloud: '#d1d8e0',
  tear: '#75bde7'
};

type Eyes = 'open' | 'closed';
type Mouth = 'smile' | 'soft' | 'big';

function Figure({
  shirt,
  skin = SKIN[0],
  eyes = 'open',
  mouth = 'smile',
  puff = false
}: {
  shirt: string;
  skin?: string;
  eyes?: Eyes;
  mouth?: Mouth;
  puff?: boolean;
}) {
  return (
    <g>
      <rect x="29" y="29" width="6" height="8" rx="2" fill={skin} />
      <path d="M15 64 C15 45 21 36 32 36 C43 36 49 45 49 64 Z" fill={shirt} />
      <path d="M28.5 36.2 Q32 40 35.5 36.2" fill={skin} />
      {puff && <circle cx="32" cy="10.5" r="5.5" fill={INK} />}
      <circle cx="32" cy="22" r="10" fill={skin} />
      <path d="M21.5 22 C21 13 26 10.5 32 10.5 C38 10.5 43 13 42.5 22 C41 17.5 37 16 32 16 C27 16 23 17.5 21.5 22 Z" fill={INK} />
      <circle cx="26.5" cy="25.6" r="1.6" fill="#d99a92" opacity="0.55" />
      <circle cx="37.5" cy="25.6" r="1.6" fill="#d99a92" opacity="0.55" />
      {eyes === 'open' ? (
        <>
          <circle cx="28.3" cy="22.4" r="1.3" fill={INK} />
          <circle cx="35.7" cy="22.4" r="1.3" fill={INK} />
        </>
      ) : (
        <path d="M26.8 22.4 Q28.3 24 29.8 22.4 M34.2 22.4 Q35.7 24 37.2 22.4" stroke={INK} strokeWidth="1.2" strokeLinecap="round" fill="none" />
      )}
      {mouth === 'big' ? (
        <path d="M28.8 26.2 Q32 31 35.2 26.2 Z" fill={INK} />
      ) : (
        <path
          d={mouth === 'smile' ? 'M29 26.5 Q32 29.5 35 26.5' : 'M30 27.6 Q32 28.4 34 27.6'}
          stroke={INK}
          strokeWidth="1.2"
          strokeLinecap="round"
          fill="none"
        />
      )}
    </g>
  );
}

/** An arm in the shirt colour, with a thin white edge so it stands out against the body. */
function Arm({ d, shirt }: { d: string; shirt: string }) {
  return (
    <g fill="none" strokeLinecap="round" strokeLinejoin="round">
      <path d={d} stroke="#ffffff" strokeWidth="7" />
      <path d={d} stroke={shirt} strokeWidth="4.6" />
    </g>
  );
}

function Hand({ x, y, skin = SKIN[0] }: { x: number; y: number; skin?: string }) {
  return <circle cx={x} cy={y} r="2.7" fill={skin} stroke="#ffffff" strokeWidth="1" />;
}

function Sparkle({ x, y, size = 3.5, fill = color.sun }: { x: number; y: number; size?: number; fill?: string }) {
  const s = size;
  return (
    <path
      d={`M${x} ${y - s} Q${x} ${y} ${x + s} ${y} Q${x} ${y} ${x} ${y + s} Q${x} ${y} ${x - s} ${y} Q${x} ${y} ${x} ${y - s} Z`}
      fill={fill}
    />
  );
}

const scenes: Record<string, () => ReactNode> = {
  // Raising a hand in class, holding a book.
  'school-and-exams': () => (
    <>
      <Figure shirt={color.blue} />
      <Arm d="M21 47 C17 40 15 33 15 25" shirt={color.blue} />
      <Hand x={15} y={23} />
      <Arm d="M43 47 C45 52 43 55 40 55" shirt={color.blue} />
      <rect x="29" y="45" width="13" height="10" rx="1" fill={color.sun} stroke="#ffffff" strokeWidth="1" />
      <path d="M35.5 45.5 V54.5" stroke="#ffffff" strokeWidth="1" />
      <Hand x={39.5} y={54.5} />
    </>
  ),
  // Holding a flower close, a single tear.
  'grief-and-loss': () => (
    <>
      <Figure shirt={color.rose} eyes="closed" mouth="soft" puff skin={SKIN[1]} />
      <path d="M38.6 24.6 C38.6 24.6 37.4 26.4 37.4 27.1 A1.2 1.2 0 0 0 39.8 27.1 C39.8 26.4 38.6 24.6 38.6 24.6 Z" fill={color.tear} />
      <path d="M32 52 V43" stroke={color.green} strokeWidth="1.6" strokeLinecap="round" />
      <circle cx="32" cy="38.8" r="2" fill={color.petal} />
      <circle cx="29.9" cy="40.9" r="2" fill={color.petal} />
      <circle cx="34.1" cy="40.9" r="2" fill={color.petal} />
      <circle cx="32" cy="43" r="2" fill={color.petal} />
      <circle cx="32" cy="40.9" r="1.4" fill={color.sun} />
      <Arm d="M21 47 C22 53 27 54 30.3 52.2" shirt={color.rose} />
      <Arm d="M43 47 C42 53 37 54 33.7 52.2" shirt={color.rose} />
      <Hand x={30.3} y={52.2} skin={SKIN[1]} />
      <Hand x={33.7} y={52.2} skin={SKIN[1]} />
    </>
  ),
  // Two friends side by side, one arm around the other.
  'relationships-and-family': () => (
    <>
      <path d="M32 13.5 C29 10 25 12.5 27.3 16 L32 20 L36.7 16 C39 12.5 35 10 32 13.5 Z" fill={color.rose} />
      <g transform="translate(-4 14) scale(0.78)">
        <Figure shirt={color.gold} />
      </g>
      <g transform="translate(18 14) scale(0.78)">
        <Figure shirt={color.navy} eyes="closed" puff skin={SKIN[1]} />
      </g>
      <Arm d="M27 52 C31 46 35 45 39 47" shirt={color.gold} />
      <Hand x={39.5} y={47.3} />
    </>
  ),
  // Both arms up, celebrating a small win.
  'hope-and-recovery': () => (
    <>
      <Sparkle x={8} y={13} />
      <Sparkle x={56} y={13} />
      <Sparkle x={52} y={4.5} size={2.2} fill={color.green} />
      <Figure shirt={color.green} eyes="closed" mouth="big" puff />
      <Arm d="M21 47 C16 42 13 34 12 27" shirt={color.green} />
      <Arm d="M43 47 C48 42 51 34 52 27" shirt={color.green} />
      <Hand x={12} y={25} />
      <Hand x={52} y={25} />
    </>
  ),
  // Hand on chest, breathing slowly.
  'anxiety-and-panic': () => (
    <>
      <path d="M45 15 C48 17 48 20 45 22 M49 12.5 C53 15.5 53 21.5 49 24.5" stroke={color.blue} strokeWidth="1.5" strokeLinecap="round" fill="none" opacity="0.7" />
      <Figure shirt={color.navy} eyes="closed" mouth="soft" skin={SKIN[1]} />
      <Arm d="M21 48 C21 55 25 57 29 57" shirt={color.navy} />
      <Arm d="M43 47 C42 52 38 50 35 48" shirt={color.navy} />
      <Hand x={29.5} y={57} skin={SKIN[1]} />
      <Hand x={34.5} y={48} skin={SKIN[1]} />
    </>
  ),
  // Holding themself gently; a cloud with the sun just behind it.
  'depression-and-low-mood': () => (
    <>
      <circle cx="55" cy="9" r="4.5" fill={color.sun} />
      <g fill={color.cloud}>
        <circle cx="46" cy="15" r="3.5" />
        <circle cx="51" cy="12.5" r="4.5" />
        <circle cx="56" cy="15.5" r="3" />
        <rect x="46" y="14.5" width="10" height="4" rx="2" />
      </g>
      <Figure shirt={color.blue} eyes="closed" mouth="soft" />
      <Arm d="M21 47 C24 53 31 54 38 50" shirt={color.blue} />
      <Arm d="M43 47 C40 53 33 54 26 50" shirt={color.blue} />
      <Hand x={38.5} y={50} />
      <Hand x={25.5} y={50} />
    </>
  ),
  // The "butterfly hug": arms crossed, hands resting on the shoulders.
  'ptsd-support': () => (
    <>
      <path d="M52 6 L58 8.5 V13 C58 17 55.5 19.5 52 21 C48.5 19.5 46 17 46 13 V8.5 Z" fill={color.navy} />
      <path d="M49.3 13.3 L51.3 15.3 L55 11.3" stroke="#ffffff" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" fill="none" />
      <Figure shirt={color.navy} eyes="closed" puff skin={SKIN[1]} />
      <Arm d="M21 50 C24 56 34 53 39 45.5" shirt={color.navy} />
      <Arm d="M43 50 C40 56 30 53 25 45.5" shirt={color.navy} />
      <Hand x={39.5} y={44.8} skin={SKIN[1]} />
      <Hand x={24.5} y={44.8} skin={SKIN[1]} />
    </>
  ),
  // Opening cupped hands to let a dove fly.
  'trauma-and-healing': () => (
    <>
      <path d="M36 46 C44 38 46 28 47 19" stroke={color.rose} strokeWidth="0.9" strokeDasharray="1.5 2" fill="none" opacity="0.6" />
      <g stroke={OUTLINE} strokeWidth="0.8">
        <ellipse cx="50" cy="13" rx="5" ry="2.6" fill="#ffffff" />
        <path d="M49 12 C47 6 51 4 54 5 C53 8 52 10 50.5 12 Z" fill="#ffffff" />
        <circle cx="55" cy="11.5" r="1.8" fill="#ffffff" />
      </g>
      <path d="M56.6 11.1 L58.6 11.7 L56.6 12.3 Z" fill={color.sun} />
      <Figure shirt={color.rose} />
      <Arm d="M21 48 C22 54 26 55 29.5 53.5" shirt={color.rose} />
      <Arm d="M43 48 C42 54 38 55 34.5 53.5" shirt={color.rose} />
      <Hand x={29.5} y={53.5} />
      <Hand x={34.5} y={53.5} />
    </>
  ),
  // Taking a break with a warm drink.
  'burnout-and-work-stress': () => (
    <>
      <Figure shirt={color.gold} eyes="closed" skin={SKIN[1]} />
      <path d="M30 46 c-1.5 -2 1.5 -3 0 -5 M34 46 c-1.5 -2 1.5 -3 0 -5" stroke="#ffffff" strokeWidth="1.3" strokeLinecap="round" fill="none" />
      <rect x="27" y="48" width="10" height="10" rx="1.5" fill="#ffffff" stroke={OUTLINE} strokeWidth="0.8" />
      <rect x="27" y="51" width="10" height="2" fill={color.blue} />
      <path d="M37 50.5 h1.5 a2.5 2.5 0 0 1 0 5 H37" stroke={OUTLINE} strokeWidth="1.4" fill="none" />
      <Arm d="M21 48 C22 54 24 55 26.5 53.5" shirt={color.gold} />
      <Arm d="M43 48 C43 54 41 55 38.5 53.5" shirt={color.gold} />
      <Hand x={26.5} y={53.5} skin={SKIN[1]} />
      <Hand x={38.5} y={53.5} skin={SKIN[1]} />
    </>
  ),
  // Calm, open arms, breathing out; gentle waves around.
  'stress-and-overwhelm': () => (
    <>
      <path d="M4 13 q3 -3 6 0 t6 0 M48 13 q3 -3 6 0 t6 0" stroke={color.blue} strokeWidth="1.6" strokeLinecap="round" fill="none" opacity="0.75" />
      <Figure shirt={color.green} eyes="closed" puff />
      <Arm d="M21 47 C17 52 15 55 13 58" shirt={color.green} />
      <Arm d="M43 47 C47 52 49 55 51 58" shirt={color.green} />
      <Hand x={12.5} y={58.5} />
      <Hand x={51.5} y={58.5} />
    </>
  ),
  // Sheltered under an umbrella (protection), a hand on the heart; a small heart beside.
  'gender-based-violence': () => (
    <>
      <path d="M8 26 C5.5 23 2 25 4 28 L8 31.5 L12 28 C14 25 10.5 23 8 26 Z" fill={color.petal} />
      <g transform="translate(0 7)">
        <path d="M40.5 4 V42" stroke={color.navy} strokeWidth="1.4" strokeLinecap="round" />
        <Figure shirt={color.violet} skin={SKIN[1]} puff />
        <Arm d="M43 48 C46 46 45 43.5 41.5 42.5" shirt={color.violet} />
        <Hand x={41} y={42.3} skin={SKIN[1]} />
        <Arm d="M21 48 C21 53 24 52 28 48" shirt={color.violet} />
        <Hand x={28.5} y={47.5} skin={SKIN[1]} />
      </g>
      <path
        d="M20 11 Q40 -5 60 11 Q57.5 8.8 55 11 Q52.5 8.8 50 11 Q47.5 8.8 45 11 Q42.5 8.8 40 11 Q37.5 8.8 35 11 Q32.5 8.8 30 11 Q27.5 8.8 25 11 Q22.5 8.8 20 11 Z"
        fill={color.violet}
        stroke="#ffffff"
        strokeWidth="0.8"
      />
    </>
  )
};

// Any group without its own drawing gets a friendly wave.
const defaultScene = () => (
  <>
    <Figure shirt={color.blue} />
    <Arm d="M43 47 C48 42 50 34 50 27" shirt={color.blue} />
    <Hand x={50} y={25} />
  </>
);

export function GroupAvatar({ slug, className = 'h-14 w-14' }: { slug: string; className?: string }) {
  const scene = scenes[slug] ?? defaultScene;
  return (
    <svg viewBox="0 0 64 64" className={`shrink-0 ${className}`} aria-hidden="true" focusable="false">
      {scene()}
    </svg>
  );
}
