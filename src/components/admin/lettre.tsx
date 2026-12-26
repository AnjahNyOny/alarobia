"use client";

import { useActionState, useEffect, useRef, useState, useTransition } from "react";
import { useTranslations } from "next-intl";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { createIssue, sendIssueBatch, sendTestIssue, updateIssue } from "@/actions/admin/newsletter";
import { Form, FormAlert, SubmitButton } from "@/components/form";
import { Logo } from "@/components/logo";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { useRouter } from "@/i18n/navigation";
import type { FormState } from "@/lib/form";
import { lettreEnregistree } from "@/lib/lettre";
import { morceaux, SHOP_NAME } from "@/lib/mail/layout";
import { letterParagraphs } from "@/lib/mail/newsletter-mails";
import type { BatchResult } from "@/lib/newsletter-send";
import { ISSUE_BODY_MAX, ISSUE_SUBJECT_MAX } from "@/lib/schemas";
import { cn } from "@/lib/utils";
import { boutonBord, boutonNoir, lienTexte } from "./kit";
import { BigField } from "./product/fields";

/**
 * « Écrire une lettre » : la saisie à gauche, l'aperçu à droite, puis l'essai au vendeur et l'envoi. Une lettre commencée ou
 * envoyée ne se modifie plus : il reste l'avancement et l'aperçu. Textes dans `admin.newsletter`.
 */

type Avancement = { delivered: number; attempted: number; remaining: number };
type Pied = { texte: string; lien: string };

export function EcranLettre({
  issue,
  modifiable = true,
  envoyee,
  avancement,
  plafond,
  pied,
  exact,
}: {
  issue?: { id: string; subject: string; body: string };
  modifiable?: boolean;
  /** Phrase « Envoyée le… », une fois tout parti. */
  envoyee?: string;
  avancement: Avancement;
  /** Lettres par 24 heures (`DAILY_LIMIT`). */
  plafond: number;
  /** Bas de l'e-mail, en français comme l'essai. */
  pied: Pied;
  /** HTML de l'e-mail enregistré, tel qu'il partira. */
  exact?: string;
}) {
  const t = useTranslations("admin.newsletter");
  const [subject, setSubject] = useState(issue?.subject ?? "");
  const [body, setBody] = useState(issue?.body ?? "");
  const [state, action] = useActionState<FormState, FormData>(issue ? updateIssue.bind(null, issue.id) : createIssue, {});
  const [essai, setEssai] = useState<FormState>({});
  const [essaiEnCours, start] = useTransition();
  useEffect(() => {
    if (state.ok && state.message) toast.success(state.message);
  }, [state]);

  const e = state.fieldErrors ?? {};
  // L'essai, l'e-mail exact et l'envoi partent du texte enregistré : bloqués tant que la saisie en diffère.
  const pret = !modifiable || lettreEnregistree({ subject, body }, issue);
  const note = pret ? undefined : "lettre-a-enregistrer";

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-10 pt-6.5 pb-8 md:pt-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:gap-14">
      <div className="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-5.5">
        {modifiable && (
          <Form action={action} className="grid grid-cols-[minmax(0,1fr)] gap-5.5">
            <FormAlert state={{ error: state.error }} />
            <BigField label={t("subject")} name="subject" value={subject} onChange={(ev) => setSubject(ev.target.value)} error={e.subject} maxLength={ISSUE_SUBJECT_MAX} required autoComplete="off" />
            <BigField as="textarea" label={t("body")} name="body" value={body} onChange={(ev) => setBody(ev.target.value)} error={e.body} hint={t("bodyHint")} maxLength={ISSUE_BODY_MAX} required rows={11} />
            <div className="flex flex-wrap gap-2">
              <SubmitButton size="xl" className="text-base font-semibold">
                {pret ? t("saved") : t("save")}
              </SubmitButton>
              <Button
                type="button"
                variant="outline"
                className={boutonBord}
                disabled={!pret || essaiEnCours}
                focusableWhenDisabled
                aria-describedby={note}
                onClick={() => {
                  setEssai({});
                  start(async () => setEssai(await sendTestIssue(issue!.id)));
                }}
              >
                {essaiEnCours && <Loader2 className="animate-spin" aria-hidden />}
                {t("testButton")}
              </Button>
            </div>
            {note && (
              <p id={note} className="text-[1.0625rem] leading-snug">
                {issue ? t("unsavedChanges") : t("unsavedNew")}
              </p>
            )}
            <div role="status" className="text-[1.0625rem] leading-snug empty:hidden">
              {pret && essai.message}
            </div>
            {pret && <FormAlert state={{ error: essai.error }} />}
          </Form>
        )}
        <Envoi issueId={issue?.id} bloque={!pret} note={note} initial={avancement} envoyee={envoyee} plafond={plafond} separe={modifiable} />
      </div>
      <Apercu subject={subject} body={body} pied={pied} exact={exact} bloque={!pret} note={note} />
    </div>
  );
}

/** L'aperçu suit la saisie ; « Voir l'e-mail exact » ouvre le HTML qui partira, tiré du texte enregistré. */
function Apercu({ subject, body, pied, exact, bloque, note }: { subject: string; body: string; pied: Pied; exact?: string; bloque: boolean; note?: string }) {
  const t = useTranslations("admin.newsletter");
  const [ouvert, setOuvert] = useState(false);
  const titreExact = useRef<HTMLHeadingElement>(null);
  const paragraphes = letterParagraphs(body);
  const objet = subject.trim();
  return (
    <section aria-label={t("previewTitle")} className="min-w-0">
      <div className="rounded-[2.75rem] bg-ciel p-5 md:p-8.5">
        <dl className="mb-4 text-[1.0625rem] leading-normal">
          <div>
            <dt className="inline font-bold">{t("previewFrom")}</dt> <dd className="inline">{SHOP_NAME}</dd>
          </div>
          <div className="wrap-anywhere">
            <dt className="inline font-bold">{t("previewSubject")}</dt> <dd className="inline">{objet}</dd>
          </div>
        </dl>
        <div lang="fr" className="rounded-lg bg-white px-5 py-6 text-[1.0625rem] leading-[1.45] wrap-anywhere md:p-8.5">
          <Logo variant="noir" name="" className="h-11" />
          {objet && <p className="display mt-6 text-[2.125rem] leading-[0.95] md:text-[2.625rem]">{objet}</p>}
          <div className="mt-4.5 grid grid-cols-[minmax(0,1fr)] gap-6">
            {paragraphes.map((p, i) => (
              <p key={i} className="whitespace-pre-line">
                {morceaux(p).map((m, j) =>
                  m.lien ? (
                    <span key={j} className="underline underline-offset-2">
                      {m.texte}
                    </span>
                  ) : (
                    m.texte
                  ),
                )}
              </p>
            ))}
            {!objet && paragraphes.length === 0 && <p className="text-muted-foreground">{t("previewEmpty")}</p>}
          </div>
          <p className="mt-7 text-[0.9375rem] text-muted-foreground">
            {pied.texte} <span className="underline">{pied.lien}</span>
          </p>
        </div>
      </div>
      <p className="mt-3.5 text-[0.9375rem] text-muted-foreground">{t("previewFooter")}</p>
      {exact && (
        <>
          <button type="button" className={cn(lienTexte, "mt-1 disabled:cursor-default disabled:text-muted-foreground disabled:no-underline")} disabled={bloque} aria-describedby={note} onClick={() => setOuvert(true)}>
            {t("exactButton")}
          </button>
          <Dialog open={ouvert} onOpenChange={setOuvert}>
            {/* Focus au titre : dans le cadre isolé, Échap ne fermerait plus la fenêtre. */}
            <DialogContent initialFocus={titreExact} className="max-h-[calc(100dvh-2rem)] grid-cols-[minmax(0,1fr)] grid-rows-[auto_auto_minmax(0,1fr)] gap-2 sm:max-w-160">
              <DialogTitle ref={titreExact} tabIndex={-1} className="pr-10 text-lg font-bold">{t("exactTitle")}</DialogTitle>
              <DialogDescription className="text-[0.9375rem]">{t("previewFooter")}</DialogDescription>
              {/* sandbox vide : ni script, ni formulaire, ni navigation. Le HTML est déjà échappé (layout.ts). */}
              <iframe title={t("previewFrame", { subject })} sandbox="" srcDoc={exact} className="h-[70dvh] min-h-0 w-full rounded-lg border bg-white" />
            </DialogContent>
          </Dialog>
        </>
      )}
    </section>
  );
}

const fort = "text-[1.375rem] leading-tight font-bold tracking-[-0.02em]";

/**
 * Envoi aux inscrits confirmés, par lots : `sendIssueBatch` est rappelée tant qu'il reste des adresses et qu'elle ne s'est
 * pas arrêtée (plafond, refus de Gmail). Quitter la page arrête la boucle ; la base sait où l'envoi en était, « Reprendre
 * l'envoi » repart de là sans doublon. La page est relue pendant l'envoi : ce composant doit garder sa place dans l'arbre.
 */
function Envoi({ issueId, bloque, note, initial, envoyee, plafond, separe }: { issueId?: string; bloque: boolean; note?: string; initial: Avancement; envoyee?: string; plafond: number; separe: boolean }) {
  const t = useTranslations("admin.newsletter");
  const router = useRouter();
  const [progress, setProgress] = useState(initial);
  const [running, setRunning] = useState(false);
  const [stopped, setStopped] = useState<BatchResult["stopped"]>();
  const [demande, setDemande] = useState(false);
  const alive = useRef(true);
  const question = useRef<HTMLParagraphElement>(null);
  const bouton = useRef<HTMLButtonElement>(null);
  const suite = useRef<HTMLDivElement>(null);

  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);
  // La question remplace le bouton : le focus la suit, sinon il retomberait sur la page.
  useEffect(() => {
    if (demande) question.current?.focus();
  }, [demande]);

  async function run() {
    setDemande(false);
    setRunning(true);
    setStopped(undefined);
    requestAnimationFrame(() => suite.current?.focus());
    let current = progress;
    let result: BatchResult;
    do {
      try {
        result = await sendIssueBatch(issueId!);
      } catch {
        // Réseau coupé, session expirée : la base n'a rien perdu, on s'arrête comme sur un refus.
        result = { sent: 0, remaining: current.remaining, stopped: "error" };
      }
      if (!alive.current) return;
      // Un arrêt imprévu ne connaît pas le reste : on garde le dernier compte.
      const remaining = result.stopped === "error" && result.sent === 0 ? current.remaining : result.remaining;
      current = { delivered: current.delivered + result.sent, attempted: current.attempted + result.sent, remaining };
      setProgress(current);
    } while (!result.stopped && result.remaining > 0 && alive.current);
    setRunning(false);
    setStopped(result.stopped);
    if (!result.stopped && result.remaining === 0) router.refresh();
  }

  const total = progress.attempted + progress.remaining;
  const started = progress.attempted > 0;
  const finished = !running && !stopped && started && progress.remaining === 0;
  const message = stopped === "quota" ? t("stoppedQuota") : stopped === "error" ? t("stoppedError") : running ? t("sending") : started && !finished ? t("paused") : null;

  // Le compte affiché avant l'envoi suit la page : une adresse a pu être confirmée depuis.
  const destinataires = started || running ? progress.remaining : initial.remaining;

  return (
    <div className={cn("grid min-w-0 gap-4", separe && "border-t-2 border-foreground pt-5.5")}>
      <div ref={suite} tabIndex={-1} className="grid gap-4 rounded-sm empty:hidden">
        {envoyee ? (
          <p id="lettre-envoyee" className={fort}>
            {envoyee}
          </p>
        ) : (
          (started || running) && (
            <>
              <p className={cn(fort, "tabular-nums")} role="status">
                {finished ? t("done", { count: progress.delivered }) : t("progress", { sent: progress.delivered, total })}
              </p>
              <div role="progressbar" aria-label={t("sendTitle")} aria-valuemin={0} aria-valuemax={total} aria-valuenow={progress.delivered} className="h-3 overflow-hidden rounded-full bg-[#e4e4e4]">
                <div className="h-full rounded-full bg-foreground motion-safe:transition-[width] motion-safe:duration-500" style={{ width: `${total ? (progress.delivered / total) * 100 : 0}%` }} />
              </div>
            </>
          )
        )}
        {!envoyee && message && (
          <p role={stopped ? "alert" : undefined} className={cn("text-[1.0625rem] leading-snug", stopped && "rounded-[1.6rem] bg-orange px-5 py-4 font-medium")}>
            {message}
          </p>
        )}
      </div>
      {envoyee || running || finished ? null : started ? (
        <Button type="button" className={cn(boutonNoir, "h-14 w-full text-[1.0625rem]")} onClick={run}>
          {t("resume")}
        </Button>
      ) : destinataires === 0 ? (
        <p className="text-[1.0625rem] leading-snug">{t("noRecipients")}</p>
      ) : demande && !bloque ? (
        <div role="group" aria-labelledby="envoi-question">
          <p id="envoi-question" ref={question} tabIndex={-1} className={fort}>
            {t("sendQuestion", { count: destinataires })}
          </p>
          <p className="mt-1.5 text-[1.0625rem] leading-snug">
            {t("sendWarning")}
            {destinataires > plafond && ` ${t("sendLimit", { count: plafond })}`}
          </p>
          <div className="mt-4 flex flex-wrap gap-2">
            <Button type="button" className={boutonNoir} onClick={run}>
              {t("sendYes")}
            </Button>
            <Button
              type="button"
              variant="outline"
              className={boutonBord}
              onClick={() => {
                setDemande(false);
                requestAnimationFrame(() => bouton.current?.focus());
              }}
            >
              {t("sendNo")}
            </Button>
          </div>
        </div>
      ) : (
        <Button ref={bouton} type="button" className={cn(boutonNoir, "h-auto min-h-14 w-full py-3 text-[1.0625rem] whitespace-normal")} disabled={bloque} focusableWhenDisabled aria-describedby={note} onClick={() => setDemande(true)}>
          {t("sendButton", { count: destinataires })}
        </Button>
      )}
    </div>
  );
}
