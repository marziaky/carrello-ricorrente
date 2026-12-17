// <cr-prodotto>: la card di un prodotto della lista pronta (modifiche.md M16): foto, nome con peso, prezzo (review 2 R1: niente freccia
// di cambio prezzo, in offerta il prezzo di partenza barrato), quantità a destra: −, numero, + raggruppati; a quantità 1 il − diventa il cestino (review 2). Gesti della revisione per eccezione (SP02 R7, M17): scorrere a destra toglie
// solo da questa lista, a sinistra "non proporre più"; il cestino è nella quantità, e "Non proporre più"
// si sceglie anche dopo, sul prodotto tolto, nel blocco Tolti.
// Proprietà `riga` (da componiProposta, con `segnali` di SP04 e `recente` di SP05) e `testi` (SP00, R15). Emette (SP00, R16):
//   cr-quantita-cambiata { idProdotto, quantita }  cambiare la quantità
//   cr-prodotto-tolto { idProdotto, idVoci, perSempre }  togliere solo da questo ordine (cestino, scorrere a destra) o per sempre (a sinistra)
//   cr-prodotto-cambiato { idVoce, idProdotto }  scegliere un altro prodotto per una voce (SP01 R7)
//   cr-non-proporre { idProdotto } · cr-prodotto-rimesso { idProdotto }  dalla striscia del prodotto appena tolto (BL02: `riga.striscia`)
//   cr-voce-tolta { idVoci }  togliere una voce da completare (SP01 R8)
//   cr-sostituisci { idProdotto }  scegliere un sostitutivo: mano su nella fascia gialla (non disponibile) o link nella fascia leggera (pochi pezzi, BL03) (M16, M19)
import { htmlPrezzo, formatEuro, esc, fmt, prezzoUnitario } from '../data.js';

const SOGLIA = 80; // px di trascinamento oltre cui lo scorrimento toglie il prodotto

class CrProdotto extends HTMLElement {
  set riga(r) { this._riga = r; this.render(); }
  set testi(t) { this._testi = t; this.render(); }

  emit(nome, detail) { this.dispatchEvent(new CustomEvent(nome, { detail, bubbles: true })); }

  render() {
    const r = this._riga;
    const t = this._testi;
    if (!r || !t) return;
    const idVoci = [r.voce, ...(r.altreVoci ?? [])].filter(Boolean).map((v) => v.id);

    this.classList.add('prodotto');
    if (r.daCompletare) {
      this.innerHTML = `
        <div class="prodotto__info">
          <span>${esc(r.voce.testo)}</span>
          <span class="badge badge--attenzione">${t.daCompletare}</span>
        </div>
        <button type="button" class="btn btn--secondario" aria-label="${t.togli} ${esc(r.voce.testo)}">${t.togli}</button>`;
      this.querySelector('button').addEventListener('click', () => this.emit('cr-voce-tolta', { idVoci }));
      return;
    }

    const p = r.prodotto;
    if (r.striscia) { // BL02: il prodotto tolto resta al suo posto, a tempo, finché si sceglie
      this.classList.toggle('prodotto--entra', !!r.entra); // entra da destra la prima volta
      // Figma (node 2037:8742): foto sbiadita, "Tolto da questo ordine" in grassetto, il nome barrato; sotto i due pulsanti, Annulla per primo
      this.innerHTML = `
        <div class="prodotto__tolto">
          <div class="prodotto__testa">
            ${p.foto ? `<img class="prodotto__foto" src="assets/img/${p.foto}" alt="">` : '<span class="prodotto__foto" aria-hidden="true"></span>'}
            <div class="prodotto__info">
              <span>${t.toltoQui}</span>
              <span class="prodotto__tolto-nome">${esc(p.nome)}</span>
            </div>
          </div>
          <div class="prodotto__tolto-gesti">
            <button type="button" class="btn btn--secondario" data-annulla aria-label="${fmt(t.annullaTolto, { prodotto: p.nome })}">${t.annulla}</button>
            <button type="button" class="btn btn--secondario" data-non-proporre aria-label="${fmt(t.nonProporreA, { prodotto: p.nome })}">${t.nonProporre}</button>
          </div>
        </div>`;
      this.querySelector('[data-non-proporre]').addEventListener('click', () => this.emit('cr-non-proporre', { idProdotto: p.id }));
      this.querySelector('[data-annulla]').addEventListener('click', () => this.emit('cr-prodotto-rimesso', { idProdotto: p.id }));
      return;
    }
    const cambia = r.alternative?.length > 1
      ? `<label class="prodotto__cambia">${t.cambia}
          <select>${r.alternative.map((a) =>
            `<option value="${a.id}"${a.id === p.id ? ' selected' : ''}>${a.nome}</option>`).join('')}</select>
        </label>`
      : '';

    // della disponibilità resta il testo; il cambio di prezzo non si segnala (review 2 R1)
    const nonDisponibile = (r.segnali ?? []).filter((x) => x.tipo === 'nonDisponibile');
    // review 2 R1: nessuna freccia e nessun "Cambia" per i cambi di prezzo; sconto finito → prezzo normale;
    // in offerta → prezzo di partenza barrato sopra lo scontato.
    const sg = r.segnali ?? [];
    const partenza = p.sconto ? sg.find((x) => x.tipo === 'sceso')?.era : undefined;
    // fascia gialla sotto la card (Figma review 4): non disponibile, o pochi pezzi in stock
    const fascia = nonDisponibile.length ? t.fascia.nonDisponibile : p.pochiPezzi ? t.fascia.pochiPezzi : null;
    const pochi = !nonDisponibile.length && p.pochiPezzi; // BL03: i pochi pezzi hanno una fascia più leggera, non gialla
    const disattiva = nonDisponibile.length > 0;
    this.innerHTML = `
      <span class="prodotto__dietro prodotto__dietro--togli" aria-hidden="true">${t.togliScorri}</span>
      <span class="prodotto__dietro prodotto__dietro--sempre" aria-hidden="true">${t.nonProporre}</span>
      <div class="prodotto__card">
        <div class="prodotto__corpo">
        <div class="prodotto__testa">
        ${p.foto ? `<img class="prodotto__foto" src="assets/img/${p.foto}" alt="">` : '<span class="prodotto__foto" aria-hidden="true"></span>'}
        <div class="prodotto__info">
          <span>${p.nome}</span>
          ${prezzoUnitario(p.nome, p.prezzo) ? `<span class="prodotto__unitario">${prezzoUnitario(p.nome, p.prezzo)}</span>` : ''}
          ${r.motivo ? `<span class="prodotto__motivo">${fmt(t.motivi[r.motivo], { voce: r.voce.testo })}</span>` : ''}
          ${r.recente ? `<span class="prodotto__motivo">${r.recente}</span>` : ''}
          ${cambia}
        </div>
        </div>
        ${r.simileInOfferta ? `<button type="button" class="prodotto__risparmia" data-simile><span class="icona icona--tag" aria-hidden="true"></span><span>${fmt(t.risparmia, { importo: formatEuro(r.risparmio) })}<span class="sr-only"> — ${p.nome}</span></span></button>` : ''}
        <div class="prodotto__riga">
        <div class="prodotto__totale">
          ${partenza ? `<s class="prodotto__partenza"><span class="sr-only">${t.eraPrezzo} </span>€ ${(partenza * r.quantita).toFixed(2).replace('.', ',')}</s>` : ''}
          <span class="prodotto__prezzo">${htmlPrezzo(p.prezzo * r.quantita)}</span>
          <span class="prodotto__etichetta">${t.prezzoTotale}</span>
        </div>
        <div class="prodotto__gesti">
          <div class="quantita${disattiva ? ' quantita--disattiva' : ''}" role="group" aria-label="${fmt(t.quantita, { prodotto: p.nome })}">
            ${r.quantita <= 1
              ? `<button type="button" class="btn quantita__togli" data-togli${disattiva ? ' disabled' : ''} aria-label="${fmt(t.togliOra, { prodotto: p.nome })}"><span class="icona icona--cestino" aria-hidden="true"></span></button>`
              : `<button type="button" class="btn btn--secondario" data-meno aria-label="${t.meno}"><span aria-hidden="true">−</span></button>`}
            <output>${r.quantita}</output>
            <button type="button" class="btn btn--secondario" data-piu${disattiva ? ' disabled' : ''} aria-label="${t.piu}"><span aria-hidden="true">+</span></button>
          </div>
        </div>
        </div>
        </div>
        ${pochi ? `<div class="prodotto__fascia prodotto__fascia--pochi">
          <p><strong>${fascia.titolo}</strong> <button type="button" class="prodotto__fascia-link" data-sostituisci aria-label="${fmt(t.fascia.scegli, { prodotto: p.nome })}">${fascia.testo}</button></p>
        </div>` : fascia ? `<div class="prodotto__fascia">
          <p><strong>${fascia.titolo}</strong> ${fascia.testo}</p>
          <span class="prodotto__voti">
            <button type="button" class="btn btn--icona" data-togli-fascia aria-label="${fmt(t.togliOra, { prodotto: p.nome })}"><span class="icona icona--mano icona--mano-giu" aria-hidden="true"></span><span class="prodotto__voto-testo" aria-hidden="true">${t.togli}</span></button>
            <button type="button" class="btn btn--icona" data-sostituisci aria-label="${fmt(t.fascia.scegli, { prodotto: p.nome })}"><span class="icona icona--mano" aria-hidden="true"></span><span class="prodotto__voto-testo" aria-hidden="true">${t.sostituisci}</span></button>
          </span>
        </div>` : ''}
      </div>`;

    const $ = (s) => this.querySelector(s);
    $('select')?.addEventListener('change', (e) =>
      this.emit('cr-prodotto-cambiato', { idVoce: r.voce.id, idProdotto: e.target.value }));
    $('[data-meno]')?.addEventListener('click', () => this.emit('cr-quantita-cambiata', { idProdotto: p.id, quantita: r.quantita - 1 }));
    $('[data-piu]').addEventListener('click', () => this.emit('cr-quantita-cambiata', { idProdotto: p.id, quantita: r.quantita + 1 }));
    $('[data-togli-fascia]')?.addEventListener('click', () => this.emit('cr-prodotto-tolto', { idProdotto: p.id, idVoci, perSempre: false }));
    $('[data-togli]')?.addEventListener('click', () => this.emit('cr-prodotto-tolto', { idProdotto: p.id, idVoci, perSempre: false }));
    $('[data-simile]')?.addEventListener('click', () => this.emit('cr-sostituisci', { idProdotto: p.id, soloSimile: true }));
    $('[data-sostituisci]')?.addEventListener('click', () => this.emit('cr-sostituisci', { idProdotto: p.id }));
    this.scorrimento($('.prodotto__card'), (perSempre) => this.emit('cr-prodotto-tolto', { idProdotto: p.id, idVoci, perSempre }));
  }

  // BL20: l'accenno dello swipe, per chi non lo cerca: la card scorre un poco a destra ("Togli da questa lista") e a sinistra
  // ("Non proporre più") e torna. Non parte se il sistema chiede meno movimento.
  suggerisciSwipe() {
    const card = this.querySelector('.prodotto__card');
    if (!card || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const passo = (dx) => {
      this.dataset.verso = dx > 0 ? 'destra' : 'sinistra';
      return card.animate([{ transform: 'none' }, { transform: `translateX(${dx}px)` }, { transform: 'none' }], { duration: 650, easing: 'ease-in-out' }).finished;
    };
    passo(64).then(() => passo(-64)).catch(() => {}).finally(() => { delete this.dataset.verso; });
  }

  // M17: la card segue il dito; oltre la SOGLIA a destra toglie da questa lista, a sinistra per sempre. Lo scorrimento
  // verticale resta alla pagina (touch-action: pan-y). shortcut: niente animazione di uscita, la lista si ridisegna subito.
  scorrimento(card, togli) {
    let x0 = null;
    let dx = 0;
    card.addEventListener('pointerdown', (e) => {
      if (e.target.closest('button, select, label')) return;
      x0 = e.clientX; dx = 0;
      card.setPointerCapture(e.pointerId);
    });
    card.addEventListener('pointermove', (e) => {
      if (x0 === null) return;
      dx = e.clientX - x0;
      card.style.transform = `translateX(${dx}px)`;
      this.dataset.verso = dx > 0 ? 'destra' : 'sinistra';
    });
    const fine = () => {
      if (x0 === null) return;
      x0 = null;
      card.style.transform = '';
      delete this.dataset.verso;
      if (Math.abs(dx) > SOGLIA) togli(dx < 0);
    };
    card.addEventListener('pointerup', fine);
    card.addEventListener('pointercancel', fine);
  }
}

customElements.define('cr-prodotto', CrProdotto);
