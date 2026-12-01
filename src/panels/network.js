// Routing, service area and closest facility with the ArcGIS routing services.
import Graphic from "@arcgis/core/Graphic.js";
import FeatureSet from "@arcgis/core/rest/support/FeatureSet.js";
import RouteParameters from "@arcgis/core/rest/support/RouteParameters.js";
import ServiceAreaParameters from "@arcgis/core/rest/support/ServiceAreaParameters.js";
import ClosestFacilityParameters from "@arcgis/core/rest/support/ClosestFacilityParameters.js";
import * as route from "@arcgis/core/rest/route.js";
import * as serviceArea from "@arcgis/core/rest/serviceArea.js";
import * as closestFacility from "@arcgis/core/rest/closestFacility.js";
import { API_KEY, SERVICES } from "../config.js";
import { analysisLayer, trailheads } from "../layers.js";
import { state, registerClickTool, setActiveTool } from "../views.js";
import { setNotice, escapeHtml, onPanelChange } from "../ui.js";

const $ = (id) => document.getElementById(id);
let mode = "route";
let stops = [];

const stopSymbol = (n) => ({
  type: "text",
  text: String(n),
  color: "white",
  haloColor: "#1f4e79",
  haloSize: 2,
  font: { size: 14, weight: "bold" },
});
const dot = (color, size = 12) => ({
  type: "simple-marker",
  color,
  size,
  outline: { color: "white", width: 2 },
});
const routeSymbol = { type: "simple-line", color: [0, 112, 255, 0.85], width: 5 };
const areaColors = [
  [46, 204, 113, 0.45],
  [241, 196, 15, 0.4],
  [231, 76, 60, 0.35],
  [142, 68, 173, 0.3],
];

function addDirections(features) {
  const list = $("net-directions");
  list.replaceChildren(
    ...features.map((f, i) => {
      const item = document.createElement("calcite-list-item");
      item.label = `${i + 1}. ${f.attributes.text}`;
      const mins = f.attributes.time ?? f.attributes.DriveTime;
      const miles = f.attributes.length;
      if (miles) item.description = `${miles.toFixed(2)} mi${mins ? ` · ${mins.toFixed(1)} min` : ""}`;
      return item;
    }),
  );
}

function clear() {
  stops = [];
  analysisLayer.removeAll();
  $("net-directions").replaceChildren();
  setNotice("net-notice", "Choose a tool and click the map.", "brand");
}

function fail(err) {
  console.error(err);
  const hint = API_KEY ? "Check that your API key has routing privileges." : "No API key is configured.";
  setNotice("net-notice", `Request failed: ${escapeHtml(err.message)}. ${hint}`, "danger");
}

// ---------- Route ----------
function addStop(point) {
  stops.push(point);
  analysisLayer.addMany([
    new Graphic({ geometry: point, symbol: dot("#1f4e79", 18), attributes: { kind: "stop" } }),
    new Graphic({ geometry: point, symbol: stopSymbol(stops.length), attributes: { kind: "stop" } }),
  ]);
  setNotice("net-notice", `${stops.length} stop(s). ${stops.length >= 2 ? "Click <b>Solve route</b> or add more stops." : "Add another stop."}`);
}

async function solveRoute() {
  if (stops.length < 2) {
    setNotice("net-notice", "Add at least two stops first.", "warning");
    return;
  }
  setNotice("net-notice", "Solving route…");
  const params = new RouteParameters({
    stops: new FeatureSet({ features: stops.map((geometry) => new Graphic({ geometry })) }),
    returnDirections: true,
    directionsLanguage: "en",
    outSpatialReference: state.view.spatialReference,
  });
  try {
    const result = await route.solve(SERVICES.route, params);
    const rr = result.routeResults[0];
    rr.route.symbol = routeSymbol;
    analysisLayer.add(rr.route, 0);
    const a = rr.route.attributes;
    setNotice(
      "net-notice",
      `Route: <b>${(a.Total_TravelTime ?? a.Total_Minutes ?? 0).toFixed(1)} min</b>, <b>${(a.Total_Miles ?? 0).toFixed(1)} mi</b>.`,
      "success",
    );
    addDirections(rr.directions?.features ?? []);
    state.view.goTo(rr.route.geometry.extent.expand(1.3)).catch(() => {});
  } catch (err) {
    fail(err);
  }
}

// ---------- Service area ----------
async function solveServiceArea(point) {
  analysisLayer.removeAll();
  const breaks = $("sa-breaks").value.split(",").map((v) => Number(v.trim())).filter((v) => v > 0).sort((a, b) => a - b);
  analysisLayer.add(new Graphic({ geometry: point, symbol: dot("#2c3e50", 14) }));
  setNotice("net-notice", `Computing ${breaks.join(", ")} minute drive-time areas…`);
  const params = new ServiceAreaParameters({
    facilities: new FeatureSet({ features: [new Graphic({ geometry: point })] }),
    defaultBreaks: breaks,
    trimOuterPolygon: true,
    outSpatialReference: state.view.spatialReference,
  });
  try {
    const result = await serviceArea.solve(SERVICES.serviceArea, params, null);
    const polys = result.serviceAreaPolygons?.features ?? [];
    // Draw the largest first so smaller polygons sit on top.
    polys
      .sort((a, b) => b.attributes.ToBreak - a.attributes.ToBreak)
      .forEach((g) => {
        const idx = Math.max(0, breaks.indexOf(g.attributes.ToBreak));
        g.symbol = { type: "simple-fill", color: areaColors[idx % areaColors.length], outline: { color: "white", width: 1 } };
        g.popupTemplate = { title: "{FromBreak} to {ToBreak} minutes" };
        analysisLayer.add(g, 0);
      });
    setNotice("net-notice", `Drew ${polys.length} service area polygon(s).`, "success");
    $("net-directions").replaceChildren();
    if (polys.length) state.view.goTo(polys).catch(() => {});
  } catch (err) {
    fail(err);
  }
}

// ---------- Closest facility ----------
async function solveClosest(point) {
  analysisLayer.removeAll();
  const count = Number($("cf-count").value) || 3;
  analysisLayer.add(new Graphic({ geometry: point, symbol: dot("#c0392b", 16) }));
  setNotice("net-notice", "Finding candidate trailheads…");
  try {
    // Candidate facilities: the 25 trailheads closest to the click, via a distance query.
    const q = trailheads.createQuery();
    q.geometry = point;
    q.distance = 30;
    q.units = "kilometers";
    q.spatialRelationship = "intersects";
    q.outFields = ["TRL_NAME"];
    q.returnGeometry = true;
    q.outSpatialReference = state.view.spatialReference;
    q.num = 25;
    const { features: facilities } = await trailheads.queryFeatures(q);
    if (!facilities.length) {
      setNotice("net-notice", "No trailheads within 30 km of that point.", "warning");
      return;
    }
    facilities.forEach((f) => {
      f.attributes = { Name: f.attributes.TRL_NAME };
      analysisLayer.add(new Graphic({ geometry: f.geometry, symbol: dot([34, 139, 34, 0.6], 8) }));
    });
    setNotice("net-notice", `Routing to the ${count} closest of ${facilities.length} trailheads…`);

    const params = new ClosestFacilityParameters({
      incidents: new FeatureSet({ features: [new Graphic({ geometry: point, attributes: { Name: "You" } })] }),
      facilities: new FeatureSet({ features: facilities }),
      defaultTargetFacilityCount: count,
      returnRoutes: true,
      returnFacilities: true,
      returnDirections: false,
      outSpatialReference: state.view.spatialReference,
    });
    const result = await closestFacility.solve(SERVICES.closestFacility, params, null);
    const routes = result.routes?.features ?? [];
    const list = $("net-directions");
    list.replaceChildren();
    routes
      .sort((a, b) => a.attributes.FacilityRank - b.attributes.FacilityRank)
      .forEach((r) => {
        r.symbol = { ...routeSymbol, color: r.attributes.FacilityRank === 1 ? [0, 112, 255, 0.9] : [0, 112, 255, 0.45] };
        analysisLayer.add(r, 0);
        const item = document.createElement("calcite-list-item");
        const name = (r.attributes.Name || "").split(" - ").pop();
        item.label = `${r.attributes.FacilityRank}. ${name}`;
        const mins = r.attributes.Total_TravelTime ?? r.attributes.Total_Minutes;
        item.description = `${mins?.toFixed(1) ?? "?"} min · ${(r.attributes.Total_Miles ?? 0).toFixed(1)} mi`;
        list.appendChild(item);
      });
    setNotice("net-notice", `Found ${routes.length} closest trailhead route(s).`, "success");
    if (routes.length) state.view.goTo(routes).catch(() => {});
  } catch (err) {
    fail(err);
  }
}

export function initNetworkPanel() {
  $("net-key-warning").hidden = Boolean(API_KEY);

  registerClickTool("route", addStop);
  registerClickTool("service-area", solveServiceArea);
  registerClickTool("closest", solveClosest);

  $("net-tabs").addEventListener("calciteTabChange", (e) => {
    mode = e.target.selectedTitle?.dataset.mode ?? "route";
    clear();
    setActiveTool(mode);
  });
  $("route-solve").addEventListener("click", solveRoute);
  $("net-clear").addEventListener("click", clear);

  // The map-click tool is live only while this panel is open.
  onPanelChange((name) => setActiveTool(name === "network" ? mode : null));
}
