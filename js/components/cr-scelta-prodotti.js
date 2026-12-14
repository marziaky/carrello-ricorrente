// <cr-scelta-prodotti>: un elenco di card prodotto da scegliere (modifiche.md M19, M28): foto, nome con peso, prezzo,
// quantità da scegliere prima che il prodotto entri nella lista, e il pulsante della scelta. Un prodotto non disponibile
// si vede ma non si sceglie. Proprietà `prodotti`, `testi` ({ pulsante, pulsanteA, quantita, meno, piu, nonDisponibile }),
// `quantita` (iniziale, di norma 1). Emette cr-prodotto-scelto { idProdotto, quantita } (SP00, R16).
import { htmlPrezzo, fmt } from '../data.js';
import { disponibile } from '../cambiamenti.js';

class CrSceltaProdotti extends HTMLElement {
  set dati(d) { Object.assign(this, d); this.render(); }

  render() {
    const t = this.testi;
    const q = this.quantita ?? 1;
    this.innerHTML = `<ul class="carrello__lista">${this.prodotti.map((p) => `
      <li class="prodotto" data-id="${p.id}"><div class="prodotto__card">
        ${p.foto ? `<img class="prodotto__foto" src="assets/img/${p.foto}" alt="">` : '<span class="prodotto__foto" aria-hidden="true"></span>'}
        <div class="prodotto__info">
          <span>${p.nome}</span>
          <span class="prodotto__prezzo">${htmlPrezzo(p.prezzo * q)}</span>
          ${disponibile(p) ? '' : `<span class="segnale segnale--nonDisponibile">${t.nonDisponibile}</span>`}
        </div>
        ${disponibile(p) ? `<div class="prodotto__gesti">
          <div class="quantita" role="group" aria-label="${fmt(t.quantita, { prodotto: p.nome })}">
            <button type="button" class="btn btn--secondario" data-meno aria-label="${t.meno}"${q <= 1 ? ' disabled' : ''}>−</button>
            <output>${q}</output>
            <button type="button" class="btn btn--secondario" data-piu aria-label="${t.piu}">+</button>
          </div>
          <button type="button" class="btn" data-scegli aria-label="${fmt(t.pulsanteA, { prodotto: p.nome })}">${t.pulsante}</button>
        </div>` : ''}
      </div></li>`).join('')}</ul>`;

    // la quantità resta nella card finché non si sceglie: non cambia lo stato condiviso
    this.querySelectorAll('li').forEach((li) => {
      const out = li.querySelector('output');
      if (!out) return;
      const meno = li.querySelector('[data-meno]');
      const prezzo = this.prodotti.find((p) => p.id === li.dataset.id).prezzo;
      // il prezzo segue la quantità scelta (prezzo totale della card)
      const cambia = (d) => {
        out.value = Math.max(1, Number(out.value) + d);
        meno.disabled = Number(out.value) <= 1;
        li.querySelector('.prodotto__prezzo').innerHTML = htmlPrezzo(prezzo * Number(out.value));
      };
      meno.addEventListener('click', () => cambia(-1));
      li.querySelector('[data-piu]').addEventListener('click', () => cambia(1));
      li.querySelector('[data-scegli]').addEventListener('click', () => this.dispatchEvent(new CustomEvent('cr-prodotto-scelto',
        { detail: { idProdotto: li.dataset.id, quantita: Number(out.value) }, bubbles: true })));
    });
  }
}

customElements.define('cr-scelta-prodotti', CrSceltaProdotti);
