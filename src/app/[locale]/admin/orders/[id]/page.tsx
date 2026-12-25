import type { Metadata } from "next";
import Image from "next/image";
import { CalendarClock, Download, Gift, MessageCircle, MessageSquareText } from "lucide-react";
import { getLocale, getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { notFound } from "next/navigation";
import { cancelOrder, markPaid } from "@/actions/admin/orders";
import { ConfirmAction } from "@/components/admin/actions";
import { OrderCreation, Swatch } from "@/components/admin/order-creation";
import { OrderForm } from "@/components/admin/order-form";
import { Card, PageHeader } from "@/components/admin/ui";
import { OrderStatus } from "@/components/order-status";
import { TotalsRows } from "@/components/store/summary";
import { buttonVariants } from "@/components/ui/button";
import { addressLines } from "@/lib/address";
import { nomClient, telephoneClient } from "@/lib/commande";
import { countImages, fontLabel, isColor, isPrinted, readOrderDesign, resolveColor, sideHasContent } from "@/lib/customization";
import { PRINT_ZONES, printPixels } from "@/lib/customizer/layout";
import { db } from "@/lib/db";
import { lireCreationCommandee } from "@/lib/etabli/commande";
import { formatDate, formatDateTime, formatPrice } from "@/lib/format";
import { translateMail } from "@/lib/mail/translate";
import { customerMessage, notifyLocale, smsLink, whatsappLink } from "@/lib/notify-links";
import { listItemFiles, type ItemFile } from "@/lib/order-files";
import { canCancel } from "@/lib/order-status";
import { isMobileMoney, OPERATOR_NAME, paymentState } from "@/lib/payment";
import { siteBase } from "@/lib/seo";
import { getSettings } from "@/lib/settings";
import { stockColorName, variantLine } from "@/lib/variant-choice";
import { requireAdmin } from "@/lib/auth";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("admin.order");
  return { title: t("metaTitle") };
}

const Phone = ({ number }: { number: string }) => (
  <a href={`tel:${number.replace(/\s/g, "")}`} className="underline-offset-4 hover:underline">{number}</a>
);

export default async function OrderPage({ params }: { params: Promise<{ id: string }> }) {
  await requireAdmin();
  const { id } = await params;
  const [order, { currency }, locale, t, tc, tp, colorName, fontName, sideName, tn, tk] = await Promise.all([
    // Articles triés par identifiant : la route de téléchargement numérote les fichiers dans le même ordre.
    db.order.findUnique({ where: { id }, include: { items: { orderBy: { id: "asc" } }, user: { select: { id: true, name: true } } } }),
    getSettings(),
    getLocale(),
    getTranslations("admin.order"),
    getTranslations("admin.customization"),
    getTranslations("payment"),
    getTranslations("customizer.colors"),
    getTranslations("customizer.fonts"),
    getTranslations("customizer.sides"),
    getTranslations("admin.notify"),
    getTranslations("cart"),
  ]);
  if (!order) notFound();
  const payment = paymentState(order);
  const price = (cents: number) => formatPrice(cents, currency, locale);
  const method = isMobileMoney(order.paymentMethod) ? OPERATOR_NAME[order.paymentMethod] : order.paymentMethod === "COD" ? tp("cod") : order.paymentMethod;
  const reference = (chunks: React.ReactNode) => <span className="font-mono text-foreground">{chunks}</span>;
  const download = (itemId: string, kind: ItemFile) => `/api/admin/orders/${order.id}/items/${itemId}/${kind}`;
  // Pour un cadeau, on écrit à la personne qui offre, jamais à celle qui reçoit.
  const phone = telephoneClient(order);
  // Message au client pour WhatsApp ou SMS : dans la langue de la commande, pas dans celle du back-office.
  const notifyText = customerMessage(order, { translate: translateMail, base: siteBase(), currency });
  const messageLocale = notifyLocale(order);
  const whatsapp = notifyText && whatsappLink(phone, notifyText);
  const sms = notifyText && smsLink(phone, notifyText);

  return (
    <>
      <PageHeader title={t("title", { number: order.number })} description={t("placed", { date: formatDateTime(order.createdAt, locale) })} back={{ href: "/admin/orders", label: t("back") }}>
        {/* Reçoit le focus après « Annuler la commande » (le bouton a disparu) : le nouveau statut est la confirmation lue. */}
        <span id="commande-statut" tabIndex={-1} className="rounded-sm outline-none focus-visible:ring-3 focus-visible:ring-ring/50">
          <OrderStatus status={order.status} />
        </span>
      </PageHeader>
      {order.gift && (
        <div className="mb-4 flex items-start gap-3 rounded-lg border-2 border-foreground bg-jaune px-4 py-3 text-sm text-foreground">
          <Gift className="mt-0.5 size-5 shrink-0" aria-hidden />
          <div className="min-w-0 break-words">
            <p className="text-base font-bold">{t("gift")}</p>
            <p>{t("giftText", { sender: nomClient(order), recipient: order.fullName })}</p>
            {order.giftAnonymous && <p className="font-bold">{t("giftSecret")}</p>}
            {order.giftNoPrices && <p className="font-bold">{t("giftNoPrices")}</p>}
            {order.giftMessage && (
              <figure className="mt-2">
                <figcaption className="font-bold">{t("giftMessage")}</figcaption>
                <blockquote className="mt-1 rounded-md bg-white px-3 py-2 text-base whitespace-pre-line">{order.giftMessage}</blockquote>
              </figure>
            )}
          </div>
        </div>
      )}
      <div className="grid gap-4 lg:grid-cols-[1fr_340px]">
        <div className="grid min-w-0 content-start gap-4">
          <Card title={t("items", { count: order.items.reduce((s, i) => s + i.quantity, 0) })} flush>
            <ul className="divide-y border-t">
              {order.items.map((item) => {
                const name = item.productId ? (
                  <Link href={`/admin/products/${item.productId}`} className="text-sm font-medium underline-offset-4 hover:underline">{item.name}</Link>
                ) : (
                  <p className="text-sm font-medium">{item.name}</p>
                );
                const quantity = (
                  <>
                    <p className="text-[0.8125rem] text-muted-foreground tabular-nums">{item.quantity} × {price(item.priceCents)}</p>
                    {item.makeBy && (
                      <p className="mt-1 flex items-center gap-1.5 text-[0.8125rem] font-medium">
                        <CalendarClock className="size-4 shrink-0" aria-hidden />
                        {t("makeBy", { date: formatDate(item.makeBy, locale, "weekday") })}
                      </p>
                    )}
                  </>
                );
                const total = <p className="text-sm font-medium tabular-nums">{price(item.quantity * item.priceCents)}</p>;
                const commandee = lireCreationCommandee(item.customization);
                if (commandee)
                  return (
                    <OrderCreation
                      key={item.id}
                      item={item}
                      commandee={commandee}
                      download={(kind) => download(item.id, kind)}
                      heading={
                        <div className="flex items-start justify-between gap-4">
                          <div className="min-w-0">
                            {name}
                            {quantity}
                          </div>
                          {total}
                        </div>
                      }
                    />
                  );

                // Ancien outil de personnalisation : les commandes passées restent lisibles.
                const custom = readOrderDesign(item.customization);
                const variantText = variantLine(tk, item.variantLabel, stockColorName(item.variantColor, colorName));

                if (!custom)
                  return (
                    <li key={item.id} data-item={item.id} className="flex items-center gap-4 px-5 py-3">
                      <div className="relative size-12 shrink-0 overflow-hidden rounded-md bg-muted">{item.imageUrl && <Image src={item.imageUrl} alt="" fill sizes="48px" className="object-cover" />}</div>
                      <div className="min-w-0 flex-1">
                        {name}
                        {variantText && <p className="text-[0.8125rem] text-muted-foreground">{variantText}</p>}
                        {quantity}
                      </div>
                      {total}
                    </li>
                  );

                const { template, design, previewBack } = custom;
                const printed = isPrinted(design);
                const zone = PRINT_ZONES[template];
                const pixels = printPixels(template);
                const files = listItemFiles(item);
                const nameId = `article-${item.id}`;
                const hasFront = sideHasContent(design.front);
                const hasBack = sideHasContent(design.back);
                const sidesLabel = hasFront && hasBack ? sideName("both") : sideName(hasFront ? "front" : hasBack ? "back" : design.side);
                const allTexts = [
                  ...design.front.texts.map((tx) => ({ side: "front" as const, ...tx })),
                  ...design.back.texts.map((tx) => ({ side: "back" as const, ...tx })),
                ];
                const totalImages = countImages(design);
                const displayColor = (c: string) => (isColor(c) ? colorName(c) : resolveColor(c).toUpperCase());
                const displayFont = (f: typeof allTexts[number]["font"]) =>
                  f === "enseigne" || f === "ronde" || f === "classique" || f === "manuscrite" ? fontName(f) : fontLabel(f);
                return (
                  <li key={item.id} data-item={item.id} data-customized className="grid gap-4 px-5 py-4 sm:grid-cols-[13rem_minmax(0,1fr)]">
                    <div className="grid gap-2 self-start">
                      <div className="relative aspect-square w-full max-w-64 overflow-hidden rounded-md border bg-muted">
                        {item.imageUrl && <Image src={item.imageUrl} alt={t("custom.preview", { template: tc(`templates.${template}`), side: sidesLabel })} fill sizes="(min-width: 640px) 208px, 256px" className="object-contain" />}
                      </div>
                      {previewBack && (
                        <div className="relative aspect-square w-full max-w-64 overflow-hidden rounded-md border bg-muted">
                          <Image src={`/uploads/${previewBack}`} alt={t("custom.preview", { template: tc(`templates.${template}`), side: sideName("back") })} fill sizes="(min-width: 640px) 208px, 256px" className="object-contain" />
                        </div>
                      )}
                    </div>
                    <div className="grid min-w-0 content-start gap-3">
                      <div className="flex items-start justify-between gap-4">
                        <div id={nameId} className="min-w-0">
                          {name}
                          {quantity}
                        </div>
                        {total}
                      </div>
                      <dl className="grid gap-x-4 gap-y-1.5 text-sm sm:grid-cols-[auto_minmax(0,1fr)] *:min-w-0 [&_dd]:mb-1 sm:[&_dd]:mb-0 [&_dt]:text-muted-foreground">
                        <dt>{t("custom.template")}</dt>
                        <dd>{tc(`templates.${template}`)}</dd>
                        <dt>{t("custom.objectColor")}</dt>
                        <dd><Swatch color={design.color} name={displayColor(design.color)} /></dd>
                        {item.variantLabel && (
                          <>
                            <dt>{t("custom.size")}</dt>
                            <dd className="font-medium">{item.variantLabel}</dd>
                          </>
                        )}
                        <dt>{t("custom.side")}</dt>
                        <dd>{sidesLabel}</dd>
                        {allTexts.map((tx, idx) => (
                          <div key={`${tx.side}-${tx.id}-${idx}`} className="contents">
                            <dt>{allTexts.length > 1 ? `${t("custom.text")} (${sideName(tx.side)})` : t("custom.text")}</dt>
                            <dd className="grid gap-1">
                              <span data-print-text className="w-fit rounded-sm bg-muted px-1.5 py-0.5 text-[0.9375rem] font-medium whitespace-pre-wrap [overflow-wrap:anywhere]">{tx.text}</span>
                              <span className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
                                <span>{displayFont(tx.font)}</span>
                                <Swatch color={tx.color} name={displayColor(tx.color)} />
                                {tx.strokeColor && <span>{t("custom.stroke")} : <Swatch color={tx.strokeColor} name={displayColor(tx.strokeColor)} /></span>}
                              </span>
                            </dd>
                          </div>
                        ))}
                        {totalImages > 0 && (
                          <>
                            <dt>{t("custom.image")}</dt>
                            <dd>{totalImages === 1 ? t("custom.imageSent") : t("custom.imagesSent", { count: totalImages })}</dd>
                          </>
                        )}
                        {printed && (
                          <>
                            <dt>{t("custom.zone")}</dt>
                            <dd className="tabular-nums">{t("custom.zoneSize", zone)}</dd>
                            <dt>{t("custom.file")}</dt>
                            <dd className="tabular-nums">{t("custom.fileSize", pixels)}</dd>
                          </>
                        )}
                      </dl>
                      {printed ? (
                        files.length > 0 && (
                          <div className="flex flex-wrap gap-2">
                            {files.map((f) => {
                              const label =
                                f.kind === "print"
                                  ? t("custom.downloadPrint")
                                  : f.kind === "print-front"
                                    ? t("custom.downloadPrintSide", { side: sideName("front") })
                                    : f.kind === "print-back"
                                      ? t("custom.downloadPrintSide", { side: sideName("back") })
                                      : f.kind === "image"
                                        ? t("custom.downloadImage")
                                        : t("custom.downloadImageN", { n: f.index ?? 1, side: sideName(f.side ?? "front") });
                              return (
                                <a key={f.kind} href={download(item.id, f.kind)} download aria-describedby={nameId} className={buttonVariants({ variant: "outline", size: "md" })}>
                                  <Download aria-hidden />
                                  {label}
                                </a>
                              );
                            })}
                          </div>
                        )
                      ) : (
                        <p className="text-sm text-muted-foreground">{t("custom.colorOnly")}</p>
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>
            <div className="border-t px-5 py-5 sm:ml-auto sm:max-w-xs">
              <TotalsRows subtotalCents={order.subtotalCents} discountCents={order.discountCents} promoCode={order.promoCode} shippingCents={order.shippingCents} totalCents={order.totalCents} currency={currency} />
            </div>
          </Card>
          {order.note && (
            <Card title={t("note")}>
              <p className="text-sm leading-relaxed whitespace-pre-line">{order.note}</p>
            </Card>
          )}
        </div>
        <div className="grid min-w-0 content-start gap-4">
          <Card title={t("processing")}>
            <OrderForm id={order.id} status={order.status} trackingNumber={order.trackingNumber} unpaid={payment === "awaiting" || payment === "declared"} />
            {(order.readyAt || order.shippedAt || order.deliveredAt) && (
              <ul className="mt-4 grid gap-1 text-sm text-muted-foreground">
                {order.readyAt && <li>{t("readyOn", { date: formatDateTime(order.readyAt, locale) })}</li>}
                {order.shippedAt && <li>{t("shippedOn", { date: formatDateTime(order.shippedAt, locale) })}</li>}
                {order.deliveredAt && <li>{t("deliveredOn", { date: formatDateTime(order.deliveredAt, locale) })}</li>}
              </ul>
            )}
            {canCancel(order.status) && (
              // Chemin direct pour annuler, séparé du formulaire : même règle et même remise en stock que la liste « Statut ».
              <div className="-mx-5 mt-5 border-t px-5 pt-4">
                <ConfirmAction
                  action={cancelOrder.bind(null, order.id)}
                  title={t("cancelTitle", { number: order.number })}
                  description={
                    <>
                      <span className="block">{t("cancelDescription")}</span>
                      {/* Mobile Money confirmé : l'argent est chez le vendeur, le site ne peut pas le rendre. Seule chose à faire soi-même : à part. */}
                      {payment === "received" && isMobileMoney(order.paymentMethod) && <span className="mt-2 block font-medium text-foreground">{t("cancelRefund", { amount: price(order.totalCents), method })}</span>}
                    </>
                  }
                  confirmLabel={t("cancelOrder")}
                  cancelLabel={t("cancelKeep")}
                  variant="destructive"
                  size="md"
                  className="w-full"
                  focusAfter="commande-statut"
                >
                  {t("cancelOrder")}
                </ConfirmAction>
              </div>
            )}
          </Card>
          <Card title={t("payment")}>
            <div className="grid gap-3 text-sm">
              <p className="font-medium">
                {method}
                <span className="font-normal text-muted-foreground">, {price(order.totalCents)}</span>
              </p>
              {payment === "awaiting" && <p className="text-muted-foreground">{t("awaiting")}</p>}
              {payment === "declared" && (
                <div>
                  <p className="text-xs font-medium text-muted-foreground">{t("declaredReference")}</p>
                  <p className="mt-1 font-mono text-base break-all">{order.paymentReference}</p>
                  {order.paymentDeclaredAt && <p className="text-muted-foreground">{t("declaredAt", { date: formatDateTime(order.paymentDeclaredAt, locale) })}</p>}
                  <p className="mt-2 text-muted-foreground">{t("declaredCheck")}</p>
                </div>
              )}
              {payment === "received" && (
                // Reçoit le focus après « Paiement reçu » (le bouton a disparu) : c'est la confirmation lue.
                <p id="paiement-etat" tabIndex={-1} className="text-muted-foreground">
                  {isMobileMoney(order.paymentMethod)
                    ? order.paidAt ? t("receivedMobile", { date: formatDateTime(order.paidAt, locale) }) : t("receivedMobileNoDate")
                    : order.paidAt ? t("receivedCod", { date: formatDateTime(order.paidAt, locale) }) : t("receivedCodNoDate")}
                  {order.paymentReference && <> {t.rich("reference", { reference: order.paymentReference, ref: reference })}</>}
                </p>
              )}
              {payment === "onDelivery" && <p className="text-muted-foreground">{t("onDelivery")}</p>}
              {payment === "void" && <p className="text-muted-foreground">{order.paymentReference ? t.rich("closedWithReference", { reference: order.paymentReference, ref: reference }) : t("closed")}</p>}
              {(payment === "awaiting" || payment === "declared") && (
                <ConfirmAction
                  action={markPaid.bind(null, order.id)}
                  title={t("confirmTitle")}
                  description={t("confirmDescription", { amount: price(order.totalCents), method })}
                  confirmLabel={t("markPaid")}
                  cancelLabel={t("cancel")}
                  variant={payment === "declared" ? "default" : "outline"}
                  size="md"
                  danger={false}
                  focusAfter="paiement-etat"
                >
                  {t("markPaid")}
                </ConfirmAction>
              )}
            </div>
          </Card>
          <Card title={t("customer")}>
            <div className="grid gap-4 text-sm">
              <div>
                {order.user ? (
                  <Link href={`/admin/customers/${order.user.id}`} className="font-medium underline-offset-4 hover:underline">{order.user.name}</Link>
                ) : (
                  <p className="font-medium">{nomClient(order)} <span className="font-normal text-muted-foreground">{t("guest")}</span></p>
                )}
                {order.email ? (
                  <p><a href={`mailto:${order.email}`} className="text-muted-foreground underline-offset-4 break-all hover:underline">{order.email}</a></p>
                ) : (
                  <p className="text-muted-foreground">{t("noEmail")}</p>
                )}
              </div>
              <div>
                <p className="text-xs font-medium text-muted-foreground">{t("writeTo")}</p>
                <p className="mt-1"><Phone number={phone} /></p>
              </div>
              <div>
                <p className="text-xs font-medium text-muted-foreground">{t("address")}</p>
                <address className="mt-1 leading-relaxed not-italic">
                  {addressLines({ ...order, phone: null }).map((line) => (
                    <span key={line} className="block">{line}</span>
                  ))}
                </address>
              </div>
              <div>
                <p className="text-xs font-medium text-muted-foreground">{t("callTo")}</p>
                <p className="mt-1"><Phone number={order.phone} /></p>
              </div>
              <div>
                <p className="text-xs font-medium text-muted-foreground">{t("zone")}</p>
                <p className="mt-1">{order.shippingZone}</p>
                {order.estimatedDelivery && <p className="text-muted-foreground">{t("promised", { date: formatDate(order.estimatedDelivery, locale, "weekday") })}</p>}
              </div>
              {notifyText && (
                // Rien ne part d'ici : les liens ouvrent WhatsApp ou l'application SMS du vendeur, message déjà écrit.
                <section aria-labelledby="prevenir-client" className="-mx-5 border-t px-5 pt-4">
                  <h3 id="prevenir-client" className="text-xs font-medium text-muted-foreground">{tn("title")}</h3>
                  {whatsapp && sms ? (
                    <>
                      <div className="mt-2 grid grid-cols-2 gap-2">
                        <a href={whatsapp} target="_blank" rel="noopener noreferrer" className={buttonVariants({ variant: "outline", size: "md" })}>
                          <MessageCircle aria-hidden />
                          {tn("whatsapp")}
                          <span className="sr-only"> {tn("newTab")}</span>
                        </a>
                        <a href={sms} className={buttonVariants({ variant: "outline", size: "md" })}>
                          <MessageSquareText aria-hidden />
                          {tn("sms")}
                        </a>
                      </div>
                      <figure className="mt-3">
                        <blockquote lang={messageLocale} className="rounded-md bg-muted px-3 py-2.5 leading-relaxed whitespace-pre-line [overflow-wrap:anywhere]">{notifyText}</blockquote>
                        <figcaption className="mt-1.5 text-xs text-muted-foreground">{tn("language", { language: tn(`names.${messageLocale}`) })}</figcaption>
                      </figure>
                    </>
                  ) : (
                    <p className="mt-1 text-muted-foreground">{tn("noPhone")}</p>
                  )}
                </section>
              )}
            </div>
          </Card>
        </div>
      </div>
    </>
  );
}
