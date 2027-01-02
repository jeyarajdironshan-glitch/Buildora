/// <reference types="google.maps" />
import {
  AdvancedMarker,
  APILoadingStatus,
  APIProvider,
  Map as GoogleMap,
  Pin,
  useApiLoadingStatus,
  useMap,
  useMapsLibrary,
} from "@vis.gl/react-google-maps";
import { useServerFn } from "@tanstack/react-start";
import { LocateFixed, MapPin, Search } from "lucide-react";
import { Component, createElement, useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { getMapsBrowserConfig, type MapsGroundingPlace } from "@/lib/ai.functions";
import { DISTRICT_COORDS } from "@/lib/buildora/company-review";
import { useT } from "@/lib/i18n";

class MapErrorBoundary extends Component<
  { fallback: ReactNode; children: ReactNode },
  { hasError: boolean }
> {
  override state = { hasError: false };
  static getDerivedStateFromError() {
    return { hasError: true };
  }
  override render() {
    if (this.state.hasError) return this.props.fallback;
    return this.props.children;
  }
}

export interface PlotCoords {
  lat: number;
  lng: number;
}

export type NearbyPlacesSearchFn = (opts: {
  areaLabel: string;
  coords: PlotCoords;
  lang: "en" | "si" | "ta";
  query?: string;
}) => Promise<{ ok: true; summary: string; places: MapsGroundingPlace[] } | { ok: false }>;

const ATTRIBUTION_IDS = ["gmp_mcp_codeassist_v1_aistudio"];

function triggerQuotaBannerIfRelevant(err: unknown) {
  const msg = err instanceof Error ? err.message : String(err ?? "");
  if (
    msg.includes("429") ||
    msg.includes("OVER_QUERY_LIMIT") ||
    msg.includes("RESOURCE_EXHAUSTED") ||
    msg.includes("OverQuotaMapError") ||
    msg.includes("QuotaExceededError")
  ) {
    window.dispatchEvent(new CustomEvent("gmp-quota-exceeded"));
  }
}

function PlaceSearchBar({
  onSelectPlace,
}: {
  onSelectPlace: (coords: PlotCoords, label: string) => void;
}) {
  const { t } = useT();
  const placesLib = useMapsLibrary("places");
  const map = useMap();
  const [query, setQuery] = useState("");
  const [suggestions, setSuggestions] = useState<google.maps.places.AutocompleteSuggestion[]>([]);
  const sessionTokenRef = useRef<google.maps.places.AutocompleteSessionToken | null>(null);
  const lastFetchedKeyRef = useRef("");

  useEffect(() => {
    const trimmed = query.trim();
    if (!placesLib || !trimmed) {
      setSuggestions([]);
      return;
    }
    if (lastFetchedKeyRef.current === trimmed) return;

    let cancelled = false;
    const handle = window.setTimeout(async () => {
      try {
        if (!sessionTokenRef.current) {
          sessionTokenRef.current = new placesLib.AutocompleteSessionToken();
        }
        const res = await placesLib.AutocompleteSuggestion.fetchAutocompleteSuggestions({
          input: trimmed,
          sessionToken: sessionTokenRef.current,
          includedRegionCodes: ["lk"],
        });
        if (!cancelled) {
          lastFetchedKeyRef.current = trimmed;
          setSuggestions(res.suggestions ?? []);
        }
      } catch (err) {
        if (!cancelled) {
          lastFetchedKeyRef.current = trimmed;
          setSuggestions([]);
        }
        triggerQuotaBannerIfRelevant(err);
      }
    }, 300);

    return () => {
      cancelled = true;
      window.clearTimeout(handle);
    };
  }, [placesLib, query]);

  const handleChoose = useCallback(
    async (suggestion: google.maps.places.AutocompleteSuggestion) => {
      if (!placesLib || !suggestion.placePrediction) return;
      try {
        const place = suggestion.placePrediction.toPlace();
        await place.fetchFields({
          fields: ["displayName", "formattedAddress", "location", "viewport"],
        });
        const loc = place.location;
        if (loc) {
          const coords = { lat: loc.lat(), lng: loc.lng() };
          const label = place.displayName || place.formattedAddress || query.trim();
          onSelectPlace(coords, label);
          if (map) {
            if (place.viewport) {
              map.fitBounds(place.viewport);
            } else {
              map.panTo(coords);
              map.setZoom(16);
            }
          }
        }
      } catch (err) {
        triggerQuotaBannerIfRelevant(err);
      } finally {
        sessionTokenRef.current = null;
        setSuggestions([]);
        setQuery("");
      }
    },
    [map, onSelectPlace, placesLib, query],
  );

  return (
    <div className="relative">
      <div className="relative">
        <Search className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" />
        <Input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={t("map_search_ph")}
          className="h-9 pl-8 text-xs"
        />
      </div>
      {suggestions.length > 0 && (
        <ul className="absolute z-30 mt-1 max-h-48 w-full overflow-y-auto rounded-lg border bg-popover p-1 text-xs shadow-soft">
          {suggestions.map((s, idx) => {
            const label = s.placePrediction?.text.text;
            if (!label) return null;
            return (
              <li key={idx}>
                <button
                  type="button"
                  onClick={() => handleChoose(s)}
                  className="w-full rounded-md px-2.5 py-2 text-left text-foreground hover:bg-accent"
                >
                  {label}
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

function PlacesSearchRegistrar({
  onRegisterPlacesSearch,
}: {
  onRegisterPlacesSearch?: (fn: NearbyPlacesSearchFn | null) => void;
}) {
  const placesLib = useMapsLibrary("places");
  const registerRef = useRef(onRegisterPlacesSearch);
  registerRef.current = onRegisterPlacesSearch;

  useEffect(() => {
    const register = registerRef.current;
    if (!register) return;
    if (!placesLib) {
      register(null);
      return;
    }

    const searchFn: NearbyPlacesSearchFn = async ({ areaLabel, coords, lang, query }) => {
      const queries = query?.trim()
        ? [query.trim()]
        : [
            `building material hardware store near ${areaLabel}`,
            `land surveyor near ${areaLabel}`,
            `municipal council urban development office near ${areaLabel}`,
          ];

      const seen = new Set<string>();
      const collected: MapsGroundingPlace[] = [];

      const responses = await Promise.all(
        queries.map(async (textQuery) => {
          try {
            return await placesLib.Place.searchByText({
              textQuery,
              fields: ["displayName", "formattedAddress", "googleMapsURI", "primaryTypeDisplayName"],
              locationBias: { lat: coords.lat, lng: coords.lng },
              maxResultCount: query?.trim() ? 6 : 3,
              language: lang,
              region: "LK",
            });
          } catch (err) {
            triggerQuotaBannerIfRelevant(err);
            return null;
          }
        }),
      );

      for (const res of responses) {
        for (const p of res?.places ?? []) {
          const uri = p.googleMapsURI?.trim();
          if (!uri || seen.has(uri)) continue;
          seen.add(uri);
          collected.push({
            title: p.displayName?.trim() || "Google Maps Place",
            uri,
            address: p.formattedAddress?.trim() || undefined,
            category: p.primaryTypeDisplayName?.trim() || undefined,
            reviewSnippets: [],
          });
        }
      }

      if (collected.length === 0) return { ok: false };

      const summary =
        lang === "si"
          ? `${areaLabel} අවට Google Maps මගින් තහවුරු කළ ස්ථාන ${collected.length}ක් හමුවිය.`
          : lang === "ta"
            ? `${areaLabel} அருகில் Google Maps இல் சரிபார்க்கப்பட்ட ${collected.length} இடங்கள் கண்டறியப்பட்டன.`
            : `Found ${collected.length} verified nearby places on Google Maps around ${areaLabel}.`;

      return { ok: true, summary, places: collected };
    };

    register(searchFn);
    return () => register(null);
  }, [placesLib]);

  return null;
}

function PlotMapCanvas({
  coords,
  onMovePin,
  onRegisterPlacesSearch,
}: {
  coords: PlotCoords;
  onMovePin: (next: PlotCoords, label?: string) => void;
  onRegisterPlacesSearch?: (fn: NearbyPlacesSearchFn | null) => void;
}) {
  const { t } = useT();
  const status = useApiLoadingStatus();
  const map = useMap();

  useEffect(() => {
    if (status === APILoadingStatus.AUTH_FAILURE) {
      window.dispatchEvent(new CustomEvent("gmp-quota-exceeded"));
    }
  }, [status]);

  useEffect(() => {
    if (map) {
      map.panTo({ lat: coords.lat, lng: coords.lng });
    }
  }, [map, coords.lat, coords.lng]);

  if (status === APILoadingStatus.FAILED || status === APILoadingStatus.AUTH_FAILURE) {
    return (
      <div className="flex h-[280px] items-center justify-center rounded-lg border bg-muted/30 p-4 text-center text-xs text-muted-foreground">
        {t("map_unavailable")}
      </div>
    );
  }

  return (
    <div className="grid gap-2.5">
      <PlacesSearchRegistrar onRegisterPlacesSearch={onRegisterPlacesSearch} />
      <PlaceSearchBar onSelectPlace={(next, label) => onMovePin(next, label)} />
      <div className="h-[280px] w-full overflow-hidden rounded-lg border">
        <GoogleMap
          mapId="DEMO_MAP_ID"
          defaultCenter={coords}
          defaultZoom={15}
          gestureHandling="greedy"
          streetViewControl={false}
          mapTypeControl={true}
          internalUsageAttributionIds={ATTRIBUTION_IDS}
          style={{ width: "100%", height: "100%" }}
          onClick={(evt) => {
            const ll = evt.detail.latLng;
            if (ll) onMovePin({ lat: ll.lat, lng: ll.lng });
          }}
        >
          <AdvancedMarker
            position={coords}
            draggable
            onDragEnd={(evt) => {
              const ll = evt.latLng;
              if (ll) onMovePin({ lat: ll.lat(), lng: ll.lng() });
            }}
          >
            {createElement(Pin, {
              background: "#10b981",
              borderColor: "#065f46",
              glyphColor: "#ffffff",
            })}
          </AdvancedMarker>
        </GoogleMap>
      </div>
    </div>
  );
}

export function SitePlotMap({
  district,
  coords,
  onChangeCoords,
  onRegisterPlacesSearch,
}: {
  district: string;
  coords: PlotCoords | null;
  onChangeCoords: (next: PlotCoords, townLabel?: string) => void;
  onRegisterPlacesSearch?: (fn: NearbyPlacesSearchFn | null) => void;
}) {
  const { t, lang } = useT();
  const fetchConfig = useServerFn(getMapsBrowserConfig);
  const envKey = (import.meta.env.VITE_GOOGLE_MAPS_API_KEY as string | undefined)?.trim() || "";
  const [apiKey, setApiKey] = useState(envKey);
  const [resolving, setResolving] = useState(!envKey);

  useEffect(() => {
    if (envKey) {
      setApiKey(envKey);
      setResolving(false);
      return;
    }
    let active = true;
    fetchConfig()
      .then((res) => {
        if (active && res?.apiKey) setApiKey(res.apiKey);
      })
      .catch(() => {})
      .finally(() => {
        if (active) setResolving(false);
      });
    return () => {
      active = false;
    };
  }, [envKey, fetchConfig]);

  const fallbackCenter = DISTRICT_COORDS[district] ?? DISTRICT_COORDS.Colombo;
  const activeCoords: PlotCoords = coords ?? {
    lat: fallbackCenter.latitude,
    lng: fallbackCenter.longitude,
  };

  const locateMe = () => {
    if (typeof navigator === "undefined" || !navigator.geolocation) return;
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        onChangeCoords({ lat: pos.coords.latitude, lng: pos.coords.longitude });
      },
      () => {},
      { timeout: 4000 },
    );
  };

  return (
    <div className="grid min-w-0 gap-3 overflow-hidden rounded-xl border bg-card p-4 shadow-soft">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <h3 className="flex min-w-0 items-start gap-2 break-words text-sm font-bold leading-snug">
            <MapPin className="mt-0.5 size-4 shrink-0 text-primary" />
            <span className="min-w-0">{t("map_picker_title")}</span>
          </h3>
          <p className="mt-0.5 break-words text-xs text-muted-foreground">{t("map_picker_hint")}</p>
        </div>
        <Button
          type="button"
          size="sm"
          variant="outline"
          onClick={locateMe}
          className="h-auto min-h-8 w-full max-w-full whitespace-normal py-1.5 text-center leading-snug sm:w-auto sm:whitespace-nowrap"
        >
          <LocateFixed className="size-3.5 shrink-0" />
          {t("map_use_my_location")}
        </Button>
      </div>

      {resolving ? (
        <div className="flex h-[280px] items-center justify-center rounded-lg border bg-muted/20 text-xs text-muted-foreground">
          {t("map_loading")}
        </div>
      ) : !apiKey ? (
        <div className="flex h-[200px] items-center justify-center rounded-lg border bg-muted/20 p-4 text-center text-xs text-muted-foreground">
          {t("map_unavailable")}
        </div>
      ) : (
        <MapErrorBoundary
          fallback={
            <div className="flex h-[200px] items-center justify-center rounded-lg border bg-muted/20 p-4 text-center text-xs text-muted-foreground">
              {t("map_unavailable")}
            </div>
          }
        >
          <APIProvider
            apiKey={apiKey}
            libraries={["places", "marker"]}
            language={lang === "si" ? "si" : lang === "ta" ? "ta" : "en"}
            region="LK"
          >
            <PlotMapCanvas
              coords={activeCoords}
              onMovePin={onChangeCoords}
              onRegisterPlacesSearch={onRegisterPlacesSearch}
            />
          </APIProvider>
        </MapErrorBoundary>
      )}

      <p className="break-all font-mono text-[11px] text-muted-foreground">
        {t("map_coords_label", {
          lat: activeCoords.lat.toFixed(5),
          lng: activeCoords.lng.toFixed(5),
        })}
      </p>
    </div>
  );
}
