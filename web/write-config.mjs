// Writes public/config.json (public identifiers only, gitignored) from the Terraform outputs.
import { execFileSync } from "node:child_process";
import { writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const infra = fileURLToPath(new URL("../infra", import.meta.url));
const out = JSON.parse(execFileSync("terraform", [`-chdir=${infra}`, "output", "-json"]));
const config = {
  apiUrl: out.api_url.value,
  cognitoDomain: out.cognito_domain.value,
  clientId: out.cognito_client_id.value,
};
writeFileSync(new URL("public/config.json", import.meta.url), JSON.stringify(config, null, 2) + "\n");
console.log("wrote web/public/config.json");
