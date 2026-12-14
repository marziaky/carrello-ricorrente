// SP06 — revisione per gruppi (R1–R7), nella lista e nel Carrello (scelta dell'autrice del 22/11/2026): funzioni pure.
// Raggruppare non cambia il contenuto (R5) e non aggiunge gesti (R6): è solo un modo di rivedere.
export const ALTRO = 'altro';

// "Più di [N]" elementi (servizio.json, segnaposto): sotto la soglia non si divide in gruppi (casi limite).
export const daRaggruppare = (n, { minimo }) => n > minimo;

// R1–R2: gruppi per reparto (proposta di SP06), ogni elemento in uno solo e sempre lo stesso; senza reparto noto va in "altro",
// che è l'ultimo. Ogni gruppo: { gruppo, elementi }.
export function perGruppi(elementi, repartoDi) {
  const gruppi = new Map();
  for (const e of elementi) {
    const g = repartoDi(e) ?? ALTRO;
    if (!gruppi.has(g)) gruppi.set(g, []);
    gruppi.get(g).push(e);
  }
  return [...gruppi].map(([gruppo, el]) => ({ gruppo, elementi: el }))
    .sort((a, b) => (a.gruppo === ALTRO) - (b.gruppo === ALTRO) || a.gruppo.localeCompare(b.gruppo));
}

// Il gruppo dopo quello scelto, per rivederli uno alla volta (R3); null se è l'ultimo.
export const gruppoSuccessivo = (gruppi, scelto) => gruppi[gruppi.findIndex((g) => g.gruppo === scelto) + 1]?.gruppo ?? null;
