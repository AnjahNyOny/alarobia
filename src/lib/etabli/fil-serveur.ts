import "server-only";
import affiche from "./glyphes/affiche.json";
import bd from "./glyphes/bd.json";
import bulles from "./glyphes/bulles.json";
import calligraphie from "./glyphes/calligraphie.json";
import cyber from "./glyphes/cyber.json";
import disco from "./glyphes/disco.json";
import enseigne from "./glyphes/enseigne.json";
import festival from "./glyphes/festival.json";
import gothique from "./glyphes/gothique.json";
import groovy from "./glyphes/groovy.json";
import manuscrite from "./glyphes/manuscrite.json";
import marqueur from "./glyphes/marqueur.json";
import pixel from "./glyphes/pixel.json";
import ronde from "./glyphes/ronde.json";
import tropical from "./glyphes/tropical.json";
import western from "./glyphes/western.json";
import { enregistrerGlyphes } from "./fil";

/**
 * Mesure du fil sur le serveur : toutes les tables de lettres sont là dès l'import, sans attente. Tout module du serveur
 * qui calcule un prix de broderie importe ce fichier (`import "@/lib/etabli/fil-serveur"` suffit), jamais le navigateur :
 * les seize tables pèsent plusieurs centaines de kilo-octets.
 */
enregistrerGlyphes({ enseigne, groovy, tropical, festival, calligraphie, manuscrite, bd, marqueur, western, bulles, disco, pixel, gothique, affiche, ronde, cyber });

export { mesurerFil, type Fil } from "./fil";
