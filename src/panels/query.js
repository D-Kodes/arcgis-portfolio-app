// Attribute (SQL) and spatial queries against feature layers.
import Graphic from "@arcgis/core/Graphic.js";
import { trailheads, trails, parks, earthquakes, queryLayer, sketchLayer } from "../layers.js";
import { state } from "../views.js";
import { setNotice, escapeHtml } from "../ui.js";

const layers = { trailheads, trails, parks, earthquakes };
const $ = (id) => document.getElementById(id);
const queryable = ["string", "integer", "small-integer", "big-integer", "double", "single", "long", "date"];

const highlightSymbols = {
  point: { type: "simple-marker", size: 14, color: [0, 255, 255, 0.35], outline: { color: "#00bcd4", width: 2 } },
  polyline: { type: "simple-line", color: "#00bcd4", width: 4 },
  polygon: { type: "simple-fill", color: [0, 188, 212, 0.2], outline: { color: "#00bcd4", width: 2 } },
};

function currentLayer() {
  return layers[$("q-layer").value];
}

function option(value, label, selected = false) {
  const o = document.createElement("calcite-option");
  o.value = value;
  o.textContent = label;
  if (selected) o.selected = true;
  return o;
}

async function populateFields() {
  const layer = currentLayer();
  try {
    await layer.load();
  } catch (err) {
    setNotice("q-notice", `Could not load ${escapeHtml(layer.title)}: ${escapeHtml(err.message)}`, "danger");
    return;
  }
  const select = $("q-field");
  select.replaceChildren(
    ...layer.fields
      .filter((f) => queryable.includes(f.type) && f.name !== layer.objectIdField)
      .map((f, i) => option(f.name, f.alias || f.name, i === 0)),
  );
  updateWhere();
}

function buildWhere() {
  const layer = currentLayer();
  const field = layer.fields.find((f) => f.name === $("q-field").value);
  const op = $("q-op").value;
  const raw = ($("q-value").value || "").trim();
  if (!field || !raw) return "1=1";
  const numeric = !["string", "date"].includes(field.type);
  const safe = raw.replace(/'/g, "''");
  if (op === "LIKE") return `UPPER(${field.name}) LIKE '%${safe.toUpperCase()}%'`;
  if (numeric && !Number.isNaN(Number(raw))) return `${field.name} ${op} ${Number(raw)}`;
  return `${field.name} ${op} '${safe}'`;
}

function updateWhere() {
  $("q-where").value = buildWhere();
}

function renderResults(layer, features, label) {
  queryLayer.removeAll();
  const geomType = layer.geometryType;
  queryLayer.addMany(
    features.map((f) => new Graphic({ geometry: f.geometry, symbol: highlightSymbols[geomType] })),
  );

  const display = layer.displayField || layer.fields.find((f) => f.type === "string")?.name;
  const list = $("q-results");
  list.replaceChildren(
    ...features.slice(0, 200).map((f) => {
      const item = document.createElement("calcite-list-item");
      item.label = String(f.attributes[display] ?? `Feature ${f.attributes[layer.objectIdField]}`);
      item.description = layer.title;
      item.addEventListener("calciteListItemSelect", () => zoomTo(f));
      item.addEventListener("click", () => zoomTo(f));
      return item;
    }),
  );
  setNotice("q-notice", `${label}: <b>${features.length}</b> feature(s) from ${escapeHtml(layer.title)}.`, features.length ? "success" : "warning");
  if (features.length) state.view?.goTo(features.map((f) => f.geometry)).catch(() => {});
}

function zoomTo(feature) {
  const view = state.view;
  view?.goTo({ target: feature.geometry, zoom: Math.max(view.zoom, 14) }).catch(() => {});
  view?.openPopup({ features: [feature], location: feature.geometry.type === "point" ? feature.geometry : undefined });
}

async function runAttributeQuery() {
  const layer = currentLayer();
  const query = layer.createQuery();
  query.where = buildWhere();
  query.outFields = ["*"];
  query.returnGeometry = true;
  query.outSpatialReference = state.view?.spatialReference;
  query.num = 500;
  try {
    const { features } = await layer.queryFeatures(query);
    features.forEach((f) => (f.layer = layer, f.popupTemplate = layer.popupTemplate));
    renderResults(layer, features, `WHERE ${query.where}`);
  } catch (err) {
    setNotice("q-notice", `Query failed: ${escapeHtml(err.message)}`, "danger");
  }
}

async function runSpatialQuery(geometry, label) {
  const layer = currentLayer();
  const query = layer.createQuery();
  query.geometry = geometry;
  query.spatialRelationship = $("sq-rel").value;
  query.where = buildWhere();
  query.outFields = ["*"];
  query.returnGeometry = true;
  query.outSpatialReference = state.view?.spatialReference;
  try {
    const { features } = await layer.queryFeatures(query);
    features.forEach((f) => (f.layer = layer, f.popupTemplate = layer.popupTemplate));
    renderResults(layer, features, `${query.spatialRelationship} ${label}`);
  } catch (err) {
    setNotice("q-notice", `Spatial query failed: ${escapeHtml(err.message)}`, "danger");
  }
}

export function initQueryPanel() {
  const layerSelect = $("q-layer");
  layerSelect.replaceChildren(
    option("trailheads", "Trailheads", true),
    option("trails", "Trails"),
    option("parks", "Parks and open space"),
    option("earthquakes", "Earthquakes"),
  );
  layerSelect.addEventListener("calciteSelectChange", populateFields);
  $("q-field").addEventListener("calciteSelectChange", updateWhere);
  $("q-op").addEventListener("calciteSelectChange", updateWhere);
  $("q-value").addEventListener("calciteInputInput", updateWhere);
  $("q-run").addEventListener("click", runAttributeQuery);

  $("sq-extent").addEventListener("click", () => {
    const extent = state.view?.extent;
    if (extent) runSpatialQuery(extent, "the current extent");
  });
  $("sq-sketch").addEventListener("click", () => {
    const last = sketchLayer.graphics.at(-1);
    if (!last) {
      setNotice("q-notice", "Draw a shape with the Sketch tool first.", "warning");
      return;
    }
    runSpatialQuery(last.geometry, "the last sketch");
  });
  $("q-clear").addEventListener("click", () => {
    queryLayer.removeAll();
    $("q-results").replaceChildren();
    setNotice("q-notice", "Run a query to see results.", "brand");
  });

  // Fill the field list once the first layer's schema is available.
  setTimeout(populateFields, 0);
}
