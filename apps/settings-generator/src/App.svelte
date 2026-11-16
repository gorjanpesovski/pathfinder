<script>
  import { base } from "$app/paths";
  import logo from "./logo.svg";
  import { prefersReducedMotion } from "svelte/motion";
  import { cubicOut } from "svelte/easing";
  import HeaderMenu from "./components/HeaderMenu.svelte";
  import Modal from "./components/Modal.svelte";
  import PageTabs from "./components/PageTabs.svelte";
  import ProjectCrumb from "./components/ProjectCrumb.svelte";
  import { cleanDocumentName, defaultDocumentName, fileNameFor, loadAutosave, parseDocument, saveAutosave, serializeDocument } from "./document.js";
  import { fileAccess, hashText, recallFile, rememberFile } from "./fileStore.js";
  import { loadText, saveText } from "./settings.js";
  import { settingsToCtouch, ctouchSettings, ctouchPageName } from "./ctouch.js";
  import { ROUND_ICONS, ROUND_ICON_NAMES, ROUND_ICON_FILL, ROUND_ICON_BOX, ROUND_BUTTON, roundIcon, roundIconTransform, roundIconTile, roundIconOutline } from "@pathfinder/core/roundIcons.js";
  import { zipFiles } from "@pathfinder/core/export/zip.js";
  import VariablePanel from "@pathfinder/hydronic/components/VariablePanel.svelte";
  import VariableList from "@pathfinder/hydronic/components/VariableList.svelte";
  import { variableName } from "@pathfinder/diagram/variables.js";
  import { History } from "@pathfinder/core/history.svelte.js";
  import { ALIGN_ACTIONS, DISTRIBUTE_ACTIONS } from "@pathfinder/core/tools/align.js";
  import { untrack } from "svelte";

  const version = __APP_VERSIONS__["settings-generator"];

  let padding = $state(40);
  let paddingSettings = $state(40);
  let paddingElements = $state(38);

  const titleFontSize = 32;
  const settingsWidthMax = 1200;
  const shadowMargin = 10;

  const INPUT_FONT_SIZES = [6, 7, 8, 9, 10, 11, 12, 14, 16, 18, 20, 22, 24, 26, 28, 36, 48, 72];

  let rowFontSize = $state(22);
  let subtitleFontSize = $state(16);
  const SUBTITLE_COLOR = "#64748B";
  const SUBTITLE_GAP = 6;
  let sectionTitleSize = $state(24);
  let inputFontSize = $state(20);

  const OBJECT_DISPLAY_MAP = {
    dropdown: {
      path: "SYSTEM.LIBRARY.ATVISE.OBJECTDISPLAYS.Advanced.combobox",
      width: 160,
      height: 40,
      takesFontSize: true,
    },
    value: {
      path: "SYSTEM.LIBRARY.ATVISE.OBJECTDISPLAYS.Advanced.in_out_value",
      width: 160,
      height: 40,
      takesFontSize: true,
    },
    switch: {
      path: "SYSTEM.LIBRARY.PROJECT.OBJECTDISPLAYS.8.%20Kontrola%20in%20Prikaz.Stikalo",
      width: 125,
      height: 65,
      takesFontSize: false,
    },
  };

  const BUTTON_DISPLAY_MAP = {
    close: {
      path: "SYSTEM.LIBRARY.PROJECT.OBJECTDISPLAYS.4.%20Gumbi.Round_Buttons.Close_Popup",
      width: 120,
      height: 120,
    },
    general: {
      path: "SYSTEM.LIBRARY.PROJECT.OBJECTDISPLAYS.4.%20Gumbi.Round_Buttons.Button",
      width: ROUND_ICON_BOX,
      height: ROUND_ICON_BOX,
    },
  };

  const CLOSE_BUTTON = {
    radius: 50 / 120,
    arm: 12.5368 / 120,
    stroke: 3.6328 / 120,
    fill: "#EF4444",
  };


  const ascentRatio = 0.927;
  const centralRatio = (0.927 - 0.244) / 2;
  let elementWidth = $state(240);
  let elementHeight = $state(40);
  const switchAspect = OBJECT_DISPLAY_MAP.switch.width / OBJECT_DISPLAY_MAP.switch.height;
  let switchWidth = $derived(Math.round(elementHeight * switchAspect));

  const settingsShadow = "filter:drop-shadow(0px 5px 5px rgba(0, 0, 0, 0.2))";

  let buildMode = $state("full");
  let isFull = $derived(buildMode === "full");

  let backgroundFill = $state({
    mode: "gradient",
    color: "#E6E9EF",
    from: "#F8FAFC",
    to: "#F1F5F9",
    angle: 0,
    start: 0.0675583,
    end: 1.27408,
  });

  let settingsFill = $state({
    mode: "solid",
    color: "#FFFFFF",
    from: "#FFFFFF",
    to: "#E2E8F0",
    angle: 0,
    start: 0,
    end: 1,
  });

  function gradientAxis(angle, start = 0, end = 1){
    const radians = (angle * Math.PI) / 180;
    const dx = Math.sin(radians);
    const dy = Math.cos(radians);
    return {
      x1: round4(0.5 + dx * (start - 0.5)),
      y1: round4(0.5 + dy * (start - 0.5)),
      x2: round4(0.5 + dx * (end - 0.5)),
      y2: round4(0.5 + dy * (end - 0.5)),
    };
  }

  function fillRef(fill, id){
    return fill.mode === "gradient" ? `url(#${id})` : fill.color;
  }

  let backgroundFillRef = $derived(fillRef(backgroundFill, "background_gradient"));
  let settingsFillRef = $derived(fillRef(settingsFill, "settings_gradient"));

  let settingsTitle = $state("Naslov");
  let settingsBackgroundStroke = $state("#9CA9BF");

  let columns = $state([{ key: 0, sections: [{ key: -1, settings: [] }] }]);
  let boxButtonList = $state([]);
  let gridSize = $state(20);
  const BOX_BUTTON = { width: 240, height: 60, text: "Gumb", fill: "#2563EB", color: "#FFFFFF", fontSize: 22, radius: 10 };

  let buttonsList = $state([]);
  let buttonSize = $state(80);
  let ctouch = $state(ctouchSettings(null));
  let variableNames = $state([]);
  let variablePanel = $state(loadText("autoSettings.variablePanel", "false") === "true");
  $effect(() => saveText("autoSettings.variablePanel", String(variablePanel)));
  let variablesOpen = $state(false);
  let draggingVariable = $state(null);
  let dropTarget = $state(null);
  const TIME_GAP = 28;
  const buttonGap = 12;

  let settingsWidht = $state(600);
  let settingsWidthMin = $derived(paddingSettings * 2 + elementWidth + 80);

  let rowStep = $derived(elementHeight + paddingElements);

  let canvasMargin = $derived(isFull ? padding : shadowMargin);
  let titleY = $derived(canvasMargin);
  let headerHeight = $derived(
    buttonsList.length === 0 ? titleFontSize : Math.max(titleFontSize, ...buttonsList.map(sizeOf))
  );

  function sizeOf(button){
    return button.size > 0 ? button.size : buttonSize;
  }
  let headerCenterY = $derived(titleY + headerHeight / 2);
  let titleBaselineY = $derived(headerCenterY + titleFontSize * centralRatio);
  let settingsX = $derived(canvasMargin);
  let settingsY = $derived(
    isFull ? canvasMargin + headerHeight + canvasMargin : canvasMargin
  );
  let sections = $derived(columns.flatMap((column) => column.sections));
  let boxButtons = $derived(isFull ? boxButtonList : []);
  let buttonsRight = $derived(boxButtons.reduce((most, button) => Math.max(most, button.x + button.width), 0));
  let buttonsBottom = $derived(boxButtons.reduce((most, button) => Math.max(most, button.y + button.height), 0));
  let visibleColumns = $derived(isFull ? columns : [{ key: columns[0].key, sections: columns[0].sections.slice(0, 1) }]);
  let columnWidths = $derived(visibleColumns.map((column) => Math.max(...column.sections.map(sectionWidth))));
  let freeLayout = $derived(isFull && sections.some((section) => Number.isFinite(section.x)));
  let displayWidth = $derived(Math.max(
    freeLayout ? Math.max(...layout.map((entry) => entry.x + entry.width)) + canvasMargin : columnWidths.reduce((sum, width) => sum + width, 0) + (visibleColumns.length - 1) * canvasMargin + canvasMargin * 2,
    buttonsRight + canvasMargin
  ));

  function sectionWidth(section){
    return section.width > 0 ? section.width : settingsWidht;
  }

  function settingId(setting, index, sectionIndex){
    const slug = setting.title
      .normalize("NFKD")
      .replace(/[̀-ͯ]/g, "")
      .replace(/[^\w]+/g, "_")
      .replace(/^_+|_+$/g, "")
      .toLowerCase();
    const prefix = sectionIndex === 0 ? "" : `section${sectionIndex + 1}_`;
    return `${prefix}${slug || "setting"}_${index + 1}`;
  }

  let layout = $derived.by(() => {
    const entries = [];
    let x = settingsX;
    visibleColumns.forEach((column, columnIndex) => {
      let y = settingsY;
      column.sections.forEach((section) => {
        const width = sectionWidth(section);
        const contentLeft = (freeLayout && Number.isFinite(section.x) ? section.x : x) + paddingSettings;
        const contentRight = contentLeft + width - paddingSettings * 2;
        const sectionIndex = entries.length;
        const count = section.settings.length;
        const title = (section.title ?? "").trim();
        const titleBox = title ? Math.round(sectionTitleSize * 1.25) : 0;
        const header = title ? titleBox + (count ? paddingElements : 0) : 0;
        const height = paddingSettings * 2 + header + (count === 0 ? 0 : count * elementHeight + (count - 1) * paddingElements);
        const left = freeLayout && Number.isFinite(section.x) ? section.x : x;
        const sectionTop = freeLayout && Number.isFinite(section.y) ? section.y : y;
        const rows = section.settings.map((setting, index) => {
          const top = sectionTop + paddingSettings + header + index * rowStep;
          const width = setting.type === "switch" ? switchWidth : elementWidth;
          const unit = setting.type === "value" ? (setting.unit ?? "").trim() : "";
          const subtitle = (setting.subtitle ?? "").trim();
          const centre = top + elementHeight / 2;
          const titleCentre = subtitle ? centre - (subtitleFontSize * 1.25 + SUBTITLE_GAP) / 2 : centre;
          const subtitleCentre = centre + (rowFontSize * 1.2 + SUBTITLE_GAP) / 2;
          return {
            setting,
            id: settingId(setting, index, sectionIndex),
            top,
            width,
            unit,
            unitWidth: unit ? Math.round(unit.length * inputFontSize * 0.6 + 12) : 0,
            x: contentRight - width,
            labelX: contentLeft,
            subtitle,
            titleCentre,
            subtitleCentre,
            baselineY: round4(titleCentre + rowFontSize * centralRatio),
            subtitleBaselineY: round4(subtitleCentre + subtitleFontSize * centralRatio),
            dividerY: top - paddingElements / 2,
          };
        });
        entries.push({ section, column, index: sectionIndex, x: left, y: sectionTop, width, height, rows, contentLeft, contentRight, title, titleBox, header, titleTop: sectionTop + paddingSettings, titleDividerY: title && count ? sectionTop + paddingSettings + titleBox + paddingElements / 2 : null, titleBaselineY: round4(sectionTop + paddingSettings + titleBox / 2 + sectionTitleSize * centralRatio) });
        y += height + canvasMargin;
      });
      x += columnWidths[columnIndex] + canvasMargin;
    });
    return entries;
  });

  let columnEnds = $derived(visibleColumns.map((column) => {
    const entries = layout.filter((entry) => entry.column.key === column.key);
    const last = entries[entries.length - 1];
    return { column, x: last.x, width: last.width, bottom: last.y + last.height };
  }));

  let displayHeight = $derived(Math.max(Math.max(...layout.map((entry) => entry.y + entry.height)) + canvasMargin, buttonsBottom + canvasMargin));

  let buttons = $derived.by(() => {
    if (!isFull) return [];
    let taken = { left: 0, right: 0 };
    return buttonsList.map((button, index) => {
      const size = sizeOf(button);
      const inset = taken[button.side];
      taken[button.side] += size + buttonGap;
      return {
        button,
        id: `${button.type}_button_${index + 1}`,
        size,
        x: button.side === "left"
          ? settingsX + inset
          : displayWidth - canvasMargin - size - inset,
        y: headerCenterY - size / 2,
      };
    });
  });

  function readHex(event, current){
    const value = event.currentTarget.value.trim();
    const next = /^#[0-9a-fA-F]{6}$/.test(value) ? value.toUpperCase() : current;
    event.currentTarget.value = next;
    return next;
  }

  function escapeXml(value){
    return String(value)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function round4(value){
    return Number(value.toFixed(4));
  }

  function buildDefs(){
    const gradients = [
      [backgroundFill, "background_gradient", isFull],
      [settingsFill, "settings_gradient", true],
    ]
      .filter(([fill, , include]) => include && fill.mode === "gradient")
      .map(([fill, id]) => {
        const axis = gradientAxis(fill.angle, fill.start, fill.end);
        return `<linearGradient gradientUnits="objectBoundingBox" id="${id}" x1="${axis.x1}" x2="${axis.x2}" y1="${axis.y1}" y2="${axis.y2}">
      <stop offset="0" stop-color="${fill.from}"/>
      <stop offset="1" stop-color="${fill.to}"/>
    </linearGradient>`;
      });

    return gradients.length === 0
      ? "<defs/>"
      : `<defs>\n    ${gradients.join("\n    ")}\n  </defs>`;
  }

  // Every display atvise writes itself carries an empty ecmascript node, and so
  // does the Auto AHU generator. Leaving it out is what breaks re-saving: the
  // first save takes, but reopening and editing the display gives Builder no
  // script node to write back to, and the save is refused.
  const ATVISE_SCRIPT = `<script atv:desc="" atv:name="" type="text/ecmascript"/>`;

  function rowLabels(entry, row, id){
    const title = `<text atv:refpx="${entry.contentLeft}" atv:refpy="${row.baselineY}" fill="#1E293B" font-family="Roboto" font-size="${rowFontSize}" id="${id}_title" text-anchor="start" x="${entry.contentLeft}" y="${row.baselineY}">${escapeXml(row.setting.title)}</text>`;
    if (!row.subtitle) return title;
    return `${title}
  <text atv:refpx="${entry.contentLeft}" atv:refpy="${row.subtitleBaselineY}" fill="${SUBTITLE_COLOR}" font-family="Roboto" font-size="${subtitleFontSize}" id="${id}_subtitle" text-anchor="start" x="${entry.contentLeft}" y="${row.subtitleBaselineY}">${escapeXml(row.subtitle)}</text>`;
  }

  function buildAtviseSvg(){
    const sectionObjects = layout.map((entry) => {
      const suffix = entry.index === 0 ? "" : `_${entry.index + 1}`;
      const box = `<rect atv:refpx="${entry.x + entry.width / 2}" atv:refpy="${entry.y + entry.height / 2}" fill="${settingsFillRef}" height="${entry.height}" id="settings_background${suffix}" rx="10" ry="10" stroke="${settingsBackgroundStroke}" stroke-width="1" style="${settingsShadow}" width="${entry.width}" x="${entry.x}" y="${entry.y}"/>`;
      const background = entry.title
        ? `${box}\n  <text atv:refpx="${entry.contentLeft}" atv:refpy="${entry.titleBaselineY}" fill="#1E293B" font-family="Roboto" font-size="${sectionTitleSize}" font-weight="bold" id="section_title${suffix}" text-anchor="start" x="${entry.contentLeft}" y="${entry.titleBaselineY}">${escapeXml(entry.title)}</text>${entry.titleDividerY === null ? "" : `\n  <line fill="none" id="section_title${suffix}_divider" stroke="#E2E8F0" stroke-width="1" x1="${entry.contentLeft}" x2="${entry.contentRight}" y1="${entry.titleDividerY}" y2="${entry.titleDividerY}"/>`}`
        : box;
      const objects = entry.rows.map((row, index) => {
        const id = escapeXml(row.id);
        if (row.setting.type === "time") {
          const display = OBJECT_DISPLAY_MAP.value;
          const fieldWidth = (row.width - TIME_GAP) / 2;
          const scaleX = round4(fieldWidth / display.width);
          const scaleY = round4(elementHeight / display.height);
          const divider = index === 0
            ? ""
            : `<line fill="none" id="${id}_divider" stroke="#E2E8F0" stroke-width="1" x1="${entry.contentLeft}" x2="${entry.contentRight}" y1="${row.dividerY}" y2="${row.dividerY}"/>\n  `;
          const label = rowLabels(entry, row, id);
          const field = (suffix, left) => `<svg atv:refpx="${left + fieldWidth / 2}" atv:refpy="${row.top + elementHeight / 2}" height="${display.height}" id="${id}_${suffix}" transform="matrix(${scaleX},0,0,${scaleY},0,0)" width="${display.width}" x="${round4(left / scaleX)}" xlink:href="${display.path}" y="${round4(row.top / scaleY)}"><atv:argument name="fontSize" value="${inputFontSize}"/></svg>`;
          const colonX = row.x + fieldWidth + TIME_GAP / 2;
          const colonY = round4(row.top + elementHeight / 2 + inputFontSize * centralRatio);
          const colon = `<text atv:refpx="${colonX}" atv:refpy="${colonY}" fill="#1E293B" font-family="Roboto" font-size="${inputFontSize}" id="${id}_colon" text-anchor="middle" x="${colonX}" y="${colonY}">:</text>`;
          return `${divider}${label}\n  ${field("hours", row.x)}\n  ${colon}\n  ${field("minutes", row.x + fieldWidth + TIME_GAP)}`;
        }
        const display = OBJECT_DISPLAY_MAP[row.setting.type];
        const fieldWidth = row.width;
        const scaleX = round4(fieldWidth / display.width);
        const scaleY = round4(elementHeight / display.height);
        const divider = index === 0
          ? ""
          : `<line fill="none" id="${id}_divider" stroke="#E2E8F0" stroke-width="1" x1="${entry.contentLeft}" x2="${entry.contentRight}" y1="${row.dividerY}" y2="${row.dividerY}"/>\n  `;
        const label = rowLabels(entry, row, id);
        const args = [
          display.takesFontSize ? `<atv:argument name="fontSize" value="${inputFontSize}"/>` : "",
          row.unit ? `<atv:argument name="unit" value="${escapeXml(`T{${row.unit}}`)}"/>` : ""
        ].join("");
        const placedX = round4(row.x / scaleX);
        const placedY = round4(row.top / scaleY);
        const openTag = `<svg atv:refpx="${row.x + fieldWidth / 2}" atv:refpy="${row.top + elementHeight / 2}" height="${display.height}" id="${id}" transform="matrix(${scaleX},0,0,${scaleY},0,0)" width="${display.width}" x="${placedX}" xlink:href="${display.path}" y="${placedY}"`;
        const control = args ? `${openTag}>${args}</svg>` : `${openTag}/>`;
        return `${divider}${label}\n  ${control}`;
      }).join("\n  ");
      return [background, objects].filter(Boolean).join("\n  ");
    }).join("\n  ");

    const buttonObjects = buttons.map((entry) => {
      const display = BUTTON_DISPLAY_MAP[entry.button.type];
      const scale = round4(entry.size / display.width);
      const icon = roundIcon(entry.button.icon);
      const args = entry.button.type === "close" ? "" : `<atv:argument name="animation_type" value="Background"/><atv:argument name="hover_color" value="${icon === "Back" ? "#A32A3A" : "#2A7A53"}"/><atv:argument name="icon_type" value="${escapeXml(icon)}"/>`;
      const open = `<svg atv:refpx="${entry.x + entry.size / 2}" atv:refpy="${entry.y + entry.size / 2}" height="${display.height}" id="${entry.id}" transform="matrix(${scale},0,0,${scale},0,0)" width="${display.width}" x="${round4(entry.x / scale)}" xlink:href="${display.path}" y="${round4(entry.y / scale)}"`;
      return args ? `${open}>${args}</svg>` : `${open}/>`;
    }).join("\n  ");

    const body = [
      isFull
        ? `<rect atv:refpx="${displayWidth / 2}" atv:refpy="${displayHeight / 2}" fill="${backgroundFillRef}" height="${displayHeight}" id="background" width="${displayWidth}" x="0" y="0"/>`
        : "",
      isFull
        ? `<text atv:refpx="${displayWidth / 2}" atv:refpy="${titleBaselineY}" fill="#1E293B" font-family="Roboto" font-size="${titleFontSize}" font-weight="bold" id="title" text-anchor="middle" x="${displayWidth / 2}" y="${titleBaselineY}">${escapeXml(settingsTitle)}</text>`
        : "",
      buttonObjects,
      sectionObjects,
      boxButtons.map((button, index) => {
        const id = `button_${index + 1}`;
        const cx = button.x + button.width / 2;
        const cy = button.y + button.height / 2;
        const baseline = round4(cy + button.fontSize * centralRatio);
        return `<rect atv:refpx="${cx}" atv:refpy="${cy}" fill="${button.fill}" height="${button.height}" id="${id}" rx="${button.radius}" ry="${button.radius}" width="${button.width}" x="${button.x}" y="${button.y}"/>\n  <text atv:refpx="${cx}" atv:refpy="${baseline}" fill="${button.color}" font-family="Roboto" font-size="${button.fontSize}" font-weight="bold" id="${id}_text" text-anchor="middle" x="${cx}" y="${baseline}">${escapeXml(button.text)}</text>`;
      }).join("\n  "),
    ].filter(Boolean).join("\n  ");

    return `<?xml version='1.0' encoding='UTF-8' standalone='no'?>
<svg height="${displayHeight}" version="1.2" width="${displayWidth}" xmlns="http://www.w3.org/2000/svg" xmlns:atv="http://webmi.atvise.com/2007/svgext" xmlns:cc="http://creativecommons.org/ns#" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:inkscape="http://www.inkscape.org/namespaces/inkscape" xmlns:ns1="http://sozi.baierouge.fr" xmlns:rdf="http://www.w3.org/1999/02/22-rdf-syntax-ns#" xmlns:sketch="http://www.bohemiancoding.com/sketch/ns" xmlns:sodipodi="http://sodipodi.sourceforge.net/DTD/sodipodi-0.dtd" xmlns:svg="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink">
  ${buildDefs()}
  <metadata>
    <atv:gridconfig enabled="true" gridstyle="lines" height="20" width="20"/>
    <atv:snapconfig enabled="true" height="10" width="10"/>
  </metadata>
  ${ATVISE_SCRIPT}
  ${body}
</svg>`;
  }

  function appear(node, { duration = 240, dy = 6, delay = 0 } = {}) {
    if (prefersReducedMotion.current) return { duration: 0 };
    return {
      delay,
      duration,
      easing: cubicOut,
      css: (t, u) => `opacity: ${t}; transform: translate(0, ${u * dy}px);`
    };
  }

  async function handleConfiguration(){
    try {
      await navigator.clipboard.writeText(buildAtviseSvg());
      showFileNotice("atvise display copied to the clipboard");
    } catch (err) {
      showFileNotice(`Could not copy: ${err.message}`);
    }
  }

  function ctouchPage(name = ctouchPageName(activePageName) || "page1"){
    const rows = layout.flatMap((entry) => entry.rows.map((row) => ({
      title: row.setting.title,
      type: row.setting.type,
      contentLeft: entry.contentLeft,
      variable: (row.setting.variable ?? "").trim(),
      minuteVariable: (row.setting.minuteVariable ?? "").trim(),
      timeGap: TIME_GAP,
      options: row.setting.options ?? "",
      decimals: row.setting.decimals ?? 1,
      min: Number.isFinite(row.setting.min) ? row.setting.min : null,
      max: Number.isFinite(row.setting.max) ? row.setting.max : null,
      unit: row.unit,
      unitWidth: row.unitWidth,
      labelX: row.labelX,
      x: row.x,
      width: row.width,
      top: row.top,
      height: elementHeight,
      controlLeft: row.x,
      controlRight: entry.contentRight,
      labelSize: rowFontSize,
      titleCentre: row.titleCentre,
      subtitle: row.subtitle,
      subtitleCentre: row.subtitleCentre,
      subtitleSize: subtitleFontSize,
      subtitleColor: SUBTITLE_COLOR,
      inputSize: inputFontSize
    })));
    const display = {
      width: displayWidth,
      height: displayHeight,
      backgroundColor: isFull ? (backgroundFill.mode === "gradient" ? backgroundFill.from : backgroundFill.color) : "#FFFFFF",
      boxButtons: boxButtons.map((button) => ({ ...button })),
      panels: layout.map((entry) => ({ x: entry.x, y: entry.y, width: entry.width, height: entry.height, radius: 10, fill: settingsFill.mode === "gradient" ? settingsFill.from : settingsFill.color, stroke: settingsBackgroundStroke })),
      sectionTitles: layout.filter((entry) => entry.title).map((entry) => ({ text: entry.title, x: entry.contentLeft, y: entry.titleTop, width: entry.contentRight - entry.contentLeft, height: entry.titleBox, size: sectionTitleSize })),
      dividers: layout.flatMap((entry) => [
        ...(entry.titleDividerY === null ? [] : [{ x1: entry.contentLeft, x2: entry.contentRight, y: entry.titleDividerY, color: "#E2E8F0" }]),
        ...entry.rows.slice(1).map((row) => ({ x1: entry.contentLeft, x2: entry.contentRight, y: row.dividerY, color: "#E2E8F0" }))
      ]),
      title: isFull ? { text: settingsTitle, centre: headerCenterY, size: titleFontSize } : null,
      buttons: buttons.map((entry) => ({ type: entry.button.type, icon: roundIcon(entry.button.icon), page: entry.button.page ?? "", x: entry.x, y: entry.y, size: entry.size })),
      rows
    };
    return settingsToCtouch(display, { ...ctouch, name });
  }

  async function copyCtouch(){
    try {
      await navigator.clipboard.writeText(ctouchPage().page);
      showFileNotice("c.touch page copied to the clipboard");
    } catch (err) {
      showFileNotice(`Could not copy: ${err.message}`);
    }
  }

  function allCtouchImages(){
    const start = activePage;
    const found = new Map();
    for (const page of [...pages]) {
      selectPage(page.id);
      for (const entry of ctouchPage().images) found.set(entry.name, entry.data);
    }
    selectPage(start);
    return [...found].map(([name, data]) => ({ name, data }));
  }

  function downloadZip(files, fileName){
    const url = URL.createObjectURL(zipFiles(files));
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = fileName;
    document.body.append(anchor);
    anchor.click();
    anchor.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  function downloadCtouchPages(){
    const start = activePage;
    const taken = new Set();
    const files = [];
    for (const page of [...pages]) {
      selectPage(page.id);
      const base = ctouchPageName(page.name) || "page";
      let name = base;
      for (let index = 2; taken.has(name); index += 1) name = `${base}_${index}`;
      taken.add(name);
      const result = ctouchPage(name);
      files.push({ name: result.fileName, data: result.page });
    }
    selectPage(start);
    downloadZip(files, "auto-settings-ctouch-pages.zip");
    showFileNotice(`Downloaded ${files.length} c.touch page${files.length === 1 ? "" : "s"}`);
  }

  function downloadCtouchImages(){
    const images = allCtouchImages();
    const result = { images };
    const blob = zipFiles(images.map((entry) => ({ name: entry.name.replace(/^images\//, ""), data: entry.data })));
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = "auto-settings-ctouch-images.zip";
    document.body.append(anchor);
    anchor.click();
    anchor.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    showFileNotice(`Downloaded ${result.images.length} c.touch image${result.images.length === 1 ? "" : "s"}`);
  }

  let variableUse = $derived.by(() => {
    const use = new Map();
    const note = (name, label) => {
      if (!name) return;
      if (!use.has(name)) use.set(name, []);
      use.get(name).push(label);
    };
    for (const page of pages) {
      const source = page.id === activePage ? columns : columnsOf(page.data);
      for (const column of source) {
        for (const section of column.sections) {
          for (const setting of section.settings) {
            note(setting.variable, setting.title || "Setting");
            note(setting.minuteVariable, `${setting.title || "Setting"} (minutes)`);
          }
        }
      }
    }
    return use;
  });

  function addVariables(found){
    variableNames = [...new Set([...variableNames, ...found.map(variableName).filter(Boolean)])];
  }

  function dropField(event, setting){
    if (setting.type !== "time" || !previewSvg) return "variable";
    const row = findRow(setting.key);
    if (!row) return "variable";
    return toSvgPoint(event.clientX, event.clientY).x > row.x + row.width / 2 ? "minuteVariable" : "variable";
  }

  function overVariable(event, setting){
    if (!draggingVariable) return;
    event.preventDefault();
    event.dataTransfer.dropEffect = "link";
    dropTarget = { key: setting.key, field: dropField(event, setting) };
  }

  function dropVariable(event, setting){
    const name = event.dataTransfer.getData("application/x-pathfinder-variable") || draggingVariable;
    if (!name) return;
    event.preventDefault();
    setting[dropField(event, setting)] = name;
    dropTarget = null;
    draggingVariable = null;
    showFileNotice(`Linked ${name} to ${setting.title || "the setting"}`);
  }

  const SETTING_TYPES = [
    { id: "value", label: "Value" },
    { id: "dropdown", label: "Dropdown" },
    { id: "switch", label: "Switch" },
    { id: "time", label: "Time" },
  ];

  const BUTTON_TYPES = [
    { id: "close", label: "Close window" },
    { id: "general", label: "Round button" },
  ];

  const DRAG_THRESHOLD = 6;
  const MARKER_RADIUS = 11;
  const HANDLE_WIDTH = 14;

  let nextKey = 1;
  let previewSvg = $state(null);
  let viewer = $state(null);
  let viewportTick = $state(0);
  let picker = $state(null);
  let selected = $state(null);
  let editingTitle = $state(false);
  let editingLabel = $state(null);
  let settingsOpen = $state(false);
  let hovered = null;
  let press = null;
  let resizing = $state(null);
  let dragging = $state(null);
  let guides = $state([]);
  const ALIGN_DISTANCE = 8;
  let moving = $state(null);
  let adding = $state(null);

  function findSetting(key){
    for (const section of sections) {
      const setting = section.settings.find((entry) => entry.key === key);
      if (setting) return { section, setting };
    }
    return null;
  }

  function findRow(key){
    for (const entry of layout) {
      const row = entry.rows.find((candidate) => candidate.setting.key === key);
      if (row) return row;
    }
    return null;
  }

  let panelWidth = $state(326);
  let panelHeight = $state(0);
  let selectedKeys = $derived(selected?.kind === "setting" ? selected.keys ?? [selected.key] : []);
  let selectedRows = $derived(selectedKeys.map(findRow).filter(Boolean));
  let selectedRow = $derived(selectedRows.at(-1) ?? null);
  let selectedSectionKeys = $derived(selected?.kind === "section" ? selected.keys ?? [selected.key] : []);
  let selectedSections = $derived(layout.filter((entry) => selectedSectionKeys.includes(entry.section.key)));
  let selectedEntry = $derived(selectedRow ? layout.find((entry) => entry.rows.includes(selectedRow)) ?? null : null);

  function sidePlace(x1, x2, y){
    const start = toLocal(x1, y);
    const end = toLocal(x2, y);
    const roomRight = end.left + 12 + panelWidth <= viewer.clientWidth - 8;
    return {
      left: roomRight ? end.left + 12 : Math.max(8, start.left - 12 - panelWidth),
      top: Math.max(8, Math.min(start.top, viewer.clientHeight - panelHeight - 8))
    };
  }

  function labelPlace(row){
    const under = toLocal(row.labelX, (row.subtitle ? row.subtitleBaselineY : row.baselineY) + 8);
    const over = toLocal(row.labelX, row.top);
    const left = Math.max(8, Math.min(under.left - 8, viewer.clientWidth - panelWidth - 8));
    const below = under.top + 6;
    const top = below + panelHeight <= viewer.clientHeight - 8 ? below : Math.max(8, over.top - panelHeight - 6);
    return { left, top };
  }

  function sharedSetting(field, fallback){
    const values = selectedRows.map((row) => row.setting[field] ?? fallback);
    return values.every((value) => value === values[0]) ? values[0] : undefined;
  }

  function setSelected(field, value){
    for (const row of selectedRows) row.setting[field] = value;
  }

  function removeSelected(){
    for (const key of selectedKeys) removeSetting(key);
    selected = null;
  }
  let labelRow = $derived(editingLabel === null ? null : findRow(editingLabel));
  let selectedButton = $derived(selected?.kind === "button" ? buttons.find((entry) => entry.button.key === selected.key) ?? null : null);
  let selectedBox = $derived(selected?.kind === "box" ? boxButtons.find((entry) => entry.key === selected.key) ?? null : null);

  let insertSlots = $derived(layout.flatMap((entry) => {
    const x = entry.x + entry.width / 2;
    const slot = (index, y) => ({ id: `${entry.section.key}:${index}`, section: entry.section, index, x, y });
    if (entry.rows.length === 0) return [slot(0, entry.title ? entry.y + entry.height - paddingSettings / 2 : entry.y + entry.height / 2)];
    return [
      slot(0, entry.titleDividerY ?? entry.y + paddingSettings / 2),
      ...entry.rows.slice(1).map((row, index) => slot(index + 1, row.dividerY)),
      slot(entry.rows.length, entry.y + entry.height - paddingSettings / 2),
    ];
  }));

  let buttonSlots = $derived.by(() => {
    if (!isFull) return [];
    const used = (side) => buttonsList.filter((button) => button.side === side).reduce((sum, button) => sum + sizeOf(button) + buttonGap, 0);
    return [
      { side: "left", x: settingsX + used("left") + buttonSize / 2, y: headerCenterY },
      { side: "right", x: displayWidth - canvasMargin - used("right") - buttonSize / 2, y: headerCenterY },
    ];
  });

  function toLocal(x, y){
    viewportTick;
    displayWidth;
    displayHeight;
    const matrix = previewSvg.getScreenCTM();
    const frame = viewer.getBoundingClientRect();
    return { left: matrix.a * x + matrix.e - frame.left, top: matrix.d * y + matrix.f - frame.top, scale: matrix.a };
  }

  function toSvgY(clientY){
    const matrix = previewSvg.getScreenCTM();
    return (clientY - matrix.f) / matrix.d;
  }

  function toSvgPoint(clientX, clientY){
    const matrix = previewSvg.getScreenCTM();
    return { x: (clientX - matrix.e) / matrix.a, y: (clientY - matrix.f) / matrix.d };
  }

  function snap(value){
    return Math.round(value / gridSize) * gridSize;
  }


  function closeOverlays(){
    adding = null;
    picker = null;
    selected = null;
    editingTitle = false;
    editingLabel = null;
  }

  function openPicker(next){
    selected = null;
    editingTitle = false;
    editingLabel = null;
    picker = picker?.side === next.side ? null : next;
  }

  function insertSetting(section, index){
    closeOverlays();
    section.settings.splice(index, 0, { key: nextKey++, title: "Title", type: "dropdown", value: "", variable: "", options: "", decimals: 1 });
  }

  function openAdd(event){
    if (!isFull || event.button !== 0) return;
    if (adding || selected || picker || editingTitle || editingLabel !== null) {
      closeOverlays();
      return;
    }
    const point = toSvgPoint(event.clientX, event.clientY);
    const place = { x: Math.max(0, snap(point.x)), y: Math.max(0, snap(point.y)) };
    adding = { x: point.x, y: point.y, column: null, place };
  }

  function openAddBelow(end){
    closeOverlays();
    const x = end.x + end.width / 2;
    const y = end.bottom + canvasMargin / 2;
    adding = { x, y, column: end.column, place: { x: Math.max(0, snap(end.x)), y: Math.max(0, snap(end.bottom + canvasMargin)) } };
  }

  function addElement(kind){
    const at = adding;
    adding = null;
    if (!at) return;
    if (kind === "section") {
      if (at.column) addSection(at.column);
      else addColumn("right");
      return;
    }
    const button = { key: nextKey++, kind: "button", x: at.place.x, y: at.place.y, ...BOX_BUTTON };
    boxButtonList.push(button);
    selected = { kind: "box", key: button.key };
  }

  function addSection(column){
    closeOverlays();
    const last = column.sections[column.sections.length - 1];
    const section = { key: nextKey++, width: last ? sectionWidth(last) : settingsWidht, settings: [] };
    const entry = last ? layout.find((candidate) => candidate.section.key === last.key) : null;
    if (freeLayout && entry) {
      section.x = entry.x;
      section.y = snap(entry.y + entry.height + canvasMargin);
    }
    column.sections.push(section);
  }

  function addColumn(side){
    closeOverlays();
    const column = { key: nextKey++, sections: [{ key: nextKey++, settings: [] }] };
    if (freeLayout) {
      const fresh = column.sections[0];
      if (side === "left") {
        for (const entry of layout) entry.section.x = entry.x + settingsWidht + canvasMargin;
        fresh.x = settingsX;
      } else {
        fresh.x = Math.max(...layout.map((entry) => entry.x + entry.width)) + canvasMargin;
      }
      fresh.y = settingsY;
    }
    if (side === "left") columns.unshift(column);
    else columns.push(column);
  }

  function removeSection(key){
    if (columns.reduce((sum, column) => sum + column.sections.length, 0) < 2) return;
    const column = columns.find((candidate) => candidate.sections.some((section) => section.key === key));
    const index = column.sections.findIndex((section) => section.key === key);
    if (column.sections[index].settings.length && !window.confirm("Remove this settings section and its settings?")) return;
    closeOverlays();
    column.sections.splice(index, 1);
    if (column.sections.length === 0) columns.splice(columns.indexOf(column), 1);
  }

  function removeElement(key){
    const index = boxButtonList.findIndex((button) => button.key === key);
    if (index < 0) return;
    closeOverlays();
    boxButtonList.splice(index, 1);
  }

  function pressElement(event, element){
    if (event.button !== 0 || !isFull) return;
    event.preventDefault();
    moving = { key: element.key, element, clientX: event.clientX, clientY: event.clientY, scale: previewSvg.getScreenCTM().a, originX: element.x, originY: element.y, moved: false };
  }

  function groupBox(entries){
    const x = Math.min(...entries.map((entry) => entry.x));
    const y = Math.min(...entries.map((entry) => entry.y));
    return {
      x,
      y,
      width: Math.max(...entries.map((entry) => entry.x + entry.width)) - x,
      height: Math.max(...entries.map((entry) => entry.y + entry.height)) - y
    };
  }

  function quietOverlays(){
    adding = null;
    picker = null;
    editingTitle = false;
    editingLabel = null;
  }

  function pressSection(event, entry){
    if (event.button !== 0 || !isFull) return;
    event.preventDefault();
    const key = entry.section.key;
    moving = {
      kind: "section",
      key,
      additive: event.ctrlKey || event.metaKey || event.shiftKey,
      wasSelected: selectedSectionKeys.includes(key),
      clientX: event.clientX,
      clientY: event.clientY,
      scale: previewSvg.getScreenCTM().a,
      moved: false
    };
  }

  function startSectionMove(){
    const keys = moving.wasSelected ? selectedSectionKeys : moving.additive ? [...selectedSectionKeys, moving.key] : [moving.key];
    if (!freeLayout) pinSections();
    quietOverlays();
    selected = { kind: "section", key: moving.key, keys };
    const entries = layout.filter((entry) => keys.includes(entry.section.key));
    moving.items = entries.map((entry) => ({ section: entry.section, originX: entry.x, originY: entry.y }));
    moving.box = groupBox(entries);
  }

  function clickSection(){
    const { key, additive, wasSelected } = moving;
    quietOverlays();
    if (additive) {
      const keys = wasSelected ? selectedSectionKeys.filter((entry) => entry !== key) : [...selectedSectionKeys, key];
      selected = keys.length ? { kind: "section", key: keys.at(-1), keys } : null;
    } else {
      selected = wasSelected && selectedSectionKeys.length === 1 ? null : { kind: "section", key, keys: [key] };
    }
  }

  function alignSections(mode){
    if (!freeLayout) pinSections();
    const entries = selectedSections;
    const box = groupBox(entries);
    for (const entry of entries) {
      if (mode === "left") entry.section.x = box.x;
      else if (mode === "centre") entry.section.x = Math.round(box.x + box.width / 2 - entry.width / 2);
      else if (mode === "right") entry.section.x = box.x + box.width - entry.width;
      else if (mode === "top") entry.section.y = box.y;
      else if (mode === "middle") entry.section.y = Math.round(box.y + box.height / 2 - entry.height / 2);
      else if (mode === "bottom") entry.section.y = box.y + box.height - entry.height;
    }
  }

  function distributeSections(axis){
    if (!freeLayout) pinSections();
    const size = axis === "x" ? "width" : "height";
    const entries = [...selectedSections].sort((a, b) => a[axis] - b[axis]);
    const box = groupBox(entries);
    const gap = (box[size] - entries.reduce((sum, entry) => sum + entry[size], 0)) / (entries.length - 1);
    let cursor = box[axis];
    for (const entry of entries) {
      entry.section[axis] = Math.round(cursor);
      cursor += entry[size] + gap;
    }
  }

  function setSectionWidth(value){
    if (!Number.isFinite(value)) return;
    const width = Math.max(settingsWidthMin, Math.min(settingsWidthMax, Math.round(value)));
    for (const entry of selectedSections) entry.section.width = width;
  }

  function pinSections(){
    for (const entry of layout) {
      entry.section.x = entry.x;
      entry.section.y = entry.y;
    }
  }

  function autoLayout(){
    for (const section of sections) {
      delete section.x;
      delete section.y;
    }
    closeOverlays();
  }

  function alignAxis(start, length, targets, tolerance){
    let best = null;
    for (const line of targets) {
      for (const offset of [0, length / 2, length]) {
        const shift = line - (start + offset);
        if (Math.abs(shift) <= tolerance && (!best || Math.abs(shift) < Math.abs(best.shift))) best = { shift, line };
      }
    }
    return best;
  }

  function placeSection(event){
    const moved = new Set(moving.items.map((item) => item.section.key));
    const entry = moving.box;
    const others = [
      ...layout.filter((candidate) => !moved.has(candidate.section.key)).map((candidate) => ({ x: candidate.x, y: candidate.y, width: candidate.width, height: candidate.height })),
      ...boxButtons.map((button) => ({ x: button.x, y: button.y, width: button.width, height: button.height }))
    ];
    const tolerance = ALIGN_DISTANCE / moving.scale;
    const rawX = entry.x + (event.clientX - moving.clientX) / moving.scale;
    const rawY = entry.y + (event.clientY - moving.clientY) / moving.scale;
    const alignX = alignAxis(rawX, entry.width, others.flatMap((box) => [box.x, box.x + box.width / 2, box.x + box.width]), tolerance);
    const alignY = alignAxis(rawY, entry.height, others.flatMap((box) => [box.y, box.y + box.height / 2, box.y + box.height]), tolerance);
    const shiftX = Math.max(0, alignX ? rawX + alignX.shift : snap(rawX)) - entry.x;
    const shiftY = Math.max(0, alignY ? rawY + alignY.shift : snap(rawY)) - entry.y;
    for (const item of moving.items) {
      item.section.x = round4(item.originX + shiftX);
      item.section.y = round4(item.originY + shiftY);
    }
    guides = [
      ...(alignX ? [{ axis: "x", at: alignX.line }] : []),
      ...(alignY ? [{ axis: "y", at: alignY.line }] : [])
    ];
  }

  function pressBoxResize(event, element){
    if (event.button !== 0) return;
    event.preventDefault();
    event.stopPropagation();
    closeOverlays();
    resizing = { box: element, clientX: event.clientX, clientY: event.clientY, scale: previewSvg.getScreenCTM().a, startWidth: element.width, startHeight: element.height };
  }

  function addButtonOn(side, type){
    buttonsList.push({ key: nextKey++, type, side });
    picker = null;
  }

  function removeSetting(key){
    const found = findSetting(key);
    if (found) found.section.settings.splice(found.section.settings.indexOf(found.setting), 1);
    if (selected?.key === key) selected = null;
    if (editingLabel === key) editingLabel = null;
  }

  function removeButton(key){
    const index = buttonsList.findIndex((button) => button.key === key);
    if (index >= 0) buttonsList.splice(index, 1);
    if (selected?.key === key) selected = null;
  }

  function selectButton(key){
    picker = null;
    editingTitle = false;
    editingLabel = null;
    selected = selected?.key === key ? null : { kind: "button", key };
  }

  function pressRow(event, entry, row){
    if (event.button !== 0) return;
    press = {
      key: row.setting.key,
      section: entry.section,
      part: event.target.closest?.("[data-part]")?.dataset.part ?? null,
      clientY: event.clientY,
      startY: toSvgY(event.clientY),
      startTop: row.top,
      additive: event.ctrlKey || event.metaKey || event.shiftKey,
      moved: false
    };
  }

  function pressResize(event, section, side){
    if (event.button !== 0) return;
    event.preventDefault();
    event.stopPropagation();
    const group = selectedSectionKeys.length > 1 && selectedSectionKeys.includes(section.key) ? selectedSections.map((entry) => entry.section) : [section];
    if (group.length > 1) quietOverlays();
    else closeOverlays();
    resizing = { side, clientX: event.clientX, scale: previewSvg.getScreenCTM().a, sections: group.map((item) => ({ section: item, startWidth: sectionWidth(item), startX: item.x })) };
  }

  function movePointer(event){
    if ((moving || resizing || press) && history.gestureStart === null) history.beginGesture();
    if (resizing?.box) {
      const box = resizing.box;
      box.width = Math.max(gridSize, snap(resizing.startWidth + (event.clientX - resizing.clientX) / resizing.scale));
      box.height = Math.max(gridSize, snap(resizing.startHeight + (event.clientY - resizing.clientY) / resizing.scale));
      return;
    }
    if (resizing) {
      const delta = (event.clientX - resizing.clientX) / resizing.scale * (resizing.side === "right" ? 1 : -1) * (isFull ? 1 : 2);
      for (const item of resizing.sections) {
        const width = Math.round((item.startWidth + delta) / 10) * 10;
        item.section.width = Math.max(settingsWidthMin, Math.min(settingsWidthMax, width));
        if (freeLayout && resizing.side === "left" && Number.isFinite(item.startX)) item.section.x = item.startX + item.startWidth - item.section.width;
      }
      return;
    }
    if (moving) {
      if (!moving.moved) {
        if (Math.hypot(event.clientX - moving.clientX, event.clientY - moving.clientY) < DRAG_THRESHOLD) return;
        moving.moved = true;
        if (moving.kind === "section") startSectionMove();
        else closeOverlays();
      }
      if (moving.kind === "section") {
        placeSection(event);
        return;
      }
      moving.element.x = Math.max(0, snap(moving.originX + (event.clientX - moving.clientX) / moving.scale));
      moving.element.y = Math.max(0, snap(moving.originY + (event.clientY - moving.clientY) / moving.scale));
      return;
    }
    if (!press) return;
    if (!press.moved) {
      if (Math.abs(event.clientY - press.clientY) < DRAG_THRESHOLD) return;
      press.moved = true;
      closeOverlays();
    }
    const list = press.section.settings;
    const entry = layout.find((candidate) => candidate.section.key === press.section.key);
    const firstTop = entry.y + paddingSettings + entry.header;
    const wanted = press.startTop + toSvgY(event.clientY) - press.startY;
    const from = list.findIndex((setting) => setting.key === press.key);
    const to = Math.max(0, Math.min(list.length - 1, Math.round((wanted - firstTop) / rowStep)));
    if (to !== from) {
      const [setting] = list.splice(from, 1);
      list.splice(to, 0, setting);
    }
    dragging = { key: press.key, offset: wanted - (firstTop + to * rowStep) };
  }

  function releasePointer(){
    setTimeout(() => history.endGesture());
    if (resizing) {
      resizing = null;
      return;
    }
    if (moving?.kind === "section") {
      if (!moving.moved) clickSection();
      moving = null;
      guides = [];
      return;
    }
    if (moving) {
      const { key, moved, element } = moving;
      moving = null;
      guides = [];
      if (!moved && element?.kind === "button") {
        picker = null;
        editingTitle = false;
        editingLabel = null;
        selected = selected?.key === key ? null : { kind: "box", key };
      }
      return;
    }
    if (!press) return;
    const { key, moved, part, additive } = press;
    press = null;
    if (moved) {
      dragging = null;
      return;
    }
    picker = null;
    editingTitle = false;
    if (part === "label") {
      selected = null;
      editingLabel = key;
    } else if (part === "control") {
      editingLabel = null;
      if (additive && selectedKeys.length) {
        const keys = selectedKeys.includes(key) ? selectedKeys.filter((entry) => entry !== key) : [...selectedKeys, key];
        selected = keys.length ? { kind: "setting", key: keys.at(-1), keys } : null;
      } else {
        selected = selectedKeys.length === 1 && selectedKeys[0] === key ? null : { kind: "setting", key, keys: [key] };
      }
    }
  }

  function startTitleEdit(event){
    event.preventDefault();
    picker = null;
    selected = null;
    editingLabel = null;
    editingTitle = true;
  }

  function closeLabelOnKey(event){
    if (event.key === "Enter" || event.key === "Escape") editingLabel = null;
  }

  function focusInput(node){
    node.focus();
    node.select();
  }

  function handleKey(event){
    if (fileKeydown(event)) return;
    if (settingsOpen || defaultsOpen) return;
    if (event.key === "Escape") {
      closeOverlays();
      return;
    }
    if (event.target.closest?.("input, select, textarea")) return;
    const ctrl = event.ctrlKey || event.metaKey;
    const key = event.key.toLowerCase();
    if (ctrl && !event.altKey && (key === "y" || (event.shiftKey && key === "z"))) {
      event.preventDefault();
      redo();
      return;
    }
    if (ctrl && !event.altKey && key === "z") {
      event.preventDefault();
      undo();
      return;
    }
    if (ctrl && !event.shiftKey && key === "a" && isFull) {
      event.preventDefault();
      quietOverlays();
      selected = { kind: "section", key: sections.at(-1).key, keys: sections.map((section) => section.key) };
      return;
    }
    if (ctrl && event.shiftKey && !event.altKey) {
      const align = ALIGN_ACTIONS.find((action) => action.code === event.code);
      const spread = DISTRIBUTE_ACTIONS.find((action) => action.code === event.code);
      if ((align && selectedSections.length > 1) || (spread && selectedSections.length > 2)) {
        event.preventDefault();
        if (align) alignSections(ALIGN_MODES[align.id]);
        else distributeSections(spread.axis);
        return;
      }
    }
    const arrows = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
    if (!ctrl && !event.altKey && arrows[event.key]) {
      const step = event.shiftKey ? gridSize : 1;
      if (nudge(arrows[event.key][0] * step, arrows[event.key][1] * step)) event.preventDefault();
      return;
    }
    if (selectedSectionKeys.length && (event.key === "Delete" || event.key === "Backspace")) {
      event.preventDefault();
      removeSelectedSections();
      return;
    }
    const target = selected ?? hovered;
    if (target && (event.key === "Delete" || event.key === "Backspace")) {
      event.preventDefault();
      if (target === selected && target.kind === "setting") removeSelected();
      else if (target.kind === "setting") removeSetting(target.key);
      else if (target.kind === "box") removeElement(target.key);
      else removeButton(target.key);
      hovered = null;
    }
  }

  function handleOutside(event){
    if (event.target.closest?.(".canvas-popover, .canvas-chip, .title-input, .label-input, [data-hit]")) return;
    closeOverlays();
  }

  const DEFAULTS_KEY = "autoSettings.defaults";
  const SIDE_OFFSET = 22;

  function loadDefaults(){
    try {
      const stored = JSON.parse(localStorage.getItem(DEFAULTS_KEY) ?? "[]");
      return Array.isArray(stored) ? stored : [];
    } catch {
      return [];
    }
  }

  let savedDefaults = $state(loadDefaults());
  let defaultsOpen = $state(false);
  let defaultName = $state("");

  function storeDefaults(){
    try {
      localStorage.setItem(DEFAULTS_KEY, JSON.stringify(savedDefaults));
    } catch {}
  }

  function snapshot(){
    return $state.snapshot({
      title: settingsTitle,
      buildMode,
      width: settingsWidht,
      columns,
      boxButtons: boxButtonList,
      grid: gridSize,
      buttons: buttonsList,
      elementWidth,
      elementHeight,
      rowFontSize,
      subtitleFontSize,
      sectionTitleSize,
      inputFontSize,
      buttonSize,
      backgroundFill,
      settingsFill,
      stroke: settingsBackgroundStroke
    });
  }

  function saveDefault(){
    const name = defaultName.trim();
    if (!name) return;
    const index = savedDefaults.findIndex((entry) => entry.name.toLowerCase() === name.toLowerCase());
    if (index >= 0 && !window.confirm(`Replace the saved default "${savedDefaults[index].name}"?`)) return;
    const entry = { name, savedAt: new Date().toISOString(), display: snapshot() };
    if (index >= 0) savedDefaults[index] = entry;
    else savedDefaults.push(entry);
    savedDefaults.sort((a, b) => a.name.localeCompare(b.name));
    storeDefaults();
    defaultName = "";
  }

  function fromElements(display){
    const placed = (display.elements ?? []).filter((element) => element.kind === "section").sort((a, b) => a.x - b.x || a.y - b.y);
    const columns = [];
    for (const section of placed) {
      const column = columns.find((candidate) => Math.abs(candidate.x - section.x) < 1);
      if (column) column.sections.push(section);
      else columns.push({ x: section.x, key: section.key + 100000, sections: [section] });
    }
    return {
      columns: columns.map((column) => ({ key: column.key, sections: column.sections.sort((a, b) => a.y - b.y).map((section) => ({ key: section.key, width: section.width, settings: section.settings })) })),
      boxButtons: (display.elements ?? []).filter((element) => element.kind === "button")
    };
  }

  function columnsOf(display){
    if (display?.columns?.length) return display.columns;
    return Array.isArray(display?.elements) ? fromElements(display).columns : [];
  }

  function boxButtonsOf(display){
    if (Array.isArray(display?.boxButtons)) return display.boxButtons;
    return Array.isArray(display?.elements) ? fromElements(display).boxButtons : [];
  }

  function rekey(display){
    return {
      columns: columnsOf(display).map((column) => ({
        key: nextKey++,
        sections: column.sections.map((section) => ({
          ...section,
          key: nextKey++,
          settings: section.settings.map((setting) => ({ ...setting, type: setting.type === "text" ? "value" : setting.type, key: nextKey++ }))
        }))
      })),
      boxButtons: boxButtonsOf(display).map((button) => ({ ...button, key: nextKey++ })),
      buttons: display.buttons.map((button) => ({ ...button, key: nextKey++ }))
    };
  }

  const BLANK_DISPLAY = snapshot();

  function applyDisplay(display){
    const source = structuredClone($state.snapshot(display ?? BLANK_DISPLAY));
    closeOverlays();
    settingsTitle = source.title ?? BLANK_DISPLAY.title;
    buildMode = source.buildMode ?? BLANK_DISPLAY.buildMode;
    elementWidth = source.elementWidth ?? BLANK_DISPLAY.elementWidth;
    elementHeight = source.elementHeight ?? BLANK_DISPLAY.elementHeight;
    rowFontSize = source.rowFontSize ?? BLANK_DISPLAY.rowFontSize;
    subtitleFontSize = source.subtitleFontSize ?? BLANK_DISPLAY.subtitleFontSize;
    sectionTitleSize = source.sectionTitleSize ?? BLANK_DISPLAY.sectionTitleSize;
    inputFontSize = source.inputFontSize ?? BLANK_DISPLAY.inputFontSize;
    buttonSize = source.buttonSize ?? BLANK_DISPLAY.buttonSize;
    backgroundFill = source.backgroundFill ?? structuredClone(BLANK_DISPLAY.backgroundFill);
    settingsFill = source.settingsFill ?? structuredClone(BLANK_DISPLAY.settingsFill);
    settingsBackgroundStroke = source.stroke ?? BLANK_DISPLAY.stroke;
    buttonsList = source.buttons ?? [];
    settingsWidht = source.width ?? BLANK_DISPLAY.width;
    const restored = columnsOf(source);
    columns = restored.length ? restored : structuredClone(BLANK_DISPLAY.columns);
    boxButtonList = boxButtonsOf(source);
    gridSize = source.grid ?? BLANK_DISPLAY.grid;
  }

  function displayFilled(display){
    const placed = columnsOf(display);
    return !!display && (display.buttons?.length > 0 || boxButtonsOf(display).length > 0 || settingCount(display) > 0 || placed.length > 1 || placed[0]?.sections.length > 1);
  }

  function applyDefault(entry){
    if (displayFilled(snapshot()) && !window.confirm(`Load "${entry.name}"? The current page will be replaced.`)) return;
    applyDisplay({ ...entry.display, ...rekey(entry.display) });
    defaultsOpen = false;
  }

  function deleteDefault(entry){
    if (!window.confirm(`Delete the saved default "${entry.name}"?`)) return;
    savedDefaults.splice(savedDefaults.indexOf(entry), 1);
    storeDefaults();
  }

  function settingCount(display){
    return columnsOf(display).reduce((sum, column) => sum + column.sections.reduce((inner, section) => inner + section.settings.length, 0), 0);
  }

  function newPageId(){
    return `page-${crypto.randomUUID().slice(0, 8)}`;
  }

  function syncKeys(){
    let highest = 0;
    const visit = (display) => {
      for (const column of columnsOf(display)) {
        highest = Math.max(highest, column.key);
        for (const section of column.sections) {
          highest = Math.max(highest, section.key);
          for (const setting of section.settings) highest = Math.max(highest, setting.key);
        }
      }
      for (const button of boxButtonsOf(display)) highest = Math.max(highest, button.key);
      for (const button of display?.buttons ?? []) highest = Math.max(highest, button.key);
    };
    for (const page of pages) visit(page.id === activePage ? snapshot() : page.data);
    nextKey = highest + 1;
  }

  const firstPageId = newPageId();
  let pages = $state([{ id: firstPageId, name: "Page 1", data: null }]);
  let activePage = $state(firstPageId);
  let documentName = $state(null);
  let activePageName = $derived(pages.find((page) => page.id === activePage)?.name ?? "");

  const history = new History();
  const pageHistories = new Map();
  let historyPage = null;
  let restoring = false;
  let historyKey = null;
  const ALIGN_MODES = { left: "left", hcenter: "centre", right: "right", top: "top", vcenter: "middle", bottom: "bottom" };

  function shortcutOf(mode){
    const id = Object.keys(ALIGN_MODES).find((key) => ALIGN_MODES[key] === mode);
    return ALIGN_ACTIONS.find((action) => action.id === id)?.shortcut ?? "";
  }

  function spreadShortcut(axis){
    return DISTRIBUTE_ACTIONS.find((action) => action.axis === axis)?.shortcut ?? "";
  }

  $effect(() => {
    const state = JSON.stringify(snapshot());
    const page = activePage;
    untrack(() => {
      if (page !== historyPage) {
        if (historyPage !== null) pageHistories.set(historyPage, history.save());
        history.load(pageHistories.get(page) ?? null);
        history.present = state;
        historyPage = page;
        restoring = false;
        return;
      }
      if (restoring) {
        history.present = state;
        restoring = false;
        return;
      }
      const typing = document.activeElement?.closest?.("input, textarea, select") ? "typing" : null;
      history.observe(state, historyKey ?? typing);
      historyKey = null;
    });
  });

  function undo(){
    const state = history.undo();
    if (state === null) return;
    restoring = true;
    applyDisplay(JSON.parse(state));
  }

  function redo(){
    const state = history.redo();
    if (state === null) return;
    restoring = true;
    applyDisplay(JSON.parse(state));
  }

  function nudge(dx, dy){
    if (selectedSections.length) {
      if (!freeLayout) pinSections();
      historyKey = "nudge";
      for (const entry of selectedSections) {
        entry.section.x = Math.max(0, entry.x + dx);
        entry.section.y = Math.max(0, entry.y + dy);
      }
      return true;
    }
    if (selectedBox) {
      historyKey = "nudge";
      selectedBox.x = Math.max(0, selectedBox.x + dx);
      selectedBox.y = Math.max(0, selectedBox.y + dy);
      return true;
    }
    return false;
  }

  function removeSelectedSections(){
    const keys = selectedSectionKeys;
    if (!keys.length || sections.length - keys.length < 1) return;
    const filled = selectedSections.filter((entry) => entry.section.settings.length).length;
    if (filled && !window.confirm(keys.length === 1 ? "Remove this settings section and its settings?" : `Remove ${keys.length} settings sections and their settings?`)) return;
    closeOverlays();
    for (const column of [...columns]) {
      column.sections = column.sections.filter((section) => !keys.includes(section.key));
      if (!column.sections.length) columns.splice(columns.indexOf(column), 1);
    }
  }

  function pageData(page){
    return page.id === activePage ? snapshot() : page.data;
  }

  function stashActive(){
    const page = pages.find((entry) => entry.id === activePage);
    if (page) page.data = snapshot();
  }

  function selectPage(pageId){
    if (pageId === activePage) return;
    stashActive();
    activePage = pageId;
    applyDisplay(pages.find((page) => page.id === pageId).data);
  }

  function addPage(){
    const taken = new Set(pages.map((page) => page.name));
    let index = pages.length + 1;
    while (taken.has(`Page ${index}`)) index += 1;
    stashActive();
    const id = newPageId();
    pages.push({ id, name: `Page ${index}`, data: null });
    activePage = id;
    applyDisplay(null);
  }

  function movePage(pageId, index){
    const from = pages.findIndex((page) => page.id === pageId);
    if (from < 0 || index < 0 || index >= pages.length || index === from) return;
    const [page] = pages.splice(from, 1);
    pages.splice(index, 0, page);
  }

  function duplicatePage(pageId){
    const index = pages.findIndex((page) => page.id === pageId);
    const source = pages[index];
    if (!source) return;
    const data = structuredClone($state.snapshot(pageData(source)));
    const taken = new Set(pages.map((page) => page.name));
    let name = `${source.name} (copy)`;
    for (let count = 2; taken.has(name); count += 1) name = `${source.name} (copy ${count})`;
    stashActive();
    const id = newPageId();
    pages.splice(index + 1, 0, { id, name, data });
    activePage = id;
    applyDisplay(data);
  }

  function renamePage(pageId, name){
    const page = pages.find((entry) => entry.id === pageId);
    if (page) page.name = name;
  }

  function deletePage(pageId){
    if (pages.length < 2) return;
    const index = pages.findIndex((page) => page.id === pageId);
    const page = pages[index];
    if (!page) return;
    if (displayFilled(pageData(page)) && !window.confirm(`Delete "${page.name}" and everything on it?`)) return;
    pages.splice(index, 1);
    if (pageId !== activePage) return;
    activePage = pages[Math.min(index, pages.length - 1)].id;
    applyDisplay(pages.find((entry) => entry.id === activePage).data);
  }

  function currentDocument(name = documentName){
    return serializeDocument({
      name,
      active: activePage,
      settings: { ctouch: $state.snapshot(ctouch), variables: $state.snapshot(variableNames) },
      pages: pages.map((page) => ({ id: page.id, name: page.name, data: page.id === activePage ? snapshot() : $state.snapshot(page.data) }))
    });
  }

  function applyDocument(doc){
    documentName = doc.name;
    ctouch = ctouchSettings(doc.settings?.ctouch);
    variableNames = Array.isArray(doc.settings?.variables) ? doc.settings.variables.filter((name) => typeof name === "string") : [];
    pages = doc.pages;
    activePage = doc.active;
    pageHistories.clear();
    historyPage = null;
    applyDisplay(pages.find((page) => page.id === activePage).data);
    syncKeys();
  }

  function projectHash(text){
    return hashText(text.replace(/"savedAt":"[^"]*",?/, "").replace(/"active":"page-[^"]*",?/, ""));
  }

  const restored = loadAutosave();
  if (restored) applyDocument(restored);

  let documentText = $derived(currentDocument());
  let documentHash = $derived(projectHash(documentText));
  let savedHash = $state(loadText("autoSettings.savedHash", ""));
  $effect(() => saveText("autoSettings.savedHash", savedHash));
  let unsaved = $derived(documentHash !== savedHash);
  let autosaveFile = $state(loadText("autoSettings.autosaveFile", "false") === "true");
  $effect(() => saveText("autoSettings.autosaveFile", String(autosaveFile)));
  let fileWriting = $state(false);
  let fileHandle = $state.raw(null);
  let fileAccessState = $state("none");
  let projectTitle = $derived(documentName ?? "Untitled project");
  let projectStatus = $derived(
    fileWriting ? "saving"
    : autosaveFile && fileHandle && fileAccessState !== "granted" ? "paused"
    : unsaved ? (autosaveFile && fileHandle ? "pending" : fileHandle || savedHash ? "unsaved" : "unlinked")
    : autosaveFile && fileHandle ? "autosaved" : "saved"
  );

  let fileNotice = $state(null);
  let fileNoticeTimer;

  function showFileNotice(text){
    fileNotice = text;
    clearTimeout(fileNoticeTimer);
    fileNoticeTimer = setTimeout(() => fileNotice = null, 2400);
  }

  let browserTimer;
  $effect(() => {
    const text = documentText;
    clearTimeout(browserTimer);
    browserTimer = setTimeout(() => saveAutosave(text), 400);
  });

  let fileTimer;
  $effect(() => {
    const hash = documentHash;
    clearTimeout(fileTimer);
    if (!autosaveFile || !fileHandle || fileAccessState !== "granted" || hash === savedHash) return;
    fileTimer = setTimeout(autosaveToFile, 1500);
  });

  async function autosaveToFile(){
    if (fileWriting || !fileHandle) return;
    try {
      await writeProject(fileHandle, documentName);
    } catch (error) {
      fileAccessState = await fileAccess(fileHandle);
      if (fileAccessState === "granted") showFileNotice(`Autosave failed: ${error.message}`);
    }
  }

  function linkFile(handle, access){
    fileHandle = handle;
    fileAccessState = handle ? access : "none";
    rememberFile(handle);
  }

  async function ensureAccess(){
    if (!fileHandle) return false;
    if (fileAccessState !== "granted") fileAccessState = await fileAccess(fileHandle, true);
    return fileAccessState === "granted";
  }

  async function resumeAutosave(){
    if (await ensureAccess()) autosaveToFile();
  }

  async function setAutosaveFile(on){
    if (!on) {
      autosaveFile = false;
      return;
    }
    if (!fileHandle) await saveProjectAs();
    if (!fileHandle || !(await ensureAccess())) return;
    autosaveFile = true;
  }

  const FILE_TYPES = [{ description: "Auto Settings project", accept: { "application/json": [".json"] } }];
  const PICKER_ID = "auto-settings-project";
  const canPickFiles = typeof window !== "undefined" && typeof window.showSaveFilePicker === "function";

  recallFile().then(async (handle) => {
    if (!handle || fileHandle || !canPickFiles || cleanDocumentName(handle.name) !== documentName) return;
    fileHandle = handle;
    fileAccessState = await fileAccess(handle);
  });

  function saveFailed(error){
    if (error?.name !== "AbortError") showFileNotice(`Could not save: ${error.message}`);
  }

  async function writeProject(handle, name, adopt = true){
    const text = currentDocument(name);
    const hash = projectHash(text);
    fileWriting = true;
    try {
      const writable = await handle.createWritable();
      await writable.write(text);
      await writable.close();
      if (adopt) savedHash = hash;
    } finally {
      fileWriting = false;
    }
  }

  async function saveProject(){
    if (!fileHandle) return saveProjectAs();
    if (!(await ensureAccess())) return saveProjectAs();
    try {
      await writeProject(fileHandle, documentName);
      showFileNotice(`Saved to ${fileHandle.name}`);
    } catch (error) {
      saveFailed(error);
    }
  }

  async function saveProjectAs(copy = false){
    if (!canPickFiles) {
      downloadProject(documentName ?? defaultDocumentName(), !copy);
      return;
    }
    try {
      const handle = await window.showSaveFilePicker({
        suggestedName: fileNameFor(documentName ?? defaultDocumentName()),
        types: FILE_TYPES,
        id: PICKER_ID,
        ...(fileHandle ? { startIn: fileHandle } : {})
      });
      const name = cleanDocumentName(handle.name);
      if (!copy) documentName = name;
      await writeProject(handle, name, !copy);
      if (!copy) linkFile(handle, "granted");
      showFileNotice(copy ? `Saved a copy to ${handle.name}` : `Saved to ${handle.name}`);
    } catch (error) {
      saveFailed(error);
    }
  }

  function downloadProject(name = documentName ?? defaultDocumentName(), adopt = false){
    const fileName = fileNameFor(name);
    const clean = cleanDocumentName(fileName);
    if (adopt) {
      documentName = clean;
      linkFile(null);
    }
    const text = currentDocument(clean);
    if (adopt) savedHash = projectHash(text);
    const url = URL.createObjectURL(new Blob([text], { type: "application/json" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = fileName;
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    showFileNotice(`Downloaded ${fileName}`);
  }

  let pickedFileName = null;

  function pickFileText(){
    return new Promise((resolve, reject) => {
      const input = document.createElement("input");
      input.type = "file";
      input.accept = ".json,application/json";
      input.onchange = async () => {
        const file = input.files?.[0];
        if (!file) return reject(Object.assign(new Error("No file"), { name: "AbortError" }));
        pickedFileName = file.name;
        resolve(await file.text());
      };
      input.click();
    });
  }

  function newProject(){
    const pending = unsaved && pages.some((page) => displayFilled(pageData(page))) && !(autosaveFile && fileHandle && fileAccessState === "granted");
    if (pending && !window.confirm(`Start a new project? Unsaved changes in "${projectTitle}" will be lost.`)) return;
    const id = newPageId();
    applyDocument({ name: null, active: id, settings: {}, pages: [{ id, name: "Page 1", data: null }] });
    linkFile(null);
    savedHash = "";
    showFileNotice("New project");
  }

  async function openProject(){
    try {
      if (typeof window.showOpenFilePicker === "function") {
        const [handle] = await window.showOpenFilePicker({ types: FILE_TYPES, id: PICKER_ID });
        applyDocument(parseDocument(await (await handle.getFile()).text()));
        documentName = cleanDocumentName(handle.name) ?? documentName;
        linkFile(handle, await fileAccess(handle));
        savedHash = projectHash(currentDocument());
        showFileNotice(`Opened ${handle.name}`);
      } else {
        applyDocument(parseDocument(await pickFileText()));
        linkFile(null);
        documentName = cleanDocumentName(pickedFileName) ?? documentName;
        savedHash = projectHash(currentDocument());
        showFileNotice("Project opened");
      }
    } catch (error) {
      if (error?.name !== "AbortError") showFileNotice(`Could not open: ${error.message}`);
    }
  }

  function renameProject(value){
    const clean = cleanDocumentName(value);
    if (clean) documentName = clean;
  }

  function fileKeydown(event){
    if (!(event.ctrlKey || event.metaKey) || event.altKey) return false;
    const key = event.key.toLowerCase();
    if (key === "s") {
      event.preventDefault();
      if (event.shiftKey) saveProjectAs();
      else saveProject();
      return true;
    }
    if (key === "o" && !event.shiftKey) {
      event.preventDefault();
      openProject();
      return true;
    }
    return false;
  }

  let fileItems = $derived([
    { label: "New project", hint: "Start an empty project", onclick: newProject },
    { label: "Open…", shortcut: "Ctrl+O", onclick: openProject },
    { separator: true },
    { label: "Save", shortcut: "Ctrl+S", hint: fileHandle ? "Update the current file" : "Choose where to save the project", onclick: saveProject },
    { label: "Save as…", shortcut: "Ctrl+Shift+S", hint: "New name or folder, keep working in the new file", onclick: () => saveProjectAs() },
    { label: "Save a copy…", hint: "Keep working in this file", onclick: () => saveProjectAs(true) },
    { label: "Download", hint: "Put a copy in the Downloads folder", onclick: () => downloadProject() },
    canPickFiles
      ? { toggle: true, label: "Autosave to file", checked: autosaveFile, onchange: setAutosaveFile, hint: autosaveFile ? "Every change is written to the project file" : "Write every change to the project file" }
      : { note: "This browser can't pick a folder, so projects go to Downloads. Use Chrome or Edge to choose where to save." },
    { separator: true },
    { label: "Save as default…", hint: "Keep this page to start from later, for example a fan coil unit", onclick: () => defaultsOpen = true },
    { label: "Load default…", hint: savedDefaults.length ? `${savedDefaults.length} saved` : "Nothing saved yet", onclick: () => defaultsOpen = true },
    { separator: true },
    { label: "Settings…", hint: "Element size, fonts and colours", onclick: () => settingsOpen = true },
  ]);

  let exportItems = $derived([
    { label: "Copy to atvise", hint: "atvise display SVG, to the clipboard", onclick: handleConfiguration },
    { separator: true },
    { label: "Copy c.touch page", hint: `c.touch page for a ${ctouch.width} × ${ctouch.height} screen, to the clipboard`, onclick: copyCtouch },
    { label: "Download c.touch pages", hint: "Every page as its own .jmx file, named after the page", onclick: downloadCtouchPages },
    { label: "Download c.touch images", hint: "Button and switch images from all pages, for the project's images folder", onclick: downloadCtouchImages }
  ]);
</script>


<style>
  :global(body) {
    height: 100dvh;
    width: 100vw;
    font-family: 'IBM Plex Sans', 'Segoe UI', Arial, sans-serif;
    margin: 0;
    padding: 0;
    background-color: #f1f5f9;
    color: #0f172a;
    box-sizing: border-box;
    overflow: hidden;
  }

  .header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    height: 44px;
    padding: 0 12px;
    background: #ffffff;
    border-bottom: 1px solid #e2e8f0;
    box-sizing: border-box;
  }

  .header-left {
    display: flex;
    align-items: center;
    gap: 10px;
    min-width: 0;
  }

  .logo-section {
    display: flex;
    align-items: center;
  }

  .logo-link {
    display: flex;
  }

  .logo {
    height: 26px;
  }

  .menus {
    display: flex;
    align-items: center;
    gap: 2px;
  }

  .header-divider {
    width: 1px;
    height: 20px;
    background: #e2e8f0;
  }





  .app-layout {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    height: calc(100dvh - 84px);
    padding: 12px;
    box-sizing: border-box;
  }

  .viewer-section {
    position: relative;
    height: 100%;
    background: #ffffff;
    border: 1px solid #e2e8f0;
    border-radius: 8px;
    padding: 24px;
    box-shadow: 0 1px 3px rgba(0, 0, 0, 0.05);
    display: flex;
    flex-direction: column;
    align-items: center;
    box-sizing: border-box;
    min-height: 0;
  }

  .viewer-hint {
    margin: -10px 0 14px;
    font-size: 12px;
    color: #94a3b8;
  }

  .file-notice {
    position: fixed;
    left: 50%;
    bottom: 56px;
    z-index: 80;
    transform: translateX(-50%);
    padding: 8px 14px;
    border-radius: 8px;
    background: #0f172a;
    font-size: 12px;
    font-weight: 500;
    color: #ffffff;
    box-shadow: 0 12px 32px rgba(15, 23, 42, 0.2);
    pointer-events: none;
  }

  .svg-container {
    position: relative;
    width: 100%;
    flex: 1;
    min-height: 0;
    display: flex;
    justify-content: center;
    align-items: center;
    border: 1px solid #cbd5e1;
    border-radius: 6px;
    background: #f8fafc;
    overflow: hidden;
  }

  svg.preview-svg {
    width: auto;
    height: auto;
    max-width: calc(100% - 120px);
    max-height: calc(100% - 96px);
    display: block;
    overflow: visible;
  }

  svg.preview-svg .row {
    cursor: grab;
    transition: transform 0.24s cubic-bezier(0.2, 0.8, 0.2, 1);
  }

  svg.preview-svg .row.dragging {
    cursor: grabbing;
    transition: none;
    filter: drop-shadow(0 10px 14px rgba(15, 23, 42, 0.2));
  }

  svg.preview-svg .hit {
    fill: transparent;
    stroke: transparent;
    stroke-width: 1.5;
    vector-effect: non-scaling-stroke;
    transition: fill 0.15s ease, stroke 0.15s ease;
  }

  svg.preview-svg .row:hover .hit,
  svg.preview-svg .title-button:hover .hit {
    fill: rgba(37, 99, 235, 0.04);
  }

  svg.preview-svg .row.selected .hit,
  svg.preview-svg .title-button.selected .hit {
    fill: rgba(37, 99, 235, 0.08);
    stroke: #2563eb;
  }

  svg.preview-svg .title-button {
    cursor: pointer;
  }

  svg.preview-svg .preview-control {
    pointer-events: none;
  }

  svg.preview-svg .title-text {
    cursor: text;
    transition: fill 0.15s ease;
  }

  svg.preview-svg .title-text:hover {
    fill: #2563eb;
  }

  svg.preview-svg .title-text.editing {
    visibility: hidden;
  }

  svg.preview-svg .insert {
    cursor: pointer;
    opacity: 0;
    transition: opacity 0.15s ease;
  }

  svg.preview-svg:hover .insert,
  svg.preview-svg .insert.active {
    opacity: 1;
  }

  svg.preview-svg.moving .insert {
    display: none;
  }

  svg.preview-svg .insert-hit {
    fill: transparent;
  }

  svg.preview-svg .insert-dot {
    fill: #ffffff;
    stroke: #2563eb;
    stroke-width: 2;
    vector-effect: non-scaling-stroke;
    transition: fill 0.15s ease;
  }

  svg.preview-svg .insert.button-slot .insert-dot {
    stroke-dasharray: 4 3;
  }

  svg.preview-svg .insert path {
    pointer-events: none;
    stroke: #2563eb;
    stroke-width: 2;
    stroke-linecap: round;
    vector-effect: non-scaling-stroke;
  }

  svg.preview-svg .insert:hover .insert-dot,
  svg.preview-svg .insert.active .insert-dot {
    fill: #2563eb;
  }

  svg.preview-svg .insert:hover path,
  svg.preview-svg .insert.active path {
    stroke: #ffffff;
  }

  .preview-control {
    width: 100%;
    height: 100%;
  }

  .preview-control .fake-input {
    display: flex;
    align-items: center;
    justify-content: center;
    width: 100%;
    height: 100%;
    box-sizing: border-box;
    padding: 0 12px;
    border: 1px solid #CBD5E1;
    border-radius: 6px;
    background-color: #FFFFFF;
    color: #94a3b8;
    font-family: Roboto, 'Segoe UI', Arial, sans-serif;
    font-size: var(--input-font-size, 18px);
    white-space: nowrap;
    overflow: hidden;
  }

  .preview-control .fake-input.dropdown {
    justify-content: space-between;
  }

  .preview-control .fake-input.dropdown span:first-child {
    overflow: hidden;
    text-overflow: ellipsis;
  }

  .preview-control .fake-input.linked {
    color: #2563eb;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  .preview-control .drop {
    box-shadow: 0 0 0 3px rgba(37, 99, 235, 0.35);
    border-color: #2563eb;
  }

  .preview-control .time-input {
    display: flex;
    align-items: center;
    width: 100%;
    height: 100%;
  }

  .preview-control .time-input .fake-input {
    flex: 1;
    justify-content: flex-end;
    min-width: 0;
  }

  .preview-control .value-input {
    display: flex;
    align-items: center;
    width: 100%;
    height: 100%;
  }

  .preview-control .value-input .fake-input {
    flex: 1;
    min-width: 0;
  }

  .preview-control .value-unit {
    flex: none;
    text-align: center;
    color: #1e293b;
    font-family: Roboto, 'Segoe UI', Arial, sans-serif;
    font-size: var(--input-font-size, 18px);
    white-space: nowrap;
  }

  .preview-control .time-colon {
    flex: none;
    width: 28px;
    text-align: center;
    color: #1e293b;
    font-family: Roboto, 'Segoe UI', Arial, sans-serif;
    font-size: var(--input-font-size, 18px);
  }

  .menu-toggle {
    height: 26px;
    padding: 0 8px;
    border: none;
    border-radius: 5px;
    background: none;
    font-family: inherit;
    font-size: 12px;
    font-weight: 600;
    color: #334155;
    cursor: pointer;
  }

  .menu-toggle:hover,
  .menu-toggle.on {
    background: #f1f5f9;
    color: #0f172a;
  }

  .app-layout.with-variables {
    grid-template-columns: auto minmax(0, 1fr);
    grid-template-areas: "vars viewer";
    gap: 12px;
  }

  .app-layout.with-variables .viewer-section {
    grid-area: viewer;
  }

  .preview-control .preview-switch {
    display: flex;
    align-items: center;
    justify-content: flex-start;
    width: 100%;
    height: 100%;
    padding: 4%;
    box-sizing: border-box;
    border-radius: 999px;
    background-color: #9CA9BF;
  }

  .preview-control .preview-switch .knob {
    height: 100%;
    aspect-ratio: 1 / 1;
    border-radius: 50%;
    background-color: #FFFFFF;
    box-shadow: 0 1px 3px rgba(0, 0, 0, 0.25);
  }

  .canvas-chip {
    position: absolute;
    z-index: 4;
    display: flex;
    align-items: center;
    gap: 10px;
    padding: 6px 12px;
    border: 1px solid #e2e8f0;
    border-radius: 8px;
    background: rgba(255, 255, 255, 0.92);
    box-shadow: 0 4px 12px rgba(15, 23, 42, 0.08);
    font-size: 12px;
    color: #64748b;
  }

  .canvas-chip.top-left {
    top: 12px;
    left: 12px;
  }

  .canvas-chip.bottom-right {
    right: 12px;
    bottom: 12px;
  }

  .canvas-chip span {
    font-weight: 500;
  }

  .canvas-chip output {
    min-width: 44px;
    text-align: right;
    font-variant-numeric: tabular-nums;
  }

  .canvas-chip input[type="range"] {
    width: 140px;
  }

  .canvas-popover {
    position: absolute;
    z-index: 5;
    transform: translate(-50%, -100%);
    padding: 12px;
    border: 1px solid #e2e8f0;
    border-radius: 10px;
    background: #ffffff;
    box-shadow: 0 14px 32px rgba(15, 23, 42, 0.18);
    animation: popover-in 0.16s cubic-bezier(0.2, 0.8, 0.2, 1) both;
  }

  .canvas-popover.below {
    transform: translate(-50%, 0);
  }

  .canvas-popover.side {
    transform: none;
  }

  .size-field {
    display: flex;
    align-items: center;
    gap: 6px;
  }

  .size-field input {
    width: 72px;
  }

  .icon-field {
    display: flex;
    flex-direction: column;
    gap: 6px;
  }

  .icon-grid {
    display: grid;
    grid-template-columns: repeat(7, 28px);
    gap: 4px;
  }

  .icon-pick {
    display: grid;
    place-items: center;
    width: 28px;
    height: 28px;
    padding: 0;
    border: 1px solid #e2e8f0;
    border-radius: 6px;
    background: #ffffff;
    color: #334155;
    cursor: pointer;
  }

  .icon-pick svg {
    width: 22px;
    height: 22px;
  }

  .icon-pick:hover {
    border-color: #93c5fd;
  }

  .icon-pick.on {
    border-color: #2563eb;
    background: #eff6ff;
    color: #1d4ed8;
  }

  .option-note {
    font-size: 12px;
    color: #64748b;
  }

  .panel-hint {
    margin: 10px 0 0;
    font-size: 11px;
    color: #94a3b8;
  }

  @keyframes popover-in {
    from {
      opacity: 0;
      margin-top: 6px;
    }
  }

  .popover-title {
    font-family: 'Sora', 'IBM Plex Sans', 'Segoe UI', Arial, sans-serif;
    font-size: 13px;
    font-weight: 600;
    color: #0f172a;
  }

  .picker {
    width: 200px;
  }

  .pick-list {
    display: flex;
    flex-direction: column;
    gap: 2px;
    margin-top: 8px;
  }

  .pick {
    padding: 6px 8px;
    border: none;
    border-radius: 6px;
    background: none;
    font: inherit;
    font-size: 13px;
    text-align: left;
    color: #334155;
    cursor: pointer;
  }

  .pick:hover {
    background: #eff6ff;
    color: #1d4ed8;
  }

  .panel {
    width: 300px;
  }

  .panel-head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    margin-bottom: 12px;
  }

  .panel-close {
    width: 26px;
    height: 26px;
    border: none;
    border-radius: 6px;
    background: none;
    font-size: 18px;
    line-height: 1;
    color: #64748b;
    cursor: pointer;
  }

  .panel-close:hover {
    background: #f1f5f9;
    color: #0f172a;
  }

  .panel-remove {
    width: 100%;
    height: 30px;
    margin-top: 14px;
    border: 1px solid #fecaca;
    border-radius: 6px;
    background: #ffffff;
    font: inherit;
    font-size: 12.5px;
    font-weight: 500;
    color: #b91c1c;
    cursor: pointer;
  }

  .panel-remove:hover {
    background: #fef2f2;
  }

  .options {
    display: grid;
    grid-template-columns: 64px minmax(0, 1fr);
    align-items: center;
    gap: 8px 10px;
  }

  .option-name {
    font-size: 11.5px;
    font-weight: 500;
    color: #64748b;
  }

  .options input[type="number"] {
    width: 72px;
  }

  .option-pair {
    display: flex;
    align-items: center;
    gap: 6px;
    font-size: 12px;
    color: #64748b;
  }

  .option-pair input[type="color"] {
    width: 28px;
    height: 28px;
    padding: 0;
    border: 1px solid #cbd5e1;
    border-radius: 5px;
    background: none;
  }

  .option-pair input[type="text"] {
    width: 84px;
  }

  svg.preview-svg .canvas-backdrop {
    cursor: copy;
  }

  svg.preview-svg .box-button {
    cursor: move;
  }

  svg.preview-svg .box-outline {
    fill: none;
    stroke: transparent;
    stroke-width: 2;
    pointer-events: none;
  }

  svg.preview-svg .box-button:hover .box-outline {
    stroke: #93c5fd;
  }

  svg.preview-svg .box-button.selected .box-outline {
    stroke: #2563eb;
  }

  svg.preview-svg .box-resize {
    fill: #ffffff;
    stroke: #2563eb;
    stroke-width: 1.5;
    cursor: nwse-resize;
    opacity: 0;
  }

  svg.preview-svg .box-button:hover .box-resize,
  svg.preview-svg .box-button.selected .box-resize {
    opacity: 1;
  }

  .chip-field {
    display: inline-flex;
    align-items: center;
    gap: 6px;
  }

  .chip-field input {
    width: 64px;
    height: 24px;
    padding: 0 6px;
    border: 1px solid #cbd5e1;
    border-radius: 5px;
    font: inherit;
    font-size: 12px;
    color: #0f172a;
  }

  .options textarea {
    padding: 6px 8px;
    border: 1px solid #cbd5e1;
    border-radius: 5px;
    font: inherit;
    font-size: 12.5px;
    color: #0f172a;
    resize: vertical;
    box-sizing: border-box;
  }

  .options input[type="text"],
  .options input[type="number"] {
    height: 28px;
    padding: 0 8px;
    border: 1px solid #cbd5e1;
    border-radius: 5px;
    font: inherit;
    font-size: 12.5px;
    color: #0f172a;
    box-sizing: border-box;
  }

  .options input[type="text"]:focus {
    outline: none;
    border-color: #2563eb;
    box-shadow: 0 0 0 3px rgba(37, 99, 235, 0.2);
  }

  .segmented {
    display: inline-flex;
    justify-self: start;
    border: 1px solid #cbd5e1;
    border-radius: 5px;
    overflow: hidden;
  }

  .segmented button {
    height: 24px;
    padding: 0 9px;
    border: none;
    background: #ffffff;
    font: inherit;
    font-size: 11.5px;
    font-weight: 500;
    color: #475569;
    cursor: pointer;
  }

  .segmented button + button {
    border-left: 1px solid #cbd5e1;
  }

  .segmented button:hover {
    background: #eff6ff;
    color: #1d4ed8;
  }

  .segmented button.on {
    background: #eff6ff;
    color: #1d4ed8;
    font-weight: 600;
    box-shadow: inset 0 0 0 1px #93c5fd;
  }

  .title-input {
    position: absolute;
    z-index: 5;
    width: min(70%, 700px);
    transform: translateX(-50%);
    padding: 0 12px;
    border: 1.5px solid #2563eb;
    border-radius: 8px;
    background: #ffffff;
    box-shadow: 0 0 0 4px rgba(37, 99, 235, 0.15);
    font-family: Roboto, 'IBM Plex Sans', Arial, sans-serif;
    font-weight: 700;
    text-align: center;
    color: #1e293b;
    box-sizing: border-box;
  }

  .title-input:focus {
    outline: none;
  }

  input[type="range"] {
    --track-height: 6px;
    --track-border: 1px;
    --thumb-size: 12px;
    --thumb-border: 2px;
    -webkit-appearance: none;
    appearance: none;
    height: 20px;
    margin: 0;
    padding: 0;
    border: none;
    background: transparent;
    cursor: pointer;
  }

  input[type="range"]::-webkit-slider-runnable-track {
    height: var(--track-height);
    border-radius: 999px;
    border: var(--track-border) solid #cbd5e1;
    background:
      linear-gradient(#2563eb, #2563eb) 0 / var(--fill, 50%) 100% no-repeat,
      #e2e8f0;
  }

  input[type="range"]::-moz-range-track {
    height: 6px;
    border-radius: 999px;
    border: 1px solid #cbd5e1;
    background: #e2e8f0;
  }

  input[type="range"]::-moz-range-progress {
    height: 6px;
    border-radius: 999px;
    background-color: #2563eb;
  }

  input[type="range"]::-webkit-slider-thumb {
    -webkit-appearance: none;
    appearance: none;
    width: var(--thumb-size);
    height: var(--thumb-size);
    margin-top: calc((var(--track-height) + 2 * var(--track-border) - var(--thumb-size) - 2 * var(--thumb-border)) / 2);
    border-radius: 50%;
    background-color: #ffffff;
    border: 2px solid #2563eb;
    box-shadow: 0 1px 3px rgba(0, 0, 0, 0.15);
  }

  input[type="range"]::-moz-range-thumb {
    width: 12px;
    height: 12px;
    border-radius: 50%;
    background-color: #ffffff;
    border: 2px solid #2563eb;
    box-shadow: 0 1px 3px rgba(0, 0, 0, 0.15);
  }

  input[type="range"]:focus {
    outline: none;
  }

  .settings {
    display: flex;
    flex-direction: column;
    gap: 6px;
  }

  .settings h4 {
    margin: 14px 0 6px;
    font-size: 13px;
    font-weight: 600;
    color: #0f172a;
  }

  .settings h4:first-child {
    margin-top: 0;
  }

  .settings-card {
    padding: 0 16px;
    border: 1px solid #e2e8f0;
    border-radius: 10px;
    background: #ffffff;
  }

  .setting {
    display: flex;
    align-items: center;
    gap: 20px;
    padding: 12px 0;
  }

  .setting + .setting {
    border-top: 1px solid #eef2f7;
  }

  .setting-title {
    flex: 1;
    font-size: 13px;
    font-weight: 500;
    color: #0f172a;
  }

  .setting-control {
    display: flex;
    align-items: center;
    gap: 8px;
    font-size: 12.5px;
    color: #64748b;
  }

  .setting-control input[type="number"],
  .setting-control input[type="text"],
  .setting-control select {
    height: 30px;
    padding: 0 8px;
    border: 1px solid #cbd5e1;
    border-radius: 6px;
    background: #ffffff;
    font: inherit;
    font-size: 12.5px;
    color: #0f172a;
    box-sizing: border-box;
  }

  .setting-control input[type="number"] {
    width: 76px;
  }

  .setting-control input[type="text"] {
    width: 96px;
    font-family: 'IBM Plex Sans', 'Segoe UI', Arial, sans-serif;
  }

  .setting-control input[type="color"] {
    width: 34px;
    height: 30px;
    padding: 2px;
    border: 1px solid #cbd5e1;
    border-radius: 6px;
    background: #ffffff;
    box-sizing: border-box;
    cursor: pointer;
  }

  .setting-control input:focus,
  .setting-control select:focus {
    outline: none;
    border-color: #2563eb;
    box-shadow: 0 0 0 3px rgba(37, 99, 235, 0.2);
  }

  svg.preview-svg .section-box {
    transition: y 0.24s cubic-bezier(0.2, 0.8, 0.2, 1), height 0.24s cubic-bezier(0.2, 0.8, 0.2, 1);
  }

  svg.preview-svg .section-box.draggable,
  svg.preview-svg .section-title {
    cursor: move;
  }

  svg.preview-svg .section-outline {
    fill: none;
    stroke: #2563eb;
    stroke-width: 2;
    vector-effect: non-scaling-stroke;
    pointer-events: none;
  }

  svg.preview-svg .section.moving,
  svg.preview-svg .section.moving * {
    transition: none !important;
  }

  svg.preview-svg .align-guide {
    stroke: #2563eb;
    stroke-width: 1;
    stroke-dasharray: 4 3;
    vector-effect: non-scaling-stroke;
    pointer-events: none;
  }

  .chip-button {
    height: 26px;
    padding: 0 10px;
    border: 1px solid #cbd5e1;
    border-radius: 6px;
    background: #ffffff;
    font-family: inherit;
    font-size: 11px;
    font-weight: 600;
    color: #334155;
    cursor: pointer;
  }

  .chip-button:hover {
    border-color: #2563eb;
    color: #2563eb;
  }

  svg.preview-svg .row-label {
    cursor: text;
    transition: fill 0.15s ease;
  }

  svg.preview-svg .row-label:hover {
    fill: #2563eb;
  }

  svg.preview-svg .row-label.editing {
    fill: #2563eb;
  }

  svg.preview-svg .row-control {
    cursor: pointer;
  }

  svg.preview-svg .control-outline {
    fill: transparent;
    stroke: transparent;
    stroke-width: 1.5;
    vector-effect: non-scaling-stroke;
    transition: stroke 0.15s ease, fill 0.15s ease;
  }

  svg.preview-svg .row-control:hover .control-outline {
    stroke: #93c5fd;
  }

  svg.preview-svg .row-control.selected .control-outline {
    fill: rgba(37, 99, 235, 0.08);
    stroke: #2563eb;
  }

  svg.preview-svg .resize-handle {
    cursor: ew-resize;
  }

  svg.preview-svg .handle-hit {
    fill: transparent;
  }

  svg.preview-svg .handle-grip {
    fill: #2563eb;
    opacity: 0;
    transition: opacity 0.15s ease;
  }

  svg.preview-svg .section:hover .handle-grip {
    opacity: 0.35;
  }

  svg.preview-svg .resize-handle:hover .handle-grip,
  .svg-container.resizing svg.preview-svg .handle-grip {
    opacity: 0.9;
  }

  .svg-container.resizing,
  .svg-container.resizing * {
    cursor: ew-resize !important;
    user-select: none;
  }

  svg.preview-svg .section-remove {
    opacity: 0;
    cursor: pointer;
    transition: opacity 0.15s ease;
  }

  svg.preview-svg:not(.moving) .section:hover .section-remove {
    opacity: 1;
  }

  svg.preview-svg .section-remove circle {
    fill: #ffffff;
    stroke: #fca5a5;
    stroke-width: 2;
    vector-effect: non-scaling-stroke;
  }

  svg.preview-svg .section-remove path {
    stroke: #dc2626;
    stroke-width: 2.5;
    stroke-linecap: round;
    vector-effect: non-scaling-stroke;
  }

  svg.preview-svg .section-remove:hover circle {
    fill: #fee2e2;
  }

  .defaults {
    display: flex;
    flex-direction: column;
    gap: 6px;
  }

  .defaults h4 {
    margin: 14px 0 6px;
    font-size: 13px;
    font-weight: 600;
    color: #0f172a;
  }

  .defaults h4:first-child {
    margin-top: 0;
  }

  .save-row {
    display: flex;
    gap: 8px;
  }

  .save-row input {
    flex: 1;
    height: 32px;
    padding: 0 10px;
    border: 1px solid #cbd5e1;
    border-radius: 6px;
    font: inherit;
    font-size: 13px;
    color: #0f172a;
    box-sizing: border-box;
  }

  .save-row input:focus {
    outline: none;
    border-color: #2563eb;
    box-shadow: 0 0 0 3px rgba(37, 99, 235, 0.2);
  }

  .action {
    height: 32px;
    padding: 0 14px;
    border: 1px solid #cbd5e1;
    border-radius: 6px;
    background: #ffffff;
    font: inherit;
    font-size: 12.5px;
    font-weight: 600;
    color: #334155;
    cursor: pointer;
  }

  .action:hover:not(:disabled) {
    background: #f1f5f9;
  }

  .action.primary {
    border-color: #2563eb;
    background: #2563eb;
    color: #ffffff;
  }

  .action.primary:hover:not(:disabled) {
    background: #1d4ed8;
  }

  .action.danger {
    border-color: #fecaca;
    color: #b91c1c;
  }

  .action.danger:hover {
    background: #fef2f2;
  }

  .action:disabled {
    opacity: 0.45;
    cursor: default;
  }

  .default-list {
    margin: 0;
    padding: 0;
    list-style: none;
    border: 1px solid #e2e8f0;
    border-radius: 10px;
  }

  .default-list li {
    display: flex;
    align-items: center;
    gap: 8px;
    padding: 10px 12px;
  }

  .default-list li + li {
    border-top: 1px solid #eef2f7;
  }

  .default-name {
    flex: 1;
    font-size: 13px;
    font-weight: 500;
    color: #0f172a;
  }

  .default-meta {
    font-size: 12px;
    color: #94a3b8;
  }

  .defaults-empty {
    margin: 0;
    padding: 14px;
    border: 1px dashed #cbd5e1;
    border-radius: 10px;
    font-size: 12.5px;
    color: #64748b;
  }

</style>

<svelte:head>
  <title>{unsaved && !(autosaveFile && fileHandle) ? "• " : ""}{projectTitle} — Auto Settings</title>
</svelte:head>

<svelte:window onkeydown={handleKey} onpointerdown={handleOutside} onpointermove={movePointer} onpointerup={releasePointer}
               onresize={() => viewportTick += 1}/>

{#snippet colorInput(label, value, set)}
  <input type="color" aria-label={label} {value} oninput={(e) => set(e.currentTarget.value.toUpperCase())}>
  <input type="text" aria-label="{label} hex" {value} onchange={(e) => set(readHex(e, value))}>
{/snippet}

{#snippet fillRow(title, fill)}
  <div class="setting">
    <span class="setting-title">{title}</span>
    <div class="setting-control">
      <div class="segmented">
        <button type="button" class:on={fill.mode === "solid"} onclick={() => fill.mode = "solid"}>Solid</button>
        <button type="button" class:on={fill.mode === "gradient"} onclick={() => fill.mode = "gradient"}>Gradient</button>
      </div>
    </div>
  </div>
  {#if fill.mode === "gradient"}
    <div class="setting">
      <span class="setting-title">From · to</span>
      <div class="setting-control">
        {@render colorInput("Gradient start", fill.from, (value) => fill.from = value)}
        {@render colorInput("Gradient end", fill.to, (value) => fill.to = value)}
      </div>
    </div>
    <div class="setting">
      <span class="setting-title">Angle</span>
      <div class="setting-control">
        <input type="range" min="0" max="360" step="15" bind:value={fill.angle} style="width: 140px; --fill: {(fill.angle / 360) * 100}%">
        <span>{fill.angle}°</span>
      </div>
    </div>
  {:else}
    <div class="setting">
      <span class="setting-title">Colour</span>
      <div class="setting-control">
        {@render colorInput("Fill colour", fill.color, (value) => fill.color = value)}
      </div>
    </div>
  {/if}
{/snippet}

<div class="header">
  <div class="header-left">
    <div class="logo-section">
      <a class="logo-link" href="{base}/" title="Main · Auto Settings {version} · commit {__APP_COMMIT__}"><img class="logo" src={logo} alt="Auto Settings"></a>
    </div>
    <nav class="menus" aria-label="Main menu">
      <HeaderMenu label="File" items={fileItems} width={290}
                  status={{ label: "Saving to", value: fileHandle?.name ?? null, empty: "Not saved to a file yet" }}/>
      <HeaderMenu label="Export" items={exportItems} width={300}/>
      <button type="button" class="menu-toggle" class:on={variablePanel} aria-pressed={variablePanel} onclick={() => variablePanel = !variablePanel}>Variables</button>
    </nav>
    <span class="header-divider" aria-hidden="true"></span>
    <ProjectCrumb name={projectTitle} view={activePageName} fileName={fileHandle?.name ?? null} status={projectStatus}
                  onrename={renameProject} onresume={resumeAutosave}/>
  </div>
</div>

<div class="app-layout" class:with-variables={variablePanel}>
  {#if variablePanel}
    <VariablePanel names={variableNames} usage={variableUse} dragging={draggingVariable}
                   onmanage={() => variablesOpen = true} onclose={() => variablePanel = false}
                   ondrag={(name) => { draggingVariable = name; if (!name) dropTarget = null; }}/>
  {/if}
  <div class="viewer-section">
    <p class="viewer-hint">Hover the display and click + to add a setting, a settings section or a button, or click an empty spot to place a button there. Drag a button to move it, it snaps to the grid. Click a label or the title to rename it, click a control to change its type. Drag a row to reorder it, drag a box's side to resize.</p>
    <div class="svg-container" class:resizing={!!resizing} bind:this={viewer}>
      <svg class="preview-svg" class:moving={!!dragging || !!resizing} bind:this={previewSvg} width="{displayWidth}" height="{displayHeight}" viewBox="0 0 {displayWidth} {displayHeight}">
        <defs>
          {#if isFull && backgroundFill.mode === "gradient"}
            {@const axis = gradientAxis(backgroundFill.angle, backgroundFill.start, backgroundFill.end)}
            <linearGradient gradientUnits="objectBoundingBox" id="background_gradient" x1={axis.x1} x2={axis.x2} y1={axis.y1} y2={axis.y2}>
              <stop offset="0" stop-color={backgroundFill.from}/>
              <stop offset="1" stop-color={backgroundFill.to}/>
            </linearGradient>
          {/if}
          {#if settingsFill.mode === "gradient"}
            {@const axis = gradientAxis(settingsFill.angle, settingsFill.start, settingsFill.end)}
            <linearGradient gradientUnits="objectBoundingBox" id="settings_gradient" x1={axis.x1} x2={axis.x2} y1={axis.y1} y2={axis.y2}>
              <stop offset="0" stop-color={settingsFill.from}/>
              <stop offset="1" stop-color={settingsFill.to}/>
            </linearGradient>
          {/if}
          <pattern id="layout_grid" width={gridSize} height={gridSize} patternUnits="userSpaceOnUse">
            <path d="M {gridSize} 0 L 0 0 L 0 {gridSize}" fill="none" stroke="#CBD5E1" stroke-width="1" vector-effect="non-scaling-stroke"/>
          </pattern>
        </defs>
        {#if isFull}
          <rect class="canvas-backdrop" x="0" y="0" width="{displayWidth}" height="{displayHeight}" fill="{backgroundFillRef}" data-hit role="presentation"
                onclick={openAdd}/>
          {#if moving?.moved || resizing?.box}
            <rect x="0" y="0" width="{displayWidth}" height="{displayHeight}" fill="url(#layout_grid)" opacity="0.45" pointer-events="none"/>
          {/if}
          <text class="title-text" class:editing={editingTitle} data-hit onpointerdown={startTitleEdit}
                x={displayWidth / 2} y="{titleBaselineY}" font-family="Roboto" font-size={titleFontSize} font-weight="bold" fill="#1E293B" text-anchor="middle">{settingsTitle || "Untitled"}</text>
        {/if}
        {#each buttons as entry (entry.button.key)}
          {@const size = entry.size}
          {@const cx = entry.x + size / 2}
          {@const cy = entry.y + size / 2}
          {@const radius = size * CLOSE_BUTTON.radius}
          <g class="title-button" class:selected={selected?.key === entry.button.key} data-hit role="button" tabindex="-1"
             aria-label="{entry.button.type === "close" ? "Close" : roundIcon(entry.button.icon)} button"
             onclick={() => selectButton(entry.button.key)} onkeydown={(e) => e.key === "Enter" && selectButton(entry.button.key)}
             onpointerenter={() => hovered = { kind: "button", key: entry.button.key }} onpointerleave={() => hovered = null}
             transition:appear={{ delay: 60 }}>
            <rect class="hit" x={entry.x - 4} y={entry.y - 4} width={size + 8} height={size + 8} rx="10"/>
            {#if entry.button.type === "close"}
              {@const arm = size * CLOSE_BUTTON.arm}
              <circle cx={cx} cy={cy} r={radius} fill={CLOSE_BUTTON.fill}/>
              <path d="M {cx - arm} {cy - arm} L {cx + arm} {cy + arm} M {cx + arm} {cy - arm} L {cx - arm} {cy + arm}"
                    stroke="#FFFFFF" stroke-width={size * CLOSE_BUTTON.stroke}
                    stroke-linecap="round" stroke-linejoin="round" fill="none"/>
            {:else}
              {@const icon = ROUND_ICONS[roundIcon(entry.button.icon)]}
              {@const outline = roundIconOutline(entry.button.icon, size)}
              <circle cx={cx} cy={cy} r={size * ROUND_BUTTON.radius / ROUND_ICON_BOX} fill={ROUND_BUTTON.fill}
                      stroke={ROUND_BUTTON.stroke} stroke-width={ROUND_BUTTON.strokeWidth} style={settingsShadow}/>
              <path d={icon.d} fill={ROUND_ICON_FILL} fill-rule={icon.rule ?? "nonzero"}
                    stroke={outline ? ROUND_BUTTON.fill : "none"} stroke-width={outline}
                    transform={roundIconTransform(entry.button.icon, entry.x, entry.y, size)}/>
            {/if}
          </g>
        {/each}

        {#each layout as entry (entry.section.key)}
          <g class="section" class:moving={(moving?.moved && moving.items?.some((item) => item.section === entry.section)) || resizing?.sections?.some((item) => item.section === entry.section)} transition:appear>
            <rect class="section-box" class:draggable={isFull} data-hit role="presentation" onpointerdown={(e) => pressSection(e, entry)} x={entry.x} fill="{settingsFillRef}" stroke="{settingsBackgroundStroke}" stroke-width="1" rx="10" ry="10" width="{entry.width}"
                  style="{settingsShadow}; y: {entry.y}px; height: {entry.height}px"/>
            {#if selectedSectionKeys.includes(entry.section.key)}
              <rect class="section-outline" x={entry.x - 4} y={entry.y - 4} width={entry.width + 8} height={entry.height + 8} rx="13" ry="13"/>
            {/if}
            {#if entry.title}
              <text class="section-title" data-hit role="presentation" onpointerdown={(e) => pressSection(e, entry)}
                    x={entry.contentLeft} y={entry.titleBaselineY} font-family="Roboto" font-size={sectionTitleSize} font-weight="bold" fill="#1E293B" text-anchor="start">{entry.title}</text>
            {/if}
            {#if entry.titleDividerY !== null}
              <line x1={entry.contentLeft} x2={entry.contentRight} y1={entry.titleDividerY} y2={entry.titleDividerY} stroke="#E2E8F0" stroke-width="1"/>
            {/if}
            {#each entry.rows as row, index (row.setting.key)}
              {#if index > 0}
                <line x1={entry.contentLeft} x2={entry.contentRight} y1={row.dividerY} y2={row.dividerY} stroke="#E2E8F0" stroke-width="1"/>
              {/if}
            {/each}
            {#each entry.rows as row (row.setting.key)}
              {@const isDragged = dragging?.key === row.setting.key}
              <g class="row" class:dragging={isDragged} data-hit role="button" tabindex="-1" aria-label={row.setting.title}
                 style="transform: translate(0px, {row.top + (isDragged ? dragging.offset : 0)}px)"
                 onpointerdown={(e) => pressRow(e, entry, row)}
                 onpointerenter={() => hovered = { kind: "setting", key: row.setting.key }} onpointerleave={() => hovered = null}>
                <g transition:appear={{ delay: 60 }}>
                  <rect class="hit" x={entry.x + 6} y={-paddingElements / 2 + 2} width={entry.width - 12} height={elementHeight + paddingElements - 4} rx="8"/>
                  <text class="row-label" class:editing={editingLabel === row.setting.key} data-part="label"
                        x={entry.contentLeft} y={row.baselineY - row.top} font-family="Roboto" font-size={rowFontSize} fill="#1E293B" text-anchor="start">{row.setting.title || "Untitled"}</text>
                  {#if row.subtitle}
                    <text class="row-label row-subtitle" class:editing={editingLabel === row.setting.key} data-part="label" x={entry.contentLeft} y={row.subtitleBaselineY - row.top} font-family="Roboto" font-size={subtitleFontSize} fill={SUBTITLE_COLOR} text-anchor="start">{row.subtitle}</text>
                  {/if}
                  <g class="row-control" class:selected={selectedKeys.includes(row.setting.key)} class:linking={!!draggingVariable} data-part="control"
                     ondragover={(e) => overVariable(e, row.setting)} ondragleave={() => dropTarget = null} ondrop={(e) => dropVariable(e, row.setting)}>
                    <rect class="control-outline" x={row.x - 4} y="-4" width={row.width + 8} height={elementHeight + 8} rx="9"/>
                    <foreignObject x={row.x} y="0" width={row.width} height={elementHeight}>
                      <div xmlns="http://www.w3.org/1999/xhtml" class="preview-control" style="--input-font-size: {inputFontSize}px"
                           title={[row.setting.variable, row.setting.minuteVariable].filter(Boolean).join(" : ") || "No variable linked"}>
                        {#if row.setting.type === "dropdown"}
                          <div class="fake-input dropdown" class:linked={!!row.setting.variable} class:drop={dropTarget?.key === row.setting.key}><span>{row.setting.variable || "Combobox"}</span><span>▾</span></div>
                        {:else if row.setting.type === "switch"}
                          <div class="preview-switch" class:drop={dropTarget?.key === row.setting.key}><span class="knob"></span></div>
                        {:else if row.setting.type === "time"}
                          <div class="time-input">
                            <div class="fake-input" data-field="variable" class:linked={!!row.setting.variable} class:drop={dropTarget?.key === row.setting.key && dropTarget.field === "variable"}>00</div>
                            <span class="time-colon">:</span>
                            <div class="fake-input" data-field="minuteVariable" class:linked={!!row.setting.minuteVariable} class:drop={dropTarget?.key === row.setting.key && dropTarget.field === "minuteVariable"}>00</div>
                          </div>
                        {:else}
                          <div class="value-input">
                            <div class="fake-input" class:linked={!!row.setting.variable} class:drop={dropTarget?.key === row.setting.key}>{row.setting.variable || "In/Out Value"}</div>
                            {#if row.unit}<span class="value-unit" style="width: {row.unitWidth}px">{row.unit}</span>{/if}
                          </div>
                        {/if}
                      </div>
                    </foreignObject>
                  </g>
                </g>
              </g>
            {/each}
            {#each ["left", "right"] as side (side)}
              {@const x = side === "left" ? entry.x : entry.x + entry.width}
              <g class="resize-handle" data-hit role="separator" aria-orientation="vertical" aria-label="Resize the settings box from the {side}"
                 onpointerdown={(e) => pressResize(e, entry.section, side)}>
                <rect class="handle-hit" x={x - HANDLE_WIDTH / 2} y={entry.y} width={HANDLE_WIDTH} height={entry.height}/>
                <rect class="handle-grip" x={x - 3} y={entry.y + entry.height / 2 - Math.min(24, entry.height / 4)} width="6" height={Math.min(48, entry.height / 2)} rx="3"/>
              </g>
            {/each}
            {#if isFull && layout.length > 1}
              <g class="section-remove" data-hit role="button" tabindex="0" aria-label="Remove this settings section"
                 transform="translate({entry.x + entry.width} {entry.y})"
                 onclick={() => removeSection(entry.section.key)} onkeydown={(e) => e.key === "Enter" && removeSection(entry.section.key)}>
                <circle r="11"/>
                <path d="M -4 -4 L 4 4 M 4 -4 L -4 4"/>
              </g>
            {/if}
          </g>
        {/each}

        {#each guides as guide (guide.axis)}
          {#if guide.axis === "x"}
            <line class="align-guide" x1={guide.at} x2={guide.at} y1="0" y2={displayHeight}/>
          {:else}
            <line class="align-guide" x1="0" x2={displayWidth} y1={guide.at} y2={guide.at}/>
          {/if}
        {/each}
        {#each insertSlots as slot (slot.id)}
          <g class="insert" data-hit role="button" tabindex="0"
             aria-label="Add a setting" transform="translate({slot.x} {slot.y})"
             onclick={() => insertSetting(slot.section, slot.index)}
             onkeydown={(e) => e.key === "Enter" && insertSetting(slot.section, slot.index)}>
            <circle class="insert-hit" r={MARKER_RADIUS + 6}/>
            <circle class="insert-dot" r={MARKER_RADIUS}/>
            <path d="M -5 0 H 5 M 0 -5 V 5"/>
          </g>
        {/each}
        {#if isFull}
          {#each columnEnds as end (end.column.key)}
            <g class="insert add-section" class:active={adding?.column === end.column} data-hit role="button" tabindex="0" aria-label="Add a settings section or a button below"
               transform="translate({end.x + end.width / 2} {end.bottom + canvasMargin / 2})"
               onclick={() => openAddBelow(end)} onkeydown={(e) => e.key === "Enter" && openAddBelow(end)}>
              <rect class="insert-hit" x="-38" y="-14" width="76" height="28"/>
              <rect class="insert-dot" x="-28" y="-8" width="56" height="16" rx="8"/>
              <path d="M -4 0 H 4 M 0 -4 V 4"/>
            </g>
          {/each}
          {#each ["left", "right"] as side (side)}
            <g class="insert add-column" data-hit role="button" tabindex="0" aria-label="Add a settings section on the {side}"
               transform="translate({side === "left" ? -SIDE_OFFSET : displayWidth + SIDE_OFFSET} {settingsY + (displayHeight - canvasMargin - settingsY) / 2})"
               onclick={() => addColumn(side)} onkeydown={(e) => e.key === "Enter" && addColumn(side)}>
              <rect class="insert-hit" x="-14" y="-38" width="28" height="76"/>
              <rect class="insert-dot" x="-8" y="-28" width="16" height="56" rx="8"/>
              <path d="M -4 0 H 4 M 0 -4 V 4"/>
            </g>
          {/each}
        {/if}
        {#each boxButtons as button (button.key)}
          <g class="box-button" class:selected={selected?.key === button.key} data-hit role="button" tabindex="-1" aria-label={button.text}
             onpointerdown={(e) => pressElement(e, button)}
             onpointerenter={() => hovered = { kind: "box", key: button.key }} onpointerleave={() => hovered = null}>
            <rect x={button.x} y={button.y} width={button.width} height={button.height} rx={button.radius} fill={button.fill}/>
            <text x={button.x + button.width / 2} y={button.y + button.height / 2 + button.fontSize * centralRatio} text-anchor="middle"
                  font-family="Roboto" font-weight="bold" font-size={button.fontSize} fill={button.color}>{button.text}</text>
            <rect class="box-outline" x={button.x - 4} y={button.y - 4} width={button.width + 8} height={button.height + 8} rx={button.radius + 3}/>
            <rect class="box-resize" data-hit role="separator" aria-label="Resize the button" x={button.x + button.width - 7} y={button.y + button.height - 7} width="14" height="14" rx="3"
                  onpointerdown={(e) => pressBoxResize(e, button)}/>
          </g>
        {/each}
        {#each buttonSlots as slot (slot.side)}
          <g class="insert button-slot" class:active={picker?.side === slot.side} data-hit role="button" tabindex="0"
             aria-label="Add a title button on the {slot.side}" transform="translate({slot.x} {slot.y})"
             onclick={() => openPicker({ side: slot.side, x: slot.x, y: slot.y })}
             onkeydown={(e) => e.key === "Enter" && openPicker({ side: slot.side, x: slot.x, y: slot.y })}>
            <circle class="insert-hit" r={buttonSize * 0.42}/>
            <circle class="insert-dot" r={buttonSize * 0.3}/>
            <path d="M -6 0 H 6 M 0 -6 V 6"/>
          </g>
        {/each}
      </svg>

      <div class="canvas-chip top-left">
        <span>Build</span>
        <div class="segmented">
          <button type="button" class:on={isFull} onclick={() => buildMode = "full"}>Full display</button>
          <button type="button" class:on={!isFull} onclick={() => { buildMode = "section"; closeOverlays(); }}>Settings section only</button>
        </div>
        {#if freeLayout}
          <button type="button" class="chip-button" title="Put the sections back in columns, one under another" onclick={autoLayout}>Auto layout</button>
        {/if}
      </div>

      <div class="canvas-chip bottom-right">
        <output>{displayWidth} × {displayHeight} px</output>
        {#if isFull}
          <label class="chip-field">Grid
            <input type="number" aria-label="Grid size" min="5" step="5" value={gridSize}
                   onchange={(e) => { const next = e.currentTarget.valueAsNumber; if (next >= 5) gridSize = next; }}>
          </label>
          <span>px</span>
        {/if}
      </div>

      {#if adding && previewSvg && viewer}
        {@const anchor = toLocal(adding.x, adding.y)}
        <div class="canvas-popover picker below" style="left: {anchor.left}px; top: {anchor.top + 10}px">
          <span class="popover-title">{adding.column ? "Add below" : "Add here"}</span>
          <div class="pick-list">
            <button type="button" class="pick" onclick={() => addElement("section")}>{adding.column ? "Settings section" : "Settings section (new column)"}</button>
            <button type="button" class="pick" onclick={() => addElement("button")}>Button</button>
          </div>
        </div>
      {/if}

      <datalist id="ctouch-pages">
        {#each pages as page (page.id)}
          <option value={ctouchPageName(page.name)}>{page.name}</option>
        {/each}
      </datalist>

      {#if selectedBox && previewSvg && viewer}
        {@const place = sidePlace(selectedBox.x, selectedBox.x + selectedBox.width, selectedBox.y)}
        <div class="canvas-popover panel side" bind:offsetHeight={panelHeight} bind:offsetWidth={panelWidth} style="left: {place.left}px; top: {place.top}px">
          <div class="panel-head">
            <span class="popover-title">Button</span>
            <button type="button" class="panel-close" aria-label="Close" onclick={() => selected = null}>&times;</button>
          </div>
          <div class="options">
            <span class="option-name">Text</span>
            <input type="text" aria-label="Button text" value={selectedBox.text} oninput={(e) => selectedBox.text = e.currentTarget.value}>
            <span class="option-name">Opens page</span>
            <input type="text" aria-label="Opens page" list="ctouch-pages" placeholder="c.touch page, or none" value={selectedBox.page ?? ""}
                   oninput={(e) => selectedBox.page = e.currentTarget.value}>
            <span class="option-name">Size</span>
            <div class="option-pair">
              <input type="number" aria-label="Button width" min={gridSize} step={gridSize} value={selectedBox.width}
                     onchange={(e) => { const next = e.currentTarget.valueAsNumber; if (next > 0) selectedBox.width = next; }}>
              <span>×</span>
              <input type="number" aria-label="Button height" min={gridSize} step={gridSize} value={selectedBox.height}
                     onchange={(e) => { const next = e.currentTarget.valueAsNumber; if (next > 0) selectedBox.height = next; }}>
            </div>
            <span class="option-name">Font</span>
            <input type="number" aria-label="Button font size" min="8" max="96" step="1" value={selectedBox.fontSize}
                   onchange={(e) => { const next = e.currentTarget.valueAsNumber; if (next >= 8) selectedBox.fontSize = next; }}>
            <span class="option-name">Fill</span>
            <div class="option-pair">{@render colorInput("Button fill", selectedBox.fill, (value) => selectedBox.fill = value)}</div>
            <span class="option-name">Text colour</span>
            <div class="option-pair">{@render colorInput("Button text colour", selectedBox.color, (value) => selectedBox.color = value)}</div>
          </div>
          <button type="button" class="panel-remove" onclick={() => removeElement(selectedBox.key)}>Remove button</button>
        </div>
      {/if}

      {#if editingTitle && isFull && previewSvg && viewer}
        {@const anchor = toLocal(displayWidth / 2, titleBaselineY)}
        <input class="title-input" type="text" aria-label="Display title" bind:value={settingsTitle} use:focusInput
               style="left: {anchor.left}px; top: {anchor.top - titleFontSize * anchor.scale}px; font-size: {titleFontSize * anchor.scale}px; height: {titleFontSize * 1.5 * anchor.scale}px"
               onkeydown={(e) => { if (e.key === "Enter" || e.key === "Escape") editingTitle = false; }} onblur={() => editingTitle = false}>
      {/if}

      {#if labelRow && previewSvg && viewer}
        {@const place = labelPlace(labelRow)}
        <div class="canvas-popover panel side" bind:offsetHeight={panelHeight} bind:offsetWidth={panelWidth} style="left: {place.left}px; top: {place.top}px">
          <div class="panel-head">
            <span class="popover-title">Label</span>
            <button type="button" class="panel-close" aria-label="Close" onclick={() => editingLabel = null}>&times;</button>
          </div>
          <div class="options">
            <span class="option-name">Title</span>
            <input type="text" aria-label="Setting title" value={labelRow.setting.title} use:focusInput
                   oninput={(e) => labelRow.setting.title = e.currentTarget.value}
                   onkeydown={closeLabelOnKey}>
            <span class="option-name">Subtitle</span>
            <input type="text" aria-label="Subtitle" placeholder="Optional, shown under the title" value={labelRow.setting.subtitle ?? ""}
                   oninput={(e) => labelRow.setting.subtitle = e.currentTarget.value}
                   onkeydown={closeLabelOnKey}>
          </div>
        </div>
      {/if}

      {#if picker && previewSvg && viewer}
        {@const anchor = toLocal(picker.x, picker.y)}
        <div class="canvas-popover picker below" style="left: {anchor.left}px; top: {anchor.top + 22}px">
          <span class="popover-title">Add a title button ({picker.side})</span>
          <div class="pick-list">
            {#each BUTTON_TYPES as option (option.id)}
              <button type="button" class="pick" onclick={() => addButtonOn(picker.side, option.id)}>{option.label}</button>
            {/each}
          </div>
        </div>
      {/if}

      {#if selectedRow && selectedEntry && previewSvg && viewer}
        {@const place = sidePlace(selectedEntry.x, selectedEntry.x + selectedEntry.width, selectedRow.top)}
        {@const many = selectedRows.length > 1}
        {@const type = sharedSetting("type")}
        <div class="canvas-popover panel side" bind:offsetHeight={panelHeight} bind:offsetWidth={panelWidth} style="left: {place.left}px; top: {place.top}px">
          <div class="panel-head">
            <span class="popover-title">{many ? `${selectedRows.length} settings` : selectedRow.setting.title || "Setting"}</span>
            <button type="button" class="panel-close" aria-label="Close" onclick={() => selected = null}>&times;</button>
          </div>
          <div class="options">
            <span class="option-name">Type</span>
            <div class="segmented">
              {#each SETTING_TYPES as option (option.id)}
                <button type="button" class:on={type === option.id} onclick={() => setSelected("type", option.id)}>{option.label}</button>
              {/each}
            </div>
            {#if many}
              <span class="option-name">Variables</span>
              <span class="option-note">Set one at a time</span>
            {:else if type === "time"}
              <span class="option-name">Hours</span>
              <input type="text" aria-label="Hours variable" placeholder="Variable, or drag one here" value={selectedRow.setting.variable ?? ""}
                     oninput={(e) => selectedRow.setting.variable = e.currentTarget.value}>
              <span class="option-name">Minutes</span>
              <input type="text" aria-label="Minutes variable" placeholder="Variable, or drag one here" value={selectedRow.setting.minuteVariable ?? ""}
                     oninput={(e) => selectedRow.setting.minuteVariable = e.currentTarget.value}>
            {:else}
              <span class="option-name">Variable</span>
              <input type="text" aria-label="Variable" placeholder="Variable, or drag one here" value={selectedRow.setting.variable ?? ""}
                     oninput={(e) => selectedRow.setting.variable = e.currentTarget.value}>
            {/if}
            {#if type === "dropdown"}
              <span class="option-name">Options</span>
              <textarea aria-label="Options" rows="3" placeholder={sharedSetting("options", "") === undefined ? "Mixed" : "One option per line"} value={sharedSetting("options", "") ?? ""}
                        oninput={(e) => setSelected("options", e.currentTarget.value)}></textarea>
            {:else if type === "value"}
              <span class="option-name">Decimals</span>
              <input type="number" aria-label="Decimals" min="0" max="6" step="1" placeholder="Mixed" value={sharedSetting("decimals", 1) ?? ""}
                     oninput={(e) => { const next = e.currentTarget.valueAsNumber; if (Number.isInteger(next) && next >= 0 && next <= 6) setSelected("decimals", next); }}>
              <span class="option-name">Min / Max</span>
              <div class="option-pair">
                <input type="number" aria-label="Minimum" placeholder={sharedSetting("min", null) === undefined ? "Mixed" : "None"} step="any" value={sharedSetting("min", null) ?? ""}
                       oninput={(e) => { const next = e.currentTarget.valueAsNumber; setSelected("min", Number.isFinite(next) ? next : null); }}>
                <input type="number" aria-label="Maximum" placeholder={sharedSetting("max", null) === undefined ? "Mixed" : "None"} step="any" value={sharedSetting("max", null) ?? ""}
                       oninput={(e) => { const next = e.currentTarget.valueAsNumber; setSelected("max", Number.isFinite(next) ? next : null); }}>
              </div>
              <span class="option-name">Symbol</span>
              <input type="text" aria-label="Symbol" placeholder={sharedSetting("unit", "") === undefined ? "Mixed" : "For example °C or %"} value={sharedSetting("unit", "") ?? ""}
                     oninput={(e) => setSelected("unit", e.currentTarget.value)}>
            {/if}
          </div>
          {#if !many}<p class="panel-hint">Ctrl or Shift + click more inputs to edit them together.</p>{/if}
          <button type="button" class="panel-remove" onclick={removeSelected}>{many ? `Remove ${selectedRows.length} settings` : "Remove setting"}</button>
        </div>
      {/if}

      {#if selectedSections.length && !moving?.moved && !resizing && previewSvg && viewer}
        {@const group = groupBox(selectedSections)}
        {@const place = sidePlace(group.x, group.x + group.width, group.y)}
        {@const many = selectedSections.length > 1}
        {@const widths = selectedSections.map((entry) => entry.width)}
        <div class="canvas-popover panel side" bind:offsetHeight={panelHeight} bind:offsetWidth={panelWidth} style="left: {place.left}px; top: {place.top}px">
          <div class="panel-head">
            <span class="popover-title">{many ? `${selectedSections.length} sections` : selectedSections[0].title || "Section"}</span>
            <button type="button" class="panel-close" aria-label="Close" onclick={() => selected = null}>&times;</button>
          </div>
          <div class="options">
            {#if !many}
              <span class="option-name">Title</span>
              <input type="text" aria-label="Section title" placeholder="Optional, shown at the top" value={selectedSections[0].section.title ?? ""}
                     oninput={(e) => selectedSections[0].section.title = e.currentTarget.value}>
            {/if}
            <span class="option-name">Width</span>
            <input type="number" aria-label="Section width" min={settingsWidthMin} max={settingsWidthMax} step="10"
                   placeholder="Mixed" value={widths.every((width) => width === widths[0]) ? widths[0] : ""}
                   onchange={(e) => setSectionWidth(e.currentTarget.valueAsNumber)}>
            {#if many}
              <span class="option-name">Align</span>
              <div class="segmented">
                <button type="button" title="Align left ({shortcutOf("left")})" onclick={() => alignSections("left")}>Left</button>
                <button type="button" title="Align centre ({shortcutOf("centre")})" onclick={() => alignSections("centre")}>Centre</button>
                <button type="button" title="Align right ({shortcutOf("right")})" onclick={() => alignSections("right")}>Right</button>
              </div>
              <span class="option-name"></span>
              <div class="segmented">
                <button type="button" title="Align top ({shortcutOf("top")})" onclick={() => alignSections("top")}>Top</button>
                <button type="button" title="Align middle ({shortcutOf("middle")})" onclick={() => alignSections("middle")}>Middle</button>
                <button type="button" title="Align bottom ({shortcutOf("bottom")})" onclick={() => alignSections("bottom")}>Bottom</button>
              </div>
              {#if selectedSections.length > 2}
                <span class="option-name">Spread</span>
                <div class="segmented">
                  <button type="button" title="Spread across ({spreadShortcut("x")})" onclick={() => distributeSections("x")}>Across</button>
                  <button type="button" title="Spread down ({spreadShortcut("y")})" onclick={() => distributeSections("y")}>Down</button>
                </div>
              {/if}
            {/if}
          </div>
          <p class="panel-hint">{many ? "Drag any of them to move them together; dragging a side resizes them all." : "Ctrl or Shift + click more sections to move, resize and align them together. Arrows nudge, Delete removes."}</p>
        </div>
      {/if}

      {#if selectedButton && previewSvg && viewer}
        {@const place = sidePlace(selectedButton.x, selectedButton.x + selectedButton.size, selectedButton.y)}
        <div class="canvas-popover panel side" bind:offsetHeight={panelHeight} bind:offsetWidth={panelWidth} style="left: {place.left}px; top: {place.top}px">
          <div class="panel-head">
            <span class="popover-title">Title button</span>
            <button type="button" class="panel-close" aria-label="Close" onclick={() => selected = null}>&times;</button>
          </div>
          <div class="options">
            <span class="option-name">Type</span>
            <div class="segmented">
              {#each BUTTON_TYPES as option (option.id)}
                <button type="button" class:on={selectedButton.button.type === option.id} onclick={() => selectedButton.button.type = option.id}>{option.label}</button>
              {/each}
            </div>
            <span class="option-name">Size</span>
            <div class="size-field">
              <input type="number" aria-label="Button size" min="16" max="400" step="1" placeholder={String(buttonSize)} value={selectedButton.button.size ?? ""}
                     oninput={(e) => { const next = e.currentTarget.valueAsNumber; if (Number.isFinite(next) && next >= 16) selectedButton.button.size = next; else if (e.currentTarget.value === "") delete selectedButton.button.size; }}>
              <span class="option-note">px{selectedButton.button.size ? "" : " (default)"}</span>
            </div>
            {#if selectedButton.button.type !== "close"}
              <span class="option-name">Icon</span>
              <div class="icon-field">
              <div class="icon-grid">
                {#each ROUND_ICON_NAMES as name (name)}
                  {@const icon = ROUND_ICONS[name]}
                  <button type="button" class="icon-pick" class:on={roundIcon(selectedButton.button.icon) === name} title={name} aria-label={name}
                          onclick={() => selectedButton.button.icon = name}>
                    <svg viewBox="0 0 121 121" aria-hidden="true">
                      <path d={icon.d} fill="currentColor" fill-rule={icon.rule ?? "nonzero"} transform={roundIconTile(name)}/>
                    </svg>
                  </button>
                {/each}
              </div>
              <span class="option-note">{roundIcon(selectedButton.button.icon)}</span>
              </div>
            {/if}
            <span class="option-name">Side</span>
            <div class="segmented">
              <button type="button" class:on={selectedButton.button.side === "left"} onclick={() => selectedButton.button.side = "left"}>Left</button>
              <button type="button" class:on={selectedButton.button.side === "right"} onclick={() => selectedButton.button.side = "right"}>Right</button>
            </div>
            <span class="option-name">Opens page</span>
            <input type="text" aria-label="Opens page" list="ctouch-pages" placeholder="c.touch page, or none" value={selectedButton.button.page ?? ""}
                   oninput={(e) => selectedButton.button.page = e.currentTarget.value}>
          </div>
          <button type="button" class="panel-remove" onclick={() => removeButton(selectedButton.button.key)}>Remove button</button>
        </div>
      {/if}
    </div>
  </div>
</div>

<PageTabs {pages} active={activePage} onselect={selectPage} onadd={addPage} onrename={renamePage} ondelete={deletePage}
          onmove={movePage} onduplicate={duplicatePage}
          version={version} build={__APP_COMMIT__}/>
{#if fileNotice}
  <div class="file-notice" role="status">{fileNotice}</div>
{/if}

{#if defaultsOpen}
  <Modal title="Defaults" subtitle="Saved displays to start from, kept in this browser" width={520} onclose={() => defaultsOpen = false}>
    <div class="defaults">
      <h4>Save the current display</h4>
      <form class="save-row" onsubmit={(e) => { e.preventDefault(); saveDefault(); }}>
        <input type="text" placeholder="Name, for example Fan coil unit" aria-label="Default name" bind:value={defaultName}>
        <button type="submit" class="action primary" disabled={!defaultName.trim()}>Save</button>
      </form>
      <h4>Saved defaults</h4>
      {#if savedDefaults.length}
        <ul class="default-list">
          {#each savedDefaults as entry (entry.name)}
            <li>
              <span class="default-name">{entry.name}</span>
              <span class="default-meta">{settingCount(entry.display)} settings</span>
              <button type="button" class="action" onclick={() => applyDefault(entry)}>Load</button>
              <button type="button" class="action danger" onclick={() => deleteDefault(entry)}>Delete</button>
            </li>
          {/each}
        </ul>
      {:else}
        <p class="defaults-empty">No defaults saved yet. Build a display, give it a name above and save it.</p>
      {/if}
    </div>
  </Modal>
{/if}

{#if variablesOpen}
  <VariableList names={variableNames} usage={variableUse} subtitle="Names to link to the settings, for the c.touch export" onadd={addVariables}
                onremove={(name) => variableNames = variableNames.filter((entry) => entry !== name)}
                onclear={() => variableNames = []} onclose={() => variablesOpen = false}/>
{/if}

{#if settingsOpen}
  <Modal title="Settings" subtitle="Sizes, fonts and colours of the generated display" width={560} onclose={() => settingsOpen = false}>
    <div class="settings">
      <h4>Inputs</h4>
      <div class="settings-card">
        <div class="setting">
          <span class="setting-title">Input element size</span>
          <div class="setting-control">
            <input type="number" aria-label="Input width" min="40" step="10" bind:value={elementWidth}>
            <span>×</span>
            <input type="number" aria-label="Input height" min="20" step="2" bind:value={elementHeight}>
            <span>px</span>
          </div>
        </div>
        <div class="setting">
          <span class="setting-title">Label font size</span>
          <div class="setting-control">
            <input type="number" aria-label="Label font size" min="8" step="1" bind:value={rowFontSize}>
          </div>
        </div>
        <div class="setting">
          <span class="setting-title">Section title font size</span>
          <div class="setting-control">
            <input type="number" aria-label="Section title font size" min="8" step="1" bind:value={sectionTitleSize}>
          </div>
        </div>
        <div class="setting">
          <span class="setting-title">Subtitle font size</span>
          <div class="setting-control">
            <input type="number" aria-label="Subtitle font size" min="8" step="1" bind:value={subtitleFontSize}>
          </div>
        </div>
        <div class="setting">
          <span class="setting-title">Input font size</span>
          <div class="setting-control">
            <select aria-label="Input font size" bind:value={inputFontSize}>
              {#each INPUT_FONT_SIZES as size (size)}
                <option value={size}>{size}</option>
              {/each}
            </select>
          </div>
        </div>
      </div>

      <h4>Settings box</h4>
      <div class="settings-card">
        {@render fillRow("Fill", settingsFill)}
        <div class="setting">
          <span class="setting-title">Border</span>
          <div class="setting-control">
            {@render colorInput("Border colour", settingsBackgroundStroke, (value) => settingsBackgroundStroke = value)}
          </div>
        </div>
      </div>

      <h4>Full display</h4>
      <div class="settings-card">
        <div class="setting">
          <span class="setting-title">Title button size</span>
          <div class="setting-control">
            <input type="number" aria-label="Title button size" min="16" step="4" bind:value={buttonSize}>
            <span>px</span>
          </div>
        </div>
        {@render fillRow("Canvas background", backgroundFill)}
      </div>

      <h4>c.touch</h4>
      <div class="settings-card">
        <div class="setting">
          <span class="setting-title">Screen size</span>
          <div class="setting-control">
            <input type="number" aria-label="c.touch screen width" min="100" step="1" bind:value={ctouch.width}>
            <span>×</span>
            <input type="number" aria-label="c.touch screen height" min="100" step="1" bind:value={ctouch.height}>
            <span>px</span>
          </div>
        </div>
        <div class="setting">
          <span class="setting-title">Tag prefix</span>
          <div class="setting-control">
            <input type="text" aria-label="c.touch tag prefix" bind:value={ctouch.prefix}>
          </div>
        </div>
        <div class="setting">
          <span class="setting-title">Float type</span>
          <div class="setting-control">
            <input type="text" aria-label="c.touch float type" bind:value={ctouch.float}>
          </div>
        </div>
      </div>
    </div>
  </Modal>
{/if}
