// Relais HTTPS local devant le serveur de test, pour WebKit (playwright.safari.config.ts).
//
// Les cookies du panier et de la session portent `Secure` en production. Chrome les accepte sur http://localhost,
// Safari non : sans HTTPS, le panier resterait vide et la connexion serait perdue. Certificat jetable, créé au démarrage.
//
//   node e2e/relais-https.mjs <port https> <port http>
import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import http from "node:http";
import https from "node:https";
import { tmpdir } from "node:os";
import path from "node:path";

// Une adresse au hasard par requête : les limites de débit, comptées par adresse, ont leurs propres tests.
const octet = () => 1 + Math.floor(Math.random() * 250);

const [ecoute, cible] = process.argv.slice(2).map(Number);
const dossier = mkdtempSync(path.join(tmpdir(), "alarobia-https-"));
const cle = path.join(dossier, "cle.pem");
const certificat = path.join(dossier, "certificat.pem");
execFileSync("openssl", ["req", "-x509", "-newkey", "rsa:2048", "-nodes", "-days", "2", "-subj", "/CN=localhost", "-keyout", cle, "-out", certificat], { stdio: "ignore" });
const tls = { key: readFileSync(cle), cert: readFileSync(certificat) };
rmSync(dossier, { recursive: true });

https
  .createServer(tls, (req, res) => {
    const headers = { ...req.headers, "x-forwarded-proto": "https", "x-forwarded-for": `10.${octet()}.${octet()}.${octet()}` };
    const vers = http.request({ host: "localhost", port: cible, method: req.method, path: req.url, headers }, (r) => {
      res.writeHead(r.statusCode ?? 502, r.headers);
      r.pipe(res);
    });
    vers.on("error", () => (res.headersSent ? res.destroy() : res.writeHead(502).end()));
    req.pipe(vers);
  })
  .listen(ecoute);
