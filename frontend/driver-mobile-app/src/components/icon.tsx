import {
  ArrowRight, ArrowUpRight, CircleAlert, BatteryCharging, Bell, Camera, Check, Calendar, CarFront, ChartNoAxesColumn, ChevronDown, ChevronLeft, ChevronRight, ChevronUp, CircleHelp, FileText, Gift, History, House, Landmark, Lightbulb, Link2, List, MapPin,
  MessageSquare, Phone, Plug, Plus, Power, RefreshCw, ScanLine, Settings, Share2, Shield, Sparkles, User, Wallet, Wrench, Zap,
} from 'lucide-react-native'
import { Asset } from '@/components/asset'

// Simple line icons for anything you operate. 3D art (components/asset) is for pictures.
const ICONS = {
  alert: CircleAlert, send: ArrowRight,
  back: ChevronLeft, check: Check, chevron: ChevronRight, down: ChevronDown, up: ChevronUp, bank: Landmark, bell: Bell, user: User, list: FileText, home: House, chart: ChartNoAxesColumn, pin: MapPin, gear: Settings, refresh: RefreshCw,
  bolt: Zap, bulb: Lightbulb, camera: Camera, calendar: Calendar, car: CarFront, chat: MessageSquare, gift: Gift, help: CircleHelp, history: History, link: Link2, out: ArrowUpRight, phone: Phone, plus: Plus, power: Power,
  battery: BatteryCharging, plug: Plug, scan: ScanLine, share: Share2, shield: Shield, slots: List, sparkle: Sparkles, wallet: Wallet, wrench: Wrench,
}

export type IconName = keyof typeof ICONS | 'tuktuk'

export function Icon({ name, size = 26, color = '#17261d' }: { name: IconName; size?: number; color?: string }) {
  // There is no line icon for a tuk-tuk, so our vehicle stays a picture
  if (name === 'tuktuk') return <Asset name="tuktuk" size={Math.round(size * 1.4)} />
  const C = ICONS[name]
  return <C size={size} color={color} />
}
