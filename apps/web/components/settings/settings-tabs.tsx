"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { hasPermission, useCurrentUser } from "@/hooks/use-auth";
import { useNavBadges } from "@/hooks/use-nav-badges";
import { useBranch } from "@/hooks/use-branch";
import { useSettings } from "@/hooks/use-settings";
import { cn } from "@/lib/utils";
import { NavDot } from "@/components/layout/nav-dot";
import { useI18n } from "@/lib/i18n/context";

interface SettingsTab {
  label: string;
  href: string;
  /** Omit to show the tab to anyone who can reach /settings at all. */
  permission?: string;
  /** Only shown for branches in this country (ISO code). */
  country?: string;
}

const TABS: Array<SettingsTab & { key: string }> = [
  { label: "General", key: "general", href: "/settings" },
  { label: "Staff", key: "staff", href: "/settings/staff", permission: "users.manage" },
  { label: "Roles", key: "roles", href: "/settings/roles", permission: "roles.manage" },
  { label: "Audit Log", key: "auditLog", href: "/settings/audit-log", permission: "audit_log.view" },
  { label: "Backup", key: "backup", href: "/settings/backup", permission: "backup.manage" },
  { label: "Updates", key: "updates", href: "/settings/updates", permission: "system.update" },
  { label: "Server Sync", key: "serverSync", href: "/settings/sync", permission: "settings.manage" },
  { label: "Integrations", key: "integrations", href: "/settings/integrations", permission: "settings.manage" },
  { label: "Payments", key: "payments", href: "/settings/payment-gateways", permission: "settings.manage" },
  { label: "API Keys", key: "apiKeys", href: "/settings/api-keys" },
  { label: "Security", key: "security", href: "/settings/security" },
  { label: "Webhooks", key: "webhooks", href: "/settings/webhooks", permission: "settings.manage" },
  { label: "VERI*FACTU", key: "verifactu", href: "/settings/verifactu", permission: "settings.manage", country: "ES" },
];

export function SettingsTabs() {
  const { t } = useI18n();
  const pathname = usePathname();
  const { data } = useCurrentUser();
  const user = data?.user;
  const badges = useNavBadges();
  const { branchId } = useBranch();
  const branchCountry = useSettings(branchId).data?.branch.country;

  const visibleTabs = TABS.filter(
    (tab) =>
      (!tab.permission || hasPermission(user, tab.permission)) &&
      (!tab.country || branchCountry === tab.country),
  );

  return (
    <nav className="flex gap-1 border-b border-border">
      {visibleTabs.map((tab) => {
        const isActive =
          tab.href === "/settings" ? pathname === "/settings" : pathname?.startsWith(tab.href);
        return (
          <Link
            key={tab.href}
            href={tab.href}
            className={cn(
              "flex items-center gap-2 border-b-2 px-3 pb-3 text-sm font-medium transition-colors",
              isActive
                ? "border-primary text-foreground"
                : "border-transparent text-muted-foreground hover:text-foreground",
            )}
          >
            {t(`settings.tabs.${tab.key}`)}
            {badges.settingsTabs[tab.href] ? <NavDot className="ml-0" /> : null}
          </Link>
        );
      })}
    </nav>
  );
}
