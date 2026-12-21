import { Inter_400Regular, Inter_600SemiBold, Inter_700Bold } from '@expo-google-fonts/inter'
import { KantumruyPro_400Regular, KantumruyPro_600SemiBold, KantumruyPro_700Bold } from '@expo-google-fonts/kantumruy-pro'
import { useFonts } from 'expo-font'
import { Stack } from 'expo-router'
import { StatusBar } from 'expo-status-bar'
import { GestureHandlerRootView } from 'react-native-gesture-handler'
import { LangProvider } from '@/lib/i18n'
import { DriverProvider } from '@/lib/store'
import '../../global.css'

// Bottom-bar destinations switch without a slide animation
const TABS = ['index', 'earnings', 'smartloan', 'incentives', 'wallet', 'bookings', 'inbox', 'account']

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
          <StatusBar style="dark" />
          <Stack screenOptions={{ headerShown: false }}>
            {TABS.map((name) => (
              <Stack.Screen key={name} name={name} options={{ animation: 'none' }} />
            ))}
          </Stack>
        </DriverProvider>
      </LangProvider>
    </GestureHandlerRootView>
  )
}
