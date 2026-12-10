export interface Config {
  apiUrl: string;
  cognitoDomain: string;
  clientId: string;
}

export async function loadConfig(): Promise<Config> {
  const res = await fetch("/config.json", { cache: "no-store" });
  if (!res.ok) throw new Error("config.json is missing");
  return (await res.json()) as Config;
}
