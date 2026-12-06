export function words(text) {
  return text.normalize('NFC').toLowerCase().replaceAll('ё', 'е').match(/[\p{L}\p{N}]+/gu) ?? [];
}

export function includesPhrase(text, phrase) {
  return ` ${text} `.includes(` ${phrase} `);
}

const latinKeys = "`qwertyuiop[]asdfghjkl;'zxcvbnm,.";
const cyrillicKeys = 'ёйцукенгшщзхъфывапролджэячсмитьбю';

function changeLayout(text, from, to) {
  return Array.from(text.toLowerCase(), (character) => to[from.indexOf(character)] ?? character).join('');
}

// Restricted Damerau–Levenshtein (optimal string alignment). An adjacent swap costs one edit.
export function editDistance(left, right) {
  let previous = Array.from({ length: right.length + 1 }, (_, index) => index);
  let twoRowsBack = previous;
  for (let row = 1; row <= left.length; row++) {
    const current = [row];
    for (let column = 1; column <= right.length; column++) {
      current[column] = Math.min(
        previous[column] + 1,
        current[column - 1] + 1,
        previous[column - 1] + Number(left[row - 1] !== right[column - 1]),
      );
      if (row > 1 && column > 1 && left[row - 1] === right[column - 2] && left[row - 2] === right[column - 1]) {
        current[column] = Math.min(current[column], twoRowsBack[column - 2] + 1);
      }
    }
    twoRowsBack = previous;
    previous = current;
  }
  return previous[right.length];
}

function tokenScore(query, candidate, weight, allowTypos) {
  if (query === candidate) return weight;
  if (candidate.startsWith(query)) return weight + 1;
  if (query.length >= 2 && candidate.includes(query)) return weight + 6;
  const budget = query.length >= 9 ? 3 : query.length >= 5 ? 2 : query.length >= 3 ? 1 : 0;
  if (!allowTypos || !budget || Math.abs(query.length - candidate.length) > budget) return Infinity;
  const distance = editDistance(query, candidate);
  return distance <= budget ? 20 * distance + weight : Infinity;
}

function synonymScore(query, candidate, allowTypos) {
  if (query === candidate) return 2;
  if (query.length >= 4 && candidate.startsWith(query)) return 3;
  if (allowTypos && query.length >= 5 && Math.abs(query.length - candidate.length) <= 1
    && editDistance(query, candidate) === 1) return 22;
  return Infinity;
}

export function rankTextSearch(items, input, getEntry) {
  return createTextSearch(items, getEntry)(input);
}

export function createTextSearch(items, getEntry, knownWords) {
  let index;
  return (input) => {
    const tokens = words(input);
    if (!tokens.length) return [...items];
    index ??= buildSearchIndex(items, getEntry);
    return rankIndexedSearch(index, input, tokens, knownWords);
  };
}

function buildSearchIndex(items, getEntry) {
  return items.map((item) => {
    const { title, aliases, description, synonyms } = getEntry(item);
    const titleWords = words(title);
    const terms = new Map();
    for (const [tokens, weight] of [
      [words(description ?? ''), 4], [words(aliases?.join(' ') ?? ''), 2], [titleWords, 0],
    ]) {
      for (const token of tokens) terms.set(token, weight);
    }
    return {
      item, terms, title: titleWords.join(' '),
      synonymWords: synonyms?.filter((synonym) => !synonym.includes(' ')),
      synonymPhrases: synonyms?.filter((synonym) => synonym.includes(' ')),
    };
  });
}

function rankIndexedSearch(entries, input, tokens, knownWords) {
  const queries = [tokens, words(changeLayout(input, latinKeys, cyrillicKeys)), words(changeLayout(input, cyrillicKeys, latinKeys))]
    .filter((query) => query.length)
    .map((query) => ({ phrase: query.join(' '), uniqueTerms: new Set(query) }));
  const ranked = (allowTypos) => entries
    .map(({ item, terms, title, synonymWords, synonymPhrases }) => {
      const scores = queries.map((query, index) => {
        if (title === query.phrase) return -1 + index;
        const phraseWords = synonymPhrases?.flatMap((phrase) =>
          includesPhrase(query.phrase, phrase) ? phrase.split(' ') : []);
        let score = index;
        for (const token of query.uniqueTerms) {
          let best = phraseWords?.includes(token) ? 2 : Infinity;
          const allowTokenTypos = allowTypos && !knownWords?.has(token);
          for (const [candidate, weight] of terms) {
            best = Math.min(best, tokenScore(token, candidate, weight, allowTokenTypos));
          }
          for (const candidate of synonymWords ?? []) {
            best = Math.min(best, synonymScore(token, candidate, allowTokenTypos));
          }
          score += best;
        }
        return score;
      });
      return { item, score: Math.min(...scores) };
    })
    .filter(({ score }) => Number.isFinite(score))
    .sort((a, b) => a.score - b.score);

  const direct = ranked(false);
  if (direct.length) return direct.map(({ item }) => item);
  const approximate = ranked(true);
  const limit = (approximate[0]?.score ?? 0) + 20;
  return approximate.filter(({ score }) => score < limit).map(({ item }) => item);
}
