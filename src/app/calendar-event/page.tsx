import { CalendarEvent } from "@/components/tool/creator/CalendarEvent";
import { ToolPage } from "@/components/tool/ToolPage";
import { toolMetadata } from "@/lib/seo";

export const metadata = toolMetadata("calendar-event");

export default function Page() {
  return (
    <ToolPage slug="calendar-event">
      <CalendarEvent />
    </ToolPage>
  );
}
