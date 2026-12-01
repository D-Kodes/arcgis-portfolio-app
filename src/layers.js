// All operational layers: renderers, popups (with Arcade), labels, clustering and heatmap.
import FeatureLayer from "@arcgis/core/layers/FeatureLayer.js";
import GeoJSONLayer from "@arcgis/core/layers/GeoJSONLayer.js";
import GraphicsLayer from "@arcgis/core/layers/GraphicsLayer.js";
import FeatureReductionCluster from "@arcgis/core/layers/support/FeatureReductionCluster.js";
import { SERVICES } from "./config.js";

// ---------- Trailheads: picture-style point symbol + Arcade labels ----------
export const trailheads = new FeatureLayer({
  url: SERVICES.trailheads,
  title: "Trailheads",
  outFields: ["*"],
  renderer: {
    type: "simple",
    symbol: {
      type: "simple-marker",
      style: "triangle",
      size: 10,
      color: [34, 139, 34, 0.9],
      outline: { color: "white", width: 1 },
    },
  },
  labelingInfo: [
    {
      labelExpressionInfo: { expression: "Proper($feature.TRL_NAME)" },
      labelPlacement: "above-center",
      minScale: 72000,
      symbol: {
        type: "text",
        color: "#1b4d1b",
        haloColor: "white",
        haloSize: 1.5,
        font: { size: 9, weight: "bold" },
      },
    },
  ],
  popupTemplate: {
    title: "{TRL_NAME}",
    expressionInfos: [
      {
        name: "elev-m",
        title: "Elevation (m)",
        expression: "IIf(IsEmpty($feature.ELEV_FT), 'n/a', Text(Round($feature.ELEV_FT * 0.3048), '#,###'))",
      },
    ],
    content: [
      {
        type: "fields",
        fieldInfos: [
          { fieldName: "PARK_NAME", label: "Park" },
          { fieldName: "CITY_JUR", label: "City" },
          { fieldName: "ELEV_FT", label: "Elevation (ft)", format: { digitSeparator: true, places: 0 } },
          { fieldName: "expression/elev-m" },
        ],
      },
    ],
  },
});

// ---------- Trails: color by bike access, width by elevation gain ----------
export const trails = new FeatureLayer({
  url: SERVICES.trails,
  title: "Trails",
  outFields: ["*"],
  renderer: {
    type: "unique-value",
    field: "USE_BIKE",
    defaultSymbol: { type: "simple-line", color: "#a0522d", width: 1.5 },
    defaultLabel: "Hiking only",
    uniqueValueInfos: [
      { value: "Yes", label: "Bikes allowed", symbol: { type: "simple-line", color: "#d35400", width: 1.5 } },
    ],
    visualVariables: [
      {
        type: "size",
        field: "ELEV_GAIN",
        minDataValue: 0,
        maxDataValue: 2300,
        minSize: 1,
        maxSize: 5,
      },
    ],
  },
  popupTemplate: {
    title: "{TRL_NAME}",
    expressionInfos: [
      {
        name: "difficulty",
        title: "Difficulty (Arcade)",
        expression: `
          var gain = DefaultValue($feature.ELEV_GAIN, 0);
          return When(gain > 1500, "Strenuous", gain > 700, "Moderate", gain > 200, "Easy", "Flat");
        `,
      },
    ],
    content: [
      {
        type: "text",
        text: "This trail gains <b>{ELEV_GAIN} ft</b> of elevation and is rated <b>{expression/difficulty}</b>.",
      },
      {
        type: "fields",
        fieldInfos: [
          { fieldName: "LENGTH_MI", label: "Length (mi)", format: { places: 2 } },
          { fieldName: "USE_BIKE", label: "Bikes" },
          { fieldName: "ELEV_MIN", label: "Min elevation (ft)" },
          { fieldName: "ELEV_MAX", label: "Max elevation (ft)" },
        ],
      },
    ],
  },
});

// ---------- Parks: unique-value polygons ----------
const fill = (color) => ({
  type: "simple-fill",
  color,
  outline: { color: [255, 255, 255, 0.6], width: 0.5 },
});
export const parks = new FeatureLayer({
  url: SERVICES.parks,
  title: "Parks and open space",
  outFields: ["*"],
  opacity: 0.6,
  renderer: {
    type: "unique-value",
    field: "TYPE",
    defaultSymbol: fill([120, 160, 120, 0.6]),
    defaultLabel: "Other",
    uniqueValueInfos: [
      { value: "Natural Areas", symbol: fill([86, 156, 74, 0.7]) },
      { value: "Regional Open Space", symbol: fill([164, 196, 120, 0.7]) },
      { value: "Local Park", symbol: fill([62, 120, 182, 0.7]) },
      { value: "Regional Recreation Park", symbol: fill([236, 168, 64, 0.7]) },
    ],
  },
  popupTemplate: {
    title: "{PARK_NAME}",
    expressionInfos: [
      {
        name: "area-km2",
        title: "Area (km²) from geometry",
        expression: "Round(Area($feature, 'square-kilometers'), 2)",
      },
    ],
    content: [
      {
        type: "fields",
        fieldInfos: [
          { fieldName: "TYPE", label: "Type" },
          { fieldName: "AGNCY_NAME", label: "Managing agency" },
          { fieldName: "GIS_ACRES", label: "Acres", format: { places: 1, digitSeparator: true } },
          { fieldName: "expression/area-km2" },
        ],
      },
    ],
  },
});

// ---------- Earthquakes (USGS GeoJSON): class breaks, clusters or heatmap ----------
const quakeRenderer = {
  type: "simple",
  symbol: {
    type: "simple-marker",
    color: [226, 87, 76, 0.8],
    outline: { color: [255, 255, 255, 0.7], width: 0.5 },
  },
  visualVariables: [
    {
      type: "size",
      field: "mag",
      stops: [
        { value: 2.5, size: 4 },
        { value: 5, size: 14 },
        { value: 7, size: 32 },
      ],
    },
    {
      type: "color",
      field: "mag",
      legendOptions: { title: "Magnitude" },
      stops: [
        { value: 2.5, color: "#fdd49e" },
        { value: 4.5, color: "#fc8d59" },
        { value: 6.5, color: "#b30000" },
      ],
    },
  ],
};

const heatmapRenderer = {
  type: "heatmap",
  field: "mag",
  colorStops: [
    { ratio: 0, color: "rgba(255, 255, 255, 0)" },
    { ratio: 0.2, color: "rgba(255, 204, 128, 0.6)" },
    { ratio: 0.5, color: "rgba(255, 140, 0, 0.8)" },
    { ratio: 0.8, color: "rgba(214, 39, 40, 0.9)" },
    { ratio: 1, color: "rgba(120, 0, 0, 1)" },
  ],
  radius: 14,
  maxDensity: 0.04,
  minDensity: 0,
};

const quakeClusters = new FeatureReductionCluster({
  clusterRadius: "80px",
  clusterMinSize: "18px",
  clusterMaxSize: "50px",
  fields: [{ name: "avg_mag", onStatisticField: "mag", statisticType: "avg" }],
  popupTemplate: {
    title: "Earthquake cluster",
    content: "<b>{cluster_count}</b> earthquakes with an average magnitude of <b>{expression/avg}</b>.",
    expressionInfos: [{ name: "avg", expression: "Text($feature.avg_mag, '#.0')" }],
    fieldInfos: [{ fieldName: "cluster_count", format: { digitSeparator: true, places: 0 } }],
  },
  labelingInfo: [
    {
      deconflictionStrategy: "none",
      labelExpressionInfo: { expression: "Text($feature.cluster_count, '#,###')" },
      labelPlacement: "center-center",
      symbol: { type: "text", color: "white", font: { size: 10, weight: "bold" }, haloColor: "#7a1d14", haloSize: 1 },
    },
  ],
});

export const earthquakes = new GeoJSONLayer({
  url: SERVICES.earthquakes,
  title: "Earthquakes, last 30 days (USGS)",
  copyright: "USGS",
  renderer: quakeRenderer,
  featureReduction: quakeClusters,
  orderBy: [{ field: "mag", order: "descending" }],
  popupTemplate: {
    title: "M{mag}: {place}",
    expressionInfos: [
      {
        name: "ago",
        title: "When",
        expression: `
          var t = Date($feature.time);
          var h = DateDiff(Now(), t, "hours");
          return IIf(h < 48, Round(h) + " hours ago", Round(h / 24) + " days ago");
        `,
      },
      {
        name: "class",
        title: "Class",
        expression: `
          var m = $feature.mag;
          return When(m >= 7, "Major", m >= 6, "Strong", m >= 5, "Moderate", m >= 4, "Light", "Minor");
        `,
      },
    ],
    content: [
      {
        type: "fields",
        fieldInfos: [
          { fieldName: "expression/class" },
          { fieldName: "expression/ago" },
          { fieldName: "time", label: "Time (local)", format: { dateFormat: "short-date-short-time" } },
          { fieldName: "magType", label: "Magnitude type" },
          { fieldName: "tsunami", label: "Tsunami flag" },
        ],
      },
      { type: "text", text: "<a href='{url}' target='_blank' rel='noopener'>Open the USGS event page</a>" },
    ],
  },
});

/** Switch the earthquake display between points, clusters and a heatmap. */
export function setQuakeStyle(style) {
  if (style === "heatmap") {
    earthquakes.featureReduction = null;
    earthquakes.renderer = heatmapRenderer;
  } else {
    earthquakes.renderer = quakeRenderer;
    earthquakes.featureReduction = style === "clusters" ? quakeClusters : null;
  }
}

// ---------- Field notes: client-side editable layer for the Editor ----------
const noteSymbol = (color) => ({
  type: "simple-marker",
  style: "circle",
  size: 11,
  color,
  outline: { color: "white", width: 1.5 },
});
export const fieldNotes = new FeatureLayer({
  title: "My field notes (editable, in-browser)",
  source: [],
  objectIdField: "ObjectID",
  geometryType: "point",
  spatialReference: { wkid: 4326 },
  fields: [
    { name: "ObjectID", type: "oid" },
    { name: "title", alias: "Title", type: "string", length: 120 },
    {
      name: "category",
      alias: "Category",
      type: "string",
      domain: {
        type: "coded-value",
        name: "categories",
        codedValues: [
          { code: "hazard", name: "Hazard" },
          { code: "viewpoint", name: "Viewpoint" },
          { code: "water", name: "Water source" },
        ],
      },
    },
    { name: "notes", alias: "Notes", type: "string", length: 1000 },
  ],
  templates: [
    { name: "Hazard", prototype: { attributes: { category: "hazard" } } },
    { name: "Viewpoint", prototype: { attributes: { category: "viewpoint" } } },
    { name: "Water source", prototype: { attributes: { category: "water" } } },
  ],
  renderer: {
    type: "unique-value",
    field: "category",
    uniqueValueInfos: [
      { value: "hazard", label: "Hazard", symbol: noteSymbol("#e74c3c") },
      { value: "viewpoint", label: "Viewpoint", symbol: noteSymbol("#8e44ad") },
      { value: "water", label: "Water source", symbol: noteSymbol("#2980b9") },
    ],
  },
  popupTemplate: { title: "{title}", content: "{notes}" },
});

// ---------- Graphics layers for sketching and analysis results ----------
export const sketchLayer = new GraphicsLayer({ title: "Sketches", listMode: "show" });
export const analysisLayer = new GraphicsLayer({ title: "Analysis results", listMode: "hide" });
export const queryLayer = new GraphicsLayer({ title: "Query results", listMode: "hide" });

export const allLayers = [parks, trails, trailheads, earthquakes, fieldNotes, sketchLayer, queryLayer, analysisLayer];
