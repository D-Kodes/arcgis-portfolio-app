# GeoPortfolio Explorer

A single-page GIS application built with the **ArcGIS Maps SDK for JavaScript 5.2**, ArcGIS map components and the Calcite Design System. It is a portfolio piece that exercises the main Esri web developer topics in one app, using real public data: Los Angeles County trails and the live USGS earthquake feed.

**Live demo:** 

## What it demonstrates

| Topic | Where in the app | Key APIs |
| --- | --- | --- |
| 2D and 3D views sharing one map, with the camera carried across | 2D / 3D switch in the header | `arcgis-map`, `arcgis-scene`, `Viewpoint`, `goTo` |
| Basemaps and basemap styles | Basemaps panel | `arcgis-basemap-gallery`, basemap styles service |
| Feature layers and GeoJSON | Layers panel | `FeatureLayer`, `GeoJSONLayer`, client-side `FeatureLayer` |
| Renderers: simple, unique value, size and color visual variables | Trails, parks, earthquakes | `UniqueValueRenderer`, visual variables |
| Clustering and heatmaps | Layers panel, "Earthquake display" | `FeatureReductionCluster` with aggregate fields, `HeatmapRenderer` |
| Labels with Arcade | Trailhead and cluster labels | `LabelClass`, `labelExpressionInfo` |
| Popups with Arcade | Click any feature | `PopupTemplate.expressionInfos` (`When`, `DateDiff`, `Area`) |
| Geocoding search, including a layer source | Search box | `arcgis-search` with world geocoder and a feature layer source |
| Layer list and legend | Layers and Legend panels | `arcgis-layer-list`, `arcgis-legend` |
| Sketching | Sketch panel | `arcgis-sketch`, `GraphicsLayer` |
| Editing with templates and a coded-value domain | Edit panel | `arcgis-editor` on an in-browser feature layer |
| Attribute queries (SQL where clause) | Query panel | `FeatureLayer.queryFeatures`, `createQuery` |
| Spatial queries (extent or sketch; intersects, contains, within) | Query panel | `Query.geometry`, `spatialRelationship` |
| Server-side statistics | Dashboard, "Trailheads by city" | `outStatistics`, `groupByFieldsForStatistics` |
| Routing with turn-by-turn directions | Network analysis, Route | `rest/route`, `RouteParameters` |
| Drive-time service areas | Network analysis, Service area | `rest/serviceArea`, `ServiceAreaParameters` |
| Closest facility (incident to nearest trailheads) | Network analysis, Closest facility | `rest/closestFacility` combined with a distance query |
| Geodesic buffers and dissolve | Buffer panel | `geodesicBufferOperator`, `queryFeatureCount` |
| Elevation, exaggeration, imagery and hillshade | Terrain and 3D panel | `Ground`, custom `BaseElevationLayer`, `TileLayer` |
| Elevation profile and daylight | Terrain and 3D panel | `arcgis-elevation-profile`, `arcgis-daylight` |
| Dashboard with live charts for the current extent | Dashboard panel | `reactiveUtils.when`, Chart.js |
| CI/CD | `.github/workflows/deploy.yml` | GitHub Actions to GitHub Pages |

## Getting started

### 1. Get an API key (free)

1. Sign up for a free **ArcGIS Location Platform** account at <https://location.arcgis.com/sign-up/> (no credit card needed for the free tier).
2. In the portal, create an **API key credential** and enable these privileges: *Basemaps*, *Geocoding*, *Routing* (route, service area, closest facility) and *Elevation*.
3. Add referrer restrictions for `http://localhost:5173` and your GitHub Pages URL. A browser app always ships its key to the browser, so referrer restrictions are what keep it from being reused elsewhere.

### 2. Run locally

```bash
npm install
npm run dev
```

Open <http://localhost:5173>. Without a key, the app still runs with an OpenStreetMap basemap, but geocoding, routing, Esri basemaps and elevation are disabled.


## Project structure

```
src/
  main.js            entry point: component registration, API key, wiring
  config.js          env vars and service URLs
  layers.js          layers, renderers, Arcade popups and labels, clustering and heatmap
  views.js           2D/3D views sharing one Map, and the map-click tool manager
  ui.js              side panel and notice helpers
  panels/
    query.js         attribute and spatial queries
    network.js       route, service area, closest facility
    buffer.js        geodesic buffers and spatial counts
    terrain.js       elevation exaggeration, imagery, hillshade, daylight
    dashboard.js     KPIs and Chart.js charts for the current extent
```

## Data credits

- Trails, trailheads and parks: Esri developer sample services (Los Angeles County data).
- Earthquakes: [USGS Earthquake Hazards Program](https://earthquake.usgs.gov/earthquakes/feed/) GeoJSON feed.
- Basemaps, geocoding, routing and elevation: ArcGIS Location Platform.
