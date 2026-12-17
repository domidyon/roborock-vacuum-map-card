import { useEffect, useMemo, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import { Eraser, Lock, LockOpen, RotateCcw, ZoomIn, ZoomOut } from 'lucide-react';
import { TransformComponent, TransformWrapper, useControls } from 'react-zoom-pan-pinch';
import { clampMapZone, createRoomPath, configuredRoomMap, normalizeMapZone, parseCalibrationPoints, parseRooms, roomCenter } from '../map';
import { areaMissing } from '../health';
import { fitTransform, processMapImage, type MapImageResult } from '../map-image';
import { t } from '../i18n';
import type { FloorConfig, HomeAssistant, Language, MapZone, SelectionMode } from '../types';
import { HaIcon } from './HaIcon';

const MIN_ZONE_SIZE = 24;
type ZoneHandle = 'nw' | 'ne' | 'se' | 'sw';
type ZoneDrag = {
  pointerId: number;
  kind: 'create' | 'move' | 'resize';
  origin: { x: number; y: number };
  initial?: MapZone;
  handle?: ZoneHandle;
};

interface MapViewProps {
  hass: HomeAssistant;
  floor: FloorConfig;
  language?: Language;
  selected: Set<number>;
  launched: Set<number>;
  active?: boolean;
  connected?: boolean;
  disabled?: boolean;
  selectionMode: SelectionMode;
  zone?: MapZone;
  zoneLaunched?: boolean;
  /** Make the map image's own background transparent (map_transparent). */
  transparentBackground?: boolean;
  /** Zoom the map onto the house instead of showing the whole image (map_fit). */
  fitToHouse?: boolean;
  onToggle: (segmentId: number) => void;
  onZoneChange: (zone?: MapZone) => void;
}

function Controls({ locked, zoneMode, hasZone, disabled, clearZoneLabel, onToggleLock, onClearZone }: {
  locked: boolean;
  zoneMode: boolean;
  hasZone: boolean;
  disabled?: boolean;
  clearZoneLabel?: string;
  onToggleLock: () => void;
  onClearZone: () => void;
}) {
  const { zoomIn, zoomOut, resetTransform } = useControls();
  return (
    <div className="map-controls">
      {/* Zone mode has no lock: drawing owns one-finger and left-button drags, so zooming never gets in its way. */}
      <button type="button" aria-label="Zoom in" onClick={() => zoomIn()} disabled={locked && !zoneMode}><ZoomIn /></button>
      <button type="button" aria-label="Zoom out" onClick={() => zoomOut()} disabled={locked && !zoneMode}><ZoomOut /></button>
      <button type="button" aria-label="Reset zoom" onClick={() => resetTransform()}><RotateCcw /></button>
      {zoneMode ? (
        <button type="button" aria-label={clearZoneLabel} onClick={onClearZone} disabled={!hasZone || disabled}><Eraser /></button>
      ) : (
        <button type="button" aria-label={locked ? 'Unlock map' : 'Lock map'} onClick={onToggleLock}>
          {locked ? <Lock /> : <LockOpen />}
        </button>
      )}
    </div>
  );
}

function defaultZoneAt(point: { x: number; y: number }, width: number, height: number): MapZone {
  const size = Math.min(Math.min(width, height), Math.max(MIN_ZONE_SIZE, Math.min(width, height) * 0.22));
  return clampMapZone({
    x1: point.x - size / 2,
    y1: point.y - size / 2,
    x2: point.x + size / 2,
    y2: point.y + size / 2,
  }, width, height);
}

export function MapView({
  hass,
  floor,
  language,
  selected,
  launched,
  active,
  connected = true,
  disabled,
  selectionMode,
  zone,
  zoneLaunched,
  transparentBackground,
  fitToHouse,
  onToggle,
  onZoneChange,
}: MapViewProps) {
  const [locked, setLocked] = useState(true);
  const [dimensions, setDimensions] = useState({ width: 0, height: 0 });
  const [containerDimensions, setContainerDimensions] = useState({ width: 0, height: 0 });
  const [refreshTick, setRefreshTick] = useState(0);
  // The image URL that failed to load, and how often the user retried.
  const [failedUrl, setFailedUrl] = useState<string>();
  const [retries, setRetries] = useState(0);
  const shellRef = useRef<HTMLDivElement>(null);
  const dragRef = useRef<ZoneDrag | undefined>(undefined);
  // Touch pointers down on the zone overlay: a second finger turns the gesture into pinch zoom / pan.
  const touchesRef = useRef(new Set<number>());
  const overlayRef = useRef<SVGSVGElement | null>(null);
  const zoneRef = useRef(zone);
  const zoneMode = selectionMode === 'zone';
  const entity = hass.states[floor.map_entity];
  const rooms = useMemo(() => parseRooms(entity), [entity]);
  const calibration = useMemo(() => parseCalibrationPoints(entity), [entity]);
  const configured = useMemo(() => configuredRoomMap(floor), [floor]);
  const imagePath = typeof entity?.attributes.entity_picture === 'string' ? entity.attributes.entity_picture : undefined;
  const normalizedZone = zone ? normalizeMapZone(zone) : undefined;

  useEffect(() => {
    zoneRef.current = zone;
  }, [zone]);

  // In Zone mode a one-finger touch or a plain left-button drag draws, moves or resizes the zone, so the
  // zoom library must not see it (it listens on the wrapper and the window, outside the overlay). Two
  // fingers, the middle button and Shift + drag still reach it and pinch-zoom or pan the map.
  const overlayReady = dimensions.width > 0 && dimensions.height > 0;
  useEffect(() => {
    const overlay = overlayRef.current;
    if (!overlay || !zoneMode) return;
    const onTouchStart = (event: TouchEvent) => { if (event.touches.length === 1) event.stopPropagation(); };
    const onMouseDown = (event: MouseEvent) => { if (event.button === 0 && !event.shiftKey) event.stopPropagation(); };
    overlay.addEventListener('touchstart', onTouchStart);
    overlay.addEventListener('mousedown', onMouseDown);
    return () => {
      overlay.removeEventListener('touchstart', onTouchStart);
      overlay.removeEventListener('mousedown', onMouseDown);
    };
  }, [zoneMode, overlayReady]);

  // Without fresh hass the token in the map URL expires. Polling it would make
  // Home Assistant count failed logins while the image entity is reloading.
  const shouldPoll = Boolean(active) && connected && hass.connected !== false;

  useEffect(() => {
    if (!shouldPoll) return;
    const id = setInterval(() => setRefreshTick((n) => n + 1), 5000);
    return () => clearInterval(id);
  }, [shouldPoll]);

  useEffect(() => {
    if (!active) return;
    return () => setRefreshTick(0);
  }, [active]);

  useEffect(() => {
    const shell = shellRef.current;
    if (!shell) return;
    const observer = new ResizeObserver(([entry]) => {
      setContainerDimensions({ width: entry.contentRect.width, height: entry.contentRect.height });
    });
    observer.observe(shell);
    return () => observer.disconnect();
  }, []);

  const mapUrl = (refresh: boolean) => {
    if (!imagePath) return undefined;
    const base = hass.hassUrl(imagePath);
    if (base.startsWith('data:')) return base;
    const sep = base.includes('?') ? '&' : '?';
    const version = entity?.last_updated ?? entity?.state ?? '';
    return `${base}${sep}v=${encodeURIComponent(version)}${refresh && active ? `&r=${refreshTick}` : ''}${retries ? `&retry=${retries}` : ''}`;
  };
  const imageUrl = mapUrl(true);

  // Optional touch-ups (transparent background, fit to the house), worked out from the map image.
  // A result belongs to one map entity, so another floor's result is never shown. The transparent image
  // follows every refresh (an unchanged image is skipped by its fingerprint); fit only measures the house
  // again when the map itself changes, so it adds no download to each refresh.
  const mapEntity = floor.map_entity;
  const [processed, setProcessed] = useState<MapImageResult & { entity: string; transparent: boolean }>();
  const processedRef = useRef<typeof processed>(undefined);
  const failuresRef = useRef(0);
  const processSource = transparentBackground ? imageUrl : fitToHouse ? mapUrl(false) : undefined;
  useEffect(() => {
    if (!processSource) return;
    let cancelled = false;
    const transparent = Boolean(transparentBackground);
    const isUnchanged = (signature: string) => {
      const previous = processedRef.current;
      return previous?.entity === mapEntity && previous.transparent === transparent && previous.signature === signature;
    };
    void processMapImage(processSource, { transparent, isUnchanged }).then((result) => {
      if (cancelled) { if (result.url) URL.revokeObjectURL(result.url); return; }
      if (result.unchanged) { failuresRef.current = 0; return; }
      const previous = processedRef.current;
      // Ride out one failed refresh on the last good image; a second one falls back to the original
      // image, so its normal error and retry handling takes over.
      if (result.failed && previous?.entity === mapEntity && !previous.failed && failuresRef.current++ < 1) return;
      if (!result.failed) failuresRef.current = 0;
      if (previous?.url && previous.url !== result.url) URL.revokeObjectURL(previous.url);
      const next = { ...result, entity: mapEntity, transparent };
      processedRef.current = next;
      setProcessed(next);
    });
    return () => { cancelled = true; };
  }, [processSource, transparentBackground, mapEntity]);
  // The object URL in use is let go when the map goes away (each new one replaces the last above).
  useEffect(() => () => { if (processedRef.current?.url) URL.revokeObjectURL(processedRef.current.url); }, []);
  const current = processed?.entity === mapEntity ? processed : undefined;
  // Until this map's transparent version is ready, the original (with its solid background) stays hidden.
  const pendingTransparent = Boolean(transparentBackground) && !current;

  let error: string | undefined;
  if (!entity || entity.state === 'unavailable') error = t(language, 'mapMissing');
  else if (!imagePath) error = t(language, 'imageMissing');
  else if (calibration.length < 3) error = t(language, 'calibrationMissing');
  else if (selectionMode === 'rooms' && rooms.length === 0) error = t(language, 'roomsMissing');

  if (error) {
    return <div className="map-error" role="alert">{error}</div>;
  }
  if (failedUrl === imageUrl) {
    return (
      <div className="map-error" role="alert">
        {t(language, 'mapLoadFailed')}
        <button type="button" className="secondary" onClick={() => { setRetries(retries + 1); setFailedUrl(undefined); }}>{t(language, 'retry')}</button>
      </div>
    );
  }

  const layout = (() => {
    if (!dimensions.width || !dimensions.height || !containerDimensions.width || !containerDimensions.height) return undefined;
    const scale = Math.min(containerDimensions.width / dimensions.width, containerDimensions.height / dimensions.height);
    const width = dimensions.width * scale, height = dimensions.height * scale;
    // Keep the top of the map free for the zoom and lock buttons (they sit over the top of the map area).
    const reserveTop = Math.max(0, 56 - (containerDimensions.height - height) / 2);
    const fit = fitToHouse && current?.box ? fitTransform(current.box, width, height, reserveTop) : undefined;
    return { width, height, fit };
  })();
  // Fit already zooms in; pinch zoom is capped so the two together stay within 4×.
  const fitScale = layout?.fit?.scale ?? 1;

  return (
    <div className={`map-shell ${selectionMode === 'zone' ? 'zone-mode' : ''} ${transparentBackground ? 'transparent' : ''}`} ref={shellRef}>
      <TransformWrapper
        initialScale={1}
        minScale={0.75}
        maxScale={Math.max(1, 4 / fitScale)}
        centerOnInit
        // Zone mode: Ctrl + wheel and trackpad pinch zoom, but a plain wheel still scrolls the dashboard.
        wheel={{ disabled: locked && !zoneMode, wheelDisabled: zoneMode, step: 0.08 }}
        pinch={{ disabled: locked && !zoneMode }}
        panning={{ disabled: locked && !zoneMode, excluded: ['room-hitbox'] }}
        doubleClick={{ disabled: true }}
      >
        <Controls
          locked={locked}
          zoneMode={zoneMode}
          hasZone={Boolean(zone)}
          disabled={disabled}
          clearZoneLabel={t(language, 'clearZone')}
          onToggleLock={() => setLocked((value) => !value)}
          onClearZone={() => onZoneChange(undefined)}
        />
        <TransformComponent wrapperClass="map-transform" contentClass="map-content">
          <div
            className={`map-image-wrap ${fitToHouse ? 'fitted' : ''}`}
            style={layout && {
              width: layout.width,
              height: layout.height,
              ...(layout.fit && { transform: layout.fit.transform, transformOrigin: layout.fit.transformOrigin }),
            }}
          >
            <img
              src={(transparentBackground && current?.url) || imageUrl}
              className={pendingTransparent ? 'pending' : undefined}
              alt={`${floor.name} vacuum map`}
              draggable={false}
              onLoad={(event) => setDimensions({ width: event.currentTarget.naturalWidth, height: event.currentTarget.naturalHeight })}
              onError={(event) => { if (event.currentTarget.getAttribute('src') === imageUrl) setFailedUrl(imageUrl); }}
            />
            {!dimensions.width && <div className="map-loading" role="status">{t(language, 'mapLoading')}</div>}
            {overlayReady && <svg
              ref={overlayRef}
              className={`room-overlay ${selectionMode === 'zone' ? 'drawing-zone' : ''}`}
              viewBox={`0 0 ${dimensions.width} ${dimensions.height}`}
              preserveAspectRatio="xMidYMid meet"
              aria-label={selectionMode === 'zone' ? `${floor.name} zone map` : `${floor.name} rooms`}
              onPointerDown={(event: ReactPointerEvent<SVGSVGElement>) => {
                if (selectionMode !== 'zone' || disabled) return;
                if (event.pointerType === 'touch') {
                  touchesRef.current.add(event.pointerId);
                  if (touchesRef.current.size > 1) {
                    // A second finger: this is a pinch, so undo what the first finger started.
                    const drag = dragRef.current;
                    if (drag) {
                      dragRef.current = undefined;
                      event.currentTarget.releasePointerCapture?.(drag.pointerId);
                      zoneRef.current = drag.initial;
                      onZoneChange(drag.initial);
                    }
                    return;
                  }
                }
                // Middle button and Shift + drag pan the map instead.
                if (event.pointerType === 'mouse' && (event.button !== 0 || event.shiftKey)) return;
                const rect = event.currentTarget.getBoundingClientRect();
                if (!rect.width || !rect.height) return;
                const point = {
                  x: Math.min(dimensions.width, Math.max(0, ((event.clientX - rect.left) / rect.width) * dimensions.width)),
                  y: Math.min(dimensions.height, Math.max(0, ((event.clientY - rect.top) / rect.height) * dimensions.height)),
                };
                const target = event.target as SVGElement;
                const handle = target.dataset.zoneHandle as ZoneHandle | undefined;
                const kind = handle ? 'resize' : target.dataset.zoneMove === 'true' && zone ? 'move' : 'create';
                dragRef.current = { pointerId: event.pointerId, kind, origin: point, initial: zone, handle };
                event.currentTarget.setPointerCapture?.(event.pointerId);
                if (kind === 'create') {
                  const next = { x1: point.x, y1: point.y, x2: point.x, y2: point.y };
                  zoneRef.current = next;
                  onZoneChange(next);
                }
                event.preventDefault();
              }}
              onPointerMove={(event: ReactPointerEvent<SVGSVGElement>) => {
                const drag = dragRef.current;
                if (!drag || drag.pointerId !== event.pointerId || disabled) return;
                const rect = event.currentTarget.getBoundingClientRect();
                if (!rect.width || !rect.height) return;
                const point = {
                  x: Math.min(dimensions.width, Math.max(0, ((event.clientX - rect.left) / rect.width) * dimensions.width)),
                  y: Math.min(dimensions.height, Math.max(0, ((event.clientY - rect.top) / rect.height) * dimensions.height)),
                };
                let next: MapZone;
                if (drag.kind === 'create') {
                  next = normalizeMapZone({ x1: drag.origin.x, y1: drag.origin.y, x2: point.x, y2: point.y });
                } else if (drag.kind === 'move' && drag.initial) {
                  const dx = point.x - drag.origin.x;
                  const dy = point.y - drag.origin.y;
                  next = clampMapZone({
                    x1: drag.initial.x1 + dx,
                    y1: drag.initial.y1 + dy,
                    x2: drag.initial.x2 + dx,
                    y2: drag.initial.y2 + dy,
                  }, dimensions.width, dimensions.height);
                } else if (drag.initial && drag.handle) {
                  next = { ...drag.initial };
                  if (drag.handle.includes('w')) next.x1 = point.x;
                  if (drag.handle.includes('e')) next.x2 = point.x;
                  if (drag.handle.includes('n')) next.y1 = point.y;
                  if (drag.handle.includes('s')) next.y2 = point.y;
                  next = clampMapZone(next, dimensions.width, dimensions.height);
                } else return;
                zoneRef.current = next;
                onZoneChange(next);
                event.preventDefault();
              }}
              onPointerUp={(event: ReactPointerEvent<SVGSVGElement>) => {
                touchesRef.current.delete(event.pointerId);
                const drag = dragRef.current;
                if (!drag || drag.pointerId !== event.pointerId) return;
                const current = zoneRef.current && normalizeMapZone(zoneRef.current);
                if (drag.kind === 'create' && current && (
                  current.x2 - current.x1 < MIN_ZONE_SIZE || current.y2 - current.y1 < MIN_ZONE_SIZE
                )) {
                  const next = defaultZoneAt(drag.origin, dimensions.width, dimensions.height);
                  zoneRef.current = next;
                  onZoneChange(next);
                }
                dragRef.current = undefined;
                event.currentTarget.releasePointerCapture?.(event.pointerId);
                event.preventDefault();
              }}
              onPointerCancel={(event: ReactPointerEvent<SVGSVGElement>) => {
                touchesRef.current.delete(event.pointerId);
                if (dragRef.current?.pointerId !== event.pointerId) return;
                dragRef.current = undefined;
                event.currentTarget.releasePointerCapture?.(event.pointerId);
              }}
            >
              {rooms.filter((room) => !configured.get(room.segment_id)?.hidden).map((room) => {
                const config = configured.get(room.segment_id);
                const missingArea = config ? areaMissing(hass, config) : false;
                const mapped = Boolean(config?.area_id) && !missingArea;
                const reason = missingArea ? t(language, 'roomAreaMissing') : t(language, 'roomUnmapped');
                const isSelected = selected.has(room.segment_id);
                const isLaunched = launched.has(room.segment_id);
                const center = roomCenter(room, calibration);
                const label = config?.name || room.source_name;
                const roomDisabled = disabled || selectionMode === 'zone' || !mapped;
                return (
                  <g key={room.segment_id} className={`room ${isSelected ? 'selected' : ''} ${isLaunched ? 'launched' : ''} ${!mapped ? 'unmapped' : ''}`}>
                    <path
                      className="room-hitbox"
                      d={createRoomPath(room, calibration)}
                      role="button"
                      tabIndex={roomDisabled ? -1 : 0}
                      aria-label={`${label}${!mapped ? ` — ${reason}` : ''}`}
                      aria-pressed={isSelected}
                      aria-disabled={roomDisabled}
                      onClick={() => !roomDisabled && onToggle(room.segment_id)}
                      onKeyDown={(event) => {
                        if (!roomDisabled && (event.key === 'Enter' || event.key === ' ')) {
                          event.preventDefault();
                          onToggle(room.segment_id);
                        }
                      }}
                    >
                      <title>{!mapped ? `${label}: ${reason}` : label}</title>
                    </path>
                    <g className="room-label" transform={`translate(${center.x} ${center.y})`} pointerEvents="none">
                      <circle r="23" />
                      <foreignObject x="-11" y="-11" width="22" height="22">
                        <HaIcon icon={config?.icon || 'mdi:floor-plan'} />
                      </foreignObject>
                      <text y="39" textAnchor="middle">{label}</text>
                    </g>
                  </g>
                );
              })}
              {selectionMode === 'zone' && normalizedZone && (
                <g className={`zone-selection ${zoneLaunched ? 'launched' : ''}`}>
                  <rect
                    className="zone-rectangle"
                    data-zone-move="true"
                    x={normalizedZone.x1}
                    y={normalizedZone.y1}
                    width={normalizedZone.x2 - normalizedZone.x1}
                    height={normalizedZone.y2 - normalizedZone.y1}
                    role="img"
                    aria-label={t(language, 'selectedZone')}
                  />
                  {([
                    ['nw', normalizedZone.x1, normalizedZone.y1],
                    ['ne', normalizedZone.x2, normalizedZone.y1],
                    ['se', normalizedZone.x2, normalizedZone.y2],
                    ['sw', normalizedZone.x1, normalizedZone.y2],
                  ] as Array<[ZoneHandle, number, number]>).map(([handle, cx, cy]) => (
                    <circle
                      className="zone-handle"
                      data-zone-handle={handle}
                      key={handle}
                      cx={cx}
                      cy={cy}
                      r="12"
                      aria-label={`${t(language, 'resizeZone')} ${handle}`}
                    />
                  ))}
                </g>
              )}
            </svg>}
          </div>
        </TransformComponent>
      </TransformWrapper>
    </div>
  );
}
