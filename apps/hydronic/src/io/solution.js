import { parseNrbf, writeNrbf, walkGraph } from "./nrbf.js";

export const SOLUTION_FORMATS = ["WindowsForms10PersistentObject"];

const FLOOR_HEATING = {
  load: () => import("./solution-templates.js").then((module) => ({ packed: module.HEATING_SOLUTION, variables: module.HEATING_VARIABLES })),
  pou: "Talno_Ogrevanje",
  libraries: ["PID_Adv_2 v3.0.1", "Scheduler v1.1.9"],
  names: {
    pump: "NO17_Vklop_P41_Crpalka_Talno_Ogrevanje_A",
    valve: "Y1_Pogon_Mesalni_Ventil_Talno_Ogrevanje_A",
    supply: "AI_N2_U2_Temperatura_Dovod_Talno_Ogrevanje",
    thermostat: "ALM_DI_ID8_Varnostni_Termostat_Talno_Ogrevanje",
    outdoor: "AI_U2_Zunanje_Tipalo_Temperature",
    outdoorAlarm: "ALM_ERR_AI_U2_Zunanje_Tipalo_Temperature",
    mode: "Hlajenje_Ogrevanje"
  },
  thermostatVariables: ["Varnostna_Temperatura", "Zakasnitev_Sprozanje_Alarma"]
};

const MIXING = {
  ...FLOOR_HEATING,
  curve: true,
  layout: {
    moves: [{ ids: [239, 241, 290, 291, 292, 297, 298, 300], dx: 16, dy: 0 }]
  },
  withoutThermostat: {
    remove: [252, 314, 320],
    moves: [{ ids: [223, 253, 257, 258, 321, 326, 327], dx: -464, dy: 24 }],
    links: [{ from: [229, 0], to: [223, 2], pins: [".Sel_BOOL", ".In2"], points: [[1408, 372], [1408, 372], [1520, 372], [1536, 372]] }]
  }
};

const START_VARIABLES = [
  "Vklop_Na_Tzunajno", "IZKLOP_VKLOP_URNIK", "Delovanje_Po_Urniku", "Status_Urnika", "Setpoint_Vklop_Na_Tzunanjo_OGR", "Vklop_Na_Tzunanjo_Aktiven_OGR",
  "Zakasnitev_Vklop_Na_Tzunanjo", "Diferenca_Vklopa_Na_Tzun_Brez_Zakasnitve", "Potreba_po_Delovanju", "Avtomatsko_Delovanje",
  "Varnostna_Temperatura", "Zakasnitev_Sprozanje_Alarma"
];

const PUMP = {
  load: () => import("./solution-templates.js").then((module) => ({ packed: module.PUMP_SOLUTION, variables: module.COMBINED_VARIABLES })),
  pou: "RO_Kemijski_Institut",
  libraries: ["Scheduler v1.1.9"],
  names: {
    pump: "N4_NO1_Crpalka_Dovod_Kemijski_Institut_A",
    thermostat: "ALM_DI_ID8_Varnostni_Termostat_Talno_Ogrevanje",
    outdoor: "AI_U1_Tipalo_Zunanje_Temperature",
    outdoorAlarm: "ALM_ERR_AI_U1_Tipalo_Zunanje_Temperature",
    mode: "Hlajenje_Ogrevanje"
  },
  thermostatVariables: ["Varnostna_Temperatura", "Zakasnitev_Sprozanje_Alarma"],
  curve: false,
  keep: START_VARIABLES,
  withThermostat: {
    adds: [
      `<PouCall Top="276" Left="2112" Width="128" Height="96" DataType="Sel_BOOL" DispayInstanceName="true" BackgroundColor="LightGrey" GradientColor="LightGrey" Alpha="255" Key="111" />`,
      `<Variable Top="288" Left="1792" Width="304" Name="ALM_DI_ID8_Varnostni_Termostat_Talno_Ogrevanje.Active" Height="24" BackgroundColor="SteelBlue" GradientColor="SkyBlue" Alpha="255" DisplayMode="NameAndAlias" CommentPosition="None" DataType="BOOL" Key="112" />`,
      `<Variable Top="336" Left="2032" Width="64" Name="FALSE" Height="24" BackgroundColor="LightGrey" GradientColor="LightGrey" Alpha="255" DisplayMode="NameAndAlias" CommentPosition="None" DataType="" Key="113" NameColor="Black" DataTypeColor="Black" />`
    ],
    rewire: [{ from: [109, 0], to: [3, 2], next: [111, 1], pin: ".In1", points: [[1776, 324], [1776, 324], [2096, 324], [2112, 324]] }],
    moves: [{ ids: [3, 32, 36, 37, 93, 105, 106], dx: 464, dy: -24 }],
    links: [
      { from: [112, 0], to: [111, 0], pins: ["ALM_DI_ID8_Varnostni_Termostat_Talno_Ogrevanje", ".Sel1"], points: [[2096, 300], [2096, 300], [2096, 300], [2112, 300]] },
      { from: [113, 0], to: [111, 2], pins: ["FALSE", ".In2"], points: [[2096, 348], [2096, 348], [2096, 348], [2112, 348]] },
      { from: [111, 0], to: [3, 2], pins: [".Sel_BOOL", ".In2"], points: [[2240, 300], [2240, 300], [2352, 300], [2368, 300]] }
    ]
  }
};

const heatingName = (name) => name.replace(/(?<=^|_)(Ogrevanja|Ogrevanje|Ogr)(?=_|$)/g, "OGR");
const coolingName = (name) => name.replace(/(?<=^|_)(Ogrevanja|Ogrevanje|Ogr|OGR)(?=_|$)/g, "HLA");
const combinedName = (name) => heatingName(name).replace(/(?<=^|_)(Hlajenja|Hlajenje|Hla)(?=_|$)/g, "HLA");

const HEATING_COOLING = {
  load: () => import("./solution-templates.js").then((module) => ({ packed: module.COMBINED_SOLUTION, variables: module.COMBINED_VARIABLES })),
  pou: "ROH_Celice_KN_Konvektorji",
  libraries: ["PID_Adv_2 v3.0.1", "Scheduler v1.1.9"],
  names: {
    pump: "NO7_Crpalka_Dovod_Celice_KN_Konvektorji_OGR_HLA_A",
    valve: "Y1_Mesalni_Ventil_Dovod_Celice_KN_Konvektorji_A",
    supply: "AI_U5_Temperatura_Dovod_Celice_KN_Konvektorji",
    thermostat: "ALM_DI_ID8_Varnostni_Termostat_Talno_Ogrevanje",
    outdoor: "AI_U1_Tipalo_Zunanje_Temperature",
    outdoorAlarm: "ALM_ERR_AI_U1_Tipalo_Zunanje_Temperature",
    mode: "Hlajenje_Ogrevanje"
  },
  thermostatVariables: ["Varnostna_Temperatura", "Zakasnitev_Sprozanje_Alarma"],
  curve: true,
  combined: true,
  local: combinedName,
  variant: {
    constants: { 147: "Trenutni_Setpoint" }
  },
  layout: {
    moves: [{ ids: [73, 75, 124, 125, 126, 131, 132, 134, 173, 175, 184, 185, 190, 191, 193, 194], dx: 16, dy: 0 }]
  },
  withThermostat: {
    adds: [
      `<PouCall Top="300" Left="2208" Width="128" Height="96" DataType="Sel_BOOL" DispayInstanceName="true" BackgroundColor="LightGrey" GradientColor="LightGrey" Alpha="255" Key="244" />`,
      `<Variable Top="312" Left="1888" Width="304" Name="ALM_DI_ID8_Varnostni_Termostat_Talno_Ogrevanje.Active" Height="24" BackgroundColor="SteelBlue" GradientColor="SkyBlue" Alpha="255" DisplayMode="NameAndAlias" CommentPosition="None" DataType="BOOL" Key="245" />`,
      `<Variable Top="360" Left="2128" Width="64" Name="FALSE" Height="24" BackgroundColor="LightGrey" GradientColor="LightGrey" Alpha="255" DisplayMode="NameAndAlias" CommentPosition="None" DataType="" Key="246" NameColor="Black" DataTypeColor="Black" />`
    ],
    rewire: [{ from: [242, 0], to: [57, 2], next: [244, 1], pin: ".In1", points: [[1872, 348], [1872, 348], [2192, 348], [2208, 348]] }],
    moves: [{ ids: [57, 91, 92, 167], dx: 448, dy: -24 }],
    links: [
      { from: [245, 0], to: [244, 0], pins: ["ALM_DI_ID8_Varnostni_Termostat_Talno_Ogrevanje", ".Sel1"], points: [[2192, 324], [2192, 324], [2192, 324], [2208, 324]] },
      { from: [246, 0], to: [244, 2], pins: ["FALSE", ".In2"], points: [[2192, 372], [2192, 372], [2192, 372], [2208, 372]] },
      { from: [244, 0], to: [57, 2], pins: [".Sel_BOOL", ".In2"], points: [[2336, 324], [2336, 324], [2448, 324], [2464, 324]] }
    ]
  }
};

const SOLUTIONS = {
  heating: { ...MIXING, local: heatingName },
  cooling: {
    ...MIXING,
    cooling: true,
    local: coolingName,
    variant: {
      operators: { 231: ">", 234: "+", 235: ">" },
      constants: { 283: "FALSE" },
      place: { 326: [2192, 288] },
      rewire: [
        { from: [326, 0], to: [253, 1], next: [253, 2], pin: ".In2", points: [[2256, 300], [2256, 300], [2256, 300], [2272, 300]] },
        { from: [223, 0], to: [253, 2], next: [253, 1], pin: ".In1", points: [[2128, 300], [2128, 300], [2144, 300], [2144, 276], [2272, 276]] }
      ]
    }
  },
  heatingPump: { ...PUMP, local: heatingName },
  coolingPump: {
    ...PUMP,
    cooling: true,
    local: coolingName,
    variant: {
      operators: { 11: ">", 14: "+", 15: ">" },
      place: { 93: [2096, 264] },
      rewire: [
        { from: [93, 0], to: [32, 1], next: [32, 2], pin: ".In2", points: [[2160, 276], [2160, 276], [2160, 276], [2176, 276]] },
        { from: [3, 0], to: [32, 2], next: [32, 1], pin: ".In1", points: [[2032, 276], [2032, 276], [2048, 276], [2048, 252], [2176, 252]] }
      ]
    }
  },
  combined: HEATING_COOLING,
  combinedPump: {
    ...HEATING_COOLING,
    curve: false,
    layout: null,
    keep: [...START_VARIABLES, "Setpoint_Vklop_Na_Tzunanjo_HLA", "Vklop_Na_Tzunanjo_Aktiven_HLA"],
    variant: {
      remove: [
        71, 72, 73, 74, 75, 76, 77, 78, 79, 80, 84, 108, 109, 110, 111, 112, 113, 114, 115, 116, 118, 119, 120, 121, 122, 123, 124, 125, 126, 127, 128,
        129, 130, 131, 132, 133, 134, 135, 136, 137, 138, 139, 140, 141, 142, 143, 144, 145, 147, 164, 165, 166, 168, 169, 170, 171, 173, 174, 175, 176,
        177, 178, 179, 180, 181, 182, 183, 184, 185, 186, 187, 188, 189, 190, 191, 192, 193, 194, 195, 196, 197, 198, 199, 202, 203, 204, 205, 206, 207,
        208, 209, 210, 211, 212, 213, 214, 216, 217
      ]
    }
  }
};

const PINS = { Sel_BOOL: [3, 1], NOT: [1, 1], SecToTime: [1, 1], TON: [2, 2], TOF: [2, 2], Scheduler: [1, 3] };

const GLYPHS = "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ_.";
const ADVANCES = [
  1086, 1229, 983, 1229, 1106, 676, 1229, 1182, 512, 512, 1032, 512, 1798, 1182, 1229, 1229, 1229, 723, 899, 727, 1182, 999, 1505, 962, 999, 920,
  1351, 1222, 1335, 1531, 1087, 1038, 1488, 1564, 586, 784, 1214, 1005, 1945, 1622, 1636, 1186, 1636, 1257, 1101, 1088, 1489, 1307, 2011, 1255, 1180, 1186,
  868, 516
];
const ADVANCE = new Map([...GLYPHS].map((glyph, index) => [glyph, ADVANCES[index]]));

function fitWidth(name){
  const text = [...name].reduce((sum, glyph) => sum + (ADVANCE.get(glyph) ?? 1159), 0) * 11 / 2048;
  return Math.max(64, Math.ceil((text + 14) / 16) * 16);
}

const cache = new Map();

export function solutionLibraries(type){
  return SOLUTIONS[type]?.libraries ?? [];
}

export function solutionLocal(type, name){
  return SOLUTIONS[type]?.local(name) ?? name;
}

export function solutionInfo(type){
  const solution = SOLUTIONS[type];
  return { cooling: !!solution?.cooling, curve: !!solution?.curve, combined: !!solution?.combined };
}

async function unpack(base64){
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index += 1) bytes[index] = binary.charCodeAt(index);
  const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream("gzip"));
  return new Uint8Array(await new Response(stream).arrayBuffer());
}

async function cached(key, make){
  if (!cache.has(key)) cache.set(key, await make());
  return cache.get(key);
}

async function template(type){
  const solution = SOLUTIONS[type];
  if (!solution) throw new Error(`There is no ${type} branch solution yet`);
  const base = await cached(solution.load, async () => {
    const { packed, variables } = await solution.load();
    return { bytes: await unpack(packed), variables };
  });
  return { ...solution, ...base };
}

function renamer(solution, pou, names){
  const kept = new Set([solution.pou, ...Object.values(solution.names)]);
  const swaps = Object.entries(solution.names)
    .filter(([role]) => names[role])
    .sort((a, b) => b[1].length - a[1].length)
    .map(([role, from]) => ({ pattern: new RegExp(`(?<![A-Za-z0-9_])${from}(\\.Active)?(?![A-Za-z0-9_])`, "g"), to: names[role] }));
  const header = new RegExp(`^PROGRAM ${solution.pou}(\\r?\\n)`);
  return (text) => {
    let value = text.replace(/[A-Za-z_][A-Za-z0-9_]*/g, (token) => kept.has(token) ? token : solution.local(token));
    for (const { pattern, to } of swaps) value = value.replace(pattern, (match, active) => active ? to.active : to.plain);
    if (value === solution.pou) return pou;
    if (value === `${solution.pou}.AcfMlge`) return `${pou}.AcfMlge`;
    return value.replace(header, `PROGRAM ${pou}$1`);
  };
}

function editPlan(solution, thermostat){
  const parts = [solution.layout, solution.variant, thermostat ? solution.withThermostat : solution.withoutThermostat].filter(Boolean);
  const removed = new Set(parts.flatMap((part) => part.remove ?? []));
  const place = Object.assign({}, ...parts.map((part) => part.place ?? {}));
  const operators = Object.assign({}, ...parts.map((part) => part.operators ?? {}));
  const constants = Object.assign({}, ...parts.map((part) => part.constants ?? {}));
  const rewire = parts.flatMap((part) => part.rewire ?? []);
  const moves = parts.flatMap((part) => part.moves ?? []);
  const links = parts.flatMap((part) => part.links ?? []);
  const adds = parts.flatMap((part) => part.adds ?? []);
  const delta = (id) => moves.filter((move) => move.ids.includes(id)).reduce((sum, move) => [sum[0] + move.dx, sum[1] + move.dy], [0, 0]);
  const shift = ([x, y], [dx, dy]) => [x + dx, y + dy];
  return {
    removed,
    renamed: new Set(),
    links,
    adds,
    operators,
    constants,
    position(id, x, y){
      return shift(place[id] ?? [x, y], delta(id));
    },
    arc(from, to, points){
      if (removed.has(from[0]) || removed.has(to[0])) return null;
      const change = rewire.find((entry) => entry.from.join() === from.join() && entry.to.join() === to.join());
      const target = change?.next ?? to;
      let route = change?.points ?? points;
      const start = delta(from[0]);
      const end = delta(target[0]);
      if (start.join() === end.join()) route = route.map((point) => shift(point, start));
      else route = route.map((point, index) => index < 2 ? shift(point, start) : index >= route.length - 2 ? shift(point, end) : point);
      return { to: target, pin: change?.pin, points: route };
    }
  };
}

const pair = (text) => text.split(",").map(Number);

function attrs(xml){
  return Object.fromEntries([...xml.matchAll(/(\w+)="([^"]*)"/g)].map((match) => [match[1], match[2].replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, "\"").replace(/&amp;/g, "&")]));
}

function bodyLines(adds, eol){
  const parsed = adds.map((xml) => ({ tag: xml.match(/^<(\w+)/)[1], ...attrs(xml) }));
  const boxes = parsed.filter((entry) => entry.tag === "PouCall").flatMap((entry) => {
    const [inputs, outputs] = PINS[entry.DataType] ?? [2, 1];
    return [
      `@BOX:${entry.Key},P=(${entry.Left},${entry.Top}),S=(${entry.Width},${entry.Height}),C=(${inputs},${outputs}),X=${entry.Name ?? entry.DataType}${eol}`,
      `T=${entry.Name ? entry.DataType : 0}${eol}`
    ];
  });
  const variables = parsed.filter((entry) => entry.tag === "Variable")
    .map((entry) => `@VAR:${entry.Key},P=(${entry.Left},${entry.Top}),S=(${entry.Width},${entry.Height}),C=(1,1),X=${entry.Name}${eol}`);
  return [...boxes, ...variables];
}

function withAddedBody(text, adds){
  if (!adds.length) return text;
  const lines = text.split("\n");
  const eol = lines[0].endsWith("\r") ? "\r" : "";
  const added = bodyLines(adds, eol);
  const boxes = added.filter((line, index) => line.startsWith("@BOX:") || added[index - 1]?.startsWith("@BOX:"));
  const variables = added.filter((line) => line.startsWith("@VAR:"));
  const firstVar = lines.findIndex((line) => line.startsWith("@VAR:"));
  const firstArc = lines.findIndex((line) => line.startsWith("@ARC:"));
  return [...lines.slice(0, firstVar), ...boxes, ...lines.slice(firstVar, firstArc), ...variables, ...lines.slice(firstArc)].join("\n");
}

function withAddedXml(text, adds){
  if (!adds.length) return text;
  const lines = text.split("\n");
  const last = lines.findLastIndex((line) => /^\s*<(PouCall|Variable) /.test(line));
  const indent = lines[last].match(/^\s*/)[0];
  const eol = lines[last].endsWith("\r") ? "\r" : "";
  return [...lines.slice(0, last + 1), ...adds.map((xml) => `${indent}${xml}${eol}`), ...lines.slice(last + 1)].join("\n");
}

function reshapeBody(text, rename, plan){
  text = withAddedBody(text, plan.adds);
  const sources = new Set([...[...text.matchAll(/^@ARC:.*?F=\((\d+),/gm)].map((match) => +match[1]), ...plan.links.map((link) => link.from[0])]);
  const lines = text.split("\n");
  const out = [];
  let linked = !plan.links.length;
  for (let index = 0; index < lines.length; index += 1) {
    const line = lines[index];
    const eol = line.endsWith("\r") ? "\r" : "";
    const arc = line.match(/^(@ARC:.*?)F=\((\d+,\d+)\),T=\((\d+,\d+)\)/);
    if (arc) {
      const route = lines[index + 1].replace(/\r$/, "").match(/^P=\((.*)\)$/)[1].split(";").map((point) => point.split(".").map(Number));
      const next = plan.arc(pair(arc[2]), pair(arc[3]), route);
      index += 1;
      if (!next) continue;
      out.push(`${arc[1]}F=(${arc[2]}),T=(${next.to.join(",")})${eol}`, `P=(${next.points.map((point) => point.join(".")).join(";")})${eol}`);
      continue;
    }
    const box = line.match(/^@BOX:(\d+),P=\((-?\d+),(-?\d+)\)(,.*?,X=)(.*?)\r?$/);
    if (box) {
      if (plan.removed.has(+box[1])) {
        index += 1;
        continue;
      }
      const [x, y] = plan.position(+box[1], +box[2], +box[3]);
      out.push(`@BOX:${box[1]},P=(${x},${y})${box[4]}${plan.operators[box[1]] ?? box[5]}${eol}`);
      continue;
    }
    const variable = line.match(/^@VAR:(\d+),P=\((-?\d+),(-?\d+)\),S=\((\d+),(\d+)\),(.*?),X=(.*?)\r?$/);
    if (variable) {
      const [, id, x, y, width, height, rest] = variable;
      const name = plan.constants[id] ?? variable[7];
      if (plan.removed.has(+id)) continue;
      let [left, top] = plan.position(+id, +x, +y);
      let size = +width;
      if (plan.renamed.has(+id)) {
        size = fitWidth(rename(name));
        if (sources.has(+id)) left += +width - size;
      }
      out.push(`@VAR:${id},P=(${left},${top}),S=(${size},${height}),${rest},X=${name}${eol}`);
      continue;
    }
    if (!linked && line.startsWith("#end_info")) {
      for (const { from, to, points } of plan.links) out.push(`@ARC:D=0,Z=(0,0),F=(${from.join(",")}),T=(${to.join(",")})${eol}`, `P=(${points.map((point) => point.join(".")).join(";")})${eol}`);
      linked = true;
    }
    out.push(line);
  }
  const ids = out.map((line) => line.match(/^@(?:BOX|VAR):(\d+),/)).filter(Boolean).map((match) => +match[1]);
  return out.map((line) => {
    const eol = line.endsWith("\r") ? "\r" : "";
    if (line.startsWith("@@NBID=")) return `@@NBID=${ids.length}${eol}`;
    if (line.startsWith("NextId=")) return `NextId=${Math.max(parseInt(line.slice(7), 10), ...ids)}${eol}`;
    return line;
  }).join("\n");
}

function reshapeDiagram(text, rename, plan){
  text = withAddedXml(text, plan.adds);
  const sources = new Set([...[...text.matchAll(/<Connection [^>]*Key="\((\d+),/g)].map((match) => +match[1]), ...plan.links.map((link) => link.from[0])]);
  const lines = text.split("\n");
  const last = lines.findLastIndex((line) => line.trimStart().startsWith("<Connection "));
  const out = [];
  const escape = (value) => value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  lines.forEach((line, index) => {
    const eol = line.endsWith("\r") ? "\r" : "";
    const indent = line.match(/^\s*/)[0];
    const connection = line.match(/^\s*<Connection .*? Points="([^"]*)".*?Key="\((\d+,\d+)\)\((\d+,\d+)\)"/);
    const element = line.match(/^\s*<(PouCall|Variable) .*?Key="(\d+)"/);
    if (connection) {
      const route = connection[1].split(" ").map(pair);
      const next = plan.arc(pair(connection[2]), pair(connection[3]), route);
      if (next) {
        line = line.replace(/ Points="[^"]*"/, ` Points="${next.points.map((point) => point.join(",")).join(" ")}"`)
          .replace(/ Key="[^"]*"/, ` Key="(${connection[2]})(${next.to.join(",")})"`);
        if (next.pin) line = line.replace(/ To="[^"]*"/, ` To="${next.pin}"`);
        const constant = plan.constants[pair(connection[2])[0]];
        if (constant) line = line.replace(/ From="[^"]*"/, ` From="${constant}"`);
        out.push(line);
      }
    } else if (element) {
      const id = +element[2];
      if (!plan.removed.has(id)) {
        let [left, top] = plan.position(id, +line.match(/ Left="(-?\d+)"/)[1], +line.match(/ Top="(-?\d+)"/)[1]);
        if (element[1] === "PouCall" && plan.operators[id]) line = line.replace(/ DataType="[^"]*"/, ` DataType="${escape(plan.operators[id])}"`);
        if (element[1] === "Variable") {
          if (plan.constants[id]) line = line.replace(/ Name="[^"]*"/, ` Name="${plan.constants[id]}"`);
          const name = line.match(/ Name="([^"]*)"/)[1];
          if (plan.renamed.has(id)) {
            const width = +line.match(/ Width="(\d+)"/)[1];
            const fitted = fitWidth(rename(name));
            if (sources.has(id)) left += width - fitted;
            line = line.replace(/ Width="\d+"/, ` Width="${fitted}"`);
          }
        }
        out.push(line.replace(/ Left="-?\d+"/, ` Left="${left}"`).replace(/ Top="-?\d+"/, ` Top="${top}"`));
      }
    } else out.push(line);
    if (index === last) {
      for (const { from, to, pins, points } of plan.links) {
        out.push(`${indent}<Connection From="${pins[0]}" To="${pins[1]}" Points="${points.map((point) => point.join(",")).join(" ")}" PenColor="Black" IsArrow="false" LineStyle="Solid" LineType="Normal" Key="(${from.join(",")})(${to.join(",")})" />${eol}`);
      }
    }
  });
  return out.join("\n");
}

export async function branchSolution(type, pou, names, { thermostat = true } = {}){
  const solution = await template(type);
  const prefix = solution.bytes.slice(0, 16);
  const root = parseNrbf(solution.bytes, 16);
  const rename = renamer(solution, pou, names);
  const plan = editPlan(solution, thermostat);
  const reshape = (text) => {
    if (/^PROGRAM /.test(text) && text.includes("@VAR:")) return reshapeBody(text, rename, plan);
    if (text.startsWith("<?xml") && text.includes("<Variable ")) return reshapeDiagram(text, rename, plan);
    return text;
  };
  const decoder = new TextDecoder("utf-8", { ignoreBOM: true });
  const encoder = new TextEncoder();
  const textOf = (node) => node.kind === "string" ? node.value : node.bytes ? decoder.decode(node.bytes) : "";
  const note = (id, name) => {
    if (rename(name) !== name) plan.renamed.add(+id);
  };
  const noteXml = (text) => {
    for (const [xml] of text.matchAll(/<Variable [^>]*>/g)) note(xml.match(/ Key="(\d+)"/)?.[1], xml.match(/ Name="([^"]*)"/)?.[1] ?? "");
  };
  walkGraph(root, (node) => {
    const text = textOf(node);
    if (/^PROGRAM /.test(text)) for (const match of text.matchAll(/^@VAR:(\d+),.*?,X=(.*?)\r?$/gm)) note(match[1], match[2]);
    if (text.startsWith("<?xml")) noteXml(text);
  });
  noteXml(plan.adds.join("\n"));
  for (const id of Object.keys(plan.constants)) plan.renamed.add(+id);
  walkGraph(root, (node) => {
    if (node.kind === "string") node.value = rename(reshape(node.value));
    else if (node.bytes) {
      const text = decoder.decode(node.bytes);
      const next = rename(reshape(text));
      if (next !== text) node.bytes = encoder.encode(next);
    }
  });
  const body = writeNrbf(root);
  const out = new Uint8Array(prefix.length + body.length);
  out.set(prefix);
  out.set(body, prefix.length);
  return out;
}

export async function branchVariables(type, { thermostat = true } = {}){
  const { variables, local, thermostatVariables, keep } = await template(type);
  const list = keep ? variables.filter((entry) => keep.includes(entry.name)) : variables;
  return list.filter((entry) => thermostat || !thermostatVariables.includes(entry.name)).map((entry) => ({
    name: local(entry.name),
    dataType: entry.dataType,
    io: false,
    protocol: !!entry.protocol,
    ui: !!entry.ui,
    dev: !!entry.dev,
    log: false,
    retain: !!entry.retain,
    decimals: entry.decimals,
    min: entry.min ?? "",
    max: entry.max ?? "",
    initial: entry.initial,
    comment: ""
  }));
}
