// <cr-revisione-voci>: le voci lette da foto o note, da correggere e confermare (SP01, R11–R13).
// Si apre con apri(voci, titolo, testi): voci è un array di testi, null = riga non letta.
// Emette cr-voci-confermate { voci: [testo…] } e cr-revisione-annullata.
import { esc, fmt } from '../data.js';

class CrRevisioneVoci extends HTMLElement {
  apri(voci, titolo, testi) { this._voci = voci; this._titolo = titolo; this._testi = testi; this.render(); }

  emit(nome, detail) { this.dispatchEvent(new CustomEvent(nome, { detail, bubbles: true })); }

  render() {
    const t = this._testi;
    this.classList.add('revisione');
    this.innerHTML = `
      <h2>${this._titolo}</h2>
      <p>${t.istruzioni}</p>
      <form>
        <ol class="revisione__voci">${this._voci.map((v, i) => `
          <li>
            <label for="rev-${i}">${fmt(t.voce, { n: i + 1 })}</label>
            <input id="rev-${i}" value="${v === null ? '' : esc(v)}"${v === null ? ` placeholder="${t.nonLetta}" class="da-completare"` : ''}>
            <button type="button" class="btn btn--secondario" data-togli>${t.togli}</button>
          </li>`).join('')}
        </ol>
        <div class="azioni">
          <button type="button" class="btn btn--secondario" data-annulla>${t.annulla}</button>
          <button class="btn">${t.conferma}</button>
        </div>
      </form>`;

    this.querySelectorAll('[data-togli]').forEach((b) => b.addEventListener('click', () => b.closest('li').remove()));
    this.querySelector('[data-annulla]').addEventListener('click', () => this.emit('cr-revisione-annullata'));
    this.querySelector('form').addEventListener('submit', (e) => {
      e.preventDefault();
      // R12: una riga non letta e lasciata vuota entra comunque, come voce da completare
      const voci = [...this.querySelectorAll('input')].map((i) => i.value.trim() || t.rigaNonLetta);
      this.emit('cr-voci-confermate', { voci });
    });
  }
}

customElements.define('cr-revisione-voci', CrRevisioneVoci);
