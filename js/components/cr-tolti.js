// <cr-tolti>: il blocco "Tolti" della lista pronta (SP02 R7, R10): ciò che si toglie resta qui fino all'invio; qui si
// rimette o si sceglie "Non proporre più". Proprietà `dati` = { elenco (da elencoTolti), testi }. Emette (SP00, R16):
//   cr-prodotto-rimesso { idProdotto }  ·  cr-voce-rimessa { idVoce }  ·  cr-non-proporre { idProdotto }
import { esc, fmt } from '../data.js';

class CrTolti extends HTMLElement {
  set dati({ elenco, testi }) {
    this.hidden = !elenco.length;
    this.innerHTML = elenco.length ? `
      <h2>${testi.tolti}</h2>
      <ul class="tolti__lista">${elenco.map((x) => `
        <li><span><span class="tolti__nome">${esc(x.nome)}</span>${x.idProdotto ? ` <span class="prodotto__motivo">${x.perSempre ? testi.nonProposto : testi.toltoOra}</span>` : ''}</span>
          <span class="tolti__gesti">${x.idProdotto && !x.perSempre ? `
            <button type="button" class="btn btn--secondario" data-non-proporre="${x.idProdotto}" aria-label="${fmt(testi.nonProporreA, { prodotto: x.nome })}">${testi.nonProporre}</button>` : ''}
            <button type="button" class="btn btn--secondario" ${x.idProdotto ? `data-rimetti-prodotto="${x.idProdotto}"` : `data-rimetti-voce="${x.idVoce}"`}>${testi.rimetti}</button></span></li>`).join('')}
      </ul>` : '';

    const emit = (nome, detail) => this.dispatchEvent(new CustomEvent(nome, { detail, bubbles: true }));
    this.querySelectorAll('[data-rimetti-prodotto]').forEach((b) => b.addEventListener('click', () => emit('cr-prodotto-rimesso', { idProdotto: b.dataset.rimettiProdotto })));
    this.querySelectorAll('[data-rimetti-voce]').forEach((b) => b.addEventListener('click', () => emit('cr-voce-rimessa', { idVoce: b.dataset.rimettiVoce })));
    this.querySelectorAll('[data-non-proporre]').forEach((b) => b.addEventListener('click', () => emit('cr-non-proporre', { idProdotto: b.dataset.nonProporre })));
  }
}

customElements.define('cr-tolti', CrTolti);
