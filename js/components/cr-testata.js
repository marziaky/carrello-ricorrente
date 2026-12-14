// <cr-testata>: la testata dell'app Esselunga (modifiche.md M01–M05): freccia indietro, titolo, icona carrello con il
// numero di prodotti. Proprietà `testi` (testi.app), `titolo` (di default testi.app.titolo) e `conteggio`; attributo `senza-indietro` nasconde la freccia.
// Emette (SP00, R16): cr-indietro {}  ·  cr-apri-carrello {}
import { fmt } from '../data.js';

class CrTestata extends HTMLElement {
  static observedAttributes = ['senza-indietro'];

  set testi(t) { this._testi = t; this.render(); }
  set titolo(s) {
    this._titolo = s;
    const p = this.querySelector('.appbar__titolo');
    if (p) p.textContent = s;
  }
  set conteggio(n) {
    this._n = n;
    const b = this.querySelector('[data-carrello]');
    if (!b) return;
    b.querySelector('.appbar__conteggio').textContent = n;
    b.setAttribute('aria-label', fmt(this._testi.carrello, { n }));
  }

  attributeChangedCallback() {
    const b = this.querySelector('[data-indietro]');
    if (b) b.style.visibility = this.hasAttribute('senza-indietro') ? 'hidden' : '';
  }

  emit(nome) { this.dispatchEvent(new CustomEvent(nome, { detail: {}, bubbles: true })); }

  render() {
    const t = this._testi;
    this.classList.add('appbar');
    this.innerHTML = `
      <button type="button" class="btn--icona appbar__pulsante" data-indietro aria-label="${t.indietro}"><span class="icona icona--indietro" aria-hidden="true"></span></button>
      <p class="appbar__titolo">${this._titolo ?? t.titolo}</p>
      <button type="button" class="btn--icona appbar__pulsante appbar__carrello" data-carrello><span class="icona icona--carrello" aria-hidden="true"></span><span class="appbar__conteggio" aria-hidden="true"></span></button>`;
    this.querySelector('[data-indietro]').addEventListener('click', () => this.emit('cr-indietro'));
    this.querySelector('[data-carrello]').addEventListener('click', () => this.emit('cr-apri-carrello'));
    this.attributeChangedCallback();
    if (this._n !== undefined) this.conteggio = this._n;
  }
}

customElements.define('cr-testata', CrTestata);
