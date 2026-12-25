import { useId, type ReactNode } from "react";
import type { CharacterId } from "../../convex/content/rounds";

export type Mood = "idle" | "talking" | "caught" | "honest";

type Cast = {
  name: string;
  species: string;
  /** How they'd introduce themselves. */
  billing: string;
  /** The headline when a player believes them. */
  fooled: string;
};
export const CAST: Record<CharacterId, Cast> = {
  vinnie: { name: "Vinnie", species: "a pigeon", billing: "knows a guy", fooled: "You got played by a pigeon" },
  marguerite: { name: "Marguerite", species: "a rat", billing: "widowed, repeatedly", fooled: "Charmed by a rat" },
  doug: { name: "Doug", species: "a raccoon in a toupee and a fake moustache", billing: "human man", fooled: "You trusted Doug?" },
  biscuit: { name: "Ms. Biscuit", species: "a bodega cat", billing: "management", fooled: "The cat lied to your face" },
  pip: { name: "Pip", species: "a squirrel with a large coffee", billing: "is fine", fooled: "You believed the sweaty one" },
};

const INK = "#17162b";
type FaceProps = { open: number; mood: Mood };

/** A mouth that goes from a flat line to wide open. */
function Mouth({ x, y, w, open, mood, teeth }: { x: number; y: number; w: number; teeth?: boolean } & FaceProps) {
  if (mood === "caught" && open < 0.12) {
    return <path d={`M${x - w / 2} ${y + 3} q${w / 4} -9 ${w / 2} 0 t${w / 2} 0`} fill="none" strokeWidth="5" />;
  }
  if (open < 0.12) {
    const smile = mood === "honest" ? 11 : 0;
    return (
      <g>
        <path d={`M${x - w / 2} ${y} Q${x} ${y + smile} ${x + w / 2} ${y}`} fill="none" strokeWidth="5" />
        {teeth && <path d={`M${x - 7} ${y + smile / 2} v10 h14 v-10 M${x} ${y + smile / 2} v10`} fill="#fff" strokeWidth="3.5" />}
      </g>
    );
  }
  const h = 6 + open * 20;
  const half = (w / 2) * (0.62 + open * 0.2);
  return (
    <g>
      <path d={`M${x - half} ${y - 2} Q${x} ${y - 6} ${x + half} ${y - 2} Q${x + half * 0.9} ${y + h} ${x} ${y + h} Q${x - half * 0.9} ${y + h} ${x - half} ${y - 2}Z`} fill="#5b1530" strokeWidth="4.5" />
      <ellipse cx={x} cy={y + h - 4} rx={half * 0.55} ry={Math.max(2, h * 0.24)} fill="#ff7a84" stroke="none" />
      {teeth && <path d={`M${x - 7} ${y - 3} v9 h14 v-9 M${x} ${y - 3} v9`} fill="#fff" strokeWidth="3" />}
    </g>
  );
}

type EyesProps = {
  x: number;
  y: number;
  gap: number;
  r: number;
  mood: Mood;
  iris?: string;
  lid: string;
  /** 0 is wide open and 1 is shut. */
  droop?: number;
  lashes?: boolean;
  /** Being caught means nothing to them. */
  shameless?: boolean;
};

function Eyes({ x, y, gap, r, mood, iris = "#fff", lid, droop = 0, lashes, shameless }: EyesProps) {
  const clip = useId();
  const guilty = mood === "caught" && !shameless;
  if (mood === "caught" && shameless) droop = 1;
  const look = guilty ? { dx: r * 0.42, dy: r * 0.1 } : { dx: 0, dy: 0 };
  const pupil = guilty ? r * 0.32 : r * 0.5;
  return (
    <g>
      {[-1, 1].map((side) => {
        const cx = x + (side * gap) / 2;
        const id = `${clip}${side}`;
        return (
          <g key={side}>
            <clipPath id={id}>
              <circle cx={cx} cy={y} r={r} />
            </clipPath>
            {droop < 1 && <circle cx={cx} cy={y} r={r} fill={iris} strokeWidth="4.5" />}
            <g className="pupils" visibility={droop === 1 ? "hidden" : undefined}>
              <circle cx={cx + look.dx} cy={y + look.dy} r={pupil} fill={INK} stroke="none" />
              <circle cx={cx + look.dx - pupil * 0.35} cy={y + look.dy - pupil * 0.4} r={pupil * 0.3} fill="#fff" stroke="none" />
            </g>
            <g clipPath={`url(#${id})`}>
              <rect className="lid" x={cx - r - 3} y={y - r - 3} width={r * 2 + 6} height={r * 2 + 6} fill={lid} stroke="none" />
              {droop > 0 && droop < 1 && !guilty && (
                <rect x={cx - r - 3} y={y - r - 3} width={r * 2 + 6} height={(r * 2 + 3) * droop} fill={lid} strokeWidth="4" />
              )}
            </g>
            {droop === 1 ? (
              <path d={`M${cx - r} ${y} Q${cx} ${y + r * 0.9} ${cx + r} ${y}`} fill="none" strokeWidth="5" />
            ) : (
              <circle cx={cx} cy={y} r={r} fill="none" strokeWidth="4.5" />
            )}
            {lashes && (
              <path d={`M${cx + side * r * 0.75} ${y - r * 0.7} l${side * 9} -7 M${cx + side * r} ${y - r * 0.2} l${side * 11} -3`} fill="none" strokeWidth="4" />
            )}
          </g>
        );
      })}
    </g>
  );
}

function Vinnie({ open, mood }: FaceProps) {
  const drop = open > 0.12 ? open * 15 : mood === "caught" ? 5 : 0;
  return (
    <g>
      <path d="M22 262 C16 196 44 158 100 158 C156 158 184 196 178 262Z" fill="#8b96ad" />
      <path d="M22 262 C18 220 30 188 52 172 C46 206 50 238 58 262Z M178 262 C182 220 170 188 148 172 C154 206 150 238 142 262Z" fill="#6f7a93" />
      <path d="M58 176 C62 134 72 118 100 118 C128 118 138 134 142 176 C128 196 72 196 58 176Z" fill="#3fa58a" />
      <path d="M59 172 C74 188 126 188 141 172 C142 182 141 188 138 192 C122 204 78 204 62 192 C59 188 58 182 59 172Z" fill="#8a5bb8" />
      <circle cx="100" cy="88" r="50" fill="#7d88a3" />
      <g className="cap">
        <path d="M50 74 C50 38 74 22 102 22 C132 22 152 42 150 74 C118 62 82 62 50 74Z" fill="#d2452f" />
        <path d="M46 78 C68 58 134 58 156 78 C158 86 150 88 144 86 C116 74 84 74 58 86 C50 88 44 86 46 78Z" fill="#a8321f" />
        <circle cx="101" cy="22" r="6" fill="#a8321f" />
      </g>
      <Eyes x={100} y={98} gap={50} r={15} mood={mood} iris="#ff9d2e" lid="#6f7a93" droop={0.3} />
      <path d={`M88 ${121 + drop * 0.4} L112 ${121 + drop * 0.4} L100 ${138 + drop}Z`} fill="#d99a1c" />
      <path d="M84 112 C90 104 110 104 116 112 L101 135Z" fill="#ffc542" />
      <path d="M86 111 C92 103 108 103 114 111 C108 116 92 116 86 111Z" fill="#fff" strokeWidth="4" />
      <path d="M64 196 C78 222 122 222 136 196" fill="none" stroke="#e0a514" strokeWidth="7" strokeDasharray="1 9" />
      <circle cx="100" cy="222" r="14" fill="#d9944a" strokeWidth="4.5" />
      <circle cx="100" cy="222" r="4.5" fill="#8b96ad" strokeWidth="3.5" />
      <path d="M91 216 l2 -2 M108 214 l2 2 M110 226 l-1 3 M92 229 l-2 -2" stroke="#fff3d6" strokeWidth="3" />
    </g>
  );
}

function Marguerite({ open, mood }: FaceProps) {
  return (
    <g>
      <path d="M34 262 C30 206 56 176 100 176 C144 176 170 206 166 262Z" fill="#5c3a78" />
      <path d="M66 184 C74 214 126 214 134 184 C126 172 74 172 66 184Z" fill="#9b7f86" />
      <circle cx="44" cy="58" r="34" fill="#9b7f86" />
      <circle cx="44" cy="59" r="20" fill="#f4a6b0" strokeWidth="4" />
      <circle cx="156" cy="58" r="34" fill="#9b7f86" />
      <circle cx="156" cy="59" r="20" fill="#f4a6b0" strokeWidth="4" />
      <path d="M44 102 C44 62 68 46 100 46 C132 46 156 62 156 102 C156 146 128 176 100 176 C72 176 44 146 44 102Z" fill="#b2959b" />
      <path d="M66 128 C72 106 128 106 134 128 C134 156 118 172 100 172 C82 172 66 156 66 128Z" fill="#dcc6c8" stroke="none" />
      <g className="tiara">
        <path d="M72 52 L66 24 L85 38 L100 14 L115 38 L134 24 L128 52 C112 44 88 44 72 52Z" fill="#ffd23f" strokeWidth="4.5" />
        <circle cx="100" cy="37" r="5" fill="#e23a2e" strokeWidth="3" />
      </g>
      <Eyes x={100} y={94} gap={52} r={14} mood={mood} lid="#7b4f8f" droop={0.42} lashes />
      <path d="M58 132 L22 122 M58 142 L20 146 M142 132 L178 122 M142 142 L180 146" fill="none" strokeWidth="3.5" />
      <ellipse cx="100" cy="122" rx="13" ry="10" fill="#f27c8d" strokeWidth="4.5" />
      <path d="M100 132 V142" strokeWidth="4" />
      <Mouth x={100} y={145} w={40} open={open} mood={mood} />
      <g fill="#fff" strokeWidth="3.5">
        {[62, 74, 87, 100, 113, 126, 138].map((x, i) => (
          <circle key={x} cx={x} cy={196 + [0, 9, 15, 17, 15, 9, 0][i]} r="8" />
        ))}
      </g>
    </g>
  );
}

function Doug({ open, mood }: FaceProps) {
  return (
    <g>
      <path d="M26 262 C24 204 54 174 100 174 C146 174 176 204 174 262Z" fill="#6c7078" />
      <path d="M72 180 L100 208 L128 180 L122 170 L78 170Z" fill="#fff" />
      <path d="M92 200 H108 L112 214 L104 262 H96 L88 214Z" fill="#2447ff" />
      <path d="M42 70 L38 22 L84 44Z M158 70 L162 22 L116 44Z" fill="#6c7078" />
      <path d="M49 60 L47 36 L70 47Z M151 60 L153 36 L130 47Z" fill="#f0ede6" strokeWidth="4" />
      <path d="M34 100 C34 60 64 38 100 38 C136 38 166 60 166 100 C166 126 150 140 140 150 C130 168 116 178 100 178 C84 178 70 168 60 150 C50 140 34 126 34 100Z" fill="#9aa0a8" />
      <path d="M36 88 C52 70 82 74 96 92 C98 108 86 124 66 126 C48 126 36 112 36 88Z M164 88 C148 70 118 74 104 92 C102 108 114 124 134 126 C152 126 164 112 164 88Z" fill="#2a2c36" strokeWidth="4" />
      <path d="M40 78 C54 60 84 62 98 82 M160 78 C146 60 116 62 102 82" fill="none" stroke="#f0ede6" strokeWidth="8" />
      <path d="M74 134 C80 116 120 116 126 134 C130 156 116 174 100 174 C84 174 70 156 74 134Z" fill="#f0ede6" stroke="none" />
      <Eyes x={100} y={102} gap={58} r={14} mood={mood} lid="#43454f" />
      <path d="M86 126 C88 118 112 118 114 126 C114 134 106 138 100 138 C94 138 86 134 86 126Z" fill={INK} strokeWidth="3" />
      <Mouth x={100} y={159} w={36} open={open} mood={mood} />
      <path className="moustache" d="M100 143 C90 136 74 141 66 154 C82 158 94 154 100 149 C106 154 118 158 134 154 C126 141 110 136 100 143Z" fill="#7a4524" strokeWidth="4" />
      <g className="toupee">
        <path d="M58 54 C54 28 78 12 104 14 C130 14 148 30 143 54 C134 44 126 50 116 43 C106 53 96 42 84 50 C76 44 68 46 58 54Z" fill="#7a4524" />
        <path d="M74 36 C84 24 104 22 118 26" fill="none" stroke="#a5683c" strokeWidth="5" />
      </g>
    </g>
  );
}

function Biscuit({ open, mood }: FaceProps) {
  return (
    <g>
      <g className="tail" fill="none">
        <path d="M146 250 C190 250 196 214 180 196 C172 186 180 174 190 176" strokeWidth="27" />
        <path d="M146 250 C190 250 196 214 180 196 C172 186 180 174 190 176" stroke="#f0913a" strokeWidth="16" />
      </g>
      <path d="M36 262 C34 208 58 176 100 176 C142 176 166 208 164 262Z" fill="#f0913a" />
      <path d="M74 262 C70 222 82 194 100 194 C118 194 130 222 126 262Z" fill="#ffe3bd" stroke="none" />
      <path d="M38 84 L34 18 L86 48Z M162 84 L166 18 L114 48Z" fill="#f0913a" />
      <path d="M47 66 L45 36 L70 51Z M153 66 L155 36 L130 51Z" fill="#ffb3ab" strokeWidth="4" />
      <ellipse cx="100" cy="106" rx="70" ry="64" fill="#f79f45" />
      <path d="M100 44 V66 M82 48 L85 66 M118 48 L115 66 M32 104 H50 M34 120 L51 116 M168 104 H150 M166 120 L149 116" fill="none" stroke="#c4601a" strokeWidth="8" />
      <path d="M66 138 C66 120 84 116 100 124 C116 116 134 120 134 138 C134 158 118 168 100 168 C82 168 66 158 66 138Z" fill="#ffe3bd" stroke="none" />
      <Eyes x={100} y={98} gap={60} r={17} mood={mood} iris="#c9ee6b" lid="#e07f2a" droop={0.5} shameless />
      <path d="M58 138 L20 130 M58 147 L18 150 M142 138 L180 130 M142 147 L182 150" fill="none" strokeWidth="3.5" />
      <path d="M90 121 H110 L100 132Z" fill="#f27c8d" strokeWidth="4" />
      <Mouth x={100} y={143} w={38} open={open * 0.5} mood={mood === "caught" ? "honest" : mood} />
      <path d="M56 176 C76 196 124 196 144 176 L146 190 C124 210 76 210 54 190Z" fill="#1c9a73" />
      <circle cx="100" cy="208" r="13" fill="#ffd23f" strokeWidth="4.5" />
      <path d="M100 204 V212" strokeWidth="4" />
    </g>
  );
}

function Pip({ open, mood }: FaceProps) {
  return (
    <g>
      <path d="M138 262 C196 246 204 166 172 122 C158 102 130 104 132 124 C134 140 152 138 150 156 C148 180 126 194 118 224Z" fill="#a84a22" />
      <path d="M150 238 C180 220 184 172 164 142" fill="none" stroke="#d9783f" strokeWidth="9" />
      <path d="M44 262 C42 212 62 180 98 180 C134 180 152 212 150 262Z" fill="#c55e2c" />
      <path d="M76 262 C72 226 82 200 98 200 C114 200 122 226 118 262Z" fill="#ffe6cc" stroke="none" />
      <path d="M46 78 C32 48 38 18 46 8 C60 20 76 38 78 56Z M152 78 C166 48 160 18 152 8 C138 20 122 38 120 56Z" fill="#c55e2c" />
      <path d="M40 22 L36 4 M46 16 L48 -2 M158 22 L162 4 M152 16 L150 -2" strokeWidth="5" />
      <path d="M36 106 C36 68 64 50 99 50 C134 50 162 68 162 106 C166 142 138 176 99 176 C60 176 32 142 36 106Z" fill="#d56b34" />
      <path d="M50 142 C54 122 82 120 99 130 C116 120 144 122 148 142 C146 162 124 174 99 174 C74 174 52 162 50 142Z" fill="#ffe6cc" stroke="none" />
      <Eyes x={99} y={100} gap={58} r={19} mood={mood} lid="#b9552a" />
      <path d="M58 72 L76 66 M140 72 L122 66" strokeWidth="6" />
      <ellipse cx="99" cy="127" rx="9" ry="7" fill={INK} strokeWidth="3" />
      <Mouth x={99} y={144} w={40} open={open} mood={mood} teeth />
      <g className="coffee">
        <path d="M20 190 H72 L66 256 H26Z" fill="#2f6fd0" />
        <path d="M23 214 l6 -7 6 7 6 -7 6 7 6 -7 6 7 6 -7 4 6" fill="none" stroke="#fff" strokeWidth="4" />
        <path d="M16 180 H76 V191 H16Z" fill="#fff" />
        <path d="M34 170 c-6 -7 5 -10 0 -18 M52 170 c-6 -7 5 -10 0 -18" className="steam" fill="none" stroke="#fff" strokeWidth="5" />
        <path d="M74 214 C62 206 54 214 58 224 C62 234 76 232 82 226Z" fill="#c55e2c" />
      </g>
    </g>
  );
}

const FACES: Record<CharacterId, (props: FaceProps) => ReactNode> = {
  vinnie: Vinnie,
  marguerite: Marguerite,
  doug: Doug,
  biscuit: Biscuit,
  pip: Pip,
};

type CharacterProps = {
  id: CharacterId;
  open?: number;
  mood?: Mood;
  delay?: number;
  /** Which way to glance: -1 is left, 1 is right. */
  look?: number;
};

export function Character({ id, open = 0, mood = "idle", delay = 0, look = 0 }: CharacterProps) {
  const Face = FACES[id];
  return (
    <svg
      className={`character ${id} is-${mood}`}
      viewBox="0 -8 200 262"
      role="img"
      aria-label={`${CAST[id].name}, ${CAST[id].species}`}
      stroke={INK}
      strokeWidth="5.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      style={{ "--delay": `${delay}s`, "--look": `${look * 5}px` } as React.CSSProperties}
    >
      <g className="body">
        <Face open={open} mood={mood} />
        {((mood === "caught" && id !== "biscuit") || (id === "pip" && mood === "talking")) && (
          <path className="sweat" d="M168 46 C178 62 180 68 174 75 C168 81 158 77 158 67 C158 61 163 55 168 46Z" fill="#7fd0ff" strokeWidth="4" />
        )}
      </g>
    </svg>
  );
}
