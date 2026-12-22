import { DataSource, EntityManager } from "typeorm";

// Runs some database changes in one transaction: all of them are saved, or none.
//
// It also tells Postgres which partner is making the change (app.partner_id),
// so the audit triggers in the database can record who changed what.
export async function inTransaction<T>(
  db: DataSource,
  partnerId: string,
  work: (em: EntityManager) => Promise<T>,
): Promise<T> {
  return db.transaction(async (em) => {
    await em.query("select set_config('app.partner_id', $1, true)", [partnerId]);
    return work(em);
  });
}
