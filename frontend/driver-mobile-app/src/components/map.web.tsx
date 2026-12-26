import 'leaflet/dist/leaflet.css'
import L from 'leaflet'
import { useEffect, useMemo, useState } from 'react'
import { View } from 'react-native'
import { AttributionControl, CircleMarker, MapContainer, Marker, Polyline, TileLayer, Tooltip, useMap } from 'react-leaflet'
import { assetUri, type AssetName } from '@/components/asset'
import type { LatLngTuple } from '@/data/geo'
import { useT } from '@/lib/i18n'
import type { MapProps } from './map'

// Web version of the live map: Leaflet with OpenStreetMap tiles (react-native-maps has no web support)

const PRIMARY = '#0B7A45'
const ZOOM = 14

/** Round white pin with our 3D art, matching ArtMarker on the phone. */
function artIcon(art: AssetName, size: number) {
  const box = size + 8
  return L.divIcon({
    className: '',
    iconSize: [box, box],
    iconAnchor: [box / 2, box / 2],
    html: `<div style="width:${box}px;height:${box}px;border-radius:50%;border:2px solid ${PRIMARY};background:#fff;display:flex;align-items:center;justify-content:center;box-sizing:border-box;box-shadow:0 1px 4px #0003"><img src="${assetUri(art)}" style="width:${size}px;height:${size}px;object-fit:contain" alt=""/></div>`,
  })
}

const DOT = 'width:32px;height:32px;border-radius:50%;border:3px solid #fff;box-sizing:border-box;box-shadow:0 1px 5px #0005;display:flex;align-items:center;justify-content:center;position:relative'
const pulse = (color: string) =>
  `<svg width="72" height="72" viewBox="0 0 72 72" style="position:absolute;left:50%;top:50%;margin:-36px 0 0 -36px;pointer-events:none"><circle cx="36" cy="36" r="16" fill="${color}"><animate attributeName="r" values="16;34" dur="2s" repeatCount="indefinite"/><animate attributeName="opacity" values="0.3;0" dur="2s" repeatCount="indefinite"/></circle></svg>`

/** The driver: a green dot with an arrow. */
const driverIcon = () =>
  L.divIcon({
    className: '',
    iconSize: [32, 32],
    iconAnchor: [16, 16],
    html: `${pulse(PRIMARY)}<div style="${DOT};background:${PRIMARY}"><svg width="14" height="14" viewBox="0 0 24 24" fill="#fff"><path d="M12 1 21 23 12 18 3 23Z"/></svg></div>`,
  })

/** The passenger: a blue dot, with who is asking in a bubble above it. */
const passengerIcon = (text: string, tap: string) =>
  L.divIcon({
    className: '',
    iconSize: [32, 32],
    iconAnchor: [16, 16],
    html: `<div style="position:absolute;bottom:42px;left:16px;transform:translateX(-50%);height:32px;padding:0 6px 0 11px;border-radius:16px;background:#17261d;color:#fff;display:flex;align-items:center;gap:8px;white-space:nowrap;font:600 12px Inter_600SemiBold,KantumruyPro_600SemiBold,sans-serif;box-shadow:0 2px 8px #0003">${text}<span style="background:#FFD42E;color:#17261d;border-radius:10px;padding:0 8px;line-height:20px;font-weight:700">${tap}</span><i style="position:absolute;left:50%;top:100%;margin-left:-6px;border:6px solid transparent;border-top-color:#17261d"></i></div>${pulse('#2467E8')}<div style="${DOT};background:#2467E8"><svg width="15" height="15" viewBox="0 0 24 24" fill="#fff"><circle cx="12" cy="7" r="5"/><path d="M3 21a9 7.5 0 0 1 18 0Z"/></svg></div>`,
  })

function dotIcon(color: string) {
  return L.divIcon({
    className: '',
    iconSize: [22, 22],
    iconAnchor: [11, 11],
    html: `<div style="width:22px;height:22px;border-radius:50%;background:${color};border:3px solid #fff;box-sizing:border-box;box-shadow:0 1px 4px #0005"></div>`,
  })
}

/** Camera control: recenter on the driver and fit the route above the bottom panel. */
function Camera({ driver, me, route, recenter, onMoved, bottomPad }: { driver: LatLngTuple; me: LatLngTuple | null; route?: LatLngTuple[] | null; recenter: number; onMoved: () => void; bottomPad: number }) {
  const map = useMap()
  // The place to center on so that `p` shows just under the middle of the map above the sheet, with room for the passenger's bubble
  const above = (p: LatLngTuple) => map.unproject(map.project(p, ZOOM).add([0, bottomPad / 2 - 22]), ZOOM)

  useEffect(() => {
    // The map mounts inside a flex view: measure again once layout has settled
    const t = setTimeout(() => {
      map.invalidateSize({ pan: false })
      map.setView(above(driver), ZOOM, { animate: false })
    }, 0)
    return () => clearTimeout(t)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [map])

  useEffect(() => {
    const box = map.getContainer()
    map.on('dragstart', onMoved)
    box.addEventListener('wheel', onMoved)
    return () => {
      map.off('dragstart', onMoved)
      box.removeEventListener('wheel', onMoved)
    }
  }, [map, onMoved])

  useEffect(() => {
    if (recenter) map.flyTo(above(me ?? driver), ZOOM, { duration: 0.6 })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [recenter])

  useEffect(() => {
    if (route && route.length > 1) {
      map.fitBounds(L.latLngBounds(route), { paddingTopLeft: [60, 100], paddingBottomRight: [60, bottomPad], animate: true })
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [route])

  return null
}

export function LiveMap({ driver, me, passenger, onPassengerTap, route, dropoff, stations, onStationTap, recenter, onMoved, bottomPad }: MapProps) {
  const [start] = useState(driver)
  const { t } = useT()
  const arrow = useMemo(driverIcon, [])
  const asking = passenger?.name ?? ''
  const tap = t('Tap')
  const bolt = useMemo(() => artIcon('bolt', 24), [])
  const wrench = useMemo(() => artIcon('wrench', 24), [])
  const blue = useMemo(() => passengerIcon(asking, tap), [asking, tap])
  const red = useMemo(() => dotIcon('#D6402F'), [])

  return (
    <View style={{ flex: 1 }}>
      <MapContainer center={start} zoom={ZOOM} zoomControl={false} attributionControl={false} style={{ flex: 1, height: '100%', width: '100%' }}>
        <AttributionControl position="topright" prefix={false} />
        <TileLayer
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
          maxZoom={19}
        />
        <Camera driver={driver} me={me} route={route} recenter={recenter} onMoved={onMoved} bottomPad={bottomPad} />
        {route && <Polyline positions={route} pathOptions={{ color: PRIMARY, weight: 5 }} />}
        {me && <CircleMarker center={me} radius={7} pathOptions={{ color: '#fff', weight: 3, fillColor: '#1C6FD6', fillOpacity: 1 }} />}
        <Marker position={driver} icon={arrow} />
        {passenger && <Marker position={passenger.pos} icon={blue} zIndexOffset={1000} eventHandlers={{ click: onPassengerTap }} />}
        {dropoff && <Marker position={dropoff} icon={red} />}
        {stations.map((s) => (
          <Marker key={s.id} position={s.pos} icon={s.kind === 'charge' ? bolt : wrench} eventHandlers={{ click: () => onStationTap(s) }}>
            <Tooltip direction="top" offset={[0, -14]}>{s.name}</Tooltip>
          </Marker>
        ))}
      </MapContainer>
    </View>
  )
}
