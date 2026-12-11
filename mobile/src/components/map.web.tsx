import 'leaflet/dist/leaflet.css'
import L from 'leaflet'
import { useEffect, useMemo, useState } from 'react'
import { View } from 'react-native'
import { CircleMarker, MapContainer, Marker, Polyline, TileLayer, Tooltip, useMap } from 'react-leaflet'
import { assetUri, type AssetName } from '@/components/asset'
import type { LatLngTuple } from '@/data/geo'
import type { MapProps } from './map'

// Web version of the live map: Leaflet with OpenStreetMap tiles (react-native-maps has no web support)

const PRIMARY = '#008F45'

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

function dotIcon(color: string) {
  return L.divIcon({
    className: '',
    iconSize: [22, 22],
    iconAnchor: [11, 11],
    html: `<div style="width:22px;height:22px;border-radius:50%;background:${color};border:3px solid #fff;box-sizing:border-box;box-shadow:0 1px 4px #0005"></div>`,
  })
}

/** Camera control: recenter on the driver and fit the route above the bottom panel. */
function Camera({ driver, route, recenter, bottomPad }: { driver: LatLngTuple; route?: LatLngTuple[] | null; recenter: number; bottomPad: number }) {
  const map = useMap()

  useEffect(() => {
    // The map mounts inside a flex view: measure again once layout has settled
    const t = setTimeout(() => map.invalidateSize(), 0)
    return () => clearTimeout(t)
  }, [map])

  useEffect(() => {
    if (recenter) map.flyTo(driver, 15, { duration: 0.6 })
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

/** Browser location, shown like showsUserLocation on the phone. */
function useBrowserLocation() {
  const [me, setMe] = useState<LatLngTuple | null>(null)
  useEffect(() => {
    if (!('geolocation' in navigator)) return
    const id = navigator.geolocation.watchPosition(
      (p) => setMe([p.coords.latitude, p.coords.longitude]),
      () => setMe(null),
      { enableHighAccuracy: true, maximumAge: 30000 },
    )
    return () => navigator.geolocation.clearWatch(id)
  }, [])
  return me
}

export function LiveMap({ driver, passenger, onPassengerTap, route, dropoff, stations, onStationTap, recenter, bottomPad }: MapProps) {
  const [start] = useState(driver)
  const me = useBrowserLocation()
  const tuktuk = useMemo(() => artIcon('tuktuk', 46), [])
  const bolt = useMemo(() => artIcon('bolt', 24), [])
  const wrench = useMemo(() => artIcon('wrench', 24), [])
  const blue = useMemo(() => dotIcon('#1C6FD6'), [])
  const red = useMemo(() => dotIcon('#D6402F'), [])

  return (
    <View style={{ flex: 1 }}>
      <MapContainer center={start} zoom={14} zoomControl={false} attributionControl style={{ flex: 1, height: '100%', width: '100%' }}>
        <TileLayer
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
          maxZoom={19}
        />
        <Camera driver={driver} route={route} recenter={recenter} bottomPad={bottomPad} />
        {route && <Polyline positions={route} pathOptions={{ color: PRIMARY, weight: 5 }} />}
        {me && <CircleMarker center={me} radius={7} pathOptions={{ color: '#fff', weight: 3, fillColor: '#1C6FD6', fillOpacity: 1 }} />}
        <Marker position={driver} icon={tuktuk} />
        {passenger && (
          <Marker position={passenger.pos} icon={blue} eventHandlers={{ click: onPassengerTap }}>
            <Tooltip direction="top" offset={[0, -10]}>{passenger.name}</Tooltip>
          </Marker>
        )}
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
