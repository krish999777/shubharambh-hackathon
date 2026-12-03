import {
  Baby,
  Briefcase,
  Building2,
  Cpu,
  Droplets,
  GraduationCap,
  HeartPulse,
  Home,
  Landmark,
  Plane,
  Scale,
  Sprout,
  Train,
  Trophy,
  Users,
  type LucideIcon,
} from "lucide-react";

export interface CategoryStyle {
  icon: LucideIcon;
  bg: string;
  text: string;
}

const CATEGORY_MAP: Record<string, CategoryStyle> = {
  "Agriculture, Rural & Environment": {
    icon: Sprout,
    bg: "bg-emerald-50",
    text: "text-emerald-700",
  },
  "Banking, Financial Services and Insurance": {
    icon: Landmark,
    bg: "bg-sky-50",
    text: "text-sky-700",
  },
  "Business & Entrepreneurship": {
    icon: Briefcase,
    bg: "bg-amber-50",
    text: "text-amber-700",
  },
  "Education & Learning": {
    icon: GraduationCap,
    bg: "bg-indigo-50",
    text: "text-indigo-700",
  },
  "Health & Wellness": {
    icon: HeartPulse,
    bg: "bg-rose-50",
    text: "text-rose-700",
  },
  "Housing & Shelter": {
    icon: Home,
    bg: "bg-orange-50",
    text: "text-orange-700",
  },
  "Public Safety, Law & Justice": {
    icon: Scale,
    bg: "bg-slate-100",
    text: "text-slate-700",
  },
  "Science, IT & Communications": {
    icon: Cpu,
    bg: "bg-cyan-50",
    text: "text-cyan-700",
  },
  "Skills & Employment": {
    icon: Building2,
    bg: "bg-teal-50",
    text: "text-teal-700",
  },
  "Social Welfare & Empowerment": {
    icon: Users,
    bg: "bg-purple-50",
    text: "text-purple-700",
  },
  "Sports & Culture": {
    icon: Trophy,
    bg: "bg-yellow-50",
    text: "text-yellow-700",
  },
  "Transport & Infrastructure": {
    icon: Train,
    bg: "bg-blue-50",
    text: "text-blue-700",
  },
  "Travel & Tourism": {
    icon: Plane,
    bg: "bg-violet-50",
    text: "text-violet-700",
  },
  "Utility & Sanitation": {
    icon: Droplets,
    bg: "bg-lime-50",
    text: "text-lime-700",
  },
  "Women and Child": {
    icon: Baby,
    bg: "bg-pink-50",
    text: "text-pink-700",
  },
};

export function getCategoryStyle(category: string): CategoryStyle {
  return (
    CATEGORY_MAP[category] ?? {
      icon: Landmark,
      bg: "bg-emerald-50",
      text: "text-emerald-700",
    }
  );
}
