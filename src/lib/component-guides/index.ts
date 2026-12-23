import { ACTIONS } from "./actions";
import { CHARTS } from "./charts";
import { DISPLAY } from "./display";
import { FEEDBACK } from "./feedback";
import { FORMS } from "./forms";
import { LAYOUT } from "./layout";
import { NAVIGATION } from "./navigation";
import { TABLES } from "./tables";
import type { ComponentGuides } from "./types";

export { UTILITIES as UTILITY_GUIDES } from "./utilities";
export type { ComponentGuidePart } from "./types";

/**
 * When to use each component, a worked example and common mistakes, by component id.
 *
 * Only server components may import this, so the text never ends up in a page's script. What it says about how a
 * component behaves comes from that component's own Blade file and scripts: read them again when they change.
 */
export const COMPONENT_GUIDES: ComponentGuides = { ...ACTIONS, ...FORMS, ...DISPLAY, ...TABLES, ...CHARTS, ...NAVIGATION, ...FEEDBACK, ...LAYOUT };
