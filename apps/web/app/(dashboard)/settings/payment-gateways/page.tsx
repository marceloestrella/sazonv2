"use client";

import { AlertTriangle, CheckCircle2, CircleDashed, Copy, ExternalLink, FlaskConical, ShieldAlert, Zap } from "lucide-react";
import { useMemo, useState } from "react";
import { SettingsTabs } from "@/components/settings/settings-tabs";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { StatusNote, useNoteToast } from "@/components/ui/status-note";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  useGatewayActions,
  useGatewayCatalog,
  useGatewayConnections,
  useRecentGatewayPayments,
  useRefundsToReview,
  type GatewayMode,
  type GatewayPaymentRow,
  type GatewayProvider,
} from "@/hooks/use-payment-gateways";
import { countryOptions } from "@/lib/countries";
import { formatCurrency } from "@/lib/format";
import { fromMinorUnits } from "@/lib/money-units";
import { tGlobal, useI18n } from "@/lib/i18n/context";
import { apiErrorMessage, localizedBackendMessage } from "@/lib/api-error";

const LIVE_PHRASE = "ENABLE LIVE PAYMENTS";
const when = (s: string | null) => (s ? new Date(s).toLocaleString() : tGlobal("settings.paymentGateways.never"));
const SELECT =
  "h-11 w-full rounded-lg border border-input bg-background px-3 text-base text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";

function CopyButton({ text, label }: { text: string; label: string }) {
  const { t } = useI18n();
  const [done, setDone] = useState(false);
  return (
    <Button
      type="button"
      size="sm"
      variant="outline"
      aria-label={`${t("settings.paymentGateways.copy")} ${label}`}
      onClick={() => {
        void navigator.clipboard?.writeText(text).then(() => {
          setDone(true);
          setTimeout(() => setDone(false), 1500);
        });
      }}
    >
      <Copy className="mr-1.5 h-3.5 w-3.5" aria-hidden />
      {done ? t("settings.paymentGateways.copied") : t("settings.paymentGateways.copy")}
    </Button>
  );
}

const PILL = "inline-flex items-center gap-1.5 rounded-md px-2 py-0.5 text-sm font-medium";
/** Words plus an icon, never colour alone. */
function StatusLine({ p }: { p: GatewayProvider }) {
  const { t } = useI18n();
  const c = p.connection;
  if (!p.integrated) return <span className="text-sm text-muted-foreground">{t("settings.paymentGateways.notIntegrated")}</span>;
  if (!c) return <span className="inline-flex items-center gap-1.5 text-sm text-muted-foreground"><CircleDashed className="h-4 w-4" aria-hidden />{t("settings.paymentGateways.notSetUp")}</span>;
  if (c.lastTestOk === false)
    return <span className={`${PILL} bg-destructive/10 text-destructive`}><ShieldAlert className="h-4 w-4" aria-hidden />{t("settings.paymentGateways.connectionProblem")}</span>;
  if (!c.enabled)
    return <span className="inline-flex items-center gap-1.5 text-sm text-muted-foreground"><CircleDashed className="h-4 w-4" aria-hidden />{t("settings.paymentGateways.savedNotEnabled")}</span>;
  if (c.mode === "TEST")
    return <span className={`${PILL} bg-warning/10 text-warning`}><FlaskConical className="h-4 w-4" aria-hidden />{t("settings.paymentGateways.testModeStatus")}</span>;
  return <span className={`${PILL} bg-success/10 text-success`}><Zap className="h-4 w-4" aria-hidden />{t("settings.paymentGateways.liveStatus")}</span>;
}

function CredentialsForm({ p, country, mode }: { p: GatewayProvider; country: string; mode: GatewayMode }) {
  const { t } = useI18n();
  const { save, removeCredentials, test } = useGatewayActions();
  const { note, clear, toast } = useNoteToast();
  const [values, setValues] = useState<Record<string, string>>({});
  const c = p.connection;
  const set = new Set(mode === "TEST" ? (c?.testKeys ?? []) : (c?.liveKeys ?? []));
  const fail = (e: unknown) => toast.error(apiErrorMessage(e, "settings.paymentGateways.somethingWentWrong"));
  const hook = c?.webhookPaths[mode];
  const hookUrl = hook ? `${typeof window === "undefined" ? "" : window.location.origin}${hook}` : null;

  return (
    <form
      className="flex flex-col gap-4"
      onSubmit={(e) => {
        e.preventDefault();
        const credentials = Object.fromEntries(Object.entries(values).filter(([, v]) => v.trim()));
        if (!Object.keys(credentials).length) return toast.info(t("settings.paymentGateways.nothingNew"));
        save.mutate(
          { provider: p.key, country, mode, credentials },
          {
            onSuccess: () => {
              setValues({});
              toast.success(t(mode === "TEST" ? "settings.paymentGateways.testCredentialsSaved" : "settings.paymentGateways.liveCredentialsSaved"));
            },
            onError: fail,
          },
        );
      }}
    >
      {mode === "LIVE" && (
        <p className="flex items-start gap-2 rounded-lg bg-warning/10 px-3 py-2 text-sm text-warning" role="note">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
          {t("settings.paymentGateways.liveKeysWarning")}
        </p>
      )}
      {p.fields.map((f) => {
        const isSet = set.has(f.key);
        return (
          <div key={f.key} className="flex flex-col gap-1.5">
            <Label htmlFor={`${p.key}-${mode}-${f.key}`}>
              {f.label}
              {f.required ? "" : t("settings.paymentGateways.optional")}
            </Label>
            <Input
              id={`${p.key}-${mode}-${f.key}`}
              // Secrets are write-only: the field is a password input, autofill is off and the saved value is never shown.
              type={f.secret ? "password" : "text"}
              autoComplete="off"
              spellCheck={false}
              value={values[f.key] ?? ""}
              placeholder={isSet ? t(f.secret ? "settings.paymentGateways.savedKeep" : "settings.paymentGateways.savedReplace") : ""}
              onChange={(e) => setValues((v) => ({ ...v, [f.key]: e.target.value }))}
            />
            {f.help && <p className="text-xs text-muted-foreground">{f.help}</p>}
            {isSet && (
              <p className="inline-flex items-center gap-1 text-xs text-success">
                <CheckCircle2 className="h-3.5 w-3.5" aria-hidden /> {t("settings.paymentGateways.saved")}
              </p>
            )}
          </div>
        );
      })}

      {hookUrl && (
        <div className="flex flex-col gap-1.5 rounded-lg border border-border bg-secondary/40 p-3 text-xs">
          <p className="font-medium text-foreground">{t(mode === "TEST" ? "settings.paymentGateways.testWebhook" : "settings.paymentGateways.liveWebhook")}</p>
          <p className="text-muted-foreground">
            {t("settings.paymentGateways.webhookInstructions", { name: p.name, mode: mode === "TEST" ? "test" : "live" })}
          </p>
          <div className="flex items-center gap-2">
            <code className="min-w-0 flex-1 break-all rounded bg-background px-2 py-1 text-foreground">{hookUrl}</code>
            <CopyButton text={hookUrl} label={t("settings.paymentGateways.webhookUrl")} />
          </div>
        </div>
      )}

      <StatusNote note={note} onClear={clear} />

      <div className="flex flex-wrap items-center gap-2">
        <Button type="submit" disabled={save.isPending}>{save.isPending ? t("settings.paymentGateways.saving") : t("settings.paymentGateways.saveCredentials")}</Button>
        {c && (mode === "TEST" ? c.testKeys.length > 0 : c.liveKeys.length > 0) && (
          <>
            <Button
              type="button"
              variant="outline"
              disabled={test.isPending || !(mode === "TEST" ? c.testComplete : c.liveComplete)}
              onClick={() =>
                test.mutate(
                  { provider: p.key, mode },
                  { onSuccess: (r) => (r.ok ? toast.success(localizedBackendMessage(r)) : toast.error(localizedBackendMessage(r))), onError: fail },
                )
              }
            >
              {test.isPending ? t("settings.paymentGateways.checking") : t("settings.paymentGateways.testConnection")}
            </Button>
            <Button
              type="button"
              variant="ghost"
              className="text-destructive"
              disabled={removeCredentials.isPending}
              onClick={() => {
                if (window.confirm(t("settings.paymentGateways.deleteCredentialsConfirm", { mode: mode === "TEST" ? "Test" : "Live", name: p.name }))) {
                  removeCredentials.mutate({ provider: p.key, mode }, { onSuccess: () => toast.success(t("settings.paymentGateways.credentialsDeleted")), onError: fail });
                }
              }}
            >
              {t("settings.paymentGateways.deleteCredentials")}
            </Button>
          </>
        )}
      </div>
      {c?.lastTestedAt && (
        <p className="text-xs text-muted-foreground">
          {t("settings.paymentGateways.lastCheck")} {when(c.lastTestedAt)} — {c.lastTestOk ? t("settings.paymentGateways.accepted") : (c.lastError ?? t("settings.paymentGateways.failedLower"))}
        </p>
      )}
    </form>
  );
}

function LiveDialog({ p, open, onClose }: { p: GatewayProvider; open: boolean; onClose: () => void }) {
  const { t } = useI18n();
  const { setMode } = useGatewayActions();
  const [text, setText] = useState("");
  const [err, setErr] = useState<string | null>(null);
  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t("settings.paymentGateways.switchLiveTitle", { name: p.name })}</DialogTitle>
        </DialogHeader>
        <div className="flex flex-col gap-3 text-sm">
          <dl className="grid gap-2 rounded-lg border border-border bg-secondary/40 p-3">
            <div><dt className="font-medium text-foreground">{t("settings.paymentGateways.whatChanges")}</dt><dd className="text-muted-foreground">{t("settings.paymentGateways.liveChanges", { name: p.name })}</dd></div>
            <div><dt className="font-medium text-foreground">{t("settings.paymentGateways.whatStays")}</dt><dd className="text-muted-foreground">{t("settings.paymentGateways.staysSame")}</dd></div>
            <div><dt className="font-medium text-foreground">{t("settings.paymentGateways.undo")}</dt><dd className="text-muted-foreground">{t("settings.paymentGateways.undoAnswer")}</dd></div>
            <div><dt className="font-medium text-foreground">{t("settings.paymentGateways.beforeSwitching")}</dt><dd className="text-muted-foreground">{t("settings.paymentGateways.beforeSwitchingAnswer", { name: p.name })}</dd></div>
          </dl>
          <Label htmlFor="live-confirm">{t("settings.paymentGateways.typeConfirm", { phrase: LIVE_PHRASE })}</Label>
          <Input id="live-confirm" value={text} onChange={(e) => setText(e.target.value)} autoComplete="off" />
          {err && <p className="text-destructive" role="alert">{err}</p>}
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>{t("settings.paymentGateways.stayTest")}</Button>
          <Button
            disabled={text !== LIVE_PHRASE || setMode.isPending}
            onClick={() =>
              setMode.mutate(
                { provider: p.key, mode: "LIVE", confirm: text },
                { onSuccess: onClose, onError: (e) => setErr(apiErrorMessage(e, "settings.paymentGateways.failed")) },
              )
            }
          >
            {setMode.isPending ? t("settings.paymentGateways.checkingCredentials") : t("settings.paymentGateways.switchLive")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function ProviderSetup({ p, country, open, onToggle }: { p: GatewayProvider; country: string; open: boolean; onToggle: () => void }) {
  const { t } = useI18n();
  const { setEnabled, setMode, removeConnection, removeCustom } = useGatewayActions();
  const { note, clear, toast } = useNoteToast();
  const c = p.connection;
  const [tab, setTab] = useState<GatewayMode>("TEST");
  const [liveOpen, setLiveOpen] = useState(false);
  const fail = (e: unknown) => toast.error(apiErrorMessage(e, "settings.paymentGateways.somethingWrong"));

  return (
    <Card className="flex flex-col gap-4 p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="text-[18px] font-medium text-foreground">{p.name}</h3>
          <StatusLine p={p} />
        </div>
        <div className="flex shrink-0 flex-wrap items-center gap-3">
        {c && (
          <div className="flex items-center gap-2">
            <Label htmlFor={`en-${p.key}`} className="text-xs text-muted-foreground">{t("settings.paymentGateways.acceptOnline")}</Label>
            <Switch
              id={`en-${p.key}`}
              checked={c.enabled}
              disabled={setEnabled.isPending}
              onCheckedChange={(enabled) => setEnabled.mutate({ provider: p.key, enabled }, { onError: fail })}
            />
          </div>
        )}
        <Button size="sm" variant={open || !p.integrated ? "outline" : "default"} aria-expanded={open} onClick={onToggle}>
          {open ? t("settings.paymentGateways.close") : c ? t("settings.paymentGateways.manage") : p.integrated ? t("settings.paymentGateways.setUp") : t("settings.paymentGateways.details")}
        </Button>
        </div>
      </div>

      {!open && <p className="text-sm text-muted-foreground">{p.integration}</p>}

      {!open ? null : !p.integrated ? (
        <p className="rounded-lg bg-secondary/60 px-3 py-2 text-sm text-muted-foreground">
          {t("settings.paymentGateways.cannotTakePayments", { name: p.name })} {p.custom ? t("settings.paymentGateways.customAdded") : ""}
        </p>
      ) : (
        <>
          <div className="flex flex-col gap-1 text-sm text-muted-foreground">
            <p>{t("settings.paymentGateways.howWorks", { integration: p.integration })}</p>
            {p.limitations.map((l) => (
              <p key={l}>• {l}</p>
            ))}
          </div>

          <Tabs value={tab} onValueChange={(v) => setTab(v as GatewayMode)}>
            <TabsList aria-label={t("settings.paymentGateways.credentialMode")} className="w-full">
              {(["TEST", "LIVE"] as const).map((m) => (
                <TabsTrigger key={m} value={m} className="min-h-11 flex-1">
              {m === "TEST" ? t("settings.paymentGateways.testCredentials") : t("settings.paymentGateways.liveCredentials")}
                  {c?.mode === m && <Badge className="ml-2" variant="secondary">{t("settings.paymentGateways.inUse")}</Badge>}
                </TabsTrigger>
              ))}
            </TabsList>
          </Tabs>

          <CredentialsForm key={`${p.key}-${tab}`} p={p} country={country} mode={tab} />

          {c && (
            <div className="flex flex-col gap-2 rounded-lg border border-border p-3">
              <p className="text-sm font-medium text-foreground">{t("settings.paymentGateways.paymentMode")}</p>
              {c.mode === "TEST" ? (
                <>
                  <p className="text-sm text-muted-foreground">
                    <strong>{t("settings.paymentGateways.testMode")}</strong> {t("settings.paymentGateways.testModeDescription")}
                  </p>
                  <div><Button size="sm" variant="outline" disabled={!c.liveComplete} onClick={() => setLiveOpen(true)}>{t("settings.paymentGateways.switchLiveEllipsis")}</Button>
                    {!c.liveComplete && <span className="ml-2 text-xs text-muted-foreground">{t("settings.paymentGateways.saveLiveFirst")}</span>}</div>
                </>
              ) : (
                <>
                  <p className="text-sm text-muted-foreground">{t("settings.paymentGateways.liveModeSince", { date: when(c.liveConfirmedAt) })}</p>
                  <div><Button size="sm" variant="outline" disabled={setMode.isPending} onClick={() => setMode.mutate({ provider: p.key, mode: "TEST" }, { onError: fail })}>{t("settings.paymentGateways.backTest")}</Button></div>
                </>
              )}
            </div>
          )}
          {c && <LiveDialog p={p} open={liveOpen} onClose={() => setLiveOpen(false)} />}
        </>
      )}

      <StatusNote note={note} onClear={clear} />

      {open && (
      <div className="flex flex-wrap items-center gap-3 text-sm">
        <a className="inline-flex items-center gap-1 font-medium underline underline-offset-2" href={p.docsUrl} target="_blank" rel="noopener noreferrer">
          {t("settings.paymentGateways.setupDocumentation", { name: p.name })} <ExternalLink className="h-3.5 w-3.5" aria-hidden />
        </a>
        {c && (
          <Button size="sm" variant="ghost" className="text-destructive" disabled={removeConnection.isPending}
            onClick={() => window.confirm(t("settings.paymentGateways.removeGatewayConfirm", { name: p.name })) && removeConnection.mutate(p.key, { onError: fail })}>
            {t("settings.paymentGateways.removeGateway")}
          </Button>
        )}
        {p.custom && (
          <Button size="sm" variant="ghost" className="text-destructive" onClick={() => removeCustom.mutate(p.key, { onError: fail })}>
            {t("settings.paymentGateways.deleteCustom")}
          </Button>
        )}
      </div>
      )}
    </Card>
  );
}

function CustomProviderDialog({ country, open, onClose, adapters }: { country: string; open: boolean; onClose: () => void; adapters: { key: string; name: string }[] }) {
  const { t } = useI18n();
  const { saveCustom } = useGatewayActions();
  const [name, setName] = useState("");
  const [docsUrl, setDocsUrl] = useState("");
  const [adapter, setAdapter] = useState("");
  const [err, setErr] = useState<string | null>(null);
  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent>
        <DialogHeader><DialogTitle>{t("settings.paymentGateways.addCustom")}</DialogTitle></DialogHeader>
        <form
          className="flex flex-col gap-3"
          onSubmit={(e) => {
            e.preventDefault();
            const key = name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 40);
            saveCustom.mutate(
              { key: `custom-${key}`, name, countries: [country], docsUrl, adapter: adapter || null },
            { onSuccess: () => { setName(""); setDocsUrl(""); setAdapter(""); onClose(); }, onError: (e2) => setErr(apiErrorMessage(e2, "settings.paymentGateways.failed")) },
            );
          }}
        >
          <p className="text-sm text-muted-foreground">
            {t("settings.paymentGateways.customDescription")}
          </p>
          <Label htmlFor="cp-name">{t("settings.paymentGateways.providerName")}</Label>
          <Input id="cp-name" value={name} onChange={(e) => setName(e.target.value)} required minLength={2} />
          <Label htmlFor="cp-docs">{t("settings.paymentGateways.documentationLink")}</Label>
          <Input id="cp-docs" type="url" value={docsUrl} onChange={(e) => setDocsUrl(e.target.value)} required />
          <Label htmlFor="cp-adapter">{t("settings.paymentGateways.existingIntegration")}</Label>
          <select id="cp-adapter" className={SELECT} value={adapter} onChange={(e) => setAdapter(e.target.value)}>
            <option value="">{t("settings.paymentGateways.noneReference")}</option>
            {adapters.map((a) => <option key={a.key} value={a.key}>{a.name}</option>)}
          </select>
          {err && <p className="text-sm text-destructive" role="alert">{err}</p>}
          <DialogFooter>
          <Button type="button" variant="outline" onClick={onClose}>{t("settings.paymentGateways.cancel")}</Button>
          <Button type="submit" disabled={saveCustom.isPending}>{t("settings.paymentGateways.addProvider")}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function PaymentRow({ r }: { r: GatewayPaymentRow }) {
  const { t } = useI18n();
  const attention = r.status === "NEEDS_REVIEW";
  return (
    <li className="flex flex-col gap-1 py-3">
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
        <span className="font-medium tabular-nums text-foreground">{formatCurrency(fromMinorUnits(r.amountMinor, r.currency), r.currency)}</span>
        <span className={`${PILL} ${attention ? "bg-destructive/10 text-destructive" : r.status === "SUCCEEDED" ? "bg-success/10 text-success" : "bg-secondary text-muted-foreground"}`}>
          {attention && <AlertTriangle className="h-3.5 w-3.5" aria-hidden />}
          {r.status === "SUCCEEDED" && <CheckCircle2 className="h-3.5 w-3.5" aria-hidden />}
          {t(`settings.paymentGateways.payStatus.${({ NEEDS_REVIEW: "needsReview", SUCCEEDED: "paid", CREATED: "waitingCustomer", EXPIRED: "linkExpired", FAILED: "couldNotCreateLink" } as Record<string, string>)[r.status] ?? "couldNotCreateLink"}`)}
        </span>
      </div>
      <p className="text-xs text-muted-foreground">
        {r.provider} · {r.mode === "TEST" ? t("settings.paymentGateways.testPayment") : t("settings.paymentGateways.livePayment")} · <time dateTime={r.createdAt}>{new Date(r.createdAt).toLocaleString()}</time>
      </p>
      {r.note && <p className={`text-sm ${attention ? "text-foreground" : "text-muted-foreground"}`}>{r.note}</p>}
    </li>
  );
}

/** What needs a person comes first; the history sits below it. */
function RecentPayments() {
  const { t } = useI18n();
  const q = useRecentGatewayPayments();
  const rq = useRefundsToReview();
  const badRefunds = rq.data ?? [];
  if (q.isLoading) return <Skeleton className="h-24 w-full" />;
  if (q.isError) return <p className="text-sm text-destructive" role="alert">{t("settings.paymentGateways.couldNotLoad")}</p>;
  const rows = q.data ?? [];
  const review = rows.filter((r) => r.status === "NEEDS_REVIEW");
  return (
    <>
      {badRefunds.length > 0 && (
        <Card className="flex flex-col gap-2 border-destructive/40 p-5" role="region" aria-label={t("settings.paymentGateways.refundsNeedingReview")}>
          <h2 className="flex items-center gap-2 text-[18px] font-medium text-foreground">
            <AlertTriangle className="h-5 w-5 text-destructive" aria-hidden /> {t(`settings.paymentGateways.refundsCount.${badRefunds.length === 1 ? "one" : "other"}`, { count: badRefunds.length })}
          </h2>
          <p className="text-sm text-muted-foreground">
            {t("settings.paymentGateways.refundReviewHelp")}
          </p>
          <ul className="divide-y divide-border text-sm">
            {badRefunds.map((r) => (
              <li key={r.id} className="flex flex-col gap-1 py-3">
                <span className="font-medium tabular-nums">{formatCurrency(fromMinorUnits(r.amountMinor, r.currency), r.currency)} · {r.provider}{r.providerRefundId ? ` · ${r.providerRefundId}` : ""}</span>
                {r.note && <span className="text-muted-foreground">{r.note}</span>}
              </li>
            ))}
          </ul>
        </Card>
      )}
      {review.length > 0 && (
        <Card className="flex flex-col gap-2 border-destructive/40 p-5" role="region" aria-label={t("settings.paymentGateways.paymentsNeedingReview")}>
          <h2 className="flex items-center gap-2 text-[18px] font-medium text-foreground">
            <AlertTriangle className="h-5 w-5 text-destructive" aria-hidden /> {t(`settings.paymentGateways.paymentsCount.${review.length === 1 ? "one" : "other"}`, { count: review.length })}
          </h2>
          <p className="text-sm text-muted-foreground">
            {t("settings.paymentGateways.paymentReviewHelp")}
          </p>
          <ul className="divide-y divide-border">{review.map((r) => <PaymentRow key={r.id} r={r} />)}</ul>
        </Card>
      )}
      <Card className="flex flex-col gap-1 p-5">
        <h2 className="text-[18px] font-medium text-foreground">{t("settings.paymentGateways.recentPayments")}</h2>
        {rows.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            {t("settings.paymentGateways.noPayments")}
          </p>
        ) : (
          <ul className="divide-y divide-border">{rows.map((r) => <PaymentRow key={r.id} r={r} />)}</ul>
        )}
      </Card>
    </>
  );
}

export default function PaymentGatewaysPage() {
  const { t } = useI18n();
  const conns = useGatewayConnections();
  const saved = conns.data?.[0]?.country ?? "";
  const [picked, setPicked] = useState<string | null>(null);
  const country = picked ?? saved;
  const catalog = useGatewayCatalog(country);
  const options = useMemo(() => countryOptions(), []);
  const [customOpen, setCustomOpen] = useState(false);
  const [openKey, setOpenKey] = useState<string | null>(null);

  return (
    <div className="flex flex-col gap-5">
      <SettingsTabs />
      <header className="flex flex-col gap-1">
        <h1 className="text-[24px] font-semibold text-foreground">{t("settings.paymentGateways.title")}</h1>
        <p className="text-sm text-muted-foreground">{t("settings.paymentGateways.subtitle")}</p>
      </header>

      <Card className="flex flex-col gap-3 p-5">
        <h2 className="text-[18px] font-medium text-foreground">{t("settings.paymentGateways.businessLocation")}</h2>
        <Label htmlFor="gw-country" className="sr-only">{t("settings.paymentGateways.businessCountry")}</Label>
        <select id="gw-country" className={SELECT} value={country} onChange={(e) => setPicked(e.target.value)}>
          <option value="" disabled>{t("settings.paymentGateways.chooseCountry")}</option>
          {options.map((o) => <option key={o.code} value={o.code}>{o.name}</option>)}
        </select>
        <p className="text-xs text-muted-foreground">
          {t("settings.paymentGateways.countryHelp")}
        </p>
      </Card>

      {country && (
        <section className="flex flex-col gap-3" aria-labelledby="gw-choose">
          <h2 id="gw-choose" className="text-[18px] font-medium text-foreground">{t("settings.paymentGateways.chooseGateway")}</h2>
          {catalog.isLoading && <Skeleton className="h-32 w-full" />}
          {catalog.data && (
            <>
              <p className="text-xs text-muted-foreground">
                {t("settings.paymentGateways.listingInfo", { date: catalog.data.researchedAt })}
              </p>
              {catalog.data.providers.length === 0 && (
                <p className="rounded-lg bg-secondary/60 px-3 py-2 text-sm text-muted-foreground">
                  {t("settings.paymentGateways.noGateways")}
                </p>
              )}
              {catalog.data.providers.map((p) => (
                <ProviderSetup key={p.key} p={p} country={country} open={openKey === p.key} onToggle={() => setOpenKey(openKey === p.key ? null : p.key)} />
              ))}
              <div>
                <Button variant="outline" onClick={() => setCustomOpen(true)}>{t("settings.paymentGateways.customProvider")}</Button>
              </div>
              <CustomProviderDialog
                country={country}
                open={customOpen}
                onClose={() => setCustomOpen(false)}
                adapters={catalog.data.providers.filter((p) => p.integrated && !p.custom).map((p) => ({ key: p.key, name: p.name }))}
              />
            </>
          )}
        </section>
      )}

      <RecentPayments />
    </div>
  );
}
