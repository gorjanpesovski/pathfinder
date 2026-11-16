import { escapeXml } from "./export/atvise.js";
import { roundIcon, ROUND_ICONS, ROUND_ICON_BOX } from "./roundIcons.js";

const BUTTON = "SYSTEM.LIBRARY.PROJECT.OBJECTDISPLAYS.4.%20Gumbi.Round_Buttons.Button";
const CLOSE = "SYSTEM.LIBRARY.PROJECT.OBJECTDISPLAYS.4.%20Gumbi.Round_Buttons.Close_Popup";
const NATIVE = 120;
const IDENTITY = { k: 1, dx: 0, dy: 0 };

export const TITLE_BUTTONS = [
  { id: "back", label: "Back", path: BUTTON, args: { animation_type: "Background", hover_color: "#A32A3A", icon_type: "Back" } },
  { id: "settings", label: "Settings", path: BUTTON, args: { animation_type: "Background", hover_color: "#2A7A53" } },
  { id: "graph", label: "Graph", path: BUTTON, args: { animation_type: "Background", hover_color: "#2A7A53", icon_type: "Graph" } },
  { id: "close", label: "Close window", path: CLOSE, args: {} },
  { id: "round", label: "Round button", path: BUTTON, args: {} }
];

export const TITLE_BUTTON_TYPES = [
  { id: "close", label: "Close window" },
  { id: "round", label: "Round button" }
];

export const TITLE_BAR = { top: 35, side: 35, buttonSize: 70, titleSize: 40, gap: 12, color: "#1E293B", version: 2 };

function round(value){
  return Math.round(value * 10000) / 10000;
}

export function titleBarSettings(saved){
  const number = (value, fallback, min = 0) => Number.isFinite(value) && value >= min ? value : fallback;
  const legacy = !saved?.version && saved?.buttonSize === 80;
  return {
    top: number(saved?.top, TITLE_BAR.top),
    side: number(saved?.side, TITLE_BAR.side),
    buttonSize: legacy ? TITLE_BAR.buttonSize : number(saved?.buttonSize, TITLE_BAR.buttonSize, 10),
    version: TITLE_BAR.version
  };
}

export function buttonSpec(type){
  return TITLE_BUTTONS.find((entry) => entry.id === type) ?? TITLE_BUTTONS[TITLE_BUTTONS.length - 1];
}

const FIXED_ICONS = { back: "Back", settings: "Settings", graph: "Graph" };

export function buttonIcon(button){
  if (!button || button.type === "close") return null;
  if (ROUND_ICONS[button.icon]) return button.icon;
  return FIXED_ICONS[button.type] ?? roundIcon(button.icon);
}

export function titleSizeOf(header){
  return header?.titleSize > 0 ? header.titleSize : TITLE_BAR.titleSize;
}

export function cleanHeader(header){
  if (!header || typeof header !== "object") return null;
  const buttons = Array.isArray(header.buttons) ? header.buttons
    .filter((button) => button && (button.side === "left" || button.side === "right"))
    .map((button, index) => ({
      id: Number.isInteger(button.id) ? button.id : index + 1,
      type: buttonSpec(button.type).id === "close" ? "close" : "round",
      side: button.side,
      ...(buttonSpec(button.type).id !== "close" ? { icon: buttonIcon(button) } : {}),
      ...(typeof button.page === "string" && button.page.trim() ? { page: button.page.trim() } : {}),
      ...(Number.isFinite(button.size) && button.size > 0 ? { size: button.size } : {})
    })) : [];
  return { title: typeof header.title === "string" ? header.title : "", titleSize: titleSizeOf(header), buttons };
}

export function titleBarLayout(header, settings, width){
  if (!header) return null;
  const { top, side, buttonSize } = settings;
  const sizeOf = (button) => button.size > 0 ? button.size : buttonSize;
  const titleSize = titleSizeOf(header);
  const height = Math.max(buttonSize, ...header.buttons.map(sizeOf), titleSize * 1.2);
  const centre = top + height / 2;
  const taken = { left: 0, right: 0 };
  const counts = {};
  const buttons = header.buttons.map((button) => {
    const size = sizeOf(button);
    const inset = taken[button.side];
    taken[button.side] += size + TITLE_BAR.gap;
    counts[button.type] = (counts[button.type] ?? 0) + 1;
    return {
      button,
      id: `${button.type}_button_${counts[button.type]}`,
      x: button.side === "left" ? side + inset : width - side - size - inset,
      y: centre - size / 2,
      size
    };
  });
  return {
    width,
    buttonSize,
    band: top * 2 + height,
    centre,
    title: { text: header.title, x: width / 2, baseline: centre + titleSize * 0.35, size: titleSize },
    buttons,
    slots: ["left", "right"].map((entry) => ({
      side: entry,
      x: entry === "left" ? side + taken.left + buttonSize / 2 : width - side - buttonSize / 2 - taken.right,
      y: centre
    }))
  };
}

export function placedTitleBar(layout, fit = IDENTITY){
  if (!layout) return null;
  const x = (value) => round(value * fit.k + fit.dx);
  const y = (value) => round(value * fit.k + fit.dy);
  const size = (value) => round(value * fit.k);
  return {
    title: { text: layout.title.text, x: x(layout.title.x), centre: y(layout.centre), baseline: y(layout.title.baseline), size: size(layout.title.size), left: x(0), width: size(layout.width) },
    buttons: layout.buttons.map((entry) => ({ ...entry, x: x(entry.x), y: y(entry.y), size: size(entry.size) }))
  };
}

export function titleBarSvg(layout, fit = IDENTITY){
  const placed = placedTitleBar(layout, fit);
  if (!placed) return "";
  const { title } = placed;
  const parts = [
    `<text atv:refpx="${title.x}" atv:refpy="${title.centre}" fill="${TITLE_BAR.color}" font-family="Roboto" font-size="${title.size}" font-weight="bold" id="title" text-anchor="middle" x="${title.x}" y="${title.baseline}">${escapeXml(title.text)}</text>`
  ];
  for (const entry of placed.buttons) {
    const spec = buttonSpec(entry.button.type);
    const native = entry.button.type === "close" ? NATIVE : ROUND_ICON_BOX;
    const scale = round(entry.size / native);
    const icon = buttonIcon(entry.button);
    const values = icon ? { animation_type: "Background", hover_color: icon === "Back" ? "#A32A3A" : "#2A7A53", ...spec.args, icon_type: icon } : spec.args;
    const args = Object.entries(values).map(([name, value]) => `  <atv:argument name="${name}" value="${escapeXml(value)}"/>`);
    const open = `<svg atv:refpx="${round(entry.x + entry.size / 2)}" atv:refpy="${round(entry.y + entry.size / 2)}" height="${native}" id="${entry.id}" transform="matrix(${scale},0,0,${scale},0,0)" width="${native}" x="${round(entry.x / scale)}" xlink:href="${spec.path}" y="${round(entry.y / scale)}"`;
    parts.push(args.length ? [`${open}>`, ...args, `</svg>`].join("\n") : `${open}/>`);
  }
  return parts.join("\n");
}

export function titleButtonGlyph(type, r){
  if (type === "back") return `M ${round(r * 0.15)} ${round(-r * 0.35)} L ${round(-r * 0.2)} 0 L ${round(r * 0.15)} ${round(r * 0.35)}`;
  if (type === "graph") return `M ${round(-r * 0.42)} ${round(r * 0.3)} L ${round(-r * 0.12)} ${round(-r * 0.05)} L ${round(r * 0.1)} ${round(r * 0.15)} L ${round(r * 0.42)} ${round(-r * 0.3)}`;
  if (type === "close") return `M ${round(-r * 0.28)} ${round(-r * 0.28)} L ${round(r * 0.28)} ${round(r * 0.28)} M ${round(r * 0.28)} ${round(-r * 0.28)} L ${round(-r * 0.28)} ${round(r * 0.28)}`;
  return null;
}

export function titleButtonSvg(type){
  const r = 60;
  const close = type === "close";
  const parts = [`<circle cx="0" cy="0" r="${r - 2}" fill="${close ? "#EF4444" : "#FFFFFF"}" stroke="${close ? "#DC2626" : "#94A3B8"}" stroke-width="3"/>`];
  const path = titleButtonGlyph(type, r);
  if (path) parts.push(`<path d="${path}" fill="none" stroke="${close ? "#FFFFFF" : "#334155"}" stroke-width="${r * 0.1}" stroke-linecap="round" stroke-linejoin="round"/>`);
  return `<?xml version="1.0" encoding="UTF-8"?>\n<svg xmlns="http://www.w3.org/2000/svg" width="${NATIVE}" height="${NATIVE}" viewBox="${-r} ${-r} ${NATIVE} ${NATIVE}">\n${parts.join("\n")}\n</svg>\n`;
}
