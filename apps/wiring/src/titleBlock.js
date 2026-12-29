/* Title block fields the user fills in, saved with the file. */
export const TITLE_FIELDS = [
  { key: "project", label: "Project", field: "Projekt", lines: 3 },
  { key: "content", label: "Drawing content", field: "Vsebina načrta", lines: 2 },
  { key: "number", label: "Drawing number", field: "Št. načrta" },
  { key: "phase", label: "Phase", field: "Faza", placeholder: "PID" },
  { key: "date", label: "Date", field: "Datum" }
];

export function cleanTitle(saved){
  const title = {};
  for (const { key } of TITLE_FIELDS) if (typeof saved?.[key] === "string" && saved[key].trim()) title[key] = saved[key].trim();
  return title;
}
