/**
 * Dedupe `component_templates`.
 *
 * Masalah: seed lama membuat template per kendaraan (vehicle_id terisi,
 * is_global = false), lalu seed baru membuat template global dengan nama &
 * kategori yang sama. Akibatnya daftar template menampilkan tiap komponen
 * dua kali (satu "per kendaraan", satu "Global").
 *
 * Skrip ini:
 * 1. Mengelompokkan template berdasarkan (name, category).
 * 2. Memilih satu baris kanonik — utamakan baris global (is_global = true).
 * 3. Memindahkan `component_installations.template_id` dari baris duplikat
 *    ke baris kanonik.
 * 4. Menghapus baris duplikat.
 *
 * Idempotent: aman dijalankan berulang.
 *
 * Jalankan: npx tsx src/db/dedupe-templates.ts
 */
import "dotenv/config";
import { db } from "./index";
import { componentTemplates, componentInstallations } from "./schema";
import { eq } from "drizzle-orm";

interface Row {
  id: string;
  vehicle_id: string | null;
  name: string;
  category: string;
  is_global: boolean;
}

async function main() {
  const rows = (await db.select().from(componentTemplates)) as Row[];

  const groups = new Map<string, Row[]>();
  for (const row of rows) {
    const key = `${row.name}::${row.category}`;
    const list = groups.get(key) ?? [];
    list.push(row);
    groups.set(key, list);
  }

  let repointed = 0;
  let removed = 0;

  for (const [key, list] of groups) {
    if (list.length < 2) continue;

    // Baris kanonik: utamakan global, lalu yang paling awal di array
    const canonical = list.find((r) => r.is_global) ?? list[0];
    const duplicates = list.filter((r) => r.id !== canonical.id);

    for (const dup of duplicates) {
      const updated = await db
        .update(componentInstallations)
        .set({ template_id: canonical.id })
        .where(eq(componentInstallations.template_id, dup.id))
        .returning({ id: componentInstallations.id });
      repointed += updated.length;

      await db.delete(componentTemplates).where(eq(componentTemplates.id, dup.id));
      removed += 1;

      console.log(
        `- ${key}: hapus ${dup.id} (${dup.is_global ? "global" : "per-kendaraan"}) → ${canonical.id}`
      );
    }
  }

  console.log(`\nSelesai. Instalasi dipindahkan: ${repointed}, template dihapus: ${removed}`);
  process.exit(0);
}

main().catch((error) => {
  console.error("Dedupe gagal:", error);
  process.exit(1);
});
