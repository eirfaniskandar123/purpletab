import { mailtoLink } from "@/lib/links/make";
import { CONTACT_EMAIL } from "@/lib/site";

/** Longer letters don't fit in a link on every computer. */
export const REQUEST_MAX = 1000;
export const REQUEST_SUBJECT = "Tool request";

/** The email that asks for a tool, ready to send from the person's own email app. */
export const requestMail = (text: string) => mailtoLink({ to: CONTACT_EMAIL, subject: REQUEST_SUBJECT, body: text.trim().slice(0, REQUEST_MAX) });
