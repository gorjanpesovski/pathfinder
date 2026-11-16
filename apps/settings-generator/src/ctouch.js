import { attributes, dataLink, rgb, PGD_TAGS, pgdPageName, pgdPageFile, gestureButton, loadPageAction } from "@pathfinder/hydronic/pgd.js";
import { EXPORT_TARGETS, fitTarget } from "@pathfinder/diagram/target.js";
import { titleButtonSvg } from "@pathfinder/core/titleBar.js";
import { roundButtonSvg, roundIconSlug } from "@pathfinder/core/roundIcons.js";

export const CTOUCH_VERSION = { ver: "040800431", v: "04.08.00.431" };
export const CTOUCH_TAGS = { int: "int(swap2)", boolean: "boolean" };
export const CTOUCH_DEFAULTS = { width: EXPORT_TARGETS.pgd.width, height: EXPORT_TARGETS.pgd.height, prefix: PGD_TAGS.prefix, float: PGD_TAGS.float };

const FONT = "Tahoma";
const INK = "#1E293B";
const FIELD_FILL = "#EDEDED";
const FIELD_INK = "#4C4C4D";
const SWITCH = { off: "#9CA9BF", on: "#22C55E", thumb: "#FFFFFF", padding: 0.04 };

export function ctouchSettings(saved){
  const number = (value, fallback) => Number.isFinite(value) && value > 0 ? value : fallback;
  const text = (value, fallback) => typeof value === "string" ? value : fallback;
  return {
    width: number(saved?.width, CTOUCH_DEFAULTS.width),
    height: number(saved?.height, CTOUCH_DEFAULTS.height),
    prefix: text(saved?.prefix, CTOUCH_DEFAULTS.prefix),
    float: text(saved?.float, CTOUCH_DEFAULTS.float) || CTOUCH_DEFAULTS.float
  };
}

export function optionList(text){
  return String(text ?? "").split(/\r?\n|,/).map((entry) => entry.trim()).filter(Boolean);
}

function switchSvg(w, h, on){
  const width = Math.round(w * 100) / 100;
  const height = Math.round(h * 100) / 100;
  const pad = Math.round(width * SWITCH.padding * 100) / 100;
  const radius = Math.round(Math.max(1, height / 2 - pad) * 100) / 100;
  const cx = on ? width - pad - radius : pad + radius;
  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}"><rect x="0" y="0" width="${width}" height="${height}" rx="${height / 2}" ry="${height / 2}" fill="${on ? SWITCH.on : SWITCH.off}"/><circle cx="${Math.round(cx * 100) / 100}" cy="${height / 2}" r="${radius}" fill="${SWITCH.thumb}"/></svg>
`;
}

function corner(radius, w, h){
  const percent = (half) => half > 0 ? Math.max(1, Math.round(Math.min(100, radius / half * 100))) : 0;
  return { rx: percent(w / 2), ry: percent(h / 2) };
}

export { pgdPageName as ctouchPageName, pgdPageFile as ctouchPageFile };

export function settingsToCtouch(display, options){
  const { width, height } = options;
  const pageName = options.name ?? "Page1";
  const fit = fitTarget({ width: display.width, height: display.height }, { width, height, minFont: 0 });
  const x = (value) => value * fit.k + fit.dx;
  const y = (value) => value * fit.k + fit.dy;
  const size = (value) => value * fit.k;
  const link = (name, tagType, attribute) => name ? dataLink(name, tagType, attribute, null, options.prefix, [], "R/W") : "";
  const texts = [];
  const images = new Map();
  const objects = [];
  const areas = [];
  const counters = new Map();

  const nextId = (prefix) => {
    const value = (counters.get(prefix) ?? 0) + 1;
    counters.set(prefix, value);
    return `${prefix}${value}`;
  };

  const textId = (value) => {
    const found = texts.find((entry) => entry.text === value);
    if (found) return found.id;
    const id = texts.length;
    texts.push({ id, text: value });
    return id;
  };

  const image = (name, data, left, top, w, h, links = "") => {
    if (!images.has(name)) images.set(name, data);
    objects.push(`<object class="ImageWgt" id="${nextId("pfImg")}">
 <wgtStyle ${attributes({ width: w, imagePath: `images/${name}.svg`, x: left, y: top, cx: w / 2, cy: h / 2, height: h, ...(links ? { forcePaint: 137 } : {}) })}/>
${links}</object>`);
  };

  const label = (value, left, top, w, h, sizePx, extra = {}) => {
    if (!value) return;
    const id = textId(value);
    objects.push(`<object class="LabelWgt" id="${nextId("label")}">
 <wgtStyle ${attributes({
   "font-bold": extra.bold ? "true" : undefined,
   marker: "true",
   "font-family": FONT,
   "font-sizepx": Math.round(sizePx),
   cx: w / 2,
   cy: h / 2,
   alignment: extra.align,
   x: left,
   y: top,
   "vert-align": "middle",
   "keypad-type": "None",
   "font-color": rgb(extra.color ?? INK),
   width: w,
   wrapping: "true",
   height: h,
   "font-size": Math.round(sizePx * 0.75),
   "min-font-size": 8,
   "wrap-type": "wordWrap",
   "max-font-size": 64
 })}/>
 <links>
  <lang class="MLTextLink" textid="${id}">
   <MLFontFamily L1="${FONT}"/>
  </lang>
 </links>
</object>`);
  };

  const numeric = (row, left, top, w, h, fontPx, field = null) => {
    const variable = field ? field.variable : row.variable;
    const decimals = field ? 0 : Number.isInteger(row.decimals) && row.decimals >= 0 ? row.decimals : 1;
    const sample = field ? "00" : decimals > 0 ? `0.${"0".repeat(decimals)}` : "0";
    objects.push(`<object class="NumericWgt" id="${nextId("field")}">
 <wgtStyle ${attributes({
   form: "Numeric",
   min: field ? 0 : Number.isFinite(row.min) ? row.min : variable ? "-3.40282e+38" : -32768,
   leadingDigits: field ? 2 : 1,
   timeSpec: "local",
   "font-size": Math.round(fontPx * 0.75),
   frame: "true",
   frameColor: rgb(FIELD_FILL),
   frameFill: rgb(FIELD_FILL),
   step: 1,
   cx: w / 2,
   cy: h / 2,
   decimalDigits: decimals,
   x: left,
   numberFormat: 1,
   showThousandSeparator: "false",
   y: top,
   "font-sizepx": Math.round(fontPx),
   height: h,
   description: field ? `${row.title} ${field.label}` : row.title,
   "font-color": rgb(FIELD_INK),
   readWrite: "true",
   "min-font-size": 8,
   width: w,
   alignment: "center",
   max: field ? field.max : Number.isFinite(row.max) ? row.max : variable ? "3.40282e+38" : 32767,
   "vert-align": "middle",
   "wrap-type": "wordWrap",
   forcePaint: 73,
   usingFormat: "",
   "font-family": FONT,
   text: sample,
   value: sample,
   "keypad-type": "Numeric",
   "max-font-size": 64
 })}/>
${link(variable, field ? CTOUCH_TAGS.int : options.float, "value")}</object>`);
  };

  const combo = (row, left, top, w, h, fontPx) => {
    const list = optionList(row.options);
    const items = list.length ? list : [row.title || "Option"];
    const ids = items.map(textId);
    objects.push(`<object class="ComboBoxWgt" id="${nextId("Combo")}">
 <wgtStyle ${attributes({
   "font-size": Math.round(fontPx * 0.75),
   type: 1,
   list: items.join(","),
   cx: w / 2,
   dropdownBorderColor: "rgb(200,200,200)",
   cy: h / 2,
   x: left,
   y: top,
   imageList: "",
   dropdownButtonWidth: Math.round(Math.min(30, h)),
   dropdownButtonImageWidth: 10,
   listData: "",
   dropdownButtonBgColor: rgb(FIELD_FILL),
   "font-sizepx": Math.round(fontPx),
   height: h,
   dropdownFontColor: rgb(FIELD_INK),
   "font-color": rgb(FIELD_INK),
   "min-font-size": 8,
   width: w,
   continous: "true",
   "vert-align": "top",
   "wrap-type": "wordWrap",
   dropdownButtonImageHeight: 10,
   "font-family": FONT,
   text: "",
   "keypad-type": "None",
   index: 0,
   bgColor: rgb(FIELD_FILL),
   dropdownSelFontColor: "rgb(255,255,255)",
   "max-font-size": 64,
   borderColor: rgb(FIELD_FILL),
   dropdownSelBgColor: "rgb(0,176,199)"
 })}/>
${link(row.variable, CTOUCH_TAGS.int, "index")} <links>
  <lang class="MLComboBoxLink:list:">
   <MLFontFamily L1="${FONT}"/>
${ids.map((id, index) => `   <textid idx="${index}" val="${id}"/>`).join("\n")}
  </lang>
 </links>
</object>`);
  };

  const area = (left, top, w, h, action) => {
    areas.push(gestureButton(nextId("pfArea"), left, top, w, h, action));
  };

  const openPage = (page, left, top, w, h) => {
    const action = loadPageAction(page);
    if (action) area(left, top, w, h, action);
  };

  const toggle = (row, left, top, w, h) => {
    const tag = `${Math.round(w)}x${Math.round(h)}`;
    image(`pf_switch_off_${tag}`, switchSvg(w, h, false), left, top, w, h);
    if (!row.variable) return;
    image(`pf_switch_on_${tag}`, switchSvg(w, h, true), left, top, w, h, dataLink(row.variable, CTOUCH_TAGS.boolean, "visibility", null, options.prefix));
    const source = dataLink(row.variable, CTOUCH_TAGS.boolean, "tagSrc", null, options.prefix).split("\n").map((line) => line && `  ${line}`).join("\n");
    area(left, top, w, h, `<action ${attributes({ class: "ToggleBitAction", actionID: 1, event: "onMouseClick", actionWgt: "_TagMgr", attribute: "onMouseClick", BitIndex: 0 })}>
${source}  </action>`);
  };

  const shape = (left, top, w, h, fill, extra = {}) => {
    objects.push(`<object class="ShapeWgt" id="${nextId("rect")}">
 <wgtStyle ${attributes({ width: w, x: left, y: top, fill: rgb(fill), cx: w / 2, cy: h / 2, height: h, nodeName: "rect", "stroke-width": 0, ...extra })}/>
</object>`);
  };

  shape(0, 0, width, height, display.backgroundColor ?? "#FFFFFF");
  for (const panel of display.panels) {
    shape(x(panel.x), y(panel.y), size(panel.width), size(panel.height), panel.fill, { stroke: rgb(panel.stroke), ...corner(size(panel.radius), size(panel.width), size(panel.height)) });
  }
  for (const title of display.sectionTitles ?? []) {
    label(title.text, x(title.x), y(title.y), size(title.width), size(title.height), size(title.size), { bold: true });
  }
  for (const divider of display.dividers) {
    shape(x(divider.x1), y(divider.y) - 0.5, size(divider.x2 - divider.x1), 1, divider.color);
  }

  for (const button of display.boxButtons ?? []) {
    shape(x(button.x), y(button.y), size(button.width), size(button.height), button.fill, corner(size(button.radius), size(button.width), size(button.height)));
    label(button.text, x(button.x), y(button.y), size(button.width), size(button.height), size(button.fontSize), { bold: true, align: "center", color: button.color });
    openPage(button.page, x(button.x), y(button.y), size(button.width), size(button.height));
  }

  if (display.title) {
    const box = display.title.size * 1.5;
    label(display.title.text, x(0), y(display.title.centre - box / 2), size(display.width), size(box), size(display.title.size), { bold: true, align: "center" });
  }

  for (const button of display.buttons) {
    const close = button.type === "close";
    const name = close ? "pf_button_close" : `pf_button_${roundIconSlug(button.icon)}`;
    image(name, close ? titleButtonSvg("close") : roundButtonSvg(button.icon), x(button.x), y(button.y), size(button.size), size(button.size));
    openPage(button.page, x(button.x), y(button.y), size(button.size), size(button.size));
  }

  for (const row of display.rows) {
    const rowTop = y(row.top);
    const rowHeight = size(row.height);
    const labelWidth = Math.max(1, size(row.controlLeft - row.labelX - 8));
    if (row.subtitle) {
      const titleBox = size(row.labelSize * 1.3);
      const subtitleBox = size(row.subtitleSize * 1.3);
      label(row.title, x(row.labelX), y(row.titleCentre) - titleBox / 2, labelWidth, titleBox, size(row.labelSize));
      label(row.subtitle, x(row.labelX), y(row.subtitleCentre) - subtitleBox / 2, labelWidth, subtitleBox, size(row.subtitleSize), { color: row.subtitleColor });
    } else {
      label(row.title, x(row.labelX), rowTop, labelWidth, rowHeight, size(row.labelSize));
    }
    if (row.type === "switch") {
      toggle(row, x(row.x), rowTop, size(row.width), rowHeight);
    } else if (row.type === "dropdown") {
      combo(row, x(row.x), rowTop, size(row.width), rowHeight, size(row.inputSize));
    } else if (row.type === "time") {
      const gap = size(row.timeGap);
      const fieldWidth = (size(row.width) - gap) / 2;
      numeric(row, x(row.x), rowTop, fieldWidth, rowHeight, size(row.inputSize), { variable: row.variable, label: "ure", max: 23 });
      label(":", x(row.x) + fieldWidth, rowTop, gap, rowHeight, size(row.inputSize), { align: "center", color: INK });
      numeric(row, x(row.x) + fieldWidth + gap, rowTop, fieldWidth, rowHeight, size(row.inputSize), { variable: row.minuteVariable, label: "minute", max: 59 });
    } else {
      const unitWidth = row.unit ? size(row.unitWidth) : 0;
      numeric(row, x(row.x), rowTop, size(row.width) - unitWidth, rowHeight, size(row.inputSize));
      if (row.unit) label(row.unit, x(row.x) + size(row.width) - unitWidth, rowTop, unitWidth, rowHeight, size(row.inputSize), { align: "center", color: INK });
    }
  }

  const mlTexts = texts.map((entry) => `     <MLText ${attributes({ id: entry.id, L1: entry.text })}/>`).join("\n");
  const body = [...objects, ...areas].map((entry) => entry.split("\n").map((line) => `  ${line}`).join("\n")).join("\n");
  const page = `<wgtPage projectType="HMI Project" rev="1">
 <object ${attributes({ class: "PageWgt", id: pageName, dataWndSize: "0,70", pageName, pageSize: `${width},${height}`, usedFonts: FONT })}>
  <wgtStyle ${attributes({ x: 0, y: 0, fitToSize: 1, ver: CTOUCH_VERSION.ver, width, height, v: CTOUCH_VERSION.v })}/>
  <object class="PageMLTextMgrWgt" mlFileName="" id="_PageMLTextMgrWgt" mgrType="Page">
   <wgtStyle x="0" y="0" width="0" height="0"/>
   <langs defLangId="L1" curLangId="L1">
    <lang langId="L1" name="Lang1" removable="false" writingsystem="Any" keypads=";;" langCode="en-US" defaultFont="Roboto"/>
   </langs>
   <MLTexts>
${mlTexts}
   </MLTexts>
  </object>
  <object class="GroupSubscribeWgt" id="${pageName}@$GroupSubscrWgt@$0">
   <wgtStyle width="0" x="0" y="0" height="0"/>
  </object>
${body}
 </object>
</wgtPage>
`;

  return {
    page,
    fileName: `${pageName.toLowerCase()}.jmx`,
    images: [...images].map(([name, data]) => ({ name: `images/${name}.svg`, data }))
  };
}
