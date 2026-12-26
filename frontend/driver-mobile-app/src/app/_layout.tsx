import { Inter_400Regular } from '@expo-google-fonts/inter/400Regular'
import { Inter_600SemiBold } from '@expo-google-fonts/inter/600SemiBold'
import { Inter_700Bold } from '@expo-google-fonts/inter/700Bold'
import { KantumruyPro_400Regular } from '@expo-google-fonts/kantumruy-pro/400Regular'
import { KantumruyPro_600SemiBold } from '@expo-google-fonts/kantumruy-pro/600SemiBold'
import { KantumruyPro_700Bold } from '@expo-google-fonts/kantumruy-pro/700Bold'
import { useFonts } from 'expo-font'
import { Stack } from 'expo-router'
import { useEffect } from 'react'
import { GestureHandlerRootView } from 'react-native-gesture-handler'
import { AgentBubble } from '@/components/agent-bubble'
import { Shell } from '@/components/device-frame'
import { track } from '@/lib/events'
import { LangProvider } from '@/lib/i18n'
import { DemoProvider } from '@/demo/store'
import { DriverProvider, useDriver } from '@/lib/store'
import { Loading } from '@/screens/auth'
import { Register } from '@/screens/register'
import '../../global.css'

/** The pages are only for a driver who is signed in. The loan pages also wait for Grab's check: see CheckedOnly. */
function Pages() {
  const { view } = useDriver()
  const signedIn = !!view
  useEffect(() => {
    if (signedIn) track('home_reached')
  }, [signedIn])
  if (view === undefined) return <Loading />
  if (view === null) return <Register />
  return (
    <DemoProvider>
      <Stack screenOptions={{ headerShown: false }}>
        {/* Bottom-bar destinations switch without a slide */}
        {['index', 'earnings', 'bookings', 'inbox', 'incentives', 'wallet', 'account'].map((name) => (
          <Stack.Screen key={name} name={name} options={{ animation: 'none' }} />
        ))}
      </Stack>
      <AgentBubble />
    </DemoProvider>
  )
}

export default function Layout() {
  const [loaded] = useFonts({
    Inter_400Regular,
    Inter_600SemiBold,
    Inter_700Bold,
    KantumruyPro_400Regular,
    KantumruyPro_600SemiBold,
    KantumruyPro_700Bold,
  })
  if (!loaded) return null
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <LangProvider>
        <DriverProvider>
          {/* On a computer the app sits in a phone with the test panel beside it; see components/device-frame */}
          <Shell>
            <Pages />
          </Shell>
        </DriverProvider>
      </LangProvider>
    </GestureHandlerRootView>
  )
}
