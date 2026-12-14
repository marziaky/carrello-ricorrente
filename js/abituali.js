// SP03 — logica simulata dei prodotti abituali (SP00, R3): lista base, ricerca nello storico, abituali che mancano.
import { norm, ultimiAcquisti } from './lista.js';
import { disponibile } from './cambiamenti.js';

const perData = (ordini) => [...ordini].sort((a, b) => b.data.localeCompare(a.data));

// R1–R3: un'unica lista base, ogni prodotto una volta sola con tutte le sue provenienze.
// Abituale (glossario): comprato in almeno 3 degli ultimi 6 ordini, oppure salvato in una lista. Niente preferiti: su Esselunga non esistono (modifiche.md M09).
// I prodotti da non proporre più stanno a parte (nonProposti), da cui si fanno tornare (SP02 R9).
// Ogni elemento: { prodotto, provenienze: [{ tipo: 'lista', nome } | { tipo: 'ordini', n, su }], n }.
export function listaBase({ prodotti, servizio, liste }, stato) {
  const { ordini: min, su } = servizio.abituale;
  const conta = {};
  for (const o of perData(stato.ordini.filter((x) => !x.diverso)).slice(0, su)) { // SP08 R4: le varianti non contano
    for (const id of new Set(o.righe.map((r) => r.idProdotto))) conta[id] = (conta[id] ?? 0) + 1;
  }
  const provenienze = {};
  const da = (id, p) => { (provenienze[id] ??= []).push(p); };
  liste.filter((l) => !l.variante).forEach((l) => l.righe.forEach((r) => da(r.idProdotto, { tipo: 'lista', nome: l.nome }))); // SP08 R4
  Object.keys(conta).filter((id) => conta[id] >= min).forEach((id) => da(id, { tipo: 'ordini', n: conta[id], su }));

  const byId = Object.fromEntries(prodotti.map((p) => [p.id, p]));
  return Object.keys(provenienze)
    .filter((id) => byId[id] && !stato.nonProporre.includes(id))
    .map((id) => ({ prodotto: byId[id], provenienze: provenienze[id], n: conta[id] ?? 0 }));
}

// Il criterio della lista base è aperto (decisione del 14/11/2026): il prototipo prova per frequenza e per reparto.
export function ordinaBase(base, criterio) {
  const perNome = (a, b) => a.prodotto.nome.localeCompare(b.prodotto.nome, 'it');
  return [...base].sort(criterio === 'reparto'
    ? (a, b) => a.prodotto.categoria.localeCompare(b.prodotto.categoria) || perNome(a, b)
    : (a, b) => b.n - a.n || perNome(a, b));
}

// R6: per nome tra tutti i prodotti comprati negli ordini passati, il più recente per primo.
export function cercaNelloStorico(testo, prodotti, ordini) {
  const parole = norm(testo).split(' ').filter(Boolean);
  const acquisti = ultimiAcquisti(ordini);
  if (!parole.length) return [];
  return prodotti
    .filter((p) => acquisti[p.id] && parole.every((w) => norm(p.nome).includes(w)))
    .sort((a, b) => acquisti[b.id].localeCompare(acquisti[a.id]));
}

// R5: dove sta già un prodotto, per chi lo vuole aggiungere: 'nonDisponibile' (SP04 R3), 'nelCarrello', 'nellaProposta' o null.
export function doveProdotto(prodotto, stato, idProposta) {
  if (!disponibile(prodotto)) return 'nonDisponibile';
  if (stato.carrello.righe.some((r) => r.idProdotto === prodotto.id)) return 'nelCarrello';
  if (stato.propostaPronta && idProposta.has(prodotto.id)) return 'nellaProposta';
  return null;
}

// R4, R7: con un gesto nel carrello, all'unità minima. Un prodotto già nel carrello non cambia (casi limite).
export function aggiungiAlCarrello(stato, idProdotto) {
  if (stato.carrello.righe.some((r) => r.idProdotto === idProdotto)) return false;
  stato.carrello.righe.push({ idProdotto, quantita: 1, idVoci: [] });
  return true;
}

// R8, R10: gli abituali che non sono nel carrello, senza quelli da non proporre più, quelli tolti in questa revisione
// e quelli non disponibili (casi limite, SP04 R3).
export function abitualiMancanti(dati, stato) {
  const nelCarrello = new Set(stato.carrello.righe.map((r) => r.idProdotto));
  const tolti = new Set(stato.tolti.map((t) => t.idProdotto));
  return listaBase(dati, stato)
    .filter((a) => !nelCarrello.has(a.prodotto.id) && !tolti.has(a.prodotto.id) && disponibile(a.prodotto));
}

// SP02 R9: "proponi di nuovo" un prodotto escluso, dalla lista base (decisione dell'autrice del 21/11/2026).
export function proponiDiNuovo(stato, idProdotto) {
  stato.nonProporre = stato.nonProporre.filter((id) => id !== idProdotto);
}
