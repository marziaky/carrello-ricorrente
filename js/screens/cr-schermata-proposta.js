// SP02 — La tua lista pronta (architettura-informazione.md, L3; modifiche.md M13–M18, M24, M25, M27): proposta di carrello
// e revisione per eccezione (R1–R12), con le voci della lista di SP01 (R5–R10), per reparto e già aperta (M15).
// In cima, fissa sotto la testata, la barra di aggiunta (review 2, al posto di M20): ricerca, foto e lista di testo,
// ognuna nella sua sheet (M21, M22, M28). In basso, fissa, la barra con totale, minimo d'ordine (M25, SP09) e
// "Prosegui", attivo solo dal minimo in su (review 2);
// "Sostituisci" e "Cambia" aprono la sheet dei prodotti simili (M19). Il carrello è uno stato della lista (M26, M29):
// "Prosegui" (e l'icona nella testata) apre la sheet di riepilogo, con i suggerimenti (M30) e l'invio.
// Dopo l'invio, in cima, fino a quando l'ordine si integra (M31, SP10 R3). Proprietà `dati` e `stato`. Emette cr-stato-cambiato.
import { formatEuro, fmt, htmlPrezzo, esc } from '../data.js';
import { componiProposta, componiConStrisce, togliProdotto, rimettiProdotto, confermaProposta, inviaOrdine, nonProporrePiu, elencoTolti, aggiungiAllaProposta, simili, simileInOfferta, sostituisci } from '../proposta.js';
import { segnaVoci } from '../lista.js';
import { segnali, disponibile } from '../cambiamenti.js';
import { compratoDiRecente, testoRecente, avvisoAggiunta } from '../recente.js';
import { perGruppi } from '../gruppi.js';
import { novita } from '../novita.js';
import { ordineIntegrabile, valoriIntegrazione } from '../ordini.js';
import '../components/cr-prodotto.js';
import '../components/cr-aggiungi-prodotto.js';
import '../components/cr-scelta-prodotti.js';
import '../components/cr-confronto-simile.js';
import '../components/cr-scelta-sostituto.js';
import '../components/cr-tolti.js';
import '../components/cr-minimo.js';

const STRISCIA_MS = 6000; // BL02: il tempo per leggere e scegliere; poi il prodotto resta tra i Tolti, dove si può ancora rimettere o non proporre più

const HINT_MS = 900; // BL20: dopo che la lista è comparsa, prima dell'accenno dello swipe

class CrSchermataProposta extends HTMLElement {
  connectedCallback() {
    this.render();
    const su = (nome, fn) => this.addEventListener(nome, (e) => { fn(e.detail); this.ridisegna(e.detail.idProdotto); });
    su('cr-quantita-cambiata', ({ idProdotto, quantita }) => { this.stato.quantita[idProdotto] = Math.max(1, quantita); });
    su('cr-prodotto-tolto', ({ idProdotto, idVoci, perSempre }) => {
      togliProdotto(this.stato, idProdotto, idVoci, perSempre, !perSempre); // BL02: solo da questo ordine = striscia, a tempo
      if (!perSempre) setTimeout(() => this.scadeStriscia(idProdotto), STRISCIA_MS);
    });
    su('cr-prodotto-cambiato', ({ idVoce, idProdotto }) => { this.voce(idVoce).idProdotto = idProdotto; });
    // SP01 casi limite: la voce da completare tolta esce dalla proposta ma resta recuperabile fino all'invio
    su('cr-voce-tolta', ({ idVoci }) => idVoci.forEach((id) => { this.voce(id).tolta = true; }));

    // M19: la sheet dei prodotti simili; M20–M22, M28: la sheet "Aggiungi prodotto", che resta aperta per aggiungerne altri.
    // La lista si ridisegna quando la sheet si chiude, con l'esito nell'avviso.
    this.addEventListener('cr-sostituisci', (e) => this.apriSostituisci(e.detail.idProdotto, e.detail.soloSimile));
    this.addEventListener('cr-prodotto-scelto', (e) => {
      const { idProdotto, quantita } = e.detail;
      const nome = (id) => this.dati.prodotti.find((p) => p.id === id).nome;
      if (e.target.closest('[data-sheet="carrello"]')) { // M30: un suggerimento entra solo con questo gesto (SP07 R3)
        aggiungiAllaProposta(this.dati, this.stato, idProdotto, quantita);
        this.esito = avvisoAggiunta(this.dati.prodotti.find((p) => p.id === idProdotto), quantita, this.stato, this.dati);
        this.renderCarrello();
        return;
      }
      if (e.target.closest('[data-sheet="sostituisci"]')) {
        sostituisci(this.dati, this.stato, this.daSostituire, idProdotto);
        this.daScorrere = idProdotto;
        this.esito = fmt(this.dati.testi.sostituisci.fatto, { vecchio: this.daSostituire.prodotto.nome, nuovo: nome(idProdotto) });
        this.querySelector('[data-sheet="sostituisci"]').close();
        return;
      }
      aggiungiAllaProposta(this.dati, this.stato, idProdotto, quantita);
      this.esito = avvisoAggiunta(this.dati.prodotti.find((p) => p.id === idProdotto), quantita, this.stato, this.dati);
      this.querySelector('cr-aggiungi-prodotto').esito(this.esito);
      this.dispatchEvent(new CustomEvent('cr-stato-cambiato', { bubbles: true }));
    });
    // SP01 R11–R13: le voci lette da foto o testo entrano nella lista e da lì nella proposta (o "da completare")
    this.addEventListener('cr-voci-confermate', (e) => {
      segnaVoci(this.stato, e.detail.voci, this.dati.prodotti, e.detail.scelte);
      // BL13: l'avviso dice "al carrello" come il pulsante; senza prodotti scelti le voci vanno solo nella lista da completare
      const n = e.detail.n ?? Object.keys(e.detail.scelte).length;
      const tv = this.dati.testi.vociCard;
      this.esito = n === 0 ? tv.soloVoci : n === 1 ? tv.aggiunto : fmt(tv.aggiunti, { n });
      if (e.detail.chiudi !== false) this.querySelector('[data-sheet="aggiungi"]').close();
    });
    // review 4: la sheet di confronto del prodotto simile in offerta
    this.addEventListener('cr-simile-scelto', (e) => {
      sostituisci(this.dati, this.stato, this.daSostituire, e.detail.idProdotto);
      this.daScorrere = e.detail.idProdotto;
      this.esito = this.dati.testi.sostituisci.simileFatto;
      this.querySelector('[data-sheet="sostituisci"]').close();
    });
    this.addEventListener('cr-simile-annulla', () => this.querySelector('[data-sheet="sostituisci"]').close());
    // review 4: la schermata "Sostituisci prodotto" (prodotto non disponibile)
    this.addEventListener('cr-sostituto-scelto', (e) => {
      sostituisci(this.dati, this.stato, this.daSostituire, e.detail.idProdotto);
      this.daScorrere = e.detail.idProdotto;
      const ts = this.dati.testi.sostituisci;
      this.esito = this.daSostituire.prodotto.pochiPezzi ? ts.pochiFatto : ts.sostitutoFatto;
      this.querySelector('[data-sheet="sostituisci"]').close();
    });
    this.addEventListener('cr-sostituto-annulla', () => this.querySelector('[data-sheet="sostituisci"]').close());
    // R10: dal blocco Tolti si rimette; R7: qui si sceglie "non proporre più", e il fuoco resta su "Rimetti"
    this.addEventListener('cr-prodotto-rimesso', (e) => { rimettiProdotto(this.stato, e.detail.idProdotto); if (!this.dalSheetTolti()) this.ridisegna(e.detail.idProdotto); });
    this.addEventListener('cr-voce-rimessa', (e) => { this.voce(e.detail.idVoce).tolta = false; if (!this.dalSheetTolti()) this.ridisegna(); });
    this.addEventListener('cr-non-proporre', (e) => {
      nonProporrePiu(this.stato, e.detail.idProdotto);
      this.ridisegna();
      this.querySelector(`[data-rimetti-prodotto="${e.detail.idProdotto}"]`)?.focus({ preventScroll: true });
    });
    this.addEventListener('cr-aggiungi-chiusa', () => this.querySelector('[data-sheet="aggiungi"]').close());
    // BL20: la prima volta che la lista compare, la prima card accenna lo swipe (se nel frattempo non si è già tolto qualcosa)
    if (this.stato.hintSwipe) {
      this.stato.hintSwipe = false;
      setTimeout(() => { if (!this.stato.tolti.length) this.querySelector('cr-prodotto .prodotto__card')?.closest('cr-prodotto').suggerisciSwipe(); }, HINT_MS);
    }
  }

  // soloSimile (review 2 R2): la sheet propone il solo prodotto simile in offerta, non tutto il reparto
  apriSostituisci(idProdotto, soloSimile) {
    const ts = this.dati.testi.sostituisci;
    const tp = this.dati.testi.prodotto;
    this.daSostituire = this.righe.find((r) => r.prodotto?.id === idProdotto);
    const unico = soloSimile && simileInOfferta(this.daSostituire.prodotto, this.dati.prodotti);
    const altri = unico ? [unico] : simili(this.daSostituire.prodotto, this.dati.prodotti);
    const sheet = this.querySelector('[data-sheet="sostituisci"]');
    sheet.classList.toggle('sheet--confronto', !!unico);
    sheet.classList.toggle('sheet--pagina', !unico);
    sheet.classList.toggle('sheet--sostituto', !unico);
    if (unico) { // review 4: il confronto con il simile in offerta
      sheet.innerHTML = '<cr-confronto-simile></cr-confronto-simile>';
      sheet.querySelector('cr-confronto-simile').dati = {
        attuale: this.daSostituire.prodotto, simile: unico, risparmio: this.daSostituire.prodotto.prezzo - unico.prezzo,
        tipo: this.dati.testi.famiglie[unico.famiglia],
        testi: { ...ts, ...tp },
      };
      sheet.showModal();
      sheet.querySelector('h2').focus();
      return;
    }
    sheet.innerHTML = '<cr-scelta-sostituto></cr-scelta-sostituto>';
    sheet.querySelector('cr-scelta-sostituto').dati = {
      attuale: this.daSostituire.prodotto, alternative: altri, testi: { ...tp, ...ts, indietro: this.dati.testi.app.indietro },
    };
    sheet.showModal();
    sheet.querySelector('h2').focus();
  }

  // M29: il riepilogo del checkout, ricalcolato a ogni gesto nella sheet. M30: i suggerimenti sono le novità di SP07,
  // senza ciò che è già nella lista. SP09: il minimo d'ordine si dice, ma non blocca l'invio.
  renderCarrello() {
    const t = this.dati.testi.carrello;
    const tp = this.dati.testi.prodotto;
    const righe = (this.righe = componiProposta(this.dati, this.stato));
    const valide = righe.filter((r) => r.prodotto && disponibile(r.prodotto));
    const totale = valide.reduce((sum, r) => sum + r.prodotto.prezzo * r.quantita, 0);
    const pezzi = valide.reduce((sum, r) => sum + r.quantita, 0); // "Hai N prodotti": i pezzi, come il numero sull'icona del carrello
    const nellaLista = new Set(valide.map((r) => r.prodotto.id));
    const suggeriti = novita(this.dati, this.stato, { tuttiIReparti: true }).filter((n) => !nellaLista.has(n.prodotto.id)).map((n) => n.prodotto);
    const sheet = this.querySelector('[data-sheet="carrello"]');
    sheet.innerHTML = `
      <div class="sheet__testa sheet__testa--pagina">
        <button type="button" class="btn--icona appbar__pulsante" data-chiudi aria-label="${t.indietro}"><span class="icona icona--indietro" aria-hidden="true"></span></button>
        <h2 id="titolo-carrello" tabindex="-1">${t.titolo}</h2>
      </div>
      <p class="avviso" role="status">${this.esito ?? ''}</p>
      <div class="riepilogo__corpo">
        <div class="riepilogo__totale">
          <p>${t.hai} <strong>${fmt(t.prodotti, { n: pezzi })}</strong> ${t.nelCarrello}</p>
          <p class="riepilogo__importo">${t.totale} ${formatEuro(totale)}</p>
        </div>
        <ul class="riepilogo">
          <li class="riepilogo__riga"><span class="icona icona--fidaty-carta" aria-hidden="true"></span><span class="riepilogo__nome">${t.fidaty}</span><strong>${this.dati.cliente.fidaty}</strong></li>
          <li><button type="button" class="riepilogo__link" data-buoni aria-expanded="false"><span class="icona icona--buono-sconto" aria-hidden="true"></span><span class="riepilogo__nome">${t.buoni}<span class="riepilogo__sotto">${t.buoniVuoto}</span></span><span class="icona icona--avanti" aria-hidden="true"></span></button></li>
          <li><button type="button" class="riepilogo__link" data-buoni aria-expanded="false"><span class="icona icona--buono-fidaty" aria-hidden="true"></span><span class="riepilogo__nome">${t.buoniFidaty}<span class="riepilogo__sotto">${t.buoniVuoto}</span></span><span class="icona icona--avanti" aria-hidden="true"></span></button></li>
          <li class="riepilogo__nota" hidden>${t.buoniNota}</li>
          <li><label class="interruttore"><span>${t.sostitutivi}<span class="prodotto__motivo">${t.sostitutiviSpiega}</span></span>
            <input type="checkbox" role="switch" data-sostitutivi${this.stato.sostitutivi ? ' checked' : ''}></label></li>
        </ul>
        ${suggeriti.length ? `<section class="novita" aria-labelledby="titolo-correlati">
          <h3 id="titolo-correlati">${t.correlati}</h3>
          <p class="novita__spiega">${t.correlatiSpiega}</p>
          <ul class="novita__scorri">${suggeriti.map((p) => `
            <li class="card-mini" data-id="${p.id}">
              ${p.foto ? `<img class="card-mini__foto" src="assets/img/${p.foto}" alt="">` : '<span class="card-mini__foto" aria-hidden="true"></span>'}
              <span class="card-mini__nome">${esc(p.nome)}</span>
              <span class="card-mini__fondo">
                <span><span class="prodotto__prezzo">${htmlPrezzo(p.prezzo)}</span></span>
                <button type="button" class="btn card-mini__aggiungi" data-aggiungi aria-label="${fmt(this.dati.testi.aggiungi.aggiungiA, { prodotto: p.nome })}"><span class="icona icona--carrello" aria-hidden="true"></span></button>
              </span>
            </li>`).join('')}</ul>
        </section>` : ''}
      </div>
      <div class="riepilogo__piede"><button type="button" class="btn btn--pieno" data-invia${valide.length ? '' : ' disabled'}>${t.invia}</button></div>`;
    this.esito = '';

    const $ = (sel) => sheet.querySelector(sel);
    sheet.querySelectorAll('[data-aggiungi]').forEach((b) => b.addEventListener('click', () => b.dispatchEvent(new CustomEvent('cr-prodotto-scelto',
      { detail: { idProdotto: b.closest('li').dataset.id, quantita: 1 }, bubbles: true }))));
    $('[data-chiudi]').addEventListener('click', () => sheet.close());
    sheet.querySelectorAll('[data-buoni]').forEach((b) => b.addEventListener('click', () => {
      const nota = $('.riepilogo__nota');
      nota.hidden = !nota.hidden;
      sheet.querySelectorAll('[data-buoni]').forEach((x) => x.setAttribute('aria-expanded', String(!nota.hidden)));
    }));
    $('[data-sostitutivi]').addEventListener('change', (e) => { this.stato.sostitutivi = e.target.checked; });
    // SP01 R3, SP02 P7: invio simulato; la lista successiva è subito pronta, con l'ordine inviato in cima (M31)
    $('[data-invia]').addEventListener('click', () => {
      confermaProposta(this.stato, righe);
      inviaOrdine(this.stato, this.dati.prodotti);
      this.esito = t.inviato;
      sheet.close();
      // dopo l'invio, la schermata ponte dell'ordine inviato (con il limite per integrare) prima della lista
      this.dispatchEvent(new CustomEvent('cr-vai', { detail: { schermata: 'ordine-inviato' }, bubbles: true }));
    });
    if (!sheet.open) sheet.showModal();
    $('h2').focus();
  }

  // dopo un gesto la revisione resta dove era: stessa posizione, fuoco sullo stesso pulsante o sul titolo
  ridisegna(idProdotto) {
    this.dispatchEvent(new CustomEvent('cr-stato-cambiato', { bubbles: true })); // M03: il conteggio nella testata
    const y = this.scrollTop;
    const gesto = [...(document.activeElement?.attributes ?? [])].find((a) => a.name.startsWith('data-'))?.name;
    this.render();
    this.scrollTop = y;
    // se il gesto non c'è più (il − diventato cestino a quantità 1), il fuoco va al primo pulsante della quantità
    const bersaglio = this.querySelector(`cr-prodotto[data-id="${idProdotto}"] [${gesto}]:not([disabled])`)
      ?? this.querySelector(`cr-prodotto[data-id="${idProdotto}"] .quantita button`)
      ?? this.querySelector(`cr-prodotto[data-id="${idProdotto}"] [data-non-proporre]`); // BL02: la striscia
    (bersaglio ?? this.querySelector('h1')).focus({ preventScroll: true });
    // review 4: chiusa la sheet di sostituzione, la lista torna all'altezza della card appena cambiata
    if (this.daScorrere) {
      // BL10: si scorre solo questa schermata; scrollIntoView muoveva anche i contenitori con overflow nascosto (la cornice), e la testata finiva tagliata
      const card = this.querySelector(`cr-prodotto[data-id="${this.daScorrere}"]`);
      if (card) this.scrollTop += card.getBoundingClientRect().top - this.getBoundingClientRect().top - (this.clientHeight - card.offsetHeight) / 2;
      this.daScorrere = null;
    }
  }

  // BL02: la striscia sparisce da sola. Se è già stata scelta (o il prodotto è stato tolto di nuovo) non c'è niente da fare.
  // shortcut: il fuoco, se era sulla striscia, si perde; le tempistiche non si fermano con il passaggio del mouse. Da rivedere se serve (WCAG 2.2.1).
  scadeStriscia(idProdotto) {
    const t = this.stato.tolti.find((x) => x.idProdotto === idProdotto && x.striscia && !x.nuova);
    if (!t) return;
    t.striscia = false;
    if (this.querySelector('dialog[open]')) return; // con una sheet aperta non si ridisegna: lo fa la chiusura della sheet
    const y = this.scrollTop;
    this.render();
    this.scrollTop = y;
  }

  // il blocco Tolti: l'elenco con il prodotto accanto (foto, prezzo); escluse le strisce ancora sulla lista (BL02)
  aggiornaTolti(righe = this.righe, byId = Object.fromEntries(this.dati.prodotti.map((p) => [p.id, p]))) {
    const elenco = elencoTolti(this.stato, byId)
      .filter((x) => !righe.some((r) => r.striscia && r.prodotto.id === x.idProdotto))
      .map((x) => ({ ...x, prodotto: byId[x.idProdotto] }));
    this.querySelector('cr-tolti').dati = { elenco, testi: { ...this.dati.testi.proposta, indietro: this.dati.testi.app.indietro } };
  }

  // dalla sheet dei Tolti si rimette a carrello e la sheet resta aperta: la lista dietro si ridisegna alla chiusura
  dalSheetTolti() {
    const aperta = this.querySelector('cr-tolti dialog[open]');
    if (aperta) { this.dispatchEvent(new CustomEvent('cr-stato-cambiato', { bubbles: true })); this.aggiornaTolti(); }
    return !!aperta;
  }

  voce(id) { return this.stato.lista.find((v) => v.id === id); }

  render() {
    const t = this.dati.testi.proposta;
    this.classList.add('schermata', 'carrello');
    const byId = Object.fromEntries(this.dati.prodotti.map((p) => [p.id, p]));
    const righe = (this.righe = componiConStrisce(this.dati, this.stato)); // BL02: con le strisce dei prodotti appena tolti
    // SP04 R1–R5: il segnale accompagna il prodotto nella revisione; R3: chi non è disponibile resta, ma non conta nel totale
    righe.filter((r) => r.prodotto).forEach((r) => { r.segnali = segnali(r.prodotto, this.stato.ordini); const s = disponibile(r.prodotto) && simileInOfferta(r.prodotto, this.dati.prodotti); r.simileInOfferta = !!s; r.risparmio = s ? r.prodotto.prezzo - s.prezzo : 0; });
    // SP05 R4–R5: solo sui prodotti nati da una voce, non su quelli messi dal servizio (che hanno `alternative` solo se vengono dalla voce)
    righe.filter((r) => r.voce && r.prodotto).forEach((r) => {
      const info = compratoDiRecente(r.prodotto.id, this.stato.ordini, this.dati.servizio.compratoDiRecente);
      if (info) r.recente = testoRecente(info, this.dati.testi.recente);
    });
    const totale = righe.filter((r) => r.prodotto && !r.striscia && disponibile(r.prodotto)).reduce((sum, r) => sum + r.prodotto.prezzo * r.quantita, 0);
    const tc = this.dati.testi.carrello;
    const ta = this.dati.testi.aggiungi;
    // M15: per reparto, nell'ordine dei reparti di testi.json; le voci da completare in "Altro"
    const cat = this.dati.testi.categorie;
    const ordine = Object.keys(cat);
    const reparti = perGruppi(righe, (r) => r.prodotto?.categoria)
      .sort((x, y) => ordine.indexOf(x.gruppo) - ordine.indexOf(y.gruppo));

    // review 2: "Prosegui" si attiva solo al raggiungimento del minimo d'ordine (SP09), e con almeno un prodotto
    const prosegui = totale > 0 && totale >= this.dati.servizio.minimoOrdine - 0.005;
    const aperto = ordineIntegrabile(this.stato.ordini); // M31: solo fino a quando l'ordine inviato si integra
    this.innerHTML = `
      <div class="proposta__cima">
        <div class="aggiungi-barra">
          <form class="aggiungi-barra__cerca" role="search">
            <span class="icona icona--cerca" aria-hidden="true"></span>
            <input type="search" aria-label="${ta.cerca}" placeholder="${ta.cercaPlaceholder}" autocomplete="off" enterkeyhint="search">
          </form>
          <button type="button" class="btn--icona aggiungi-barra__icona" data-foto aria-label="${ta.foto}"><span class="icona icona--fotocamera" aria-hidden="true"></span></button>
          <button type="button" class="btn--icona aggiungi-barra__icona" data-aggiungi="note" aria-label="${ta.note}"><span class="icona icona--testo" aria-hidden="true"></span></button>
          <input type="file" accept="image/*" hidden>
        </div>
        ${aperto ? `<p class="widget-ordine">${fmt(tc.integrabile, valoriIntegrazione(aperto, this.dati.servizio))}</p>` : ''}
        <p class="avviso" role="status"></p>
      </div>
      <h1 class="sr-only" tabindex="-1">${t.titolo}</h1>
      ${reparti.map((g) => `
        <h2 class="proposta__reparto">${cat[g.gruppo] ?? g.gruppo}</h2>
        <ul class="carrello__lista" data-gruppo="${g.gruppo}"></ul>`).join('')}
      <cr-tolti></cr-tolti>
      <div class="proposta__barra">
        <p class="carrello__totale"><span>${t.totale}</span><span>${formatEuro(totale)}</span></p>
        <cr-minimo></cr-minimo>
        <button type="button" class="btn btn--pieno" data-prosegui${prosegui ? '' : ' disabled'}>${t.prosegui}</button>
      </div>
      <dialog class="sheet sheet--pagina" data-sheet="aggiungi" aria-labelledby="titolo-aggiungi"><cr-aggiungi-prodotto></cr-aggiungi-prodotto></dialog>
      <dialog class="sheet" data-sheet="sostituisci" aria-labelledby="titolo-sostituisci"></dialog>
      <dialog class="sheet sheet--pagina sheet--riepilogo" data-sheet="carrello" aria-labelledby="titolo-carrello"></dialog>`;
    // R10: ciò che si toglie resta qui fino all'invio; R7: qui si sceglie se non proporlo più.
    // M25, SP09: il minimo conta ciò che diventerà l'ordine, ai prezzi di oggi; sotto il minimo "Prosegui" è disattivato
    this.aggiornaTolti(righe, byId);
    this.querySelector('cr-minimo').dati = { spesa: totale, minimo: this.dati.servizio.minimoOrdine, testi: tc };
    if (this.esito) {
      const avviso = this.querySelector('.avviso');
      avviso.textContent = this.esito;
      this.esito = '';
      clearTimeout(this.tAvviso);
      this.tAvviso = setTimeout(() => { avviso.textContent = ''; }, 4000); // il toast sparisce da solo (review 4)
    }

    const aggiungi = this.querySelector('cr-aggiungi-prodotto');
    aggiungi.dati = this.dati;
    aggiungi.idACarrello = () => new Set(componiProposta(this.dati, this.stato).filter((r) => r.prodotto).map((r) => r.prodotto.id)); // chi è già nella lista della proposta
    const apriAggiungi = (modo, opzioni) => {
      this.querySelector('[data-sheet="aggiungi"]').showModal();
      aggiungi.apri(modo, opzioni);
    };
    this.querySelectorAll('[data-aggiungi]').forEach((b) => b.addEventListener('click', () => apriAggiungi(b.dataset.aggiungi)));
    if (this.stato.apriRicerca) { this.stato.apriRicerca = false; apriAggiungi('cerca'); } // dalla schermata ponte
    // toccando la barra (o scrivendoci da tastiera) si apre subito la sheet di ricerca, con il fuoco nel suo campo:
    // la tastiera resta aperta e i risultati arrivano mentre si scrive. Non su focus: alla chiusura della sheet
    // il fuoco torna qui e la riaprirebbe.
    const barra = this.querySelector('.aggiungi-barra__cerca');
    const campo = barra.querySelector('input');
    const apriRicerca = () => { const testo = campo.value; campo.value = ''; apriAggiungi('cerca', { testo }); };
    campo.addEventListener('click', apriRicerca);
    campo.addEventListener('input', apriRicerca);
    barra.addEventListener('submit', (e) => e.preventDefault());
    // R11 [ipotesi]: fotocamera o galleria; l'immagine non si legge davvero. Un file con "ricetta" nel nome dà gli
    // ingredienti della ricetta, qualunque altro la lista a mano. shortcut: il nome del file fa da interruttore del test.
    const file = this.querySelector('input[type=file]');
    this.querySelector('[data-foto]').addEventListener('click', () => file.click());
    file.addEventListener('change', () => {
      const ricetta = /ricetta/i.test(file.files[0]?.name ?? '');
      file.value = '';
      apriAggiungi('foto', { ricetta });
    });
    this.querySelectorAll('.sheet').forEach((d) => d.addEventListener('close', () => this.ridisegna()));

    reparti.forEach((g) => {
      const lista = this.querySelector(`[data-gruppo="${g.gruppo}"]`);
      g.elementi.forEach((r) => {
        const li = document.createElement('li');
        const riga = document.createElement('cr-prodotto');
        if (r.prodotto) riga.dataset.id = r.prodotto.id;
        riga.testi = this.dati.testi.prodotto;
        riga.riga = r;
        li.append(riga);
        lista.append(li);
      });
    });

    this.querySelector('[data-prosegui]').addEventListener('click', () => this.renderCarrello());
    this.stato.tolti.forEach((t) => { t.nuova = false; }); // l'animazione della striscia è già partita
  }
}

customElements.define('cr-schermata-proposta', CrSchermataProposta);
