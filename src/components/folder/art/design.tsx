import type { ReactNode } from "react";
import { BASE, Box, Card, Fill, Go, GREY, Ink, INK, KIND, Mark, Photo, Pic, Sheet, Shrunk, SOFT, Text, Words } from "./kit";

/** A face in squares: . is empty, 1 the skin, 2 the eyes, 3 the hair. */
const FACE = ["..333333..", ".33333333.", ".33111133.", ".31111113.", ".11211211.", ".11111111.", ".14111141.", "..111111..", "...1111...", ".55555555."];
const TONES: Record<string, string> = { "1": "#ffc59c", "2": INK, "3": "#7a4a24", "4": "#f98f8f", "5": KIND };

/** The Design tools: colours, shapes and pictures. */
export const DESIGN_ART: Record<string, ReactNode> = {
  "color-palette": (
    <Sheet>
      <Pic x={22} y={7} w={76} h={50} />
      {["#a9d8ff", "#f25a18", "#ffd0b5", "#5fae7c", "#2f7f58"].map((c, i) => (
        <Go key={c} an="slide" dy="-22px" wait={0.06 * i + 0.08}>
          <rect x={22 + i * 15.6} y={63} width={13.6} height={19} rx={2.5} fill={c} />
        </Go>
      ))}
    </Sheet>
  ),
  "contrast-checker": (
    <Sheet>
      <rect x={10} y={16} width={46} height={58} rx={4} fill={INK} />
      <Words x={33} y={55} s={29} c="#fff" mid>
        Aa
      </Words>
      <rect x={64} y={16} width={46} height={58} rx={4} fill="#d3d8df" />
      <Words x={87} y={55} s={29} c="#b3bac4" mid>
        Aa
      </Words>
      <Go an="grow" from={0.1}>
        <Mark x={54} y={18} />
        <Mark x={108} y={18} no />
      </Go>
    </Sheet>
  ),
  "color-blindness-check": (
    <>
      <Photo {...BASE} />
      <Photo an="wipe" {...BASE} filter="sepia(1) hue-rotate(12deg) saturate(.75)" clipPath="inset(0 0 0 50%)" />
      <Sheet>
        <Ink d="M60 6v78" w={2} />
        <circle cx={60} cy={45} r={6} fill="#fff" stroke={INK} strokeWidth={2.4} />
      </Sheet>
    </>
  ),
  "gradient-generator": (
    <>
      <Box inset="12% 11%" borderRadius="4cqw" background={`linear-gradient(120deg, ${KIND}, #ffd27a)`} />
      <Sheet>
        <Go an="wipe">
          <Ink d="M34 62 86 28" c="#fff" w={2.6} />
        </Go>
        <circle cx={34} cy={62} r={6} fill={KIND} stroke="#fff" strokeWidth={3} />
        <circle cx={86} cy={28} r={6} fill="#ffd27a" stroke="#fff" strokeWidth={3} />
      </Sheet>
    </>
  ),
  "shadow-generator": (
    <>
      <Box an="show" inset="25% 30%" borderRadius="5cqw" boxShadow="0 9cqw 15cqw rgb(15 17 21 / .42), 0 2cqw 4cqw rgb(15 17 21 / .25)" />
      <Box inset="21% 28%" borderRadius="5cqw" background="#fff" />
    </>
  ),
  "css-effects": (
    <>
      <Box left="12%" top="12%" width="38%" aspectRatio="1" borderRadius="50%" background={KIND} />
      <Box right="13%" bottom="9%" width="32%" aspectRatio="1" borderRadius="50%" background="#ffb648" />
      <Box an="slide" dy="9cqw" inset="27% 21%" borderRadius="5cqw" background="rgb(255 255 255 / .38)" backdropFilter="blur(7px)" boxShadow="inset 0 0 0 1.5px rgb(255 255 255 / .85)" />
      <Sheet>
        <Text x={33} w={44} at={[39, 47]} c={INK} t={3} />
      </Sheet>
    </>
  ),
  "type-scale": (
    <Sheet>
      {[
        [9, 14],
        [30, 24],
        [64, 38],
      ].map(([x, s], i) => (
        <Go key={x} an="rise" wait={0.08 + i * 0.09}>
          <Words x={x} y={62} s={s} w={700}>
            Aa
          </Words>
        </Go>
      ))}
      <Ink d="M8 70h104" c={KIND} />
    </Sheet>
  ),
  "icon-refactor": (
    <Sheet>
      {[
        [9, 52, 11],
        [68, 28, 6],
        [102, 13, 3],
      ].map(([x, s, r], i) => (
        <Go key={x} an="grow" wait={0.08 + i * 0.1}>
          <rect x={x} y={71 - s} width={s} height={s} rx={r} fill={KIND} />
          <circle cx={x + s / 2} cy={71 - s / 2} r={s * 0.27} fill="none" stroke="#fff" strokeWidth={s * 0.13} />
        </Go>
      ))}
    </Sheet>
  ),
  "svg-optimizer": (
    <Sheet>
      <Ink d="M22 56C34 4 86 104 98 12" w={3.4} />
      <Go an="gone">
        <g opacity={0.35}>{[[27.9, 43.3], [36.4, 40.1], [46.8, 42.9], [58.1, 48.1], [69.5, 52.3], [80.3, 51.7], [89.5, 42.8]].map(([x, y]) => <rect key={x} x={x - 2.5} y={y - 2.5} width={5} height={5} fill={INK} />)}</g>
      </Go>
      <Fill d="M18 52h8v8h-8zM94 8h8v8h-8z" c={KIND} />
      <Shrunk />
    </Sheet>
  ),
  "pixel-profile-maker": (
    <Sheet>
      <rect x={22} y={7} width={76} height={76} rx={6} fill={SOFT} />
      {FACE.flatMap((r, y) => [...r].map((c, x) => c !== "." && <rect key={`${x},${y}`} x={25 + x * 7} y={13 + y * 7} width={7.1} height={7.1} fill={TONES[c]} />))}
    </Sheet>
  ),
  "pattern-generator": (
    <Sheet>
      <rect x={12} y={9} width={96} height={72} rx={3} fill={SOFT} />
      <Go an="show">
        {Array.from({ length: 12 }, (_, i) => {
          const x = 12 + (i % 4) * 24;
          const y = 9 + Math.floor(i / 4) * 24;
          return (i + Math.floor(i / 4)) % 2 ? <circle key={i} cx={x + 12} cy={y + 12} r={7.5} fill={INK} /> : <Fill key={i} d={`M${x} ${y + 24}a24 24 0 0 1 24-24v24z`} c={KIND} />;
        })}
      </Go>
    </Sheet>
  ),
  "link-preview-image": (
    <Sheet>
      <Card x={18} y={7} w={84} h={76} r={5} />
      <Go an="show">
        <Pic x={22} y={11} w={76} h={42} />
      </Go>
      <Ink d="M25 63h52" w={4} />
      <Ink d="M25 73h34" c={GREY} w={3} />
    </Sheet>
  ),
};
