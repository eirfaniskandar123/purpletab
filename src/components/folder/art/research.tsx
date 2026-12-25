import type { ReactNode } from "react";
import { Card, Fill, Go, GREY, Ink, INK, KIND, Pic, Sheet, SOFT, Text, Words } from "./kit";

const BELL = "M10 72C34 72 38 16 60 16s26 56 50 56";
const TEAMS = [KIND, "#f7ad34", INK];

/** The Research tools: numbers, groups and references. */
export const RESEARCH_ART: Record<string, ReactNode> = {
  "statistics-calculator": (
    <Sheet>
      <Go an="wipe">
        <Fill d="M42 72V37C46 25 51 16 60 16s14 9 18 21v35z" c={SOFT} />
        <Ink d={BELL} c={KIND} w={4} />
      </Go>
      <Ink d="M8 73h104M60 16v57" />
      <Words x={60} y={86} s={11} w={700} mid>
        mean
      </Words>
    </Sheet>
  ),
  "sample-size-calculator": (
    <Sheet>
      {Array.from({ length: 28 }, (_, i) => {
        const x = 15 + (i % 7) * 15;
        const y = 12 + Math.floor(i / 7) * 21;
        const on = [2, 6, 9, 11, 14, 19, 20, 23, 25].includes(i);
        return (
          <g key={i} fill={on ? KIND : GREY}>
            <circle cx={x} cy={y} r={3.8} />
            <path d={`M${x - 5.5} ${y + 12.5}v-2a5.5 5.5 0 0 1 11 0v2z`} />
          </g>
        );
      })}
    </Sheet>
  ),
  "random-groups": (
    <Sheet>
      {TEAMS.map((c, g) => (
        <g key={g}>
          <Card x={8 + g * 36} y={14} w={32} h={62} r={6} />
          {[0, 1, 2].map((i) => (
            <Go key={i} an="slide" dx={`${[30, -34, 36, 34, 0, -34, -30, 34, -38][g * 3 + i]}px`} dy={`${(i - 1) * -10}px`}>
              <circle cx={24 + g * 36} cy={27 + i * 18} r={6.5} fill={c} />
            </Go>
          ))}
        </g>
      ))}
    </Sheet>
  ),
  "citation-generator": (
    <Sheet>
      <Card x={13} y={7} w={94} h={76} />
      <Fill d="M22 32c0-11 4-16 13-18l2 5c-5 2-7 5-7 9h7v13H22zM43 32c0-11 4-16 13-18l2 5c-5 2-7 5-7 9h7v13H43z" c={KIND} />
      <Go an="wipe">
        <Words x={22} y={59} s={14}>
          (Lee, 2024)
        </Words>
      </Go>
      <Text x={23} w={74} at={[69, 76]} />
    </Sheet>
  ),
  "bibtex-ris-converter": (
    <Sheet>
      <rect x={7} y={26} width={43} height={38} rx={5} fill={INK} />
      <Words x={28.5} y={50.5} s={15} c="#fff" mid>
        .bib
      </Words>
      <Ink d="M55 39h11m-4-4 4 4-4 4M66 52H55m4-4-4 4 4 4" />
      <Go an="slide" dx="-28px">
        <rect x={71} y={26} width={43} height={38} rx={5} fill={KIND} />
        <Words x={92.5} y={50.5} s={15} mid>
          .ris
        </Words>
      </Go>
    </Sheet>
  ),
  "journal-figure": (
    <Sheet>
      <Card x={14} y={5} w={92} h={80} />
      <Go an="show">
        <Pic x={19} y={10} w={39} h={33} />
        <Fill d="M62 10h39v33H62zM19 47h82v23H19z" c={SOFT} />
        <Fill d="M69 31h6v9h-6zM79 24h6v16h-6zM89 17h6v23h-6z" c={KIND} />
        <Ink d="M27 65c12-14 18 2 30-8s22-4 36-6" c={KIND} w={3.4} />
      </Go>
      <Go an="grow">
        {[
          ["A", 19, 10],
          ["B", 62, 10],
          ["C", 19, 47],
        ].map(([t, x, y]) => (
          <g key={t}>
            <rect x={+x} y={+y} width={11} height={11} fill={INK} />
            <Words x={+x + 5.5} y={+y + 8.8} s={9} w={700} c="#fff" mid>
              {t}
            </Words>
          </g>
        ))}
      </Go>
      <Ink d="M20 77.500h52" c={GREY} />
    </Sheet>
  ),
  "equation-editor": (
    <Sheet>
      <Card x={8} y={16} w={104} h={58} r={4} />
      <text x={16} y={52} fill={INK} fontSize={23} fontStyle="italic" style={{ fontFamily: "Georgia, 'Times New Roman', serif" }}>
        s =
      </text>
      <Go an="wipe">
        <Ink d="m51 46 4-2 6 21 8-39h36" c={KIND} w={3} />
      </Go>
      <text x={86} y={42} fill={INK} fontSize={15} fontStyle="italic" textAnchor="middle" style={{ fontFamily: "Georgia, 'Times New Roman', serif" }}>
        a + b
      </text>
      <Ink d="M71 47h31" w={2} />
      <text x={86} y={63} fill={INK} fontSize={15} fontStyle="italic" textAnchor="middle" style={{ fontFamily: "Georgia, 'Times New Roman', serif" }}>
        n
      </text>
    </Sheet>
  ),
};
