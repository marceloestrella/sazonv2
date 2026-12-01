"use client";

import { useState } from "react";
import { toast } from "@/lib/toast";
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
import { useAdjustStock, type Ingredient } from "@/hooks/use-inventory";
import { ApiError } from "@/lib/api";
import { useI18n } from "@/lib/i18n/context";

export function AdjustStockDialog({
  branchId,
  ingredient,
}: {
  branchId: string | null;
  ingredient: Ingredient;
}) {
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  const [quantity, setQuantity] = useState("");
  const [note, setNote] = useState("");
  const adjustStock = useAdjustStock(branchId);

  const onSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const qty = Number(quantity);
    if (!qty || !note.trim()) return;
    adjustStock.mutate(
      { id: ingredient.id, dto: { quantity: qty, note } },
      {
        onSuccess: () => {
          toast.success(t("inventory.adjustStock.adjusted", { quantity: `${qty > 0 ? "+" : ""}${qty} ${ingredient.unit}` }));
          setOpen(false);
          setQuantity("");
          setNote("");
        },
        onError: (err) => toast.error(err instanceof ApiError ? err.message : t("inventory.adjustStock.failed")),
      },
    );
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger render={<Button variant="outline" size="sm">{t("inventory.adjustStock.action")}</Button>} />
      <DialogContent className="sm:max-w-sm">
        <form onSubmit={onSubmit} className="flex flex-col gap-4">
          <DialogHeader>
            <DialogTitle>{t("inventory.adjustStock.title", { name: ingredient.name })}</DialogTitle>
          </DialogHeader>
          <p className="text-sm text-muted-foreground">
            {t("inventory.adjustStock.description", { quantity: ingredient.currentStock, unit: ingredient.unit })}
          </p>
          <div className="flex flex-col gap-2">
            <Label htmlFor="adj-qty">{t("inventory.adjustStock.quantity")}</Label>
            <Input
              id="adj-qty"
              type="number"
              step="0.001"
              placeholder={t("inventory.adjustStock.quantityPlaceholder")}
              value={quantity}
              onChange={(e) => setQuantity(e.target.value)}
              autoFocus
              required
            />
          </div>
          <div className="flex flex-col gap-2">
            <Label htmlFor="adj-note">{t("inventory.adjustStock.reason")}</Label>
            <Input
              id="adj-note"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder={t("inventory.adjustStock.reasonPlaceholder")}
              required
            />
          </div>
          <DialogFooter>
            <Button type="submit" disabled={adjustStock.isPending}>
              {adjustStock.isPending ? t("inventory.adjustStock.saving") : t("inventory.adjustStock.save")}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
