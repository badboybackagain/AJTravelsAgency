// Keep punctuation boundaries for partial words and normalize common spellings.
export function normalizeSearch(text) {
  return text.toLowerCase().normalize('NFKD').replace(/\p{M}/gu, '')
    .replace(/[^\p{L}\p{N}]+/gu, ' ').trim()
    .replace(/\btravell(er|ing)/g, 'travel$1')
    .replace(/\bair port\b/g, 'airport')
    .replace(/\bout station\b/g, 'outstation')
    .replace(/\bround trip(s?)\b/g, 'roundtrip$1');
}

export function searchText(fields) {
  return fields.flat(Infinity).filter(value => typeof value === 'string')
    .map(normalizeSearch).join(' ').replace(/\b(?:taxis?|cabs?)\b/g, 'taxi taxis cab cabs');
}

export function faqText(faqs) {
  return faqs?.map(faq => [faq.q, faq.a]);
}

export function createMatcher(query, fleet = false) {
  let text = normalizeSearch(query);
  const capacities = [];
  if (fleet) {
    text = text.replace(/\b(\d+)\s*(?:seaters?|seats?|passengers?|pax)\b/g, (_, count) => {
      capacities.push(Number(count));
      return ' ';
    });
  }
  const terms = text.split(' ').filter(Boolean);
  return (index, capacity) => capacities.every(n => capacity === n) &&
    terms.every(term => /^\d+$/.test(term)
      ? (fleet && terms.length === 1 ? capacity === Number(term) : index.split(' ').includes(term))
      : index.includes(term));
}
