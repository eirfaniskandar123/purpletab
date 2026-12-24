/** Each folder's own shades: its front, its tab and back, and its front while it is open. The same hues as KIND, light enough for dark text. */
export const SHADES: Record<string, [string, string, string]> = {
  image: ["#53a0fd", "#418fea", "#6fafff"],
  pdf: ["#fe5c5c", "#ea494c", "#ff7b76"],
  bootstrap: ["#a082fe", "#9267fe", "#ad96ff"],
  design: ["#ff68be", "#eb55ac", "#ff87c8"],
  creator: ["#f7ad34", "#e59c16", "#ffbf63"],
  ai: ["#48c1b7", "#31afa6", "#59cfc5"],
  data: ["#44b86f", "#2ea75e", "#55c77c"],
  text: ["#6f8df7", "#607ce4", "#7f9dfe"],
  file: ["#caa551", "#b9943f", "#d9b45f"],
  media: ["#d26cf0", "#bf5bdd", "#e07cfe"],
  research: ["#61acd0", "#509bbe", "#70bade"],
  guides: ["#b9c0ca", "#a8b0bb", "#c9cfd7"],
};
export const shadesOf = (id: string) => ({ "--front": SHADES[id][0], "--back": SHADES[id][1], "--lit": SHADES[id][2] });
