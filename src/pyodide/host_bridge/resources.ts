export type Scope = "dom" | "audio";

export interface ResourceSpec {
  scopes: readonly Scope[];
  micropip?: readonly string[];
}

export const RESOURCES: Record<string, ResourceSpec> = {
  gpanel: { scopes: ["dom"] },
  pygame: { scopes: ["dom", "audio"] },
  gamegrid: {
    scopes: ["dom", "audio"],
    micropip: ["pygame-ce", "soundfile"],
  },
  soundsystem: {
    scopes: ["dom", "audio"],
    micropip: ["pygame-ce", "soundfile"],
  },
};

export interface Provisioning {
  scopes: Scope[];
  micropip: string[];
}

export function collectProvisioning(imports: string[]): Provisioning {
  const scopes = new Set<Scope>();
  const micropip = new Set<string>();
  for (const imp of imports) {
    const spec = RESOURCES[imp];
    if (!spec) continue;
    for (const s of spec.scopes) scopes.add(s);
    for (const pkg of spec.micropip ?? []) micropip.add(pkg);
  }
  return { scopes: Array.from(scopes), micropip: Array.from(micropip) };
}

/**
 * Which DOM-capable library owns the canvas tab for this run. Priority is
 * declaration order below.
 */
const DOM_MODULES = ["gpanel", "pygame", "gamegrid", "soundsystem"];
export function pickDomModule(imports: string[]): string | null {
  for (const m of DOM_MODULES) if (imports.includes(m)) return m;
  return null;
}
