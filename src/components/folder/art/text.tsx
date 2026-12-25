import type { ReactNode } from "react";
import { Arrow, Card, Fill, Go, GREEN, Ink, INK, KIND, Lock, MONO, Pic, RED, Sheet, SOFT, Text, Words } from "./kit";

const QR = ["111111100101111111", "100000101101000001", "101110100011011101", "101110101001011101", "101110100101011101", "100000101010000001", "111111101011111111", "000000000110000000", "110101101001101011", "001011010110010110", "101100111010111001", "000000001101001010", "111111100010110111", "100000101100011001", "101110100111100110", "101110101000110100", "100000100101001011", "111111101110110101"];
const Dark = () => <rect x={8} y={8} width={104} height={74} rx={5} fill={INK} />;

/** The Text & code tools: words and code, changed by each tool. */
export const TEXT_ART: Record<string, ReactNode> = {
  "word-counter": (
    <Sheet>
      <Card x={12} y={8} w={66} h={74} />
      <Text x={20} w={50} at={[20, 30, 40, 50, 60, 70]} c="#98a1ad" />
      <Go an="grow">
        <rect x={54} y={33} width={58} height={34} rx={7} fill={INK} />
        <Words x={83} y={58} s={24} w={700} c="#fff" mid>
          248
        </Words>
      </Go>
    </Sheet>
  ),
  "case-converter": (
    <Sheet>
      <Words x={60} y={34} s={25} c="#98a1ad" mid>
        hello
      </Words>
      <Ink d="M60 42v9m-4-4 4 4 4-4" />
      <Go an="slide" dy="-26px">
        <Words x={60} y={79} s={29} w={700} mid>
          HELLO
        </Words>
      </Go>
    </Sheet>
  ),
  "text-cleaner": (
    <Sheet>
      <Card x={12} y={8} w={96} h={74} />
      <Ink d="M22 22h22M22 38h30M22 54h18M22 70h26" w={5} />
      {[
        [48, 22, 34, 20],
        [56, 38, 26, 14],
        [44, 54, 40, 24],
        [52, 70, 20, 16],
      ].map(([x, y, w, dx]) => (
        <Go key={y} an="slide" dx={`${dx}px`}>
          <Ink d={`M${x + 1} ${y}h${w}`} w={5} c={KIND} />
        </Go>
      ))}
    </Sheet>
  ),
  "text-compare": (
    <Sheet>
      <Card x={7} y={11} w={50} h={68} />
      <Card x={63} y={11} w={50} h={68} />
      <Go an="wipe">
        <Fill d="M7 37h50v14H7z" c="#f9ced0" />
        <Fill d="M63 37h50v14H63z" c="#c4ead2" />
      </Go>
      <Text x={14} w={36} at={[22, 31]} end={0.8} />
      <Text x={70} w={36} at={[22, 31]} end={0.8} />
      <Ink d="M14 44h22" c={RED} w={3.4} />
      <Ink d="M70 44h34" c={GREEN} w={3.4} />
      <Text x={14} w={36} at={[58, 67]} />
      <Text x={70} w={36} at={[58, 67]} />
    </Sheet>
  ),
  "lorem-ipsum": (
    <Sheet>
      <Card x={14} y={7} w={92} h={76} />
      <Words x={23} y={32} s={21} w={700}>
        Lorem
      </Words>
      <Go an="wipe">
        <Text x={24} w={72} at={[43, 53, 63, 73]} t={3} end={0.5} />
      </Go>
    </Sheet>
  ),
  "docs-builder": (
    <Sheet>
      <Card x={8} y={8} w={104} h={74} r={3} />
      <Fill d="M8 11a3 3 0 0 1 3-3h25v74H11a3 3 0 0 1-3-3z" c={SOFT} />
      <Ink d="M15 20h13M15 40h11M15 50h14" c="#98a1ad" />
      <Ink d="M15 30h14" c={KIND} w={3.6} />
      <Ink d="M44 20h34" w={4.6} />
      <Text x={44} w={58} at={[31, 39]} />
      <Go an="grow">
        <Pic x={44} y={48} w={29} h={26} />
      </Go>
      <Go an="rise">
        <Fill d="M80 62h6v12h-6zM89 55h6v19h-6zM98 48h6v26h-6z" c={KIND} />
      </Go>
    </Sheet>
  ),
  "flowchart-maker": (
    <Sheet>
      <rect x={42} y={6} width={36} height={18} rx={9} fill={INK} />
      <Go an="wipe">
        <Ink d="M60 25v8M42 49H28v13M78 49h14v13M25 59l3 3 3-3M89 59l3 3 3-3M57 30l3 3 3-3" />
      </Go>
      <Fill d="m60 34 20 15-20 15-20-15z" c={KIND} />
      <rect x={10} y={64} width={36} height={18} rx={3} fill="#fff" stroke={INK} strokeWidth={2.4} />
      <rect x={74} y={64} width={36} height={18} rx={3} fill="#fff" stroke={INK} strokeWidth={2.4} />
    </Sheet>
  ),
  "markdown-editor": (
    <Sheet>
      <Card x={8} y={10} w={104} h={70} r={3} />
      <Fill d="M8 13a3 3 0 0 1 3-3h49v70H11a3 3 0 0 1-3-3z" />
      <Words x={14} y={31} s={14} font={MONO} c="#fff">
        # Hi
      </Words>
      <Words x={14} y={50} s={12} font={MONO} c="#98a1ad">
        - one
      </Words>
      <Words x={14} y={66} s={12} font={MONO} c="#98a1ad">
        - two
      </Words>
      <Go an="slide" dx="-20px">
        <Words x={68} y={34} s={22} w={700}>
          Hi
        </Words>
        <circle cx={71} cy={47} r={2} fill={KIND} />
        <circle cx={71} cy={62} r={2} fill={KIND} />
        <Ink d="M78 47h25M78 62h20" c="#98a1ad" w={3} />
      </Go>
    </Sheet>
  ),
  "image-to-base64": (
    <Sheet>
      <Pic x={7} y={27} w={42} h={36} />
      <Arrow x={54} y={45} />
      <Go an="wipe">
        <rect x={71} y={14} width={42} height={62} rx={4} fill={INK} />
        {["iVBOR", "w0KGg", "oAAAA", "NSUhE"].map((t, i) => (
          <Words key={t} x={92} y={30 + i * 13.4} s={10.5} font={MONO} c={i ? "#c3c9d2" : "#fff"} mid>
            {t}
          </Words>
        ))}
      </Go>
    </Sheet>
  ),
  "encode-decode": (
    <Sheet>
      <Card x={26} y={8} w={68} h={27} r={5} />
      <Words x={60} y={27} s={17} font={MONO} mid>
        a b
      </Words>
      <Ink d="M53 53V39m-4 4 4-4 4 4M67 39v14m-4-4 4 4 4-4" />
      <Go an="slide" dy="-20px">
        <rect x={20} y={57} width={80} height={27} rx={5} fill={INK} />
        <Words x={60} y={76} s={17} font={MONO} c="#fff" mid>
          a%20b
        </Words>
      </Go>
    </Sheet>
  ),
  "qr-code-generator": (
    <Sheet>
      <Card x={21} y={6} w={78} h={78} r={4} />
      <Go an="show">
        <Fill d={QR.flatMap((r, y) => [...r].map((c, x) => (c === "1" ? `M${27 + x * 3.67} ${12 + y * 3.67}h3.7v3.7h-3.7z` : ""))).join("")} />
      </Go>
    </Sheet>
  ),
  "password-generator": (
    <Sheet>
      <Card x={9} y={36} w={102} h={30} r={6} />
      <Go an="wipe">
        <Words x={17} y={57} s={18} font={MONO}>
          k7#Pz!9q
        </Words>
      </Go>
      <Lock x={49} y={4} />
      <Ink d="M12 77h20M37 77h20M62 77h20M87 77h20" c={GREEN} w={4.4} />
    </Sheet>
  ),
  "uuid-hash-generator": (
    <Sheet>
      <Words x={60} y={46} s={46} w={700} c={KIND} mid>
        #
      </Words>
      <Go an="wipe">
        <rect x={8} y={56} width={104} height={25} rx={5} fill={INK} />
        <Words x={60} y={73} s={13.5} font={MONO} c="#fff" mid>
          3f9a-c21e-77
        </Words>
      </Go>
    </Sheet>
  ),
  "json-formatter": (
    <Sheet>
      <Dark />
      <Words x={17} y={27} s={16} font={MONO} c="#fff">
        {"{"}
      </Words>
      {[
        [39, 20, 30],
        [53, 26, 22],
      ].map(([y, a, b], i) => (
        <Go key={y} an="slide" dx="-13px" wait={0.08 + i * 0.1}>
          <Ink d={`M31 ${y}h${a}`} c={KIND} w={4.4} />
          <Ink d={`M${31 + a + 9} ${y}h${b}`} c="#fff" w={4.4} />
        </Go>
      ))}
      <Words x={17} y={73} s={16} font={MONO} c="#fff">
        {"}"}
      </Words>
    </Sheet>
  ),
  "regex-tester": (
    <Sheet>
      <rect x={8} y={8} width={104} height={27} rx={5} fill={INK} />
      <Words x={17} y={27} s={16} font={MONO} c="#fff">
        /\d+/g
      </Words>
      <Card x={8} y={42} w={104} h={40} r={4} />
      <Go an="wipe">
        <Fill d="M42 47h15v14H42zM89 47h15v14H89zM28.5 64h22v14h-22z" c={SOFT} />
      </Go>
      <Words x={16} y={58.5} s={12} font={MONO}>
        box 12, no 35
      </Words>
      <Words x={16} y={75} s={12} font={MONO}>
        a 480 b
      </Words>
    </Sheet>
  ),
  "jwt-decoder": (
    <Sheet>
      <Ink d="M12 20h22" c={RED} w={8} />
      <Ink d="M46 20h30" c={KIND} w={8} />
      <Ink d="M88 20h20" c={GREEN} w={8} />
      <circle cx={40} cy={22} r={1.8} fill={INK} />
      <circle cx={82} cy={22} r={1.8} fill={INK} />
      <Ink d="M61 30v8m-4-4 4 4 4-4" />
      <Go an="slide" dy="-20px">
        <Card x={20} y={44} w={82} h={38} r={4} />
        <Ink d="M29 55h16M29 63h12M29 71h20" c={KIND} w={3.4} />
        <Ink d="M54 55h32M54 63h24M58 71h20" c={INK} w={3.4} />
      </Go>
    </Sheet>
  ),
  "time-converter": (
    <Sheet>
      <circle cx={60} cy={32} r={25} fill="#fff" stroke={INK} strokeWidth={3.4} />
      <Go an="turn">
        <circle cx={60} cy={32} r={18} fill="#fff" />
        <Ink d="M60 32V18" w={3.4} />
        <Ink d="m60 32 10 6" c={KIND} w={3.4} />
      </Go>
      <rect x={14} y={63} width={92} height={22} rx={5} fill={INK} />
      <Words x={60} y={79} s={14} font={MONO} c="#fff" mid>
        1798761600
      </Words>
    </Sheet>
  ),
};
