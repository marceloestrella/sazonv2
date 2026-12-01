"use client";

import { useState } from "react";
import { toast } from "@/lib/toast";
import type { WasteReason } from "@nodedr-restaurant/types";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useIngredients, useLogWaste } from "@/hooks/use-inventory";
import { ApiError } from "@/lib/api";
import { useI18n } from "@/lib/i18n/context";

export function LogWasteDialog({ branchId }: { branchId: string | null }) {
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  const [ingredientId, setIngredientId] = useState("");
  const [quantity, setQuantity] = useState("");
  const [reason, setReason] = useState<WasteReason>("SPOILED");
  const [notes, setNotes] = useState("");
  const { data: ingredients } = useIngredients(branchId);
  const logWaste = useLogWaste(branchId);
  const reasons: { value: WasteReason; label: string }[] = [
    { value: "EXPIRED", label: t("inventory.logWaste.reasons.EXPIRED") },
    { value: "SPOILED", label: t("inventory.logWaste.reasons.SPOILED") },
    { value: "DAMAGED", label: t("inventory.logWaste.reasons.DAMAGED") },
    { value: "PREP_ERROR", label: t("inventory.logWaste.reasons.PREP_ERROR") },
    { value: "OVER_PRODUCTION", label: t("inventory.logWaste.reasons.OVER_PRODUCTION") },
    { value: "OTHER", label: t("inventory.logWaste.reasons.OTHER") },
  ];

  const selected = ingredients?.find((i) => i.id === ingredientId);

  const onSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!ingredientId || !Number(quantity)) return;
    logWaste.mutate(
      { ingredientId, quantity: Number(quantity), reason, notes: notes || undefined },
      {
        onSuccess: () => {
          toast.success(t("inventory.logWaste.logged"));
          setOpen(false);
          setIngredientId("");
          setQuantity("");
          setNotes("");
        },
        onError: (err) => toast.error(err instanceof ApiError ? err.message : t("inventory.logWaste.error")),
      },
    );
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger render={<Button size="sm">{t("inventory.logWaste.log")}</Button>} />
      <DialogContent className="sm:max-w-sm">
        <form onSubmit={onSubmit} className="flex flex-col gap-4">
          <DialogHeader>
            <DialogTitle>{t("inventory.logWaste.log")}</DialogTitle>
          </DialogHeader>
          <div className="flex flex-col gap-2">
            <Label>{t("inventory.logWaste.ingredient")}</Label>
            <Select value={ingredientId} onValueChange={(v) => setIngredientId(v ?? "")}>
              <SelectTrigger>
                <SelectValue placeholder={t("inventory.logWaste.selectIngredient")} />
              </SelectTrigger>
              <SelectContent>
                {ingredients?.map((i) => (
                  <SelectItem key={i.id} value={i.id}>
                    {i.name} ({i.currentStock} {i.unit} {t("inventory.logWaste.inStock")})
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="flex flex-col gap-2">
            <Label htmlFor="w-qty">{t("inventory.logWaste.quantity")}{selected ? ` (${selected.unit})` : ""}</Label>
            <Input
              id="w-qty"
              type="number"
              min="0"
              step="0.001"
              value={quantity}
              onChange={(e) => setQuantity(e.target.value)}
              required
            />
          </div>
          <div className="flex flex-col gap-2">
            <Label>{t("inventory.logWaste.reason")}</Label>
            <Select value={reason} onValueChange={(v) => setReason(v as WasteReason)}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {reasons.map((r) => (
                  <SelectItem key={r.value} value={r.value}>
                    {r.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="flex flex-col gap-2">
          <Label htmlFor="w-notes">{t("inventory.logWaste.notes")}</Label>
            <Input id="w-notes" value={notes} onChange={(e) => setNotes(e.target.value)} />
          </div>
          <DialogFooter>
            <Button type="submit" disabled={logWaste.isPending}>
              {logWaste.isPending ? t("inventory.logWaste.logging") : t("inventory.logWaste.log")}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
