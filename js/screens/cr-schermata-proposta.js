// SP02 — La tua lista pronta (architettura-informazione.md, L3; modifiche.md M13–M18, M24, M25, M27): proposta di carrello
// e revisione per eccezione (R1–R12), con le voci della lista di SP01 (R5–R10), per reparto e già aperta (M15).
// In cima, fissa sotto la testata, la barra di aggiunta (review 2, al posto di M20): ricerca, foto e lista di testo,
// ognuna nella sua sheet (M21, M22, M28). In basso, fissa, la barra con totale, minimo d'ordine (M25, SP09) e
// "Prosegui", attivo solo dal minimo in su (review 2);
// "Sostituisci" e "Cambia" aprono la sheet dei prodotti simili (M19). Il carrello è uno stato della lista (M26, M29):
// "Prosegui" (e l'icona nella testata) apre la sheet di riepilogo, con i suggerimenti (M30) e l'invio.
// Dopo l'invio, in cima, fino a quando l'ordine si integra (M31, SP10 R3). Proprietà `dati` e `stato`. Emette cr-stato-cambiato.
import { formatEuro, fmt, htmlPrezzo, esc } from '../data.js';
import { componiProposta, togliProdotto, rimettiProdotto, confermaProposta, inviaOrdine, nonProporrePiu, elencoTolti, aggiungiAllaProposta, simili, simileInOfferta, sostituisci } from '../proposta.js';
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

class CrSchermataProposta extends HTMLElement {
  connectedCallback() {
    this.render();
    const su = (nome, fn) => this.addEventListener(nome, (e) => { fn(e.detail); this.ridisegna(e.detail.idProdotto); });
    su('cr-quantita-cambiata', ({ idProdotto, quantita }) => { this.stato.quantita[idProdotto] = Math.max(1, quantita); });
    su('cr-prodotto-tolto', ({ idProdotto, idVoci, perSempre }) => togliProdotto(this.stato, idProdotto, idVoci, perSempre));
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
      this.esito = fmt(this.dati.testi.vociCard.aggiunti, { n: Object.keys(e.detail.scelte).length });
      this.querySelector('[data-sheet="aggiungi"]').close();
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
    this.addEventListener('cr-prodotto-rimesso', (e) => { rimettiProdotto(this.stato, e.detail.idProdotto); this.ridisegna(); });
    this.addEventListener('cr-voce-rimessa', (e) => { this.voce(e.detail.idVoce).tolta = false; this.ridisegna(); });
    this.addEventListener('cr-non-proporre', (e) => {
      nonProporrePiu(this.stato, e.detail.idProdotto);
      this.ridisegna();
      this.querySelector(`[data-rimetti-prodotto="${e.detail.idProdotto}"]`)?.focus({ preventScroll: true });
    });
    this.addEventListener('cr-aggiungi-chiusa', () => this.querySelector('[data-sheet="aggiungi"]').close());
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
          <p>${t.hai} <strong>${fmt(t.prodotti, { n: valide.length })}</strong> ${t.nelCarrello}</p>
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
      ?? this.querySelector(`cr-prodotto[data-id="${idProdotto}"] .quantita button`);
    (bersaglio ?? this.querySelector('h1')).focus({ preventScroll: true });
    // review 4: chiusa la sheet di sostituzione, la lista torna all'altezza della card appena cambiata
    if (this.daScorrere) {
      this.querySelector(`cr-prodotto[data-id="${this.daScorrere}"]`)?.scrollIntoView({ block: 'center' });
      this.daScorrere = null;
    }
  }

  voce(id) { return this.stato.lista.find((v) => v.id === id); }

  render() {
    const t = this.dati.testi.proposta;
    this.classList.add('schermata', 'carrello');
    const byId = Object.fromEntries(this.dati.prodotti.map((p) => [p.id, p]));
    const righe = (this.righe = componiProposta(this.dati, this.stato));
    // SP04 R1–R5: il segnale accompagna il prodotto nella revisione; R3: chi non è disponibile resta, ma non conta nel totale
    righe.filter((r) => r.prodotto).forEach((r) => { r.segnali = segnali(r.prodotto, this.stato.ordini); const s = disponibile(r.prodotto) && simileInOfferta(r.prodotto, this.dati.prodotti); r.simileInOfferta = !!s; r.risparmio = s ? r.prodotto.prezzo - s.prezzo : 0; });
    // SP05 R4–R5: solo sui prodotti nati da una voce, non su quelli messi dal servizio (che hanno `alternative` solo se vengono dalla voce)
    righe.filter((r) => r.voce && r.alternative).forEach((r) => {
      const info = compratoDiRecente(r.prodotto.id, this.stato.ordini, this.dati.servizio.compratoDiRecente);
      if (info) r.recente = testoRecente(info, this.dati.testi.recente);
    });
    const totale = righe.filter((r) => r.prodotto && disponibile(r.prodotto)).reduce((sum, r) => sum + r.prodotto.prezzo * r.quantita, 0);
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
            <input type="search" aria-label="${ta.cerca}" placeholder="${ta.cercaTitolo}" autocomplete="off" enterkeyhint="search">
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
    this.querySelector('cr-tolti').dati = { elenco: elencoTolti(this.stato, byId), testi: { ...t, nonProporre: this.dati.testi.prodotto.nonProporre, nonProporreA: this.dati.testi.prodotto.nonProporreA } };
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
    const apriAggiungi = (modo, opzioni) => {
      this.querySelector('[data-sheet="aggiungi"]').showModal();
      aggiungi.apri(modo, opzioni);
    };
    this.querySelectorAll('[data-aggiungi]').forEach((b) => b.addEventListener('click', () => apriAggiungi(b.dataset.aggiungi)));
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
  }
}

customElements.define('cr-schermata-proposta', CrSchermataProposta);
