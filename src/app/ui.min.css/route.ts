import { defaultUiCss } from "@/lib/ui-theme/css";
import { minifyCss } from "@/lib/ui-theme/minify";

/** The default ui.css, minified: the same look in a smaller file. */
export const dynamic = "force-static";

export function GET() {
  return new Response(minifyCss(defaultUiCss()), {
    headers: {
      "Content-Type": "text/css; charset=utf-8",
      "Cache-Control": "public, max-age=3600, stale-while-revalidate=86400",
    },
  });
}
