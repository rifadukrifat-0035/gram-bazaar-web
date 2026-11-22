import { AsyncLocalStorage } from "node:async_hooks";

export type RuntimeScope = {
  operation?: string;
  write?: boolean;
  account?: string | null;
  role?: string | null;
  email?: string;
  session?: string;
  challenge?: string;
  order?: string;
  orderToken?: string;
  requestKey?: string;
  requestHash?: string;
  products?: string[];
  resource?: string;
};

const scopes = new AsyncLocalStorage<RuntimeScope>();

export function withinRuntimeScope<T>(scope: RuntimeScope, run: () => T): T {
  return scopes.run({ ...scopes.getStore(), ...scope }, run);
}

export function setRuntimeScope(scope: RuntimeScope) {
  const active = scopes.getStore();
  if (active) Object.assign(active, scope);
}

export function runtimeScopeValue() {
  const active = scopes.getStore();
  return active ? JSON.stringify(active) : undefined;
}
