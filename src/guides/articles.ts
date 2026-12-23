/**
 * The text of each guide. Only the guide pages use it, so it stays out of the scripts every page loads.
 * Every size and count was measured by running the tools on the test files described under "How this was tested".
 */
export interface Picture {
  src: string;
  /** The same picture for dark mode. */
  dark?: string;
  w: number;
  h: number;
  alt: string;
  cap?: string;
}
export type Block =
  | { p: string }
  | { list: string[] }
  | { note: string }
  | { table: { label: string; head: string[]; rows: string[][] } }
  | { steps: { h: string; p: string[]; picture?: Picture }[] }
  | { pictures: Picture[]; cap?: string }
  | { widget: "planner" | "print" };
export interface Part {
  id: string;
  h: string;
  blocks: Block[];
}
export interface Article {
  short: string[];
  button: { tool: string; text: string };
  parts: Part[];
  tested: string;
  next: [string, string];
}

export const ARTICLES: Record<string, Article> = {
  "pdf-upload-limit": {
    short: [
      "Open the file in Compress PDF and choose Balanced. A ten-page colour scan went from 12.0 MB to 1.5 MB that way, and its small print was still easy to read.",
      "Still over the limit? Take out pages nobody asked for. Use Smallest last, because it softens the letters.",
    ],
    button: { tool: "compress-pdf", text: "Open Compress PDF" },
    parts: [
      {
        id: "fit",
        h: "Will it fit?",
        blocks: [
          { p: "Set the limit on your form and the number of pages you have." },
          { widget: "planner" },
        ],
      },
      {
        id: "limits",
        h: "Find the real limit",
        blocks: [
          { p: "Read the number on the upload page itself. Help pages go out of date, and one website can have different limits for different forms." },
          {
            table: {
              label: "Some published limits",
              head: ["Where", "Limit", "What it covers"],
              rows: [
                ["[Gmail](https://support.google.com/mail/answer/6584?hl=en)", "25 MB", "All attachments together"],
                ["[Outlook.com](https://support.microsoft.com/en-us/outlook/sending-limits-in-outlook-com)", "25 MB", "Attached files"],
                ["[Canada immigration](https://ircc.canada.ca/english/helpcentre/answer.asp?qnum=1123)", "4 or 5 MB", "Each file. It depends on the account you use"],
              ],
            },
          },
          { p: "These were looked up in December 2026. To see the size of your own file, right-click it and choose Properties on Windows, or Get Info on a Mac." },
        ],
      },
      {
        id: "steps",
        h: "Make it smaller",
        blocks: [
          {
            steps: [
              { h: "See what kind of PDF it is", p: ["Open it and try to select one line of text. If you can’t, each page is a picture, and pictures shrink a lot. If you can, the pages are probably real text, and there is much less to save."] },
              { h: "Take out pages nobody asked for", p: ["Blank backs, notes and checklists count towards the limit too. Delete them in [Organise pages](/organize-pdf). Without three of its ten pages, the test scan is 8.4 MB instead of 12.0 MB, before anything is compressed."] },
              {
                h: "Compress it with Balanced",
                p: ["Drop the file into [Compress PDF](/compress-pdf) and choose Balanced. The new size is shown before you download anything."],
                picture: { src: "/guides/compress-done-light.webp", dark: "/guides/compress-done-dark.webp", w: 1050, h: 366, alt: "Compress PDF says Done, 88% smaller, 12.0 MB to 1.5 MB" },
              },
              { h: "Only then try Smallest", p: ["If the number is still too high, press Try another level and choose Smallest. The tool goes back to your original, so nothing is compressed twice."] },
            ],
          },
        ],
      },
      {
        id: "look",
        h: "What it does to small print",
        blocks: [
          { p: "This is the bottom of a certificate from the test scan, at the same place each time. The printed letters are about 2 mm tall." },
          { widget: "print" },
        ],
      },
      {
        id: "still",
        h: "Still too big",
        blocks: [
          {
            list: [
              "**The form takes several files.** Cut the PDF by topic with [Split PDF](/split-pdf), such as certificates in one file and letters in the other.",
              "**You still have the paper.** Scan it again in grey, at 200 dots per inch. That is enough for ordinary print.",
              "**Compressing hardly helped.** The file has no large pictures, so its size comes from fonts, drawings or the number of pages. Removing pages is what’s left.",
            ],
          },
        ],
      },
      {
        id: "refused",
        h: "Small enough, but refused",
        blocks: [
          { p: "A form can turn a file away for other reasons:" },
          {
            list: [
              "**It wants a picture.** Some forms take only JPG. Save the page with [PDF to JPG](/pdf-to-jpg).",
              "**The PDF has a password.** Make an open copy with [Protect & unlock PDF](/protect-pdf), if you know the password.",
              "**The file name is the problem.** Try a short name with only letters, numbers and hyphens.",
            ],
          },
        ],
      },
      {
        id: "before",
        h: "Before you send it",
        blocks: [{ list: ["Count the pages, and see that each one is the right way up.", "Zoom in on the smallest text, every stamp and every signature.", "Keep the original. A form may ask for a clearer copy later."] }],
      },
    ],
    tested:
      "The test file is ten A4 pages made for this guide, with forms, tables, letters and a certificate. They were saved as colour pictures at 300 dots per inch. Paper grain and a slight tilt were added to imitate a scanner. Each level ran on the same original in LocalTab’s Compress PDF on 23 December 2026. A real scan can come out larger or smaller.",
    next: ["phone-photos-to-pdf", "photos-for-online-forms"],
  },

  "photos-for-online-forms": {
    short: [
      "Crop the photo to the form’s shape, then resize it to the form’s pixels. Compress it last, and only if it’s still too big.",
      "A 926 KB portrait became an exact 600 × 750 picture of 136 KB with the first two steps alone.",
    ],
    button: { tool: "crop-image", text: "Open Crop image" },
    parts: [
      {
        id: "read",
        h: "Read what the form asks for",
        blocks: [
          { p: "Forms mix up to four different demands in one line of small print. Each one has its own fix." },
          {
            table: {
              label: "What a form asks for",
              head: ["The form says", "It means", "Use"],
              rows: [
                ["600 × 750 pixels", "An exact width and height, so the shape matters too", "[Crop image](/crop-image), then [Resize image](/resize-image)"],
                ["Under 200 KB", "The size of the file, not of the picture", "[Compress image](/compress-image)"],
                ["JPG only", "The kind of file. iPhone photos are often HEIC", "[Convert to JPG](/convert-to-jpg)"],
                ["35 × 45 mm", "A printed size. Look for a size in pixels nearby", "See below"],
              ],
            },
          },
          { p: "If a form gives only millimetres, 300 dots per inch is a common choice for print. At that setting, 35 × 45 mm is 413 × 531 pixels." },
        ],
      },
      {
        id: "passport",
        h: "Passport and visa photos are different",
        blocks: [
          { note: "Read the rules before you edit an official photo. The UK, for example, says a digital passport photo must be [unaltered by computer software](https://www.gov.uk/photos-for-passports)." },
          { p: "Most phone photos are already large enough for an official form as they are. If yours is refused, take a new one instead of repairing the old one." },
        ],
      },
      {
        id: "steps",
        h: "Prepare the photo",
        blocks: [
          {
            steps: [
              { h: "Start from the original", p: ["Use the photo from the camera, not a copy from a chat app. Chat apps often shrink pictures, and lost detail doesn’t come back."] },
              { h: "Change the file type if you have to", p: ["If the form wants JPG and the name ends in .heic or .png, run it through [Convert to JPG](/convert-to-jpg) first."] },
              { h: "Crop it to the right shape", p: ["Open [Crop image](/crop-image) and choose the shape that matches the form. The table below has the common ones. Under Keep this part, choose which side of the photo stays."] },
              { h: "Resize it to the exact pixels", p: ["In [Resize image](/resize-image), type both the width and the height, and leave Keep aspect ratio on. With the right shape, the result matches the form exactly."] },
              { h: "Compress it only if you need to", p: ["Look at the new file size. If it’s still over the limit, open [Compress image](/compress-image), turn on Use a target size and type the limit."] },
            ],
          },
        ],
      },
      {
        id: "shapes",
        h: "Which shape goes with which size",
        blocks: [
          {
            table: {
              label: "Sizes and their shapes",
              head: ["Size on the form", "Shape in Crop image"],
              rows: [
                ["600 × 600", "1:1"],
                ["600 × 750", "4:5"],
                ["600 × 800", "3:4"],
                ["400 × 600", "2:3"],
                ["1280 × 720", "16:9"],
              ],
            },
          },
          { p: "For any other size, divide the width by the height. 600 ÷ 750 is 0.8, and so is 4 ÷ 5." },
          { p: "Crop image has eight fixed shapes, and 35 × 45 mm isn’t one of them. Crop that one in your phone’s photo editor, then come back for the pixels." },
          { p: "Don’t turn off Keep aspect ratio to force a size. The numbers will be right, but faces come out stretched." },
        ],
      },
      {
        id: "measured",
        h: "What each step did",
        blocks: [
          {
            table: {
              label: "One portrait through each step",
              head: ["Step", "Pixels", "File size"],
              rows: [
                ["Original", "1920 × 1920", "926 KB"],
                ["Crop image, 4:5", "1536 × 1920", "901 KB"],
                ["Resize image, 600 × 750", "600 × 750", "136 KB"],
                ["Compress image, target 50 KB", "600 × 750", "50 KB"],
                ["Compress image, target 20 KB", "600 × 750", "20 KB"],
              ],
            },
          },
          { p: "Resizing did most of the work. At 50 KB the photo still looked clean. At 20 KB, small blocks showed in the plain background." },
        ],
      },
      {
        id: "target",
        h: "Why a target size isn’t enough",
        blocks: [
          { p: "Compress image lowers the quality until the file fits. It never changes the number of pixels." },
          {
            list: [
              "The same portrait, straight to a 200 KB target, came out at 196 KB. It was still 1920 × 1920, so a form that wants 600 × 750 would refuse it.",
              "With a 20 KB target it stopped at 49 KB, with a warning. A picture that large can’t get any smaller by quality alone.",
            ],
          },
          { p: "That’s why the order matters. Shape first, pixels second, file size last." },
        ],
      },
      {
        id: "many",
        h: "A whole folder of photos",
        blocks: [
          { p: "Each of these tools takes up to 50 photos at a time, and one download holds them all. The settings are the same for every photo." },
          { p: "That works well for resizing. For cropping, sort the photos first. Do the ones with the person in the middle together, then the ones where the person stands to one side." },
        ],
      },
      {
        id: "refused",
        h: "The right size, but refused",
        blocks: [
          {
            list: [
              "**The file type is wrong inside.** Renaming photo.heic to photo.jpg doesn’t change what it is. [What is this file?](/what-is-this-file) shows the real type.",
              "**The photo is too small.** Allow enlarging in Resize image reaches the number, but adds no detail. A new photo is better.",
              "**The form wants a file above a minimum.** You compressed too far. Go back to the resized copy.",
            ],
          },
        ],
      },
      {
        id: "before",
        h: "Before you upload it",
        blocks: [{ list: ["Open the finished file and look at the face at full size.", "Read its pixels and file size once more in Properties or Get Info.", "Keep the original photo. The next form will ask for something else."] }],
      },
    ],
    tested:
      "One portrait photo went through every step in LocalTab on 23 December 2026. The pixels and file sizes were read from the downloaded files. A photo with more detail, such as leaves or patterned clothes, needs more space at the same size.",
    next: ["phone-photos-to-pdf", "pdf-upload-limit"],
  },

  "phone-photos-to-pdf": {
    short: [
      "Drop the photos into Image to PDF, choose A4, no margin and Smaller file. Then cut the table away in Crop & resize PDF pages.",
      "Five photos of 9.6 MB together became one A4 PDF of 1.3 MB, and the text stayed easy to read.",
    ],
    button: { tool: "image-to-pdf", text: "Open Image to PDF" },
    parts: [
      {
        id: "scanner",
        h: "Still have the paper? Use your phone’s scanner",
        blocks: [
          { p: "A phone can scan as well as take photos. It finds the edges of the page and straightens it, which the tools here don’t do." },
          {
            list: [
              "**iPhone.** In the Notes app, open a note, tap the attachment button, then [Scan Documents](https://support.apple.com/en-us/108963).",
              "**Android.** The [Google Drive app](https://support.google.com/drive/answer/3145835) can scan straight to a PDF.",
            ],
          },
          { p: "The rest of this guide is for photos you already have, or papers you no longer hold." },
        ],
      },
      {
        id: "photo",
        h: "If you take the photos again",
        blocks: [
          {
            list: [
              "Lay the page flat, and hold the phone level above it. A page shot from an angle stays slanted.",
              "Stand so that your shadow falls away from the paper. Light from a window at the side works well.",
              "Let the page nearly fill the picture. The table around it is wasted space.",
              "Take one page per photo, in the order you want them.",
            ],
          },
        ],
      },
      {
        id: "steps",
        h: "Make the PDF",
        blocks: [
          {
            steps: [
              { h: "Add the photos in order", p: ["Drop them all into [Image to PDF](/image-to-pdf), up to 100 at a time. Use the arrows under a picture to move it. Sideways phone photos are turned for you."] },
              { h: "Choose A4, no margin and Smaller file", p: ["Set the page size to A4, or Letter in North America. Set Margin to None, so the page is as large as it can be. Create the PDF and download it."] },
              { h: "Cut away the table", p: ["Open the PDF in [Crop & resize PDF pages](/crop-pdf) and choose This page. Every photo is framed a little differently, so one box won’t suit them all. Drag the corners to the paper’s edge, go to the next page, and press Crop PDF at the end."] },
              { h: "Bring the pages back to A4", p: ["Cropped pages all have different sizes. Open the new file in the same tool, switch to Resize, and choose A4 with Scale to fit."] },
            ],
          },
          {
            pictures: [
              { src: "/guides/phone-1-photo.webp", w: 480, h: 640, alt: "A printed page on a wooden table, slightly tilted", cap: "The photo" },
              { src: "/guides/phone-2-crop.webp", w: 480, h: 679, alt: "The same page in the crop tool, with a box around the paper", cap: "The crop box" },
              { src: "/guides/phone-3-page.webp", w: 480, h: 679, alt: "The page filling an A4 sheet, with the table gone", cap: "The finished page" },
            ],
            cap: "The page lay slightly crooked, so a thin line of table is left at one edge. Crop a little inside the paper to lose that too.",
          },
        ],
      },
      {
        id: "sizes",
        h: "How big the file gets",
        blocks: [
          {
            table: {
              label: "Five photos at each step",
              head: ["File", "Size"],
              rows: [
                ["The five photos", "9.6 MB"],
                ["Image to PDF, Best quality", "11.3 MB"],
                ["Image to PDF, Smaller file", "1.3 MB"],
                ["After cropping and resizing", "1.3 MB"],
                ["Compress PDF, Balanced", "752 KB"],
                ["Compress PDF, Smallest", "308 KB"],
              ],
            },
          },
          { p: "Best quality made a file larger than the photos themselves. Keep it for pages you want to print large." },
          { p: "You only need [Compress PDF](/compress-pdf) when a form has a tight limit. Light couldn’t make this file any smaller, because Smaller file had already done that work. [Get a PDF under an upload limit](/guides/pdf-upload-limit) shows what each level does to small print." },
        ],
      },
      {
        id: "hidden",
        h: "Cropping hides, it doesn’t delete",
        blocks: [
          { p: "The part you cut off is still inside the PDF, and someone with the right program can bring it back. That’s also why cropping didn’t make the file smaller." },
          { note: "If the photo shows something private next to the page, such as a bank card or another letter, take the photo again." },
        ],
      },
      {
        id: "problems",
        h: "Common problems",
        blocks: [
          {
            list: [
              "**A page is sideways.** Turn it in [Organise pages](/organize-pdf), where you can also change the order.",
              "**The text is blurred.** No setting brings it back. Take that one photo again and make the PDF once more.",
              "**You can’t search or copy the text.** Each page is a picture. That’s fine for most forms.",
              "**One page is much darker.** Take it again near a window. Pages in the same light are easier to read on a screen.",
            ],
          },
        ],
      },
      {
        id: "before",
        h: "Before you hand it in",
        blocks: [{ list: ["Page through the whole file, and compare it with your pile of papers.", "See that all four corners show, if the form asks for the whole page.", "Give it a clear name, such as enrolment-form.pdf."] }],
      },
    ],
    tested:
      "The five photos were made for this guide by computer, so no real document is shown. Each is 3024 × 4032 pixels, like a photo from many phones, with a wooden table, uneven light and a slight tilt. They went through the real tools on 23 December 2026, and the sizes were read from the downloaded files. Photos of a patterned tablecloth or crumpled paper come out larger.",
    next: ["pdf-upload-limit", "photos-for-online-forms"],
  },

  "combine-monthly-excel-files": {
    short: [
      "Drop all the files into Combine Excel files, and see that every heading has the right place. Download one long sheet, then fix its dates in Clean up a sheet.",
      "Before you use the result, add up one column and compare it with your monthly totals. A missing file or a column in the wrong place shows up there at once.",
    ],
    button: { tool: "combine-excel", text: "Open Combine Excel files" },
    parts: [
      {
        id: "wrong",
        h: "What goes wrong with monthly files",
        blocks: [
          { p: "Twelve files are rarely twelve copies of the same table. The test files for this guide had these differences, and yours may too:" },
          {
            table: {
              label: "Differences between the twelve test files",
              head: ["Months", "What was different", "What it does to one big table"],
              rows: [
                ["January to April", "Nothing. This is the pattern", "Sets the headings"],
                ["May to August", "Invoice no, Customer name and Quantity, in another order", "Copying and pasting puts names under dates"],
                ["September to December", "A title above the headings. Client, Product and Total as names", "Total doesn’t match Amount"],
                ["May to December", "A total row at the bottom", "Every sale is counted twice"],
                ["October", "Dates saved as text", "They sort apart from the rest"],
                ["November and December", "An extra column, Paid by", "Empty for the first ten months"],
              ],
            },
          },
        ],
      },
      {
        id: "steps",
        h: "Join the files",
        blocks: [
          {
            steps: [
              { h: "Give the files names that sort", p: ["Use numbers, such as sales-2026-01 to sales-2026-12. With month names, April comes first. The file name also ends up in the sheet, so you can filter by it later."] },
              { h: "Drop them all in at once", p: ["Open [Combine Excel files](/combine-excel) and add up to 50 files. Each card shows its number of rows and which row has the headings. September’s were found on row 3, below the title."] },
              {
                h: "Look at the headings",
                p: [
                  "Client went under Customer and Product under Item without help. An orange edge marks each pair with different names, so look at those first.",
                  "Total stayed a column of its own, because a total isn’t always an amount. In the Amount row, choose Total for each of those four files. Leave this out, and the Amount column is short by four months of sales.",
                ],
                picture: { src: "/guides/excel-columns-light.webp", dark: "/guides/excel-columns-dark.webp", w: 1200, h: 751, alt: "Headings from January, May and September side by side. Total from September is in a row of its own", cap: "January, May and September, before Total is moved to Amount." },
              },
              { h: "Download one long sheet", p: ["Keep Add a file name column on, so you can see where each row came from. Keep Leave out total rows on too. It found all eight."] },
              { h: "Fix the dates", p: ["Open the new file in [Clean up a sheet](/clean-up-sheet). It found the 58 text dates from October and turned them into real ones. Dates like 03/10/2026 can be read two ways, so look at the order it chose.", "**Turn off Repeated rows before you download.** It starts switched on, and it can remove a sale that really happened. The next part shows how to find the real repeats."] },
            ],
          },
        ],
      },
      {
        id: "repeats",
        h: "Look at repeated rows yourself",
        blocks: [
          { p: "Two rows that look the same aren’t always a mistake. The test files had three pairs:" },
          {
            table: {
              label: "Three pairs of repeated rows",
              head: ["The pair", "A mistake?", "Found by"],
              rows: [
                ["One March invoice, typed twice", "Yes", "Both tools"],
                ["Two cash sales of the same pen on one day", "No, both happened", "Both tools"],
                ["One invoice in both the July and August files", "Yes", "Clean up a sheet, without the file name column"],
              ],
            },
          },
          {
            list: [
              "**Leave out repeated rows** compares rows inside one file. It would have removed the second cash sale, which was real. That’s why it starts switched off.",
              "**Clean up a sheet** lists them under Repeated rows. Open See all and note the row numbers, then turn the switch off. Delete the real mistakes yourself in Excel.",
              "**To find a row that’s in two files,** make one more copy with Add a file name column off. The file name makes two equal rows look different.",
            ],
          },
          { p: "An invoice number helps most here. With one in every row, two equal rows are nearly always a mistake." },
        ],
      },
      {
        id: "total",
        h: "Prove that nothing is missing",
        blocks: [
          { p: "Add up the monthly totals from the twelve files, then add up the Amount column in the new sheet. The two numbers should be the same before you remove any repeats." },
          {
            table: {
              label: "The same sum at each step",
              head: ["Sheet", "Rows", "Sum of Amount"],
              rows: [
                ["The twelve files, added up", "618", "106,009.90"],
                ["Joined, but Total not moved to Amount", "618", "68,664.40"],
                ["Joined, with Total in the right place", "618", "106,009.90"],
                ["Cleaned with Repeated rows left on", "616", "105,967.50"],
                ["After deleting the two real mistakes", "616", "105,902.10"],
              ],
            },
          },
          { p: "The last two lines have the same number of rows, but only the last one is right. The other lost a real sale and kept an invoice that was in two files. Counting rows alone isn’t enough." },
        ],
      },
      {
        id: "later",
        h: "When a file changes later",
        blocks: [
          { p: "Someone corrects March in May, and sends it again. Put the old and the new file in [Compare two sheets](/compare-sheets) to see which rows changed. Then join the twelve files again, instead of repairing the big sheet by hand." },
          { p: "If you do this every month and the headings never change, Excel can do it too. Power Query [reads a whole folder](https://support.microsoft.com/en-us/office/import-data-from-a-folder-with-multiple-files-power-query-94b8023c-2e66-4f6b-8c78-6a00041c90e4) and refreshes with one click. It needs the same headings in every file, and it takes longer to set up." },
        ],
      },
      {
        id: "before",
        h: "Before you share it",
        blocks: [{ list: ["Sort by date, and look at the first and last rows for a date in the wrong year.", "Filter the file name column, and see that all twelve files are there.", "Keep the monthly files. The new sheet holds results, not the formulas behind them."] }],
      },
    ],
    tested:
      "The twelve sales files were made up for this guide and saved with Microsoft Excel. They hold 616 real sales and two rows typed twice, so the right answer was known before the tools ran. On 23 December 2026 they went through LocalTab’s tools, and the finished files were opened in Excel to count the rows and add up the amounts.",
    next: ["pdf-upload-limit", "photos-for-online-forms"],
  },
};
