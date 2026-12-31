"use client";

import { createContext, use, useCallback, useDeferredValue, useEffect, useMemo, useReducer, useRef, useState, type ReactNode } from "react";
import { useTranslations } from "next-intl";
import { useRouter } from "@/i18n/navigation";
import { techniquesEmployees } from "@/lib/creations/faces";
import type { CreationClient } from "@/lib/creations/format";
import type { ClePolice } from "@/lib/creations/polices";
import { UNIVERS } from "@/lib/creations/univers";
import { alerte, demarrer, produitCourant, reduire, relireEtat, reprendreCreation, soucis, tailleDe, versCreation, type Action, type Alerte, type CalqueAtelier, type Contexte, type Etat, type Mesurer, type Reprise, type Souci } from "@/lib/etabli/atelier";
import { chargerGlyphes, glyphesPrets } from "@/lib/etabli/fil";
import { devis, type Devis } from "@/lib/etabli/prix";
import type { ProduitEtabli } from "@/lib/etabli/produit";
import { estimateDelivery, type DeliveryDelay } from "@/lib/shipping";
import { makingDays, TECHNIQUES } from "@/lib/techniques";
import { cleBrouillon, enMemoire, garder, relire } from "./brouillon";
import { removeBackground } from "./remove-background";
import { sendBlob, sendImage, type SendError } from "./send-image";

export type Moteur = typeof import("@/lib/creations/moteur");
export type Livraison = {
  /** Aujourd'hui à Madagascar : année, mois (0 à 11), jour. Donné par le serveur, pour que les deux rendus soient les mêmes. */
  aujourdhui: readonly [number, number, number];
  /** Première zone ouverte ; absente si aucune ne l'est. */
  zone: (DeliveryDelay & { nom: string }) | null;
};
type EtatPhoto = { fait: "envoi" | "detourage" | null; erreur: SendError | "detourage" | null };

type Valeur = {
  ctx: Contexte;
  etat: Etat;
  agir: (a: Action) => void;
  produit: ProduitEtabli;
  taille: string;
  currency: string;
  /** Lien pour écrire au vendeur à propos d'un groupe. */
  groupe: string;
  /** Clé du brouillon de la création en cours. */
  cle: string;
  /** Ligne du panier que cette création remplacera. */
  remplace: string | undefined;
  creation: CreationClient;
  /** Prix sans les textes tant que `calcul` est vrai : le fil d'un texte se mesure avec sa police, qui se charge. */
  devis: Devis;
  calcul: boolean;
  livreLe: Date | null;
  /** Où ce délai vaut. */
  zone: string | null;
  moteur: Moteur | null;
  echec: boolean;
  /** À appeler quand une peinture échoue, puis pour la retenter. */
  signalerEchec: () => void;
  reessayer: () => void;
  essai: number;
  /** Polices arrivées : avant elles, une mesure serait fausse. */
  noterPolices: (cles: readonly ClePolice[]) => void;
  mesurer: Mesurer | null;
  alerteDe: (c: CalqueAtelier | null) => Alerte | null;
  soucis: () => Souci[];
  photo: EtatPhoto & { choisir: (fichier: File) => void; detourer: (c: Extract<CalqueAtelier, { type: "photo" }>) => void };
};

const Etabli = createContext<Valeur | null>(null);

export function useEtabli(): Valeur {
  const valeur = use(Etabli);
  if (!valeur) throw new Error("useEtabli doit être utilisé dans EtabliProvider");
  return valeur;
}

type Props = {
  produits: readonly ProduitEtabli[];
  /** Produit de la page. */
  produitId: string;
  /** Ce que l'adresse demande ; `creation` : personnalisation du panier à rouvrir. */
  depart: { perso: string; idee: string; couleur: string; creation: string };
  /** Son contenu ; null si elle n'est plus dans le panier. */
  reprise: Reprise | null;
  currency: string;
  livraison: Livraison;
  groupe: string;
  children: ReactNode;
};

/** Dimensions réelles des photos d'une création ; une photo illisible est laissée de côté. */
async function mesurerPhotos(creation: CreationClient): Promise<Record<string, [number, number]>> {
  const sources = [...new Set([creation.devant, creation.dos].flatMap((f) => f.calques.flatMap((c) => (c.type === "photo" ? [c.source] : []))))];
  const mesures = await Promise.all(
    sources.map(async (source): Promise<[string, [number, number]][]> => {
      const image = new Image();
      image.src = `/uploads/${source}`;
      return image.decode().then(
        () => [[source, [image.naturalWidth, image.naturalHeight]]],
        () => [],
      );
    }),
  );
  return Object.fromEntries(mesures.flat());
}

/** La création en cours, partagée par l'écran de L'établi et par « Le même dessin sur… ». */
export function EtabliProvider({ produits, produitId, depart, reprise, currency, livraison, groupe, children }: Props) {
  const t = useTranslations("etabli");
  const router = useRouter();
  const [prenom, exemple] = [t("prenomRepli"), t("exemple")];
  const ctx = useMemo<Contexte>(() => ({ produits, prenom, exemple }), [produits, prenom, exemple]);
  const cleDuDepart = cleBrouillon(produits.find((p) => p.id === produitId)?.slug ?? "", depart);

  const [etat, agir] = useReducer(
    (e: Etat, a: Action) => reduire(e, a, ctx),
    null,
    () => enMemoire(cleDuDepart) ?? demarrer(ctx, produitId, depart),
  );
  const produit = produitCourant(etat, ctx);
  const cle = produit.id === produitId ? cleDuDepart : cleBrouillon(produit.slug, null);

  // ---- Brouillon : relu une fois la page affichée, puis enregistré à chaque changement.
  const gardee = useRef<{ etat: Etat; cle: string }>({ etat, cle });
  useEffect(() => {
    if (enMemoire(cleDuDepart)) return;
    const brouillon = relireEtat(relire(cleDuDepart), ctx);
    if (brouillon?.dessin.produitId === produitId) return agir({ type: "reprendre", etat: brouillon });
    if (!reprise) return;
    let parti = false;
    mesurerPhotos(reprise.creation).then((pixels) => !parti && agir({ type: "reprendre", etat: reprendreCreation(ctx, produitId, reprise, pixels) }));
    return () => {
      parti = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- à l'arrivée seulement
  }, []);
  useEffect(() => {
    if (gardee.current.etat === etat) return;
    gardee.current = { etat, cle };
    garder(cle, etat);
  }, [etat, cle]);

  // Changer d'objet, ou l'annuler, passe à la fiche de cet objet ; l'écran a déjà changé, seul le bas de page attend.
  useEffect(() => {
    if (produit.id !== produitId) router.replace(`/products/${produit.slug}`, { scroll: false });
  }, [produit.id, produit.slug, produitId, router]);

  // ---- Moteur et polices
  const [moteur, setMoteur] = useState<Moteur | null>(null);
  const [echec, setEchec] = useState(false);
  const [essai, setEssai] = useState(0);
  const signalerEchec = useCallback(() => setEchec(true), []);
  const reessayer = useCallback(() => {
    setEchec(false);
    setEssai((n) => n + 1);
  }, []);
  useEffect(() => {
    let parti = false;
    import("@/lib/creations/moteur").then(
      (m) => !parti && setMoteur(m),
      () => !parti && setEchec(true),
    );
    return () => {
      parti = true;
    };
  }, [essai]);

  const [polices, setPolices] = useState<ReadonlySet<ClePolice>>(new Set());
  const noterPolices = useCallback((cles: readonly ClePolice[]) => setPolices((p) => (cles.every((c) => p.has(c)) ? p : new Set([...p, ...cles]))), []);

  const mesurer = useMemo<Mesurer | null>(() => {
    if (!moteur) return null;
    return (c, L, H) => {
      if (c.type === "univers") return moteur.boite(c, L, H, undefined, { width: UNIVERS[c.design].L, height: UNIVERS[c.design].H });
      const pixels = "pixels" in c ? (c as Extract<CalqueAtelier, { type: "photo" }>).pixels : undefined;
      return moteur.boite(c, L, H, undefined, pixels && { width: pixels[0], height: pixels[1] });
    };
  }, [moteur]);
  const lisible = (c: CalqueAtelier) => c.type !== "texte" || polices.has(c.police);
  const alerteDe = (c: CalqueAtelier | null) => (mesurer && c && etat.dessin.faces[etat.face].every(lisible) ? alerte(etat, ctx, c, mesurer) : null);
  const tousLesSoucis = () => {
    if (!mesurer) return [];
    // Un texte à écrire se signale tout de suite ; les autres défauts se mesurent, donc attendent leur police.
    const lisibles = new Set([...etat.dessin.faces.devant, ...etat.dessin.faces.dos].filter(lisible).map((c) => c.id));
    return soucis(etat, ctx, mesurer).filter((s) => s.alerte.cle === "exemple" || s.alerte.cle === "prenom" || lisibles.has(s.id));
  };

  // ---- Prix et date
  const taille = tailleDe(etat, ctx);
  // Ni la face montrée ni le calque choisi ne changent la création : elle ne se recalcule pas quand on les change.
  const { dessin } = etat;
  const creation = useMemo(() => versCreation({ dessin } as Etat, ctx), [dessin, ctx]);
  const demande = useDeferredValue(useMemo(() => ({ creation, produit, taille }), [creation, produit, taille]));
  const brodes = useMemo(() => {
    const { devant, dos } = demande.creation;
    return [...new Set([devant, dos].flatMap((f) => (f.broderie ? f.calques.flatMap((c) => (c.type === "texte" ? [c.police] : [])) : [])))];
  }, [demande]);
  const [, relancer] = useState(0);
  const calcul = !glyphesPrets(brodes);
  useEffect(() => {
    if (!calcul) return;
    let parti = false;
    chargerGlyphes(brodes).then(
      () => !parti && relancer((n) => n + 1),
      () => !parti && setEchec(true),
    );
    return () => {
      parti = true;
    };
  }, [calcul, brodes, essai]);
  const prix = useMemo(() => {
    const { creation: c, produit: p, taille: t } = demande;
    const sansTexte = (f: CreationClient["devant"]) => ({ ...f, calques: f.calques.filter((x) => x.type !== "texte") });
    return devis(p, calcul ? { ...c, devant: sansTexte(c.devant), dos: sansTexte(c.dos) } : c, t);
  }, [demande, calcul]);

  const livreLe = useMemo(() => {
    if (!livraison.zone) return null;
    const employees = techniquesEmployees(creation);
    const jours = makingDays(produit.techniques, employees.length > 0 ? employees : TECHNIQUES.filter((x) => produit.techniques[x]).slice(0, 1));
    const { minDays, maxDays } = livraison.zone;
    return estimateDelivery(new Date(...livraison.aujourdhui), { minDays: minDays + jours.minDays, maxDays: maxDays + jours.maxDays });
  }, [livraison, creation, produit]);

  // ---- Photos : envoyées tout de suite, pour que la création ne garde que leur nom.
  const [photo, setPhoto] = useState<EtatPhoto>({ fait: null, erreur: null });
  const choisir = useCallback(async (fichier: File) => {
    setPhoto({ fait: "envoi", erreur: null });
    const envoi = await sendImage(fichier);
    setPhoto({ fait: null, erreur: envoi.ok ? null : envoi.error });
    if (envoi.ok) agir({ type: "poserPhoto", photo: { source: envoi.image.name, pixels: [envoi.image.width, envoi.image.height] } });
  }, []);
  const detourer = useCallback(async (c: Extract<CalqueAtelier, { type: "photo" }>) => {
    if (c.detouree) return agir({ type: "decouper", decoupe: "libre" });
    setPhoto({ fait: "detourage", erreur: null });
    try {
      const envoi = await sendBlob(await removeBackground(`/uploads/${c.source}`));
      setPhoto({ fait: null, erreur: envoi.ok ? null : envoi.error });
      if (envoi.ok) agir({ type: "detourer", id: c.id, de: c.source, photo: { source: envoi.image.name, pixels: [envoi.image.width, envoi.image.height] } });
    } catch {
      setPhoto({ fait: null, erreur: "detourage" });
    }
  }, []);

  return (
    <Etabli
      value={{
        ctx, etat, agir, produit, taille, currency, groupe, cle, creation, remplace: (produit.id === produitId && depart.creation) || undefined, devis: prix, calcul, livreLe, zone: livraison.zone?.nom ?? null,
        moteur, echec, signalerEchec, reessayer, essai, noterPolices, mesurer, alerteDe, soucis: tousLesSoucis,
        photo: { ...photo, choisir, detourer },
      }}
    >
      {children}
    </Etabli>
  );
}
