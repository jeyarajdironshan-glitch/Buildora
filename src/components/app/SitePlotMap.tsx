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
import { getMapsBrowserConfig } from "@/lib/ai.functions";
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

  useEffect(() => {
    if (!placesLib || !query.trim()) {
      setSuggestions([]);
      return;
    }

    let cancelled = false;
    const handle = window.setTimeout(async () => {
      try {
        if (!sessionTokenRef.current) {
          sessionTokenRef.current = new placesLib.AutocompleteSessionToken();
        }
        const res = await placesLib.AutocompleteSuggestion.fetchAutocompleteSuggestions({
          input: query.trim(),
          sessionToken: sessionTokenRef.current,
          includedRegionCodes: ["lk"],
        });
        if (!cancelled) {
          setSuggestions(res.suggestions ?? []);
        }
      } catch (err) {
        triggerQuotaBannerIfRelevant(err);
        if (!cancelled) setSuggestions([]);
      }
    }, 260);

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

function PlotMapCanvas({
  coords,
  onMovePin,
}: {
  coords: PlotCoords;
  onMovePin: (next: PlotCoords, label?: string) => void;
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
      map.panTo(coords);
    }
  }, [map, coords]);

  if (status === APILoadingStatus.FAILED || status === APILoadingStatus.AUTH_FAILURE) {
    return (
      <div className="flex h-[280px] items-center justify-center rounded-lg border bg-muted/30 p-4 text-center text-xs text-muted-foreground">
        {t("map_unavailable")}
      </div>
    );
  }

  return (
    <div className="grid gap-2.5">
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
}: {
  district: string;
  coords: PlotCoords | null;
  onChangeCoords: (next: PlotCoords, townLabel?: string) => void;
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
    <div className="grid gap-3 rounded-xl border bg-card p-4 shadow-soft">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="flex items-center gap-2 text-sm font-bold">
            <MapPin className="size-4 text-primary" />
            {t("map_picker_title")}
          </h3>
          <p className="mt-0.5 text-xs text-muted-foreground">{t("map_picker_hint")}</p>
        </div>
        <Button type="button" size="sm" variant="outline" onClick={locateMe}>
          <LocateFixed className="size-3.5" />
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
            <PlotMapCanvas coords={activeCoords} onMovePin={onChangeCoords} />
          </APIProvider>
        </MapErrorBoundary>
      )}

      <p className="font-mono text-[11px] text-muted-foreground">
        {t("map_coords_label", {
          lat: activeCoords.lat.toFixed(5),
          lng: activeCoords.lng.toFixed(5),
        })}
      </p>
    </div>
  );
}
