export const PANEL_SHAPES = [
  { id: "rounded", label: "Rounded" },
  { id: "rectangle", label: "Square" },
  { id: "pill", label: "Pill" },
  { id: "ellipse", label: "Ellipse" }
];

export const PANEL_DEFAULTS = { shape: "rounded", fill: "#FFFFFF", stroke: "#CBD5E1", shadow: true };

const RADIUS = 10;

export const PANEL_SHADOW = "drop-shadow(0px 3px 4px rgba(0, 0, 0, 0.18))";

export function panelStyle(element){
  return { ...PANEL_DEFAULTS, ...(element?.panel ?? {}) };
}

export function panelRadius(style, width, height){
  if (style.shape === "rounded") return Math.min(RADIUS, width / 2, height / 2);
  if (style.shape === "pill") return Math.min(width, height) / 2;
  return 0;
}

function round(value){
  return Math.round(value * 1000) / 1000;
}

export function panelSvg(style, width, height){
  const w = round(width);
  const h = round(height);
  const body = style.shape === "ellipse"
    ? `<ellipse cx="${round(w / 2)}" cy="${round(h / 2)}" rx="${round(w / 2 - 0.5)}" ry="${round(h / 2 - 0.5)}" fill="${style.fill}" stroke="${style.stroke}" stroke-width="1"/>`
    : `<rect x="0.5" y="0.5" width="${round(w - 1)}" height="${round(h - 1)}" rx="${round(panelRadius(style, w, h))}" ry="${round(panelRadius(style, w, h))}" fill="${style.fill}" stroke="${style.stroke}" stroke-width="1"/>`;
  return `<?xml version="1.0" encoding="UTF-8"?>\n<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">${body}</svg>\n`;
}
