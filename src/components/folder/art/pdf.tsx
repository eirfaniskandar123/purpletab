import type { ReactNode } from "react";
import { Arrow, Card, Doc, Fill, Go, GREY, Ink, INK, Lock, Pic, RED, Sheet, Shrunk, SOFT, Table, Tag, Text, Words } from "./kit";

/** The PDF tools: the same page, changed by each tool. */
export const PDF_ART: Record<string, ReactNode> = {
  "merge-pdf": (
    <Sheet>
      <Doc x={9} y={8} w={27} h={35} />
      <Doc x={9} y={49} w={27} h={35} />
      <Arrow x={44} y={45} />
      <Go an="slide" dx="-14px" dy="-10px">
        <Card x={72} y={10} w={38} h={51} />
        <Card x={68} y={15} w={38} h={51} />
      </Go>
      <Doc x={64} y={20} w={42} h={56} />
    </Sheet>
  ),
  "split-pdf": (
    <Sheet>
      <Go an="slide" dx="17px">
        <Doc x={8} y={18} w={40} h={54} />
      </Go>
      <Go an="slide" dx="-17px">
        <Doc x={72} y={18} w={40} h={54} plain />
      </Go>
      <Ink d="M60 9v72" dash="4 6" />
    </Sheet>
  ),
  "organize-pdf": (
    <Sheet>
      {[
        [8, 1, 0],
        [44, 3, 36],
        [80, 2, -36],
      ].map(([x, n, dx]) => (
        <Go key={n} an="slide" dx={`${dx}px`}>
          <Card x={x} y={27} w={32} h={43} />
          <Words x={x + 16} y={56} s={22} mid c={n === 1 ? GREY : INK}>
            {n}
          </Words>
        </Go>
      ))}
      <Ink d="M61 19c6-9 28-9 34 0m-1-7 1 7-7 0M68 12l-7 7" />
    </Sheet>
  ),
  "crop-pdf": (
    <Sheet>
      <rect x={30} y={5} width={60} height={80} rx={2} fill="#fff" fillOpacity={0.55} />
      <Go an="show">
        <Card x={41} y={18} w={38} h={52} r={0} />
      </Go>
      <Text x={46} w={28} at={[27, 34, 41]} end={1} />
      <Fill c={SOFT} d="M46 47h28v16H46z" />
      <Ink w={2.6} d="M41 8v62h48M31 18h48v62" />
    </Sheet>
  ),
  "image-to-pdf": (
    <Sheet>
      <Pic x={8} y={27} w={40} h={33} />
      <Arrow x={54} y={44} />
      <Card x={72} y={14} w={40} h={56} />
      <Go an="slide" dx="-30px">
        <Pic x={76} y={19} w={32} h={24} />
      </Go>
      <Text x={77} w={30} at={[51, 58]} />
    </Sheet>
  ),
  "excel-to-pdf": (
    <Sheet>
      <Table x={7} y={24} cols={[14, 14, 14]} rows={4} rh={8.4} head="#1f9d55" />
      <Arrow x={54} y={45} />
      <Card x={71} y={12} w={42} h={58} />
      <Go an="slide" dx="-26px">
        <Table x={75} y={20} cols={[12, 11, 11]} rows={4} rh={7} head="#1f9d55" />
      </Go>
    </Sheet>
  ),
  "pdf-to-excel": (
    <Sheet>
      <Doc x={7} y={18} w={40} h={54} />
      <Arrow x={52} y={45} />
      <Go an="slide" dx="-20px">
        <Table x={69} y={20} cols={[15, 14, 14]} rows={5} rh={8.6} head="#1f9d55" mark={{ "2,4": "#cdebd8" }} />
      </Go>
    </Sheet>
  ),
  "pdf-to-jpg": (
    <>
      <Sheet>
        <Doc x={8} y={18} w={40} h={54} />
        <Arrow x={54} y={45} />
        <Go an="grow">
          <Card x={71} y={16} w={42} h={56} r={1} />
          <Pic x={74} y={19} w={36} h={50} />
        </Go>
      </Sheet>
      <Tag>JPG</Tag>
    </>
  ),
  "pdf-to-text": (
    <Sheet>
      <Doc x={8} y={14} w={46} h={62} plain />
      <Arrow x={60} y={45} />
      <Go an="wipe">
        <Text x={77} w={35} at={[24, 33, 42, 51, 60]} c={INK} t={3} />
      </Go>
      <Ink d="M102 55v10m-3-10h6m-6 10h6" w={2} />
    </Sheet>
  ),
  "compress-pdf": (
    <Sheet>
      <Doc x={38} y={7} w={44} h={60} />
      <Shrunk />
    </Sheet>
  ),
  "add-page-numbers": (
    <Sheet>
      {[6, 43, 80].map((x, i) => (
        <g key={x}>
          <Card x={x} y={17} w={34} h={54} />
          <Text x={x + 5} w={24} at={[26, 33, 40]} />
          <Go an="grow" wait={0.1 + i * 0.12}>
            <circle cx={x + 17} cy={58} r={8} fill={INK} />
            <Words x={x + 17} y={62.2} s={12} c="#fff" mid>
              {i + 1}
            </Words>
          </Go>
        </g>
      ))}
    </Sheet>
  ),
  "watermark-pdf": (
    <Sheet>
      <Doc x={32} y={7} w={56} h={76} />
      <g transform="rotate(-32 60 46)">
        <Go an="grow" from={1.8}>
          <Words x={60} y={52} s={19} w={700} c={RED} mid>
            DRAFT
          </Words>
        </Go>
      </g>
    </Sheet>
  ),
  "sign-pdf": (
    <Sheet>
      <Card x={26} y={7} w={68} h={76} />
      <Ink d="M35 18h28" w={4} />
      <Text x={35} w={50} at={[28, 35]} />
      <Go an="wipe">
        <Ink w={3} d="M37 66c6-20 13-24 13-12s-7 17-2 12 7-12 11-10-2 9 3 7 5-9 9-6 1 7 13 1" />
      </Go>
      <Ink d="M35 74h50" c={GREY} />
    </Sheet>
  ),
  "protect-pdf": (
    <Sheet>
      <Doc x={34} y={7} w={52} h={72} />
      <Go an="grow">
        <circle cx={83} cy={63} r={21} fill="#e8edf4" />
        <Lock x={72} y={48} />
      </Go>
    </Sheet>
  ),
  "redact-pdf": (
    <Sheet>
      <Card x={28} y={7} w={64} h={76} />
      <Ink d="M37 19h26" w={4} />
      <Text x={37} w={46} at={[31, 42, 53, 64, 74]} />
      <Go an="wipe">
        <Fill d="M51 27h32v8H51zM37 49h22v8H37zM37 60h40v8H37z" />
      </Go>
    </Sheet>
  ),
};
