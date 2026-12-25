import type { ReactNode } from "react";
import { Arrow, Card, Fill, Go, GREY, Ink, INK, KIND, RED, Sheet, SOFT, Table, Words } from "./kit";

const Brace = ({ x, y, h, flip }: { x: number; y: number; h: number; flip?: boolean }) => {
  const s = flip ? -1 : 1;
  const m = h / 2;
  return <Ink w={4} d={`M${x + 9 * s} ${y}q${-6 * s} 0 ${-6 * s} 6v${m - 11}q0 5 ${-5 * s} 5q${5 * s} 0 ${5 * s} 5v${m - 11}q0 6 ${6 * s} 6`} />;
};
const PINK = "#f9ced0";
const MINT = "#c4ead2";

/** The Excel & data tools: the same table, changed by each tool. */
export const DATA_ART: Record<string, ReactNode> = {
  "combine-excel": (
    <Sheet>
      <Table x={8} y={9} cols={[14, 14, 14]} rows={2} rh={10} />
      <Table x={8} y={50} cols={[14, 14, 14]} rows={2} rh={10} head="#4a7fe0" />
      <Arrow x={55} y={45} />
      <Go an="slide" dx="-16px">
        <Table x={72} y={13} cols={[14, 13, 13]} rows={5} rh={10.6} mark={{ "0,2": "#d8e4fb", "1,2": "#d8e4fb", "2,2": "#d8e4fb", "0,3": "#d8e4fb", "1,3": "#d8e4fb", "2,3": "#d8e4fb" }} />
      </Go>
    </Sheet>
  ),
  "split-sheet": (
    <Sheet>
      {[
        ["", 7],
        ["#4a7fe0", 33],
        ["#e59c16", 59],
      ].map(([c, y], i) => (
        <Go key={y} an="slide" dy={`${(1 - i) * 8}px`} dx={`${(1 - i) * 12}px`}>
          <Table x={10 + i * 16} y={+y} cols={[24, 22, 22]} rows={1} rh={11.5} head={(c as string) || undefined} />
        </Go>
      ))}
    </Sheet>
  ),
  "compare-sheets": (
    <Sheet>
      <Table x={7} y={18} cols={[16, 16, 16]} rows={4} rh={10.8} mark={{ "1,1": PINK }} />
      <Table x={65} y={18} cols={[16, 16, 16]} rows={4} rh={10.8} mark={{ "1,1": MINT, "0,3": MINT, "1,3": MINT, "2,3": MINT }} />
      <Go an="grow" from={1.8}>
        <rect x={81} y={39.6} width={16} height={10.8} rx={1} stroke={INK} strokeWidth={2.4} />
      </Go>
    </Sheet>
  ),
  "clean-up-sheet": (
    <Sheet>
      <Table x={22} y={9} cols={[26, 25, 25]} rows={5} rh={12} mark={{ "0,2": PINK, "1,2": PINK, "2,2": PINK }} />
      <Go an="wipe">
        <Ink d="M18 51h84" c={RED} w={3.4} />
      </Go>
    </Sheet>
  ),
  "csv-studio": (
    <Sheet>
      <Table x={10} y={11} cols={[27, 27, 26]} rows={5} rh={11.3} mark={{ "0,1": SOFT, "1,1": SOFT, "2,1": SOFT }} />
      <Go an="slide" dx="-30px" dy="-16px">
        <circle cx={84} cy={55} r={15} fill="#fff" fillOpacity={0.72} stroke={INK} strokeWidth={4} />
        <Ink d="m95 66 13 13" w={6} />
        <Ink d="M77 55h14" c={KIND} w={4} />
      </Go>
    </Sheet>
  ),
  "match-data": (
    <Sheet>
      {[18, 45, 72].map((y, i) => (
        <g key={y}>
          <Card x={7} y={y - 9} w={34} h={18} r={4} />
          <Ink d={`M14 ${y}h${[18, 12, 20][i]}`} c={GREY} w={3} />
          <rect x={79} y={y - 9} width={34} height={18} rx={4} fill={KIND} />
          <Ink d={`M86 ${y}h${[20, 18, 12][i]}`} c="#fff" w={3} />
        </g>
      ))}
      <Go an="wipe">
        <Ink w={2.8} d="M43 18c18 0 16 54 34 54M43 45c18 0 16-27 34-27M43 72c18 0 16-27 34-27" />
      </Go>
    </Sheet>
  ),
  "json-studio": (
    <Sheet>
      <Ink d="M20 22v50M20 40h14M20 72h14M42 48v8h12" c={GREY} w={2.6} />
      {[
        [12, 12, 54, INK],
        [34, 32, 44, KIND],
        [54, 48, 48, SOFT],
        [34, 64, 58, KIND],
      ].map(([x, y, w, c], i) => (
        <Go key={i} an="slide" dx="-12px" wait={0.06 + i * 0.08}>
          <rect x={+x} y={+y} width={+w} height={13} rx={3.5} fill={c as string} />
          <Ink d={`M${+x + 7} ${+y + 6.5}h${+w * 0.45}`} c={i === 2 ? INK : "#fff"} w={2.6} />
        </Go>
      ))}
    </Sheet>
  ),
  "remove-personal-details": (
    <Sheet>
      <Table x={15} y={11} cols={[36, 27, 27]} rows={5} rh={11.4} />
      <Go an="wipe">
        <Fill d={[0, 1, 2, 3, 4].map((r) => `M18 ${24.6 + r * 11.4}h${[28, 22, 30, 24, 27][r]}v7h${-[28, 22, 30, 24, 27][r]}z`).join("")} />
      </Go>
    </Sheet>
  ),
  "csv-to-json": (
    <Sheet>
      <Table x={7} y={22} cols={[14, 14, 14]} rows={4} rh={9.4} />
      <Arrow x={54} y={45} />
      <Go an="grow">
        <Brace x={76} y={20} h={50} />
        <Brace x={110} y={20} h={50} flip />
        <Ink d="M88 37h10M88 46h11M88 55h7" c={KIND} w={3.4} />
      </Go>
    </Sheet>
  ),
  "json-to-typescript": (
    <Sheet>
      <Brace x={12} y={22} h={46} />
      <Brace x={44} y={22} h={46} flip />
      <circle cx={24} cy={45} r={2.6} fill={INK} />
      <circle cx={32} cy={45} r={2.6} fill={INK} />
      <Arrow x={52} y={45} />
      <Go an="grow">
        <rect x={70} y={24} width={42} height={42} rx={4} fill="#3178c6" />
        <Words x={92} y={61} s={23} w={700} c="#fff" mid>
          TS
        </Words>
      </Go>
    </Sheet>
  ),
  "csv-to-sql": (
    <Sheet>
      <Table x={7} y={22} cols={[14, 14, 14]} rows={4} rh={9.4} />
      <Arrow x={54} y={45} />
      <Go an="rise">
        <Fill d="M72 26v38c0 5 9 9 20 9s20-4 20-9V26z" c={KIND} />
        <ellipse cx={92} cy={26} rx={20} ry={8.5} fill={SOFT} stroke={INK} strokeWidth={2.4} />
        <Ink d="M72 26v38c0 5 9 9 20 9s20-4 20-9V26M72 39c0 5 9 9 20 9s20-4 20-9M72 52c0 5 9 9 20 9s20-4 20-9" />
      </Go>
    </Sheet>
  ),
  "csv-to-table": (
    <Sheet>
      <Card x={20} y={7} w={80} h={76} />
      <Go an="wipe">
        <Ink d="M28 21h64M28 34h64M28 71h64" w={2.6} />
      </Go>
      <Ink d="M32 27.5h12M56 27.5h10M78 27.5h10" w={3} />
      <Ink d="M32 43h16M56 43h7M78 43h9M32 53h11M56 53h9M78 53h6M32 63h14M56 63h6M78 63h10" c={GREY} w={2.8} />
    </Sheet>
  ),
  "charts-from-csv": (
    <Sheet>
      <Card x={14} y={7} w={92} h={76} r={3} />
      {[
        [27, 24, SOFT],
        [45, 40, KIND],
        [63, 31, SOFT],
        [81, 53, KIND],
      ].map(([x, h, c], i) => (
        <Go key={x} an="rise" wait={0.05 + i * 0.07}>
          <rect x={+x} y={72 - +h} width={13} height={+h} fill={c as string} />
        </Go>
      ))}
      <Ink d="M22 72h78M22 15v57" />
    </Sheet>
  ),
  "mock-data": (
    <Sheet>
      <Table x={9} y={12} cols={[24, 26, 26]} rows={5} rh={11} />
      <Go an="turn">
        <rect x={71} y={41} width={39} height={39} rx={8} fill={INK} />
        {[
          [81, 51],
          [100, 51],
          [90.5, 60.5],
          [81, 70],
          [100, 70],
        ].map(([x, y]) => (
          <circle key={`${x}${y}`} cx={x} cy={y} r={3.5} fill="#fff" />
        ))}
      </Go>
    </Sheet>
  ),
};
