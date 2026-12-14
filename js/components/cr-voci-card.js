// <cr-voci-card>: le voci lette da foto o note come righe base — foto e nome generico — da confermare scegliendo, in un'altra sheet,
// tra i prodotti disponibili di quel tipo (Figma review 5, flusso "Incolla una lista"). La X toglie la voce.
// Con ogni voce confermata si attiva "Aggiungi tutti a carrello", sotto "Annulla".
// Si apre con apri(voci, dati): voci è un array di testi (null = riga non letta), dati i dati caricati.
// Emette cr-voci-confermate { voci: [testo…], scelte: { testo: idProdotto } } e cr-revisione-annullata.
import { esc, fmt } from '../data.js';
import { corrispondenti, ultimiAcquisti } from '../lista.js';
import { disponibile } from '../cambiamenti.js';
import './cr-scelta-sostituto.js';

const maiuscola = (s) => s.charAt(0).toUpperCase() + s.slice(1);

class CrVociCard extends HTMLElement {
  apri(voci, dati) {
    const acquisti = ultimiAcquisti(dati.ordini);
    this._dati = dati;
    // proposta = il prodotto disponibile che corrisponde meglio (il comprato più di recente per primo): dà la foto alla riga (l'ultimo aggiunto al catalogo con una foto); scelto = quello confermato
    this._voci = voci.map((v) => {
      const trovati = v === null ? [] : corrispondenti(v, dati.prodotti, acquisti).filter(disponibile);
      return { testo: v ?? dati.testi.vociCard.nonLetta, proposta: trovati.findLast((p) => p.foto) ?? trovati[0], elenco: trovati, scelto: null };
    });
    this.render();
  }

  emit(nome, detail) { this.dispatchEvent(new CustomEvent(nome, { detail, bubbles: true })); }

  render() {
    const t = this._dati.testi.vociCard;
    this.classList.add('voci-card');
    this.innerHTML = `
      <h2>${t.titolo}</h2>
      <ul class="voci-card__lista">${this._voci.map((v, i) => {
        const p = v.scelto?.foto ? v.scelto : v.proposta;
        return `<li class="voce-card" data-i="${i}">
          ${p?.foto ? `<img class="voce-card__foto" src="assets/img/${p.foto}" alt="">` : '<span class="voce-card__foto" aria-hidden="true"></span>'}
          <strong class="voce-card__nome">${esc(maiuscola(v.testo))}</strong>
          ${v.scelto ? `<button type="button" class="badge badge--ok voce-card__confermato" data-scegli aria-label="${esc(v.scelto.nome)}">${t.confermato}</button>`
            : `<button type="button" class="btn btn--secondario voce-card__scegli" data-scegli>${t.scegli}</button>`}
          <button type="button" class="voce-card__togli" data-togli aria-label="${fmt(t.togli, { voce: v.testo })}"><span class="icona icona--chiudi" aria-hidden="true"></span></button>
        </li>`;
      }).join('')}</ul>
      <div class="voci-card__fine">
        <button type="button" class="btn btn--pieno" data-tutti${this._voci.length && this._voci.every((v) => v.scelto) ? '' : ' disabled'}>${t.aggiungiTutti}</button>
        <button type="button" class="btn btn--secondario btn--pieno" data-annulla>${this._dati.testi.azioni.annulla}</button>
      </div>
      <dialog class="sheet sheet--pagina sheet--sostituto" aria-labelledby="titolo-sostituisci"></dialog>`;

    this.querySelectorAll('[data-scegli]').forEach((b) => b.addEventListener('click', () => this.apriSheet(Number(b.closest('li').dataset.i))));
    this.querySelectorAll('[data-togli]').forEach((b) => b.addEventListener('click', () => {
      this._voci.splice(Number(b.closest('li').dataset.i), 1);
      this.render();
      (this.querySelector('[data-scegli]') ?? this.querySelector('[data-annulla]')).focus({ preventScroll: true });
    }));
    this.querySelector('[data-annulla]').addEventListener('click', () => this.emit('cr-revisione-annullata'));
    this.querySelector('[data-tutti]').addEventListener('click', () => this.emit('cr-voci-confermate', {
      voci: this._voci.map((v) => v.testo),
      scelte: Object.fromEntries(this._voci.map((v) => [v.testo, v.scelto.id])),
    }));
  }

  apriSheet(i) {
    const d = this._dati;
    const v = this._voci[i];
    // senza un prodotto di quel tipo (riga non letta o voce sconosciuta) si sceglie tra tutti i disponibili
    const alternative = v.elenco.length ? v.elenco : d.prodotti.filter(disponibile);
    const sheet = this.querySelector('dialog');
    sheet.innerHTML = '<cr-scelta-sostituto></cr-scelta-sostituto>';
    const scelta = sheet.querySelector('cr-scelta-sostituto');
    scelta.dati = {
      attuale: { nome: v.testo, prezzo: 0 }, alternative, titolo: d.testi.vociCard.sheetTitolo, intro: '',
      testi: { ...d.testi.prodotto, ...d.testi.sostituisci, indietro: d.testi.app.indietro },
    };
    // gli eventi della sheet restano qui: la schermata li userebbe per sostituire un prodotto del carrello
    scelta.addEventListener('cr-sostituto-scelto', (e) => {
      e.stopPropagation();
      v.scelto = d.prodotti.find((p) => p.id === e.detail.idProdotto);
      sheet.close();
      this.render();
      this.querySelector(`li[data-i="${i}"] button`).focus({ preventScroll: true });
    });
    scelta.addEventListener('cr-sostituto-annulla', (e) => { e.stopPropagation(); sheet.close(); });
    sheet.showModal();
    sheet.querySelector('h2').focus();
  }
}

customElements.define('cr-voci-card', CrVociCard);
