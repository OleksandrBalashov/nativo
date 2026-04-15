import React from 'react';
import {
  Wrench, Droplet, Zap, Paintbrush, Package,
  Sparkles, Scissors, Languages, Monitor, Baby,
  Scale, Car, BookOpen, MapPin, Check,
  MessageCircle, FileText, Receipt, Truck,
  Star, Trophy, Briefcase, BarChart3, Target,
  Lightbulb, Search, Home, Smartphone, Euro,
  Heart, Flame, ThumbsUp, TrendingUp, Users,
  // Extended category icons
  Grid3X3, Hammer, HardHat, GlassWater, Palette,
  TreePine, Thermometer, Layers,
  Cog, BatteryCharging, CircleDot, CarFront, Droplets,
  Wand2, Hand, HeartPulse, Stethoscope, Brain,
  Mic, Activity,
  Globe, Ruler, Music, ClipboardCheck,
  Calculator, FileSpreadsheet, Shield, Stamp,
  Laptop, Globe2, Camera, Video, Share2,
  Bike,
  Building2, Glasses, Shirt,
  PersonStanding, PawPrint,
  MicVocal, FileCheck, ClipboardList,
  PartyPopper, Headphones, Flower2, UtensilsCrossed,
  Plug, Key, Footprints,
} from 'lucide-react';

interface IconProps {
  className?: string;
  size?: number;
}

const defaultIconClass = 'text-primary';

export const RepairIcon = ({ className = defaultIconClass, size = 20 }: IconProps) => (
  <Wrench size={size} className={className} />
);

export const PlumberIcon = ({ className = defaultIconClass, size = 20 }: IconProps) => (
  <Droplet size={size} className={className} />
);

export const ElectricianIcon = ({ className = defaultIconClass, size = 20 }: IconProps) => (
  <Zap size={size} className={className} />
);

export const PainterIcon = ({ className = defaultIconClass, size = 20 }: IconProps) => (
  <Paintbrush size={size} className={className} />
);

export const MovingIcon = ({ className = defaultIconClass, size = 20 }: IconProps) => (
  <Package size={size} className={className} />
);

export const CleaningIcon = ({ className = defaultIconClass, size = 20 }: IconProps) => (
  <Sparkles size={size} className={className} />
);

export const BeautyIcon = ({ className = defaultIconClass, size = 20 }: IconProps) => (
  <Scissors size={size} className={className} />
);

export const TranslationIcon = ({ className = defaultIconClass, size = 20 }: IconProps) => (
  <Languages size={size} className={className} />
);

export const ITIcon = ({ className = defaultIconClass, size = 20 }: IconProps) => (
  <Monitor size={size} className={className} />
);

export const ChildcareIcon = ({ className = defaultIconClass, size = 20 }: IconProps) => (
  <Baby size={size} className={className} />
);

export const LegalIcon = ({ className = defaultIconClass, size = 20 }: IconProps) => (
  <Scale size={size} className={className} />
);

export const AutoIcon = ({ className = defaultIconClass, size = 20 }: IconProps) => (
  <Car size={size} className={className} />
);

export const TutoringIcon = ({ className = defaultIconClass, size = 20 }: IconProps) => (
  <BookOpen size={size} className={className} />
);

// Common utility icons
export const LocationIcon = ({ className = defaultIconClass, size = 20 }: IconProps) => (
  <MapPin size={size} className={className} />
);

export const CheckIcon = ({ className = defaultIconClass, size = 20 }: IconProps) => (
  <Check size={size} className={className} />
);

export const MessageIcon = ({ className = defaultIconClass, size = 20 }: IconProps) => (
  <MessageCircle size={size} className={className} />
);

export const DocumentIcon = ({ className = defaultIconClass, size = 20 }: IconProps) => (
  <FileText size={size} className={className} />
);

export const InvoiceIcon = ({ className = defaultIconClass, size = 20 }: IconProps) => (
  <Receipt size={size} className={className} />
);

export const TruckIcon = ({ className = defaultIconClass, size = 20 }: IconProps) => (
  <Truck size={size} className={className} />
);

export const StarIcon = ({ className = defaultIconClass, size = 20 }: IconProps) => (
  <Star size={size} className={className} />
);

export const TrophyIcon = ({ className = defaultIconClass, size = 20 }: IconProps) => (
  <Trophy size={size} className={className} />
);

export const BriefcaseIcon = ({ className = defaultIconClass, size = 20 }: IconProps) => (
  <Briefcase size={size} className={className} />
);

export const ChartIcon = ({ className = defaultIconClass, size = 20 }: IconProps) => (
  <BarChart3 size={size} className={className} />
);

export const TargetIcon = ({ className = defaultIconClass, size = 20 }: IconProps) => (
  <Target size={size} className={className} />
);

export const LightbulbIcon = ({ className = defaultIconClass, size = 20 }: IconProps) => (
  <Lightbulb size={size} className={className} />
);

export const SearchIcon = ({ className = defaultIconClass, size = 20 }: IconProps) => (
  <Search size={size} className={className} />
);

export const HomeIcon = ({ className = defaultIconClass, size = 20 }: IconProps) => (
  <Home size={size} className={className} />
);

export const PhoneIcon = ({ className = defaultIconClass, size = 20 }: IconProps) => (
  <Smartphone size={size} className={className} />
);

export const CurrencyIcon = ({ className = defaultIconClass, size = 20 }: IconProps) => (
  <Euro size={size} className={className} />
);

export const SparklesIcon = ({ className = defaultIconClass, size = 20 }: IconProps) => (
  <Sparkles size={size} className={className} />
);

export const HeartIcon = ({ className = defaultIconClass, size = 20 }: IconProps) => (
  <Heart size={size} className={className} />
);

export const FireIcon = ({ className = defaultIconClass, size = 20 }: IconProps) => (
  <Flame size={size} className={className} />
);

export const ThumbsUpIcon = ({ className = defaultIconClass, size = 20 }: IconProps) => (
  <ThumbsUp size={size} className={className} />
);

export const TrendingUpIcon = ({ className = defaultIconClass, size = 20 }: IconProps) => (
  <TrendingUp size={size} className={className} />
);

export const UsersIcon = ({ className = defaultIconClass, size = 20 }: IconProps) => (
  <Users size={size} className={className} />
);

// Icon component that accepts category slug
interface CategoryIconProps {
  category: string;
  className?: string;
  size?: number;
}

// Slug → Lucide icon mapping for all 50+ categories
const categoryIconMap: Record<string, React.ComponentType<any>> = {
  // Parent groups
  'home-repair': Home,
  'auto-services': Car,
  'beauty-health': Scissors,
  'education': BookOpen,
  'legal-finance': Scale,
  'it-digital': Monitor,
  'moving-logistics': Package,
  'cleaning-services': Sparkles,
  'care-services': Baby,
  'translation-docs': Languages,
  'events': PartyPopper,
  'other-services': Wrench,

  // Home & Repair
  repair: Wrench,
  plumber: Droplet,
  electrician: Zap,
  painter: Paintbrush,
  tiler: Grid3X3,
  carpenter: Hammer,
  roofer: HardHat,
  glazier: GlassWater,
  'interior-design': Palette,
  landscaping: TreePine,
  'heating-hvac': Thermometer,
  flooring: Layers,

  // Auto
  auto: Car,
  'auto-mechanic': Cog,
  'auto-electric': BatteryCharging,
  'tire-service': CircleDot,
  'body-repair': CarFront,
  'car-wash': Droplets,
  'tow-service': Truck,

  // Beauty & Health
  beauty: Scissors,
  hairdresser: Scissors,
  cosmetologist: Wand2,
  manicure: Hand,
  massage: HeartPulse,
  dentist: Stethoscope,
  psychologist: Brain,
  'speech-therapist': Mic,
  physiotherapist: Activity,

  // Education
  tutoring: BookOpen,
  'language-tutor': Globe,
  'math-tutor': Ruler,
  'music-teacher': Music,
  'driving-school': Car,
  'exam-prep': ClipboardCheck,

  // Legal & Finance
  legal: Scale,
  'tax-advisor': Calculator,
  accountant: FileSpreadsheet,
  'insurance-agent': Shield,
  immigration: Stamp,

  // IT & Digital
  it: Monitor,
  'computer-repair': Laptop,
  'web-development': Globe2,
  'seo-marketing': TrendingUp,
  photographer: Camera,
  videographer: Video,
  smm: Share2,

  // Moving & Logistics
  moving: Package,
  cargo: Truck,
  courier: Bike,
  'homeland-delivery': Globe,

  // Cleaning
  cleaning: Sparkles,
  'office-cleaning': Building2,
  'window-cleaning': Glasses,
  'dry-cleaning': Shirt,

  // Care Services
  childcare: Baby,
  'elderly-care': PersonStanding,
  'home-helper': Home,
  'pet-care': PawPrint,

  // Translation & Documents
  translation: Languages,
  interpretation: MicVocal,
  'notarized-translation': FileCheck,
  'document-help': ClipboardList,

  // Events
  toastmaster: MicVocal,
  dj: Headphones,
  'event-decoration': Flower2,
  catering: UtensilsCrossed,

  // Other
  tailor: Scissors,
  'appliance-repair': Plug,
  'shoe-repair': Footprints,
  locksmith: Key,
  other: Lightbulb,
};

export const CategoryIcon = ({ category, className, size }: CategoryIconProps) => {
  const Icon = categoryIconMap[category] || Wrench;
  return <Icon className={className} size={size} />;
};
