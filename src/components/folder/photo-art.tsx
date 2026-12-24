import type { CSSProperties, ReactNode } from "react";

/**
 * The small picture on each paper of the Image folder: the same photo, changed by that tool.
 * The photo comes from CSS variables (folder-page.css), so a visitor's own photo can take the balloon's place.
 * `an` names the movement that plays once when the paper comes into view. Sizes are parts of the picture (% and cqw).
 */
type Style = CSSProperties;
type Move = "grow" | "shrink" | "show" | "rise" | "wipe" | "turn" | "fill" | "cut" | "slide" | "gone" | "tip";

/** Where a moving part starts: how far off, or how large. */
interface Start {
  dx?: string;
  dy?: string;
  from?: number;
}

const moved = (an: Move | undefined, { dx, dy, from, ...style }: Style & Start) => (an ? { ...style, "--fp-do": `fp-${an}`, "--fp-dx": dx, "--fp-dy": dy, "--fp-from": from } : style) as Style;

/** Any shape. */
const Box = ({ an, className = "", children, ...style }: { an?: Move; className?: string; children?: ReactNode } & Style & Start) => (
  <i className={`${className}${an ? " fp-an" : ""}`} style={moved(an, style)}>
    {children}
  </i>
);
/** The photo, or a part of it. */
const Photo = ({ className = "", ...rest }: Parameters<typeof Box>[0]) => <Box className={`fp-photo ${className}`} {...rest} />;
/** The black label with a file type. */
const Tag = ({ children, an = "rise", className = "", ...style }: { an?: Move; className?: string; children: ReactNode } & Style) => (
  <span className={`fp-tag fp-an ${className}`} style={moved(an, { right: "9%", bottom: "9%", ...style })}>
    {children}
  </span>
);
/** Lines drawn over the photo, on a 120 by 90 sheet. */
const Lines = ({ children, d, width = 2.4 }: { children?: ReactNode; d?: string; width?: number }) => (
  <svg viewBox="0 0 120 90" fill="none" stroke="#0f1115" strokeWidth={width} strokeLinecap="round" strokeLinejoin="round">
    {d ? <path d={d} /> : children}
  </svg>
);

const BASE = { inset: "13% 15%", borderRadius: 2 } as const;
const RED = "#dc3a40";

/** Nine tiles that move apart. */
const TILES = Array.from({ length: 9 }, (_, i) => {
  const gap = 4;
  const side = (80 - gap * 2) / 3;
  const c = i % 3;
  const r = Math.floor(i / 3);
  return (
    <Photo
      key={i}
      an="slide"
      left={`${10 + c * (side + gap)}%`}
      top={`${10 + r * (side + gap)}%`}
      width={`${side}%`}
      height={`${side}%`}
      backgroundSize="300% 300%"
      backgroundPosition={`${c * 50}% ${r * 50}%`}
      dx={`${(1 - c) * gap}cqw`}
      dy={`${(1 - r) * gap * 0.75}cqw`}
    />
  );
});

export const PHOTO_ART: Record<string, ReactNode> = {
  "compress-image": (
    <>
      <Photo inset="10% 15% 30%" borderRadius={2} />
      <Box left="15%" right="15%" bottom="12%" height="7%" borderRadius={9} background="#cdd5df" />
      <Box an="fill" left="15%" right="15%" bottom="12%" height="7%" borderRadius={9} background="#0f1115" transform="scaleX(.24)" transformOrigin="left" />
    </>
  ),
  "remove-background": (
    <>
      <Box className="fp-checks" inset={0} />
      <Photo className="fp-cutout" inset={0} />
      <Photo an="gone" inset={0} opacity={0} />
    </>
  ),
  "heic-to-jpg": (
    <>
      <Box left="12%" top="9%" width="35%" height="82%" borderRadius="5cqw" background="#0f1115" />
      <Photo left="14.5%" top="14%" width="30%" height="72%" borderRadius="3cqw" />
      <Lines d="M61 45h11m-4-4 4 4-4 4" />
      <Photo an="grow" right="9%" top="28%" width="27%" height="40%" borderRadius={2} />
      <Tag bottom="12%">JPG</Tag>
    </>
  ),
  "resize-image": (
    <>
      <Box className="fp-ghost" inset="12% 14%" />
      <Photo an="shrink" left="14%" bottom="12%" width="44%" height="47%" transformOrigin="left bottom" />
      <Lines d="M78 40 98 20m-11 0h11v11" />
    </>
  ),
  "crop-image": (
    <>
      <Photo {...BASE} opacity={0.28} />
      <Photo an="cut" {...BASE} clipPath="inset(10% 24% 22% 24%)" />
      <Lines width={2.6} d="M39 16v10m-7-5h7m43 47v9m-1-10h9M35 21h46v46H35z" />
    </>
  ),
  "convert-to-jpg": (
    <>
      <Photo {...BASE} />
      <Tag>JPG</Tag>
    </>
  ),
  "convert-to-png": (
    <>
      <Box className="fp-checks" {...BASE} />
      <Photo className="fp-cutout" {...BASE} />
      <Tag>PNG</Tag>
    </>
  ),
  "convert-to-webp": (
    <>
      <Photo {...BASE} />
      <Tag>WebP</Tag>
    </>
  ),
  "svg-to-png": (
    <>
      <Lines>
        <path d="M58 14c-15 0-25 10-25 23 0 12 12 20 18 28h14c6-8 18-16 18-28 0-13-10-23-25-23zM52 71h12v8H52z" />
        <path d="M58 14c-6 0-10 10-10 23 0 12 3 20 5 28m5-51c6 0 10 10 10 23 0 12-3 20-5 28" strokeWidth="1.6" />
        <path fill="#fff" d="M55 11h6v6h-6zM30 34h6v6h-6zM80 34h6v6h-6zM48 62h6v6h-6zM62 62h6v6h-6z" />
      </Lines>
      <Tag>PNG</Tag>
    </>
  ),
  "rotate-image": (
    <>
      <Box className="fp-ghost" left="32%" top="7%" width="36%" height="86%" />
      <Photo an="turn" inset="20%" borderRadius={2} />
      <Lines d="M99 26a48 48 0 0 1 6 30m-6-7 6 7 6-8" />
    </>
  ),
  "add-watermark": (
    <>
      <Photo {...BASE} />
      <Box an="show" className="fp-words" inset="13% 15%" fontSize="17cqw" rotate="-24deg" textShadow="0 0 6px rgb(15 17 21 / .55)">
        © You
      </Box>
    </>
  ),
  "blur-image": (
    <>
      <Photo {...BASE} />
      <Box an="wipe" className="fp-squares" {...BASE} clipPath="inset(6% 24% 24% 24%)" />
      <Lines>
        <path d="M36 16h48v45H36z" strokeDasharray="4 5" strokeWidth="2" />
      </Lines>
    </>
  ),
  "remove-metadata": (
    <>
      <Photo left="9%" top="12%" width="56%" height="60%" borderRadius={2} />
      <Tag an="tip" className="fp-struck" right="8%" bottom="12%">
        GPS
      </Tag>
    </>
  ),
  "upscale-image": (
    <>
      <Photo an="grow" inset="9% 9% 9% 20%" borderRadius={2} transformOrigin="left bottom" />
      <Photo left="8%" bottom="9%" width="27%" height="30%" outline="3px solid #fff" />
    </>
  ),
  "add-border": (
    <>
      <Photo inset="13% 16%" />
      <Box an="show" inset="10% 14%" border="5.5cqw solid #0f1115" borderRadius="5cqw" />
    </>
  ),
  "text-on-image": (
    <>
      <Photo {...BASE} />
      <Box an="grow" className="fp-words fp-outlined" left="15%" right="15%" bottom="17%" fontSize="17cqw">
        Hello!
      </Box>
    </>
  ),
  "photo-filters": (
    <>
      <Photo {...BASE} />
      <Photo {...BASE} filter="grayscale(1)" clipPath="inset(0 0 0 33.3%)" />
      <Photo an="show" {...BASE} filter="sepia(.75)" clipPath="inset(0 0 0 66.6%)" />
    </>
  ),
  "adjust-quality": (
    <>
      <Photo {...BASE} filter="brightness(.72) saturate(.45) contrast(.8)" />
      <Photo an="show" {...BASE} clipPath="inset(0 0 0 50%)" />
      <Box left="50%" top="8%" bottom="8%" width={2} marginLeft={-1} background="#0f1115" />
      <Lines>
        <circle cx="60" cy="45" r="6" fill="#fff" />
      </Lines>
    </>
  ),
  "annotate-screenshot": (
    <>
      <Photo {...BASE} />
      <Lines>
        <path d="M32 74 50 58m-10 1 10-1-1 10" stroke={RED} strokeWidth="4" />
        <path d="M45 14h30v40H45z" stroke={RED} strokeWidth="3" />
      </Lines>
      <Tag an="grow" right="20%" top="19%" bottom="auto" borderRadius={99} background={RED}>
        1
      </Tag>
    </>
  ),
  "image-compare": (
    <>
      <Photo left="7%" top="24%" width="41%" height="46%" borderRadius={2} />
      <Photo right="7%" top="24%" width="41%" height="46%" borderRadius={2} transform="scaleX(-1)" />
      <Box an="grow" right="17%" top="23%" width="21%" aspectRatio="1" border={`2.5px solid ${RED}`} borderRadius="50%" from={2} />
    </>
  ),
  "text-from-picture": (
    <>
      <Box left="10%" top="12%" width="40%" height="76%" background="#fff" boxShadow="0 1px 4px rgb(15 17 21 / .25)" />
      <Lines>
        <path d="M18 22h34M18 31h34M18 40h26M18 49h34M18 58h30M18 67h20" stroke="#aab3bf" strokeWidth="3" />
        <path d="M65 45h9m-4-4 4 4-4 4" />
      </Lines>
      <Box an="show" className="fp-words" right="9%" top="31%" color="#0f1115" fontSize="21cqw" fontWeight={700} lineHeight={1.3}>
        Aa
      </Box>
    </>
  ),
  "social-media-sizes": (
    <>
      <Photo left="7%" top="30%" width="28%" height="38%" borderRadius={2} />
      <Photo an="grow" left="39%" top="12%" width="21%" height="76%" borderRadius={2} />
      <Photo an="grow" right="6%" top="36%" width="30%" height="23%" borderRadius={2} />
    </>
  ),
  collage: (
    <>
      <Photo left="10%" top="10%" width="46%" height="47%" />
      <Photo an="slide" left="59%" top="10%" width="31%" height="33%" backgroundPosition="0 100%" backgroundSize="260%" dx="20cqw" />
      <Photo an="slide" left="10%" top="61%" width="31%" height="29%" backgroundPosition="100% 0" backgroundSize="250%" dy="20cqw" />
      <Photo an="slide" left="44%" top="61%" width="46%" height="29%" backgroundPosition="50% 100%" dy="20cqw" />
      <Photo left="59%" top="46.5%" width="31%" height="11%" backgroundPosition="50% 90%" backgroundSize="300%" />
    </>
  ),
  "gif-maker": (
    <>
      <Photo an="slide" left="24%" top="9%" width="60%" height="60%" opacity={0.45} dx="-8cqw" dy="8cqw" />
      <Photo an="slide" left="18%" top="15%" width="60%" height="60%" opacity={0.7} outline="2px solid #fff" dx="-3cqw" dy="4cqw" />
      <Photo left="12%" top="22%" width="60%" height="60%" outline="2px solid #fff" />
      <Tag right="8%" bottom="8%">
        GIF
      </Tag>
    </>
  ),
  "image-splitter": TILES,
  "screenshot-mockups": (
    <>
      <Box inset="12% 11%" borderRadius="4cqw" background="#0f1115" />
      <Box left="15%" top="17%" width="4%" aspectRatio="1" borderRadius={9} background="#fff" boxShadow="6cqw 0 #fff, 12cqw 0 #fff" />
      <Photo an="show" inset="26% 13.5% 15%" borderRadius="0 0 3cqw 3cqw" />
    </>
  ),
};
