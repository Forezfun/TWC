type SearchEntry = {
  title: string;
  aliases?: readonly string[];
  description?: string;
  synonyms?: readonly string[];
};

export function words(text: string): string[];
export function includesPhrase(text: string, phrase: string): boolean;
export function editDistance(left: string, right: string): number;
export function rankTextSearch<T>(items: readonly T[], input: string, getEntry: (item: T) => SearchEntry): T[];
export function createTextSearch<T>(
  items: readonly T[],
  getEntry: (item: T) => SearchEntry,
  knownWords?: ReadonlySet<string>,
): (input: string) => T[];
