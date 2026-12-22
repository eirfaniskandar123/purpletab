import { CarouselMaker } from "@/components/tool/creator/CarouselMaker";
import { ToolPage } from "@/components/tool/ToolPage";
import { toolMetadata } from "@/lib/seo";

export const metadata = toolMetadata("carousel-maker");

export default function Page() {
  return (
    <ToolPage slug="carousel-maker">
      <CarouselMaker />
    </ToolPage>
  );
}
