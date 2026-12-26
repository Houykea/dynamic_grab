import { useEffect, useRef, useState } from 'react'
import { View } from 'react-native'
import MapView, { Marker, Polyline } from 'react-native-maps'
import { Navigation2, User } from 'lucide-react-native'
import { Asset, type AssetName } from '@/components/asset'
import { toCoord, type LatLngTuple } from '@/data/geo'
import { Text } from '@/components/text'
import type { Station } from '@/demo/data/stations'
import { useT } from '@/lib/i18n'

export type MapProps = {
  driver: LatLngTuple
  /** Where this phone is, once the driver lets the app look */
  me: LatLngTuple | null
  passenger?: { pos: LatLngTuple; name: string } | null
  onPassengerTap: () => void
  route?: LatLngTuple[] | null
  dropoff?: LatLngTuple | null
  stations: Station[]
  onStationTap: (s: Station) => void
  recenter: number
  /** The driver moved the map by hand */
  onMoved: () => void
  bottomPad: number
}

const DOT = { width: 32, height: 32, borderRadius: 16, borderWidth: 3, borderColor: '#fff', alignItems: 'center', justifyContent: 'center' } as const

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

export function LiveMap({ driver, me, passenger, onPassengerTap, route, dropoff, stations, onStationTap, recenter, onMoved, bottomPad }: MapProps) {
  const map = useRef<MapView>(null)
  const start = useRef(driver)
  const { lang } = useT()

  useEffect(() => {
    if (recenter) map.current?.animateToRegion(region(me ?? driver, 0.03))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [recenter])

  // Fit the whole route above the bottom panel
  useEffect(() => {
    if (route && route.length > 1) {
      map.current?.fitToCoordinates(route.map(toCoord), { edgePadding: { top: 100, right: 60, bottom: 40, left: 60 }, animated: true })
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [route])

  return (
    <MapView ref={map} style={{ flex: 1 }} initialRegion={region(start.current, 0.05)} showsUserLocation={!!me} showsMyLocationButton={false} toolbarEnabled={false} mapPadding={{ top: 0, left: 0, right: 0, bottom: bottomPad }} onPanDrag={onMoved}>
      {route && <Polyline coordinates={route.map(toCoord)} strokeColor="#0B7A45" strokeWidth={5} />}
      <Marker coordinate={toCoord(driver)} anchor={{ x: 0.5, y: 0.5 }}>
        <View style={{ ...DOT, backgroundColor: '#0B7A45' }}>
          <Navigation2 size={15} color="#fff" fill="#fff" />
        </View>
      </Marker>
      {passenger && (
        // The middle of the blue dot, not of the bubble above it, sits on the place. key: Android draws the words once
        <Marker key={lang} coordinate={toCoord(passenger.pos)} anchor={{ x: 0.5, y: 0.78 }} onPress={onPassengerTap}>
          <View className="items-center">
            <View className="flex-row items-center rounded-full bg-ink" style={{ height: 32, paddingLeft: 11, paddingRight: 6, gap: 8 }}>
              <Text weight="semibold" style={{ color: '#fff', fontSize: 12, lineHeight: 18 }}>
                {passenger.name}
              </Text>
              <View className="rounded-full" style={{ backgroundColor: '#FFD42E', paddingHorizontal: 8 }}>
                <Text weight="bold" style={{ fontSize: 12, lineHeight: 20 }}>
                  Tap
                </Text>
              </View>
            </View>
            <View style={{ width: 0, height: 0, borderLeftWidth: 6, borderRightWidth: 6, borderTopWidth: 6, borderLeftColor: 'transparent', borderRightColor: 'transparent', borderTopColor: '#17261d', marginBottom: 4 }} />
            <View style={{ ...DOT, backgroundColor: '#2467E8' }}>
              <User size={15} color="#fff" fill="#fff" />
            </View>
          </View>
        </Marker>
      )}
      {dropoff && <Marker coordinate={toCoord(dropoff)} pinColor="red" />}
      {stations.map((s) => (
        <ArtMarker key={s.id} pos={s.pos} art={s.kind === 'charge' ? 'bolt' : 'wrench'} size={28} onPress={() => onStationTap(s)} />
      ))}
    </MapView>
  )
}
