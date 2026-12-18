// <cr-voci-card>: le voci lette da foto o note come righe base — foto e nome generico — da confermare scegliendo, in un'altra sheet,
// tra i prodotti disponibili di quel tipo (Figma review 5, flusso "Incolla una lista"). La X toglie la voce.
// Ogni voce arriva già con un prodotto vero proposto (BL04), da cambiare con "Cambia"; "Aggiungi tutti a carrello" è attivo da subito (BL12).
// Le voci senza prodotto restano con "Scegli" e, se non si sceglie, entrano nella lista da completare (SP01 R8).
// Si apre con apri(voci, dati): voci è un array di testi (null = riga non letta), dati i dati caricati.
// Emette cr-voci-confermate { voci: [testo…], scelte: { testo: idProdotto } } e cr-revisione-annullata.
import { esc, fmt, htmlPrezzo, prezzoUnitario } from '../data.js';
import { corrispondenti, simili, ultimiAcquisti } from '../lista.js';
import { disponibile } from '../cambiamenti.js';
import './cr-scelta-sostituto.js';

const maiuscola = (s) => s.charAt(0).toUpperCase() + s.slice(1);

class CrVociCard extends HTMLElement {
  apri(voci, dati) {
    const acquisti = ultimiAcquisti(dati.ordini);
    this._dati = dati;
    this._aggiunte = 0; // voci già aggiunte una per una con il carrello della riga
    // proposta = il prodotto disponibile che corrisponde meglio (il comprato più di recente per primo; l'ultimo aggiunto al catalogo con una foto); scelto parte da lì
    this._acquisti = acquisti;
    this._voci = voci.map((v) => ({ ...this.risolvi(v), nonLetta: v === null, modificabile: v === null, testo: v ?? dati.testi.vociCard.nonLetta }));
    this.render();
  }

  // il prodotto che corrisponde a un testo (null = riga non letta)
  risolvi(testo) {
    const d = this._dati;
    const esatti = testo === null ? [] : corrispondenti(testo, d.prodotti, this._acquisti).filter(disponibile);
    // BL04: senza corrispondenza si propone il più simile; se non c'è nulla di simile, il prodotto non è a catalogo
    const trovati = esatti.length || testo === null ? esatti : simili(testo, d.prodotti, this._acquisti).filter(disponibile);
    const scelto = trovati.length ? (trovati.findLast((p) => p.foto) ?? trovati[0]) : null;
    return { elenco: trovati, simile: !esatti.length && trovati.length > 0, scelto };
  }

  emit(nome, detail) { this.dispatchEvent(new CustomEvent(nome, { detail, bubbles: true })); }

  render() {
    const t = this._dati.testi.vociCard;
    this.classList.add('voci-card');
    this.innerHTML = `
      <h2>${t.titolo}</h2>
      <ul class="voci-card__lista">${this._voci.map((v, i) => {
        const p = v.scelto;
        return `<li class="voce-card" data-i="${i}">
          ${p?.foto ? `<img class="voce-card__foto" src="assets/img/${p.foto}" alt="">` : p ? '<span class="voce-card__foto" aria-hidden="true"></span>' : '<span class="voce-card__foto voce-card__foto--manca" aria-hidden="true"><span class="icona icona--prodotto"></span></span>'}
          <div class="voce-card__testo">
            <strong class="voce-card__nome">${esc(p ? p.nome : maiuscola(v.testo))}</strong>
            ${p ? `<span class="voce-card__unitario">${prezzoUnitario(p.nome, p.prezzo)}</span>${v.simile ? `<span class="voce-card__nota">${t.simile}</span>` : ''}` : `<span class="voce-card__nota">${v.nonLetta ? t.nonLettaNota : t.nonPresente}</span>`}
          </div>
          <button type="button" class="voce-card__togli" data-togli aria-label="${fmt(t.togli, { voce: v.testo })}"><span class="icona icona--chiudi" aria-hidden="true"></span></button>
          <div class="voce-card__riga">
            ${p ? `<span class="voce-card__prezzo">${htmlPrezzo(p.prezzo)}<small>${this._dati.testi.prodotto.prezzoTotale}</small></span>` : ''}
            ${v.modificabile && !p ? `<input class="voce-card__modifica" data-modifica value="${esc(v.bozza ?? '')}" placeholder="${t.scrivi}" aria-label="${fmt(t.scriviEtichetta, { n: i + 1 })}" enterkeyhint="search"><button type="button" class="btn btn--secondario voce-card__scegli" data-cerca>${t.cerca}</button>` : p ? `<button type="button" class="btn btn--secondario voce-card__scegli" data-scegli>${t.cambia}</button>` : ''}
            ${p ? `<button type="button" class="voce-card__aggiungi" data-riga-aggiungi aria-label="${fmt(t.aggiungiUna, { voce: p.nome })}"><span class="icona icona--carrello" aria-hidden="true"></span></button>` : ''}
          </div>
        </li>`;
      }).join('')}</ul>
      <div class="voci-card__fine">
        <button type="button" class="btn btn--pieno" data-tutti${this._voci.length ? '' : ' disabled'}>${t.aggiungiTutti}</button>
        <button type="button" class="btn btn--secondario btn--pieno" data-annulla>${this._dati.testi.azioni.annulla}</button>
      </div>
      <dialog class="sheet sheet--pagina sheet--sostituto" aria-labelledby="titolo-sostituisci"></dialog>`;

    this.querySelectorAll('[data-scegli]').forEach((b) => b.addEventListener('click', () => this.apriSheet(Number(b.closest('li').dataset.i))));
    // riga non letta: si scrive la voce sul posto e si cerca il prodotto, senza aprire la sheet
    const cerca = (li) => {
      const i = Number(li.dataset.i);
      const v = this._voci[i];
      const testo = li.querySelector('[data-modifica]').value.trim();
      if (!testo) { li.querySelector('[data-modifica]').focus(); return; }
      Object.assign(v, this.risolvi(testo), { testo, bozza: testo, nonLetta: false });
      this.render();
      (this.querySelector(`li[data-i="${i}"] [data-modifica]`) ?? this.querySelector(`li[data-i="${i}"] button`)).focus({ preventScroll: true });
    };
    this.querySelectorAll('[data-cerca]').forEach((b) => b.addEventListener('click', () => cerca(b.closest('li'))));
    this.querySelectorAll('[data-modifica]').forEach((inp) => inp.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); cerca(inp.closest('li')); } }));
    this.querySelectorAll('[data-togli]').forEach((b) => b.addEventListener('click', () => {
      this._voci.splice(Number(b.closest('li').dataset.i), 1);
      this.render();
      (this.querySelector('[data-scegli]') ?? this.querySelector('[data-annulla]')).focus({ preventScroll: true });
    }));
    // aggiunta singola (I9): la voce parte da sola, le altre restano da rivedere; la sheet si chiude con l'ultima
    this.querySelectorAll('[data-riga-aggiungi]').forEach((b) => b.addEventListener('click', () => {
      const [v] = this._voci.splice(Number(b.closest('li').dataset.i), 1);
      this._aggiunte++;
      this.emit('cr-voci-confermate', { voci: [v.testo], scelte: { [v.testo]: v.scelto.id }, n: this._aggiunte, chiudi: !this._voci.length });
      if (this._voci.length) { this.render(); (this.querySelector('[data-scegli]') ?? this.querySelector('[data-annulla]')).focus({ preventScroll: true }); }
    }));
    this.querySelector('[data-annulla]').addEventListener('click', () => this.emit('cr-revisione-annullata'));
    this.querySelector('[data-tutti]').addEventListener('click', () => this.emit('cr-voci-confermate', {
      voci: this._voci.map((v) => v.testo),
      scelte: Object.fromEntries(this._voci.filter((v) => v.scelto).map((v) => [v.testo, v.scelto.id])),
      n: this._aggiunte + this._voci.filter((v) => v.scelto).length,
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
