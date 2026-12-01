// Live dashboard: KPIs and charts for whatever is in the current map extent.
import * as reactiveUtils from "@arcgis/core/core/reactiveUtils.js";
import {
  Chart,
  BarController,
  BarElement,
  CategoryScale,
  LinearScale,
  Tooltip,
} from "chart.js";
import { earthquakes, trailheads } from "../layers.js";
import { state, onViewChange } from "../views.js";
import { onPanelChange } from "../ui.js";

Chart.register(BarController, BarElement, CategoryScale, LinearScale, Tooltip);

const $ = (id) => document.getElementById(id);
const dark = () => window.matchMedia("(prefers-color-scheme: dark)").matches;
let charts = {};
let open = false;
let watchHandle = null;
let timer = null;

function theme() {
  return dark()
    ? { bar: "#7aa7ff", text: "#c9cdd4", grid: "rgba(255,255,255,0.08)" }
    : { bar: "#2f6fde", text: "#4a4f57", grid: "rgba(0,0,0,0.06)" };
}

function makeChart(id, horizontal = false) {
  const t = theme();
  return new Chart($(id), {
    type: "bar",
    data: { labels: [], datasets: [{ data: [], backgroundColor: t.bar, borderRadius: 4, maxBarThickness: 28 }] },
    options: {
      indexAxis: horizontal ? "y" : "x",
      responsive: true,
      maintainAspectRatio: false,
      animation: { duration: 300 },
      plugins: { legend: { display: false }, tooltip: { intersect: false } },
      scales: {
        x: { ticks: { color: t.text, font: { size: 10 } }, grid: { display: horizontal, color: t.grid }, beginAtZero: true },
        y: { ticks: { color: t.text, font: { size: 10 } }, grid: { display: !horizontal, color: t.grid }, beginAtZero: true },
      },
    },
  });
}

function setData(chart, labels, values) {
  chart.data.labels = labels;
  chart.data.datasets[0].data = values;
  chart.update();
}

async function refresh() {
  const view = state.view;
  if (!open || !view?.extent) return;
  const extent = view.extent;

  // Earthquakes: client-side query on the GeoJSON layer, then bin in JS.
  try {
    const { features } = await earthquakes.queryFeatures({
      geometry: extent,
      spatialRelationship: "intersects",
      outFields: ["mag", "time"],
      returnGeometry: false,
    });
    const mags = features.map((f) => f.attributes.mag).filter((m) => m != null);
    $("kpi-quakes").textContent = features.length.toLocaleString();
    $("kpi-maxmag").textContent = mags.length ? Math.max(...mags).toFixed(1) : "–";

    const bins = ["2.5–3", "3–4", "4–5", "5–6", "6+"];
    const counts = [0, 0, 0, 0, 0];
    mags.forEach((m) => counts[m < 3 ? 0 : m < 4 ? 1 : m < 5 ? 2 : m < 6 ? 3 : 4]++);
    setData(charts.mag, bins, counts);

    const byDay = new Map();
    const now = Date.now();
    for (let d = 29; d >= 0; d--) {
      const key = new Date(now - d * 86400000).toISOString().slice(5, 10);
      byDay.set(key, 0);
    }
    features.forEach((f) => {
      const key = new Date(f.attributes.time).toISOString().slice(5, 10);
      if (byDay.has(key)) byDay.set(key, byDay.get(key) + 1);
    });
    setData(charts.day, [...byDay.keys()], [...byDay.values()]);
  } catch (err) {
    console.warn("Earthquake stats failed", err);
  }

  // Trailheads: server-side group-by statistics within the extent.
  try {
    const query = trailheads.createQuery();
    query.geometry = extent;
    query.spatialRelationship = "intersects";
    query.groupByFieldsForStatistics = ["CITY_JUR"];
    query.outStatistics = [{ statisticType: "count", onStatisticField: "CITY_JUR", outStatisticFieldName: "n" }];
    query.orderByFields = ["n DESC"];
    const { features } = await trailheads.queryFeatures(query);
    const rows = features.slice(0, 10);
    const total = features.reduce((s, f) => s + (f.attributes.n || 0), 0);
    $("kpi-trailheads").textContent = total.toLocaleString();
    setData(charts.city, rows.map((f) => f.attributes.CITY_JUR || "Unincorporated"), rows.map((f) => f.attributes.n));
  } catch (err) {
    console.warn("Trailhead stats failed", err);
  }
}

function scheduleRefresh() {
  clearTimeout(timer);
  timer = setTimeout(refresh, 250);
}

function watchView() {
  watchHandle?.remove();
  const view = state.view;
  if (!view) return;
  watchHandle = reactiveUtils.when(() => view.stationary, scheduleRefresh);
}

export function initDashboard() {
  onPanelChange((name) => {
    open = name === "dashboard";
    if (open && !charts.mag) {
      charts = { mag: makeChart("chart-mag"), day: makeChart("chart-day"), city: makeChart("chart-city", true) };
    }
    if (open) scheduleRefresh();
  });
  onViewChange(() => {
    watchView();
    scheduleRefresh();
  });
  state.mapEl.viewOnReady().then(watchView);
}
