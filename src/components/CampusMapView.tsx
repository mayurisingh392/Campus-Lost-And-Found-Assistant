/// <reference types="google.maps" />
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  APIProvider,
  APILoadingStatus,
  AdvancedMarker,
  InfoWindow,
  Map,
  Pin,
  useApiLoadingStatus,
  useAdvancedMarkerRef,
  useMap,
  useMapsLibrary,
} from '@vis.gl/react-google-maps';
import {
  Building2,
  Compass,
  ExternalLink,
  KeyRound,
  MapPin,
  Search,
  AlertCircle,
} from 'lucide-react';
import {
  CampusInfrastructureZone,
  SAGE_CAMPUS_INFRASTRUCTURE,
} from '../data/preloadedItems';
import { FoundItem } from '../types';

const MAPS_API_KEY = (import.meta.env.VITE_GOOGLE_MAPS_API_KEY as string | undefined) || '';
const ATTRIBUTION_ID = 'gmp_mcp_codeassist_v1_aistudio';

let cachedCampusPlaces: DiscoveredCampusPlace[] | null = null;
let cachedCampusAnchor: { lat: number; lng: number } | null = null;
let cachedRootPlaceId: string | null = null;

type ZoneGroupFilter =
  | 'All'
  | 'Academic & Admin'
  | 'Library & Auditoriums'
  | 'Hostels & Dining'
  | 'Sports & Gates';

const ZONE_GROUPS: ZoneGroupFilter[] = [
  'All',
  'Academic & Admin',
  'Library & Auditoriums',
  'Hostels & Dining',
  'Sports & Gates',
];

interface DiscoveredCampusPlace {
  id: string;
  name: string;
  address: string;
  typeLabel: string;
  location: { lat: number; lng: number };
  googleMapsURI?: string;
  isPrimaryCampus?: boolean;
}

interface CampusMapViewProps {
  items: FoundItem[];
  initialZoneId?: string | null;
  onClaimItem: (item: FoundItem) => void;
}

function isQuotaError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err);
  return (
    msg.includes('RESOURCE_EXHAUSTED') ||
    msg.includes('OVER_QUERY_LIMIT') ||
    msg.includes('QuotaExceeded') ||
    msg.includes('429')
  );
}

interface CampusPlaceMarkerProps {
  place: DiscoveredCampusPlace;
  isSelected: boolean;
  onSelect: (placeId: string) => void;
  onClose: () => void;
}

const CampusPlaceMarker: React.FC<CampusPlaceMarkerProps> = ({
  place,
  isSelected,
  onSelect,
  onClose,
}) => {
  const [markerRef, marker] = useAdvancedMarkerRef();

  return (
    <>
      <AdvancedMarker
        ref={markerRef}
        position={place.location}
        title={place.name}
        onClick={() => onSelect(place.id)}
      >
        <Pin
          background={place.isPrimaryCampus ? '#5C2A2D' : isSelected ? '#C89D54' : '#263B32'}
          borderColor="#F3EAD8"
          glyphColor="#F3EAD8"
          scale={place.isPrimaryCampus ? 1.25 : isSelected ? 1.15 : 0.95}
        />
      </AdvancedMarker>

      {isSelected && marker && (
        <InfoWindow anchor={marker} maxWidth={280} onCloseClick={onClose}>
          <div className="p-1 text-[#16110E] space-y-1.5">
            <p className="text-[10px] font-bold uppercase tracking-wider text-[#5C2A2D]">
              {place.typeLabel || 'Campus Infrastructure'}
            </p>
            <h3 className="font-bold text-sm text-[#16110E] leading-snug">{place.name}</h3>
            {place.address && (
              <p className="text-xs text-[#3A2E28] leading-snug">{place.address}</p>
            )}
            {place.googleMapsURI && (
              <a
                href={place.googleMapsURI}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-xs font-semibold text-[#5C2A2D] hover:underline pt-0.5"
              >
                Open in Google Maps
                <ExternalLink className="w-3 h-3" />
              </a>
            )}
          </div>
        </InfoWindow>
      )}
    </>
  );
};

interface InnerCampusMapProps {
  items: FoundItem[];
  initialZoneId?: string | null;
  onClaimItem: (item: FoundItem) => void;
}

const InnerCampusMap: React.FC<InnerCampusMapProps> = ({
  items,
  initialZoneId,
  onClaimItem,
}) => {
  const map = useMap();
  const placesLib = useMapsLibrary('places');
  const coreLib = useMapsLibrary('core');
  const loadingStatus = useApiLoadingStatus();

  const [places, setPlaces] = useState<DiscoveredCampusPlace[]>([]);
  const [campusAnchor, setCampusAnchor] = useState<{ lat: number; lng: number } | null>(null);
  const [selectedPlaceId, setSelectedPlaceId] = useState<string | null>(null);
  const [activeZoneId, setActiveZoneId] = useState<string>(initialZoneId || 'royal-sage-hall');
  const [zoneGroup, setZoneGroup] = useState<ZoneGroupFilter>('All');
  const [searchInput, setSearchInput] = useState('');
  const [activeSearchQuery, setActiveSearchQuery] = useState('');
  const [loadingPlaces, setLoadingPlaces] = useState(false);
  const [mapError, setMapError] = useState<string | null>(null);

  const inFlightRef = useRef<{ key: string; promise: Promise<void> } | null>(null);
  const lastFetchedKeyRef = useRef<string | null>(null);
  const customSearchInFlightRef = useRef<string | null>(null);
  const mapTypeInitializedRef = useRef(false);

  useEffect(() => {
    if (map && !mapTypeInitializedRef.current) {
      mapTypeInitializedRef.current = true;
      map.setMapTypeId('hybrid');
    }
  }, [map]);

  useEffect(() => {
    if (initialZoneId) {
      setActiveZoneId(initialZoneId);
    }
  }, [initialZoneId]);

  useEffect(() => {
    if (
      loadingStatus === APILoadingStatus.AUTH_FAILURE ||
      loadingStatus === APILoadingStatus.FAILED
    ) {
      setMapError('Unable to load Google Maps right now. Please verify your network or API key.');
    }
  }, [loadingStatus]);

  // Load real SAGE University Bhopal campus & nearby infrastructure via Places API (New)
  const placesReadyKey = placesLib && coreLib ? 'ready' : 'waiting';
  useEffect(() => {
    if (!placesLib || !coreLib || !map) return;

    const requestKey = 'sage-university-bhopal-campus-init';
    if (lastFetchedKeyRef.current === requestKey) return;
    if (inFlightRef.current?.key === requestKey) return;

    if (cachedCampusPlaces && cachedCampusPlaces.length > 0 && cachedCampusAnchor) {
      setPlaces(cachedCampusPlaces);
      setCampusAnchor(cachedCampusAnchor);
      if (cachedRootPlaceId) {
        setSelectedPlaceId(cachedRootPlaceId);
      }
      const { LatLngBounds } = coreLib;
      const bounds = new LatLngBounds();
      for (const item of cachedCampusPlaces) {
        bounds.extend(item.location);
      }
      if (cachedCampusPlaces.length > 1) {
        map.fitBounds(bounds, 55);
      } else {
        map.panTo(cachedCampusAnchor);
        map.setZoom(17);
      }
      lastFetchedKeyRef.current = requestKey;
      return;
    }

    let cancelled = false;
    setLoadingPlaces(true);
    setMapError(null);

    const run = async () => {
      try {
        const { Place, SearchNearbyRankPreference } = placesLib;
        const { LatLngBounds } = coreLib;

        // 1. Resolve exact SAGE University Bhopal anchor location from Google Maps
        const anchorRes = await Place.searchByText({
          textQuery: 'SAGE University Bhopal, Sahara Bypass Road, Katara Hills, Bhopal',
          fields: [
            'id',
            'displayName',
            'location',
            'formattedAddress',
            'googleMapsURI',
            'primaryTypeDisplayName',
          ],
          maxResultCount: 1,
          language: 'en',
          region: 'IN',
          internalUsageAttributionIds: [ATTRIBUTION_ID],
        } as google.maps.places.SearchByTextRequest);

        if (cancelled) return;
        const rootPlace = anchorRes.places?.[0];
        const rootLoc = rootPlace?.location
          ? { lat: rootPlace.location.lat(), lng: rootPlace.location.lng() }
          : null;

        const mergedById: Record<string, DiscoveredCampusPlace> = {};
        if (rootPlace && rootLoc) {
          setCampusAnchor(rootLoc);
          mergedById[rootPlace.id] = {
            id: rootPlace.id,
            name: rootPlace.displayName || 'SAGE University Bhopal',
            address: rootPlace.formattedAddress || 'Sahara Bypass Road, Katara Hills, Bhopal',
            typeLabel: rootPlace.primaryTypeDisplayName || 'University Campus',
            location: rootLoc,
            googleMapsURI: rootPlace.googleMapsURI || undefined,
            isPrimaryCampus: true,
          };

          // 2. Discover surrounding campus buildings & infrastructure on Google Maps
          const [nearbyRes, infraTextRes] = await Promise.all([
            Place.searchNearby({
              fields: [
                'id',
                'displayName',
                'location',
                'formattedAddress',
                'googleMapsURI',
                'primaryTypeDisplayName',
              ],
              locationRestriction: {
                center: rootLoc,
                radius: 750,
              },
              maxResultCount: 20,
              rankPreference: SearchNearbyRankPreference.DISTANCE,
              language: 'en',
              region: 'IN',
              internalUsageAttributionIds: [ATTRIBUTION_ID],
            } as google.maps.places.SearchNearbyRequest),
            Place.searchByText({
              textQuery:
                'SAGE University Bhopal Royal SAGE Hall Library Hostel Canteen Academic Block',
              fields: [
                'id',
                'displayName',
                'location',
                'formattedAddress',
                'googleMapsURI',
                'primaryTypeDisplayName',
              ],
              locationBias: {
                center: rootLoc,
                radius: 1000,
              },
              maxResultCount: 15,
              language: 'en',
              region: 'IN',
              internalUsageAttributionIds: [ATTRIBUTION_ID],
            } as google.maps.places.SearchByTextRequest),
          ]);

          if (cancelled) return;

          const allReturned = [
            ...(infraTextRes.places ?? []),
            ...(nearbyRes.places ?? []),
          ];

          for (const p of allReturned) {
            if (!p.location || !p.id || mergedById[p.id]) continue;
            mergedById[p.id] = {
              id: p.id,
              name: p.displayName || 'Campus Facility',
              address: p.formattedAddress || '',
              typeLabel: p.primaryTypeDisplayName || 'Campus Infrastructure',
              location: { lat: p.location.lat(), lng: p.location.lng() },
              googleMapsURI: p.googleMapsURI || undefined,
            };
          }

          const placeList = Object.values(mergedById);
          cachedCampusPlaces = placeList;
          cachedCampusAnchor = rootLoc;
          cachedRootPlaceId = rootPlace.id;

          setPlaces(placeList);
          setSelectedPlaceId(rootPlace.id);

          const bounds = new LatLngBounds();
          for (const item of placeList) {
            bounds.extend(item.location);
          }
          if (placeList.length > 1) {
            map.fitBounds(bounds, 55);
          } else {
            map.panTo(rootLoc);
            map.setZoom(17);
          }
        }
        lastFetchedKeyRef.current = requestKey;
      } catch (err) {
        if (cancelled) return;
        lastFetchedKeyRef.current = requestKey;
        if (isQuotaError(err)) {
          window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
        }
        setMapError('Unable to fetch campus building pins right now. You can still browse zones below.');
      } finally {
        if (!cancelled) {
          setLoadingPlaces(false);
        }
        inFlightRef.current = null;
      }
    };

    const promise = run();
    inFlightRef.current = { key: requestKey, promise };

    return () => {
      cancelled = true;
    };
  }, [placesReadyKey, map, placesLib, coreLib]);

  const locateCampusBuilding = useCallback(
    async (query: string) => {
      if (!placesLib || !map || !query.trim()) return;
      const trimmed = query.trim();
      if (customSearchInFlightRef.current === trimmed) return;
      customSearchInFlightRef.current = trimmed;
      setLoadingPlaces(true);
      setMapError(null);

      try {
        const request: google.maps.places.SearchByTextRequest = {
          textQuery: trimmed,
          fields: [
            'id',
            'displayName',
            'location',
            'formattedAddress',
            'googleMapsURI',
            'primaryTypeDisplayName',
          ],
          maxResultCount: 5,
          language: 'en',
          region: 'IN',
          ...(campusAnchor
            ? { locationBias: { center: campusAnchor, radius: 1200 } }
            : {}),
          internalUsageAttributionIds: [ATTRIBUTION_ID],
        } as google.maps.places.SearchByTextRequest;

        const { places: found } = await placesLib.Place.searchByText(request);
        const first = found?.[0];
        if (first && first.location) {
          const loc = { lat: first.location.lat(), lng: first.location.lng() };
          const entry: DiscoveredCampusPlace = {
            id: first.id,
            name: first.displayName || trimmed,
            address: first.formattedAddress || '',
            typeLabel: first.primaryTypeDisplayName || 'Campus Location',
            location: loc,
            googleMapsURI: first.googleMapsURI || undefined,
          };

          setPlaces((prev) => {
            const exists = prev.some((p) => p.id === entry.id);
            return exists ? prev : [entry, ...prev];
          });
          setSelectedPlaceId(entry.id);
          map.panTo(loc);
          map.setZoom(18);
        }
      } catch (err) {
        if (isQuotaError(err)) {
          window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
        }
        setMapError('Could not locate that campus facility on Google Maps.');
      } finally {
        customSearchInFlightRef.current = null;
        setLoadingPlaces(false);
      }
    },
    [placesLib, map, campusAnchor]
  );

  const handleZoneClick = (zone: CampusInfrastructureZone) => {
    setActiveZoneId(zone.id);
    setActiveSearchQuery(zone.name);
    void locateCampusBuilding(zone.searchQuery);
  };

  const handleManualSearch = (e: React.FormEvent) => {
    e.preventDefault();
    if (!searchInput.trim()) return;
    setActiveSearchQuery(searchInput.trim());
    void locateCampusBuilding(`${searchInput.trim()} SAGE University Bhopal`);
  };

  const filteredZones = useMemo(() => {
    if (zoneGroup === 'All') return SAGE_CAMPUS_INFRASTRUCTURE;
    return SAGE_CAMPUS_INFRASTRUCTURE.filter((z) => z.group === zoneGroup);
  }, [zoneGroup]);

  const activeZone = useMemo(
    () =>
      SAGE_CAMPUS_INFRASTRUCTURE.find((z) => z.id === activeZoneId) ||
      SAGE_CAMPUS_INFRASTRUCTURE[0],
    [activeZoneId]
  );

  const itemsInActiveZone = useMemo(() => {
    const key = activeZone.id;
    const words = activeZone.name
      .toLowerCase()
      .replace(/[()&]/g, ' ')
      .split(/\s+/)
      .filter((w) => w.length >= 4 && !['sage', 'block', 'complex'].includes(w));

    return items.filter((item) => {
      if (item.campusZone && item.campusZone === key) return true;
      const loc = item.locationFound.toLowerCase();
      return words.some((w) => loc.includes(w));
    });
  }, [items, activeZone]);

  useEffect(() => {
    if (!initialZoneId) return;
    const zone = SAGE_CAMPUS_INFRASTRUCTURE.find((z) => z.id === initialZoneId);
    if (!zone) return;
    setActiveZoneId(zone.id);
    setActiveSearchQuery(zone.name);
    if (placesLib && map) {
      void locateCampusBuilding(zone.searchQuery);
    }
  }, [initialZoneId, placesLib, map, locateCampusBuilding]);

  return (
    <section
      id="sage-campus-map"
      aria-label="SAGE University Bhopal Campus Infrastructure Map"
      className="space-y-6 pt-6 border-t border-[#C89D54]/25"
    >
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-[#C89D54]/20 pb-5">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#C89D54] mb-1">
            Hedwig&apos;s Campus Location Map · SAGE University Bhopal
          </p>
          <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#F3EAD8]">
            Campus Buildings &amp; Infrastructure Map
          </h2>
          <p className="text-sm text-[#CBBBA0] mt-1">
            Explore campus buildings, academic blocks, Royal SAGE Hall, Central Library, hostels,
            and sports facilities synced with found items.
          </p>
        </div>

        <form onSubmit={handleManualSearch} className="flex items-center gap-2 w-full md:w-auto">
          <div className="relative flex-1 md:w-72">
            <Search className="w-4 h-4 text-[#C89D54] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Search building (e.g., Library, Hostel)..."
              className="w-full min-h-[42px] pl-9 pr-3 py-2 rounded-lg border border-[#C89D54]/30 bg-[#16110E] text-sm text-[#F3EAD8] placeholder:text-[#CBBBA0]/45 focus:outline-none focus:ring-2 focus:ring-[#C89D54]"
            />
          </div>
          <button
            type="submit"
            disabled={loadingPlaces}
            className="min-h-[42px] px-4 py-2 rounded-lg bg-[#C89D54] text-[#16110E] text-xs sm:text-sm font-semibold hover:bg-[#D7AE68] disabled:opacity-60 transition-colors whitespace-nowrap shrink-0"
          >
            Locate
          </button>
        </form>
      </div>

      {mapError && (
        <div className="p-3.5 rounded-lg bg-[#5C2A2D] border border-[#C89D54]/40 text-xs sm:text-sm text-[#F3EAD8] flex items-start gap-2.5">
          <AlertCircle className="w-4 h-4 text-[#C89D54] shrink-0 mt-0.5" />
          <span>{mapError}</span>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left/Top: Interactive Google Map (Hybrid Satellite + Map Toggle) */}
        <div className="lg:col-span-7 space-y-4">
          <div className="archival-panel rounded-xl overflow-hidden border border-[#C89D54]/40">
            <div className="px-4 py-2.5 bg-[#16110E] border-b border-[#C89D54]/20 flex flex-wrap items-center justify-between gap-2 text-xs text-[#CBBBA0]">
              <span className="inline-flex items-center gap-1.5 font-medium text-[#F3EAD8]">
                <Compass className="w-4 h-4 text-[#C89D54]" />
                {activeSearchQuery
                  ? `Focused: ${activeSearchQuery}`
                  : 'Sahara Bypass Road · Katara Hills, Bhopal'}
              </span>
              <span className="font-mono-tabular text-[#C89D54]">
                {loadingPlaces
                  ? 'Discovering campus buildings...'
                  : `${places.length} mapped pins`}
              </span>
            </div>

            <div className="w-full h-[420px] sm:h-[500px] bg-[#16110E]">
              <Map
                mapId="DEMO_MAP_ID"
                defaultCenter={{ lat: 23.18, lng: 77.52 }}
                defaultZoom={16}
                mapTypeControl={true}
                streetViewControl={true}
                fullscreenControl={true}
                gestureHandling="greedy"
                internalUsageAttributionIds={[ATTRIBUTION_ID]}
                style={{ width: '100%', height: '100%' }}
              >
                {places.map((place) => (
                  <CampusPlaceMarker
                    key={place.id}
                    place={place}
                    isSelected={selectedPlaceId === place.id}
                    onSelect={(id) => {
                      setSelectedPlaceId(id);
                      map?.panTo(place.location);
                    }}
                    onClose={() => setSelectedPlaceId(null)}
                  />
                ))}
              </Map>
            </div>
          </div>

          {/* Found Items Logged in Selected Campus Zone */}
          <div className="archival-panel rounded-xl p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#C89D54]/20">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wider text-[#C89D54]">
                  Selected Campus Building / Zone
                </p>
                <h2 className="font-display text-lg font-bold text-[#F3EAD8]">
                  {activeZone.name}
                </h2>
              </div>
              <span className="font-mono-tabular text-xs px-2.5 py-1 rounded bg-[#16110E] border border-[#C89D54]/30 text-[#C89D54]">
                {itemsInActiveZone.length}{' '}
                {itemsInActiveZone.length === 1 ? 'item logged' : 'items logged'}
              </span>
            </div>

            <p className="text-xs sm:text-sm text-[#CBBBA0] leading-relaxed">
              {activeZone.summary}
            </p>

            {itemsInActiveZone.length === 0 ? (
              <div className="p-4 rounded-lg bg-[#16110E] border border-[#C89D54]/20 text-xs text-[#CBBBA0]">
                No preloaded lost items are currently logged in this specific building. Select
                another campus zone on the right to inspect items found there.
              </div>
            ) : (
              <div className="space-y-2.5">
                {itemsInActiveZone.map((item) => (
                  <div
                    key={item.id}
                    className="p-3.5 rounded-lg bg-[#16110E] border border-[#C89D54]/25 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div className="min-w-0 space-y-0.5">
                      <div className="flex flex-wrap items-center gap-2 text-[11px] text-[#C89D54]">
                        <span>{item.category}</span>
                        <span>·</span>
                        <span>{item.color}</span>
                        <span>·</span>
                        <span>{item.status}</span>
                      </div>
                      <p className="font-display text-sm sm:text-base font-bold text-[#F3EAD8]">
                        {item.title}
                      </p>
                      <p className="text-xs text-[#CBBBA0] truncate">{item.locationFound}</p>
                    </div>
                    <button
                      type="button"
                      disabled={item.status === 'Returned'}
                      onClick={() => onClaimItem(item)}
                      className="min-h-[38px] inline-flex items-center justify-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[#C89D54] text-[#16110E] text-xs font-semibold hover:bg-[#D7AE68] disabled:opacity-40 transition-colors whitespace-nowrap shrink-0"
                    >
                      <KeyRound className="w-3.5 h-3.5" />
                      {item.status === 'Returned' ? 'Returned' : 'Claim Item'}
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Right: Campus Buildings & Infrastructure Directory */}
        <div className="lg:col-span-5 archival-panel rounded-xl p-5 space-y-4">
          <div className="pb-3 border-b border-[#C89D54]/20">
            <h2 className="font-display text-lg font-bold text-[#F3EAD8] flex items-center gap-2">
              <Building2 className="w-4 h-4 text-[#C89D54]" />
              Campus Buildings &amp; Facilities
            </h2>
            <p className="text-xs text-[#CBBBA0] mt-1">
              Tap any SAGE University Bhopal zone to focus the map and check items found there.
            </p>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {ZONE_GROUPS.map((grp) => (
              <button
                key={grp}
                type="button"
                onClick={() => setZoneGroup(grp)}
                className={`min-h-[34px] px-2.5 py-1 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
                  zoneGroup === grp
                    ? 'bg-[#C89D54] text-[#16110E] font-semibold'
                    : 'bg-[#16110E] text-[#CBBBA0] border border-[#C89D54]/20 hover:text-[#F3EAD8]'
                }`}
              >
                {grp}
              </button>
            ))}
          </div>

          <div className="space-y-2.5 max-h-[540px] overflow-y-auto pr-1">
            {filteredZones.map((zone) => {
              const count = items.filter((it) => it.campusZone === zone.id).length;
              const selected = activeZoneId === zone.id;
              return (
                <button
                  key={zone.id}
                  type="button"
                  onClick={() => handleZoneClick(zone)}
                  className={`w-full text-left p-3.5 rounded-lg border transition-colors ${
                    selected
                      ? 'bg-[#16110E] border-[#C89D54]'
                      : 'bg-[#16110E]/60 border-[#C89D54]/20 hover:border-[#C89D54]/55'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-start gap-2 min-w-0">
                      <MapPin className="w-4 h-4 text-[#C89D54] shrink-0 mt-0.5" />
                      <div className="min-w-0">
                        <p className="font-display text-sm font-bold text-[#F3EAD8]">
                          {zone.name}
                        </p>
                        <p className="text-[11px] text-[#C89D54] mt-0.5">{zone.group}</p>
                      </div>
                    </div>
                    {count > 0 && (
                      <span className="font-mono-tabular text-[11px] px-2 py-0.5 rounded bg-[#263B32] border border-[#C89D54]/35 text-[#F3EAD8] whitespace-nowrap shrink-0">
                        {count} found
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-[#CBBBA0] mt-2 leading-relaxed">{zone.summary}</p>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
};

export const CampusMapView: React.FC<CampusMapViewProps> = (props) => {
  if (!MAPS_API_KEY) {
    return (
      <div className="archival-panel rounded-xl p-8 text-center space-y-3">
        <MapPin className="w-7 h-7 text-[#C89D54] mx-auto" />
        <h2 className="font-display text-xl font-bold text-[#F3EAD8]">
          SAGE University Bhopal Campus Map
        </h2>
        <p className="text-sm text-[#CBBBA0] max-w-lg mx-auto">
          Google Maps Platform API key is not configured yet in this environment.
        </p>
      </div>
    );
  }

  return (
    <APIProvider apiKey={MAPS_API_KEY} language="en" region="IN">
      <InnerCampusMap {...props} />
    </APIProvider>
  );
};
