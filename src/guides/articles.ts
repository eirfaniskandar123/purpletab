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
    next: ["pdf-table-to-excel", "print-a-wide-sheet"],
  },

  "send-a-video": {
    short: [
      "Cut the video down to the part people need, then compress that part once. The size limit is shared out over every second, so a shorter video keeps a better picture.",
      "A 90-second clip had to shrink to 1280 × 720 to fit under 20 MB. Twenty seconds of the same clip fitted at its full 1920 × 1080.",
    ],
    button: { tool: "trim-video", text: "Open Trim video & audio" },
    parts: [
      {
        id: "limits",
        h: "How big may it be?",
        blocks: [
          {
            table: {
              label: "Limits for sending a video",
              head: ["Where", "Limit", "Good to know"],
              rows: [
                ["[WhatsApp](https://faq.whatsapp.com/453914586839706/)", "64 MB", "Up to 100 MB on a fast connection. As a document, up to 2 GB"],
                ["[Discord](https://support.discord.com/hc/en-us/articles/25444343291031-File-Attachments-FAQ)", "20 MB", "Without a paid plan"],
                ["[Gmail](https://support.google.com/mail/answer/6584?hl=en)", "25 MB", "A bigger file is sent as a Google Drive link instead"],
              ],
            },
          },
          { p: "These numbers are from December 2026. For email, aim for 14 MB. Sending adds about a third to a file, and the other person’s inbox has a limit too." },
          { p: "WhatsApp’s help page says that shared media is often compressed, so the picture may lose a little more on the way. If quality matters more than size, attach the video there as a document." },
        ],
      },
      {
        id: "cut",
        h: "Why cutting comes first",
        blocks: [
          { p: "This is the picture size that Compress video chose for the same clip, before and after cutting:" },
          {
            table: {
              label: "Picture size at three limits",
              head: ["Limit", "All 90 seconds", "20 seconds"],
              rows: [
                ["14 MB, for email", "960 × 540", "1920 × 1080"],
                ["20 MB, for Discord", "1280 × 720", "1920 × 1080"],
                ["64 MB, for WhatsApp", "1920 × 1080", "1920 × 1080"],
              ],
            },
          },
          { p: "At 64 MB the whole clip keeps its picture size, so there you can skip the cutting. The tighter the limit, the more a cut helps." },
        ],
      },
      {
        id: "steps",
        h: "Cut it, then compress it",
        blocks: [
          {
            steps: [
              { h: "Start from the original", p: ["Take the video from the phone or camera, not a copy that came through a chat. Every time a video is saved again, it loses a little."] },
              { h: "Mark the part you want", p: ["Open the video in [Trim video & audio](/trim-video). Drag the two ends of the strip, or type the times, such as 0:31 and 0:51."] },
              { h: "Choose Fast and trim", p: ["Fast copies the video without saving the picture again, so the only loss comes from the next step. If you won’t compress the video afterwards, choose Exact. The part about hidden seconds below says why."] },
              { h: "Look at the new size", p: ["Twenty seconds of the 185.7 MB test clip came to 43.1 MB. If yours is under the limit now, don’t send this Fast cut yet. Trim again with Exact, and send that file if it fits too. If it doesn’t, go on with the Fast cut."] },
              { h: "Compress it once", p: ["Open the cut video in [Compress video](/compress-video) and pick where it’s going, or type a size under Custom. Read the line that says how large the picture will be before you start."] },
            ],
          },
        ],
      },
      {
        id: "hidden",
        h: "Seconds that Fast leaves inside",
        blocks: [
          { p: "A Fast cut can only begin at certain frames. The test video was cut at 0:31, but the file still held one more second from before that mark. Most players skip it, and some don’t." },
          {
            table: {
              label: "What was left from before the cut",
              head: ["File", "Size", "Hidden frames"],
              rows: [
                ["Cut with Fast", "43.1 MB", "30, which is one second"],
                ["Cut with Exact", "61.9 MB", "None"],
                ["Cut with Fast, then compressed", "Under 20 MB", "None"],
              ],
            },
          },
          { note: "If something private happens right before your mark, don’t send a Fast cut as it is. Use Exact, or compress the file first." },
          { p: "Exact saves the picture again at high quality. That’s why its file can come out larger than the same part of the original." },
        ],
      },
      {
        id: "still",
        h: "If the picture is still too small or blurry",
        blocks: [
          {
            list: [
              "**Cut more.** Half the length leaves twice as much room for each second.",
              "**Send two parts.** Trim the video twice, and send the parts one after the other.",
              "**Choose a smaller picture yourself.** On a phone screen, a clean 720p often looks better than a blocky 1080p.",
              "**Send a link.** Put the original in the cloud storage you already use, and share a link to it. Nothing is lost that way.",
            ],
          },
          { p: "Remove the sound helps most with a long video and a tight limit. The test clip has 1.4 MB of sound in 90 seconds, which is a tenth of a 14 MB limit." },
        ],
      },
      {
        id: "before",
        h: "Before you send it",
        blocks: [{ list: ["Play the first and last seconds, with the sound on.", "Look at the parts with the most movement. That’s where blocks show first.", "Keep the original. A compressed video can’t be turned back."] }],
      },
    ],
    tested:
      "The test clip was made by computer to act like a phone video. It has constant movement and grain, and is 90 seconds long at 1920 × 1080 and 30 frames a second. It went through both tools in Chrome on 23 December 2026. A coloured bar showed only before the cut, which made the hidden second easy to find. A calm scene needs less space than this one.",
    next: ["remove-private-details", "photos-for-online-forms"],
  },

  "pdf-table-to-excel": {
    short: [
      "Open the PDF in PDF to Excel, look at the lines between the columns, and download the sheet. Then add up the amounts and compare them with the total printed in the PDF.",
      "Leave the subtotal rows out of that sum. In the test file, adding up the whole column gave three times the right answer.",
    ],
    button: { tool: "pdf-to-excel", text: "Open PDF to Excel" },
    parts: [
      {
        id: "copy",
        h: "Why copy and paste goes wrong",
        blocks: [
          { p: "A PDF stores where each word sits on the page. Most don’t store that there is a table. When you copy one, a program has to guess where a cell ends, and long names or empty cells push the rest out of line." },
          {
            list: [
              "**Codes lose their zeros.** Excel reads 00417 as the number 417.",
              "**Amounts arrive as text.** They look right, but SUM leaves them out without a warning.",
              "**Each page starts again.** Headings and page numbers end up between the rows.",
            ],
          },
        ],
      },
      {
        id: "steps",
        h: "Move the table",
        blocks: [
          {
            steps: [
              { h: "Drop in the PDF", p: ["Open [PDF to Excel](/pdf-to-excel) and add the file. Every table it finds gets a card with its page and number of rows. Untick the ones you don’t need."] },
              {
                h: "Look at the lines",
                p: ["Each blue line is where one column ends and the next begins. If words landed in the wrong column, drag the line and watch the sheet below change. A long word may cross a line and still be in the right place, so trust the sheet."],
                picture: { src: "/guides/pdf-table-light.webp", dark: "/guides/pdf-table-dark.webp", w: 1200, h: 793, alt: "A page of the order statement in PDF to Excel, with a blue line between each pair of columns" },
              },
              { h: "Keep both switches on", p: ["Join a table that runs over pages turned four pages into one table of 108 rows, without the repeated headings. Turn numbers into numbers made every amount a real number. Codes such as 00320 kept their zeros."] },
              { h: "Download it and check the total", p: ["The next part shows how. Do this before you change anything else."] },
              {
                h: "Fix the dates",
                p: [
                  "Dates arrive as text, because 08/04/2026 can mean April or August. Open the new file in [Clean up a sheet](/clean-up-sheet) and choose whether the day or the month comes first. All 103 test dates became real ones.",
                  "**Switch Repeated rows off there.** The test file has the same order twice on purpose, and both were real. Left on, the switch took one out, and 556.20 with it.",
                ],
              },
            ],
          },
        ],
      },
      {
        id: "total",
        h: "Check the total",
        blocks: [
          { p: "Most statements print a total at the end. It’s the best check you have, as long as you add up the right rows." },
          {
            table: {
              label: "The same column, added up in different ways",
              head: ["What was added up", "Sum of Amount"],
              rows: [
                ["The total printed in the PDF", "56,690.91"],
                ["The whole column", "170,072.73"],
                ["Only the rows with a code", "56,690.91"],
                ["Rows with a code, after Repeated rows removed one", "56,134.71"],
              ],
            },
          },
          { p: "The whole column counts each order three times. Once as itself, once in its subtotal, and once in the total for the year." },
          {
            list: [
              "Turn on Filter in Excel. In the list for Code, untick Blanks, so only real orders are left.",
              "Select the amounts and read Sum at the bottom of the window.",
              "If Excel shows Count but no Sum, the amounts are still text.",
            ],
          },
        ],
      },
      {
        id: "scan",
        h: "When the PDF is a scan",
        blocks: [
          { p: "PDF to Excel says so when the pages are pictures, and reads the words first. Tables appear page by page. You can download or copy once every page has been read." },
          { p: "The same statement was tested as a scan with some grain and a slight tilt:" },
          {
            table: {
              label: "What came out of the scan",
              head: ["Part of the table", "Result"],
              rows: [
                ["108 amounts", "All right, and the total matched"],
                ["103 codes", "All right"],
                ["Item names", "All right, but one slipped to a row of its own"],
                ["Four pages", "Page 4 became a second table, because its headings were split over two rows"],
              ],
            },
          },
          { p: "Rows that need a look are marked. In this test that was 50 of 110 rows, and the slipped name was among them. Nearly all the others were right, so a mark only means compare it with the PDF." },
          { p: "A blurrier copy of the same scan came out 935.90 short. Two codes had slipped to rows of their own, and the total showed it at once." },
        ],
      },
      {
        id: "problems",
        h: "When it doesn’t work",
        blocks: [
          {
            list: [
              "**No table is found.** It needs at least three rows. A table that is a picture between ordinary text isn’t found either.",
              "**Two columns came out as one.** Press Add a line and drag it into the gap.",
              "**The PDF asks for a password.** Make an open copy with [Protect & unlock PDF](/protect-pdf) first, if you know the password.",
              "**It’s handwritten.** Type it over. Reading only works on printed letters.",
            ],
          },
          { p: "If you can, ask the sender for the Excel file. A bank or shop often has a CSV download next to the PDF, and that needs no repair at all." },
        ],
      },
      {
        id: "before",
        h: "Before you use the numbers",
        blocks: [{ list: ["Compare the first and last row of each page with the PDF.", "Look for minus signs. Returns and refunds should still be below zero.", "Delete the subtotal rows, or keep them out of every sum."] }],
      },
    ],
    tested:
      "The order statement was made up for this guide, so every number was known before the test. It has 103 orders on four pages, three returns, four subtotals and a total. On 23 December 2026 it went through LocalTab’s tools as an ordinary PDF and as two scans. The new sheets were opened in Microsoft Excel or compared with the original cell by cell.",
    next: ["combine-monthly-excel-files", "print-a-wide-sheet"],
  },

  "print-a-wide-sheet": {
    short: [
      "Set the heading row to repeat in Excel, then open the file in Excel to PDF. Choose Fit all columns on one page and Landscape.",
      "A sheet of 21 columns went from nine loose pages to four that each hold every column, with letters of 8 points.",
    ],
    button: { tool: "excel-to-pdf", text: "Open Excel to PDF" },
    parts: [
      {
        id: "wrong",
        h: "What goes wrong",
        blocks: [
          { p: "Excel prints at full size unless you tell it something else. Columns that don’t fit move to other pages, away from the names they belong to." },
          {
            pictures: [
              { src: "/guides/print-nine.webp", w: 900, h: 1200, alt: "Nine upright pages. The columns are split over three pages side by side, and the last three are nearly empty", cap: "As the file is: nine pages" },
              { src: "/guides/print-four.webp", w: 900, h: 1200, alt: "Four sideways pages, each with every column", cap: "Fitted and turned: four pages" },
            ],
            cap: "Three of the nine pages hold nothing but the Notes column.",
          },
        ],
      },
      {
        id: "steps",
        h: "Make a PDF that prints well",
        blocks: [
          {
            steps: [
              { h: "Set the headings to repeat", p: ["In Excel, open Page Layout and choose [Print Titles](https://support.microsoft.com/en-us/office/repeat-specific-rows-or-columns-on-every-printed-page-0d6dac43-7ee7-4f34-8b08-ffcc8b022409). In the box Rows to repeat at top, type $1:$1 if your headings are in row 1. Save the file.", "Skip this, and only the first page has headings. The PDF tool follows the file, and can’t guess which row it is."] },
              { h: "Fit the columns", p: ["Drop the file into [Excel to PDF](/excel-to-pdf). Under Scaling it starts at As set in the file. Choose Fit all columns on one page instead."] },
              { h: "Turn the page", p: ["Set Orientation to Landscape. For a wide sheet, this makes the letters about one and a half times as tall."] },
              { h: "Read the percentage", p: ["Above the preview you see the number of pages and a percentage. Below about 70%, ordinary 11-point letters get hard to read on paper. The table below shows what you can change."] },
              { h: "Look through the preview, then download", p: ["Check that the last column is there on every page. Charts are left out, so print those from Excel."] },
              { h: "Take out what nobody needs", p: ["Delete pages in [Organise pages](/organize-pdf) if someone needs only part of the list. With headings on every page, the pages that are left still make sense."] },
            ],
          },
        ],
      },
      {
        id: "size",
        h: "How small the letters get",
        blocks: [
          { p: "The test sheet has 21 columns and 140 rows, in letters of 11 points." },
          {
            table: {
              label: "One sheet with different settings",
              head: ["Setting", "Pages", "Scale", "Letters"],
              rows: [
                ["As the file is, A4 portrait", "9", "100%", "11 pt"],
                ["Fit all columns, portrait", "2", "49%", "5.4 pt"],
                ["Fit all columns, landscape", "4", "74%", "8.1 pt"],
                ["The same, with Narrow margins", "4", "80%", "8.8 pt"],
                ["Fit all columns, A3 landscape", "3", "100%", "11 pt"],
                ["Fit sheet on one page, landscape", "1", "23%", "2.5 pt"],
              ],
            },
          },
          { p: "Fit sheet on one page sounds like the right choice, but it squeezes the rows as well. Use it for short tables only." },
        ],
      },
      {
        id: "small",
        h: "If it’s still too small",
        blocks: [
          {
            list: [
              "**Hide columns the reader doesn’t need.** Hidden columns are left out, and everything else gets larger.",
              "**Shorten one wide column.** A column of long notes takes the room of several short ones. Make the column narrower and turn on Wrap Text in Excel.",
              "**Print it on A3.** Many offices and copy shops can. The test sheet fitted at full size.",
              "**Send it, don’t print it.** On a screen people can zoom in, so 50% is less of a problem there.",
            ],
          },
        ],
      },
      {
        id: "missing",
        h: "A column is missing",
        blocks: [
          { p: "Someone may have set a print area in the file long ago. Only the cells inside it are printed, and new columns fall outside. In a test copy with an old print area, the last five columns were gone." },
          { p: "In Excel to PDF, turn off Use each sheet’s print area to get them back. To fix the file itself, choose Page Layout, Print Area, Clear Print Area in Excel." },
        ],
      },
      {
        id: "excel",
        h: "Doing it all in Excel",
        blocks: [
          { p: "Excel has the same setting. On the Page Layout tab, under Scale to Fit, set [Width to 1 page and Height to Automatic](https://support.microsoft.com/en-us/excel/scale-a-worksheet). It’s saved in the file, so the next print comes out right too." },
          { p: "The PDF tool helps when you don’t have Excel, or when a sheet came from someone else. You can compare settings there without changing the file." },
        ],
      },
      {
        id: "before",
        h: "Before you print the whole stack",
        blocks: [{ list: ["Print one page first, and hold it at reading distance.", "In the print window, choose Actual size. Fit can shrink the page a second time.", "Turn on page numbers, so a dropped stack can be put back in order."] }],
      },
    ],
    tested:
      "The stock list was made up for this guide and saved with Microsoft Excel. The heading row, paper and print area were then set in copies of the file. Each setting ran in LocalTab’s Excel to PDF on 23 December 2026. Page counts, letter sizes, rows and headings were read from the finished PDFs. Another font or wider columns give other numbers.",
    next: ["pdf-table-to-excel", "combine-monthly-excel-files"],
  },

  "remove-private-details": {
    short: [
      "Use the tool that fits the file: Remove personal details for a sheet, Redact PDF for a document, Blur & pixelate for a photo.",
      "Then read the result yourself. The tools find what follows a pattern. In the test sheet and the test letter, a nickname was left for a person to spot.",
    ],
    button: { tool: "remove-personal-details", text: "Open Remove personal details" },
    parts: [
      {
        id: "list",
        h: "Make a list first",
        blocks: [
          { p: "Write down who and what must not be in the file. You’ll use the list to search now, and to check at the end." },
          {
            list: [
              "Full names, surnames alone, initials and nicknames",
              "Email addresses, phone numbers and home addresses",
              "Bank, card, customer and ID numbers",
              "Faces, signatures, door numbers and number plates",
              "The name of the file itself",
            ],
          },
        ],
      },
      {
        id: "sheet",
        h: "A spreadsheet",
        blocks: [
          { p: "Hiding a column doesn’t protect it. Anyone can show it again, and a sheet can also hold notes, other tabs and the author’s name." },
          {
            steps: [
              { h: "Open it and read every column", p: ["[Remove personal details](/remove-personal-details) suggests what to do with each one. Hidden columns are listed too. In the test file, a hidden column with bank numbers showed up this way."] },
              { h: "Cover names in the remarks", p: ["Names from the name column are covered in the remarks for you. Kak Na, a nickname, wasn’t. Open the Comments view, read the rows and press each word that has to go."] },
              { h: "See who still stands out", p: ["Even without a name, an age and a town can point to one person. Three of the 20 people in the test could be found that way, and removing the date of birth solved it."] },
              { h: "Send one file, keep the other", p: ["If you swap names for codes, the key file says who is who. Never send the two together."] },
            ],
          },
          { p: "The new test file was then searched for 105 names, addresses and numbers. None was left. The second tab, the cell notes and the author’s name were gone too, because only the sheet you pick goes in." },
        ],
      },
      {
        id: "pdf",
        h: "A PDF or a letter",
        blocks: [
          { p: "Don’t draw black boxes in a PDF viewer or in Word. The text often stays underneath, and can be copied out. If the letter is a Word file, save it as a PDF first." },
          {
            steps: [
              { h: "Let it find the patterns", p: ["Open the file in [Redact PDF](/redact-pdf) and press Emails, Phone numbers, and Card and bank numbers. Phone numbers that don’t start with 0 or + can be missed, such as 9123 4567 or 9123-4567. Type those yourself."] },
              { h: "Search for the surname alone", p: ["The full name found two places in the test letter. The surname also found Ms Yusof and H.\u00a0Yusof. Search for the initial with the surname too, or the H stays behind. Do the same for nicknames and addresses."] },
              { h: "Draw boxes on pictures", p: ["Search can’t read a signature, a stamp or a scanned page. Drag a box over each one."] },
              { h: "Leave Remove hidden details too on", p: ["The title inside the test file was Refund for Hana Yusof. You don’t see it on the page, but it often shows in the window or tab."] },
            ],
          },
          {
            pictures: [
              { src: "/guides/redact-first.webp", w: 730, h: 595, alt: "A letter with the full name, card number, email and phone number covered. A surname, a nickname, an address and a signature are still readable", cap: "Full name and the three buttons only" },
              { src: "/guides/redact-second.webp", w: 730, h: 595, alt: "The same letter with those parts covered as well", cap: "After the other searches and one drawn box" },
            ],
            cap: "The letter and the people in it are made up.",
          },
          { p: "A page with boxes becomes a picture, so its words can’t be selected or searched any more. That’s what makes it safe." },
        ],
      },
      {
        id: "photo",
        h: "A photo",
        blocks: [
          { p: "A photo can give away two things: what it shows, and what’s stored inside it. Phones can save the place, the time and the phone model with each picture." },
          {
            pictures: [
              { src: "/guides/party-before.webp", w: 900, h: 600, alt: "A drawing of two people at a street party, with a door number and a number plate", cap: "Before. The file also held a location" },
              { src: "/guides/party-after.webp", w: 900, h: 600, alt: "The same drawing with both faces, the door number and the number plate pixelated", cap: "After. The location is gone too" },
            ],
          },
          {
            list: [
              "**Something in the picture has to go.** Drag boxes in [Blur & pixelate](/blur-image) over faces, plates and door numbers. The saved copy has no location either, so you’re done.",
              "**Only the hidden part has to go.** Use [Remove metadata](/remove-metadata). It lists what each photo holds before you remove it.",
            ],
          },
          { p: "Look at the background twice. A street sign, a school badge or a reflection in a window can say as much as a face." },
        ],
      },
      {
        id: "name",
        h: "The file name counts too",
        blocks: [
          { p: "The tools keep your file name and add a word to it. A file called refund-hana-yusof.pdf comes out as refund-hana-yusof-redacted.pdf. Rename it before you send it." },
          { p: "Look at the message around it as well. A name in the subject line undoes the work." },
        ],
      },
      {
        id: "check",
        h: "Check the finished file",
        blocks: [
          {
            list: [
              "Open the new file, not the original, and read it from top to bottom.",
              "In a sheet, press Ctrl + F, or Cmd + F on a Mac, and search for each thing on your list.",
              "In a PDF, read each page with boxes by eye. It’s a picture now, so a search finds nothing there, even if a name is still showing.",
              "Ask someone who doesn’t know the case whether they can tell who it’s about.",
            ],
          },
          { note: "No tool can promise that nobody will be recognised. If a law or a contract covers the data, ask the person responsible for it before you share anything." },
        ],
      },
    ],
    tested:
      "Three files were made up for this guide on 23 December 2026, and no real person is in them. They are a sheet with 20 bookings, a two-page letter and a drawn street scene with a location inside. Each one went through the tools. The finished sheet and letter were then opened from the inside to look for the names and numbers, and the photo to look for its location.",
    next: ["send-a-video", "photos-for-online-forms"],
  },
};
