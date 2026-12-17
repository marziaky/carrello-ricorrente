// SP02 — logica simulata della proposta di carrello e della revisione per eccezione (SP00, R3): funzioni su dati e stato, nessuna UI.
// Lo stato è quello condiviso descritto in lista.js; la memoria delle correzioni è:
//   quantita    { idProdotto: n }  quantità cambiate, valgono solo per questo ordine (R12)
//   tolti       [{ idProdotto, idVoci, perSempre, striscia? }]  i gesti "togli da questo ordine" e "non proporre più" della revisione in corso;
//               `striscia`: tolto con un gesto sulla riga, resta al suo posto con la scelta "Non proporre più" / "Annulla" (BL02)
//   nonProporre [idProdotto]  esclusi dalle proposte successive (R9), uno solo per l'account: vale anche nelle varianti
//   riproponi   [idProdotto]  tolti solo dall'ordine inviato, tornano nella proposta successiva (R8)
// e, per SP08, da dove parte la proposta:
//   origine     null (la spesa abituale) o l'id di una variante (una lista con `variante: true` in liste.json)
//   memoriaVarianti { idVariante: { riproponi } }  i tolti solo da un ordine di variante tornano nella variante (SP08 R4)
import { norm, corrispondenti, ultimiAcquisti } from './lista.js';
import { listaBase } from './abituali.js';
import { disponibile } from './cambiamenti.js';

const perData = (ordini) => [...ordini].sort((a, b) => b.data.localeCompare(a.data));

// Glossario: l'ultimo ordine inviato che non è fuori dal solito. Un ordine di variante è `diverso` (SP08 R4): non diventa
// l'ordine precedente e non conta per gli abituali (abituali.js), così non cambia la spesa abituale.
export const ordinePrecedente = (ordini) => perData(ordini).find((o) => !o.diverso);

const memoria = (stato) => (stato.origine
  ? (stato.memoriaVarianti[stato.origine] ??= { riproponi: [] })
  : stato);

// R1: ordine precedente + abituali degli ordini + voci della lista (SP01 R5–R10). R4: unità minima. R7–R9: senza i prodotti tolti.
// SP08 R1–R2: se l'utente parte da una variante, la base è la variante, con le stesse regole e la memoria della variante.
// SP08 R4 (decisione dell'autrice del 25/11/2026): "non proporre più" vale ovunque, dall'abituale e dalle varianti.
// Un prodotto da non proporre più entra se l'utente lo segna nella lista (casi limite; coerenza 5).
// Ogni riga: { prodotto, quantita, voce?, altreVoci?, alternative?, motivo?, daCompletare? }.
export function componiProposta(dati, stato) {
  const { prodotti } = dati;
  const byId = Object.fromEntries(prodotti.map((p) => [p.id, p]));
  const acquisti = ultimiAcquisti(stato.ordini);
  const m = memoria(stato);
  const fuori = new Set([...stato.nonProporre, ...stato.tolti.map((t) => t.idProdotto)]);
  const variante = stato.origine && dati.liste.find((l) => l.id === stato.origine);
  const quantita = (id) => stato.quantita[id] ?? 1; // R6: si conferma l'unità minima o la si cambia con un gesto
  const base = new Set(variante ? [...variante.righe.map((r) => r.idProdotto), ...m.riproponi] : [
    ...(ordinePrecedente(stato.ordini)?.righe.map((r) => r.idProdotto) ?? []),
    // scelta dell'autrice del 22/11/2026: le liste salvate restano nella lista base (SP03), non entrano nella proposta
    ...listaBase(dati, stato).filter((a) => a.provenienze.some((p) => p.tipo === 'ordini')).map((a) => a.prodotto.id),
    ...stato.riproponi,
  ]);
  const righe = [...base]
    .filter((id) => byId[id] && !fuori.has(id))
    .map((id) => ({ prodotto: byId[id], quantita: quantita(id) }));

  // la voce già entrata nel carrello (SP01 R4) non compare anche qui: il prodotto compare una volta (coerenza 2)
  const nelCarrello = new Set(stato.carrello.righe.flatMap((r) => r.idVoci));
  for (const voce of stato.lista.filter((v) => !v.tolta && !nelCarrello.has(v.id))) {
    const alternative = corrispondenti(voce.testo, prodotti, acquisti);
    const prodotto = byId[voce.idProdotto] ?? alternative[0];
    if (!prodotto) { righe.push({ voce, daCompletare: true }); continue; } // SP01 R8

    const esistente = righe.find((r) => r.prodotto?.id === prodotto.id);
    if (esistente) { // compare una volta sola, segnato come dalla lista
      esistente.voce ??= voce;
      esistente.altreVoci = [...(esistente.altreVoci ?? []), voce].filter((v) => v !== esistente.voce);
      continue;
    }

    const preciso = norm(prodotto.nome) === norm(voce.testo) || voce.idProdotto; // SP01 R6: nessun motivo da dare
    righe.push({
      prodotto,
      quantita: quantita(prodotto.id),
      voce,
      alternative: voce.idProdotto ? undefined : alternative, // BL04: scelto dalle card delle voci = già confermato, nessun "Cambia" nel carrello
      motivo: preciso ? null : (acquisti[prodotto.id] ? 'comprato' : 'catalogo'),
    });
  }
  return righe;
}

// R7: "togli da questo ordine" (perSempre false) o "non proporre più" (true). Le voci del prodotto escono con lui.
export function togliProdotto(stato, idProdotto, idVoci, perSempre, striscia = false) {
  stato.tolti = stato.tolti.filter((t) => t.idProdotto !== idProdotto);
  stato.tolti.push({ idProdotto, idVoci, perSempre, striscia, nuova: striscia }); // `nuova`: la striscia entra con l'animazione, una volta sola
  stato.lista.filter((v) => idVoci.includes(v.id)).forEach((v) => { v.tolta = true; });
}

// R10: fino all'invio ogni gesto si annulla; il prodotto torna con le sue voci.
export function rimettiProdotto(stato, idProdotto) {
  const tolto = stato.tolti.find((t) => t.idProdotto === idProdotto);
  stato.tolti = stato.tolti.filter((t) => t !== tolto);
  stato.lista.filter((v) => tolto?.idVoci.includes(v.id)).forEach((v) => { v.tolta = false; });
}

// R7 in due passi (decisione dell'autrice del 25/11/2026): sulla riga si toglie solo da questo ordine;
// "non proporre più" si sceglie dopo, sul prodotto tolto. Restano i tre gesti, nello stesso luogo.
export function nonProporrePiu(stato, idProdotto) {
  const tolto = stato.tolti.find((t) => t.idProdotto === idProdotto);
  if (tolto) { tolto.perSempre = true; tolto.striscia = false; }
}

// BL02 (decisione dell'autrice del 15/12/2026): il prodotto tolto con un gesto sulla riga resta al suo posto come striscia
// con "Non proporre più" e "Annulla"; sparisce da sola dopo un po' (la schermata la toglie) e il prodotto resta tra i Tolti.
// Le righe sono quelle della proposta più le strisce (`striscia: true`, `entra: true` la prima volta), che non contano nel totale.
export function componiConStrisce(dati, stato) {
  const strisce = stato.tolti.filter((t) => t.striscia);
  const come = { ...stato,
    tolti: stato.tolti.filter((t) => !t.striscia),
    lista: stato.lista.map((v) => (strisce.some((t) => t.idVoci.includes(v.id)) ? { ...v, tolta: false } : v)) };
  return componiProposta(dati, come).map((r) => {
    const s = strisce.find((t) => t.idProdotto === r.prodotto?.id);
    return { ...r, striscia: !!s, entra: !!s?.nuova };
  });
}

// Ciò che si è tolto fino all'invio (R10): i prodotti, e le voci da completare tolte, che non hanno un prodotto.
export function elencoTolti(stato, byId) {
  const legate = new Set(stato.tolti.flatMap((x) => x.idVoci));
  return [
    ...stato.tolti.filter((x) => byId[x.idProdotto] && !x.sostituito).map((x) => ({ idProdotto: x.idProdotto, nome: byId[x.idProdotto].nome, perSempre: x.perSempre })),
    ...stato.lista.filter((v) => v.tolta && !legate.has(v.id)).map((v) => ({ idVoce: v.id, nome: v.testo })),
  ];
}

// R10 dopo "Conferma tutto": dal Carrello il prodotto tolto torna nel carrello, con le sue voci e la quantità scelta.
export function rimettiNelCarrello(stato, idProdotto) {
  const idVoci = stato.tolti.find((t) => t.idProdotto === idProdotto)?.idVoci ?? [];
  rimettiProdotto(stato, idProdotto);
  if (!stato.carrello.righe.some((r) => r.idProdotto === idProdotto)) {
    stato.carrello.righe.push({ idProdotto, quantita: stato.quantita[idProdotto] ?? 1, idVoci });
  }
}

// L3 → L4: "Conferma tutto" (R3) porta nel carrello i prodotti della proposta; un prodotto già nel carrello resta uno.
export function confermaProposta(stato, righe) {
  for (const r of righe.filter((r) => r.prodotto)) {
    const idVoci = [r.voce, ...(r.altreVoci ?? [])].filter(Boolean).map((v) => v.id);
    const esistente = stato.carrello.righe.find((c) => c.idProdotto === r.prodotto.id);
    if (esistente) esistente.idVoci.push(...idVoci);
    else stato.carrello.righe.push({ idProdotto: r.prodotto.id, quantita: r.quantita, idVoci });
  }
  stato.propostaPronta = false;
}

// Il giorno simulato della prossima spesa: 14 giorni dopo l'ultimo ordine (P04 ordina ogni 10–15 giorni).
// È "oggi" per SP05 e la data dell'ordine inviato.
export function dataSuccessiva(ordini) {
  const data = new Date(`${perData(ordini)[0]?.data ?? '2026-11-01'}T12:00:00Z`);
  data.setUTCDate(data.getUTCDate() + 14);
  return data.toISOString().slice(0, 10);
}

// SP01 R3 e SP02 R8, R9, R11, R12: l'ordine entra nello storico e diventa l'ordine precedente della proposta successiva (P7).
// Un prodotto non disponibile non entra nell'ordine: le sue voci restano nella lista (SP04 R3, SP10 casi limite).
// L'ordine registra prezzo e sconto di oggi, il confronto di SP04 per la proposta successiva.
// shortcut: consegna simulata subito, nel giorno di dataSuccessiva.
export function inviaOrdine(stato, prodotti) {
  const byId = Object.fromEntries(prodotti.map((p) => [p.id, p]));
  const ordinati = stato.carrello.righe.filter((r) => byId[r.idProdotto] && disponibile(byId[r.idProdotto]));
  stato.ordini.unshift({
    id: `o-${crypto.randomUUID()}`,
    data: dataSuccessiva(stato.ordini),
    stato: 'inviato', // SP10: integrabile finché non entra in preparazione
    righe: ordinati.map(({ idProdotto, quantita }) =>
      ({ idProdotto, quantita, prezzo: byId[idProdotto].prezzo, ...(byId[idProdotto].sconto && { sconto: true }) })),
    ...(stato.origine && { diverso: true, variante: stato.origine }), // SP08 R4
  });

  const inviate = new Set(ordinati.flatMap((r) => r.idVoci));
  stato.lista = stato.lista.filter((v) => !inviate.has(v.id) && !v.tolta);
  // R9 per tutto l'account; R8 nella memoria da cui è partito l'ordine: l'abituale o la variante (SP08 R4)
  stato.nonProporre = [...new Set([...stato.nonProporre, ...stato.tolti.filter((t) => t.perSempre).map((t) => t.idProdotto)])];
  const m = memoria(stato);
  m.riproponi = stato.tolti.filter((t) => !t.perSempre).map((t) => t.idProdotto);
  stato.origine = null; // la proposta successiva riparte dalla spesa abituale
  stato.tolti = [];
  stato.quantita = {}; // R12: la quantità cambiata non passa all'ordine successivo
  stato.carrello = { righe: [] };
  stato.propostaPronta = true;
}

// M20–M21, M28: un prodotto scelto dall'utente (anche mai comprato) entra nella lista pronta con la quantità scelta.
// Entra come voce con il prodotto già scelto, così segue le regole delle voci (SP01): compare una volta sola, anche
// se era da non proporre più. Se era già nella proposta si somma la quantità; se era tra i tolti, torna.
// Con la proposta già confermata va nel carrello.
export function aggiungiAllaProposta(dati, stato, idProdotto, n = 1) {
  if (!stato.propostaPronta) {
    const riga = stato.carrello.righe.find((r) => r.idProdotto === idProdotto);
    if (riga) riga.quantita += n;
    else stato.carrello.righe.push({ idProdotto, quantita: n, idVoci: [] });
    return;
  }
  rimettiProdotto(stato, idProdotto);
  const prima = componiProposta(dati, stato).find((r) => r.prodotto?.id === idProdotto);
  stato.quantita[idProdotto] = (prima?.quantita ?? 0) + n;
  if (!prima) stato.lista.push({ id: crypto.randomUUID(), testo: dati.prodotti.find((p) => p.id === idProdotto).nome, idProdotto });
}

// M19: le alternative a un prodotto, nello stesso reparto e disponibili, dalla meno cara.
// Dalla review 4, se il prodotto ha una `famiglia` (es. patate) le alternative sono dello stesso tipo, non di tutto il reparto.
export const simili = (prodotto, prodotti) => prodotti
  .filter((p) => (prodotto.famiglia ? p.famiglia === prodotto.famiglia : p.categoria === prodotto.categoria) && p.id !== prodotto.id && disponibile(p))
  .sort((a, b) => a.prezzo - b.prezzo);

// Review 2 R2: "Vedi simile in offerta": UN solo prodotto, della stessa famiglia (stesso tipo, altra marca o altro formato),
// disponibile, in offerta e a un prezzo più basso; il più economico. Nessuno per chi è già in offerta o non ha famiglia.
export const simileInOfferta = (prodotto, prodotti) => prodotto.sconto || !prodotto.famiglia ? undefined : prodotti
  .filter((p) => p.famiglia === prodotto.famiglia && p.id !== prodotto.id && disponibile(p) && p.sconto && p.prezzo < prodotto.prezzo)
  .sort((a, b) => a.prezzo - b.prezzo)[0];

// M19: "Sostituisci" / "Cambia". Sulla riga nata da una voce cambia il prodotto della voce (SP01 R7); altrimenti il prodotto
// esce solo da questo ordine (resta in `tolti` ma non nell'elenco dei Tolti, BL19) e l'altro entra con la stessa quantità.
export function sostituisci(dati, stato, riga, idNuovo) {
  if (riga.voce) {
    riga.voce.idProdotto = idNuovo;
    stato.quantita[idNuovo] = riga.quantita;
    return;
  }
  togliProdotto(stato, riga.prodotto.id, [], false);
  stato.tolti.find((t) => t.idProdotto === riga.prodotto.id).sostituito = true; // BL19: sostituito non è tolto dall'utente, non sta nell'elenco dei Tolti
  aggiungiAllaProposta(dati, stato, idNuovo, riga.quantita);
}
