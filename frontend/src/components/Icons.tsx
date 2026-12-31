import React from "react";
import {
  BarChart3,
  BookOpen,
  FileText,
  Info,
  LayoutDashboard,
  Library,
  LogOut,
  Menu,
  Moon,
  Search,
  Settings,
  ShieldCheck,
  Sparkles,
  Sun,
  TrendingUp,
  X,
} from "lucide-react";

type IconProps = { className?: string };

export function DashboardIcon({ className = "h-4 w-4" }: IconProps) {
  return <LayoutDashboard className={className} strokeWidth={1.75} />;
}

export function SparklesIcon({ className = "h-4 w-4" }: IconProps) {
  return <Sparkles className={className} strokeWidth={1.75} />;
}

export function LibraryIcon({ className = "h-4 w-4" }: IconProps) {
  return <Library className={className} strokeWidth={1.75} />;
}

export function ChartIcon({ className = "h-4 w-4" }: IconProps) {
  return <BarChart3 className={className} strokeWidth={1.75} />;
}

export function DocumentIcon({ className = "h-4 w-4" }: IconProps) {
  return <FileText className={className} strokeWidth={1.75} />;
}

export function TrendingUpIcon({ className = "h-4 w-4" }: IconProps) {
  return <TrendingUp className={className} strokeWidth={1.75} />;
}

export function SettingsIcon({ className = "h-4 w-4" }: IconProps) {
  return <Settings className={className} strokeWidth={1.75} />;
}

export function LogoutIcon({ className = "h-4 w-4" }: IconProps) {
  return <LogOut className={className} strokeWidth={1.75} />;
}

export function MenuIcon({ className = "h-4 w-4" }: IconProps) {
  return <Menu className={className} strokeWidth={1.75} />;
}

export function CloseIcon({ className = "h-4 w-4" }: IconProps) {
  return <X className={className} strokeWidth={1.75} />;
}

export function BookOpenIcon({ className = "h-4 w-4" }: IconProps) {
  return <BookOpen className={className} strokeWidth={1.75} />;
}

export function ShieldCheckIcon({ className = "h-4 w-4" }: IconProps) {
  return <ShieldCheck className={className} strokeWidth={1.75} />;
}

export function SunIcon({ className = "h-4 w-4" }: IconProps) {
  return <Sun className={className} strokeWidth={1.75} />;
}

export function MoonIcon({ className = "h-4 w-4" }: IconProps) {
  return <Moon className={className} strokeWidth={1.75} />;
}

export function SearchIcon({ className = "h-4 w-4" }: IconProps) {
  return <Search className={className} strokeWidth={1.75} />;
}

export function InfoIcon({ className = "h-4 w-4" }: IconProps) {
  return <Info className={className} strokeWidth={1.75} />;
}
