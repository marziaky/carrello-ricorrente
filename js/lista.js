// SP01 — logica simulata della lista collegata al carrello (SP00, R3): funzioni pure, nessuna UI.

export const norm = (s) => s.trim().toLowerCase().replace(/\s+/g, ' ');

// Data dell'ultimo ordine in cui compare ogni prodotto: { p008: '2026-11-04', … }.
export function ultimiAcquisti(ordini) {
  const date = {};
  for (const o of ordini) {
    for (const r of o.righe) if (!(date[r.idProdotto] >= o.data)) date[r.idProdotto] = o.data;
  }
  return date;
}

// R6–R7: prodotti che corrispondono a una voce, il comprato più di recente per primo.
// shortcut: corrispondenza per parole contenute nel nome; basta per i dati mock, non per un catalogo vero.
export function corrispondenti(testo, prodotti, acquisti) {
  const t = norm(testo);
  const esatto = prodotti.find((p) => norm(p.nome) === t);
  if (esatto) return [esatto];
  const parole = t.split(' ');
  return prodotti
    .filter((p) => parole.every((w) => norm(p.nome).includes(w)))
    .sort((a, b) => (acquisti[b.id] ?? '').localeCompare(acquisti[a.id] ?? ''));
}

// BL04: se nessun prodotto contiene tutte le parole della voce, i più simili: quelli che ne contengono almeno una (anche al singolare/plurale),
// prima chi ne ha di più, a parità il comprato più di recente. Vuoto = nel catalogo non c'è niente di simile.
// shortcut: somiglianza per parole e radice (ultima lettera tolta); un catalogo vero userebbe categorie e sinonimi.
export function simili(testo, prodotti, acquisti) {
  const radici = norm(testo).split(' ').filter((w) => w.length > 2).map((w) => (w.length > 4 ? w.slice(0, -1) : w));
  const punti = (p) => radici.filter((r) => (' ' + norm(p.nome)).includes(' ' + r)).length; // la radice deve aprire una parola: "secc" non è in "Prosecco"
  return prodotti
    .filter((p) => punti(p))
    .sort((a, b) => punti(b) - punti(a) || (acquisti[b.id] ?? '').localeCompare(acquisti[a.id] ?? ''));
}

// Stato condiviso (architettura-informazione.md): { lista, ordini, carrello: { righe: [{ idProdotto, quantita, idVoci }] },
// propostaPronta, quantita, tolti, nonProporre } — gli ultimi tre sono la memoria delle correzioni di SP02 (proposta.js).
export const inComposizione = (stato) => stato.carrello.righe.length > 0;

// R1–R4: segna le voci; con un carrello in composizione la voce entra direttamente lì (R4).
// Cambia lo stato; restituisce i testi che c'erano già nella lista.
// `scelte` ({ testo: idProdotto }, facoltativo): il prodotto già scelto per la voce, dalle card delle voci lette.
export function segnaVoci(stato, testi, prodotti, scelte = {}) {
  const gia = [];
  for (const testo of testi) {
    const esistente = stato.lista.find((v) => norm(v.testo) === norm(testo));
    if (esistente?.tolta) { esistente.tolta = false; continue; }
    if (esistente) { gia.push(testo); continue; }
    const voce = { id: crypto.randomUUID(), testo };
    if (scelte[testo]) voce.idProdotto = scelte[testo];
    stato.lista.push(voce);
    if (!inComposizione(stato)) continue; // R5: andrà nella proposta
    const prodotto = prodotti.find((p) => p.id === voce.idProdotto) ?? corrispondenti(testo, prodotti, ultimiAcquisti(stato.ordini))[0];
    if (!prodotto) continue; // R8: resta nella lista, da completare
    const riga = stato.carrello.righe.find((r) => r.idProdotto === prodotto.id);
    if (riga) riga.idVoci.push(voce.id); // il prodotto resta uno, segnato come dalla lista
    else stato.carrello.righe.push({ idProdotto: prodotto.id, quantita: 1, idVoci: [voce.id] }); // R10
  }
  return gia;
}

// Dove è andata una voce, l'unica cosa che la lista mostra accanto al testo.
export function statoVoce(voce, stato, prodotti) {
  if (stato.carrello.righe.some((r) => r.idVoci.includes(voce.id))) return 'carrello';
  if (!voce.idProdotto && !corrispondenti(voce.testo, prodotti, {}).length) return 'daCompletare';
  return stato.propostaPronta ? 'proposta' : 'prossima';
}
