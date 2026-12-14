// Pagina iniziale di Spesa Facile (modifiche.md M06–M12, review 2): intro gialla "Il tuo carrello pronto", con immagine, testo e
// "Inizia ora!". Abituali, preferiti, liste, lista e ordini non sono più qui. Proprietà `dati` e `stato`. Emette cr-vai.
class CrSchermataSpesaFacile extends HTMLElement {
  connectedCallback() { this.render(); }

  render() {
    const t = this.dati.testi.spesaFacile;
    this.classList.add('schermata', 'intro');
    // illustrazione dell'autrice (review 2), decorativa: il titolo dice già cosa c'è
    this.innerHTML = `
      <div class="intro__immagine"><img src="assets/img/intro-carrello.png" alt="" width="255" height="255"></div>
      <h1 tabindex="-1">${t.titolo}</h1>
      <p class="intro__sottotitolo">${t.sottotitolo}</p>
      <button type="button" class="btn btn--pieno" data-vai>${t.vai}</button>`;

    this.querySelector('[data-vai]').addEventListener('click', () =>
      this.dispatchEvent(new CustomEvent('cr-vai', { detail: { schermata: 'proposta' }, bubbles: true })));
  }
}

customElements.define('cr-schermata-spesa-facile', CrSchermataSpesaFacile);
