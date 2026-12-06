import { scenarioSynonymGroups } from './scenario-synonyms';
import { createTextSearch, includesPhrase, words } from '../../shared/text-search.mjs';

export { createTextSearch, editDistance, rankTextSearch } from '../../shared/text-search.mjs';

const scenarioSynonyms = scenarioSynonymGroups.map((group) => {
  const variants = group.map((variant) => words(variant).join(' '));
  const phrases = variants.filter((variant) => variant.includes(' '));
  // В группах с фразами отдельное слово раскрывает группу только при полном совпадении с названием.
  return { variants, triggers: phrases.length ? phrases : variants };
});
const knownScenarioWords = new Set(scenarioSynonyms.flatMap(({ variants }) =>
  variants.flatMap((variant) => variant.split(' '))));

export function searchScenarios<T extends { title: string; description: string }>(items: readonly T[], query: string): T[] {
  return createTextSearch(items, ({ title, description }) => {
    const normalizedTitle = words(title).join(' ');
    const synonyms = scenarioSynonyms.flatMap(({ variants, triggers }) =>
      variants.includes(normalizedTitle) || triggers.some((phrase) => includesPhrase(normalizedTitle, phrase))
        ? variants : []);
    return { title, description, synonyms: [...new Set(synonyms)] };
  }, knownScenarioWords)(query);
}
