// <cr-scelta-sostituto>: la schermata "Sostituisci prodotto" (Figma review 4, flusso Prodotto non disponibile): i prodotti dello
// stesso tipo tra cui scegliere quello in sostituzione, un radio per carta; "Fatto" si attiva dopo la scelta.
// Proprietà `dati` = { attuale, alternative, testi, titolo?, intro? }: titolo e intro (testo semplice; intro vuoto = nessuna frase) sostituiscono quelli del flusso "non disponibile",
// per la scelta del prodotto di una voce di lista (cr-voci-card). Prima dell'elenco (testi.sostituisci + testi.app + testi.prodotto). Emette:
//   cr-sostituto-scelto { idProdotto }  "Fatto"
//   cr-sostituto-annulla {}  "Annulla" o la freccia indietro
import { htmlPrezzo, fmt, esc, prezzoUnitario } from '../data.js';

const foto = (p) => p.foto ? `<img class="prodotto__foto" src="assets/img/${p.foto}" alt="">` : '<span class="prodotto__foto" aria-hidden="true"></span>';

class CrSceltaSostituto extends HTMLElement {
  set dati(d) { Object.assign(this, d); this.render(); }

  emit(nome, detail = {}) { this.dispatchEvent(new CustomEvent(nome, { detail, bubbles: true })); }

  render() {
    const { attuale: a, alternative, testi: t } = this;
    const euro = (n) => `€ ${n.toFixed(2).replace('.', ',')}`;
    this.innerHTML = `
      <div class="sostituto__testa">
        <button type="button" class="btn--icona appbar__pulsante" data-annulla aria-label="${t.indietro}"><span class="icona icona--indietro" aria-hidden="true"></span></button>
        <h2 id="titolo-sostituisci" tabindex="-1">${this.titolo ? esc(this.titolo) : a.pochiPezzi ? t.pochiTitolo : t.sostituisciTitolo}</h2>
      </div>
      ${this.intro === '' ? '' : `<p class="sostituto__intro">${this.intro ? esc(this.intro) : a.pochiPezzi ? t.pochiScegli : `${t.scegliDi}<br><strong>${esc(a.nome)} ${euro(a.prezzo)}</strong>`}</p>`}
      <div class="sostituto__lista" role="radiogroup" aria-labelledby="titolo-sostituisci">
        ${alternative.length ? alternative.map((p) => `
        <label class="sostituto__carta">
          <span class="prodotto__testa">
            ${foto(p)}
            <span class="prodotto__info">
              <span>${esc(p.nome)}</span>
              ${prezzoUnitario(p.nome, p.prezzo) ? `<span class="prodotto__unitario">${prezzoUnitario(p.nome, p.prezzo)}</span>` : ''}
            </span>
            <input type="radio" name="sostituto" value="${p.id}" aria-label="${fmt(t.scegliA, { prodotto: p.nome })}">
          </span>
          <span class="prodotto__totale">
            <span class="prodotto__prezzo">${htmlPrezzo(p.prezzo)}</span>
            <span class="prodotto__etichetta">${t.prezzoTotale}</span>
          </span>
        </label>`).join('') : `<p class="lista__vuota">${t.nessuno}</p>`}
      </div>
      <div class="sostituto__azioni">
        <button type="button" class="btn btn--secondario" data-annulla>${t.annulla}</button>
        <button type="button" class="btn" data-fatto disabled>${t.fatto}</button>
      </div>`;

    const fatto = this.querySelector('[data-fatto]');
    this.querySelectorAll('input').forEach((i) => i.addEventListener('change', () => { fatto.disabled = false; }));
    fatto.addEventListener('click', () => this.emit('cr-sostituto-scelto', { idProdotto: this.querySelector('input:checked').value }));
    this.querySelectorAll('[data-annulla]').forEach((b) => b.addEventListener('click', () => this.emit('cr-sostituto-annulla')));
  }
}

customElements.define('cr-scelta-sostituto', CrSceltaSostituto);
