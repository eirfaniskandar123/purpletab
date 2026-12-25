import type { ReactNode } from "react";
import { Card, Doc, Fill, Film, GREY, Ink, INK, KIND, Paper, Pic, Sheet, SOFT, Table, Text, Wave, Words } from "./kit";

/** What lies in each folder before a tool is picked: the thing its tools work on. */
export const REST: Record<string, ReactNode> = {
  image: <i className="fp-photo" style={{ inset: 0 }} />,
  pdf: (
    <Sheet>
      <Doc x={32} y={7} w={56} h={76} />
    </Sheet>
  ),
  design: (
    <Sheet>
      <circle cx={36} cy={33} r={23} fill={KIND} />
      <rect x={63} y={11} width={44} height={44} rx={9} fill={INK} />
      <Fill d="M85 19 99 47H71z" c="#fff" />
      {[KIND, SOFT, "#ffb648", INK].map((c, i) => (
        <rect key={c} x={13 + i * 24} y={64} width={22} height={17} rx={3} fill={c} />
      ))}
    </Sheet>
  ),
  creator: (
    <Sheet>
      <Card x={30} y={5} w={60} h={80} r={4} />
      <circle cx={39} cy={14} r={4.4} fill={KIND} />
      <Ink d="M48 14h22" w={3} />
      <Pic x={30} y={23} w={60} h={40} />
      <Fill d="M42 78c-5-4-7-6-7-8.500a3.6 3.6 0 0 1 7-1.2 3.6 3.6 0 0 1 7 1.200c0 2.5-2 4.5-7 8.500z" c="#dc3a40" />
      <Ink d="M57 73h24" c={GREY} w={3} />
    </Sheet>
  ),
  data: (
    <Sheet>
      <Table x={13} y={9} cols={[32, 31, 31]} rows={5} rh={12} />
    </Sheet>
  ),
  text: (
    <Sheet>
      <Card x={14} y={7} w={92} h={76} />
      <Words x={23} y={35} s={26} w={700}>
        Aa
      </Words>
      <Text x={24} w={72} at={[46, 56, 66, 75]} t={3} />
    </Sheet>
  ),
  file: (
    <Sheet>
      <Paper x={33} y={6} w={54} h={76} />
      <Ink d="M42 38h36M42 49h36M42 60h20" c={GREY} w={3.4} />
    </Sheet>
  ),
  media: (
    <Sheet>
      <Film x={16} y={7} w={88} h={56} />
      <circle cx={60} cy={35} r={12} fill="#fff" />
      <Fill d="m56 28.5 11 6.5-11 6.500z" />
      <Wave x={18} y={76} n={16} step={5.6} tall={0.24} />
    </Sheet>
  ),
  research: (
    <Sheet>
      <Card x={14} y={7} w={92} h={76} />
      <Ink d="M23 18h38" w={4.6} />
      <Fill d="M24 47h10v16H24zM52 40h10v23H52z" c={SOFT} />
      <Fill d="M38 34h10v29H38zM66 29h10v34H66z" c={KIND} />
      <Ink d="M22 64h58" />
      <Text x={23} w={74} at={[74]} end={0.8} />
      <Text x={86} w={12} at={[34, 43, 52]} end={0.7} />
    </Sheet>
  ),
  ai: (
    <Sheet>
      <Pic x={14} y={8} w={92} h={48} />
      <Wave x={20} y={72} n={16} step={5.4} tall={0.44} />
    </Sheet>
  ),
};
