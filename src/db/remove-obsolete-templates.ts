/**
 * Hapus template global yang sudah tidak relevan.
 *
 * Motor injeksi modern tidak lagi memakai busi konvensional sebagai item
 * perawatan berkala, jadi template "Busi" dikeluarkan dari daftar global.
 *
 * Skrip ini:
 * 1. Menghapus `component_installations` yang menunjuk template usang
 *    (komponen tersebut memang tidak terpasang lagi).
 * 2. Menghapus baris `component_templates` global yang usang.
 *
 * Idempotent: aman dijalankan berulang.
 *
 * Jalankan: npx tsx src/db/remove-obsolete-templates.ts
 */
import "dotenv/config";
import { db } from "./index";
import { componentTemplates, componentInstallations } from "./schema";
import { and, eq } from "drizzle-orm";

/** Template global yang tidak dipakai lagi: [name, category] */
const OBSOLETE_GLOBAL_TEMPLATES: Array<[string, string]> = [["Busi", "ignition"]];

async function main() {
  let removedInstallations = 0;
  let removedTemplates = 0;

  for (const [name, category] of OBSOLETE_GLOBAL_TEMPLATES) {
    const rows = await db
      .select({ id: componentTemplates.id })
      .from(componentTemplates)
      .where(
        and(
          eq(componentTemplates.name, name),
          eq(componentTemplates.category, category),
          eq(componentTemplates.is_global, true)
        )
      );

    if (rows.length === 0) {
      console.log(`- ${name} (${category}): tidak ada, dilewati`);
      continue;
    }

    for (const row of rows) {
      const deletedInstallations = await db
        .delete(componentInstallations)
        .where(eq(componentInstallations.template_id, row.id))
        .returning({ id: componentInstallations.id });
      removedInstallations += deletedInstallations.length;

      await db.delete(componentTemplates).where(eq(componentTemplates.id, row.id));
      removedTemplates += 1;

      console.log(
        `- ${name} (${category}): template ${row.id} dihapus, ${deletedInstallations.length} instalasi dihapus`
      );
    }
  }

  console.log(
    `\nSelesai. Template dihapus: ${removedTemplates}, instalasi dihapus: ${removedInstallations}`
  );
  process.exit(0);
}

main().catch((error) => {
  console.error("Gagal menghapus template usang:", error);
  process.exit(1);
});
