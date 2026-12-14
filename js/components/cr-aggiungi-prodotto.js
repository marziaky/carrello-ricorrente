// <cr-aggiungi-prodotto>: il contenuto della sheet di aggiunta del carrello (modifiche.md M21, M22, M28; review 2).
// Tre modi, ognuno aperto da solo dalla barra sotto la testata: apri('cerca', { testo }) cerca per nome in tutto il catalogo mentre si scrive,
// apri('note') incolla una lista di testo, apri('foto', { ricetta }) mostra le voci lette da una foto già scelta.
// Foto e testo passano dalla revisione delle voci (SP01 R11–R13) [ipotesi]: la foto non viene letta davvero,
// le voci "lette" vengono da data/foto-lista.json, o da data/foto-ricetta.json se il file scelto ha "ricetta" nel nome.
// Proprietà `dati` (i dati caricati). esito(testo) mostra il risultato.
// Emette cr-prodotto-scelto { idProdotto, quantita } (da cr-scelta-prodotti), cr-voci-confermate { voci } e cr-aggiungi-chiusa.
import { esc } from '../data.js';
import { corrispondenti, ultimiAcquisti } from '../lista.js';
import './cr-scelta-prodotti.js';
import './cr-voci-card.js';

class CrAggiungiProdotto extends HTMLElement {
  apri(modo, { ricetta = false, testo = '' } = {}) {
    this.modo = modo;
    this.render(testo);
    if (modo === 'cerca') {
      const campo = this.querySelector('input[type=search]');
      campo.focus();
      campo.setSelectionRange(campo.value.length, campo.value.length); // si continua a scrivere dopo le lettere già battute
    }
    if (modo === 'note') this.querySelector('#note').focus();
    if (modo === 'foto') this.apriRevisione(ricetta);
  }

  apriRevisione(ricetta) {
    const d = this.dati;
    const voci = ricetta ? d['foto-ricetta'] : d['foto-lista'];
    const revisione = this.querySelector('cr-voci-card');
    revisione.apri(voci, d);
    revisione.hidden = false;
    revisione.querySelector('button')?.focus();
  }

  esito(testo) { this.querySelector('.avviso').textContent = testo; }

  emit(nome, detail) { this.dispatchEvent(new CustomEvent(nome, { detail, bubbles: true })); }

  render(testo = '') {
    const d = this.dati;
    const t = d.testi.aggiungi;
    const tp = d.testi.prodotto;
    const titolo = { cerca: t.cercaTitolo, note: t.note, foto: t.foto }[this.modo];
    this.innerHTML = `
      <div class="sheet__testa sheet__testa--pagina">
        <button type="button" class="btn--icona appbar__pulsante" data-chiudi aria-label="${d.testi.app.indietro}"><span class="icona icona--indietro" aria-hidden="true"></span></button>
        <h2 id="titolo-aggiungi">${titolo}</h2>
      </div>
      ${this.modo === 'cerca' ? `<form class="cerca" role="search">
        <label for="cerca-catalogo" class="sr-only">${t.cerca}</label>
        <input id="cerca-catalogo" type="search" autocomplete="off" enterkeyhint="search" placeholder="${t.cercaTitolo}" value="${esc(testo)}">
      </form>` : ''}
      <p class="avviso" role="status"></p>
      <div class="aggiungi__risultati"></div>
      ${this.modo === 'note' ? `<div class="lista__note">
        <label for="note">${t.noteEtichetta}</label>
        <textarea id="note" rows="6"></textarea>
        <button type="button" class="btn" data-leggi>${t.leggi}</button>
      </div>` : ''}
      <cr-voci-card hidden></cr-voci-card>`;

    const $ = (s) => this.querySelector(s);
    // i risultati si aggiornano mentre si scrive, senza ridisegnare il campo (resta il fuoco e la tastiera)
    const mostraRisultati = (q) => {
      // shortcut: per parole contenute nel nome, come la lista (SP01); basta per i dati mock, non per un catalogo vero
      const trovati = q ? corrispondenti(q, d.prodotti, ultimiAcquisti(d.ordini)) : [];
      const box = $('.aggiungi__risultati');
      box.innerHTML = q ? (trovati.length ? '<cr-scelta-prodotti></cr-scelta-prodotti>' : `<p class="lista__vuota">${t.nessuno}</p>`) : '';
      const scelta = box.querySelector('cr-scelta-prodotti');
      if (scelta) scelta.dati = { prodotti: trovati, testi: { ...tp, pulsante: t.aggiungi, pulsanteA: t.aggiungiA, nonDisponibile: tp.segnali.nonDisponibile } };
    };
    mostraRisultati(testo);
    $('#cerca-catalogo')?.addEventListener('input', (e) => mostraRisultati(e.target.value.trim()));
    $('form')?.addEventListener('submit', (e) => { e.preventDefault(); e.target.querySelector('input').blur(); }); // Invio chiude solo la tastiera
    $('[data-chiudi]').addEventListener('click', () => this.emit('cr-aggiungi-chiusa'));

    const revisione = $('cr-voci-card');
    // R13 [ipotesi]: una voce per riga, senza trattini o pallini iniziali
    $('[data-leggi]')?.addEventListener('click', () => {
      const voci = $('#note').value.split('\n').map((r) => r.replace(/^\s*[-•*]\s*/, '').trim()).filter(Boolean);
      if (!voci.length) return;
      revisione.apri(voci, d);
      revisione.hidden = false;
      $('.lista__note').hidden = true; // come nel Figma, la revisione prende il posto del campo
      revisione.querySelector('button')?.focus();
    });
    // dalla foto non c'è altro nella sheet: annullare la revisione chiude la sheet
    revisione.addEventListener('cr-revisione-annullata', () => {
      if (this.modo === 'foto') this.emit('cr-aggiungi-chiusa');
      else { revisione.hidden = true; $('.lista__note').hidden = false; }
    });
  }
}

customElements.define('cr-aggiungi-prodotto', CrAggiungiProdotto);
