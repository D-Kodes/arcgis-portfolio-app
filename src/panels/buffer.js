// Geodesic buffers with the client-side geometry operators, then a spatial count.
import Graphic from "@arcgis/core/Graphic.js";
import {
  geodesicBufferIsLoaded,
  geodesicBufferLoad,
  geodesicBufferExecuteMany,
} from "@arcgis/core/geometry/operators/geodesicBufferOperator.js";
import { webMercatorToGeographic } from "@arcgis/core/geometry/support/webMercatorUtils.js";
import { analysisLayer, sketchLayer, trailheads, trails } from "../layers.js";
import { state, registerClickTool, setActiveTool, getActiveTool } from "../views.js";
import { setNotice, escapeHtml } from "../ui.js";

const $ = (id) => document.getElementById(id);
const bufferSymbol = {
  type: "simple-fill",
  color: [255, 159, 28, 0.25],
  outline: { color: [230, 126, 34, 1], width: 2, style: "dash" },
};

const toGeographic = (g) => (g.spatialReference?.isWebMercator ? webMercatorToGeographic(g) : g);

async function bufferGeometries(geometries) {
  if (!geometries.length) return;
  if (!geodesicBufferIsLoaded()) await geodesicBufferLoad();

  const distance = Number($("buf-dist").value) || 1;
  const unit = $("buf-unit").value;
  const union = $("buf-union").checked;
  const inputs = geometries.map(toGeographic);
  const buffers = geodesicBufferExecuteMany(inputs, inputs.map(() => distance), { unit, union });

  analysisLayer.removeAll();
  analysisLayer.addMany(buffers.map((geometry) => new Graphic({ geometry, symbol: bufferSymbol })));
  state.view?.goTo(buffers).catch(() => {});

  // Count what falls inside the buffer(s) with server-side spatial queries.
  try {
    const counts = await Promise.all(
      buffers.flatMap((geometry) => [
        trailheads.queryFeatureCount({ geometry, spatialRelationship: "intersects" }),
        trails.queryFeatureCount({ geometry, spatialRelationship: "intersects" }),
      ]),
    );
    let th = 0;
    let tr = 0;
    counts.forEach((c, i) => (i % 2 ? (tr += c) : (th += c)));
    setNotice(
      "buf-notice",
      `${buffers.length} buffer(s) of ${distance} ${unit}. Inside: <b>${th}</b> trailheads and <b>${tr}</b> trails.` +
        (union || buffers.length === 1 ? "" : " Overlapping areas are counted once per buffer."),
      "success",
    );
  } catch (err) {
    setNotice("buf-notice", `Buffers drawn, but the count query failed: ${escapeHtml(err.message)}`, "warning");
  }
}

let clicked = [];

export function initBufferPanel() {
  registerClickTool("buffer", (point) => {
    clicked.push(point);
    bufferGeometries(clicked);
  });

  $("buf-click").addEventListener("click", () => {
    const on = getActiveTool() !== "buffer";
    setActiveTool(on ? "buffer" : null);
  });
  document.addEventListener("tool-change", (e) => {
    const on = e.detail === "buffer";
    $("buf-click").appearance = on ? "solid" : "outline";
    $("buf-click").textContent = on ? "Clicking adds points…" : "Click the map";
  });

  $("buf-sketch").addEventListener("click", () => {
    const geoms = sketchLayer.graphics.toArray().map((g) => g.geometry);
    if (!geoms.length) {
      setNotice("buf-notice", "Draw something with the Sketch tool first.", "warning");
      return;
    }
    bufferGeometries(geoms);
  });

  $("buf-clear").addEventListener("click", () => {
    clicked = [];
    analysisLayer.removeAll();
    setNotice("buf-notice", "The buffer is used to count trailheads and trails inside it.");
  });
}
