/** Minimal GeoJSON shapes returned by api.data.amsterdam.nl with `_format=geojson`. */

export type Position = [lng: number, lat: number];

export type PointGeometry = { type: "Point"; coordinates: Position };
export type PolygonGeometry = { type: "Polygon"; coordinates: Position[][] };
export type MultiPolygonGeometry = { type: "MultiPolygon"; coordinates: Position[][][] };
export type Geometry = PointGeometry | PolygonGeometry | MultiPolygonGeometry;

export type Feature<P> = {
  type: "Feature";
  id?: string;
  geometry: Geometry | null;
  properties: P;
};

export type FeatureCollection<P> = {
  type: "FeatureCollection";
  features: Feature<P>[];
};

/** `/v1/sport/speeltoestellen/` */
export type ToestelProps = {
  id: number;
  guid: string | null;
  naam: string | null;
  type: string | null;
  typeActiviteit: string | null;
  ligtInSpeelplekId: number | null;
  speelplekNaam: string | null;
};

/** `/v1/sport/velden/` */
export type VeldProps = {
  id: number;
  guid: string | null;
  ligtInParkId: number | null;
  parkNaam: string | null;
  objectnummer: string | null;
  sportfunctie: string | null;
  jaarVanAanleg: number | null;
  soortOndergrond: string | null;
  oppervlakte: number | null;
  omtrek: number | null;
};

/** `/v1/sport/aanbieders/` */
export type AanbiederProps = {
  id: number;
  typeSport: string[] | null;
  website: string | null;
  naamAanbieder: string | null;
  naamSportfaciliteit: string | null;
  adres: string | null;
  postcode: string | null;
  plaats: string | null;
};

/** Config for the sync, served by the `data-sources` LaunchDarkly flag. */
export type DataSourcesConfig = {
  baseUrl: string;
  pitchActivity: string;
  fieldFunction: string;
  clubSportPattern: string;
  excludeNamePatterns: string[];
  syncEnabled: boolean;
};

export const DEFAULT_DATA_SOURCES: DataSourcesConfig = {
  baseUrl: "https://api.data.amsterdam.nl/v1",
  pitchActivity: "Jeu de boules",
  fieldFunction: "Jeu de boules",
  clubSportPattern: "boule|p[eé]tanque",
  excludeNamePatterns: ["boulder"],
  syncEnabled: true,
};

export type NormalizedSpot = {
  sourceKey: string;
  slug: string;
  kind: "public" | "sportpark";
  name: string;
  lat: number;
  lng: number;
  pitchCount: number;
  surface: string | null;
  areaM2: number | null;
  yearBuilt: number | null;
  raw: unknown;
};

export type NormalizedClub = {
  sourceId: number;
  name: string;
  facilityName: string | null;
  website: string | null;
  address: string | null;
  postcode: string | null;
  lat: number;
  lng: number;
};

export type Neighbourhood = { buurt: string | null; wijk: string | null; stadsdeel: string | null };
