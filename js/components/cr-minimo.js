// <cr-minimo>: quanto manca all'importo minimo d'ordine (SP09, modifiche.md M25), con la barra. Lo dice soltanto: chi lo usa decide se bloccare (review 2: "Prosegui").
// Proprietà `dati` = { spesa, minimo, testi } (testi.carrello: mancaMinimo, minimoRaggiunto). Nessun evento.
import { formatEuro, fmt } from '../data.js';

const euroTondo = (n) => (Number.isInteger(n) ? `${n} €` : formatEuro(n)); // il minimo intero senza centesimi: "60 €"
let n = 0; // id unici: la barra compare sia nella lista sia nel riepilogo

class CrMinimo extends HTMLElement {
  set dati({ spesa, minimo, testi }) {
    const id = `minimo-${++n}`;
    const manca = minimo - spesa > 0.005;
    this.classList.add('minimo');
    this.classList.toggle('minimo--raggiunto', !manca);
    this.innerHTML = `
      <progress id="${id}" max="${minimo}" value="${Math.min(spesa, minimo)}"></progress>
      <label for="${id}">${manca
        ? fmt(testi.mancaMinimo, { importo: formatEuro(minimo - spesa), minimo: euroTondo(minimo) })
        : fmt(testi.minimoRaggiunto, { minimo: euroTondo(minimo) })}</label>`;
  }
}

customElements.define('cr-minimo', CrMinimo);
