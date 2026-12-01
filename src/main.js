// GeoPortfolio Explorer: entry point.
import "@esri/calcite-components/main.css";
import "@arcgis/map-components/main.css";
import "./style.css";

import esriConfig from "@arcgis/core/config.js";
import { API_KEY } from "./config.js";

// Calcite UI components used by the app shell.
import "@esri/calcite-components/components/calcite-shell";
import "@esri/calcite-components/components/calcite-shell-panel";
import "@esri/calcite-components/components/calcite-navigation";
import "@esri/calcite-components/components/calcite-navigation-logo";
import "@esri/calcite-components/components/calcite-action-bar";
import "@esri/calcite-components/components/calcite-action-group";
import "@esri/calcite-components/components/calcite-action";
import "@esri/calcite-components/components/calcite-panel";
import "@esri/calcite-components/components/calcite-block";
import "@esri/calcite-components/components/calcite-button";
import "@esri/calcite-components/components/calcite-segmented-control";
import "@esri/calcite-components/components/calcite-segmented-control-item";
import "@esri/calcite-components/components/calcite-label";
import "@esri/calcite-components/components/calcite-select";
import "@esri/calcite-components/components/calcite-option";
import "@esri/calcite-components/components/calcite-input";
import "@esri/calcite-components/components/calcite-input-text";
import "@esri/calcite-components/components/calcite-input-number";
import "@esri/calcite-components/components/calcite-notice";
import "@esri/calcite-components/components/calcite-list";
import "@esri/calcite-components/components/calcite-list-item";
import "@esri/calcite-components/components/calcite-tabs";
import "@esri/calcite-components/components/calcite-tab-nav";
import "@esri/calcite-components/components/calcite-tab-title";
import "@esri/calcite-components/components/calcite-tab";
import "@esri/calcite-components/components/calcite-switch";
import "@esri/calcite-components/components/calcite-slider";

// ArcGIS map components (the successors to the classic widgets).
import "@arcgis/map-components/components/arcgis-map";
import "@arcgis/map-components/components/arcgis-scene";
import "@arcgis/map-components/components/arcgis-zoom";
import "@arcgis/map-components/components/arcgis-home";
import "@arcgis/map-components/components/arcgis-locate";
import "@arcgis/map-components/components/arcgis-compass";
import "@arcgis/map-components/components/arcgis-navigation-toggle";
import "@arcgis/map-components/components/arcgis-search";
import "@arcgis/map-components/components/arcgis-scale-bar";
import "@arcgis/map-components/components/arcgis-layer-list";
import "@arcgis/map-components/components/arcgis-legend";
import "@arcgis/map-components/components/arcgis-basemap-gallery";
import "@arcgis/map-components/components/arcgis-sketch";
import "@arcgis/map-components/components/arcgis-editor";
import "@arcgis/map-components/components/arcgis-elevation-profile";
import "@arcgis/map-components/components/arcgis-daylight";

// The API key must be set before the first request to a location service.
if (API_KEY) esriConfig.apiKey = API_KEY;

const { initViews, setDimension } = await import("./views.js");
const { initPanels } = await import("./ui.js");
const { sketchLayer, fieldNotes, setQuakeStyle } = await import("./layers.js");
const { initQueryPanel } = await import("./panels/query.js");
const { initNetworkPanel } = await import("./panels/network.js");
const { initBufferPanel } = await import("./panels/buffer.js");
const { initTerrainPanel } = await import("./panels/terrain.js");
const { initDashboard } = await import("./panels/dashboard.js");

const $ = (id) => document.getElementById(id);

if (!API_KEY) $("key-banner").hidden = false;

initViews();
initPanels();

// Sketch draws into its own graphics layer; Editor edits the client-side field notes layer.
$("sketch").layer = sketchLayer;
$("editor").layerInfos = [{ layer: fieldNotes }];

$("quake-style").addEventListener("calciteSegmentedControlChange", (e) => setQuakeStyle(e.target.value));
$("dimension").addEventListener("calciteSegmentedControlChange", (e) => setDimension(e.target.value));

initQueryPanel();
initNetworkPanel();
initBufferPanel();
initTerrainPanel();
initDashboard();

// Handy for poking around in the browser console.
window.app = await import("./views.js");
