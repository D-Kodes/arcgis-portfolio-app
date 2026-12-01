// 2D MapView + 3D SceneView sharing one Map, with a toggle and a click-tool manager.
import ArcGISMap from "@arcgis/core/Map.js";
import Basemap from "@arcgis/core/Basemap.js";
import OpenStreetMapLayer from "@arcgis/core/layers/OpenStreetMapLayer.js";
import FeatureLayer from "@arcgis/core/layers/FeatureLayer.js";
import { API_KEY, START } from "./config.js";
import { allLayers, trailheads } from "./layers.js";

export const fallbackBasemap = new Basemap({
  baseLayers: [new OpenStreetMapLayer()],
  title: "OpenStreetMap",
  id: "osm-fallback",
});

export const map = new ArcGISMap({
  basemap: API_KEY ? "arcgis/topographic" : fallbackBasemap,
  ground: API_KEY ? "world-elevation" : undefined,
  layers: allLayers,
});

const container = document.getElementById("view-container");
const listeners = new Set();
const clickHandlers = new Map();
let activeTool = null;

function supportsHardwareWebGL() {
  const canvas = document.createElement("canvas");
  const gl =
    canvas.getContext("webgl2", { failIfMajorPerformanceCaveat: true }) ||
    canvas.getContext("webgl", { failIfMajorPerformanceCaveat: true });

  if (!gl) return false;

  const debugInfo = gl.getExtension("WEBGL_debug_renderer_info");
  if (debugInfo) {
    const renderer = String(gl.getParameter(debugInfo.UNMASKED_RENDERER_WEBGL));
    if (/swiftshader|llvmpipe|software|microsoft basic render/i.test(renderer)) {
      return false;
    }
  }
  return true;
}

function show3DFallback() {
  const banner = document.getElementById("key-banner");
  if (banner) {
    banner.hidden = false;
    banner.kind = "warning";
    banner.querySelector('[slot="title"]').textContent = "3D view unavailable";
    banner.querySelector('[slot="message"]').innerHTML =
      "Your browser is not using hardware-accelerated WebGL. Enable graphics acceleration or use a WebGL-capable browser, then reload.";
  }

  const control = document.getElementById("dimension");
  if (control) {
    control.value = "2d";
    const items = control.querySelectorAll("calcite-segmented-control-item");
    items.forEach((item) => {
      item.checked = item.value === "2d";
    });
  }
}

export const state = {
  mapEl: null,
  sceneEl: null,
  /** The <arcgis-map> or <arcgis-scene> element currently shown. */
  activeEl: null,
  get view() {
    return this.activeEl?.view;
  },
  get is3D() {
    return this.activeEl?.tagName === "ARCGIS-SCENE";
  },
};

function searchSources() {
  // Search the world geocoder (default) plus the trailheads layer by name.
  return [
    {
      layer: new FeatureLayer({ url: trailheads.url, outFields: ["*"] }),
      searchFields: ["TRL_NAME"],
      displayField: "TRL_NAME",
      exactMatch: false,
      outFields: ["*"],
      name: "Trailheads",
      placeholder: "e.g. Trail Canyon",
      maxSuggestions: 6,
    },
  ];
}

function addSlotted(parent, tag, slot, props = {}) {
  const el = document.createElement(tag);
  el.slot = slot;
  Object.assign(el, props);
  parent.appendChild(el);
  return el;
}

function wireViewElement(el) {
  el.addEventListener("arcgisViewClick", (event) => {
    if (el !== state.activeEl || !activeTool) return;
    const handler = clickHandlers.get(activeTool);
    handler?.(event.detail.mapPoint, event.detail);
  });
}

function createMapElement() {
  const el = document.createElement("arcgis-map");
  el.id = "map-2d";
  el.map = map;
  el.center = START.center;
  el.zoom = START.zoom;
  el.popupComponentEnabled = true;
  addSlotted(el, "arcgis-zoom", "top-left");
  addSlotted(el, "arcgis-home", "top-left");
  addSlotted(el, "arcgis-locate", "top-left");
  const search = addSlotted(el, "arcgis-search", "top-right", { popupDisabled: false });
  search.sources = searchSources();
  addSlotted(el, "arcgis-scale-bar", "bottom-left", { barStyle: "line", unit: "dual" });
  wireViewElement(el);
  container.appendChild(el);
  return el;
}

function createSceneElement() {
  const el = document.createElement("arcgis-scene");
  el.id = "map-3d";
  el.map = map;
  el.hidden = true;
  el.cameraPosition = [START.center[0], START.center[1], 12000];
  el.cameraTilt = 55;
  el.cameraHeading = 0;
  addSlotted(el, "arcgis-zoom", "top-left");
  addSlotted(el, "arcgis-navigation-toggle", "top-left");
  addSlotted(el, "arcgis-compass", "top-left");
  addSlotted(el, "arcgis-home", "top-left");
  const search = addSlotted(el, "arcgis-search", "top-right");
  search.sources = searchSources();
  wireViewElement(el);
  container.appendChild(el);
  return el;
}

/** Point every panel component (layer list, legend, editor...) at the active view. */
function bindPanelComponents() {
  document.querySelectorAll("[data-view-bound]").forEach((el) => {
    el.referenceElement = state.activeEl;
  });
}

export function initViews() {
  state.mapEl = createMapElement();
  state.activeEl = state.mapEl;
  bindPanelComponents();
  return state.mapEl.viewOnReady();
}

/** Switch between 2D and 3D, carrying the current viewpoint across. */
export async function setDimension(dim) {
  const want3D = dim === "3d";
  if (want3D === state.is3D) return;

  if (want3D && !supportsHardwareWebGL()) {
    show3DFallback();
    return;
  }

  const from = state.activeEl;
  const viewpoint = from.view?.viewpoint?.clone();

  if (want3D && !state.sceneEl) state.sceneEl = createSceneElement();
  const to = want3D ? state.sceneEl : state.mapEl;

  to.hidden = false;
  from.hidden = true;
  state.activeEl = to;
  bindPanelComponents();

  await to.viewOnReady();
  if (viewpoint) {
    if (want3D) {
      // Tilt the camera a little so the terrain reads as 3D.
      await to.view.goTo(viewpoint, { animate: false });
      const camera = to.view.camera.clone();
      camera.tilt = 55;
      await to.view.goTo(camera, { duration: 1200 });
    } else {
      await to.view.goTo(viewpoint, { animate: false });
    }
  }
  setActiveTool(activeTool); // re-apply popup state to the new view
  listeners.forEach((cb) => cb(state));
}

export function onViewChange(cb) {
  listeners.add(cb);
}

/** Register a named map-click tool (route, buffer, ...). */
export function registerClickTool(name, handler) {
  clickHandlers.set(name, handler);
}

/** Activate a click tool, or pass null to go back to popups. */
export function setActiveTool(name) {
  activeTool = name;
  for (const el of [state.mapEl, state.sceneEl]) {
    if (!el) continue;
    el.popupDisabled = Boolean(name);
    el.style.cursor = name ? "crosshair" : "";
  }
  document.dispatchEvent(new CustomEvent("tool-change", { detail: name }));
}

export function getActiveTool() {
  return activeTool;
}
