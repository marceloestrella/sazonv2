"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";
import { useI18n } from "@/lib/i18n/context";

const TABS = [
  { name: "ingredients", href: "/inventory" },
  { name: "suppliers", href: "/inventory/suppliers" },
  { name: "purchaseOrders", href: "/inventory/purchase-orders" },
  { name: "procurement", href: "/inventory/procurement" },
  { name: "transfers", href: "/inventory/transfers" },
  { name: "waste", href: "/inventory/waste" },
];

export function InventoryTabs() {
  const pathname = usePathname();
  const { t } = useI18n();

  return (
    <nav className="flex gap-1 border-b border-border">
      {TABS.map((tab) => {
        const isActive =
          tab.href === "/inventory" ? pathname === "/inventory" : pathname?.startsWith(tab.href);
        return (
          <Link
            key={tab.href}
            href={tab.href}
            className={cn(
              "border-b-2 px-3 pb-3 text-sm font-medium transition-colors",
              isActive
                ? "border-primary text-foreground"
                : "border-transparent text-muted-foreground hover:text-foreground",
            )}
          >
            {t(`inventory.tabs.${tab.name}`)}
          </Link>
        );
      })}
    </nav>
  );
}
