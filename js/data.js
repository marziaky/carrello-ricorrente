// L'unico punto che legge i file in data/. Ogni contenuto della UI passa da qui.
const FILES = ['prodotti', 'ordini', 'liste', 'lista', 'foto-lista', 'foto-ricetta', 'servizio', 'cliente', 'testi'];

export async function loadData() {
  const entries = await Promise.all(FILES.map(async (name) => {
    const res = await fetch(`data/${name}.json`);
    if (!res.ok) throw new Error(`Impossibile leggere data/${name}.json (${res.status})`);
    return [name, await res.json()];
  }));
  return Object.fromEntries(entries);
}

export const formatEuro = (n) =>
  new Intl.NumberFormat('it-IT', { style: 'currency', currency: 'EUR' }).format(n);

// Prezzo al kg o al litro dedotto dal peso o volume nel nome ("Mirtilli 125 g", "Acqua 6 x 1,5 l"); '' se il nome non ha una misura (pezzi, rotoli, lavaggi).
export const prezzoUnitario = (nome, prezzo) => {
  const m = nome.match(/(?:(\d+)\s*x\s*)?(\d+(?:,\d+)?)\s*(kg|g|ml|cl|l)\b/i);
  if (!m) return '';
  const unita = m[3].toLowerCase();
  const fattore = { kg: 1, g: 0.001, l: 1, cl: 0.01, ml: 0.001 }[unita];
  const quantita = Number(m[1] ?? 1) * Number(m[2].replace(',', '.')) * fattore;
  return `€ ${(prezzo / quantita).toFixed(2).replace('.', ',')} / ${unita === 'kg' || unita === 'g' ? 'kg' : 'l'}`;
};

// Il prezzo come nell'app Esselunga: "€ 2,60" con il simbolo davanti e i centesimi piccoli (design.md, Tipografia).
export const htmlPrezzo = (n) => {
  const [interi, cent] = n.toFixed(2).split('.');
  return `<span class="prezzo"><span class="sr-only">${formatEuro(n)}</span><span aria-hidden="true">€ ${Number(interi).toLocaleString('it-IT')}<span class="prezzo__cent">,${cent}</span></span></span>`;
};

// '2026-11-04' → '4 novembre'
export const formatData = (iso) =>
  new Intl.DateTimeFormat('it-IT', { day: 'numeric', month: 'long', timeZone: 'UTC' }).format(new Date(`${iso}T12:00:00Z`));

// Il testo scritto dall'utente finisce in innerHTML: va sempre passato da qui.
export const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

// "«{voce}» c'era già" + { voce: 'latte' } → testo con i valori, già escapati.
export const fmt = (testo, valori) => testo.replace(/\{(\w+)\}/g, (_, k) => esc(valori[k]));
