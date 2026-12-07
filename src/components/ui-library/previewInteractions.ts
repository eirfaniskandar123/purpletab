/**
 * The preview frame runs no scripts, so Bootstrap's JavaScript can't open anything in it.
 * These handlers run in Theme Studio's own page and do the same class changes Bootstrap's
 * JavaScript would (.show, .collapsing, a backdrop…), so the theme's motion can be seen and tried.
 */

const LONGEST_MS = 400; // longer than any theme animation, so closing always finishes

// Timers run on Theme Studio's own window: the frame isn't allowed to run scripts, so its timers never fire.
function wait(_d: Document, ms: number) {
  return new Promise<void>((r) => window.setTimeout(r, ms));
}

function closeMenus(d: Document, except?: Element | null) {
  d.querySelectorAll(".dropdown-menu.show").forEach((m) => {
    if (except && m.parentElement?.contains(except)) return;
    m.classList.remove("show");
    m.parentElement?.querySelector("[data-bs-toggle=dropdown]")?.setAttribute("aria-expanded", "false");
  });
}

function openModal(d: Document, m: HTMLElement | null) {
  if (!m || m.classList.contains("show")) return;
  const backdrop = d.createElement("div");
  backdrop.className = "modal-backdrop fade";
  d.body.appendChild(backdrop);
  m.style.display = "block";
  m.removeAttribute("aria-hidden");
  m.setAttribute("aria-modal", "true");
  void m.offsetWidth; // start from the closed state so the transition runs
  backdrop.classList.add("show");
  m.classList.add("show");
}

async function closeModal(d: Document, m: HTMLElement | null) {
  if (!m) return;
  m.classList.remove("show");
  d.querySelector(".modal-backdrop")?.classList.remove("show");
  await wait(d, LONGEST_MS);
  m.style.display = "";
  m.setAttribute("aria-hidden", "true");
  d.querySelectorAll(".modal-backdrop").forEach((b) => b.remove());
}

async function toggleCollapse(d: Document, el: HTMLElement | null, button: Element) {
  if (!el || el.classList.contains("collapsing")) return;
  const opening = !el.classList.contains("show");
  button.classList.toggle("collapsed", !opening);
  button.setAttribute("aria-expanded", String(opening));
  const full = `${el.scrollHeight}px`;
  el.classList.remove("collapse", "show");
  el.classList.add("collapsing");
  el.style.height = opening ? "0px" : full;
  void el.offsetHeight;
  el.style.height = opening ? `${el.scrollHeight}px` : "0px";
  const ms = parseFloat(getComputedStyle(el).transitionDuration) * 1000 || 0;
  await wait(d, ms + 20);
  el.classList.remove("collapsing");
  el.classList.add("collapse");
  if (opening) el.classList.add("show");
  el.style.height = "";
}

/** Shows a toast like Bootstrap does, then hides it after a few seconds. */
export function showToast(_d: Document, t: Element | null) {
  if (!t) return;
  t.classList.remove("show");
  void (t as HTMLElement).offsetWidth;
  t.classList.add("show");
  const w = window;
  const id = Number(t.getAttribute("data-pt-timer") || 0);
  if (id) w.clearTimeout(id);
  t.setAttribute("data-pt-timer", String(w.setTimeout(() => t.classList.remove("show"), 3500)));
}

/** Makes dropdowns, pop-ups, accordions, alerts and toasts in the preview work without scripts in the frame. */
export function wireBootstrap(d: Document) {
  d.addEventListener("click", (e) => {
    const el = e.target as Element;
    if (!el?.closest) return;
    closeMenus(d, el);

    const toggle = el.closest("[data-bs-toggle]");
    if (toggle) {
      const kind = toggle.getAttribute("data-bs-toggle");
      const target = toggle.getAttribute("data-bs-target");
      if (kind === "dropdown") {
        const menu = toggle.parentElement?.querySelector(".dropdown-menu");
        menu?.classList.toggle("show");
        toggle.setAttribute("aria-expanded", String(!!menu?.classList.contains("show")));
      } else if (kind === "modal" && target) openModal(d, d.querySelector<HTMLElement>(target));
      else if (kind === "collapse" && target) void toggleCollapse(d, d.querySelector<HTMLElement>(target), toggle);
      return;
    }

    const dismiss = el.closest("[data-bs-dismiss]");
    if (dismiss) {
      const kind = dismiss.getAttribute("data-bs-dismiss");
      if (kind === "modal") void closeModal(d, dismiss.closest<HTMLElement>(".modal"));
      else if (kind === "alert") dismiss.closest(".alert")?.remove();
      else if (kind === "toast") dismiss.closest(".toast")?.classList.remove("show");
      // A button can also show a toast as it closes a pop-up ("Save order").
      if (!dismiss.closest("[data-pt-toast]")) return;
    }

    // A click on the dark area around a pop-up closes it, like Bootstrap.
    if (el.classList.contains("modal") && el.classList.contains("show")) {
      void closeModal(d, el as HTMLElement);
      return;
    }

    const toast = el.closest("[data-pt-toast]");
    if (toast) showToast(d, d.querySelector(toast.getAttribute("data-pt-toast") || ".toast"));
  });
  d.addEventListener("keydown", (e) => {
    if (e.key !== "Escape") return;
    closeMenus(d);
    void closeModal(d, d.querySelector<HTMLElement>(".modal.show"));
  });
}
