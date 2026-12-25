import { AdSlot } from "@/components/AdSlot";
import { AD_SLOTS } from "@/lib/ads";

/** An ad with the space above it. Nothing at all until the ad unit's ID is set, so there is never an empty box. */
export const Ad = () =>
  AD_SLOTS.export ? (
    <div className="mt-10">
      <AdSlot id="export" />
    </div>
  ) : null;
