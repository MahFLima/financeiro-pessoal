"use client";

import {
  AlertTriangle,
  ArrowLeftRight,
  Baby,
  Banknote,
  Bell,
  Briefcase,
  Calendar,
  Car,
  ChartColumn,
  Check,
  ChevronRight,
  Circle,
  CircleAlert,
  CircleCheck,
  Coins,
  CreditCard,
  Download,
  Eye,
  EyeOff,
  Gamepad2,
  Gem,
  GraduationCap,
  House,
  Info,
  Landmark,
  Laptop,
  LoaderCircle,
  Lock,
  LogOut,
  Moon,
  Package,
  Pencil,
  PiggyBank,
  Plane,
  Plus,
  ReceiptText,
  ShoppingCart,
  Scale,
  Shield,
  Smartphone,
  Sparkles,
  Sun,
  Target,
  Trash2,
  TreePalm,
  TrendingDown,
  TrendingUp,
  Trophy,
  Upload,
  Wallet,
  X,
} from "lucide-react";

const base = ({ className = "h-4 w-4", ...rest }) => ({
  className,
  "aria-hidden": "true",
  focusable: "false",
  ...rest,
});

const wrap = (Cmp, defaults = {}) => {
  return function Icon({ className = defaults.className || "h-4 w-4", ...rest }) {
    return <Cmp {...base({ className, ...defaults, ...rest })} />;
  };
};

export const IconX = wrap(X);
export const IconCheck = wrap(Check);
export const IconChevronRight = wrap(ChevronRight);
export const IconPencil = wrap(Pencil);
export const IconPlus = wrap(Plus);
export const IconTrash = wrap(Trash2);
export const IconSun = wrap(Sun);
export const IconMoon = wrap(Moon);
export const IconLogout = wrap(LogOut);
export const IconDownload = wrap(Download);
export const IconUpload = wrap(Upload);
export const IconChart = wrap(ChartColumn);
export const IconEye = wrap(Eye);
export const IconEyeOff = wrap(EyeOff);
export const IconWarning = wrap(AlertTriangle);
export const IconAlert = wrap(CircleAlert);
export const IconInfo = wrap(Info);
export const IconCalendar = wrap(Calendar);
export const IconArrowLeftRight = wrap(ArrowLeftRight);
export const IconCompare = wrap(Scale);
export const IconWallet = wrap(Wallet);
export const IconCard = wrap(CreditCard);
export const IconShield = wrap(Shield);
export const IconHome = wrap(House);
export const IconCart = wrap(ShoppingCart); // category/expense icon
export const IconCar = wrap(Car);
export const IconPlane = wrap(Plane);
export const IconGamepad = wrap(Gamepad2);
export const IconPhone = wrap(Smartphone);
export const IconLaptop = wrap(Laptop);
export const IconGraduation = wrap(GraduationCap);
export const IconRing = wrap(Gem);
export const IconPalm = wrap(TreePalm);
export const IconBaby = wrap(Baby);
export const IconTarget = wrap(Target);
export const IconBox = wrap(Package);
export const IconBriefcase = wrap(Briefcase);
export const IconTrendUp = wrap(TrendingUp);
export const IconTrendDown = wrap(TrendingDown);
export const IconLock = wrap(Lock);
export const IconSparkles = wrap(Sparkles);
export const IconTrophy = wrap(Trophy);
export const IconBell = wrap(Bell);
export const IconCheckCircle = wrap(CircleCheck);
export const IconReceipt = wrap(ReceiptText);
export const IconPiggy = wrap(PiggyBank);
export const IconCoin = wrap(Coins);
export const IconBank = wrap(Landmark);
export const IconMoney = wrap(Banknote);

export function IconSpinner({ className = "h-4 w-4" }) {
  return <LoaderCircle className={`animate-spin ${className}`} aria-hidden="true" focusable="false" />;
}

export function IconCircle({ className = "h-3 w-3", filled = false }) {
  if (filled) {
    // Use a filled dot via SVG to keep consistent sizing with lucide stroke icons
    return (
      <svg viewBox="0 0 24 24" className={className} aria-hidden="true" focusable="false" fill="currentColor">
        <circle cx="12" cy="12" r="7" />
      </svg>
    );
  }
  return <Circle className={className} aria-hidden="true" focusable="false" />;
}

export function IconDot({ className = "h-3 w-3" }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true" focusable="false" fill="currentColor">
      <circle cx="12" cy="12" r="6" />
    </svg>
  );
}

// Map legacy emoji and semantic keys (stored in plan data) to icon component.
export const BUCKET_ICON_MAP = {
  "🛡️": Shield,
  "shield": Shield,
  "✈️": Plane,
  "plane": Plane,
  "🎮": Gamepad2,
  "gamepad": Gamepad2,
  "📱": Smartphone,
  "phone": Smartphone,
  "💻": Laptop,
  "laptop": Laptop,
  "🚗": Car,
  "car": Car,
  "🏠": House,
  "home": House,
  "🎓": GraduationCap,
  "graduation": GraduationCap,
  "💍": Gem,
  "ring": Gem,
  "🏖️": TreePalm,
  "palm": TreePalm,
  "👶": Baby,
  "baby": Baby,
  "💰": Wallet,
  "wallet": Wallet,
  "🎯": Target,
  "target": Target,
  "📦": Package,
  "box": Package,
};

export const QUICK_BUCKET_ICON_KEYS = [
  "shield",
  "plane",
  "gamepad",
  "phone",
  "laptop",
  "car",
  "home",
  "graduation",
  "ring",
  "palm",
  "baby",
  "wallet",
];

export function BucketIcon({ icon, className = "h-4 w-4" }) {
  const Cmp = BUCKET_ICON_MAP[icon];
  if (Cmp) return <Cmp className={className} aria-hidden="true" focusable="false" />;
  if (typeof icon === "string" && icon.trim()) {
    // Backward compat: render unknown legacy emoji/text as-is
    return <span className="leading-none">{icon}</span>;
  }
  return <Package className={className} aria-hidden="true" focusable="false" />;
}
