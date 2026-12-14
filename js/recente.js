// SP05 — comprato di recente (R1–R5): quando l'utente aggiunge un prodotto già comprato, il servizio dice quando e quanto.
// Funzioni pure. L'informazione non blocca e non cambia nulla (R3).
import { norm } from './lista.js';
import { dataSuccessiva } from './proposta.js';
import { fmt, formatData } from './data.js';

const giorniTra = (da, a) => Math.round((new Date(`${a}T12:00:00Z`) - new Date(`${da}T12:00:00Z`)) / 86400000);

// R1–R2: { data, quantita } dell'ultimo acquisto, solo se è più recente di `giorni` (servizio.json); altrimenti null.
// Lo stesso prodotto, non un altro formato (casi limite). Il ritmo di SP02 (R2) non c'è ancora: vale solo la soglia.
// "Oggi" è il giorno simulato della prossima spesa (dataSuccessiva).
export function compratoDiRecente(idProdotto, ordini, { giorni }) {
  const oggi = dataSuccessiva(ordini);
  for (const o of [...ordini].sort((a, b) => b.data.localeCompare(a.data))) {
    const r = o.righe.find((x) => x.idProdotto === idProdotto);
    if (r) return giorniTra(o.data, oggi) <= giorni ? { data: o.data, quantita: r.quantita } : null;
  }
  return null; // mai comprato: il servizio non dice nulla
}

export const testoRecente = (info, testo, prodotto = '') => fmt(testo, { data: formatData(info.data), n: info.quantita, prodotto });

// R4: il prodotto in cui una voce appena segnata è entrata nel carrello (SP01 R4), se c'è.
export function prodottoDellaVoce(stato, testo) {
  const voce = stato.lista.find((v) => norm(v.testo) === norm(testo));
  return voce && stato.carrello.righe.find((r) => r.idVoci.includes(voce.id))?.idProdotto;
}

// Il messaggio dopo un'aggiunta fatta dall'utente ("Aggiungi prodotto", suggerimenti del riepilogo): "aggiunto" più, se serve, SP05.
export function avvisoAggiunta(prodotto, n, stato, { servizio, testi }) {
  const info = compratoDiRecente(prodotto.id, stato.ordini, servizio.compratoDiRecente);
  return [fmt(testi.aggiungi.aggiunto, { prodotto: prodotto.nome, n }), info && testoRecente(info, testi.recente)].filter(Boolean).join(' ');
}
