import { useEffect, useRef, useState } from 'react'
import { View } from 'react-native'
import MapView, { Marker } from 'react-native-maps'
import { Asset } from '@/components/asset'
import { toCoord, type LatLngTuple } from '@/data/geo'

export type MapProps = {
  /** Where the map starts */
  start: LatLngTuple
  /** Where the driver is, once they turn on location */
  me: LatLngTuple | null
  /** Goes up by one each time the driver taps Re-center */
  recenter: number
}

const region = (p: LatLngTuple, delta: number) => ({ ...toCoord(p), latitudeDelta: delta, longitudeDelta: delta })

export function LiveMap({ start, me, recenter }: MapProps) {
  const map = useRef<MapView>(null)
  // Android draws the pin again and again until the picture is there
  const [loading, setLoading] = useState(true)
  useEffect(() => {
    if (recenter && me) map.current?.animateToRegion(region(me, 0.02))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [recenter])
  return (
    <MapView ref={map} style={{ flex: 1 }} initialRegion={region(start, 0.05)} showsMyLocationButton={false} toolbarEnabled={false}>
      {me && (
        <Marker coordinate={toCoord(me)} anchor={{ x: 0.5, y: 0.5 }} tracksViewChanges={loading}>
          <View className="items-center justify-center rounded-full border-2 border-primary bg-white p-1">
            <Asset name="tuktuk" size={54} onLoad={() => setTimeout(() => setLoading(false), 300)} />
          </View>
        </Marker>
      )}
    </MapView>
  )
}
