import { ArrowLeft } from "lucide-react";
import { Button } from "@/components/ui/button";
import { describeMedia, type OpenMedia } from "./MediaParts";

/** The open file's name and facts, with a way back to the drop zone. */
export function FileHead({ media, onClose, disabled }: { media: OpenMedia; onClose: () => void; disabled?: boolean }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <div className="min-w-0">
        <p className="truncate font-semibold">{media.file.name}</p>
        <p className="text-sm text-muted-foreground">{describeMedia(media)}</p>
      </div>
      <Button variant="ghost" size="sm" className="shrink-0" disabled={disabled} onClick={onClose}>
        <ArrowLeft /> Different file
      </Button>
    </div>
  );
}
