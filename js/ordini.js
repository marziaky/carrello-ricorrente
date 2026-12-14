// SP10 — logica simulata dell'ordine inviato che si può integrare (SP00, R3): funzioni su dati e stato, nessuna UI.
// Un ordine inviato nella sessione ha `stato`: 'inviato' (integrabile) o 'preparazione'; gli ordini mock senza stato sono consegnati.
import { formatData } from './data.js';
import { norm } from './lista.js';
import { disponibile } from './cambiamenti.js';

// shortcut: si integra l'ordine inviato più recente; se un domani ce ne fossero due aperti, va scelto quale.
export const ordineIntegrabile = (ordini) => ordini.find((o) => o.stato === 'inviato');

// R3: fino a quando si integra — `integrazione.giorniPrima` della consegna, alle `integrazione.ora` (segnaposto in servizio.json).
export function limiteIntegrazione(ordine, { giorniPrima }) {
  const d = new Date(`${ordine.data}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() - giorniPrima);
  return d.toISOString().slice(0, 10);
}

// I valori dei testi di R3: { data } della consegna, { ora } e { limite } fino a cui si integra.
export const valoriIntegrazione = (ordine, { integrazione }) =>
  ({ data: formatData(ordine.data), ora: integrazione.ora, limite: formatData(limiteIntegrazione(ordine, integrazione)) });

// R6 e casi limite: il prodotto che non entra nell'ordine resta nella lista, per l'ordine successivo (SP01).
function tieniNellaLista(stato, prodotto) {
  if (!stato.lista.some((v) => v.idProdotto === prodotto.id || norm(v.testo) === norm(prodotto.nome))) {
    stato.lista.push({ id: crypto.randomUUID(), testo: prodotto.nome, idProdotto: prodotto.id });
  }
}

// R1–R2, R4, R6: chiamata solo alla conferma dell'utente. Nessun importo minimo: non è un nuovo ordine (R4).
// Restituisce l'esito: 'aggiunto', 'quantita' (era già nell'ordine: una in più), 'nonDisponibile' o 'preparazione'.
export function integraOrdine(stato, ordine, prodotto) {
  if (ordine.stato !== 'inviato') { tieniNellaLista(stato, prodotto); return 'preparazione'; }
  if (!disponibile(prodotto)) { tieniNellaLista(stato, prodotto); return 'nonDisponibile'; }
  const riga = ordine.righe.find((r) => r.idProdotto === prodotto.id);
  // decisione aperta di SP10, proposta della specifica: una quantità in più è un'integrazione
  if (riga) { riga.quantita += 1; return 'quantita'; }
  // casi limite: il prodotto aggiunto entra al prezzo di oggi, quelli già nell'ordine non cambiano
  ordine.righe.push({ idProdotto: prodotto.id, quantita: 1, prezzo: prodotto.prezzo, ...(prodotto.sconto && { sconto: true }), aggiunto: true });
  return 'aggiunto';
}
