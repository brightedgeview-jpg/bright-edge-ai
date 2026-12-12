import {
  LayoutDashboard,
  Globe,
  Palette,
  MapPin,
  Send,
  Users,
  FolderKanban,
  UserRound,
  CreditCard,
  Zap,
  BarChart3,
  Settings,
  MessageSquare,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";

export interface NavItem {
  title: string;
  href: string;
  icon: LucideIcon;
  description: string;
  /** Section group in the sidebar */
  group: "workspace" | "growth" | "system";
  /** True when the feature requires external services not yet configured */
  needsSetup?: boolean;
}

export const navigation: NavItem[] = [
  // Workspace
  {
    title: "Overview",
    href: "/app",
    icon: LayoutDashboard,
    description: "High-level snapshot of your workspace",
    group: "workspace",
  },
  {
    title: "AI Assistant",
    href: "/app/assistant",
    icon: MessageSquare,
    description: "Chat with the central AI engine",
    group: "workspace",
  },
  {
    title: "AI Website Builder",
    href: "/app/website-builder",
    icon: Globe,
    description: "Generate complete client websites with AI",
    group: "workspace",
    needsSetup: true,
  },
  {
    title: "Design Studio",
    href: "/app/design-studio",
    icon: Palette,
    description: "Refine and iterate on generated designs",
    group: "workspace",
    needsSetup: true,
  },
  {
    title: "Projects",
    href: "/app/projects",
    icon: FolderKanban,
    description: "Organize client work into projects",
    group: "workspace",
  },

  // Growth
  {
    title: "Business Finder",
    href: "/app/business-finder",
    icon: MapPin,
    description: "Discover local businesses that need your services",
    group: "growth",
    needsSetup: true,
  },
  {
    title: "Outreach",
    href: "/app/outreach",
    icon: Send,
    description: "Automated email campaigns and sequences",
    group: "growth",
    needsSetup: true,
  },
  {
    title: "CRM",
    href: "/app/crm",
    icon: Users,
    description: "Track leads through your pipeline",
    group: "growth",
  },
  {
    title: "Customers",
    href: "/app/customers",
    icon: UserRound,
    description: "Manage active customer accounts",
    group: "growth",
  },

  // System
  {
    title: "Payments",
    href: "/app/payments",
    icon: CreditCard,
    description: "Invoices, transactions and billing history",
    group: "system",
    needsSetup: true,
  },
  {
    title: "Automation Centre",
    href: "/app/automation",
    icon: Zap,
    description: "Background workflows and scheduled jobs",
    group: "system",
    needsSetup: true,
  },
  {
    title: "Analytics",
    href: "/app/analytics",
    icon: BarChart3,
    description: "Performance metrics across your workspace",
    group: "system",
  },
  {
    title: "Settings",
    href: "/app/settings",
    icon: Settings,
    description: "Account, integrations and configuration",
    group: "system",
  },
];

export const navGroups: { label: string; group: NavItem["group"] }[] = [
  { label: "Workspace", group: "workspace" },
  { label: "Growth", group: "growth" },
  { label: "System", group: "system" },
];

export function isActivePath(pathname: string, href: string): boolean {
  if (href === "/app") return pathname === "/app";
  return pathname === href || pathname.startsWith(href + "/");
}
