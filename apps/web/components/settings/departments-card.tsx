"use client";

import { Check, Pencil, Trash2, X } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { useDepartmentActions, useDepartments } from "@/hooks/use-staff";
import { ApiError } from "@/lib/api";
import { toast } from "@/lib/toast";
import { useI18n } from "@/lib/i18n/context";

const msg = (e: unknown, t: (key: string) => string) => (e instanceof ApiError ? e.message : t("settings.departments.somethingWentWrong"));

export function DepartmentsCard() {
  const { t } = useI18n();
  const { data: departments, isLoading } = useDepartments();
  const { create, rename, remove } = useDepartmentActions();
  const [name, setName] = useState("");
  const [editing, setEditing] = useState<{ id: string; name: string } | null>(null);

  const add = (e: React.FormEvent) => {
    e.preventDefault();
    const n = name.trim();
    if (!n) return;
    create.mutate(n, {
      onSuccess: () => {
        setName("");
        toast.success(t("settings.departments.added", { name: n }));
      },
      onError: (err) => toast.error(msg(err, t)),
    });
  };

  return (
    <Card className="flex flex-col gap-4 p-6">
      <div>
        <h2 className="text-[18px] font-medium text-foreground">{t("settings.departments.title")}</h2>
        <p className="text-sm text-muted-foreground">
          {t("settings.departments.description")}
        </p>
      </div>

      <form onSubmit={add} className="flex gap-2">
        <Input
          aria-label={t("settings.departments.newName")}
          placeholder={t("settings.departments.newDepartment")}
          value={name}
          maxLength={60}
          onChange={(e) => setName(e.target.value)}
        />
        <Button type="submit" size="sm" disabled={!name.trim() || create.isPending}>
          {t("settings.departments.add")}
        </Button>
      </form>

      {isLoading ? null : departments && departments.length > 0 ? (
        <ul className="flex flex-wrap gap-2">
          {departments.map((d) => (
            <li key={d.id} className="flex items-center gap-1 rounded-lg border border-border bg-background py-1 pr-1 pl-3 text-sm">
              {editing?.id === d.id ? (
                <form
                  className="flex items-center gap-1"
                  onSubmit={(e) => {
                    e.preventDefault();
                    rename.mutate(
                      { id: d.id, name: editing.name.trim() },
                      { onSuccess: () => setEditing(null), onError: (err) => toast.error(msg(err, t)) },
                    );
                  }}
                >
                  <Input
                    aria-label={t("settings.departments.rename", { name: d.name })}
                    autoFocus
                    className="h-7 w-36"
                    value={editing.name}
                    maxLength={60}
                    onChange={(e) => setEditing({ id: d.id, name: e.target.value })}
                  />
                  <Button type="submit" variant="ghost" size="icon" className="h-8 w-8" aria-label={t("settings.departments.saveName")}>
                    <Check className="h-4 w-4" />
                  </Button>
                  <Button type="button" variant="ghost" size="icon" className="h-8 w-8" aria-label={t("settings.departments.cancel")} onClick={() => setEditing(null)}>
                    <X className="h-4 w-4" />
                  </Button>
                </form>
              ) : (
                <>
                  <span className="font-medium text-foreground">{d.name}</span>
                  <span className="text-xs text-muted-foreground tabular-nums">{d._count.users}</span>
                  <Button variant="ghost" size="icon" className="h-8 w-8 text-muted-foreground" aria-label={t("settings.departments.rename", { name: d.name })} onClick={() => setEditing({ id: d.id, name: d.name })}>
                    <Pencil className="h-3.5 w-3.5" />
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-8 w-8 text-muted-foreground hover:text-destructive"
                    aria-label={t("settings.departments.delete", { name: d.name })}
                    onClick={() => {
                      if (!confirm(t("settings.departments.confirmDelete", { name: d.name, count: d._count.users }))) return;
                      remove.mutate(d.id, { onError: (err) => toast.error(msg(err, t)) });
                    }}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </Button>
                </>
              )}
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-sm text-muted-foreground">{t("settings.departments.empty")}</p>
      )}
    </Card>
  );
}
