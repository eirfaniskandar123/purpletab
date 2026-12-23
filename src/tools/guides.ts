/**
 * Longer guides shown under a tool: measured results, worked examples and limits.
 *
 * Only server components may import this file (ToolInfo does), so the text never ends up in a page's script.
 * Every number comes from running the tool on the file named beside it, or from the tool's own code. Measure again
 * when a tool's defaults change. File sizes are in KB of 1,024 bytes.
 */
export interface GuidePart {
  h: string;
  /** Paragraphs before the table, list or code. `[Merge PDF](/merge-pdf)` becomes a link. */
  p?: string[];
  table?: { head: string[]; rows: string[][]; /** Set the first column in the code font. */ mono?: boolean };
  list?: string[];
  code?: string;
  /** A closing line under the table, list or code. */
  after?: string;
}

/** The AI tools page: how to choose, what the tests showed, and where the AI fails. */
export const AI_GUIDE: GuidePart[] = [
  {
    h: "Which one do you need?",
    table: {
      head: ["You have", "Use", "Look out for"],
      rows: [
        ["A photo of a notice, a receipt or a book page", "[Text from a picture](/text-from-picture)", "Handwriting, and scripts other than Latin letters"],
        ["A picture that is too small to print or post", "[Upscale image](/upscale-image)", "Small faces and small letters, which it may redraw wrongly"],
        ["A recording with a fan or traffic in it", "[Voice cleanup](/voice-cleanup)", "Music and singing, which it treats as noise"],
        ["A photo of a product or a person to cut out", "[Remove background](/remove-background)", "Fine hair and see-through glass"],
      ],
    },
  },
  {
    h: "What the tests showed",
    p: ["Three of the four were measured on a four-core laptop before they were added here. The results show how far you can trust them."],
    list: [
      "**Reading text:** on clean printed pages, it got at most 1 letter in 1,000 wrong. On eight real receipt scans, 91% of the pieces of text were exactly right. A page took 3 to 9 seconds.",
      "**Enlarging:** a picture of half a megapixel took 31 to 45 seconds. Faces that were small in the picture came out with odd, dark eyes at full strength, so half of the plain enlargement is mixed in by default.",
      "**Cleaning a voice:** a minute of sound took about 14 seconds. It was tested on speech with added noise, not on music.",
    ],
    after: "The receipts are the useful warning. If 9 pieces in 100 need fixing, check every amount before you type it into your accounts.",
  },
  {
    h: "How AI can run without an upload",
    p: [
      "An AI is a file of numbers and a program that uses them. Large ones, like chat assistants, need a data centre. The ones here do a single job, so they are small enough for a browser to download and run.",
      "Your browser gets the AI from this site and keeps a copy. After that the picture or the recording goes from your disk to the browser tab and back. You can test this: open a tool, use it once, turn off your internet and use it again.",
      "The price is speed. A data centre would answer sooner, but it would need your file.",
    ],
  },
  {
    h: "When not to use AI",
    list: [
      "**The PDF already has text.** If you can select the words, [PDF to text](/pdf-to-text) copies them without a single reading mistake.",
      "**The logo sits on one flat colour.** The Plain background mode of Remove background works by colour and keeps the edges sharp.",
      "**The picture has to be evidence.** An enlarged picture holds detail the AI made up. Never use it to read a number plate or a serial number.",
      "**The photo is large enough.** For most web pages, [resizing](/resize-image) it down gives a better picture than any AI.",
    ],
  },
  {
    h: "If a tool is slow or stops",
    list: [
      "Close other heavy tabs. The AI needs memory, and phones have the least to spare.",
      "Start with a smaller picture or a shorter recording. [Trim video & audio](/trim-video) cuts a long one into parts.",
      "Plug in the laptop. Many slow down on battery to save power.",
      "Update your browser. Newer versions run this kind of work faster.",
    ],
  },
];

export const GUIDES: Record<string, GuidePart[]> = {
  "convert-to-webp": [
    {
      h: "How much smaller WebP is",
      p: ["Five test files, saved here at the default quality of 85%:"],
      table: {
        head: ["Test file", "Before", "WebP", "Change"],
        rows: [
          ["Tall buildings, JPG", "1,507 KB", "371 KB", "75% smaller"],
          ["Screenshot, PNG", "117 KB", "60 KB", "49% smaller"],
          ["Plate of food, JPG", "503 KB", "327 KB", "35% smaller"],
          ["Flower close-up, JPG", "1,265 KB", "1,004 KB", "21% smaller"],
          ["Portrait, JPG", "926 KB", "775 KB", "16% smaller"],
        ],
      },
      after: "A photo saved at very high quality has a lot of room to shrink. One that was already compressed for the web gives back much less.",
    },
    {
      h: "When to keep JPG or PNG",
      list: [
        "Upload forms for jobs, schools and government sites often take only JPG or PNG. Use [Convert to JPG](/convert-to-jpg) for those.",
        "Older desktop programs and some print shops can't open WebP.",
        "Keep your original as the master copy. WebP made here drops a little detail each time you save, so convert from the original every time.",
      ],
    },
    {
      h: "Use it on a web page",
      p: ["Name both files and the browser picks the first one it can show:"],
      code: `<picture>
  <source srcset="photo.webp" type="image/webp">
  <img src="photo.jpg" alt="What the photo shows" width="1200" height="800">
</picture>`,
      after: "The width and height hold the space while the picture loads, so the text below doesn't jump.",
    },
  ],

  "convert-to-png": [
    {
      h: "Expect a bigger file",
      p: ["PNG stores every pixel exactly. That suits flat colours, and it costs a lot of space for photos:"],
      table: {
        head: ["Test photo", "JPG", "PNG", "Change"],
        rows: [
          ["Plate of food", "503 KB", "5,575 KB", "11 times bigger"],
          ["Flower close-up", "1,265 KB", "6,138 KB", "5 times bigger"],
          ["Tall buildings", "1,507 KB", "4,140 KB", "3 times bigger"],
        ],
      },
      after: "Running the flower PNG through [Compress image](/compress-image) brought it from 6,138 KB to 1,751 KB. It does that with a 256-colour palette, so look closely at skies and skin before you use it.",
    },
    {
      h: "When it's worth the size",
      list: [
        "You will edit the picture several times. Each JPG save loses a little, and PNG saves don't.",
        "The picture is a screenshot, a diagram or a logo, where JPG leaves smudges round the letters.",
        "An app or a print service asks for PNG.",
        "You need to keep see-through areas from a WebP or SVG file.",
      ],
    },
    {
      h: "What converting can't fix",
      list: [
        "Blur and blocky marks in a JPG are copied exactly.",
        "A white background stays white. To make it see-through, use [Remove background](/remove-background).",
        "An animated GIF becomes a still picture of its first frame.",
      ],
    },
  ],

  "convert-to-jpg": [
    {
      h: "Photos shrink, screenshots don't",
      p: ["The same change of format, at the default quality of 90%, on two PNG files:"],
      table: {
        head: ["Test file", "PNG", "JPG", "Change"],
        rows: [
          ["Flower photo, 1920 × 1497", "6,138 KB", "1,327 KB", "78% smaller"],
          ["Screenshot, 1440 × 900", "117 KB", "121 KB", "3% bigger"],
        ],
      },
      after: "JPG is built for soft changes of colour, like skin and sky. Sharp letters on a flat background are the hard case, so keep screenshots as PNG unless a form insists on JPG.",
    },
    {
      h: "Pick the background first",
      p: [
        "A white logo with a see-through background disappears when the background is filled with white. Set the background to the colour of the page or slide where the picture will go.",
        "This can't be undone from the JPG. Keep the PNG, WebP or SVG you started from.",
      ],
    },
    {
      h: "Which quality to set",
      table: {
        head: ["Quality", "Use it for"],
        rows: [
          ["90% and up", "Printing, albums, and photos you will crop or edit later"],
          ["75 to 85%", "Web pages, listings and email"],
          ["Below 60%", "Strict size limits only. Look for blocks round edges and in skies"],
        ],
      },
      after: "For an exact limit such as 200 KB, use the target size in [Compress image](/compress-image). It finds the highest quality that fits.",
    },
  ],

  "rotate-image": [
    {
      h: "Which setting to pick",
      table: {
        head: ["What you see", "Setting"],
        rows: [
          ["The top of the photo points left", "90° right"],
          ["The top of the photo points right", "90° left"],
          ["The photo is upside down", "180°"],
          ["Words in a selfie read backwards", "Flip horizontally"],
          ["A reflection or a stencil needs its mirror image", "Flip vertically"],
        ],
      },
      after: "Turning by 180° and flipping vertically look alike on a landscape, but a flip also mirrors any words in the picture.",
    },
    {
      h: "Why the file can grow",
      p: [
        "The turned photo is saved again at 95% quality, so you won't see a loss. If the original was packed more tightly than that, the new file is bigger.",
        "In a test, a 1,265 KB flower photo became 1,703 KB after a quarter turn. A 503 KB photo of food became 694 KB after a half turn. Run the result through [Compress image](/compress-image) if size matters.",
      ],
    },
    {
      h: "Turning a batch",
      p: [
        "Every photo you add gets the same turn. Sort them first, and do the photos that lean left and the ones that lean right as two batches.",
        "For a scanned document, stay with the PDF. [Organise pages](/organize-pdf) turns single pages without saving the pictures again, so nothing is lost.",
      ],
    },
  ],

  "svg-to-png": [
    {
      h: "What each scale gives you",
      p: ["This site's own logo is a 32 × 32 SVG of 457 bytes. Exported here, it came out like this:"],
      table: {
        head: ["Scale", "Pixels", "PNG size"],
        rows: [
          ["1x", "32 × 32", "641 bytes"],
          ["2x", "64 × 64", "1.2 KB"],
          ["4x", "128 × 128", "2.7 KB"],
        ],
      },
      after: "The scale multiplies the size written in the SVG. If that size is tiny, as it is for most icons, switch to Exact width.",
    },
    {
      h: "How wide to make it",
      list: [
        "**For a web page**, use twice the width it is shown at. A logo shown 200 pixels wide needs a 400-pixel PNG to look sharp on phones.",
        "**For print**, multiply the width in inches by 300. A 2-inch logo needs 600 pixels.",
        "**For a full slide**, 1,920 pixels is enough for most projectors.",
      ],
    },
    {
      h: "If the PNG looks wrong",
      list: [
        "The letters changed: the SVG names a font your device doesn't have. Turn the text into outlines in your drawing app and export the SVG again.",
        "A picture is missing: the SVG links to a file somewhere else. Embed the picture in the SVG first.",
        "There is a lot of empty space: the drawing is smaller than its page. Trim the page in your drawing app, or [crop](/crop-image) the PNG.",
      ],
      after: "To make the SVG itself smaller, use the [SVG optimizer](/svg-optimizer).",
    },
  ],

  "photo-filters": [
    {
      h: "What each look changes",
      p: ["Every look is a fixed recipe, so you can get close to it by hand or build on it with the sliders."],
      table: {
        head: ["Look", "What it does"],
        rows: [
          ["Vivid", "Colours up by 35 and contrast up by 15"],
          ["Warm", "Adds orange, with slightly stronger colours"],
          ["Cool", "Shifts the photo towards blue"],
          ["Black & white", "Takes out the colour and changes nothing else"],
          ["Noir", "Black and white with 40 more contrast, a little darker"],
          ["Sepia", "Brown tones and nothing else, like an old print"],
          ["Faded", "Softer contrast and colours, with greyer shadows"],
          ["Vintage", "Brown tones, softer contrast and lifted shadows"],
        ],
      },
    },
    {
      h: "Getting a set to match",
      list: [
        "Preview the hardest photo first, such as the darkest one. A look that suits it will usually suit the rest.",
        "Fix brightness before colour. A dark photo turns muddy when you raise its colours.",
        "Go easy on Vivid for faces. Skin turns orange long before a landscape looks wrong.",
        "If a black and white photo looks grey, raise the contrast or pick Noir.",
      ],
    },
    {
      h: "What happens to the file",
      p: [
        "Photos are saved again at 92% quality in their own format. A 1,265 KB flower photo came out at 1,511 KB with Vivid and 1,183 KB with Black & white, because stronger colours take more space.",
        "The filter becomes part of the new file. Keep your original if you may want another look later.",
      ],
    },
  ],

  collage: [
    {
      h: "How large you can print it",
      p: ["The size of the collage depends on its shape. These print sizes are at 300 pixels per inch, the usual standard for photos:"],
      table: {
        head: ["Shape", "Pixels", "Prints sharp up to"],
        rows: [
          ["Square", "2000 × 2000", "17 × 17 cm"],
          ["4:5", "1600 × 2000", "13.5 × 17 cm"],
          ["3:2", "2400 × 1600", "20 × 13.5 cm"],
          ["9:16", "1125 × 2000", "Made for phone stories"],
        ],
      },
      after: "Four test photos of 4,201 KB in total became one square JPG of 1,341 KB.",
    },
    {
      h: "Choosing a layout",
      p: ["Each photo is cut from its middle to fill its space. A tall 1215 × 2000 photo loses 39% of its height in a square space, so match shapes where you can."],
      list: [
        "Tall photos suit 2 or 3 side by side.",
        "Wide photos suit the stacked layout, or the wide space above two small ones.",
        "One strong photo and a few details suit 1 big and 2 small, or 1 big and 3 small.",
        "The 3 × 3 grid suits photos of one kind, such as products on a plain background.",
      ],
    },
    {
      h: "If a face is cut off",
      p: ["Crop that photo yourself first. [Crop image](/crop-image) lets you keep the top, the bottom or a side. Then add the cropped photo to the collage, where it already fits its space."],
    },
  ],

  "remove-metadata": [
    {
      h: "What one photo gave away",
      p: ["A photo of tall buildings, downloaded from the web as a test, still carried all of this:"],
      list: ["The camera model, a Canon EOS 400D", "The date it was taken", "The camera settings", "The software used to edit it", "The author's name"],
      after: "A phone adds one thing that camera couldn't: the place, often close enough to find the house.",
    },
    {
      h: "Which apps already do this",
      p: [
        "Many social apps take this data out when they show your photo to others, though they may read it first. Email, cloud links and “send as a file” in a chat usually pass the original on with everything in it.",
        "Cleaning the photo yourself means you don't have to know which app does what.",
      ],
    },
    {
      h: "The size will change",
      p: ["The photo is saved again at 95% quality, which can go either way:"],
      table: {
        head: ["Test photo", "Before", "After"],
        rows: [
          ["Tall buildings", "1,507 KB", "797 KB"],
          ["Plate of food", "503 KB", "918 KB"],
        ],
      },
      after: "Keep the original for yourself, and share the copy that ends in “-clean”.",
    },
    {
      h: "What it can't hide",
      list: [
        "The file name, which may hold the date. Change it with [Batch rename](/batch-rename).",
        "A house number, a school badge or a number plate in the picture. Cover those with [Blur & pixelate](/blur-image).",
        "A view that people nearby would know.",
      ],
    },
  ],

  "image-to-base64": [
    {
      h: "How long the text gets",
      p: ["Base64 writes 4 letters for every 3 bytes, and the start of the data URI adds about 25 more."],
      table: {
        head: ["Image file", "Text in your code"],
        rows: [
          ["457 bytes (this site's logo)", "638 letters"],
          ["2 KB", "About 2,800 letters"],
          ["10 KB", "About 13,700 letters"],
          ["100 KB", "About 136,600 letters"],
        ],
      },
      after: "At 100 KB, the code round it becomes hard to read and slow to open in an editor. Link to the file instead.",
    },
    {
      h: "When to put it inline",
      list: [
        "A small icon that every page needs at once.",
        "A single HTML file that has to work on its own, such as a report you send to someone.",
        "A test or a config file that must hold its own image.",
      ],
    },
    {
      h: "When a file is better",
      list: [
        "A picture used on several pages. The browser keeps a file and reuses it, but it reads inline text again on every page.",
        "HTML email. Many mail apps, Gmail among them, don't show data URI images.",
        "A site whose security policy doesn't list `data:` under `img-src`. The image is blocked and leaves an empty space.",
      ],
    },
    {
      h: "Make it shorter first",
      p: ["Every byte you save counts for more here. Shrink a PNG with [Compress image](/compress-image), or clean an SVG with the [SVG optimizer](/svg-optimizer), before you convert it."],
    },
  ],

  "screenshot-mockups": [
    {
      h: "Which frame to use",
      table: {
        head: ["Frame", "Suits"],
        rows: [
          ["Browser", "Websites and web apps. The address bar tells people what they are looking at"],
          ["Phone", "App screens and mobile pages, taken on a phone or in a narrow window"],
          ["No frame", "Desktop apps, or a close-up of one part of a screen"],
        ],
      },
    },
    {
      h: "Before you take the screenshot",
      list: [
        "Make the window about 1,200 to 1,440 pixels wide. On a full-width monitor, the words end up too small to read in a post.",
        "Close other tabs, hide the bookmarks bar and use sample names in place of real customers.",
        "Set the page zoom to 110% or 125% if the text matters. Larger letters survive when the picture is shown small.",
        "Cover anything private with [Blur & pixelate](/blur-image) before you add the frame.",
      ],
    },
    {
      h: "Size of the finished picture",
      p: [
        "The background decides most of it. A 1440 × 900 screenshot of 117 KB became a 1670 × 1195 mockup of 854 KB on the Sunset blend, and 219 KB on the plain Mist colour.",
        "A see-through background came out at 220 KB. For a web page, [convert the PNG to WebP](/convert-to-webp).",
      ],
    },
  ],

  "blur-image": [
    {
      h: "How strong is strong enough",
      p: ["Both effects throw detail away, and the strength sets how much. The size of the blocks follows the longer side of the photo, so a setting looks the same on any picture."],
      table: {
        head: ["Strength", "Block size on a 1920-pixel photo", "Good for"],
        rows: [
          ["20", "46 pixels", "A background you want out of the way"],
          ["60, the default", "119 pixels", "Faces, names and number plates"],
          ["100", "192 pixels", "Bank details, passwords and codes"],
        ],
      },
      after: "Each block should be taller than the letters it hides. Small blocks over a number are risky, because someone can pixelate every possible number and compare.",
    },
    {
      h: "What people forget to cover",
      list: [
        "The same name further down, often in an email signature or a browser tab.",
        "Reflections in windows, mirrors, glasses and car doors.",
        "Bar codes and QR codes on tickets and parcels, which can be scanned from a photo.",
        "A face in the background, or on a photo hanging on the wall.",
      ],
    },
    {
      h: "What the saved copy holds",
      p: [
        "The covered pixels are replaced, so no hidden layer can be peeled off. The new file also leaves out the camera data and location of the original.",
        "For a PDF, use [Redact PDF](/redact-pdf). A dark box drawn in a PDF editor often leaves the words underneath, ready to copy.",
      ],
    },
  ],

  "resize-image": [
    {
      h: "What smaller sizes save",
      table: {
        head: ["Test photo", "Before", "After"],
        rows: [
          ["Tall buildings, set to 600 pixels wide", "1215 × 2000, 1,507 KB", "600 × 988, 152 KB"],
          ["Flower close-up, set to 50%", "1920 × 1497, 1,265 KB", "960 × 749, 366 KB"],
        ],
      },
      after: "Resizing saves more than compressing alone, so do it first. Compress afterwards if you still need a smaller file.",
    },
    {
      h: "Pixels for common prints",
      p: ["At 300 pixels per inch, a sharp print needs at least this many pixels:"],
      table: {
        head: ["Print", "Pixels"],
        rows: [
          ["Passport photo, 35 × 45 mm", "413 × 531"],
          ["10 × 15 cm", "1181 × 1772"],
          ["A5", "1748 × 2480"],
          ["A4", "2480 × 3508"],
        ],
      },
      after: "For any other size, multiply the centimetres by 118.",
    },
    {
      h: "Working out a size for a web page",
      p: [
        "Find the width the picture takes up on the page, then double it. A photo shown 600 pixels wide should be saved at 1,200, because most phone screens pack two or three pixels into each one.",
        "Set the width and leave the height empty. The tool works out the height, so nothing is stretched.",
      ],
    },
    {
      h: "Making a picture bigger",
      p: ["With a size in pixels, enlarging is off until you turn on Allow enlarging, because spreading out the same pixels looks soft. A percentage over 100 always enlarges. For a small photo that has to be larger, try [Upscale image](/upscale-image), which redraws the edges."],
    },
  ],

  "text-on-image": [
    {
      h: "Which style stays readable",
      table: {
        head: ["Style", "Works on"],
        rows: [
          ["Outline", "Any photo. The usual look for memes"],
          ["Shadow", "Calm areas such as sky, walls and water"],
          ["Box", "Busy photos, and captions of a full sentence"],
          ["Plain", "Flat colours only"],
        ],
      },
      after: "To check it, zoom out until the picture is as small as it will be on a phone. If you have to look twice, make the letters bigger or use fewer words.",
    },
    {
      h: "Where to put the words",
      list: [
        "Keep them off faces, and away from the outer edge, where apps crop a picture for their previews.",
        "For stories and short videos, buttons cover the top and bottom. Check yours with [Safe zones](/safe-zones).",
        "Put the text where people already look, usually beside the subject, and leave the empty side empty.",
        "Break a long line yourself at a natural pause. Two short lines read faster than one that wraps in a bad place.",
      ],
    },
    {
      h: "Good to know before saving",
      p: [
        "The words become part of the picture and can't be edited afterwards. Keep the original photo, so you can fix a typo.",
        "The picture is saved at high quality. A 503 KB photo with two lines of text came out at 739 KB, and [Compress image](/compress-image) can bring that down.",
      ],
    },
  ],

  "add-border": [
    {
      h: "How wide to make it",
      p: ["The width is a share of the photo's shorter side. On a 1920 × 1497 photo, the default of 5% adds 75 pixels to each side and gives 2070 × 1647."],
      table: {
        head: ["Width", "Looks like"],
        rows: [
          ["1 to 2%", "A thin line that separates a photo from a page of the same colour"],
          ["4 to 6%", "A classic print border"],
          ["10% and more", "A mounted photo on a gallery wall"],
        ],
      },
    },
    {
      h: "Square without cropping",
      p: [
        "Make it square fills the short sides instead of cutting the long ones. The same 1920 × 1497 photo became 2070 × 2070 with nothing lost.",
        "On a feed with a white background, a white border can't be seen, and the photo seems to float. Use light grey or black if you want people to see a frame.",
      ],
    },
    {
      h: "Borders for printing",
      list: [
        "Print shops trim a millimetre or two, so a thin border can come out uneven. Go for 5% or more.",
        "A border adds pixels round the photo, so the photo prints a little smaller on the same paper.",
        "For round corners, choose the paper's colour as the page background. The area outside the corners is see-through.",
      ],
      after: "The framed copy is saved at high quality. The test photo went from 1,265 KB to 1,450 KB.",
    },
  ],

  "crop-image": [
    {
      h: "How much of a photo you keep",
      p: ["Cameras usually take photos in the shape 3:2, and phones in 4:3. This is how much of a 3:2 photo is left after a crop:"],
      table: {
        head: ["Crop to", "You keep", "Used for"],
        rows: [
          ["16:9", "84%", "Video thumbnails, slides and wide banners"],
          ["1:1", "67%", "Product grids and profile pictures"],
          ["4:5", "53%", "Tall posts in a feed"],
          ["9:16", "38%", "Stories and short videos"],
        ],
      },
      after: "If the photo can't lose that much, pad it to a square with [Add border](/add-border) instead.",
    },
    {
      h: "Picking the part to keep",
      list: [
        "**People:** keep the top, so heads stay in the picture.",
        "**Products:** keep the centre, so every item sits in the same place in the grid.",
        "**Landscapes:** keep the bottom if the sky is empty, or the top if the sky is the point.",
      ],
      after: "One choice applies to every photo you add. Do the odd ones out as a separate batch.",
    },
    {
      h: "Round pictures get big",
      p: [
        "A circle needs see-through corners, and JPG can't store those. A 926 KB portrait cropped to a circle became a PNG of 6,141 KB. The square crop of the same photo was a JPG of 1,065 KB.",
        "Most sites cut profile pictures into a circle themselves, so a square is all they need. If you do need the circle, [resize](/resize-image) it to about 400 pixels.",
      ],
    },
  ],

  "compress-image": [
    {
      h: "Results on five test files",
      table: {
        head: ["Test file", "Before", "Recommended", "Strong"],
        rows: [
          ["Tall buildings, JPG", "1,507 KB", "397 KB", "272 KB"],
          ["Flower close-up, JPG", "1,265 KB", "1,032 KB", "699 KB"],
          ["Portrait, JPG", "926 KB", "802 KB", "397 KB"],
          ["Plate of food, JPG", "503 KB", "453 KB", "292 KB"],
          ["Screenshot, PNG", "117 KB", "49 KB", "44 KB"],
        ],
      },
      after: "At Light, four of the five came back unchanged, because a new copy would have been bigger. Only the tall buildings shrank, to 625 KB.",
    },
    {
      h: "Why one photo shrinks and another doesn't",
      p: [
        "A photo straight from a camera is saved at very high quality, so a lot can go before you notice. A photo from a website or a chat app was already compressed once.",
        "Fine texture matters too. Petals, grass and hair need more space than a plain wall or the sky.",
      ],
    },
    {
      h: "Hitting an upload limit",
      p: [
        "Turn on Use a target size and type the limit. The tall buildings photo was asked to fit 200 KB and came out at 198 KB, still 1215 × 2000 pixels.",
        "If the result looks rough, the picture has too many pixels for that limit. [Resize it](/resize-image) to about 1,600 pixels wide, then try the same target again.",
      ],
    },
    {
      h: "Compress once",
      p: ["Each round of JPG or WebP compression removes a little more, and the losses add up. Keep the original, and start from it whenever you need another size."],
    },
  ],

  "gif-maker": [
    {
      h: "How big the GIF gets",
      p: ["Five photos made into one GIF, and three plain screenshots for comparison:"],
      table: {
        head: ["Pictures", "Size", "GIF"],
        rows: [
          ["5 photos, Small", "320 × 250", "257 KB"],
          ["5 photos, Medium", "480 × 374", "574 KB"],
          ["5 photos, Large", "720 × 561", "1,254 KB"],
          ["3 screenshots, Medium", "480 × 300", "43 KB"],
        ],
      },
      after: "At Medium, each photo cost about 8 times as much as a flat screenshot, because GIF stores rows of the same colour well and little else.",
    },
    {
      h: "How long to show each picture",
      table: {
        head: ["Seconds", "Feels like"],
        rows: [
          ["0.1 to 0.2", "Movement, for photos taken in a burst"],
          ["0.5, the default", "A quick slideshow"],
          ["1.5 to 2", "Steps with a few words on them"],
          ["3", "A screen people have to read"],
        ],
      },
      after: "Read the words aloud at a normal pace. If you can't finish, the picture needs longer.",
    },
    {
      h: "Making it look tidy",
      list: [
        "The first picture sets the shape. Put the one with the shape you want first.",
        "Fill crops the other pictures to that shape. Fit shows them whole, with a colour round them.",
        "Crop screenshots to the same area, so the page doesn't jump between steps.",
        "Turn off Loop for ever for a how-to, so it ends on the finished result.",
      ],
      after: "To start from a clip instead, use [Video to GIF](/video-to-gif).",
    },
  ],

  "merge-pdf": [
    {
      h: "What carries over",
      p: ["Checked with a three-page form that had a bookmark and a filled-in field, merged with a price list:"],
      table: {
        head: ["Part of the PDF", "After merging"],
        rows: [
          ["Text", "Kept. You can still select and search it"],
          ["Page size and rotation", "Kept for each page"],
          ["Answers typed into a form", "Still shown, but you can't edit them any more"],
          ["Bookmarks in the side panel", "Left out"],
        ],
      },
      after: "So fill in forms before you merge, and keep the originals of long reports with bookmarks.",
    },
    {
      h: "The best order for the job",
      list: [
        "Turn or remove pages first, in [Organise pages](/organize-pdf).",
        "Unlock any file that has a password.",
        "Merge the files.",
        "Add [page numbers](/add-page-numbers), so they run through the whole document.",
        "[Compress](/compress-pdf) last, once, if the file is too big to send.",
      ],
    },
    {
      h: "How big the result is",
      p: ["About the sum of its parts. A 50 KB price list and a 111 KB scan became one PDF of 158 KB. If the total is a surprise, one of the files is probably a scan full of large pictures."],
    },
    {
      h: "Signed documents",
      p: ["A certified digital signature covers the exact file it was made for. Merging makes a new file, so the signature no longer checks out. Send a document like that on its own, next to the merged one."],
    },
  ],

  "split-pdf": [
    {
      h: "How to write the pages",
      p: ["Under Pick pages, each part between commas becomes its own PDF:"],
      table: {
        mono: true,
        head: ["You type", "You get"],
        rows: [
          ["1-3, 5", "Two files: pages 1 to 3, and page 5"],
          ["8-", "One file, from page 8 to the end"],
          ["-4", "One file, with the first four pages"],
          ["1, 2, 3", "Three files of one page each"],
          ["2-6, 4-9", "Two files that both hold pages 4 to 6"],
        ],
      },
      after: "To take pages 1, 2 and 9 into one file, delete the rest in [Organise pages](/organize-pdf).",
    },
    {
      h: "Why the parts add up to more",
      p: ["Each part has to work on its own, so it carries its own copy of the fonts and logos it uses. A two-page price list of 50 KB split into two files of 93 KB together. For a scan there is almost no difference, since each page is its own picture."],
    },
    {
      h: "What the parts leave out",
      list: [
        "Bookmarks from the original.",
        "Form fields you can type in. Answers already filled in still show.",
        "Links that jump to a page in another part.",
      ],
    },
    {
      h: "Before you send a part",
      p: ["Open it and look at the page numbers printed on the pages. They still show the numbers of the full document, so tell the reader that “page 14” is the first page they have."],
    },
  ],

  "organize-pdf": [
    {
      h: "Common jobs",
      table: {
        head: ["Problem", "What to do"],
        rows: [
          ["The scanner added blank backs", "Delete every page that is empty"],
          ["The cover came out last", "Move it earlier until it is page 1"],
          ["One table is sideways", "Turn only that page"],
          ["Pages went in upside down", "Turn each one twice"],
          ["You need three pages from a long file", "Delete the others, or type the pages in [Split PDF](/split-pdf)"],
        ],
      },
    },
    {
      h: "What the new file leaves out",
      p: [
        "The pages are copied into a new PDF. In a test with a form, the words and the typed answer were still there, but the bookmark was gone and the answer could no longer be edited.",
        "If the file is a form, organise it after everyone has filled it in.",
      ],
    },
    {
      h: "Turned is not straightened",
      p: ["Pages turn in quarter steps. A page that went through the scanner a few degrees off stays tilted, so scan that one again. Laying the paper against the edge of the glass helps more than any later fix."],
    },
    {
      h: "Long documents",
      p: ["The tool shows the first 300 pages. For anything longer, split it into parts, put each part in order, then [merge](/merge-pdf) them."],
    },
  ],

  "sign-pdf": [
    {
      h: "Getting a clean signature",
      list: [
        "**By finger or pen:** turn your phone sideways, so you have room for your whole name.",
        "**By photo:** use a dark pen on plain white paper, in daylight, with no shadow from your hand.",
        "Sign a little larger than usual. Shrinking keeps lines crisp, and enlarging doesn't.",
        "With a mouse, sign slowly in one go. Clear it and try again as often as you like.",
      ],
    },
    {
      h: "Is a drawn signature enough?",
      table: {
        head: ["Document", "What is usually asked for"],
        rows: [
          ["School forms, quotes, delivery notes", "A drawn signature is normally fine"],
          ["Rental and work contracts", "Often fine. Ask the other side before you sign"],
          ["Property, wills and court papers", "Often ink, a witness or a certified digital signature"],
        ],
      },
      after: "Rules differ by country, and this isn't legal advice.",
    },
    {
      h: "Several pages or people",
      p: [
        "Each run places one signature on one page. For initials on every page, or a second person, open the signed copy again and add the next one.",
        "Put a date beside your name if the form has a line for it. Without one, people can't tell when you agreed.",
      ],
    },
    {
      h: "After you sign",
      p: ["Your signature is a picture on the page, so someone with an editor could copy it. Send the file only to people who need it, and lock it with [Protect & unlock PDF](/protect-pdf) if it goes by email."],
    },
  ],

  "watermark-pdf": [
    {
      h: "Which layout to use",
      table: {
        head: ["Layout", "Use it for"],
        rows: [
          ["Diagonal", "Drafts and samples. Easy to notice, and the page stays readable"],
          ["Straight", "Slides and wide tables, where a slope would cross more of the content"],
          ["Repeated", "Copies that shouldn't be passed on. Cropping one part off isn't enough"],
        ],
      },
    },
    {
      h: "Words that help",
      list: [
        "**Status:** DRAFT, SAMPLE or VOID.",
        "**Version:** Draft 3, 12 March. It stops people from commenting on an old copy.",
        "**Reader:** Copy for Aina, HR. A named copy is less likely to be forwarded.",
      ],
      after: "Short text prints larger, because the size is a share of the page. You can use up to 80 letters.",
    },
    {
      h: "Checking that it can be read",
      p: [
        "The default opacity is 20%. Test it on a page with small text, and go lower if the letters behind it are hard to read.",
        "Then print one page. Pale colours that look right on screen can vanish on a black and white printer, so grey or red is safer than yellow.",
      ],
    },
    {
      h: "Pages and size",
      p: ["Every page gets the mark, placed upright as you see the page, even if some pages are turned. The text adds almost nothing to the file. A 50 KB price list stayed at 49 KB, and form fields and bookmarks were kept."],
    },
  ],

  "add-page-numbers": [
    {
      h: "The four formats",
      p: ["This is how page 3 of a 12-page report looks in each one:"],
      table: {
        mono: true,
        head: ["Format", "Good for"],
        rows: [
          ["3", "Books, essays and most reports"],
          ["Page 3", "Letters and forms"],
          ["Page 3 of 12", "Contracts and faxes, where a missing page matters"],
          ["3 / 12", "Slides and handouts"],
        ],
      },
    },
    {
      h: "Covers and contents pages",
      p: [
        "Turn on Leave out the first page for a cover. Page 2 of the file then becomes number 1, and a 12-page report runs from 1 to 11.",
        "To leave out a cover and a contents page, use [Split PDF](/split-pdf) to cut them off. Number the rest, then [merge](/merge-pdf) the two parts.",
      ],
    },
    {
      h: "Carrying on from another file",
      p: ["Set the first number yourself when a report comes in parts. If part one ends on page 24, start part two at 25. The version with a total counts on from there too, so pick the plain number for work in parts."],
    },
    {
      h: "Before you add them",
      list: [
        "Put the pages in their final order first. The numbers are drawn on the page, so they don't change when you move it later.",
        "Look for numbers that are already there. The preview shows whether the two would overlap, and a different corner solves it.",
        "Wide and turned pages get the number where you expect it, upright and at the edge you picked.",
      ],
      after: "Form fields and bookmarks in the file are kept.",
    },
  ],

  "compress-pdf": [
    {
      h: "Results on three kinds of PDF",
      table: {
        head: ["Test file", "Before", "Smallest", "Balanced", "Light"],
        rows: [
          ["Three photos", "3,095 KB", "470 KB", "1,255 KB", "2,232 KB"],
          ["Scanned price list", "111 KB", "41 KB", "81 KB", "No change"],
          ["Price list made in software", "50 KB", "48 KB", "48 KB", "48 KB"],
        ],
      },
      after: "The last row is a file of text and lines. No level helps it much, because there are no large pictures to shrink.",
    },
    {
      h: "What each level does",
      p: ["Pictures are scaled so their longer side fits a limit. The last column shows what that means for a scan of a full A4 page."],
      table: {
        head: ["Level", "Longer side", "JPG quality", "On an A4 scan"],
        rows: [
          ["Smallest", "1,200 pixels", "55%", "103 dots per inch. Fine on screen, soft in print"],
          ["Balanced", "1,800 pixels", "70%", "154 dots per inch. Normal text prints clearly"],
          ["Light", "2,600 pixels", "82%", "222 dots per inch. Close to the original"],
        ],
      },
      after: "Check small print, stamps and signatures on a scan before you delete the original.",
    },
    {
      h: "What stays as it is",
      list: [
        "Text, fonts, links and drawings.",
        "Pictures under 16 KB, such as small logos.",
        "Pure black and white scans, like a fax. They are already packed tightly.",
        "Pictures in print colours (CMYK), because changing them could shift the colours.",
      ],
    },
    {
      h: "Still too big?",
      list: [
        "Remove pages the reader doesn't need, with [Organise pages](/organize-pdf).",
        "Send it in parts with [Split PDF](/split-pdf).",
        "Scan again at 150 or 200 dots per inch, in grey instead of colour.",
      ],
    },
  ],

  "image-to-pdf": [
    {
      h: "Smaller file or best quality",
      p: ["Three photos of 3,698 KB in total, made into a three-page PDF:"],
      table: {
        head: ["File size", "Pictures are limited to", "PDF"],
        rows: [
          ["Smaller file", "2,000 pixels, 80% quality", "2,233 KB"],
          ["Best quality", "5,000 pixels, 92% quality", "3,095 KB"],
        ],
      },
      after: "On a full A4 page, 2,000 pixels is about 171 dots per inch. That is clear enough to read and print a letter.",
    },
    {
      h: "Which page size",
      list: [
        "**A4 or Letter** for anything that will be printed or filed. Every page has the same size, whatever the photos look like.",
        "**Fit to image** for screenshots, posters and portfolios. There are no white edges, but a printer will scale each page.",
        "**Auto orientation** turns the page to match each picture, so wide receipts and tall forms can share one PDF.",
      ],
    },
    {
      h: "Photographing a document",
      list: [
        "Lay the page on a dark, flat surface near a window, and turn off the flash.",
        "Hold the phone level above the middle of the page, so the sides stay straight.",
        "If the table still shows, cut it away afterwards. [Crop & resize PDF pages](/crop-pdf) can crop each page on its own.",
        "Take one photo per page. Small print is hard to read when two pages share a picture.",
      ],
    },
    {
      h: "What the PDF can't do",
      p: ["The pages are pictures, so you can't search them or copy their words. To get the words out, use [Text from a picture](/text-from-picture). One PDF takes up to 100 pictures."],
    },
  ],

  "pdf-to-jpg": [
    {
      h: "What the three sizes give you",
      p: ["The pixels are for an A4 page. The file sizes are for a two-page price list, both pages together."],
      table: {
        head: ["Size", "Pixels per inch", "A4 page", "JPG", "PNG"],
        rows: [
          ["Screen", "96", "794 × 1123", "134 KB", "93 KB"],
          ["Standard", "150", "1240 × 1754", "229 KB", "220 KB"],
          ["Print", "300", "2480 × 3508", "453 KB", "615 KB"],
        ],
      },
      after: "At screen size, PNG was smaller than JPG, because the page is mostly white with sharp text. For pages full of photos, JPG wins at every size.",
    },
    {
      h: "Which one to pick",
      list: [
        "**A page in a chat:** Standard and JPG. Screen looks blurry once people zoom in.",
        "**A page in slides:** Standard and PNG, for clean letters.",
        "**A page to print again:** Print. Better still, print the PDF itself.",
        "**A small part of a page:** convert at Print size, then [crop](/crop-image) the picture.",
      ],
    },
    {
      h: "What a picture loses",
      p: [
        "The words in a picture can't be searched, copied or read out by a screen reader. Links stop working too. If you need the words, use [PDF to text](/pdf-to-text), and for tables use [PDF to Excel](/pdf-to-excel).",
        "When you post a page as a picture, write its main point beside it, so everyone can follow.",
      ],
    },
    {
      h: "Limits",
      p: ["One PDF at a time, and up to 300 pages of it. If the PDF asks for a password, [unlock it](/protect-pdf) first."],
    },
  ],

  "case-converter": [
    {
      h: "One name in every code style",
      p: ["Starting from `customer_first-name 2`, which mixes three styles:"],
      table: {
        mono: true,
        head: ["Result", "Where it's used"],
        rows: [
          ["customerFirstName2", "JavaScript and Java variables, JSON keys"],
          ["CustomerFirstName2", "Classes and React components"],
          ["customer_first_name_2", "Python, Ruby and SQL columns"],
          ["customer-first-name-2", "CSS classes and page addresses"],
          ["CUSTOMER_FIRST_NAME_2", "Constants and environment variables"],
          ["customer.first.name.2", "Settings files and translation keys"],
        ],
      },
    },
    {
      h: "Names with their own capitals",
      p: ["Title Case leaves words like iPhone alone. Sentence case can't tell a name from a word, so it lowers them:"],
      table: {
        head: ["Case", "new iPhone case for McDonald"],
        rows: [
          ["Title Case", "New iPhone Case for McDonald"],
          ["Sentence case", "New iphone case for mcdonald"],
          ["kebab-case", "new-i-phone-case-for-mc-donald"],
        ],
      },
      after: "After Sentence case, put the capitals back in names, places, months and the word I.",
    },
    {
      h: "Titles that end in a small word",
      p: [
        "Short words such as of, in and for stay small unless they start the line. So “the lord of the rings” becomes “The Lord of the Rings”.",
        "Most style guides also give the last word a capital. This tool doesn't, so check a title like “What Are You Waiting for” by eye.",
      ],
    },
    {
      h: "Lists and spreadsheets",
      p: ["Each line is changed on its own. You can copy a column of headings from a sheet, turn them all into snake_case and paste them back in the same order."],
    },
  ],

  "csv-to-json": [
    {
      h: "The same rows, three ways",
      p: ["Two rows of a customer list, with one price left empty:"],
      code: `id,name,postcode,price,paid
1,Aina O'Neil,05400,12.50,true
2,Ben,50450,,false`,
    },
    {
      h: "Objects with real values",
      p: ["Numbers and true/false lose their quotes, and the empty price becomes null:"],
      code: `[
{"id":1,"name":"Aina O'Neil","postcode":"05400","price":12.50,"paid":true},
{"id":2,"name":"Ben","postcode":50450,"price":null,"paid":false}
]`,
      after: "Look at the postcodes. The first keeps its quotes because it starts with a zero, and the second becomes a number. Code that expects one kind may break.",
    },
    {
      h: "Everything as text",
      p: ["Turn off “Numbers and true/false as values” when a column holds codes, phone numbers or postcodes:"],
      code: `[
{"id":"1","name":"Aina O'Neil","postcode":"05400","price":"12.50","paid":"true"},
{"id":"2","name":"Ben","postcode":"50450","price":"","paid":"false"}
]`,
      after: "Every value now has the same type in every row, and your code decides which columns are numbers.",
    },
    {
      h: "Objects or arrays",
      list: [
        "**Objects** repeat the column names in every row. They are easy to read, and most APIs expect them.",
        "**Arrays** give the names once, in the first row. The file is much smaller when a table has thousands of rows.",
        "Both keep numbers exactly as typed, so 12.50 doesn't turn into 12.5.",
      ],
      after: "Rename or remove columns first in [CSV Studio](/csv-studio). The headings become the keys, so short names without spaces are the easiest to use.",
    },
  ],

  "csv-to-sql": [
    {
      h: "What it writes",
      p: ["For a file with two customers, the PostgreSQL version looks like this:"],
      code: `CREATE TABLE "customers" (
  "id" INTEGER,
  "name" TEXT,
  "postcode" TEXT,
  "price" NUMERIC,
  "paid" BOOLEAN,
  "joined" DATE
);

INSERT INTO "customers" ("id", "name", "postcode", "price", "paid", "joined") VALUES
  (1, 'Aina O''Neil', '05400', 12.50, TRUE, '2026-01-31'),
  (2, 'Ben', '50450', NULL, FALSE, '2026-02-14');`,
      after: "The quote in O'Neil is doubled, the postcode keeps its zero, and the empty price is NULL.",
    },
    {
      h: "Types in each database",
      table: {
        head: ["Column holds", "PostgreSQL", "MySQL", "SQLite"],
        rows: [
          ["Whole numbers", "INTEGER", "INTEGER", "INTEGER"],
          ["Prices like 12.50", "NUMERIC", "DECIMAL(4, 2)", "REAL"],
          ["true or false", "BOOLEAN", "BOOLEAN", "INTEGER, as 1 or 0"],
          ["Dates like 2026-01-31", "DATE", "DATE", "TEXT"],
          ["Anything else", "TEXT", "VARCHAR(255) or TEXT", "TEXT"],
        ],
      },
      after: "One odd value turns a whole column into text. If a price column comes out as TEXT, look for a currency sign, a space or a word like “none”.",
    },
    {
      h: "Check these before you run it",
      list: [
        "Dates have to be written as 2026-01-31. A date like 31/01/2026 is treated as text.",
        "In MySQL, a price column is sized for the prices in your file. Make DECIMAL(4, 2) wider if larger amounts will come later.",
        "No primary key is added. Put `PRIMARY KEY` after the id column if you want one.",
        "Run the file inside a transaction, or on a test copy first, so a mistake is easy to undo.",
      ],
    },
  ],

  "json-formatter": [
    {
      h: "Common mistakes and what they mean",
      p: ["The tool names the line and column of the first mistake. These are its real messages:"],
      table: {
        mono: true,
        head: ["JSON with a mistake", "Message"],
        rows: [
          [`{'a': 1}`, `Expected a key in double quotes but found "'"`],
          [`{"a": 1,}`, "Remove the comma before }"],
          [`{"a": 1 "b": 2}`, `Expected , or } but found """. Is a comma missing?`],
          [`{a: 1}`, `Expected a key in double quotes but found "a"`],
          [`{"a": 01}`, "Numbers can't start with 0 or have a second dot"],
          [`{"a": undefined}`, `Expected a value but found "u"`],
        ],
      },
      after: "The mistake often sits right before the place that is named. A missing comma on line 7 is noticed when line 8 starts.",
    },
    {
      h: "JSON isn't quite JavaScript",
      p: ["Text copied from code often fails, because JSON is stricter:"],
      list: [
        "Keys and text need double quotes.",
        "Comments aren't allowed, although some settings files accept them.",
        "`undefined`, `NaN` and functions don't exist. Use `null` for an empty value.",
        "A list or an object can't end with a comma.",
      ],
    },
    {
      h: "Why large numbers matter",
      p: [
        "JavaScript can hold whole numbers exactly up to 9,007,199,254,740,991. Many formatters read your JSON with JavaScript, so a longer order or message number comes back with its last digits changed.",
        "This tool never turns numbers into JavaScript numbers, so they come out as they went in. If your own code reads such a number, ask for it as text.",
      ],
    },
    {
      h: "Next steps",
      list: [
        "To search a large file or turn it into a table, open it in [JSON Studio](/json-studio).",
        "To write types for it, use [JSON to TypeScript](/json-to-typescript).",
        "To see what changed between two responses, format both and use [Text compare](/text-compare).",
      ],
    },
  ],

  "zip-files": [
    {
      h: "What gets smaller and what doesn't",
      table: {
        head: ["Test files", "Before", "ZIP", "Saved"],
        rows: [
          ["A CSV with 5,000 orders", "169 KB", "41 KB", "75%"],
          ["A photo, a PDF and a screenshot", "1,432 KB", "1,430 KB", "Almost nothing"],
        ],
      },
      after: "Photos, videos, PDFs and Office files are already compressed inside. Zipping them is still useful for sending one attachment instead of twenty.",
    },
    {
      h: "When the ZIP is too big to email",
      list: [
        "Shrink the contents, not the ZIP. [Compress image](/compress-image) and [Compress PDF](/compress-pdf) can save far more.",
        "Make two or three smaller ZIPs and name them part 1, part 2 and part 3.",
        "Many mail services stop at about 25 MB, and an attachment grows by about a third on the way. Aim for 18 MB or less.",
      ],
    },
    {
      h: "A ZIP isn't private",
      p: ["Anyone who gets the ZIP can open it and read every file name. For payslips, medical letters or passwords, lock the ZIP with [Encrypt file](/encrypt-file) and give the password by phone."],
    },
    {
      h: "Before opening a ZIP from someone else",
      list: [
        "Read the list of names first. You can look without unpacking anything.",
        "Be careful with names that end in .exe, .js, .scr or .bat, above all when you expected a document.",
        "A name like invoice.pdf.exe is a program, whatever its icon shows. [What is this file?](/what-is-this-file) tells you the real type.",
      ],
    },
  ],

  "password-generator": [
    {
      h: "Length beats symbols",
      p: ["Strength is measured in bits. Each extra bit doubles the number of guesses an attacker needs."],
      table: {
        head: ["Length", "Digits only", "Letters and digits", "With symbols"],
        rows: [
          ["8", "27 bits", "48 bits", "52 bits"],
          ["12", "40 bits", "71 bits", "77 bits"],
          ["16", "53 bits", "95 bits", "103 bits"],
          ["20", "66 bits", "119 bits", "129 bits"],
        ],
      },
      after: "If a site refuses symbols, turn them off and add two or three letters. A 22-letter password without symbols is as strong as a 20-letter one with them.",
    },
    {
      h: "What that means in time",
      p: ["Suppose someone steals a site's password list and tries a trillion guesses each second. Trying every option for letters, digits and symbols would take:"],
      list: ["8 characters: less than an hour", "12 characters: about 6,000 years", "16 characters: hundreds of billions of years"],
      after: "These times are only for random passwords. A name with a year at the end is guessed almost at once, however long it is.",
    },
    {
      h: "When you have to type it",
      p: [
        "For a TV, a router or a guest network, turn on the option that leaves out look-alikes such as l, 1, O and 0. Turn symbols off too, and make it a little longer.",
        "To put a Wi-Fi password on the wall, make a code people can scan with the [QR code generator](/qr-code-generator).",
      ],
    },
    {
      h: "Good habits",
      list: [
        "Use a different password for every account. A leak at one shop then can't open your email.",
        "Protect your email first. Whoever controls it can reset the rest.",
        "Turn on two-step sign-in where you can. It helps even when a password leaks.",
        "Change a password after a leak or if you shared it. Changing it every month isn't needed.",
      ],
    },
  ],
};
