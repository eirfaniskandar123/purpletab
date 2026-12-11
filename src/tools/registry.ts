import {
  ArrowLeftRight,
  Blocks,
  Braces,
  Blend,
  CaseSensitive,
  Combine,
  Contrast,
  Crop,
  Droplet,
  EyeOff,
  FileCode,
  FileDown,
  FileJson,
  FileLock,
  FileStack,
  FileImage,
  FileText,
  Frame,
  Grid2x2,
  Grid3x3,
  Hash,
  Image as ImageIcon,
  Images,
  KeyRound,
  LayoutDashboard,
  LayoutGrid,
  LetterText,
  type LucideIcon,
  Wand,
  Maximize2,
  Minimize2,
  Palette,
  PenTool,
  QrCode,
  RotateCw,
  Scissors,
  Shapes,
  ShieldCheck,
  Signature,
  SlidersHorizontal,
  Split,
  SquareStack,
  Stamp,
  Smile,
  Smartphone,
  SwatchBook,
  ZoomIn,
} from "lucide-react";

export type Category = "optimize" | "convert" | "edit" | "create" | "text" | "code";

export interface Faq {
  q: string;
  a: string;
}

export interface ToolDef {
  slug: string;
  name: string;
  /** One line for cards and the mega menu. */
  short: string;
  category: Category;
  icon: LucideIcon;
  /** "live" tools are built and shown; "soon" tools are planned and hidden from the site. */
  status: "live" | "soon";
  badge?: "popular" | "new";
  /** "image": uses the shared ToolShell at /[slug]. "custom": has its own route folder. */
  kind: "image" | "custom";
  /** Accepted input types for image tools. */
  accept?: string[];
  /** Page <title> and meta description. */
  title?: string;
  description?: string;
  /** Text under the tool: how-to steps, an "About" section and FAQ (helps visitors, search and AdSense review). */
  howTo?: string[];
  details?: string[];
  faq?: Faq[];
  /** Tools suggested under "Continue with" and "Related tools". */
  next?: string[];
}

/** Tool groups, named for what people want to do. The ids stay the same, so links and saved data don't change. */
export const CATEGORIES: { id: Category; label: string; blurb: string }[] = [
  { id: "optimize", label: "Make smaller", blurb: "Shrink files and fit sizes." },
  { id: "convert", label: "Change format", blurb: "Open and share files anywhere." },
  { id: "edit", label: "Fix & edit", blurb: "Quick fixes without a photo editor." },
  { id: "create", label: "Make graphics", blurb: "New pictures from your images." },
  { id: "text", label: "Words & text", blurb: "Count, change and make text." },
  { id: "code", label: "For developers", blurb: "Themes, components, icons and code." },
];

const RASTER = ["image/jpeg", "image/png", "image/webp", "image/gif", "image/bmp", "image/avif"];
/** iPhone photos. Decoded in the browser (natively in Safari, with a bundled decoder elsewhere). */
export const HEIC = ["image/heic", "image/heif"];
const ALL_IMAGES = [...RASTER, ...HEIC, "image/svg+xml"];
const PHOTOS = ["image/jpeg", "image/png", "image/webp", "image/gif", "image/bmp", "image/avif", ...HEIC];

const PRIVACY_FAQ: Faq = {
  q: "Are my images uploaded?",
  a: "No. PurpleTab processes every file in your browser. Nothing is sent to a server, and files are cleared when you close the tab.",
};

const PDF = ["application/pdf"];

const PDF_PRIVACY_FAQ: Faq = {
  q: "Are my PDFs uploaded?",
  a: "No. PurpleTab works on your PDFs in your browser. Nothing is sent to a server, so private documents stay on your device.",
};

const TEXT_PRIVACY_FAQ: Faq = {
  q: "Is my text uploaded?",
  a: "No. Everything happens in your browser, so your text never leaves your device.",
};

const ALL_TOOLS: ToolDef[] = [
  // ---------- Optimize ----------
  {
    slug: "compress-image",
    name: "Compress image",
    short: "Shrink JPG, PNG and WebP files without visible quality loss.",
    category: "optimize",
    icon: Minimize2,
    status: "live",
    badge: "popular",
    kind: "image",
    accept: ["image/jpeg", "image/png", "image/webp"],
    title: "Compress JPG, PNG and WebP images online, free",
    description:
      "Make images smaller without visible quality loss. Compress up to 50 JPG, PNG and WebP files at once, right in your browser.",
    howTo: [
      "Drop your JPG, PNG or WebP images.",
      "Pick a compression level, or set a target size per file.",
      "Download the smaller files one by one or as a ZIP.",
    ],
    details: [
      "Big images slow down websites, fill up phone storage and bounce off email size limits. Compressing re-saves each image with settings that remove detail your eyes can't see, so a 4 MB photo often becomes 600 KB and still looks the same.",
      "JPG and WebP are re-encoded at the quality you choose. PNG keeps its transparency and is reduced to a smaller colour palette, which suits logos, screenshots and illustrations. If a file is already well optimized, PurpleTab keeps the original so nothing ever gets bigger.",
    ],
    faq: [
      {
        q: "How much smaller will my images get?",
        a: "Photos usually shrink by 50–80% at the Recommended level. Images that are already well optimized may not shrink; PurpleTab then keeps the original so a file never gets bigger.",
      },
      {
        q: "How is PNG compressed?",
        a: "PNGs are reduced to a smaller colour palette, which keeps transparency and sharp edges. Choose Light for the closest match to the original.",
      },
      {
        q: "Can I make every file fit under a size limit?",
        a: "Yes. Turn on Target file size and enter a limit, for example 200 KB for a form upload. PurpleTab lowers the quality step by step until each file fits.",
      },
      PRIVACY_FAQ,
    ],
    next: ["resize-image", "convert-to-webp", "remove-metadata"],
  },
  {
    slug: "resize-image",
    name: "Resize image",
    short: "Set exact pixels, a percentage or a preset size.",
    category: "optimize",
    icon: Maximize2,
    status: "live",
    badge: "popular",
    kind: "image",
    accept: ALL_IMAGES,
    title: "Resize images online by pixels or percentage, free",
    description: "Resize many images at once to exact pixels, a percentage or a maximum size. Free, private, in your browser.",
    howTo: ["Drop your images.", "Choose a size in pixels or a percentage.", "Download the resized images."],
    details: [
      "Most websites, forms and marketplaces ask for images of a certain size. Resizing changes the number of pixels, which also makes the file much smaller: halving the width of a photo cuts its pixels by three quarters.",
      "Set a width, a height or both. With Keep aspect ratio on, images are scaled to fit inside the box without stretching. Large reductions are done in steps, so edges stay crisp instead of jagged.",
    ],
    faq: [
      {
        q: "Will my images be stretched?",
        a: "Not while Keep aspect ratio is on: the image is scaled to fit inside the size you set. Turn it off to force exact dimensions.",
      },
      { q: "Can it make images bigger?", a: "Yes, but enlarging adds no detail, so big increases can look soft." },
      { q: "Does it work with iPhone photos?", a: "Yes. HEIC photos are converted in your browser and saved as PNG, or use Convert to JPG for smaller files." },
      PRIVACY_FAQ,
    ],
    next: ["compress-image", "crop-image", "convert-to-webp"],
  },
  {
    slug: "crop-image",
    name: "Crop image",
    short: "Crop to a ratio like 1:1 or 16:9, or to a circle.",
    category: "optimize",
    icon: Crop,
    status: "live",
    kind: "image",
    accept: ALL_IMAGES,
    title: "Crop images to 1:1, 16:9 or a circle, free",
    description: "Crop many images at once to a fixed aspect ratio, a circle or rounded corners, keeping the part you choose. Free and private.",
    howTo: ["Drop your images.", "Pick a ratio and which part to keep.", "Download the cropped images."],
    details: [
      "An aspect ratio is the shape of an image: 1:1 is square, 4:5 is the tall Instagram post, 16:9 is widescreen video. Cropping to a ratio cuts the edges so every image has the same shape, which keeps product grids and galleries tidy.",
      "Pick which part to keep on the 3 × 3 grid, for example the top for portraits so heads are never cut off. The same crop is applied to every image you add.",
      "Pick Circle for profile pictures and round logos, or Rounded for soft corners. The cut-away corners are transparent, so those images are saved as PNG.",
    ],
    faq: [
      { q: "Which part of the image is kept?", a: "Choose a position on the 3 × 3 grid: centre, a side or a corner." },
      { q: "Does cropping lower the quality?", a: "No. Cropping only removes pixels at the edges. The rest of the image is saved at high quality." },
      PRIVACY_FAQ,
    ],
    next: ["resize-image", "compress-image"],
  },
  {
    slug: "adjust-quality",
    name: "Adjust quality",
    short: "Brightness, contrast, sharpness and output quality in one place.",
    category: "optimize",
    icon: SlidersHorizontal,
    status: "soon",
    kind: "image",
  },
  {
    slug: "upscale-image",
    name: "Upscale image",
    short: "Enlarge small images up to 4x with AI.",
    category: "optimize",
    icon: ZoomIn,
    status: "soon",
    kind: "image",
  },

  // ---------- Convert ----------
  {
    slug: "convert-to-jpg",
    name: "Convert to JPG",
    short: "Turn PNG, WebP, AVIF, HEIC or SVG into JPG.",
    category: "convert",
    icon: FileImage,
    status: "live",
    badge: "popular",
    kind: "image",
    accept: ALL_IMAGES,
    title: "Convert PNG, WebP, HEIC and SVG to JPG online, free",
    description: "Convert images to JPG in your browser. Transparent areas get the background colour you choose.",
    howTo: ["Drop your images.", "Pick the JPG quality and a background colour for transparent areas.", "Download your JPGs."],
    details: [
      "JPG is the format every device, app and website accepts, which makes it the safest choice when someone asks you to send a photo. It is also small, because it was designed for photographs.",
      "JPG has no transparency, so transparent parts of PNG, WebP or SVG files are filled with the background colour you pick. White is the default.",
    ],
    faq: [
      { q: "What happens to transparent areas?", a: "JPG has no transparency, so they are filled with the background colour you choose (white by default)." },
      { q: "Which quality should I pick?", a: "90% looks identical to the original for almost every photo. Go lower only if you need very small files." },
      PRIVACY_FAQ,
    ],
    next: ["compress-image", "resize-image"],
  },
  {
    slug: "convert-to-png",
    name: "Convert to PNG",
    short: "Lossless PNG with transparency kept.",
    category: "convert",
    icon: ImageIcon,
    status: "live",
    kind: "image",
    accept: ALL_IMAGES,
    title: "Convert JPG, WebP, HEIC and SVG to PNG online, free",
    description: "Convert images to lossless PNG in your browser. Transparency is kept.",
    howTo: ["Drop your images.", "Download your PNGs. There is nothing to set."],
    details: [
      "PNG is lossless: saving again never adds blur or blocky artefacts. That makes it the right format for screenshots, logos, diagrams and anything you will edit again later.",
      "PNG also keeps transparency. The trade-off is size: photos saved as PNG are much bigger than JPG, so use Compress image afterwards if the file is too large.",
    ],
    faq: [
      { q: "Why is my PNG bigger than the JPG?", a: "PNG is lossless. Use Compress image afterwards to shrink it." },
      { q: "Will converting a JPG to PNG improve its quality?", a: "No. It keeps exactly the quality the JPG had, but further edits won't make it worse." },
      PRIVACY_FAQ,
    ],
    next: ["compress-image", "resize-image"],
  },
  {
    slug: "convert-to-webp",
    name: "Convert to WebP",
    short: "Web-ready images, often 30% lighter than JPG.",
    category: "convert",
    icon: ArrowLeftRight,
    status: "live",
    badge: "new",
    kind: "image",
    accept: ALL_IMAGES,
    title: "Convert images to WebP online, free",
    description: "Convert JPG, PNG and more to WebP for faster websites. Free, private and in your browser.",
    howTo: ["Drop your images.", "Pick a quality.", "Download your WebP files."],
    details: [
      "WebP is a modern image format made for the web. At the same visual quality it is usually 25–35% smaller than JPG, and it supports transparency like PNG, so one format covers photos and graphics.",
      "Smaller images make pages load faster, which visitors notice and search engines reward. Every current browser can show WebP.",
    ],
    faq: [
      { q: "Do all browsers support WebP?", a: "All current browsers can show WebP images." },
      {
        q: "Why did I get PNG files?",
        a: "Safari can't create WebP files yet, so PurpleTab saves PNG instead and tells you. Chrome, Edge and Firefox create WebP.",
      },
      PRIVACY_FAQ,
    ],
    next: ["resize-image", "compress-image"],
  },
  {
    slug: "heic-to-jpg",
    name: "HEIC to JPG",
    short: "Open iPhone photos on any device.",
    category: "convert",
    icon: Smartphone,
    status: "live",
    badge: "new",
    kind: "image",
    accept: HEIC,
    title: "Convert HEIC to JPG online, free and private",
    description: "Turn iPhone HEIC photos into JPGs that open everywhere. Convert up to 50 photos at once, right in your browser.",
    howTo: ["Drop your HEIC or HEIF photos from an iPhone or iPad.", "Pick the JPG quality.", "Download your JPGs one by one or as a ZIP."],
    details: [
      "iPhones save photos as HEIC to use less storage. Many Windows PCs, Android phones, websites and upload forms can't open HEIC, so the photo shows as a blank file or gets rejected.",
      "Converting to JPG fixes that: JPG opens everywhere. The photo is decoded and re-saved inside your browser, the rotation is applied, and nothing is uploaded, which matters for personal photos.",
    ],
    faq: [
      { q: "Why won't my HEIC photo open?", a: "Some devices and websites don't support HEIC. Converting to JPG makes it open everywhere." },
      {
        q: "Can I stop my iPhone from saving HEIC?",
        a: "Yes: Settings → Camera → Formats → Most Compatible. New photos are then saved as JPG, but they take more space.",
      },
      { q: "Is the photo's location kept?", a: "No. The converted JPG has no GPS or camera data, so it's safe to share." },
      { q: "Is converting slow?", a: "Each photo takes a second or two, because the decoding happens on your device instead of a server." },
      PRIVACY_FAQ,
    ],
    next: ["compress-image", "resize-image", "image-to-pdf"],
  },
  {
    slug: "svg-to-png",
    name: "SVG to PNG",
    short: "Render vectors at any size with sharp edges.",
    category: "convert",
    icon: PenTool,
    status: "live",
    kind: "image",
    accept: ["image/svg+xml"],
    title: "Convert SVG to PNG at any size, free",
    description: "Render SVG files to sharp PNGs at 1x, 2x, 4x or an exact width. Free and private.",
    howTo: ["Drop your SVG files.", "Pick a scale or an exact width.", "Download sharp PNGs."],
    details: [
      "SVG is a vector format: shapes are stored as maths, so they stay sharp at any size. Some apps, documents and social sites don't accept SVG, so you need a PNG.",
      "PurpleTab draws the SVG directly at the size you choose instead of stretching a small picture, so a 4x export is as crisp as the original.",
    ],
    faq: [
      { q: "Will the PNG be blurry?", a: "No. The SVG is drawn directly at the size you pick, so edges stay sharp." },
      { q: "Is the background transparent?", a: "Yes. Areas without shapes stay transparent in the PNG." },
      PRIVACY_FAQ,
    ],
    next: ["compress-image", "image-to-base64"],
  },
  {
    slug: "image-to-pdf",
    name: "Image to PDF",
    short: "Combine images into one PDF with page size and margins.",
    category: "convert",
    icon: FileText,
    status: "live",
    badge: "new",
    kind: "custom",
    accept: ALL_IMAGES,
    title: "Convert images to PDF online, free: JPG, PNG and HEIC to PDF",
    description: "Combine photos, scans and screenshots into one PDF. Choose the page size, orientation and margins. Free and private.",
    howTo: ["Drop your images and put them in order.", "Choose the page size, orientation and margins.", "Create the PDF and download it."],
    details: [
      "A PDF is the easiest way to send several images as one document, for example scanned receipts, signed forms, homework pages or a portfolio. Everyone can open it, and the pages stay in the order you chose.",
      "Pick A4 or Letter to print, or Fit to image to make each page exactly the size of its picture. Phone photos are turned the right way up automatically, and large photos can be reduced so the PDF stays small enough to email.",
    ],
    faq: [
      { q: "Can I change the order of the pages?", a: "Yes. Use the arrows on each image to move it up or down before you create the PDF." },
      { q: "How big will the PDF be?", a: "Choose Smaller file for email and uploads, or Best quality for printing. The size is shown before you download." },
      { q: "Can I add iPhone photos?", a: "Yes. HEIC photos are converted in your browser and added like any other image." },
      PRIVACY_FAQ,
    ],
    next: ["compress-image", "heic-to-jpg"],
  },

  // ---------- PDF ----------
  {
    slug: "merge-pdf",
    name: "Merge PDF",
    short: "Join PDFs into one file, in the order you choose.",
    category: "edit",
    icon: Combine,
    status: "live",
    badge: "new",
    kind: "custom",
    accept: PDF,
    title: "Merge PDF files online, free and private",
    description: "Join several PDFs into one file in the order you choose. Pages keep their text and links. Nothing is uploaded.",
    howTo: ["Drop the PDFs you want to join.", "Use the arrows to put them in order.", "Merge them and download one PDF."],
    details: [
      "Merging is handy when a form, a contract and its attachments arrive as separate files, or when you scan pages one at a time. You get one PDF that is easy to send, print or upload.",
      "Pages are copied as they are, so text stays selectable and links keep working. Each page keeps its own size, so an A4 letter and a Letter-size form can sit in the same file.",
    ],
    faq: [
      { q: "How many PDFs can I merge?", a: "Up to 50 files at once, each up to 50 MB." },
      { q: "Can I merge a PDF that has a password?", a: "Unlock it first with Protect & unlock PDF, using its password, then merge the unlocked copy." },
      PDF_PRIVACY_FAQ,
    ],
    next: ["compress-pdf", "pdf-to-jpg", "protect-pdf"],
  },
  {
    slug: "split-pdf",
    name: "Split PDF",
    short: "Pull out pages or cut a PDF into several files.",
    category: "edit",
    icon: Split,
    status: "live",
    badge: "new",
    kind: "custom",
    accept: PDF,
    title: "Split PDF online, free: extract pages or cut into files",
    description: "Pull pages out of a PDF, or cut it into several files by page ranges or every few pages. Nothing is uploaded.",
    howTo: ["Drop a PDF.", "Type the pages you want, like 1-3, 5, or split every few pages.", "Split and download the new PDFs."],
    details: [
      "Splitting is handy when you need one chapter of a report, one statement from a bank file, or the signed page of a contract. Type the pages you want and each part becomes its own PDF.",
      "You can also cut a long PDF into equal parts, for example every 2 pages for double-sided forms, or save every page as its own file. Several files come in one ZIP.",
    ],
    faq: [
      { q: "How do I type the pages?", a: "Use commas between parts and a dash for a range. 1-3, 5, 8- gives three files: pages 1 to 3, page 5, and page 8 to the end." },
      { q: "Do the new PDFs keep their text?", a: "Yes. Pages are copied as they are, so text stays selectable and links keep working." },
      PDF_PRIVACY_FAQ,
    ],
    next: ["merge-pdf", "organize-pdf"],
  },
  {
    slug: "organize-pdf",
    name: "Organise pages",
    short: "Reorder, turn and delete the pages of a PDF.",
    category: "edit",
    icon: FileStack,
    status: "live",
    badge: "new",
    kind: "custom",
    accept: PDF,
    title: "Organise PDF pages online, free: reorder, rotate and delete",
    description: "Move pages into a new order, turn sideways scans the right way up and delete pages you don't need. Nothing is uploaded.",
    howTo: ["Drop a PDF.", "Move, turn or delete pages with the buttons under each page.", "Save the PDF and download it."],
    details: [
      "Scanners and phone apps often save pages out of order or sideways. Here you see every page, so you can put them in order, turn them the right way up and drop blank or extra pages.",
      "Pages are copied as they are, so text stays selectable and nothing is redrawn. Turning a page changes how it is shown, without losing any quality.",
    ],
    faq: [
      { q: "Can I undo a change?", a: "Yes. Undo steps back one change at a time, and the original file is never changed." },
      { q: "Will turning a page lower its quality?", a: "No. The page is only marked to show turned. Nothing is redrawn or compressed." },
      PDF_PRIVACY_FAQ,
    ],
    next: ["split-pdf", "compress-pdf"],
  },
  {
    slug: "compress-pdf",
    name: "Compress PDF",
    short: "Shrink the pictures inside a PDF. Text stays sharp.",
    category: "optimize",
    icon: FileDown,
    status: "live",
    badge: "new",
    kind: "custom",
    accept: PDF,
    title: "Compress PDF online, free: smaller files, sharp text",
    description: "Make PDFs smaller for email and upload forms. Pictures are shrunk and text stays sharp and searchable. Nothing is uploaded.",
    howTo: ["Drop one or more PDFs.", "Pick how small: Smallest, Balanced or Light.", "Compress and download the smaller files."],
    details: [
      "Most of a large PDF is usually its pictures: scans, photos and screenshots. This tool makes those pictures smaller and saves them again, which often cuts the file to a fraction of its size.",
      "Text, fonts, links and drawings are copied as they are, so the words stay sharp and you can still select and search them. If a PDF has no large pictures, it is already about as small as it can get.",
    ],
    faq: [
      { q: "Why didn't my PDF get smaller?", a: "PDFs made of text and drawings are already small. This tool shrinks pictures, so it helps most with scans and PDFs full of photos." },
      { q: "Will my text still be searchable?", a: "Yes. Only pictures are changed. Text stays text, so you can still select, copy and search it." },
      { q: "Which level should I pick?", a: "Balanced suits email and upload forms. Pick Smallest if a site has a strict size limit, or Light if you plan to print." },
      PDF_PRIVACY_FAQ,
    ],
    next: ["merge-pdf", "pdf-to-jpg"],
  },
  {
    slug: "add-page-numbers",
    name: "Add page numbers",
    short: "Number the pages of a PDF, in the corner you pick.",
    category: "edit",
    icon: Hash,
    status: "live",
    badge: "new",
    kind: "custom",
    accept: PDF,
    title: "Add page numbers to a PDF online, free",
    description: "Number every page of a PDF. Pick the corner, the style and the first number, and leave out a cover page. Nothing is uploaded.",
    howTo: ["Drop a PDF.", "Pick where the numbers go and how they look.", "Add the numbers and download the PDF."],
    details: [
      "Page numbers make long documents easier to read, print and talk about: a reviewer can say \"see page 12\" and everyone finds it. Theses, reports and printed booklets often need them.",
      "Pick a corner, a style such as Page 3 of 10, and the first number. Leave out the first page if it is a cover. The preview shows the real result before you save, and turned pages get their numbers the right way up.",
    ],
    faq: [
      { q: "Can I start from a number other than 1?", a: "Yes. Type the first number in Start at, for example 5 if the file continues another one." },
      { q: "Can I leave the cover without a number?", a: "Yes. Turn on Leave out the first page. Numbering then starts on page 2." },
      PDF_PRIVACY_FAQ,
    ],
    next: ["watermark-pdf", "compress-pdf"],
  },
  {
    slug: "watermark-pdf",
    name: "Watermark PDF",
    short: "Stamp words like DRAFT or CONFIDENTIAL on every page.",
    category: "edit",
    icon: Stamp,
    status: "live",
    badge: "new",
    kind: "custom",
    accept: PDF,
    title: "Add a watermark to a PDF online, free",
    description: "Stamp text such as DRAFT or CONFIDENTIAL across every page of a PDF. Pick the layout, size, colour and opacity. Nothing is uploaded.",
    howTo: ["Drop a PDF.", "Type the watermark and pick how it looks.", "Add it and download the PDF."],
    details: [
      "A watermark tells readers what a document is, such as a draft, a sample or a confidential copy, and makes a shared copy harder to pass off as the final one.",
      "Pick a diagonal or straight line across the middle, or repeat the text over the whole page. Keep the opacity low so the page stays easy to read. The preview shows the real result on your first page.",
    ],
    faq: [
      { q: "Can someone remove the watermark?", a: "It is drawn on top of each page like the rest of the content, so it can't be switched off. A determined person with editing software could still remove it, so don't rely on it alone for security." },
      { q: "Can I use letters like Chinese or Arabic?", a: "Not yet. The watermark uses a built-in PDF font that covers Latin letters, numbers and common symbols." },
      PDF_PRIVACY_FAQ,
    ],
    next: ["add-page-numbers", "compress-pdf"],
  },
  {
    slug: "sign-pdf",
    name: "Sign PDF",
    short: "Draw or upload your signature and place it on a page.",
    category: "edit",
    icon: Signature,
    status: "live",
    badge: "new",
    kind: "custom",
    accept: PDF,
    title: "Sign a PDF online, free: draw or upload your signature",
    description: "Draw your signature with a mouse or finger, or upload a photo of it, then drag it into place on any page. Nothing is uploaded.",
    howTo: ["Drop the PDF you need to sign.", "Draw your signature, or upload a photo of it.", "Drag it into place, then sign and download."],
    details: [
      "Signing a PDF usually means printing, signing and scanning it again. Here you draw your signature once, place it on the right page and download the signed copy in a few seconds.",
      "A photo of your signature on white paper works too: the paper is made see-through, so only the ink lands on the page. Your signature and the document stay on your device.",
    ],
    faq: [
      { q: "Is this a legally binding signature?", a: "It adds a picture of your signature, like signing a printed copy. That is accepted for many everyday forms, but some contracts need a certified digital signature. Check with whoever asked you to sign." },
      { q: "Can I sign on a phone?", a: "Yes. Draw your signature with your finger, then drag it into place on the page." },
      PDF_PRIVACY_FAQ,
    ],
    next: ["protect-pdf", "compress-pdf"],
  },
  {
    slug: "protect-pdf",
    name: "Protect & unlock PDF",
    short: "Add a password to a PDF, or remove one you know.",
    category: "edit",
    icon: FileLock,
    status: "live",
    badge: "new",
    kind: "custom",
    accept: PDF,
    title: "Password protect or unlock a PDF online, free",
    description: "Lock a PDF with a password using AES-256, or remove a password you know. Your file and password never leave your device.",
    howTo: ["Drop a PDF.", "Type a new password to lock it, or its password to unlock it.", "Download the locked or unlocked PDF."],
    details: [
      "A password stops anyone without it from opening the PDF, which is useful before you email payslips, contracts or medical letters. The file is locked with AES-256, the strongest kind PDF readers support.",
      "Unlocking saves a copy without the password, so you don't have to type it every time or so another tool can work with the file. Some PDFs open freely but block printing or copying. Those can be unlocked without a password.",
    ],
    faq: [
      { q: "What if I forget the password?", a: "The file can't be opened without it, not even by PurpleTab. Keep the password somewhere safe, or keep an unlocked copy on your own device." },
      { q: "Can this crack a PDF password?", a: "No. To unlock a PDF that asks for a password, you need to know it. Files that only block printing or copying can be unlocked without one." },
      { q: "Is my password sent anywhere?", a: "No. The locking runs in your browser, so the file and the password stay on your device." },
    ],
    next: ["merge-pdf", "compress-pdf"],
  },
  {
    slug: "pdf-to-jpg",
    name: "PDF to JPG",
    short: "Turn PDF pages into JPG or PNG images.",
    category: "convert",
    icon: Images,
    status: "live",
    badge: "new",
    kind: "custom",
    accept: PDF,
    title: "Convert PDF to JPG or PNG online, free",
    description: "Save every page of a PDF, or just the ones you pick, as JPG or PNG images. Choose screen or print size. Nothing is uploaded.",
    howTo: ["Drop a PDF.", "Pick the pages, the format and the size.", "Convert and download the images."],
    details: [
      "Images are easier to post, paste into slides or send in a chat app than a PDF. Each page becomes one picture, named with its page number so they stay in order.",
      "Pick JPG for small files or PNG for sharp text and lines. Screen size suits phones and websites. Print size gives 300 pixels per inch, enough to print the page again.",
    ],
    faq: [
      { q: "Can I convert only some pages?", a: "Yes. Every page is picked at first. Click a page to leave it out." },
      { q: "How do I get all the images?", a: "One page downloads as an image. Several pages come in one ZIP file." },
      PDF_PRIVACY_FAQ,
    ],
    next: ["compress-image", "merge-pdf"],
  },

  // ---------- Text & code ----------
  {
    slug: "word-counter",
    name: "Word counter",
    short: "Count words, characters, sentences and reading time.",
    category: "text",
    icon: LetterText,
    status: "live",
    badge: "new",
    kind: "custom",
    title: "Word counter: count words and characters online, free",
    description: "Count words, characters, sentences and paragraphs as you type, with reading and speaking time. Your text stays in your browser.",
    howTo: ["Type or paste your text.", "Read the counts as you type.", "Check the most used words to spot repeats."],
    details: [
      "Essays, cover letters, product listings and social posts often have a word or character limit. The counts update as you type, so you can trim to the limit without guessing.",
      "Reading time assumes 238 words a minute and speaking time 140, which helps when you plan a talk or a video script. Words joined by a hyphen count as one, like in word processors, and languages written without spaces are counted properly too.",
    ],
    faq: [
      { q: "Do spaces count as characters?", a: "The Characters count includes spaces. Without spaces shows the count without them, which some forms ask for." },
      { q: "Is \"well-known\" one word or two?", a: "One, the same as in Word and Google Docs." },
      TEXT_PRIVACY_FAQ,
    ],
    next: ["case-converter", "password-generator"],
  },
  {
    slug: "case-converter",
    name: "Case converter",
    short: "Change text to UPPER, lower, Title, camelCase and more.",
    category: "text",
    icon: CaseSensitive,
    status: "live",
    badge: "new",
    kind: "custom",
    title: "Case converter: change text to upper, lower, title or camel case",
    description: "Change text to sentence case, Title Case, UPPER or lower case, or to code names like camelCase, snake_case and kebab-case. Free and private.",
    howTo: ["Type or paste your text.", "Pick the case you want.", "Copy the result."],
    details: [
      "Fix text typed with Caps Lock on, turn a heading into Title Case, or make a sentence out of shouting. Each line is changed on its own, so lists keep their lines.",
      "For code, names like userId, user_id and user-id convert into each other. Acronyms split properly, so XMLHttpRequest becomes xml-http-request.",
    ],
    faq: [
      { q: "Which words stay small in Title Case?", a: "Short words such as a, and, of, the and to stay lower case unless they start the line, as most style guides suggest." },
      { q: "What's the difference between camelCase and PascalCase?", a: "camelCase starts with a small letter (userName). PascalCase starts with a capital (UserName)." },
      TEXT_PRIVACY_FAQ,
    ],
    next: ["word-counter", "json-formatter"],
  },
  {
    slug: "password-generator",
    name: "Password generator",
    short: "Make strong random passwords on your device.",
    category: "text",
    icon: KeyRound,
    status: "live",
    badge: "new",
    kind: "custom",
    title: "Password generator: strong random passwords, free",
    description: "Make strong random passwords with your browser's secure random numbers. Pick the length and characters. Nothing is saved or sent.",
    howTo: ["Pick the length and the kinds of characters.", "Press New password until you like one.", "Copy it into your password manager."],
    details: [
      "A long random password is the best protection for an account, and a password manager remembers it for you. This one uses your browser's secure random numbers, the same kind banks' websites use.",
      "The strength bar shows how many guesses an attacker would need. At least one character of each kind you pick is always included, so the password fits sites that demand a number or a symbol.",
    ],
    faq: [
      { q: "Is it safe to make a password on a website?", a: "This one is made in your browser and never leaves it. It isn't saved, logged or sent anywhere." },
      { q: "How long should a password be?", a: "At least 16 characters for accounts that matter. Longer is better, since your password manager types it for you." },
    ],
    next: ["protect-pdf", "word-counter"],
  },
  {
    slug: "qr-code-generator",
    name: "QR code generator",
    short: "Make QR codes for links, text and Wi-Fi. PNG or SVG.",
    category: "text",
    icon: QrCode,
    status: "live",
    badge: "new",
    kind: "custom",
    title: "QR code generator: free, no sign-up, codes never expire",
    description: "Make QR codes for links, text and Wi-Fi logins. Pick colours and error correction, then download a PNG or SVG. Free, with no tracking links.",
    howTo: ["Type a link or text, or fill in your Wi-Fi details.", "Pick the colours and error correction.", "Download a PNG or SVG."],
    details: [
      "The code holds your link itself, not a short link through someone else's server. It never expires, nobody tracks who scans it, and it keeps working even if this site goes away.",
      "A Wi-Fi code lets guests join your network by pointing their phone camera at it, without typing the password. Print it and stick it by the door or on the fridge.",
      "For print, download the SVG. It stays sharp at any size. Dark code on a light background scans best, and the tool warns you when your colours are too close.",
    ],
    faq: [
      { q: "Do these QR codes expire?", a: "No. The link or text is stored in the code itself, so it works for as long as the link does. There is no subscription and no redirect." },
      { q: "What does error correction do?", a: "It adds spare data so the code still scans when part of it is dirty, scratched or covered. Higher levels make the code denser, so use Medium unless it will be printed somewhere rough." },
      { q: "Is my Wi-Fi password sent anywhere?", a: "No. The code is made in your browser, so the password never leaves your device." },
    ],
    next: ["password-generator", "image-to-base64"],
  },
  {
    slug: "json-formatter",
    name: "JSON formatter",
    short: "Format, check and minify JSON. Errors show the line.",
    category: "code",
    icon: FileJson,
    status: "live",
    badge: "new",
    kind: "custom",
    title: "JSON formatter and validator online, free",
    description: "Format, check and minify JSON. Mistakes show their line and column. Numbers and keys stay exactly as written. Nothing is uploaded.",
    howTo: ["Paste your JSON.", "Pick the layout: 2 spaces, 4 spaces, tabs or one line.", "Copy or download the result."],
    details: [
      "Formatting makes JSON from an API or a log readable, and one line makes it small for a config or a request. If the JSON has a mistake, such as a missing comma or single quotes, you see the line and column with a plain explanation.",
      "Many formatters change your data without saying so. Large numbers get rounded and repeated keys disappear. This one keeps every number and key exactly as written, and warns you about repeated keys.",
    ],
    faq: [
      { q: "Is my JSON sent to a server?", a: "No. It is checked and formatted in your browser, so API keys and private data stay on your device." },
      { q: "Why does it keep 1.0 instead of 1?", a: "So the output matches your input. Only spaces and line breaks change, plus the key order if you turn on sorting." },
    ],
    next: ["case-converter", "image-to-base64"],
  },

  // ---------- Edit ----------
  {
    slug: "rotate-image",
    name: "Rotate & flip",
    short: "Fix sideways photos, one by one or all at once.",
    category: "edit",
    icon: RotateCw,
    status: "live",
    kind: "image",
    accept: ALL_IMAGES,
    title: "Rotate and flip images online, free",
    description: "Rotate images by 90°, 180° or 270° and flip them, in bulk and in your browser.",
    howTo: ["Drop your images.", "Pick a rotation and flip.", "Download the fixed images."],
    details: [
      "Phones often save photos sideways and store the correct rotation as a hidden note in the file. Some apps read that note and some don't, so the same photo can look right on your phone and sideways on a website.",
      "PurpleTab turns the pixels themselves, so the photo looks right everywhere. Flipping mirrors the image, which is handy for selfies and scanned documents.",
    ],
    faq: [
      {
        q: "My photo shows sideways in some apps but not others. Why?",
        a: "Phones store rotation as hidden metadata that some apps ignore. PurpleTab bakes the rotation into the pixels, so it looks right everywhere.",
      },
      PRIVACY_FAQ,
    ],
    next: ["crop-image", "compress-image"],
  },
  {
    slug: "add-watermark",
    name: "Add watermark",
    short: "Text or logo, with position and opacity.",
    category: "edit",
    icon: Droplet,
    status: "live",
    kind: "image",
    accept: PHOTOS,
    title: "Add a watermark to photos online, free: text or logo",
    description: "Add a text or logo watermark to many photos at once. Choose the position, size, opacity or a repeating pattern. Free and private.",
    howTo: [
      "Drop the photos you want to protect.",
      "Type your text or choose a logo, then set the position, size and opacity.",
      "Download the watermarked photos one by one or as a ZIP.",
    ],
    details: [
      "A watermark shows who a photo belongs to. Photographers, shops and creators use one so their pictures aren't reused without credit, and so customers can find them again.",
      "A small mark in a corner keeps the photo clean. The repeating pattern covers the whole image, which is harder to crop out, for example on ID copies you send to a landlord or a bank.",
    ],
    faq: [
      { q: "Will the watermark be the same size on every photo?", a: "It scales with each photo's width, so it looks the same on small and large images." },
      { q: "Can I use my logo?", a: "Yes. Choose Logo and pick a PNG with a transparent background for the best result." },
      {
        q: "Should I watermark copies of my ID?",
        a: "It's a good idea. Use the repeating pattern with text like “Copy for rental application only”, so the copy can't be reused elsewhere.",
      },
      PRIVACY_FAQ,
    ],
    next: ["compress-image", "resize-image"],
  },
  {
    slug: "add-border",
    name: "Add border",
    short: "Padding, rounded corners and a background colour.",
    category: "edit",
    icon: Frame,
    status: "soon",
    kind: "image",
  },
  {
    slug: "photo-filters",
    name: "Photo filters",
    short: "Black and white, vivid, warm, vintage and more, on many photos at once.",
    category: "edit",
    icon: Wand,
    status: "live",
    badge: "new",
    kind: "image",
    accept: ALL_IMAGES,
    title: "Photo filters online: black and white, vintage, vivid, free",
    description: "Add filters to many photos at once: black and white, sepia, vivid, warm, faded and more. Fine-tune brightness and contrast. Free and private.",
    howTo: ["Drop your photos.", "Pick a look, then fine-tune it with the sliders.", "Download the filtered photos."],
    details: [
      "Filters give a set of photos the same mood, which makes a feed, an album or a product page look planned. Pick a look like Black & white or Vintage, then adjust brightness, contrast, saturation, warmth and dark corners.",
      "The same filter is applied to every photo you add, so a whole set matches. The preview shows your first photo, drawn with exactly the same maths as the download.",
    ],
    faq: [
      { q: "Can I filter many photos at once?", a: "Yes. Add as many as you like. Each one gets the same filter, and you can download them all as a zip." },
      { q: "Does a filter lower the quality?", a: "Photos are saved at high quality in their own format. A PNG stays a PNG." },
      PRIVACY_FAQ,
    ],
    next: ["compress-image", "add-watermark"],
  },
  {
    slug: "blur-image",
    name: "Blur & pixelate",
    short: "Hide faces, number plates or private details.",
    category: "edit",
    icon: EyeOff,
    status: "live",
    kind: "custom",
    accept: PHOTOS,
    title: "Blur or pixelate part of a photo online, free",
    description: "Hide faces, number plates, names and other private details. Draw boxes to blur or pixelate them. Free and private.",
    howTo: [
      "Drop a photo or screenshot.",
      "Drag boxes over what you want to hide, and choose blur or pixelate.",
      "Download the photo with those areas hidden.",
    ],
    details: [
      "Before you post a photo or share a screenshot, it often shows more than you meant to: a child's face, a car's number plate, an address, a phone number or a bank balance.",
      "Draw a box over each detail. Pixelate turns it into large blocks, and blur smears it. Use a high strength for anything sensitive, so the text can't be read back. The hidden areas are permanent in the saved file.",
    ],
    faq: [
      { q: "Can someone undo the blur?", a: "Not from the saved file: the original pixels are replaced. Use a high strength so nothing can be guessed." },
      { q: "Can I hide the whole image?", a: "Yes. Turn on Whole image, for example to make a blurred background." },
      PRIVACY_FAQ,
    ],
    next: ["compress-image", "add-watermark"],
  },
  {
    slug: "remove-metadata",
    name: "Remove metadata",
    short: "Strip camera, date and GPS location data.",
    category: "edit",
    icon: ShieldCheck,
    status: "live",
    badge: "new",
    kind: "image",
    accept: ["image/jpeg", "image/png", "image/webp"],
    title: "Remove EXIF and GPS data from photos, free",
    description: "See and remove hidden photo data such as GPS location, camera and date before you share. Free and private.",
    howTo: [
      "Drop your photos. PurpleTab shows what hidden data each one has.",
      "Click Remove metadata.",
      "Download clean copies that are safe to share.",
    ],
    details: [
      "Photos carry hidden data called EXIF: the camera and phone model, the date and time, and often the exact GPS location where the photo was taken. Anyone who gets the original file can read it.",
      "Removing it before you sell something online, send a photo to a stranger or post a picture of your home keeps where you live private. PurpleTab shows what each photo contains first, then saves a clean copy.",
    ],
    faq: [
      {
        q: "What is removed?",
        a: "All EXIF, XMP and IPTC data: GPS location, camera and lens, date and time, software and comments. The image pixels are kept.",
      },
      {
        q: "Will my photo turn sideways?",
        a: "No. The rotation stored in the metadata is applied to the pixels before the metadata is removed.",
      },
      PRIVACY_FAQ,
    ],
    next: ["compress-image", "resize-image"],
  },
  {
    slug: "remove-background",
    name: "Remove background",
    short: "Clear plain backgrounds from logos, products and screenshots.",
    category: "edit",
    icon: Scissors,
    status: "live",
    badge: "new",
    kind: "custom",
    accept: PHOTOS,
    title: "Remove a plain background from an image, free: transparent PNG",
    description:
      "Make the background of logos, product photos and screenshots transparent. Works best on plain or single-colour backgrounds. Free and private.",
    howTo: [
      "Drop an image with a plain background, such as a logo on white or a product on a single colour.",
      "PurpleTab finds the background colour and removes it. Adjust the tolerance, or click any spot that's left.",
      "Download a PNG with a transparent background, or with a new colour.",
    ],
    details: [
      "This tool removes backgrounds by colour. It looks at the edges of the image to find the background colour, then clears every connected area of that colour. It works well for logos, signatures, icons, screenshots and product photos on white or green screens.",
      "It doesn't use AI, so it can't separate a person or a pet from a busy scene, and fine hair may need a lower tolerance. Because nothing is uploaded, it's safe for unreleased logos and private documents.",
    ],
    faq: [
      {
        q: "Why is some of my subject removed too?",
        a: "Parts of the subject are close to the background colour. Lower the tolerance, or turn off Remove this colour everywhere.",
      },
      { q: "Some background is left. What do I do?", a: "Click on it in the preview. Each click removes that area too, and Undo click brings it back." },
      { q: "Does it work on portraits?", a: "Only when the person is in front of a plain wall or a green screen. Busy backgrounds need an AI tool." },
      PRIVACY_FAQ,
    ],
    next: ["compress-image", "icon-refactor"],
  },

  // ---------- Create ----------
  {
    slug: "pixel-profile-maker",
    name: "Pixel Profile Maker",
    short: "Draw a pixel art profile picture, or start from a cute character.",
    category: "create",
    icon: Grid3x3,
    status: "live",
    badge: "new",
    kind: "custom",
    title: "Pixel Profile Maker: draw a pixel art profile picture, free",
    description:
      "Colour a pixel grid to make your own profile picture for Discord, Instagram or WhatsApp. Start from ten cute characters, then download a sharp PNG.",
    howTo: [
      "Start from a cute character, or clear the canvas to draw your own.",
      "Pick colours from the palette and click or drag on the grid. Turn on Mirror to draw both sides of a face at once.",
      "Download a sharp PNG at 512 or 1024 px, square or round.",
    ],
    details: [
      "Pixel art is drawn one square at a time on a small grid, the way old video game characters were. At 16 × 16 there are only 256 pixels, so even simple shapes read clearly as a profile picture, even when it's shown tiny next to a comment.",
      "The download is enlarged without smoothing, so every pixel stays a crisp square at any size. Your drawing is saved in this browser while you work, so you can close the tab and continue later.",
    ],
    faq: [
      { q: "Which size should I draw at?", a: "16 × 16 is quick and bold. 32 × 32 gives room for eyes, hair and small details." },
      { q: "Can I use the characters for my profile?", a: "Yes. They were drawn for PurpleTab and you may use and change them freely." },
      { q: "Which download size should I pick?", a: "512 px suits every profile picture. 1024 px is good for printing stickers." },
      { q: "Is my drawing saved?", a: "Yes, in this browser only. It isn't uploaded. Clearing the site's data removes it." },
    ],
    next: ["icon-refactor", "color-palette"],
  },
  {
    slug: "icon-refactor",
    name: "Icon Refactor",
    short: "App icons, favicons and tab icons from one image.",
    category: "create",
    icon: Shapes,
    status: "live",
    kind: "custom",
    title: "Icon Refactor: app icons, favicons and tab icons from one image",
    description:
      "Turn one image into icons for iOS and Android apps, favicons, tab bars, toolbars, notifications and avatars, with code snippets and a ZIP.",
    howTo: [
      "Upload one logo or image, ideally a square of 1024 px or an SVG.",
      "Choose where the icons will be used: iOS, Android, website favicon, tab bar and more.",
      "Adjust padding, colours and shape, then download a ZIP with every size and the code to use them.",
    ],
    details: [
      "Every platform wants icons in different sizes and shapes: iOS app icons need a solid background, Android has adaptive icons with a safe zone, browsers want a favicon.ico and a touch icon. Making them by hand takes an afternoon.",
      "Icon Refactor makes all of them from one image, checks that small sizes stay readable, and gives you the HTML, manifest and project folders to drop them into.",
    ],
    faq: [
      { q: "What image works best?", a: "A square SVG or PNG of at least 1024 px with some empty space around the logo." },
      { q: "Do I get a favicon.ico?", a: "Yes, with the 16, 32 and 48 px sizes inside, plus the HTML to add it to your site." },
      PRIVACY_FAQ,
    ],
    next: ["pixel-profile-maker", "remove-background"],
  },
  {
    slug: "image-splitter",
    name: "Image splitter",
    short: "Cut a photo into a grid of tiles for Instagram grids and carousels.",
    category: "create",
    icon: Grid2x2,
    status: "live",
    badge: "new",
    kind: "custom",
    accept: ALL_IMAGES,
    title: "Image splitter: cut a photo into a grid for Instagram, free",
    description: "Split one photo into 3, 4, 6 or 9 tiles for an Instagram grid or a seamless carousel. Tiles are numbered in posting order. Free and private.",
    howTo: ["Drop a photo.", "Pick a grid, like 3 across or 3 × 3.", "Download the tiles as a zip and post them in order."],
    details: [
      "A split photo turns a profile grid or a carousel into one big picture. 3 across makes a swipeable panorama, and 3 × 3 fills three rows of a profile.",
      "A profile shows the newest post first, so the last tile has to go up first. Pick Posting order and the tiles are numbered for you: post tile 1, then 2, and so on.",
      "Square tiles crops the edges a little so every tile is the same square, which suits most grids. Turn it off to keep the whole photo.",
    ],
    faq: [
      { q: "In which order do I post the tiles?", a: "Pick Posting order, then post the files from number 1 upwards. The picture then lines up on your profile." },
      { q: "Will the tiles lose quality?", a: "No. Each tile is cut straight from your photo at full size and saved in the same format." },
      PRIVACY_FAQ,
    ],
    next: ["social-media-sizes", "compress-image"],
  },
  {
    slug: "social-media-sizes",
    name: "Social media sizes",
    short: "Instagram, YouTube, X and LinkedIn sizes in one export.",
    category: "create",
    icon: LayoutGrid,
    status: "live",
    kind: "custom",
    accept: PHOTOS,
    title: "Resize an image for Instagram, YouTube, X, Facebook and LinkedIn, free",
    description:
      "Make every social media size from one image: Instagram posts and stories, YouTube thumbnails and banners, X, Facebook and LinkedIn. One ZIP, free and private.",
    howTo: [
      "Drop one image.",
      "Tick the sizes you need, and choose Fill (crop) or Fit (add a background).",
      "Download every size in one ZIP, or one by one.",
    ],
    details: [
      "Each network uses different shapes: a square or 4:5 Instagram post, a 9:16 story, a 16:9 YouTube thumbnail and very wide banners for X and LinkedIn. Uploading the wrong shape gets your picture cropped by the app, often through someone's head.",
      "Fill crops the image to each shape around the part you choose. Fit keeps the whole image and fills the empty space with a blurred copy or a colour, which suits logos and posters.",
    ],
    faq: [
      { q: "Are the sizes up to date?", a: "They follow each network's recommended upload sizes. Profile and banner images are shown smaller by the apps, so keep text away from the edges." },
      { q: "Which should I use, Fill or Fit?", a: "Fill for photos, so the shape is covered. Fit for logos, posters and text, so nothing is cut off." },
      PRIVACY_FAQ,
    ],
    next: ["compress-image", "add-watermark"],
  },
  {
    slug: "collage",
    name: "Collage",
    short: "Arrange photos in a grid with spacing and borders.",
    category: "create",
    icon: LayoutDashboard,
    status: "soon",
    kind: "image",
  },


  // ---------- For developers ----------
  {
    slug: "theme-builder",
    name: "Theme Builder",
    short: "Make your own ui.css: colours, text, shape, states and motion for the component library.",
    category: "code",
    icon: SwatchBook,
    status: "live",
    badge: "new",
    kind: "custom",
    title: "Theme Builder: one ui.css theme file for Laravel and Bootstrap components",
    description:
      "Pick your colours, font, corners, hover and focus states and motion in six short steps, with a live preview. Download one ui.css file, and every component in the PurpleTab library takes on your theme.",
    howTo: [
      "Start from what you have: plain Bootstrap, a Bootstrap template's CSS, your own CSS, or a ui.css you made before.",
      "Choose your colours (each gets shades from 50 to 950), text, shape and screen sizes, and how things react to hover, focus and taps. The preview shows a real page at phone, tablet and desktop width.",
      "Download ui.css, add one line after Bootstrap, and copy components from the library.",
    ],
    details: [
      "ui.css only adds --ui-* variables and ui- classes, so your existing Bootstrap pages don't change. Use the new components page by page.",
      "Every colour gets a full scale from 50 to 950, and the readability checks show which text is hard to read and fix it with a darker shade.",
      "The settings are saved inside the file. To change the theme later, open the same ui.css here, change what you need and replace the file. Your component code stays the same.",
    ],
    faq: [
      { q: "Do I need a theme to use the components?", a: "No. The default ui.css already works. Theme Builder makes a personalised version of the same file." },
      { q: "Will it change my existing pages?", a: "No. It only adds ui- classes and --ui-* variables. Bootstrap's own classes, like .btn and .card, stay as they are." },
      { q: "Which file do I load for my Bootstrap template?", a: "The template's main CSS file, the one your layout links to, for example public/assets/css/styles.css. It's read in your browser and never uploaded." },
      { q: "I made a theme in Theme Studio. Can I keep it?", a: "Yes. Your saved Theme Studio themes are listed under Your themes, and you can open your purpletab-theme.json file in Update my ui.css on the first step." },
      { q: "How do I change the theme later?", a: "On the first step, choose Update my ui.css and drop your file. Then change what you need and download it again." },
      { q: "Can I use my own font?", a: "Yes. Upload its .woff2, .woff, .ttf or .otf files in the Text step. They stay on your computer: ui.css loads them from a fonts folder next to it, and you can download both as one ZIP." },
      { q: "Can I add more colours than the built-in ones?", a: "Yes. In the Colour step, choose Add new colour and give it a name like accent. Up to 11 of your own colours each get a full 50 to 950 scale, buttons, badges, alerts, text colours and color=\"accent\" in Blade." },
      { q: "Where are my themes saved?", a: "In this browser only. They are never uploaded." },
    ],
    next: ["components", "icons"],
  },  {
    slug: "components",
    name: "Components",
    short: "64 components, charts, a data table and utility classes to copy for Laravel and Bootstrap. They follow your theme.",
    category: "code",
    icon: Blocks,
    status: "live",
    badge: "new",
    kind: "custom",
    title: "Components: 64 copy-paste UI components, charts and a data table for Laravel Blade and Bootstrap",
    description:
      "Buttons, forms, tables, menus, pop-ups, charts and more for Bootstrap, as Laravel Blade components or plain HTML. They all follow one theme file, ui.css, and don't change your existing pages.",
    howTo: [
      "Add ui.css to your page once (the default look needs no setup), or make your own in Theme Builder. Select menus, colour fields and charts also need ui.js, added once the same way.",
      "Pick a component and copy the Blade or HTML code for the example you want.",
      "For Blade, save the component's file once in resources/views/components/pt, then use it anywhere.",
    ],
    details: [
      "Every component uses its own ui- classes, so adding them to an existing Bootstrap project changes nothing that's already there. Move pages over one at a time.",
      "Each component has variants (solid, soft, outline, ghost), sizes, states and accessibility notes, and shows how it reads errors and old input from a Laravel form.",
    ],
    faq: [
      { q: "Do I need Theme Builder?", a: "No. The default ui.css already gives every component a clean look. Theme Builder makes a version with your colours, font and corners." },
      { q: "Does it work with Tailwind?", a: "No. The components are made for Bootstrap 5, with Laravel Blade or plain HTML." },
      { q: "How do the charts work?", a: "Your numbers go in an ordinary table (the Blade components write it from your arrays). ui.js draws it as a line, column or bar chart in your theme's colours, with tooltips and keyboard support. The table stays for screen readers, a Show as table button and pages without JavaScript." },
    ],
    next: ["theme-builder", "icons"],
  },

  {
    slug: "icons",
    name: "Icons",
    short: "1,500+ icons in six weights, to put in one small file of your own, and an icon maker.",
    category: "code",
    icon: Smile,
    status: "live",
    badge: "new",
    kind: "custom",
    title: "Icons: 1,500+ free Phosphor icons for HTML and Laravel Blade",
    description:
      "Search 1,500+ free Phosphor icons in six weights, then export the ones you need as one file. Call each by name in Blade or HTML. The icon maker makes app icons.",
    howTo: [
      "Search for an icon, or pick a category, and choose a weight: thin, light, regular, bold, fill or duotone. Everyday words work too: delete finds the bin, edit finds the pencil.",
      "Press Export icons. Choose the icons you need, or download all of them in one weight as ui-icons.min.svg.",
      "Save the file in your public folder and call an icon by its name. Size and colour can differ on each one.",
      "For an app icon or a feature icon, open it in the icon maker, pick a shape and colours, and download a PNG or SVG.",
    ],
    details: [
      "Every icon comes in six weights: thin, light, regular, bold, fill and duotone. Icons are SVG. There's no icon font and nothing to install.",
      "Names are Phosphor's own, like `floppy-disk`. The regular weight has no ending. The others end in the weight, like `floppy-disk-bold` and `floppy-disk-fill`. Pages that use the older Lucide names, like `trash-2`, still work.",
      "In Laravel, x-pt.icon draws any icon in your file by name. The buttons in the component library use the same file. Size and colour are settings, so there are no extra classes to learn.",
      "The icon maker puts an icon on a circle, rounded square or squircle, in a solid, soft or gradient colour, which can come from your Theme Builder theme. Icon Refactor then turns it into favicons and app icons in every size.",
    ],
    faq: [
      { q: "Can I use the icons in my own projects?", a: "Yes. Phosphor's icons are free under the MIT licence, for personal and commercial projects. Keeping the licence notice in your project's credits is enough." },
      { q: "Why isn't the icon the size I chose?", a: "With ui.css, icons are 1.25 times the text size unless you give them a size. Any number of pixels works." },
      { q: "Why doesn't my icon show?", a: "Check that its name is in your ui-icons.min.svg. The file also has to be on the same site as your pages. In plain HTML, your browser may keep the old file for a while, so reload without the cache after you replace it." },
      { q: "An example uses an icon name I can't find.", a: "Pages made before Phosphor used Lucide's names. Search for the old name and the page finds the icon." },
      PRIVACY_FAQ,
    ],
    next: ["icon-refactor", "theme-builder"],
  },  {
    slug: "color-palette",
    name: "Color palette",
    short: "Pull the main colours from an image with HEX and RGB codes.",
    category: "code",
    icon: Palette,
    status: "live",
    kind: "custom",
    accept: ALL_IMAGES,
    title: "Get a colour palette from an image, free: HEX, RGB and CSS",
    description: "Find the main colours in any photo or logo. Copy HEX, RGB and HSL codes, or export them for CSS, SCSS and JSON. Free and private.",
    howTo: [
      "Drop a photo, logo or screenshot.",
      "Choose how many colours you want.",
      "Copy a colour code, export the palette as code, or open it in Theme Builder.",
    ],
    details: [
      "A colour palette is the small set of colours that gives an image its look. Designers pull palettes from photos to match a brand, a website or a presentation to a picture they like.",
      "PurpleTab groups similar colours and sorts them by how much of the image they cover, so the first colour is the most common. Copy codes one by one, export the whole palette for CSS, SCSS or JSON, or send a colour to Theme Builder to build a full theme from it.",
    ],
    faq: [
      { q: "Why don't I see a small accent colour?", a: "Small areas get grouped with nearby colours. Choose more colours, for example 12, to bring them out." },
      { q: "Can I build a website theme from it?", a: "Yes. Click Use in Theme Builder on any colour to make it the brand colour of a new theme." },
      PRIVACY_FAQ,
    ],
    next: ["theme-builder", "icons"],
  },
  {
    slug: "contrast-checker",
    name: "Contrast checker",
    short: "Check text and background colours against WCAG AA and AAA.",
    category: "code",
    icon: Contrast,
    status: "live",
    badge: "new",
    kind: "custom",
    title: "Colour contrast checker: WCAG AA and AAA, with fixes",
    description: "Check if text is readable on its background. See the WCAG contrast ratio, AA and AAA results, and the closest colour that passes. Free.",
    howTo: ["Pick the text colour and the background colour.", "Read the ratio and the pass or fail for each check.", "If it fails, use the suggested colour that passes."],
    details: [
      "Low contrast makes text hard to read, for everyone in bright sunlight and even more for people with weak eyesight. The WCAG accessibility guidelines set a minimum ratio between the text colour and the background, and many laws and company rules refer to them.",
      "AA is the usual target: 4.5 to 1 for normal text, and 3 to 1 for large text, buttons, icons and input borders. AAA is stricter, at 7 to 1. When a check fails, the tool suggests the nearest colour that passes. It only changes the lightness, so your brand colour stays recognisable.",
    ],
    faq: [
      { q: "What counts as large text?", a: "Text of 24 pixels and up, or about 19 pixels and up in bold. Large text is easier to read, so it needs only 3 to 1 for AA." },
      { q: "Why does 4.49 fail when it rounds to 4.5?", a: "WCAG treats 4.5 as a hard line, so the ratio is never rounded up. This tool cuts it to two decimals instead." },
      { q: "Does it work for dark mode?", a: "Yes. Contrast works the same both ways, so check your dark-mode colours as a separate pair." },
    ],
    next: ["theme-builder", "color-palette"],
  },
  {
    slug: "gradient-generator",
    name: "Gradient generator",
    short: "Make linear, radial and conic CSS gradients and copy the code.",
    category: "code",
    icon: Blend,
    status: "live",
    badge: "new",
    kind: "custom",
    title: "CSS gradient generator: linear, radial and conic, free",
    description: "Make CSS gradients with up to 8 colours. Linear, radial or conic, with smooth OKLab blending so colours don't go grey. Copy the CSS.",
    howTo: ["Pick linear, radial or conic, or start from a preset.", "Set the colours, their positions and the angle.", "Copy the CSS into your stylesheet."],
    details: [
      "A gradient blends colours across a background. Linear gradients run in a straight line, radial ones spread out from the middle, and conic ones sweep round a point like a colour wheel.",
      "Blending two bright colours the usual way can leave a dull grey band in the middle. The smooth blend mixes in OKLab, a colour space built to match how eyes see, so the middle stays bright. The CSS includes a plain line first, for older browsers.",
    ],
    faq: [
      { q: "Which browsers support the smooth blend?", a: "All current versions of Chrome, Edge, Safari and Firefox. Older browsers use the plain line that comes first in the CSS." },
      { q: "Can I use the gradient as a text colour?", a: "Yes. Use it as the background, then add background-clip: text and color: transparent to the text." },
    ],
    next: ["shadow-generator", "contrast-checker"],
  },
  {
    slug: "shadow-generator",
    name: "Shadow generator",
    short: "Build soft, layered CSS box shadows and copy the code.",
    category: "code",
    icon: SquareStack,
    status: "live",
    badge: "new",
    kind: "custom",
    title: "CSS box shadow generator: soft layered shadows, free",
    description: "Make natural CSS box shadows with up to 5 layers. Set the offset, blur, spread, colour and opacity, or start from a preset. Copy the CSS.",
    howTo: ["Start from a preset, or add your own layers.", "Set the offset, blur, spread and opacity of each layer.", "Copy the box-shadow CSS."],
    details: [
      "Real shadows have a sharp dark edge close to the object and a wide soft glow further out. One CSS shadow can't do both, so the presets stack two or three layers, which looks much more natural.",
      "Spread below zero makes a shadow smaller than its box, which keeps a large blur from spilling out at the sides. Turn on Inside the box for a pressed-in look on inputs and wells.",
    ],
    faq: [
      { q: "Do shadows slow a page down?", a: "Not in normal use. Very large blurs on many moving elements can, so keep the big layers for cards and pop-ups." },
      { q: "Why use a dark blue instead of black?", a: "Shadows in the real world pick up the colour around them. A deep navy at low opacity looks softer than pure black." },
    ],
    next: ["gradient-generator", "theme-builder"],
  },
  {
    slug: "svg-optimizer",
    name: "SVG optimizer",
    short: "Minify SVG files and clean up editor junk.",
    category: "code",
    icon: FileCode,
    status: "soon",
    kind: "image",
  },
  {
    slug: "image-to-base64",
    name: "Image to Base64",
    short: "Get a data URI, CSS background or HTML snippet.",
    category: "code",
    icon: Braces,
    status: "live",
    kind: "custom",
    title: "Image to Base64: data URI, CSS and HTML snippets",
    description: "Convert an image to a Base64 data URI and copy it as CSS, HTML or JSON. Free and in your browser.",
    howTo: ["Drop an image, ideally a small icon or logo.", "Pick the snippet you need: data URI, CSS, HTML, JSON or Markdown.", "Copy it into your code."],
    details: [
      "Base64 turns an image into plain text, so it can live inside HTML, CSS, JSON or an email template instead of a separate file. That saves a network request for tiny images such as icons.",
      "The text is about a third bigger than the original file, so Base64 is best for images under about 20 KB. For larger images a normal file loads faster.",
    ],
    faq: [
      { q: "Why is the Base64 text bigger than the file?", a: "Base64 uses 4 characters for every 3 bytes, so it's about 33% larger." },
      PRIVACY_FAQ,
    ],
    next: ["svg-to-png", "compress-image"],
  },
];

/** Tools shown on the site. */
export const TOOLS = ALL_TOOLS.filter((t) => t.status === "live");
export const LIVE_TOOLS = TOOLS;
/** Planned tools (roadmap). Not listed anywhere on the site until they are built. */
export const PLANNED_TOOLS = ALL_TOOLS.filter((t) => t.status === "soon");

export function getTool(slug: string): ToolDef | undefined {
  return TOOLS.find((t) => t.slug === slug);
}

export function toolsIn(category: Category): ToolDef[] {
  return TOOLS.filter((t) => t.category === category);
}

export function toolHref(t: ToolDef): string {
  return `/${t.slug}`;
}

export const BADGE_LABEL: Record<NonNullable<ToolDef["badge"]> | "soon", string> = {
  popular: "Popular",
  new: "New",
  soon: "Soon",
};
