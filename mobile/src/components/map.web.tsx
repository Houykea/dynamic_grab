import 'leaflet/dist/leaflet.css'
import L from 'leaflet'
import { useEffect, useMemo } from 'react'
import { View } from 'react-native'
import { MapContainer, Marker, TileLayer, useMap } from 'react-leaflet'
import { assetUri } from '@/components/asset'
import type { MapProps } from './map'

// The map in a browser: Leaflet with OpenStreetMap (react-native-maps is only for phones)

/** Round white pin with the tuk-tuk, the same as on the phone. */
const pin = () =>
  L.divIcon({
    className: '',
    iconSize: [54, 54],
    iconAnchor: [27, 27],
    html: `<div style="width:54px;height:54px;border-radius:50%;border:2px solid #008F45;background:#fff;display:flex;align-items:center;justify-content:center;box-sizing:border-box;box-shadow:0 1px 4px #0003"><img src="${assetUri('tuktuk')}" style="width:46px;height:46px;object-fit:contain" alt=""/></div>`,
  })

function Camera({ me, recenter }: Pick<MapProps, 'me' | 'recenter'>) {
  const map = useMap()
  useEffect(() => {
    // The map starts inside a page that is still finding its size: measure again after that
    const t = setTimeout(() => map.invalidateSize(), 0)
    return () => clearTimeout(t)
  }, [map])
  useEffect(() => {
    if (!recenter || !me) return
    // The sheet covers the lower half, so the driver goes in the middle of the upper half
    const at = map.project(me, 15).add([0, map.getSize().y / 4])
    map.flyTo(map.unproject(at, 15), 15, { duration: 0.6 })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [recenter])
  return null
}

export function LiveMap({ start, me, recenter }: MapProps) {
  const tuktuk = useMemo(pin, [])
  return (
    <View style={{ flex: 1 }}>
      <MapContainer center={start} zoom={14} zoomControl={false} style={{ flex: 1, height: '100%', width: '100%' }}>
        {/* OpenStreetMap needs to know which site asks; our pages send that to nobody else */}
        <TileLayer
          url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
          maxZoom={19}
          referrerPolicy="strict-origin-when-cross-origin"
        />
        <Camera me={me} recenter={recenter} />
        {me && <Marker position={me} icon={tuktuk} />}
      </MapContainer>
    </View>
  )
}
