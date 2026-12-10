import * as Location from 'expo-location'
import { useEffect, useRef, useState } from 'react'
import { View } from 'react-native'
import MapView, { Marker, Polyline } from 'react-native-maps'
import { Asset, type AssetName } from '@/components/asset'
import { toCoord, type LatLngTuple } from '@/data/geo'
import type { Station } from '@/data/stations'

export type MapProps = {
  driver: LatLngTuple
  passenger?: { pos: LatLngTuple; name: string } | null
  onPassengerTap: () => void
  route?: LatLngTuple[] | null
  dropoff?: LatLngTuple | null
  stations: Station[]
  onStationTap: (s: Station) => void
  recenter: number
  bottomPad: number
}

/** Pin drawn from our art. Android needs view tracking until the image has loaded. */
function ArtMarker({ pos, art, size, onPress }: { pos: LatLngTuple; art: AssetName; size: number; onPress?: () => void }) {
  const [loading, setLoading] = useState(true)
  return (
    <Marker coordinate={toCoord(pos)} anchor={{ x: 0.5, y: 0.5 }} tracksViewChanges={loading} onPress={onPress}>
      <View className="items-center justify-center rounded-full border-2 border-primary bg-white p-1">
        <Asset name={art} size={size} onLoad={() => setTimeout(() => setLoading(false), 300)} />
      </View>
    </Marker>
  )
}

const region = (p: LatLngTuple, delta: number) => ({ ...toCoord(p), latitudeDelta: delta, longitudeDelta: delta })

export function LiveMap({ driver, passenger, onPassengerTap, route, dropoff, stations, onStationTap, recenter, bottomPad }: MapProps) {
  const map = useRef<MapView>(null)
  const [located, setLocated] = useState(false)
  const start = useRef(driver)

  useEffect(() => {
    Location.requestForegroundPermissionsAsync().then((p) => setLocated(p.granted))
  }, [])

  useEffect(() => {
    if (recenter) map.current?.animateToRegion(region(driver, 0.03))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [recenter])

  // Fit the whole route above the bottom panel
  useEffect(() => {
    if (route && route.length > 1) {
      map.current?.fitToCoordinates(route.map(toCoord), { edgePadding: { top: 100, right: 60, bottom: bottomPad, left: 60 }, animated: true })
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [route])

  return (
    <MapView ref={map} style={{ flex: 1 }} initialRegion={region(start.current, 0.05)} showsUserLocation={located} showsMyLocationButton={false} toolbarEnabled={false}>
      {route && <Polyline coordinates={route.map(toCoord)} strokeColor="#008F45" strokeWidth={5} />}
      <ArtMarker pos={driver} art="tuktuk" size={54} />
      {passenger && <Marker coordinate={toCoord(passenger.pos)} title={passenger.name} pinColor="blue" onPress={onPassengerTap} />}
      {dropoff && <Marker coordinate={toCoord(dropoff)} pinColor="red" />}
      {stations.map((s) => (
        <ArtMarker key={s.id} pos={s.pos} art={s.kind === 'charge' ? 'bolt' : 'wrench'} size={28} onPress={() => onStationTap(s)} />
      ))}
    </MapView>
  )
}
