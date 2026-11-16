import { fitTarget, scaleText } from "@pathfinder/diagram/target.js";
import { textToAtvise } from "@pathfinder/core/tools/text.js";
import { atviseDocument } from "@pathfinder/core/export/atvise.js";
import { hydronicToSvg, hydronicFlowScript } from "@pathfinder/diagram/export.js";
import { roomsToSvg, roomLabelsToSvg, layered, isRoomShape } from "@pathfinder/floorplan/rooms.js";
import { curveToSvg } from "@pathfinder/floorplan/curve.js";
import { titleBarSvg } from "@pathfinder/core/titleBar.js";
import { connectConfig } from "@pathfinder/network/connect.js";
import { topicAddress, topicOf } from "@pathfinder/network/objectsCsv.js";

export function createExports(ctx){
  function deviceBases(){
    const options = { ...ctx.connectBase, prefix: ctx.connectFolder };
    const { topics } = connectConfig(ctx.pageShapes("network"));
    return new Map([...topics].map(([id, topic]) => [id, topicAddress(topicOf(topic, options), options)]));
  }

  function buildSvg(){
    if (ctx.app === "hydronic" || ctx.app === "network") {
      const target = ctx.exportTargets.atvise;
      const bar = ctx.titleBar;
      const fit = fitTarget({ width: ctx.canvasWidth, height: ctx.canvasHeight }, target);
      const scaledTexts = ctx.shapes.filter((shape) => shape.kind === "text").map((shape) => textToAtvise(scaleText(shape, fit)));
      const script = ctx.app === "hydronic" && ctx.flowColours ? hydronicFlowScript(ctx.shapes, ctx.hydronicStyle, fit) : "";
      const style = ctx.app === "network" ? { ...ctx.hydronicStyle, deviceBases: deviceBases() } : ctx.hydronicStyle;
      return atviseDocument(target.width, target.height, [hydronicToSvg(ctx.shapes, style, fit), ...scaledTexts, titleBarSvg(bar?.layout, fit)].filter(Boolean).join("\n"), script);
    }
    const body = [roomsToSvg(ctx.shapes, ctx.roomStyle, ctx.canvasFill), ...layered(ctx.shapes).filter((shape) => !isRoomShape(shape) && shape.kind !== "image" && shape.kind !== "wall").map((shape) => {
      if (shape.kind === "curve") return curveToSvg(shape, ctx.lineColor);
      if (shape.kind === "text") return textToAtvise(shape);
      if (shape.kind === "line") {
        return `<path d="${ctx.pathFor(shape.points)}" fill="none" id="trace_${shape.id}" stroke="${ctx.lineColor}" stroke-linecap="square" stroke-linejoin="miter" stroke-width="${ctx.lineWidth}"/>`;
      }
      return `<rect fill="${ctx.rectFilled ? ctx.rectFill : "none"}" height="${shape.height}" id="rect_${shape.id}" stroke="${ctx.rectStroke}" stroke-width="${ctx.lineWidth}" width="${shape.width}" x="${shape.x}" y="${shape.y}"/>`;
    }), roomLabelsToSvg(ctx.shapes, ctx.roomStyle), titleBarSvg(ctx.titleBar?.layout)].filter(Boolean).join("\n  ");

    return atviseDocument(ctx.canvasWidth, ctx.canvasHeight, body);

  }

  function startExport(){
    if (ctx.app === "hydronic" || ctx.app === "network") ctx.atviseDialog = true;
    else handleExport();
  }

  function confirmAtvise(prefix){
    if (ctx.app === "network") ctx.connectFolder = String(prefix ?? "").trim().replace(/^\.+|\.+$/g, "");
    else ctx.nodePrefix = String(prefix ?? "").trim();
    ctx.atviseDialog = false;
    handleExport();
  }

  async function handleExport(){
    try {
      await navigator.clipboard.writeText(buildSvg());
      ctx.showFileNotice("SVG copied to the clipboard");
    } catch (err) {
      ctx.showFileNotice(`Could not copy: ${err.message}`);
    }
  }

  return { buildSvg, startExport, confirmAtvise, handleExport };
}
