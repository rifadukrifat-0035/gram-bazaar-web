import { randomUUID } from "node:crypto";
import type { DB } from "./db";
export async function audit(
  db: DB,
  actor: string,
  action: string,
  detail: unknown,
) {
  const id = randomUUID();
  await db.query(
    "INSERT INTO audit(id,actor,action,detail) VALUES($1,$2,$3,$4)",
    [id, actor, action, JSON.stringify(detail)],
  );
  return id;
}
