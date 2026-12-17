// <cr-confronto-simile>: la sheet "Prodotto simile in offerta" (Figma review 4): il prodotto del carrello accanto al simile
// in offerta, il simile si sceglie toccandolo e "Risparmia" si attiva solo dopo. Il confronto non cambia nulla da solo.
// Proprietà `dati` = { attuale, simile, risparmio, tipo, testi } (testi.sostituisci + testi.prodotto); `tipo` è la famiglia in parole (BL18). Emette:
//   cr-simile-scelto { idProdotto }  "Risparmia", con il simile scelto
//   cr-simile-annulla {}  "Annulla" o la X
import { htmlPrezzo, fmt, formatEuro, esc, prezzoUnitario } from '../data.js';

const foto = (p) => p.foto ? `<img class="confronto__foto" src="assets/img/${p.foto}" alt="">` : '<span class="confronto__foto" aria-hidden="true"></span>';

class CrConfrontoSimile extends HTMLElement {
  set dati(d) { Object.assign(this, d); this.render(); }

  emit(nome, detail = {}) { this.dispatchEvent(new CustomEvent(nome, { detail, bubbles: true })); }

  render() {
    const { attuale: a, simile: s, testi: t } = this;
    const importo = formatEuro(this.risparmio);
    this.innerHTML = `
      <div class="confronto__chiudi"><button type="button" class="appbar__pulsante btn--icona" data-annulla aria-label="${t.chiudi}"><span class="icona icona--chiudi" aria-hidden="true"></span></button></div>
      <h2 id="titolo-sostituisci" tabindex="-1">${t.confrontoTitolo}</h2>
      ${this.tipo ? `<p class="confronto__motivo">${fmt(t.confrontoMotivo, { tipo: this.tipo })}</p>` : ''}
      <div class="confronto__carte">
        <div class="confronto__carta confronto__carta--attuale">
          ${foto(a)}
          <span class="confronto__nome">${esc(a.nome)}</span>
          <span class="confronto__prezzi">
            <s class="confronto__barrato" aria-hidden="true" style="visibility:hidden">${formatEuro(a.prezzo)}</s>
            ${htmlPrezzo(a.prezzo)}
            <span class="confronto__unitario">${prezzoUnitario(a.nome, a.prezzo)}</span>
          </span>
        </div>
        <button type="button" class="confronto__carta confronto__carta--simile" data-simile aria-pressed="false" aria-label="${fmt(t.scegliA, { prodotto: s.nome })}">
          <span class="confronto__radio" aria-hidden="true"></span>
          ${foto(s)}
          <span class="confronto__nome">${esc(s.nome)}</span>
          <span class="confronto__prezzi">
            ${s.prezzoPieno ? `<s class="confronto__barrato"><span class="sr-only">${t.eraPrezzo} </span>€ ${s.prezzoPieno.toFixed(2).replace('.', ',')}</s>` : ''}
            ${htmlPrezzo(s.prezzo)}
            <span class="confronto__unitario">${prezzoUnitario(s.nome, s.prezzo)}</span>
          </span>
        </button>
      </div>
      <div class="confronto__azioni">
        <button type="button" class="btn" data-conferma disabled>${fmt(t.risparmiaSimile, { importo })}<span class="icona icona--spunta" aria-hidden="true"></span></button>
        <button type="button" class="btn btn--secondario" data-annulla>${t.annulla}</button>
      </div>`;

    const carta = this.querySelector('[data-simile]');
    const conferma = this.querySelector('[data-conferma]');
    carta.addEventListener('click', () => {
      const on = carta.getAttribute('aria-pressed') !== 'true';
      carta.setAttribute('aria-pressed', on);
      conferma.disabled = !on;
    });
    conferma.addEventListener('click', () => this.emit('cr-simile-scelto', { idProdotto: s.id }));
    this.querySelectorAll('[data-annulla]').forEach((b) => b.addEventListener('click', () => this.emit('cr-simile-annulla')));
  }
}

customElements.define('cr-confronto-simile', CrConfrontoSimile);
