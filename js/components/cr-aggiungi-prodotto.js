// <cr-aggiungi-prodotto>: il contenuto della sheet di aggiunta del carrello (modifiche.md M21, M22, M28; review 2).
// Tre modi, ognuno aperto da solo dalla barra sotto la testata: apri('cerca', { testo }) cerca per nome in tutto il catalogo mentre si scrive,
// apri('note') incolla una lista di testo, apri('foto', { ricetta }) mostra le voci lette da una foto già scelta.
// Foto e testo passano dalla revisione delle voci (SP01 R11–R13) [ipotesi]: la foto non viene letta davvero,
// le voci "lette" vengono da data/foto-lista.json, o da data/foto-ricetta.json se il file scelto ha "ricetta" nel nome.
// Proprietà `dati` (i dati caricati). esito(testo) mostra il risultato.
// Emette cr-prodotto-scelto { idProdotto, quantita } (dalla card con il carrello), cr-voci-confermate { voci } e cr-aggiungi-chiusa.
import { esc, fmt, htmlPrezzo, prezzoUnitario } from '../data.js';
import { disponibile } from '../cambiamenti.js';
import { corrispondenti, ultimiAcquisti } from '../lista.js';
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

  esito(testo) {
    const avviso = this.querySelector('.avviso');
    avviso.textContent = '';
    void avviso.offsetWidth; // da vuoto l'avviso è display:none: riparte l'animazione anche se se ne aggiunge un altro subito dopo
    avviso.textContent = testo;
    clearTimeout(this.tAvviso);
    this.tAvviso = setTimeout(() => { avviso.textContent = ''; }, 4000); // come il toast della lista: sparisce da solo
  }

  emit(nome, detail) { this.dispatchEvent(new CustomEvent(nome, { detail, bubbles: true })); }

  render(testo = '') {
    const d = this.dati;
    const t = d.testi.aggiungi;
    const tp = d.testi.prodotto;
    const titolo = { cerca: t.cercaTitolo, note: t.note, foto: t.fotoTitolo }[this.modo];
    this.innerHTML = `
      <div class="sheet__testa sheet__testa--pagina">
        <button type="button" class="btn--icona appbar__pulsante" data-chiudi aria-label="${d.testi.app.indietro}"><span class="icona icona--indietro" aria-hidden="true"></span></button>
        <h2 id="titolo-aggiungi">${titolo}</h2>
      </div>
      ${this.modo === 'cerca' ? `<form class="cerca" role="search">
        <label for="cerca-catalogo" class="sr-only">${t.cerca}</label>
        <input id="cerca-catalogo" type="search" autocomplete="off" enterkeyhint="search" placeholder="${t.cercaPlaceholder}" value="${esc(testo)}">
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
    const badge = `<span class="voce-card__badge">${t.giaACarrello}</span>`;
    const mostraRisultati = (q) => {
      // shortcut: per parole contenute nel nome, come la lista (SP01); basta per i dati mock, non per un catalogo vero
      const box = $('.aggiungi__risultati');
      // la card di "Incolla una lista", senza Cambia e senza X: solo il carrello (sempre); se il prodotto è già a carrello, un badge discreto sotto il nome
      const tv = d.testi.vociCard;
      const aCarrello = this.idACarrello?.() ?? new Set();
      const card = (p) => `
          <li class="voce-card" data-id="${p.id}">
            ${p.foto ? `<img class="voce-card__foto" src="assets/img/${p.foto}" alt="">` : '<span class="voce-card__foto" aria-hidden="true"></span>'}
            <div class="voce-card__testo"><strong class="voce-card__nome">${esc(p.nome)}</strong><span class="voce-card__unitario">${prezzoUnitario(p.nome, p.prezzo)}</span>${aCarrello.has(p.id) ? badge : ''}</div>
            <div class="voce-card__riga">
              <span class="voce-card__prezzo">${htmlPrezzo(p.prezzo)}<small>${tp.prezzoTotale}</small></span>
              <button type="button" class="voce-card__aggiungi" data-aggiungi-card aria-label="${fmt(tv.aggiungiUna, { voce: p.nome })}"><span class="icona icona--carrello" aria-hidden="true"></span></button>
            </div>
          </li>`;
      // campo vuoto: i più popolari (prova, `popolare` in prodotti.json), prima ancora che si scriva; poi i risultati, mentre si scrive
      const trovati = q ? corrispondenti(q, d.prodotti, ultimiAcquisti(d.ordini)).filter(disponibile) : this.modo === 'cerca' ? d.prodotti.filter((p) => p.popolare && disponibile(p)).sort((a, b) => a.popolare - b.popolare) : [];
      box.innerHTML = trovati.length
        ? `<div class="voci-card">${q ? '' : `<h2>${t.popolari}</h2>`}<ul class="voci-card__lista">${trovati.map(card).join('')}</ul></div>`
        : q ? `<p class="lista__vuota">${t.nessuno}</p>` : '';
      box.querySelectorAll('[data-aggiungi-card]').forEach((b) => b.addEventListener('click', () => { this.emit('cr-prodotto-scelto', { idProdotto: b.closest('li').dataset.id, quantita: 1 }); const testo = b.closest('li').querySelector('.voce-card__testo'); if (!testo.querySelector('.voce-card__badge')) testo.insertAdjacentHTML('beforeend', badge); }));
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
