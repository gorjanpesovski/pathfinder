export const OBJECT_CSV_DEFAULTS = {
  folder: "",
  type: "",
  source: "Connect",
  namespace: "1",
  prefix: ""
};

const HEADER = "<NodeName>;<DataType>;<TypeDefinition>;<NodeValue>;<Description>;<HistoryGroups>;<MirrorInput>;<MirrorOutput>;<MirrorInputOutput>;<RelMirrorBase>;<RelMirrorInput>;<RelMirrorOutput>;<RelMirrorInputOutput>;<OnDemand>";

export function registerType(address){
  const text = String(address ?? "").trim().toUpperCase();
  if (/^(HRR|IRR)\d/.test(text)) return "float";
  if (/^(HRD|IRD)\d/.test(text)) return "int32";
  if (/^(HR|IR)\d/.test(text)) return "int16";
  if (/^[01]\d+$/.test(text)) return "boolean";
  return null;
}

export function objectName(name){
  return String(name ?? "").trim().replace(/\./g, "_");
}

function quoted(value){
  return /[;"\n]/.test(value) ? `"${value.replace(/"/g, "\"\"")}"` : value;
}

function cleanPath(path){
  return String(path ?? "").trim().replace(/^\.+|\.+$/g, "");
}

export function topicAddress(topic, options){
  const source = String(options.source ?? "").trim() || OBJECT_CSV_DEFAULTS.source;
  const namespace = String(options.namespace ?? "").trim() || OBJECT_CSV_DEFAULTS.namespace;
  const node = topic.includes(".") ? `"${topic}"` : topic;
  return `${source}/ns=${namespace};s=${node}`;
}

export function mirrorAddress(topic, register, options){
  return `${topicAddress(topic, options)}.${register}`;
}

export function topicOf(connection, options){
  const prefix = cleanPath(options.prefix);
  return prefix ? `${prefix}.${connection}` : connection;
}

export function objectsCsv(entries, options){
  const folder = cleanPath(options.folder);
  const type = String(options.type ?? "").trim();
  const lines = [HEADER];
  const skipped = [];
  let variables = 0;
  let objects = 0;
  for (const { name, connection, symbols } of entries) {
    const object = objectName(name);
    if (!connection) {
      skipped.push(`${name}: no connect topic (needs an IP address)`);
      continue;
    }
    if (!symbols?.length) {
      skipped.push(`${name}: no registers`);
      continue;
    }
    const path = folder ? `${folder}.${object}` : object;
    const topic = topicOf(connection, options);
    lines.push(`${path};object;${type};;${object};;;;;;;;;`);
    objects += 1;
    for (const symbol of symbols) {
      const dataType = registerType(symbol.address);
      if (!dataType) {
        skipped.push(`${name}.${symbol.name}: unknown register type ${symbol.address}`);
        continue;
      }
      lines.push(`${path}.${symbol.name};${dataType};62;;${symbol.name};;;;${quoted(mirrorAddress(topic, symbol.name, options))};;;;;`);
      variables += 1;
    }
  }
  return { text: lines.join("\n") + "\n", variables, objects, skipped };
}
