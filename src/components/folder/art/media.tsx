import type { ReactNode } from "react";
import { Arrow, Card, Fill, Film, Go, GREY, Ink, INK, KIND, Pic, RED, Sheet, Shrunk, Tag, Wave, Words } from "./kit";

/** The Media tools: the same video or sound, changed by each tool. */
export const MEDIA_ART: Record<string, ReactNode> = {
  "video-to-gif": (
    <>
      <Sheet>
        <Go an="slide" dx="-8px" dy="6px">
          <Film x={14} y={7} w={74} h={62} />
        </Go>
        <Ink d="M100 22a30 30 0 0 1 0 34m-.7-8 .7 8 7.7-2" />
      </Sheet>
      <Tag right="16%" bottom="8%">
        GIF
      </Tag>
    </>
  ),
  "compress-video": (
    <Sheet>
      <Film x={22} y={7} w={76} h={60} />
      <Shrunk />
    </Sheet>
  ),
  "trim-video": (
    <Sheet>
      <rect x={6} y={29} width={108} height={34} rx={3} fill={INK} />
      {[0, 1, 2, 3].map((i) => (
        <Pic key={i} x={8 + i * 26.2} y={33} w={25.4} h={26} o={i === 0 || i === 3 ? 0.3 : 1} />
      ))}
      <Go an="grow" from={1.7}>
        <rect x={34} y={25} width={52} height={42} rx={4} stroke={KIND} strokeWidth={5} />
        <Ink d="M34 41v10M86 41v10" c="#fff" w={2.2} />
      </Go>
    </Sheet>
  ),
  "save-a-frame": (
    <Sheet>
      <Film x={8} y={9} w={70} h={54} o={0.55} />
      <Ink d="M10 76h100" c={GREY} w={4} />
      <circle cx={50} cy={76} r={5.5} fill={KIND} />
      <Go an="grow">
        <Card x={57} y={22} w={56} h={44} r={1} />
        <Pic x={60} y={25} w={50} h={38} />
      </Go>
    </Sheet>
  ),
  "video-speed": (
    <Sheet>
      <Film x={14} y={9} w={92} h={72} o={0.6} />
      <Go an="slide" dx="-24px">
        <Fill d="M28 29v32l22-16zM50 29v32l22-16z" c="#fff" />
      </Go>
      <Words x={76} y={54} s={23} w={700} c="#fff">
        2×
      </Words>
    </Sheet>
  ),
  "logo-on-video": (
    <Sheet>
      <Film x={12} y={8} w={96} h={74} />
      <Go an="grow">
        <rect x={76} y={22} width={25} height={25} rx={7} fill={KIND} stroke="#fff" strokeWidth={2.6} />
        <Fill d="m88.5 27.5 2.2 4.7 5.1.6-3.8 3.5 1 5-4.5-2.5-4.5 2.5 1-5-3.8-3.5 5.1-.6z" c="#fff" />
      </Go>
    </Sheet>
  ),
  "vertical-video": (
    <Sheet>
      <Pic x={6} y={17} w={108} h={56} o={0.32} />
      <Go an="grow" from={1.4}>
        <rect x={39.5} y={5} width={41} height={80} rx={5} fill={INK} />
        <Pic x={42} y={8} w={36} h={74} />
      </Go>
    </Sheet>
  ),
  subtitles: (
    <Sheet>
      <Film x={12} y={8} w={96} h={74} />
      <Go an="wipe">
        <rect x={27} y={52} width={66} height={17} rx={3} fill={INK} />
        <Words x={60} y={64.8} s={12} c="#fff" mid>
          Hello there
        </Words>
      </Go>
    </Sheet>
  ),
  "extract-audio": (
    <>
      <Sheet>
        <Film x={7} y={22} w={44} h={42} />
        <Arrow x={55} y={43} />
        <Go an="wipe">
          <Wave x={74} y={38} n={8} step={5} />
        </Go>
      </Sheet>
      <Tag right="6%" bottom="7%" fontSize="max(9px, 9.5cqw)">
        MP3
      </Tag>
    </>
  ),
  "audio-converter": (
    <>
      <Sheet>
        <Card x={8} y={15} w={104} h={42} r={9} />
        <circle cx={25} cy={36} r={9} fill={KIND} />
        <Fill d="M22.5 31.500v9l7-4.500z" c="#fff" />
        <Wave x={41} y={36} n={14} tall={0.55} />
      </Sheet>
      <Tag right="9%" bottom="8%">
        MP3
      </Tag>
    </>
  ),
  "voice-cleanup": (
    <Sheet>
      <Ink
        c={GREY}
        w={2.2}
        d={Array.from({ length: 13 }, (_, i) => {
          const h = [34, 46, 30, 52, 40, 56, 36, 48, 30, 54, 42, 34, 46][i];
          return `M${8 + i * 4} ${45 - h / 2}v${h}`;
        }).join("")}
      />
      <Ink d="M60 9v72" w={2} />
      <Go an="wipe">
        <Wave x={69} y={45} n={9} step={5} />
      </Go>
    </Sheet>
  ),
  "screen-recorder": (
    <Sheet>
      <rect x={13} y={8} width={94} height={62} rx={5} fill={INK} />
      <Pic x={17} y={12} w={86} h={54} o={0.75} />
      <Ink d="M46 80h28M60 70v9" w={4} />
      <Go an="grow">
        <rect x={23} y={18} width={41} height={18} rx={9} fill="#fff" />
        <circle cx={33} cy={27} r={4.5} fill={RED} />
        <Words x={41} y={31} s={11} w={700}>
          REC
        </Words>
      </Go>
    </Sheet>
  ),
};
