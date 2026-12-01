export function endpointGroup(name: string): string {
  if (name.startsWith("config.")) {
    return "config";
  }
  const index = name.indexOf(".config.");
  return index < 0 ? "" : name.slice(0, index + ".config".length);
}

export function endpointMatches(name: string, id: number, query: string): boolean {
  const terms = query.toLowerCase().trim().split(/\s+/).filter(Boolean);
  const text = `${name} ${id}`.toLowerCase().replace(/[^a-z0-9]+/g, " ");
  return terms.every((term) => text.includes(term.replace(/[^a-z0-9]+/g, " ").trim()));
}

export function filterEndpointChoices<T extends { id: number }>(
  endpoints: [string, T][],
  query: string,
): { endpoints: [string, T][]; groups: string[] } {
  const matching = endpoints.filter(([name, endpoint]) =>
    endpointMatches(name, endpoint.id, query),
  );
  return {
    endpoints: matching,
    groups: [...new Set(matching.map(([name]) => endpointGroup(name)))].sort(),
  };
}
