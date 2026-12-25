type Texte = { subject: string; body: string };

/**
 * La saisie est-elle le texte enregistré ? L'essai et l'envoi partent de la base : l'écran les bloque quand la réponse est
 * non. L'enregistrement nettoie les blancs (`issueSchema`), on compare donc après le même nettoyage.
 */
export function lettreEnregistree(saisie: Texte, enregistree: Texte | undefined): boolean {
  if (!enregistree) return false;
  return saisie.subject.replace(/\s+/g, " ").trim() === enregistree.subject && saisie.body.replace(/\r\n?/g, "\n").trim() === enregistree.body;
}
