"use client";

import { useState, useSyncExternalStore } from "react";
import { Loader2, LocateFixed } from "lucide-react";

import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";

type DetectState =
  | { status: "idle" }
  | { status: "detecting" }
  | { status: "error"; message: string };

interface ReverseGeocodeResult {
  city?: string;
  locality?: string;
  principalSubdivision?: string;
  countryName?: string;
}

const GEOCODE_URL = "https://api.bigdatacloud.net/data/reverse-geocode-client";

/** "Ghaziabad, Uttar Pradesh, India" — empty and repeated parts dropped. */
export function formatPlace(result: ReverseGeocodeResult): string {
  const parts = [result.city || result.locality, result.principalSubdivision, result.countryName]
    .map((part) => part?.trim() ?? "")
    .filter(Boolean);
  const seen = new Set<string>();
  return parts
    .filter((part) => {
      const key = part.toLowerCase();
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    })
    .join(", ");
}

const noopSubscribe = () => () => {};

function currentPosition(): Promise<GeolocationPosition> {
  return new Promise((resolve, reject) =>
    navigator.geolocation.getCurrentPosition(resolve, reject, {
      enableHighAccuracy: false,
      timeout: 10_000,
      maximumAge: 10 * 60_000,
    }),
  );
}

function geolocationMessage(error: GeolocationPositionError): string {
  switch (error.code) {
    case error.PERMISSION_DENIED:
      return "Location access was blocked — type your city instead.";
    case error.TIMEOUT:
      return "Finding your location took too long. Try again or type your city.";
    default:
      return "Your location isn't available right now — type your city instead.";
  }
}

/**
 * "Use my location": asks the browser for the user's position and turns it into
 * a place name. Only the name is passed on; coordinates are never kept. Renders
 * nothing where the browser has no geolocation, so typing is always the fallback.
 */
export function DetectLocationButton({
  onDetected,
  className,
}: {
  onDetected: (place: string) => void;
  className?: string;
}) {
  // False on the server and during hydration, so both renders match.
  const supported = useSyncExternalStore(
    noopSubscribe,
    () => "geolocation" in navigator,
    () => false,
  );
  const [state, setState] = useState<DetectState>({ status: "idle" });

  if (!supported) return null;

  async function detect() {
    setState({ status: "detecting" });
    let position: GeolocationPosition;
    try {
      position = await currentPosition();
    } catch (error) {
      setState({
        status: "error",
        message:
          error && typeof error === "object" && "code" in error
            ? geolocationMessage(error as GeolocationPositionError)
            : "Your location isn't available right now — type your city instead.",
      });
      return;
    }

    try {
      const params = new URLSearchParams({
        latitude: position.coords.latitude.toFixed(4),
        longitude: position.coords.longitude.toFixed(4),
        localityLanguage: "en",
      });
      const response = await fetch(`${GEOCODE_URL}?${params}`);
      if (!response.ok) throw new Error(`Lookup failed: ${response.status}`);
      const place = formatPlace((await response.json()) as ReverseGeocodeResult);
      if (!place) throw new Error("No place name");
      onDetected(place);
      setState({ status: "idle" });
    } catch {
      setState({
        status: "error",
        message: "Couldn't work out your city. Please type it instead.",
      });
    }
  }

  const detecting = state.status === "detecting";

  return (
    <div className={cn("flex flex-col gap-1", className)}>
      <Button
        type="button"
        variant="ghost"
        size="sm"
        onClick={detect}
        disabled={detecting}
        className="self-start px-2"
      >
        {detecting ? (
          <Loader2 className="animate-spin" aria-hidden />
        ) : (
          <LocateFixed aria-hidden />
        )}
        {detecting ? "Finding you…" : "Use my location"}
      </Button>
      {state.status === "error" && (
        <p className="text-xs font-medium text-warning" role="status">
          {state.message}
        </p>
      )}
    </div>
  );
}
