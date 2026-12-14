// SP07 [ipotesi] — spazio per le novità (R1–R5): accanto agli abituali, separati da loro e dalla proposta. Funzioni pure.
import { ultimiAcquisti } from './lista.js';
import { listaBase, ordinaBase } from './abituali.js';
import { disponibile } from './cambiamenti.js';

// R1, R4: fino a `massimo` (servizio.json, segnaposto [N]) prodotti nuovi nei reparti dove l'utente ha un abituale,
// ognuno con l'abituale accanto a cui sta, per il motivo. Ogni novità: { prodotto, accanto }.
// Non sono novità (casi limite): ciò che è già comprato o nel carrello, ciò che è da non proporre più, ciò che non è disponibile.
// Nessuna novità pertinente: un elenco vuoto, non prodotti qualsiasi. Non usa ciò che comprano altri clienti.
// Con `tuttiIReparti` (il carosello "Novità da provare" del riepilogo, Figma review 4) valgono tutti i reparti e non c'è il tetto `massimo`; `accanto` può mancare.
export function novita(dati, stato, { tuttiIReparti = false } = {}) {
  const comprati = ultimiAcquisti(stato.ordini);
  const nelCarrello = new Set(stato.carrello.righe.map((r) => r.idProdotto));
  const accanto = new Map();
  for (const a of ordinaBase(listaBase(dati, stato), 'frequenza')) {
    if (!accanto.has(a.prodotto.categoria)) accanto.set(a.prodotto.categoria, a.prodotto); // l'abituale più frequente del reparto
  }
  return dati.prodotti
    .filter((p) => p.nuovo && !comprati[p.id] && !nelCarrello.has(p.id) && !stato.nonProporre.includes(p.id)
      && disponibile(p) && (tuttiIReparti || accanto.has(p.categoria)))
    .slice(0, tuttiIReparti ? undefined : dati.servizio.novita.massimo)
    .map((p) => ({ prodotto: p, accanto: accanto.get(p.categoria) }));
}
