import { BUTTON_GROUP, CONFIRM_DELETE, DROPDOWN, DROPDOWN_ITEM, MODAL } from "./actions";
import { BUTTON, ICON } from "./button";
import { BAR_CHART, COLUMN_CHART, LINE_CHART, METER_LIST, PIE_CHART, SEGMENTED_BAR, SPARKLINE } from "./charts";
import { ALERT, BADGE, CARD, PROGRESS, SPINNER } from "./display";
import { ACCORDION, ACCORDION_ITEM, AVATAR, DETAILS, EMPTY, LIST_GROUP, STAT, TABLE, TIMELINE } from "./display-more";
import { FLASH, SKELETON, TOAST } from "./feedback-more";
import { TOOLTIP } from "./tooltip";
import { CHECKBOX, INPUT, RADIO, SELECT, SWITCH, TEXTAREA } from "./forms";
import { FILE, RANGE, SEARCH } from "./forms-more";
import { COLOUR_FIELD, SELECT_MENU } from "./forms-v2";
import { DATE_PICKER, TIME_PICKER } from "./forms-dates";
import { DATA_TABLE, TABLE_PARTS } from "./data-table";
import { AUTH_LAYOUT, DIVIDER, LAYOUT, OFFCANVAS, PAGE_HEADER } from "./layout";
import { BREADCRUMB, NAVBAR, NAV_LINK, PAGINATION, SIDEBAR, STEPS, TABS } from "./navigation";
import { GROUPS, type UiComponent } from "./types";

export { GROUPS, cap, type GroupId, type UiComponent, type UiExample } from "./types";

const ALL: UiComponent[] = [
  // Actions
  BUTTON, BUTTON_GROUP, DROPDOWN, DROPDOWN_ITEM, CONFIRM_DELETE, MODAL,
  // Form inputs
  INPUT, TEXTAREA, SELECT, SELECT_MENU, CHECKBOX, SWITCH, RADIO, FILE, RANGE, SEARCH, COLOUR_FIELD, DATE_PICKER, TIME_PICKER,
  // Data display
  CARD, BADGE, TABLE, DATA_TABLE, STAT, AVATAR, DETAILS, LIST_GROUP, ACCORDION, ACCORDION_ITEM, TIMELINE, PROGRESS, EMPTY, ICON,
  // Table parts
  ...TABLE_PARTS,
  // Charts
  LINE_CHART, COLUMN_CHART, BAR_CHART, PIE_CHART, SEGMENTED_BAR, METER_LIST, SPARKLINE,
  // Navigation
  NAVBAR, NAV_LINK, SIDEBAR, BREADCRUMB, TABS, PAGINATION, STEPS,
  // Feedback
  ALERT, FLASH, TOAST, SPINNER, SKELETON, TOOLTIP,
  // Layout
  LAYOUT, PAGE_HEADER, AUTH_LAYOUT, OFFCANVAS, DIVIDER,
];

/** Every component, in group order, then in the order written. */
export const UI_COMPONENTS: UiComponent[] = GROUPS.flatMap((g) => ALL.filter((c) => c.group === g.id));

export const componentById = (id: string) => UI_COMPONENTS.find((c) => c.id === id);

/** The component files a component needs: its own, then the ones it uses (and theirs). */
export function filesFor(c: UiComponent): UiComponent[] {
  const out: UiComponent[] = [];
  const add = (x: UiComponent | undefined) => {
    if (!x || out.includes(x)) return;
    out.push(x);
    for (const id of x.uses ?? []) add(componentById(id));
  };
  add(c);
  return out;
}
