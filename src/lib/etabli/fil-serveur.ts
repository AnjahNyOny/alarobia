import "server-only";
import affiche from "./glyphes/affiche.json";
import baseball from "./glyphes/baseball.json";
import bd from "./glyphes/bd.json";
import beignet from "./glyphes/beignet.json";
import bloc from "./glyphes/bloc.json";
import bulles from "./glyphes/bulles.json";
import calligraphie from "./glyphes/calligraphie.json";
import cyber from "./glyphes/cyber.json";
import disco from "./glyphes/disco.json";
import elegante from "./glyphes/elegante.json";
import enseigne from "./glyphes/enseigne.json";
import festival from "./glyphes/festival.json";
import gothique from "./glyphes/gothique.json";
import groovy from "./glyphes/groovy.json";
import haute from "./glyphes/haute.json";
import manuscrite from "./glyphes/manuscrite.json";
import marqueur from "./glyphes/marqueur.json";
import pixel from "./glyphes/pixel.json";
import ronde from "./glyphes/ronde.json";
import tropical from "./glyphes/tropical.json";
import western from "./glyphes/western.json";
import type { ClePolice } from "@/lib/creations/polices";
import { enregistrerGlyphes } from "./fil";
import type { TableGlyphes } from "./glyphes";

/**
 * Mesure du fil sur le serveur : toutes les tables de lettres sont là dès l'import, sans attente. Tout module du serveur
 * qui calcule un prix de broderie importe ce fichier (`import "@/lib/etabli/fil-serveur"` suffit), jamais le navigateur :
 * les tables pèsent plusieurs centaines de kilo-octets. Le type exige toutes les polices : une oubliée ferait échouer
 * l'ajout au panier de chaque création brodée qui l'emploie.
 */
const TOUTES: Record<ClePolice, TableGlyphes> = { enseigne, groovy, tropical, festival, calligraphie, manuscrite, bd, marqueur, western, bulles, disco, pixel, gothique, affiche, ronde, cyber, haute, bloc, baseball, beignet, elegante };
enregistrerGlyphes(TOUTES);

export { mesurerFil, type Fil } from "./fil";
