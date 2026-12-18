// Avvio e navigazione. Testata come nell'app Esselunga (modifiche.md M01–M05): freccia indietro, "Spesa Facile" (poi "Carrello"),
// icona carrello con il numero di prodotti della proposta. Niente tab bar. Il carrello è uno stato della lista (M29):
// l'icona apre la lista pronta con la sheet di riepilogo.
// crypto.randomUUID esiste solo in contesti sicuri (https, localhost): da http://IP della rete locale (prova su telefono) mancherebbe e "Fatto"/"Risparmia" non farebbero nulla
crypto.randomUUID ??= () => '10000000-1000-4000-8000-100000000000'.replace(/[018]/g, (c) => (c ^ (crypto.getRandomValues(new Uint8Array(1))[0] & (15 >> (c / 4)))).toString(16));
import { loadData } from './data.js';
import { componiProposta } from './proposta.js';
import { disponibile } from './cambiamenti.js';
import './screens/cr-schermata-spesa-facile.js';
import './screens/cr-schermata-proposta.js';
import './screens/cr-schermata-ordine-inviato.js';
import './components/cr-testata.js';

const root = document.getElementById('app');

loadData()
  .then((dati) => {
    const t = dati.testi.app;
    // SP00, R11: le azioni dell'utente cambiano solo questo stato in memoria, mai i file JSON
    const stato = {
      lista: structuredClone(dati.lista),
      ordini: structuredClone(dati.ordini),
      carrello: { righe: [] },
      propostaPronta: true,
      quantita: {}, tolti: [], nonProporre: [], riproponi: [], // memoria delle correzioni (SP02, proposta.js)
      origine: null, memoriaVarianti: {}, // da dove parte la proposta (SP08)
      sostitutivi: false, // "Accetta tutti i prodotti sostitutivi" nel riepilogo (M29)
      hintSwipe: true, // BL20: l'accenno dello swipe si mostra una sola volta per apertura del prototipo
    };

    root.innerHTML = '<header><cr-testata></cr-testata></header><div class="contenuto"></div>';

    const contenuto = root.querySelector('.contenuto');
    const testata = root.querySelector('cr-testata');
    testata.testi = t;
    // M03: il carrello conta i prodotti della proposta, più quelli già nel carrello
    const aggiornaConteggio = () => {
      // come "Hai N prodotti" nel riepilogo: contano i pezzi (la quantità), e un prodotto non disponibile non si ordina, quindi non conta
      const pezzi = (righe) => righe.reduce((s, r) => s + r.quantita, 0);
      const n = (stato.propostaPronta ? pezzi(componiProposta(dati, stato).filter((r) => r.prodotto && disponibile(r.prodotto))) : 0) + pezzi(stato.carrello.righe);
      testata.conteggio = n;
    };

    let attuale;
    let daAttuale;
    // `da`: la schermata da cui si arriva, per tornarci con la freccia indietro
    const mostra = (nome, { fuoco = true, da } = {}) => {
      attuale = nome;
      daAttuale = da;
      const schermata = document.createElement(`cr-schermata-${nome}`);
      schermata.dati = dati;
      schermata.stato = stato;
      schermata.da = da;
      contenuto.replaceChildren(schermata);
      // sulla pagina iniziale la freccia porterebbe alla home Esselunga, che il prototipo non ha
      // prova: la schermata ponte dell'ordine inviato è a pagina intera, come una splash, senza testata
      root.querySelector('header').hidden = nome === 'ordine-inviato';
      testata.toggleAttribute('senza-indietro', nome === 'spesa-facile');
      // review 2: "Spesa Facile" solo sulla pagina iniziale, poi la testata dice "Carrello"
      testata.titolo = nome === 'spesa-facile' ? t.titolo : t.titoloCarrello;
      aggiornaConteggio();
      if (fuoco) schermata.querySelector('h1')?.focus();
    };

    root.addEventListener('cr-vai', (e) => mostra(e.detail.schermata, { da: e.detail.da }));
    root.addEventListener('cr-stato-cambiato', aggiornaConteggio);
    root.addEventListener('cr-indietro', () => mostra(daAttuale ?? 'spesa-facile'));
    root.addEventListener('cr-apri-carrello', () => {
      if (attuale !== 'proposta') mostra('proposta', { fuoco: false });
      contenuto.querySelector('cr-schermata-proposta').renderCarrello();
    });

    mostra('spesa-facile');
  })
  .catch((err) => {
    root.textContent = `${err.message}. Il prototipo va aperto da un server locale (vedi instructions/foundation-project.md).`;
    console.error(err);
  });
