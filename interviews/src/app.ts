import { INTERVIEWS, type Interview } from "./data.js";

type Route =
  | { readonly view: "list" }
  | { readonly view: "detail"; readonly interview: Interview };

type AccentTone = "indigo" | "blue" | "teal" | "violet" | "sky";

const ACCENT_TONES: readonly AccentTone[] = [
  "indigo",
  "blue",
  "teal",
  "violet",
  "sky",
];

const LABELS = {
  interviews: "訪問",
  person: "人物",
  companyOrTopic: "公司或主題",
  company: "公司",
  summary: "簡介",
  date: "日期",
  source: "來源",
  links: "連結",
  why: "點解值得睇",
  back: "返回",
} as const;

const LIST_DATE_DISPLAY: Readonly<Record<number, string>> = {
  1: "2026-12-07",
  2: "2026-12-06",
  3: "2026-12-05 · 2026-12-06",
  4: "2026-12-07",
  5: "2026-12-10",
  6: "2026-12-10",
  7: "2026-12-13 · 2026-12-14",
  8: "2026-12-13",
  9: "2026-12-12",
};

interface SplitPerson {
  readonly main: string;
  readonly host: string | null;
}

const HOST_SEPARATORS = ["；主持：", "；訪問："] as const;

function splitPersonAndHost(raw: string): SplitPerson {
  for (const sep of HOST_SEPARATORS) {
    const sepIndex = raw.indexOf(sep);
    if (sepIndex !== -1) {
      return {
        main: raw.slice(0, sepIndex),
        host: raw.slice(sepIndex + 1),
      };
    }
  }
  return { main: raw, host: null };
}

interface SplitCompanySummary {
  readonly company: string | null;
  readonly summary: string;
}

function splitCompanyAndSummary(raw: string): SplitCompanySummary {
  const sepIndex = raw.indexOf("；");
  if (sepIndex === -1) {
    return { company: null, summary: raw };
  }
  return {
    company: raw.slice(0, sepIndex),
    summary: raw.slice(sepIndex + 1),
  };
}

function formatListDate(interview: Interview): string {
  const mapped = LIST_DATE_DISPLAY[interview.id];
  if (mapped !== undefined) {
    return mapped;
  }
  const matches = interview.date.match(/\d{4}-\d{2}-\d{2}/g);
  if (matches && matches.length > 0) {
    return Array.from(new Set(matches)).join(" · ");
  }
  return interview.date;
}

const SVG_NS = "http://www.w3.org/2000/svg";

let listScrollY = 0;
let currentView: "list" | "detail" | null = null;
let navigatedFromList = false;
let activeScrollCleanup: (() => void) | null = null;

function createEl<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  className?: string,
  text?: string
): HTMLElementTagNameMap[K] {
  const el = document.createElement(tag);
  if (className) {
    el.className = className;
  }
  if (text !== undefined) {
    el.textContent = text;
  }
  return el;
}

function createSvgIcon(
  paths: readonly string[],
  viewBox = "0 0 24 24",
  className = "icon"
): SVGSVGElement {
  const svg = document.createElementNS(SVG_NS, "svg");
  svg.setAttribute("viewBox", viewBox);
  svg.setAttribute("fill", "none");
  svg.setAttribute("stroke", "currentColor");
  svg.setAttribute("stroke-width", "1.9");
  svg.setAttribute("stroke-linecap", "round");
  svg.setAttribute("stroke-linejoin", "round");
  svg.setAttribute("aria-hidden", "true");
  svg.setAttribute("class", className);

  for (const d of paths) {
    const path = document.createElementNS(SVG_NS, "path");
    path.setAttribute("d", d);
    svg.appendChild(path);
  }
  return svg;
}

const Icons = {
  chevronRight: () =>
    createSvgIcon(["M9 6l6 6-6 6"], "0 0 24 24", "icon icon-chevron"),
  chevronLeft: () =>
    createSvgIcon(["M15 18l-6-6 6-6"], "0 0 24 24", "icon icon-back-chevron"),
  person: () =>
    createSvgIcon(
      [
        "M20 21a8 8 0 0 0-16 0",
        "M12 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8z",
      ],
      "0 0 24 24",
      "icon icon-meta"
    ),
  tag: () =>
    createSvgIcon(
      [
        "M12 2H2v10l9.29 9.29a2.41 2.41 0 0 0 3.42 0l6.58-6.58a2.41 2.41 0 0 0 0-3.42L12 2z",
        "M7 7h.01",
      ],
      "0 0 24 24",
      "icon icon-meta"
    ),
  calendar: () =>
    createSvgIcon(
      [
        "M8 2v4",
        "M16 2v4",
        "M3 10h18",
        "M5 4h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2z",
      ],
      "0 0 24 24",
      "icon icon-meta"
    ),
  source: () =>
    createSvgIcon(
      [
        "M4.9 19.1C1 15.2 1 8.8 4.9 4.9",
        "M7.8 16.2c-2.3-2.3-2.3-6.1 0-8.5",
        "M19.1 4.9C23 8.8 23 15.2 19.1 19.1",
        "M16.2 7.8c2.3 2.3 2.3 6.1 0 8.5",
        "M12 12h.01",
      ],
      "0 0 24 24",
      "icon icon-meta"
    ),
  sparkle: () =>
    createSvgIcon(
      [
        "M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9L12 3z",
      ],
      "0 0 24 24",
      "icon icon-meta"
    ),
  externalLink: () =>
    createSvgIcon(
      [
        "M15 3h6v6",
        "M10 14L21 3",
        "M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6",
      ],
      "0 0 24 24",
      "icon icon-external"
    ),
};

function getAccentTone(id: number): AccentTone {
  const index = Math.abs(id - 1) % ACCENT_TONES.length;
  return ACCENT_TONES[index] ?? "indigo";
}

function getMonogram(person: string): string {
  const primary = person.split(/[（(；;]/)[0]?.trim() ?? person.trim();
  const words = primary.split(/\s+/).filter((w) => w.length > 0);
  if (words.length >= 2) {
    const first = words[0]?.[0] ?? "";
    const last = words[words.length - 1]?.[0] ?? "";
    return (first + last).toUpperCase();
  }
  return primary.slice(0, 2).toUpperCase();
}

function parseRoute(hash: string): Route {
  const cleaned = hash.replace(/^#/, "");
  const match = /^\/(\d+)$/.exec(cleaned);
  if (match && match[1]) {
    const id = Number.parseInt(match[1], 10);
    const interview = INTERVIEWS.find((item) => item.id === id);
    if (interview) {
      return { view: "detail", interview };
    }
  }
  return { view: "list" };
}

function bindNavScroll(nav: HTMLElement, threshold: number): void {
  if (activeScrollCleanup) {
    activeScrollCleanup();
    activeScrollCleanup = null;
  }

  const update = (): void => {
    if (window.scrollY > threshold) {
      nav.classList.add("is-scrolled");
    } else {
      nav.classList.remove("is-scrolled");
    }
  };

  update();
  window.addEventListener("scroll", update, { passive: true });
  activeScrollCleanup = () => {
    window.removeEventListener("scroll", update);
  };
}

function createMonogramBadge(
  person: string,
  tone: AccentTone,
  size: "sm" | "lg" = "sm"
): HTMLElement {
  const avatar = createEl(
    "span",
    `monogram monogram-${size} tone-${tone}`,
    getMonogram(person)
  );
  avatar.setAttribute("aria-hidden", "true");
  return avatar;
}

function createCardMetaRow(
  label: string,
  value: string,
  valueClass?: string
): HTMLElement {
  const row = createEl("div", "card-meta-row");
  const labelEl = createEl("dt", "card-meta-label", label);
  const valueEl = createEl(
    "dd",
    valueClass ? `card-meta-value ${valueClass}` : "card-meta-value",
    value
  );
  row.append(labelEl, valueEl);
  return row;
}

function renderListCard(interview: Interview): HTMLAnchorElement {
  const tone = getAccentTone(interview.id);
  const card = createEl("a", `interview-card tone-${tone}`);
  card.href = `#/${interview.id}`;
  card.addEventListener("click", () => {
    listScrollY = window.scrollY;
    navigatedFromList = true;
  });

  // Top bar: source pill + chevron
  const cardTop = createEl("div", "card-top");
  const sourcePill = createEl("span", `source-pill tone-${tone}`, interview.source);
  const chevronWrap = createEl("span", "card-chevron");
  chevronWrap.appendChild(Icons.chevronRight());
  cardTop.append(sourcePill, chevronWrap);

  // Title
  const title = createEl("h2", "card-title", interview.title);

  // Person row with monogram
  const { main: mainPerson, host: hostPerson } = splitPersonAndHost(interview.person);
  const personRow = createEl("div", "card-person-row");
  const monogram = createMonogramBadge(interview.person, tone, "sm");
  const personMeta = createEl("div", "card-person-text");
  const personIcon = createEl("span", "inline-icon");
  personIcon.appendChild(Icons.person());
  const personLines = createEl("div", "card-person-lines");
  personLines.appendChild(createEl("span", "card-person-name", mainPerson));
  if (hostPerson) {
    personLines.appendChild(createEl("span", "card-person-host", hostPerson));
  }
  personMeta.append(personIcon, personLines);
  personRow.append(monogram, personMeta);

  // Structured metadata rows: 公司 / 簡介 / 日期
  const { company, summary } = splitCompanyAndSummary(interview.company_or_topic);
  const metaList = createEl("dl", "card-meta-list");

  const companyRow = createCardMetaRow(
    LABELS.company,
    company ?? "—",
    company ? "card-meta-value-company" : "card-meta-value-empty"
  );
  const summaryRow = createCardMetaRow(LABELS.summary, summary);
  const dateRow = createCardMetaRow(
    LABELS.date,
    formatListDate(interview),
    "card-meta-value-date"
  );

  metaList.append(companyRow, summaryRow, dateRow);

  card.append(cardTop, title, personRow, metaList);
  return card;
}

function renderListView(root: HTMLElement): void {
  const shell = createEl("div", "view view-list");

  // Translucent sticky navigation bar
  const nav = createEl("header", "nav-bar nav-bar-list");
  const navInner = createEl("div", "nav-inner");
  const navTitle = createEl("span", "nav-title", LABELS.interviews);
  navInner.appendChild(navTitle);
  nav.appendChild(navInner);

  // Designed hero header area
  const hero = createEl("section", "list-hero");
  const heroGlow = createEl("div", "hero-glow");
  heroGlow.setAttribute("aria-hidden", "true");

  const heroContent = createEl("div", "list-hero-content");
  const largeTitle = createEl("h1", "large-title", LABELS.interviews);
  const countPill = createEl(
    "span",
    "count-pill",
    `${INTERVIEWS.length} 個${LABELS.interviews}`
  );
  heroContent.append(largeTitle, countPill);
  hero.append(heroGlow, heroContent);

  // Card list
  const main = createEl("main", "card-list");
  main.setAttribute("aria-label", LABELS.interviews);

  for (const interview of INTERVIEWS) {
    main.appendChild(renderListCard(interview));
  }

  shell.append(nav, hero, main);
  root.replaceChildren(shell);

  bindNavScroll(nav, 56);
}

function createDetailRow(
  icon: SVGSVGElement,
  label: string,
  value: string,
  secondaryValue?: string | null
): HTMLElement {
  const row = createEl("div", "detail-meta-row");
  const head = createEl("div", "detail-meta-head");
  const iconWrap = createEl("span", "detail-meta-icon");
  iconWrap.appendChild(icon);
  const labelEl = createEl("span", "detail-meta-label", label);
  head.append(iconWrap, labelEl);

  const valueEl = createEl("p", "detail-meta-value", value);
  row.append(head, valueEl);
  if (secondaryValue) {
    const secondaryEl = createEl(
      "p",
      "detail-meta-value detail-meta-value-secondary",
      secondaryValue
    );
    row.appendChild(secondaryEl);
  }
  return row;
}

function renderDetailView(root: HTMLElement, interview: Interview): void {
  const tone = getAccentTone(interview.id);
  const shell = createEl("div", `view view-detail tone-${tone}`);

  // Translucent sticky navigation bar with iOS back button
  const nav = createEl("header", "nav-bar nav-bar-detail");
  const navInner = createEl("div", "nav-inner");

  const backBtn = createEl("button", "back-button");
  backBtn.type = "button";
  backBtn.appendChild(Icons.chevronLeft());
  backBtn.appendChild(createEl("span", "back-label", LABELS.back));
  backBtn.addEventListener("click", () => {
    if (navigatedFromList && window.history.length > 1) {
      navigatedFromList = false;
      window.history.back();
    } else {
      window.location.hash = "#/";
    }
  });

  const navTitle = createEl("span", "nav-title nav-title-detail", interview.title);
  const navSpacer = createEl("span", "nav-spacer");
  navSpacer.setAttribute("aria-hidden", "true");

  navInner.append(backBtn, navTitle, navSpacer);
  nav.appendChild(navInner);

  // Main detail container
  const main = createEl("main", "detail-main");

  // Designed hero header
  const hero = createEl("section", `detail-hero tone-${tone}`);
  const heroGlow = createEl("div", "detail-hero-glow");
  heroGlow.setAttribute("aria-hidden", "true");

  const heroInner = createEl("div", "detail-hero-inner");
  const sourceBadge = createEl("span", `source-pill tone-${tone}`, interview.source);
  const title = createEl("h1", "detail-title", interview.title);

  const { main: mainPerson, host: hostPerson } = splitPersonAndHost(interview.person);
  const personSpotlight = createEl("div", "detail-person-spotlight");
  const monogram = createMonogramBadge(interview.person, tone, "lg");
  const personTextWrap = createEl("div", "detail-person-lines");
  personTextWrap.appendChild(createEl("span", "detail-person-name", mainPerson));
  if (hostPerson) {
    personTextWrap.appendChild(createEl("span", "detail-person-host", hostPerson));
  }
  personSpotlight.append(monogram, personTextWrap);

  heroInner.append(sourceBadge, title, personSpotlight);
  hero.append(heroGlow, heroInner);

  // Highlighted "點解值得睇" card
  const whySection = createEl("section", "detail-card detail-why-card");
  const whyHead = createEl("div", "section-header");
  const whyIcon = createEl("span", `section-icon tone-${tone}`);
  whyIcon.appendChild(Icons.sparkle());
  const whyHeading = createEl("h2", "section-title", LABELS.why);
  whyHead.append(whyIcon, whyHeading);
  const whyBody = createEl("p", "why-text", interview.why);
  whySection.append(whyHead, whyBody);

  // Structured details card (人物, 公司或主題, 日期, 來源)
  const metaCard = createEl("section", "detail-card detail-meta-card");
  metaCard.append(
    createDetailRow(Icons.person(), LABELS.person, mainPerson, hostPerson),
    createDetailRow(Icons.tag(), LABELS.companyOrTopic, interview.company_or_topic),
    createDetailRow(Icons.calendar(), LABELS.date, interview.date),
    createDetailRow(Icons.source(), LABELS.source, interview.source)
  );

  // Links card (連結)
  const linksSection = createEl("section", "detail-card detail-links-card");
  const linksHead = createEl("div", "section-header");
  const linksIcon = createEl("span", `section-icon tone-${tone}`);
  linksIcon.appendChild(Icons.externalLink());
  const linksHeading = createEl("h2", "section-title", LABELS.links);
  linksHead.append(linksIcon, linksHeading);

  const linksList = createEl("div", "links-list");
  for (const link of interview.links) {
    const row = createEl("a", "link-row");
    row.href = link.url;
    row.target = "_blank";
    row.rel = "noopener noreferrer";

    const labelSpan = createEl("span", "link-row-label", link.label);
    const extWrap = createEl("span", "link-row-icon");
    extWrap.appendChild(Icons.externalLink());

    row.append(labelSpan, extWrap);
    linksList.appendChild(row);
  }

  linksSection.append(linksHead, linksList);

  main.append(hero, whySection, metaCard, linksSection);
  shell.append(nav, main);
  root.replaceChildren(shell);

  bindNavScroll(nav, 88);
}

function render(): void {
  const root = document.getElementById("app");
  if (!root) {
    return;
  }

  const route = parseRoute(window.location.hash);

  if (route.view === "detail") {
    if (currentView === "list") {
      listScrollY = window.scrollY;
    }
    currentView = "detail";
    document.title = `${route.interview.title} — ${LABELS.interviews}`;
    renderDetailView(root, route.interview);
    window.scrollTo({ top: 0, behavior: "instant" });
  } else {
    const returningFromDetail = currentView === "detail";
    currentView = "list";
    document.title = LABELS.interviews;
    renderListView(root);
    if (returningFromDetail) {
      window.scrollTo({ top: listScrollY, behavior: "instant" });
    }
  }
}

function init(): void {
  if (!window.location.hash) {
    window.history.replaceState(null, "", "#/");
  }
  window.addEventListener("hashchange", render);
  render();
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", init);
} else {
  init();
}
