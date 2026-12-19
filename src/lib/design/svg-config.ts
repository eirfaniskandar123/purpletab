import type { Config, CustomPlugin } from "svgo";

/** What the SVG optimizer's switches mean for SVGO. */
export interface SvgOptions {
  /** Comments, names and notes left by drawing programs. */
  leftovers: boolean;
  /** Shapes nobody can see. */
  hidden: boolean;
  /** Ids nothing in the file points to. */
  ids: boolean;
  decimals: number;
  /** Take out the fixed width and height. */
  fill: boolean;
  /** Colours follow the text around it. */
  text: boolean;
}

export const SVG_START: SvgOptions = { leftovers: true, hidden: true, ids: true, decimals: 2, fill: false, text: false };

/** These change the file on purpose, so the result is used even when it isn't smaller. */
export const forSite = (o: SvgOptions) => o.fill || o.text;

const SHAPES = new Set(["path", "rect", "circle", "ellipse", "polygon", "polyline", "text"]);

/** Shapes with no colour of their own are black. Give the whole drawing the text colour, so they follow it too. */
function blackToText(): CustomPlugin {
  return {
    name: "black-to-text",
    fn: () => {
      const fills: boolean[] = [];
      let bare = false;
      return {
        element: {
          enter: (node) => {
            const own = node.attributes.fill !== undefined || /(^|;)\s*fill\s*:/.test(node.attributes.style ?? "");
            const any = own || fills[fills.length - 1] === true;
            fills.push(any);
            if (SHAPES.has(node.name) && !any) bare = true;
          },
          exit: (node, parent) => {
            fills.pop();
            if (bare && parent.type === "root" && node.name === "svg") node.attributes.fill = "currentColor";
          },
        },
      };
    },
  };
}

export function svgoConfig(o: SvgOptions): Config {
  const off: Record<string, false> = {};
  if (!o.leftovers) for (const name of ["removeDoctype", "removeXMLProcInst", "removeComments", "removeDeprecatedAttrs", "removeMetadata", "removeEditorsNSData", "removeUnusedNS", "removeDesc"]) off[name] = false;
  if (!o.hidden) for (const name of ["removeHiddenElems", "removeEmptyText", "removeEmptyContainers", "removeUselessDefs"]) off[name] = false;
  if (!o.ids) off.cleanupIds = false;
  return {
    multipass: true,
    floatPrecision: o.decimals,
    plugins: [
      ...(o.text ? (["convertStyleToAttrs"] as const) : []),
      { name: "preset-default", params: { overrides: { ...off, ...(o.text && { convertColors: { currentColor: true } }) } } },
      ...(o.text ? [blackToText()] : []),
      ...(o.fill ? (["removeDimensions"] as const) : []),
    ],
  };
}
