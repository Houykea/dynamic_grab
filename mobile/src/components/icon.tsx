import * as L from 'lucide-react-native'
import { Asset } from '@/components/asset'

// Simple line icons for anything you operate. 3D art (components/asset) is for pictures.
const ICONS = {
  back: L.ChevronLeft,
  chevron: L.ChevronRight,
  down: L.ChevronDown,
  help: L.CircleHelp,
  sparkle: L.Sparkles,
  refresh: L.RefreshCw,
  home: L.House,
  chart: L.ChartColumn,
  calendar: L.Calendar,
  chat: L.MessageSquare,
  user: L.User,
  wallet: L.Wallet,
  car: L.Car,
  pin: L.MapPin,
  bolt: L.Zap,
  dots: L.Ellipsis,
  power: L.Power,
  gear: L.Settings,
  bulb: L.Lightbulb,
  crown: L.Crown,
  people: L.Users,
  bank: L.Landmark,
  history: L.History,
  plus: L.Plus,
  out: L.ArrowUpRight,
  shield: L.Shield,
  search: L.Search,
  list: L.List,
  phone: L.Phone,
  wrench: L.Wrench,
  truck: L.Truck,
  share: L.Share2,
  close: L.X,
  scan: L.ScanLine,
  gift: L.Gift,
  lock: L.Lock,
  link: L.Link2,
}

export type IconName = keyof typeof ICONS | 'tuktuk'

export function Icon({ name, size = 26, color = '#1C1C1C' }: { name: IconName; size?: number; color?: string }) {
  // There is no line icon for a tuk-tuk, so our vehicle stays a picture
  if (name === 'tuktuk') return <Asset name="tuktuk" size={Math.round(size * 1.4)} />
  const C = ICONS[name]
  return <C size={size} color={color} />
}
