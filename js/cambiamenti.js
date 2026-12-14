// SP04 — cosa è cambiato dall'ultimo acquisto (R1–R6, S12; solo il segnale, che è nel concept): funzioni pure.
// R7–R10 (alternativa in promozione, offerte del prodotto cercato) sono fuori dal concept e non sono nel prototipo.
import { formatEuro, fmt } from './data.js';

export const disponibile = (p) => p.disponibile !== false;

// Il confronto è con l'ordine precedente; se il prodotto non c'era, con l'ultimo ordine che lo contiene (casi limite).
export function ultimoAcquisto(idProdotto, ordini) {
  for (const o of [...ordini].sort((a, b) => b.data.localeCompare(a.data))) {
    const r = o.righe.find((x) => x.idProdotto === idProdotto);
    if (r) return r;
  }
  return null;
}

// R1–R3, R5: tutti i segnali di un prodotto; nessuno se nulla è cambiato. Un prodotto mai comprato ha solo la disponibilità.
// Ogni variazione di prezzo conta, senza soglia (proposta della decisione aperta di SP04).
// R6: è un'informazione, non cambia il carrello. Ogni segnale: { tipo: 'nonDisponibile' | 'salito' | 'sceso' | 'inSconto' | 'scontoFinito', era? }.
export function segnali(prodotto, ordini) {
  const out = disponibile(prodotto) ? [] : [{ tipo: 'nonDisponibile' }];
  const prima = ultimoAcquisto(prodotto.id, ordini);
  if (!prima) return out;
  if (Math.abs(prima.prezzo - prodotto.prezzo) >= 0.005) {
    out.push({ tipo: prodotto.prezzo > prima.prezzo ? 'salito' : 'sceso', era: prima.prezzo });
  }
  if (prodotto.sconto && !prima.sconto) out.push({ tipo: 'inSconto' });
  if (!prodotto.sconto && prima.sconto) out.push({ tipo: 'scontoFinito' });
  return out;
}

// Il testo del segnale, dalle etichette di testi.json (prodotto.segnali).
export const testoSegnale = (s, testi) => fmt(testi[s.tipo], { era: s.era === undefined ? '' : formatEuro(s.era) });

// Il marcatore dei segnali di un prodotto, uguale nella proposta, nel carrello e nella lista base (coerenza 7).
export const htmlSegnali = (lista, testi) => lista.length
  ? `<span class="segnali">${lista.map((s) => `<span class="segnale segnale--${s.tipo}">${testoSegnale(s, testi)}</span>`).join('')}</span>`
  : '';

// M18 (opzione 1): accanto al prezzo solo la freccia ↑ se è salito dall'ultima volta, ↓ se è sceso, con il colore;
// il testo completo resta per chi usa lo screen reader. Sconto iniziato o finito non si dice a parte: si vede dal prezzo.
export function htmlFreccia(lista, testi) {
  const s = lista.find((x) => x.tipo === 'salito' || x.tipo === 'sceso');
  return s ? `<span class="freccia freccia--${s.tipo}" title="${testoSegnale(s, testi)}"><span aria-hidden="true">${s.tipo === 'salito' ? '↑' : '↓'}</span><span class="sr-only">${testoSegnale(s, testi)}</span></span>` : '';
}
