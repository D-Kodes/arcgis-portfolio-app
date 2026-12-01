// Central app configuration. Secrets come from Vite env vars (.env, never committed).
const env = import.meta.env;

export const API_KEY = (env.VITE_ARCGIS_API_KEY || "").trim();
// Start in Los Angeles: good trail data, earthquakes and a dense road network.
export const START = { center: [-118.55, 34.12], zoom: 10 };

export const SERVICES = {
  trailheads: "https://services3.arcgis.com/GVgbJbqm8hXASVYi/arcgis/rest/services/Trailheads/FeatureServer/0",
  trails: "https://services3.arcgis.com/GVgbJbqm8hXASVYi/arcgis/rest/services/Trails/FeatureServer/0",
  parks: "https://services3.arcgis.com/GVgbJbqm8hXASVYi/arcgis/rest/services/Parks_and_Open_Space/FeatureServer/0",
  earthquakes: "https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/2.5_month.geojson",
  route: "https://route-api.arcgis.com/arcgis/rest/services/World/Route/NAServer/Route_World",
  serviceArea: "https://route-api.arcgis.com/arcgis/rest/services/World/ServiceAreas/NAServer/ServiceArea_World",
  closestFacility: "https://route-api.arcgis.com/arcgis/rest/services/World/ClosestFacility/NAServer/ClosestFacility_World",
};
