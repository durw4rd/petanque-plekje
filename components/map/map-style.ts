import type { LayerSpecification, StyleSpecification } from "maplibre-gl";

/**
 * "Papier": a simplified Amsterdam on cream paper. Water is drawn a touch stronger than
 * everything else so the ring of canals reads as the city's signature; streets are thin
 * white lines; labels are few and quiet.
 */
const C = {
  land: "#f3ede1",
  residential: "#efe8da",
  park: "#e2e6d2",
  wood: "#dde3cc",
  water: "#bcd1db",
  waterLabel: "#6f93a6",
  building: "#e9e1d1",
  buildingLine: "#e0d6c3",
  road: "#ffffff",
  roadCasing: "#e3dac8",
  path: "#e6dece",
  rail: "#cfc6b4",
  label: "#7b8394",
  labelHalo: "#f3ede1",
};

const OFM = "https://tiles.openfreemap.org";

const roadWidth = (base: number) =>
  ["interpolate", ["exponential", 1.5], ["zoom"], 11, base * 0.4, 14, base * 1.4, 17, base * 5] as unknown as number;

export const papierStyle: StyleSpecification = {
  version: 8,
  name: "Plekje Papier",
  glyphs: `${OFM}/fonts/{fontstack}/{range}.pbf`,
  sources: {
    omt: {
      type: "vector",
      url: `${OFM}/planet`,
      attribution:
        '<a href="https://openfreemap.org" target="_blank" rel="noopener">OpenFreeMap</a> © <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap contributors</a>',
    },
  },
  layers: [
    { id: "background", type: "background", paint: { "background-color": C.land } },
    {
      id: "landuse-residential",
      type: "fill",
      source: "omt",
      "source-layer": "landuse",
      filter: ["==", ["get", "class"], "residential"],
      paint: { "fill-color": C.residential, "fill-opacity": 0.7 },
    },
    {
      id: "park",
      type: "fill",
      source: "omt",
      "source-layer": "park",
      paint: { "fill-color": C.park },
    },
    {
      id: "landcover-green",
      type: "fill",
      source: "omt",
      "source-layer": "landcover",
      filter: ["match", ["get", "class"], ["grass", "wood", "farmland"], true, false],
      paint: { "fill-color": ["match", ["get", "class"], "wood", C.wood, C.park], "fill-opacity": 0.8 },
    },
    {
      id: "water",
      type: "fill",
      source: "omt",
      "source-layer": "water",
      filter: ["!=", ["get", "brunnel"], "tunnel"],
      paint: { "fill-color": C.water },
    },
    {
      id: "waterway",
      type: "line",
      source: "omt",
      "source-layer": "waterway",
      filter: ["!=", ["get", "brunnel"], "tunnel"],
      paint: {
        "line-color": C.water,
        "line-width": ["interpolate", ["linear"], ["zoom"], 11, 0.6, 15, 2.5, 18, 6],
      },
    },
    {
      id: "building",
      type: "fill",
      source: "omt",
      "source-layer": "building",
      minzoom: 14,
      paint: {
        "fill-color": C.building,
        "fill-outline-color": C.buildingLine,
        "fill-opacity": ["interpolate", ["linear"], ["zoom"], 14, 0, 15, 1],
      },
    },
    {
      id: "rail",
      type: "line",
      source: "omt",
      "source-layer": "transportation",
      filter: ["match", ["get", "class"], ["rail", "transit"], true, false],
      minzoom: 12,
      paint: { "line-color": C.rail, "line-width": 1, "line-dasharray": [3, 3] },
    },
    {
      id: "path",
      type: "line",
      source: "omt",
      "source-layer": "transportation",
      filter: ["match", ["get", "class"], ["path", "track"], true, false],
      minzoom: 15,
      paint: { "line-color": C.path, "line-width": 1, "line-dasharray": [2, 1.5] },
    },
    {
      id: "road-minor-casing",
      type: "line",
      source: "omt",
      "source-layer": "transportation",
      filter: ["match", ["get", "class"], ["minor", "service"], true, false],
      minzoom: 14,
      layout: { "line-join": "round", "line-cap": "round" },
      paint: { "line-color": C.roadCasing, "line-width": roadWidth(1.6), "line-gap-width": 0 },
    },
    {
      id: "road-minor",
      type: "line",
      source: "omt",
      "source-layer": "transportation",
      filter: ["match", ["get", "class"], ["minor", "service"], true, false],
      minzoom: 13,
      layout: { "line-join": "round", "line-cap": "round" },
      paint: { "line-color": C.road, "line-width": roadWidth(1.2) },
    },
    {
      id: "road-major-casing",
      type: "line",
      source: "omt",
      "source-layer": "transportation",
      filter: ["match", ["get", "class"], ["primary", "secondary", "tertiary", "trunk", "motorway"], true, false],
      layout: { "line-join": "round", "line-cap": "round" },
      paint: { "line-color": C.roadCasing, "line-width": roadWidth(2.6) },
    },
    {
      id: "road-major",
      type: "line",
      source: "omt",
      "source-layer": "transportation",
      filter: ["match", ["get", "class"], ["primary", "secondary", "tertiary", "trunk", "motorway"], true, false],
      layout: { "line-join": "round", "line-cap": "round" },
      paint: { "line-color": C.road, "line-width": roadWidth(2) },
    },
    ...(["point", "line"] as const).map(
      (placement): LayerSpecification => ({
        id: `water-label-${placement}`,
        type: "symbol",
        source: "omt",
        "source-layer": "water_name",
        minzoom: 13,
        filter:
          placement === "line"
            ? ["match", ["geometry-type"], ["LineString", "MultiLineString"], true, false]
            : ["match", ["geometry-type"], ["Point", "MultiPoint"], true, false],
        layout: {
          "text-field": ["coalesce", ["get", "name:nl"], ["get", "name"]],
          "text-font": ["Noto Sans Italic"],
          "text-size": 11,
          "symbol-placement": placement,
          "text-letter-spacing": 0.05,
        },
        paint: { "text-color": C.waterLabel, "text-halo-color": C.water, "text-halo-width": 1 },
      }),
    ),
    {
      id: "street-label",
      type: "symbol",
      source: "omt",
      "source-layer": "transportation_name",
      minzoom: 15,
      filter: ["match", ["get", "class"], ["primary", "secondary", "tertiary", "minor"], true, false],
      layout: {
        "text-field": ["coalesce", ["get", "name:nl"], ["get", "name"]],
        "text-font": ["Noto Sans Regular"],
        "text-size": ["interpolate", ["linear"], ["zoom"], 15, 10, 18, 13],
        "symbol-placement": "line",
      },
      paint: { "text-color": "#9a9384", "text-halo-color": C.labelHalo, "text-halo-width": 1.4 },
    },
    {
      id: "neighbourhood-label",
      type: "symbol",
      source: "omt",
      "source-layer": "place",
      filter: ["match", ["get", "class"], ["suburb", "neighbourhood", "quarter"], true, false],
      minzoom: 12,
      layout: {
        "text-field": ["upcase", ["coalesce", ["get", "name:nl"], ["get", "name"]]],
        "text-font": ["Noto Sans Regular"],
        "text-size": ["interpolate", ["linear"], ["zoom"], 12, 9, 16, 12],
        "text-letter-spacing": 0.18,
        "text-max-width": 8,
      },
      paint: { "text-color": C.label, "text-halo-color": C.labelHalo, "text-halo-width": 1.5, "text-opacity": 0.85 },
    },
    {
      id: "town-label",
      type: "symbol",
      source: "omt",
      "source-layer": "place",
      filter: ["match", ["get", "class"], ["city", "town", "village"], true, false],
      maxzoom: 13,
      layout: {
        "text-field": ["coalesce", ["get", "name:nl"], ["get", "name"]],
        "text-font": ["Noto Sans Italic"],
        "text-size": ["interpolate", ["linear"], ["zoom"], 8, 12, 12, 16],
      },
      paint: { "text-color": "#4a5468", "text-halo-color": C.labelHalo, "text-halo-width": 1.5 },
    },
  ],
};

/** The city's own light topographic tiles, as an alternative base map. */
export const amsterdamTopoStyle: StyleSpecification = {
  version: 8,
  name: "Amsterdam topo (light)",
  sources: {
    topo: {
      type: "raster",
      tiles: ["https://t1.data.amsterdam.nl/topo_wm_light/{z}/{x}/{y}.png"],
      tileSize: 256,
      minzoom: 8,
      maxzoom: 21,
      attribution: "Kaart: Gemeente Amsterdam",
    },
  },
  layers: [
    { id: "background", type: "background", paint: { "background-color": "#f3f3f3" } },
    { id: "topo", type: "raster", source: "topo", paint: { "raster-saturation": -0.3, "raster-opacity": 0.95 } },
  ],
};

export type MapStyleKey = "papier" | "amsterdam-topo";

export function mapStyle(key: MapStyleKey): StyleSpecification {
  return key === "amsterdam-topo" ? amsterdamTopoStyle : papierStyle;
}
