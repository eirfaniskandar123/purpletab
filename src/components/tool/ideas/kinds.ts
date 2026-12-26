/** How each tool works, which decides the design of its page. Every live tool is in one list. */
export const KINDS = {
  file: {
    name: "File",
    line: "Add a file, choose the settings, download.",
    tools:
      "add-border add-page-numbers add-watermark adjust-quality audio-converter batch-rename color-palette compress-image compress-pdf compress-video convert-to-jpg convert-to-png convert-to-webp crop-image encrypt-file extract-audio file-hash gif-maker heic-to-jpg image-splitter image-to-base64 image-to-pdf merge-pdf pdf-to-jpg pdf-to-text photo-filters protect-pdf remove-metadata resize-image rotate-image save-a-frame social-media-sizes split-pdf svg-optimizer svg-to-png trim-video upscale-image video-speed video-to-gif voice-cleanup watermark-pdf what-is-this-file zip-files",
  },
  type: {
    name: "Type",
    line: "Type or pick, and the answer changes as you go.",
    tools:
      "bibtex-ris-converter calendar-event caption-helper case-converter citation-generator color-blindness-check contrast-checker css-effects csv-to-json csv-to-sql csv-to-table email-sms-link encode-decode fancy-text gradient-generator json-formatter json-to-typescript jwt-decoder link-cleaner link-extractor lorem-ipsum password-generator pattern-generator qr-code-generator random-groups regex-tester sample-size-calculator shadow-generator statistics-calculator text-cleaner text-compare time-converter type-scale utm-builder uuid-hash-generator whatsapp-link word-counter",
  },
  work: {
    name: "Work area",
    line: "Work on one big picture, page or table. Many choices, all on one screen.",
    tools:
      "annotate-screenshot blur-image carousel-maker charts-from-csv clean-up-sheet collage combine-excel compare-sheets crop-pdf csv-studio docs-builder duplicate-finder equation-editor excel-to-pdf feed-planner flowchart-maker image-compare journal-figure json-studio link-preview-image logo-on-video markdown-editor mock-data organize-pdf pdf-to-excel pixel-profile-maker redact-pdf remove-background remove-personal-details safe-zones screen-recorder screenshot-mockups sign-pdf split-sheet subtitles text-from-picture text-on-image thumbnail-maker vertical-video",
  },
  steps: {
    name: "Steps",
    line: "Several decisions, one screen after another.",
    tools: "match-data icon-refactor",
  },
} as const;
export type Kind = keyof typeof KINDS;
export const toolsOf = (k: Kind) => KINDS[k].tools.split(" ");

/** The designs for each kind, and tools to try them with. */
export const DESIGNS = {
  file: [["split", "Split"]],
  type: [
    ["answer", "1 Answer in the folder"],
    ["pair", "2 Two folders"],
  ],
  work: [
    ["desk", "1 Slim top"],
    ["spine", "2 Folder spine"],
  ],
  steps: [
    ["steps", "1 Steps beside"],
    ["steptabs", "2 Steps as tabs"],
  ],
} as const satisfies Record<Kind, readonly (readonly [string, string])[]>;
export type Design = (typeof DESIGNS)[Kind][number][0];
export const TRY = {
  file: [
    ["compress-image", "Compress image"],
    ["merge-pdf", "Merge PDF"],
  ],
  type: [
    ["word-counter", "Word counter"],
    ["qr-code-generator", "QR code"],
    ["contrast-checker", "Contrast"],
  ],
  work: [
    ["annotate-screenshot", "Annotate"],
    ["thumbnail-maker", "Thumbnail"],
    ["clean-up-sheet", "Clean up a sheet"],
  ],
  steps: [["match-data", "Match data"]],
} as const satisfies Record<Kind, readonly (readonly [string, string])[]>;

/** Type: which of the tool's two parts is the answer, and what the folder calls the parts. */
export const ANSWER: Record<string, { at: "first" | "last"; label: string; input: string }> = {
  "word-counter": { at: "last", label: "Your counts", input: "Your text" },
  "qr-code-generator": { at: "first", label: "Your QR code", input: "Your link" },
  "contrast-checker": { at: "first", label: "Your result", input: "Your colours" },
};
