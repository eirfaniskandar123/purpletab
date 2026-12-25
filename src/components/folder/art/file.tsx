import type { ReactNode } from "react";
import { Card, Go, GREY, Ink, INK, KIND, Lock, Mark, MONO, Paper, Pic, Sheet, SOFT, Words } from "./kit";

/** The File tools: the same file, changed by each tool. */
export const FILE_ART: Record<string, ReactNode> = {
  "zip-files": (
    <Sheet>
      <Go an="slide" dx="-16px" dy="6px">
        <Paper x={11} y={20} w={30} h={40} />
        <Paper x={21} y={30} w={30} h={40} c={SOFT} />
      </Go>
      <Paper x={62} y={10} w={50} h={68} c={KIND} />
      <Ink d="M81 12v30" w={7} dash="3.6 3.6" />
      <Go an="slide" dy="-26px">
        <rect x={74.5} y={42} width={13} height={18} rx={3.5} fill={INK} />
        <circle cx={81} cy={54} r={2.4} fill="#fff" />
      </Go>
    </Sheet>
  ),
  "batch-rename": (
    <Sheet>
      {[18, 45, 72].map((y, i) => (
        <g key={y}>
          <Paper x={12} y={y - 11} w={17} h={22} c={i === 1 ? SOFT : "#fff"} />
          <Go an="wipe" wait={0.08 + i * 0.1}>
            <rect x={37} y={y - 10} width={74} height={20} rx={4} fill={INK} />
            <Words x={44} y={y + 5} s={13.5} c="#fff">
              {`trip-0${i + 1}`}
            </Words>
          </Go>
        </g>
      ))}
    </Sheet>
  ),
  "file-hash": (
    <Sheet>
      <Paper x={40} y={5} w={38} h={48} />
      <Go an="grow">
        <Mark x={78} y={48} r={10} />
      </Go>
      <rect x={8} y={62} width={104} height={22} rx={5} fill={INK} />
      <Words x={60} y={77.5} s={12.5} font={MONO} c="#fff" mid>
        9f86d081 884c
      </Words>
    </Sheet>
  ),
  "what-is-this-file": (
    <Sheet>
      <Paper x={34} y={7} w={52} h={70} />
      <Words x={60} y={61} s={36} w={700} c={GREY} mid>
        ?
      </Words>
      <Go an="grow">
        <rect x={58} y={56} width={52} height={26} rx={6} fill={INK} />
        <Words x={84} y={75} s={17} c="#fff" mid>
          PDF
        </Words>
      </Go>
    </Sheet>
  ),
  "duplicate-finder": (
    <Sheet>
      <Card x={9} y={18} w={46} h={50} />
      <Pic x={13} y={22} w={38} h={34} />
      <Go an="slide" dx="-56px">
        <rect x={65} y={18} width={46} height={50} rx={2} fill="#fff" fillOpacity={0.6} stroke={INK} strokeWidth={2.4} strokeDasharray="5 5" />
        <Pic x={69} y={22} w={38} h={34} o={0.4} />
      </Go>
      <Go an="grow">
        <Mark x={52} y={67} r={9} />
        <Mark x={108} y={67} r={9} no />
      </Go>
    </Sheet>
  ),
  "encrypt-file": (
    <Sheet>
      <Paper x={34} y={6} w={52} h={74} c={KIND} />
      <Go an="slide" dy="-14px">
        <Lock x={49} y={30} />
      </Go>
    </Sheet>
  ),
};
