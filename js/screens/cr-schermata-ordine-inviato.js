// PROVA (?ponte): la schermata ponte dopo "Consegna e pagamento". Pagamento e consegna non sono progettati (fuori focus): qui l'ordine è
// inviato e si dice fino a quando si può integrare (SP10 R3, modifiche.md M31). "Aggiungi un prodotto" riporta alla lista con la ricerca aperta.
// Proprietà `dati` e `stato`. Emette cr-vai.
import { formatEuro, fmt } from '../data.js';
import { ordineIntegrabile, valoriIntegrazione } from '../ordini.js';

class CrSchermataOrdineInviato extends HTMLElement {
  connectedCallback() { this.render(); }

  render() {
    const t = this.dati.testi.ordineInviato;
    const ordine = ordineIntegrabile(this.stato.ordini);
    const v = valoriIntegrazione(ordine, this.dati.servizio);
    const n = ordine.righe.reduce((s, r) => s + r.quantita, 0);
    const totale = ordine.righe.reduce((s, r) => s + r.quantita * r.prezzo, 0);
    this.classList.add('schermata', 'intro');
    this.innerHTML = `
      <div class="intro__immagine"><span class="icona icona--spunta" aria-hidden="true"></span></div>
      <h1 tabindex="-1">${t.titolo}</h1>
      <p class="intro__sottotitolo">${fmt(t.consegna, { data: v.data })}<br>${fmt(t.riepilogo, { n, totale: formatEuro(totale) })}</p>
      <p class="intro__sottotitolo"><strong>${fmt(this.dati.testi.carrello.integrabile, v)}</strong></p>
      <button type="button" class="btn btn--pieno" data-aggiungi>${t.aggiungi}</button>
      <button type="button" class="btn btn--secondario btn--pieno" data-lista>${t.lista}</button>`;

    const vai = (apriRicerca) => {
      this.stato.apriRicerca = apriRicerca; // la lista, aperta da qui, mostra subito la ricerca
      this.dispatchEvent(new CustomEvent('cr-vai', { detail: { schermata: 'proposta' }, bubbles: true }));
    };
    this.querySelector('[data-aggiungi]').addEventListener('click', () => vai(true));
    this.querySelector('[data-lista]').addEventListener('click', () => vai(false));
  }
}

customElements.define('cr-schermata-ordine-inviato', CrSchermataOrdineInviato);
