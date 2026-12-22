import { Bell, ChartColumn, ChevronLeft, ChevronRight, FileText, House, Landmark, MapPin, RefreshCw, Settings, User } from 'lucide-react-native'

// Simple line icons for anything you operate. 3D art (components/asset) is for pictures.
const ICONS = { back: ChevronLeft, chevron: ChevronRight, bank: Landmark, bell: Bell, user: User, list: FileText, home: House, chart: ChartColumn, pin: MapPin, gear: Settings, refresh: RefreshCw }

export type IconName = keyof typeof ICONS

export function Icon({ name, size = 26, color = '#1C1C1C' }: { name: IconName; size?: number; color?: string }) {
  const C = ICONS[name]
  return <C size={size} color={color} />
}
