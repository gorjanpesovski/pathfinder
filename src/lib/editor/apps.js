import { ELEMENT_GROUPS } from "@pathfinder/floorplan/furniture.js";
import { HYDRONIC_GROUPS, NETWORK_GROUPS, ELECTRIC_GROUPS } from "@pathfinder/diagram/elements.js";

export const GENERAL_TOOLS = ["select", "pan", "text"];

export const GENERAL_SHORTCUTS = { s: "select", h: "pan", t: "text" };

function defineApp(config){
  return {
    ...config,
    tools: [...GENERAL_TOOLS, ...config.special],
    shortcuts: { ...GENERAL_SHORTCUTS, ...config.specialShortcuts }
  };
}

export const APPS = [
  defineApp({
    id: "floorplan",
    route: "floorplan",
    label: "Floor plan",
    description: "Floors, rooms, walls, doors and furniture",
    special: ["room-rect", "room-poly", "curve"],
    specialShortcuts: { r: "room-rect", p: "room-poly", c: "curve" },
    elements: ELEMENT_GROUPS,
    elementsHint: "Open the element library: doors and furniture by category. Click one, then click inside a room to place it.",
    automations: true,
    exports: ["svg"]
  }),
  defineApp({
    id: "hydronic",
    route: "hydronic",
    label: "Hydronic station",
    description: "Pumps, valves, heat exchangers and piping",
    special: ["pipe"],
    specialShortcuts: { p: "pipe" },
    elements: HYDRONIC_GROUPS,
    elementsHint: "Open the element library: equipment, valves and sensors by category. Click one, then click on the drawing or on a pipe to place it.",
    views: [{ id: "drawing", label: "Drawing" }, { id: "io", label: "IO list" }],
    automations: false,
    exports: ["svg", "pgd"]
  }),
  defineApp({
    id: "network",
    route: "network",
    label: "Network topology",
    description: "Controllers, switches, devices and their links",
    special: ["pipe"],
    specialShortcuts: { p: "pipe" },
    elements: NETWORK_GROUPS,
    elementsHint: "Open the element library: controllers, switches and devices by category. Click one, then click on the drawing to place it.",
    pipeLabel: "Connection",
    automations: false,
    exports: ["svg"]
  }),
  defineApp({
    id: "electrical",
    route: "wiring",
    label: "Wiring diagram",
    description: "Power, control and communication wiring",
    special: ["pipe"],
    specialShortcuts: { p: "pipe" },
    elements: ELECTRIC_GROUPS,
    panHint: "Drag to move the view. Middle mouse or Space + drag also pans. The wheel changes the page, Ctrl + wheel zooms.",
    elementsHint: "Open the element library: electrical symbols by category. Click one, then click on the drawing to place it.",
    views: [{ id: "drawing", label: "Drawing" }, { id: "io", label: "Wiring list" }],
    pipeLabel: "Wire",
    automations: false,
    exports: ["pdf"]
  })
];

export function appById(id){
  return APPS.find((entry) => entry.id === id) ?? APPS[0];
}

export function appByRoute(route){
  return APPS.find((entry) => entry.route === route) ?? null;
}
