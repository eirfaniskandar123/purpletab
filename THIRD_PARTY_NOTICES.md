# Third-party notices

LocalTab ships with the following runtime dependencies. Each is used under its own licence.

| Package | Licence | Used for |
| --- | --- | --- |
| [next](https://github.com/vercel/next.js), [react](https://github.com/facebook/react), react-dom | MIT | Framework and UI |
| [@radix-ui/*](https://github.com/radix-ui/primitives) (navigation-menu, dialog, slot, switch, slider, label) | MIT | Accessible UI building blocks (mega menu, mobile menu, controls) |
| [class-variance-authority](https://github.com/joe-bell/cva) | Apache-2.0 | Component variants |
| [clsx](https://github.com/lukeed/clsx), [tailwind-merge](https://github.com/dcastil/tailwind-merge) | MIT | Class names |
| [lucide-react](https://github.com/lucide-icons/lucide) | ISC | The site's own interface icons |
| [@phosphor-icons/core](https://github.com/phosphor-icons/core) | MIT | The icons on the Icons page and in the component library (build time only: `scripts/gen-phosphor-library.mjs` copies them into `public/phosphor`) |
| [jszip](https://github.com/Stuk/jszip) | MIT or GPL-3.0-or-later (dual) | ZIP downloads. **Used under the MIT option.** |
| [upng-js](https://github.com/photopea/UPNG.js) + [pako](https://github.com/nodeca/pako) | MIT (pako: MIT and Zlib) | PNG compression with a colour palette |
| [culori](https://github.com/Evercoder/culori) | MIT | Colour maths (OKLCH, contrast) in Theme Builder and ui.css |
| [exifr](https://github.com/MikeKovarik/exifr) | MIT | Reading photo metadata in Remove metadata |
| [pdf-lib](https://github.com/Hopding/pdf-lib) | MIT | Creating and changing PDFs in Image to PDF and the PDF tools |
| [pdfjs-dist](https://github.com/mozilla/pdf.js) (Mozilla PDF.js) | Apache-2.0 | Drawing PDF pages for thumbnails, previews and PDF to JPG. Its worker file is loaded only on the PDF tools. Its standard fonts (Foxit, BSD-3-Clause; Liberation Sans, SIL Open Font License 1.1) and image decoders (OpenJPEG, BSD-2-Clause; JBIG2 from PDFium, BSD-3-Clause) are in `public/vendor/pdfjs`, each with its licence next to it |
| [@neslinesli93/qpdf-wasm](https://github.com/neslinesli93/qpdf-wasm), which bundles [qpdf](https://github.com/qpdf/qpdf) 12 | ISC (wrapper), **Apache-2.0** (qpdf) | Adding and removing PDF passwords in Protect & unlock PDF. Its WebAssembly file is loaded only on that page |
| [onnxruntime-web](https://github.com/microsoft/onnxruntime) | MIT | Running the AI in Remove background, Thumbnail maker, Text from a picture, Upscale image and Voice cleanup, in the browser. `scripts/copy-ai-files.mjs` copies its files into `public/ai/ort-<version>/`. They are loaded only when someone uses one of those tools' AI |
| [PP-OCRv5](https://github.com/PaddlePaddle/PaddleOCR) mobile text detector and Latin reader, as published in ONNX by [PaddlePaddle](https://huggingface.co/PaddlePaddle) | **Apache-2.0** | Finding and reading the words in Text from a picture. Used unmodified, in `public/ai/ppocr5-det-v1.onnx` and `public/ai/ppocr5-latin-v1.onnx`, with the licence next to them (`public/ai/LICENSE-ppocr.txt`). The reader's list of letters is in `src/lib/ai/letters.json` |
| [DPDFNet](https://github.com/ceva-ip/DPDFNet) (48 kHz) by Ceva | **Apache-2.0** | Taking the noise out in Voice cleanup. Used unmodified, in `public/ai/dpdfnet2-48k-v1.onnx`, with its licence next to it (`public/ai/LICENSE-dpdfnet.txt`). Its starting state is in `src/lib/ai/voice-state.json` |
| [Real-ESRGAN](https://github.com/xinntao/Real-ESRGAN) (realesr-general-x4v3) by Xintao Wang, as published in ONNX by [tinier-upscale-models](https://huggingface.co/jonathanst29/tinier-upscale-models) | **BSD-3-Clause** | Drawing the larger picture in Upscale image. Used unmodified, in `public/ai/realesr-general-x4v3-v1.onnx`, with its licence next to it (`public/ai/LICENSE-realesrgan.txt`) |
| [U²-Net](https://github.com/xuebinqin/U-2-Net) small model (u2netp), as published in ONNX by [rembg](https://github.com/danielgatis/rembg) (MIT) | **Apache-2.0** | Finding the subject of a photo in Remove background and Thumbnail maker. Used unmodified, in `public/ai/u2netp-v1.onnx`, with its licence next to it (`public/ai/LICENSE-u2netp.txt`) |
| [SlimSAM](https://github.com/czg1225/SlimSAM) (SlimSAM-77, a compressed [Segment Anything](https://github.com/facebookresearch/segment-anything) by Meta AI), as published in ONNX by [Xenova](https://huggingface.co/Xenova/slimsam-77-uniform) | **Apache-2.0** | Finding the thing you click on with Select in Remove background. Used unmodified, in `public/ai/slimsam-encoder-v1.onnx` and `public/ai/slimsam-decoder-v1.onnx`, with its licence next to them (`public/ai/LICENSE-slimsam.txt`). Loaded only when someone uses Select |
| [uqr](https://github.com/unjs/uqr) | MIT | Making QR codes in the QR code generator |
| [svgo](https://github.com/svg/svgo) | MIT | Making files smaller in SVG optimizer. Runs in a worker, loaded only on that page |
| [markdown-it](https://github.com/markdown-it/markdown-it) | MIT | Reading Markdown in the Markdown editor |
| [MathJax](https://github.com/mathjax/MathJax) and its New Computer Modern letter shapes | **Apache-2.0** | Drawing equations in the Equation editor. `scripts/copy-math-files.mjs` copies its files, unmodified, into `public/vendor/mathjax-<version>/` with the licence. Loaded only on that page |
| [MathLive](https://github.com/arnog/mathlive), with the [KaTeX](https://github.com/KaTeX/KaTeX) fonts | MIT | The box people type equations in. Its fonts are copied into `public/vendor/mathlive-<version>/` with the licence. Loaded only on that page |
| [gifenc](https://github.com/mattdesl/gifenc) | MIT | Making animated GIFs in the GIF maker |
| [heic-to](https://github.com/hoppergee/heic-to), which bundles [libheif](https://github.com/strukturag/libheif) and [libde265](https://github.com/strukturag/libde265) | **LGPL-3.0** | Opening iPhone (HEIC) photos in browsers that can't open them natively |
| [mediabunny](https://github.com/Vanilagy/mediabunny) | **MPL-2.0** | Reading and writing video and sound files in the media tools. Used unmodified and loaded only when someone opens a file there |
| [@mediabunny/mp3-encoder](https://github.com/Vanilagy/mediabunny/tree/main/packages/mp3-encoder), which bundles [LAME](https://lame.sourceforge.io) | MPL-2.0 (wrapper), **LGPL-2.0-or-later** (LAME) | Making MP3 files, which browsers can't do on their own |
| [@mediabunny/aac-encoder](https://github.com/Vanilagy/mediabunny/tree/main/packages/aac-encoder), which bundles [FFmpeg](https://ffmpeg.org)'s AAC encoder | MPL-2.0 (wrapper), **LGPL-2.1-or-later** (FFmpeg) | Making AAC sound in browsers that can't, such as Firefox |

**About the LGPL components.** heic-to, LAME and FFmpeg's AAC encoder are not linked into LocalTab's own code. Each is loaded as a separate, unmodified JavaScript file only when it's needed: when someone adds a HEIC photo, makes an MP3, or makes AAC sound in a browser that can't. So each can be replaced with another version. Their source code and licences are available from the links above. Mediabunny's source code is available from its link too, as the MPL-2.0 asks. The rest of LocalTab stays under the MIT License.

Fonts: [Onest](https://github.com/simpals/onest) and [JetBrains Mono](https://github.com/JetBrains/JetBrainsMono) (SIL Open Font License 1.1), self-hosted through `next/font`. Text on image also draws them into the pictures you download, which the licence allows.

Preview files in `public/vendor` (copied from npm by `npm run vendor`, each with its licence file next to it): [Bootstrap 5.3](https://github.com/twbs/bootstrap) CSS (MIT), [DataTables 2](https://datatables.net) and its Responsive extension's Bootstrap 5 CSS (MIT, for the previews on `/components/datatables`), and the Figtree, Nunito, Inter, Geist, DM Sans, Plus Jakarta Sans and IBM Plex Sans fonts (SIL Open Font License 1.1, via Fontsource). The icons in the component library and on the Icons page are from [Lucide](https://lucide.dev) (ISC); the Icons page's data is in `public/lucide`, with Lucide's licence next to it. The Icons page also has the [Phosphor](https://phosphoricons.com) icons (MIT), in `public/phosphor` with Phosphor's licence next to it. The ui.css files Theme Builder makes don't include Bootstrap; the page layout components load it from jsDelivr.

Third-party services loaded at runtime (not bundled): **Google AdSense** (advertising, under the [AdSense Terms](https://www.google.com/adsense/terms)) and **Cloudflare Web Analytics**. Both are disclosed in the Privacy Policy.

Build and test only (not shipped to users): TypeScript (Apache-2.0), Tailwind CSS (MIT), PostCSS (MIT), Sass (MIT), ESLint (MIT), Vitest (MIT), Playwright (Apache-2.0), and DataTables' and jQuery's JavaScript (MIT, for the DataTables browser tests).

The LocalTab logo, the sample logo (`public/samples/sample-logo.svg`) and the ten Pixel Profile Maker characters (`src/lib/pixel/templates.ts`) are original artwork for this project, covered by the project's MIT License. So are the sample pages of Text from a picture (`public/samples/notice.jpg`, `receipt.jpg`, `scan.jpg`), whose names, shops and numbers are made up.

Sample media made by others:

- `public/samples/turtle.jpg`: Hawksbill Turtle, from Wikimedia Commons, public domain. Made smaller.
- `public/samples/voice.m4a`: a clip from [FLEURS](https://huggingface.co/datasets/google/fleurs) by Google, [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Noise was added.

Names such as Apple, iPhone, iOS, Xcode, Android, Instagram, Facebook, X, YouTube, LinkedIn, TikTok, Pinterest, WhatsApp, Discord, Google Play, Tailwind CSS and Bootstrap are trademarks of their respective owners. They are used only to describe compatibility. LocalTab is not affiliated with or endorsed by them.
