"use client";

import {
  BarChart3,
  Handshake,
  ClipboardList,
  FileText,
  ReceiptText,
  LayoutDashboard,
  type LucideIcon,
} from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";

import { cn } from "@/lib/utils";

interface NavigationItem {
  href: string;
  label: string;
  icon: LucideIcon;
}

const navigationItems: NavigationItem[] = [
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { href: "/delivery-orders", label: "Tracking DO", icon: ClipboardList },
  { href: "/partners", label: "Mitra", icon: Handshake },
  { href: "/invoices", label: "Invoice", icon: FileText },
  { href: "/reports/partner-recap", label: "Rekap Mitra", icon: ReceiptText },
  { href: "/reports", label: "Laporan", icon: BarChart3 },
];

export function AppSidebar() {
  const pathname = usePathname();

  return (
    <aside className="bg-sidebar text-sidebar-foreground lg:fixed lg:inset-y-0 lg:left-0 lg:z-30 lg:flex lg:w-56 lg:flex-col">
      <div className="hidden border-b border-white/10 px-6 py-5 lg:block">
        <p className="text-base font-semibold tracking-tight">Mining Transport</p>
        <p className="mt-1 text-xs text-teal-200">Operations System</p>
      </div>
      <nav className="flex flex-1 gap-1 overflow-x-auto whitespace-nowrap p-2 lg:flex-col lg:px-3 lg:py-6">
        {navigationItems.map((item) => {
          const Icon = item.icon;
          const isActive =
            pathname === item.href || (item.href !== "/reports" && pathname.startsWith(`${item.href}/`));

          return (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                "flex items-center gap-3 rounded-md px-3 py-2.5 text-sm font-medium transition-colors",
                isActive
                  ? "bg-sidebar-accent text-sidebar-accent-foreground"
                  : "text-slate-300 hover:bg-sidebar-accent hover:text-sidebar-accent-foreground",
              )}
            >
              <Icon className="size-4" />
              {item.label}
            </Link>
          );
        })}
      </nav>
    </aside>
  );
}
