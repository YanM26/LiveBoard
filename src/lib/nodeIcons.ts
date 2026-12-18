import type { LucideIcon } from 'lucide-react';
import {
  Activity,
  AlertCircle,
  Award,
  BarChart3,
  Bell,
  BookOpen,
  Briefcase,
  Bug,
  Calendar,
  CheckCircle2,
  Clock,
  Cloud,
  Code2,
  Compass,
  Cpu,
  CreditCard,
  Database,
  FileText,
  Flag,
  Folder,
  Globe,
  Heart,
  HelpCircle,
  Home,
  Key,
  Layers,
  Lightbulb,
  Lock,
  Mail,
  MapPin,
  MessageSquare,
  Rocket,
  Search,
  Settings,
  ShieldCheck,
  Sparkles,
  Star,
  Tag,
  Target,
  ThumbsUp,
  TrendingUp,
  Users,
  Wrench,
  Zap,
} from 'lucide-react';

export interface NodeIconOption {
  id: string;
  label: string;
  keywords: string;
  Icon: LucideIcon;
}

export const NODE_ICON_CATALOG: NodeIconOption[] = [
  { id: 'star', label: 'Star', keywords: 'highlight favorite priority star', Icon: Star },
  { id: 'check', label: 'Completed', keywords: 'done ok task check', Icon: CheckCircle2 },
  { id: 'idea', label: 'Idea', keywords: 'lightbulb insight brainstorm concept', Icon: Lightbulb },
  { id: 'flag', label: 'Milestone', keywords: 'flag goal marker objective', Icon: Flag },
  { id: 'alert', label: 'Alert', keywords: 'warning risk error attention', Icon: AlertCircle },
  { id: 'rocket', label: 'Launch', keywords: 'rocket deploy startup release', Icon: Rocket },
  { id: 'target', label: 'Objective', keywords: 'target focus goal aim', Icon: Target },
  { id: 'zap', label: 'Fast', keywords: 'bolt energy impact speed zap', Icon: Zap },
  { id: 'sparkles', label: 'Highlight', keywords: 'magic ai new shine sparkles', Icon: Sparkles },
  { id: 'trending-up', label: 'Growth', keywords: 'chart metrics up scale', Icon: TrendingUp },
  { id: 'bar-chart', label: 'Analytics', keywords: 'chart report data stats', Icon: BarChart3 },
  { id: 'activity', label: 'Health', keywords: 'pulse activity monitor status', Icon: Activity },
  { id: 'users', label: 'Team', keywords: 'people users squad group', Icon: Users },
  { id: 'message', label: 'Discussion', keywords: 'chat comment message thread', Icon: MessageSquare },
  { id: 'mail', label: 'Email', keywords: 'contact inbox newsletter mail', Icon: Mail },
  { id: 'bell', label: 'Notification', keywords: 'bell reminder alert', Icon: Bell },
  { id: 'calendar', label: 'Schedule', keywords: 'date deadline event calendar', Icon: Calendar },
  { id: 'clock', label: 'Timeline', keywords: 'clock time deadline schedule', Icon: Clock },
  { id: 'briefcase', label: 'Business', keywords: 'work company project enterprise', Icon: Briefcase },
  { id: 'credit-card', label: 'Finance', keywords: 'payment pricing billing card cost', Icon: CreditCard },
  { id: 'award', label: 'Achievement', keywords: 'prize quality badge award', Icon: Award },
  { id: 'thumbs-up', label: 'Approved', keywords: 'like positive approve vote', Icon: ThumbsUp },
  { id: 'heart', label: 'Favorite', keywords: 'heart love customer care', Icon: Heart },
  { id: 'code', label: 'Code', keywords: 'dev programming software api engineering', Icon: Code2 },
  { id: 'database', label: 'Database', keywords: 'sql data storage schema', Icon: Database },
  { id: 'cloud', label: 'Cloud', keywords: 'cloud server sync hosting', Icon: Cloud },
  { id: 'cpu', label: 'System', keywords: 'processor infra hardware compute', Icon: Cpu },
  { id: 'bug', label: 'Bug', keywords: 'error defect issue debug', Icon: Bug },
  { id: 'wrench', label: 'Fix', keywords: 'tool maintenance repair wrench', Icon: Wrench },
  { id: 'settings', label: 'Settings', keywords: 'gear options config setup', Icon: Settings },
  { id: 'lock', label: 'Private', keywords: 'lock security access permission', Icon: Lock },
  { id: 'key', label: 'Key', keywords: 'credential token auth secret', Icon: Key },
  { id: 'shield', label: 'Protected', keywords: 'shield security verified compliance', Icon: ShieldCheck },
  { id: 'globe', label: 'Web', keywords: 'world internet global website', Icon: Globe },
  { id: 'compass', label: 'Strategy', keywords: 'compass direction north roadmap', Icon: Compass },
  { id: 'map-pin', label: 'Location', keywords: 'pin map address place', Icon: MapPin },
  { id: 'layers', label: 'Layers', keywords: 'architecture structure stack', Icon: Layers },
  { id: 'folder', label: 'Folder', keywords: 'directory files collection', Icon: Folder },
  { id: 'file-text', label: 'Document', keywords: 'text spec note file', Icon: FileText },
  { id: 'book-open', label: 'Docs', keywords: 'book guide study manual', Icon: BookOpen },
  { id: 'search', label: 'Research', keywords: 'search discovery find', Icon: Search },
  { id: 'tag', label: 'Tag', keywords: 'category label tag', Icon: Tag },
  { id: 'help', label: 'Question', keywords: 'help faq question support', Icon: HelpCircle },
  { id: 'home', label: 'Home', keywords: 'home base root main', Icon: Home },
];

const ICON_MAP = new Map<string, NodeIconOption>(
  NODE_ICON_CATALOG.map((item) => [item.id, item])
);

export function getNodeIconOption(id: string | null | undefined): NodeIconOption | null {
  if (!id) return null;
  return ICON_MAP.get(id) || null;
}
