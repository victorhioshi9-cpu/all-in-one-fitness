/**
 * prQuery.ts - Récords personales REALES (mejoras de tu propia marca).
 *
 * `personal_records` guarda también la primera serie de cada ejercicio (el "récord" inicial),
 * así que aquí solo se cuentan los que superan un récord anterior del mismo ejercicio.
 */
import { openDatabase, queryAsync } from "@/modules/persistence/db";

export interface PRRow {
  name: string;
  value: number;
  achieved_at: number;
}

/** Mejoras de récord (1RM estimado) entre `sinceMs` (incl.) y `untilMs` (excl.). */
export async function loadPRs(sinceMs: number, untilMs: number = Date.now() + 86_400_000): Promise<PRRow[]> {
  try {
    const db = await openDatabase();
    return await queryAsync<PRRow>(
      db,
      `SELECT COALESCE(e.name, p.exercise_id) AS name, p.value AS value, p.achieved_at AS achieved_at
       FROM personal_records p
       LEFT JOIN exercises e ON e.id = p.exercise_id
       WHERE p.record_type = '1rm' AND p.achieved_at >= ? AND p.achieved_at < ?
         AND EXISTS (
           SELECT 1 FROM personal_records q
           WHERE q.exercise_id = p.exercise_id AND q.record_type = p.record_type
             AND (q.achieved_at < p.achieved_at OR (q.achieved_at = p.achieved_at AND q.rowid < p.rowid))
         )
       ORDER BY p.achieved_at DESC LIMIT 50`,
      [sinceMs, untilMs]
    );
  } catch (err) {
    console.warn("[prQuery] no se pudieron leer los récords:", err);
    return []; // nunca rompe la pantalla
  }
}

/** 'YYYY-MM-DD' → milisegundos locales de las 00:00 de ese día. */
export const startOfDayMs = (day: string): number => {
  const [y, m, d] = day.split("-").map(Number);
  return new Date(y, m - 1, d).getTime();
};
