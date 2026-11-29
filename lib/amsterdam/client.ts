import type {
  AanbiederProps,
  DataSourcesConfig,
  Feature,
  FeatureCollection,
  Neighbourhood,
  ToestelProps,
  VeldProps,
} from "./types";

const PAGE_SIZE = 1000;
const MAX_PAGES = 20;

function headers(accept: string): HeadersInit {
  const h: Record<string, string> = { Accept: accept };
  // Optional: the city uses the key only to count usage.
  if (process.env.AMSTERDAM_API_KEY) h["X-Api-Key"] = process.env.AMSTERDAM_API_KEY;
  return h;
}

async function getJson<T>(url: string, accept = "application/hal+json"): Promise<{ body: T; res: Response }> {
  const res = await fetch(url, { headers: headers(accept), signal: AbortSignal.timeout(30_000) });
  if (!res.ok) throw new Error(`Amsterdam API ${res.status} for ${url}`);
  return { body: (await res.json()) as T, res };
}

/** Fetches every page of a GeoJSON listing endpoint. */
async function fetchAllFeatures<P>(baseUrl: string, path: string, query: Record<string, string> = {}) {
  const features: Feature<P>[] = [];
  for (let page = 1; page <= MAX_PAGES; page++) {
    const params = new URLSearchParams({ ...query, _format: "geojson", _pageSize: String(PAGE_SIZE), page: String(page) });
    const { body, res } = await getJson<FeatureCollection<P>>(`${baseUrl}${path}?${params}`, "application/geo+json");
    features.push(...body.features);
    const pageCount = Number(res.headers.get("x-pagination-count") ?? "1");
    if (page >= pageCount || body.features.length < PAGE_SIZE) break;
  }
  return features;
}

export function fetchPublicPitches(config: DataSourcesConfig) {
  return fetchAllFeatures<ToestelProps>(config.baseUrl, "/sport/speeltoestellen/", {
    typeActiviteit: config.pitchActivity,
  });
}

export function fetchSportparkPitches(config: DataSourcesConfig) {
  return fetchAllFeatures<VeldProps>(config.baseUrl, "/sport/velden/", { sportfunctie: config.fieldFunction });
}

/** `typeSport` is an array, so the filter happens client-side in `normalizeClubs`. */
export function fetchSportProviders(config: DataSourcesConfig) {
  return fetchAllFeatures<AanbiederProps>(config.baseUrl, "/sport/aanbieders/");
}

type BuurtListing = {
  _embedded?: {
    buurten?: {
      naam: string;
      eindGeldigheid?: string | null;
      _links?: { ligtInWijk?: { href: string; title?: string } };
    }[];
  };
};

type WijkDetail = { naam?: string; _links?: { ligtInStadsdeel?: { title?: string } } };

/** Looks up buurt, wijk and stadsdeel for a point. Caches wijk lookups across calls. */
export function createNeighbourhoodLookup(config: DataSourcesConfig) {
  const wijkCache = new Map<string, Promise<string | null>>();

  async function stadsdeelFor(wijkHref: string) {
    if (!wijkCache.has(wijkHref)) {
      wijkCache.set(
        wijkHref,
        getJson<WijkDetail>(wijkHref)
          .then(({ body }) => body._links?.ligtInStadsdeel?.title ?? null)
          .catch(() => null),
      );
    }
    return wijkCache.get(wijkHref)!;
  }

  return async function lookup(lat: number, lng: number): Promise<Neighbourhood> {
    const params = new URLSearchParams({
      "geometrie[contains]": `${lng},${lat}`,
      _fields: "naam,eindGeldigheid,ligtInWijk",
    });
    try {
      const { body } = await getJson<BuurtListing>(`${config.baseUrl}/gebieden/buurten/?${params}`);
      const current = (body._embedded?.buurten ?? []).find((b) => !b.eindGeldigheid);
      if (!current) return { buurt: null, wijk: null, stadsdeel: null };
      const wijkLink = current._links?.ligtInWijk;
      return {
        buurt: current.naam,
        wijk: wijkLink?.title ?? null,
        stadsdeel: wijkLink?.href ? await stadsdeelFor(wijkLink.href) : null,
      };
    } catch {
      return { buurt: null, wijk: null, stadsdeel: null };
    }
  };
}
