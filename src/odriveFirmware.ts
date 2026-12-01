import v0111Pro from "./firmware/0.6.11-1-4.4.58.json";
import v011Pro from "./firmware/0.6.11-4.4.58.json";
import v0121Pro from "./firmware/0.6.12-1-4.4.58.json";
import v012Pro from "./firmware/0.6.12-4.4.58.json";

type Endpoint = { id: number; type: string; access?: string };
type Catalog = { fw_version: string; hw_version: string; endpoints: Record<string, Endpoint> };

export const firmwareVersions = ["0.6.12-1", "0.6.12", "0.6.11-1", "0.6.11"];
export const proHardware = "4.4.58";

const catalogs: Catalog[] = [v011Pro, v0111Pro, v012Pro, v0121Pro];

export function firmwareEndpoint(
  firmware: string,
  hardware: string,
  name: string,
): Endpoint | undefined {
  return catalogs.find((item) => item.fw_version === firmware && item.hw_version === hardware)
    ?.endpoints[name];
}

export function configEndpoints(firmware: string, hardware: string): [string, Endpoint][] {
  const catalog = catalogs.find(
    (item) => item.fw_version === firmware && item.hw_version === hardware,
  );
  if (!catalog) {
    return [];
  }
  return Object.entries(catalog.endpoints)
    .filter(
      ([name, endpoint]) =>
        (name.startsWith("config.") || name.includes(".config.")) &&
        endpoint.access?.includes("r") === true,
    )
    .sort(([a], [b]) => a.localeCompare(b));
}
