// 3D: elevation (with exaggeration), imagery, hillshade, elevation profile and daylight.
import BaseElevationLayer from "@arcgis/core/layers/BaseElevationLayer.js";
import ElevationLayer from "@arcgis/core/layers/ElevationLayer.js";
import TileLayer from "@arcgis/core/layers/TileLayer.js";
import { API_KEY } from "../config.js";
import { map, state, onViewChange, fallbackBasemap } from "../views.js";

const $ = (id) => document.getElementById(id);
const TERRAIN_URL = "https://elevation3d.arcgis.com/arcgis/rest/services/WorldElevation3D/Terrain3D/ImageServer";

// Custom elevation layer that multiplies every height sample.
const ExaggeratedElevationLayer = BaseElevationLayer.createSubclass({
  properties: { exaggeration: 1 },
  load() {
    this._elevation = new ElevationLayer({ url: TERRAIN_URL });
    this.addResolvingPromise(
      this._elevation.load().then(() => {
        this.tileInfo = this._elevation.tileInfo;
        this.spatialReference = this._elevation.spatialReference;
        this.fullExtent = this._elevation.fullExtent;
      }),
    );
    return Promise.resolve(this);
  },
  fetchTile(level, row, col, options) {
    return this._elevation.fetchTile(level, row, col, options).then((data) => {
      const k = this.exaggeration;
      for (let i = 0; i < data.values.length; i++) {
        if (data.values[i] !== data.noDataValue) data.values[i] *= k;
      }
      return data;
    });
  },
});

const hillshade = new TileLayer({
  url: "https://services.arcgisonline.com/arcgis/rest/services/Elevation/World_Hillshade/MapServer",
  title: "World hillshade",
  blendMode: "multiply",
  opacity: 0.5,
  visible: false,
  listMode: "hide",
});

let previousBasemap = null;

function setExaggeration(value) {
  if (!API_KEY) return;
  map.ground.layers.removeAll();
  map.ground.layers.add(value === 1 ? new ElevationLayer({ url: TERRAIN_URL }) : new ExaggeratedElevationLayer({ exaggeration: value }));
}

let daylight = null;
function ensureDaylight() {
  if (!state.is3D) return;
  if (!daylight) {
    daylight = document.createElement("arcgis-daylight");
    $("daylight-host").appendChild(daylight);
  }
  daylight.referenceElement = state.sceneEl;
}

export function initTerrainPanel() {
  map.add(hillshade, 0);

  $("imagery-toggle").addEventListener("calciteSwitchChange", (e) => {
    if (e.target.checked) {
      previousBasemap = map.basemap;
      map.basemap = API_KEY ? "arcgis/imagery" : fallbackBasemap;
    } else if (previousBasemap) {
      map.basemap = previousBasemap;
    }
  });
  $("hillshade-toggle").addEventListener("calciteSwitchChange", (e) => (hillshade.visible = e.target.checked));
  $("exaggeration").addEventListener("calciteSliderChange", (e) => setExaggeration(Number(e.target.value)));

  const updateHint = () => {
    $("daylight-hint").textContent = state.is3D ? "" : "Switch to 3D to control the sun position and shadows.";
    if (state.is3D) ensureDaylight();
  };
  onViewChange(updateHint);
  updateHint();
}
