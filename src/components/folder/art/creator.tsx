import type { ReactNode } from "react";
import { Box, Card, Fill, Go, GREY, Ink, INK, KIND, Photo, Pic, RED, Sheet, SOFT, Tag, Text, Words } from "./kit";

/** A link of a chain. */
const Chain = ({ x, y, c = INK }: { x: number; y: number; c?: string }) => <Ink c={c} w={3} d={`M${x + 8} ${y + 9}l-3 3a5.6 5.6 0 0 1-8-8l5-5a5.6 5.6 0 0 1 8 0M${x} ${y + 3}l3-3a5.6 5.6 0 0 1 8 8l-5 5a5.6 5.6 0 0 1-8 0`} />;
/** A speech bubble with its tail on the left. */
const Bubble = ({ x, y, w, h, c }: { x: number; y: number; w: number; h: number; c: string }) => (
  <Fill c={c} d={`M${x + 7} ${y}h${w - 14}a7 7 0 0 1 7 7v${h - 14}a7 7 0 0 1-7 7H${x + 14}l-11 9 3-10a7 7 0 0 1-6-6V${y + 7}a7 7 0 0 1 7-7z`} />
);

/** The Creator tools: links and posts. */
export const CREATOR_ART: Record<string, ReactNode> = {
  "link-cleaner": (
    <Sheet>
      <Card x={9} y={20} w={102} h={50} r={5} />
      <Words x={17} y={40} s={13.4}>
        shop.com/bag
      </Words>
      <Words x={17} y={59} s={12} c="#6d7683">
        ?utm_source=x
      </Words>
      <Go an="wipe">
        <Ink d="M15 55.5h82" c={RED} w={2.2} />
      </Go>
    </Sheet>
  ),
  "utm-builder": (
    <Sheet>
      <Card x={9} y={14} w={102} h={26} r={5} />
      <Words x={17} y={32} s={13.4}>
        shop.com/bag
      </Words>
      {[
        ["post", 9, 47],
        ["june", 62, 49],
      ].map(([t, x, w], i) => (
        <Go key={t} an="slide" dy="22px" wait={0.1 + i * 0.12}>
          <rect x={+x} y={50} width={+w} height={25} rx={12.5} fill={KIND} />
          <Words x={+x + +w / 2} y={67} s={13.5} mid>
            {`+ ${t}`}
          </Words>
        </Go>
      ))}
    </Sheet>
  ),
  "whatsapp-link": (
    <Sheet>
      <Chain x={15} y={38} />
      <Ink d="M34 45h10m-4-4 4 4-4 4" />
      <Go an="grow">
        <Bubble x={52} y={20} w={58} h={42} c="#2fbf6b" />
        <Words x={81} y={48} s={20} c="#fff" mid>
          Hello!
        </Words>
      </Go>
    </Sheet>
  ),
  "email-sms-link": (
    <Sheet>
      <Card x={9} y={14} w={66} h={46} r={3} />
      <Ink d="m12 18 30 23 30-23" w={2.8} />
      <Go an="grow">
        <Bubble x={56} y={41} w={54} h={32} c={KIND} />
        <Ink d="M66 53h32M66 62h20" w={3} />
      </Go>
    </Sheet>
  ),
  "calendar-event": (
    <Sheet>
      <Card x={27} y={13} w={66} h={68} r={5} />
      <Fill d="M32 13h56a5 5 0 0 1 5 5v12H27V18a5 5 0 0 1 5-5z" c={KIND} />
      <Ink d="M43 8v10M77 8v10" w={4} />
      <Go an="grow">
        <Words x={60} y={69} s={34} w={700} mid>
          24
        </Words>
      </Go>
    </Sheet>
  ),
  "link-extractor": (
    <Sheet>
      <Card x={8} y={9} w={46} h={72} />
      <Text x={15} w={32} at={[20, 30, 40, 50, 60, 70]} end={0.6} />
      <Ink d="M15 30h20M27 50h20M15 70h19" c={KIND} w={3.4} />
      {[24, 45, 66].map((y, i) => (
        <Go key={y} an="slide" dx="-34px" wait={0.1 + i * 0.1}>
          <circle cx={69} cy={y} r={3} fill={INK} />
          <Ink d={`M78 ${y}h${[30, 24, 28][i]}`} c={KIND} w={4.4} />
        </Go>
      ))}
    </Sheet>
  ),
  "caption-helper": (
    <Sheet>
      <Card x={14} y={11} w={92} h={68} r={5} />
      <Text x={23} w={74} at={[23, 33]} end={0.7} />
      <Words x={23} y={50} s={11.5} c="#a86a00">
        #sunday #sky
      </Words>
      <rect x={23} y={61} width={74} height={7} rx={3.5} fill="#e3e6eb" />
      <Go an="wipe">
        <rect x={23} y={61} width={48} height={7} rx={3.5} fill={INK} />
      </Go>
    </Sheet>
  ),
  "fancy-text": (
    <Sheet>
      <Words x={9} y={42} s={27} w={800}>
        Hello
      </Words>
      <Go an="slide" dy="-20px">
        <text x={40} y={73} fill={KIND} stroke={INK} strokeWidth={0.6} fontSize={29} fontStyle="italic" style={{ fontFamily: "Georgia, 'Times New Roman', serif" }}>
          Hello
        </text>
      </Go>
    </Sheet>
  ),
  "safe-zones": (
    <Sheet>
      <rect x={36} y={4} width={48} height={82} rx={6} fill={INK} />
      <Pic x={38.5} y={6.5} w={43} h={77} />
      <Go an="show">
        <Fill d="M38.5 6.5h43v11h-43zM38.5 61h43v22.5h-43zM70 34h11.5v27H70z" c={RED} o={0.72} />
      </Go>
      <Ink d="M42.5 71h20M42.5 77h13" c="#fff" w={2.2} />
      <Fill d="M74 41h4v4h-4zM74 49h4v4h-4z" c="#fff" />
    </Sheet>
  ),
  "thumbnail-maker": (
    <>
      <Photo inset="17% 8%" borderRadius="3cqw" backgroundPosition="50% 30%" />
      <Box an="grow" className="fp-words fp-outlined" left="11%" bottom="36%" fontSize="21cqw" color="#ffe14d">
        WOW
      </Box>
      <Tag right="11%" bottom="21%" fontSize="max(9px, 8cqw)">
        8:24
      </Tag>
    </>
  ),
  "carousel-maker": (
    <Sheet>
      <Go an="slide" dx="26px">
        <rect x={-12} y={18} width={34} height={46} rx={3} fill={SOFT} />
        <Card x={33} y={9} w={54} h={64} r={4} />
        <rect x={98} y={18} width={34} height={46} rx={3} fill={SOFT} />
        <Fill d="M33 58c16-20 34 6 54-14v25a4 4 0 0 1-4 4H37a4 4 0 0 1-4-4z" c={KIND} />
        <Ink d="M42 22h30" w={4.5} />
        <Text x={42} w={36} at={[33, 40]} />
      </Go>
      <circle cx={50} cy={82} r={2.4} fill={GREY} />
      <circle cx={60} cy={82} r={2.8} fill={INK} />
      <circle cx={70} cy={82} r={2.4} fill={GREY} />
    </Sheet>
  ),
  "feed-planner": (
    <Sheet>
      {Array.from({ length: 9 }, (_, i) => {
        const x = 21 + (i % 3) * 27;
        const y = 5 + Math.floor(i / 3) * 27;
        if (i === 0)
          return (
            <Go key={i} an="slide" dx="-20px" dy="-14px">
              <Pic x={x} y={y} w={25} h={25} />
            </Go>
          );
        return i === 5 ? <Pic key={i} x={x} y={y} w={25} h={25} /> : <rect key={i} x={x} y={y} width={25} height={25} fill={["", SOFT, KIND, "#a9d8ff", INK, "", "#ffd0b5", KIND, SOFT][i]} />;
      })}
    </Sheet>
  ),
};
