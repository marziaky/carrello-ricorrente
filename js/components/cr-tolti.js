// <cr-tolti>: "Tolti (N)" in fondo alla lista pronta (SP02 R7, R10). È un link che apre una sheet con i prodotti tolti dall'ordine in
// corso (BL02, BL16, scelta dell'autrice del 16/12): da lì si rimettono a carrello fino all'invio.
// Proprietà `dati` = { elenco (da elencoTolti, con `prodotto` accanto), testi }. Emette (SP00, R16):
//   cr-prodotto-rimesso { idProdotto }  ·  cr-voce-rimessa { idVoce }
import { esc, prezzoUnitario } from '../data.js';

class CrTolti extends HTMLElement {
  set dati({ elenco, testi }) {
    this.hidden = !elenco.length;
    this._testi = testi;
    if (!this.querySelector('dialog')) this.costruisci();
    // con la sheet aperta si aggiorna solo l'elenco: la schermata dietro si ridisegna alla chiusura
    this.querySelector('[data-conta]').textContent = elenco.length;
    this.querySelector('.tolti__lista').innerHTML = elenco.map((x) => {
      const p = x.prodotto;
      return `<li class="tolto">
        ${p?.foto ? `<img class="tolto__foto" src="assets/img/${p.foto}" alt="">` : '<span class="tolto__foto" aria-hidden="true"></span>'}
        <div class="tolto__testo">
          <span class="tolto__nome">${esc(x.nome)}</span>
          ${p ? `<span class="tolto__unitario">${prezzoUnitario(p.nome, p.prezzo)}</span>` : ''}
          ${x.perSempre ? `<span class="tolto__unitario">${testi.nonProposto}</span>` : ''}
        </div>
        <button type="button" class="btn btn--secondario tolto__rimetti" ${x.idProdotto ? `data-rimetti-prodotto="${x.idProdotto}"` : `data-rimetti-voce="${x.idVoce}"`}>${testi.rimettiACarrello}</button>
      </li>`;
    }).join('');
    const sheet = this.querySelector('dialog');
    if (!elenco.length && sheet.open) sheet.close();
  }

  costruisci() {
    const t = this._testi;
    this.innerHTML = `
      <button type="button" class="tolti__apri" data-apri>${t.tolti} (<span data-conta></span>)</button>
      <dialog class="sheet sheet--pagina sheet--tolti" aria-labelledby="titolo-tolti">
        <div class="sheet__testa sheet__testa--pagina">
          <button type="button" class="btn--icona appbar__pulsante" data-chiudi aria-label="${t.indietro}"><span class="icona icona--indietro" aria-hidden="true"></span></button>
          <h2 id="titolo-tolti" tabindex="-1">${t.tolti}</h2>
        </div>
        <h3 class="tolti__titolo">${t.toltiTitolo}</h3>
        <ul class="tolti__lista"></ul>
      </dialog>`;
    const sheet = this.querySelector('dialog');
    this.querySelector('[data-apri]').addEventListener('click', () => { sheet.showModal(); sheet.querySelector('h2').focus(); });
    this.querySelector('[data-chiudi]').addEventListener('click', () => sheet.close());
    const emit = (nome, detail) => this.dispatchEvent(new CustomEvent(nome, { detail, bubbles: true }));
    // un solo ascolto sulla lista: le righe si rifanno a ogni aggiornamento
    this.querySelector('.tolti__lista').addEventListener('click', (e) => {
      const b = e.target.closest('button');
      if (b?.dataset.rimettiProdotto) emit('cr-prodotto-rimesso', { idProdotto: b.dataset.rimettiProdotto });
      else if (b?.dataset.rimettiVoce) emit('cr-voce-rimessa', { idVoce: b.dataset.rimettiVoce });
    });
  }
}

customElements.define('cr-tolti', CrTolti);
