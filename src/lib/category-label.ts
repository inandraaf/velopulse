export const COMPONENT_CATEGORIES = [
  { value: "engine", label: "Mesin" },
  { value: "transmission", label: "Transmisi" },
  { value: "brake", label: "Rem" },
  { value: "tire", label: "Ban" },
  { value: "suspension", label: "Suspensi" },
  { value: "cooling", label: "Pendingin" },
  { value: "lubrication", label: "Pelumasan" },
  { value: "ignition", label: "Pengapian" },
  { value: "electrical", label: "Kelistrikan" },
  { value: "drive", label: "Penggerak" },
  { value: "body", label: "Bodi" },
  { value: "other", label: "Lainnya" },
] as const;

const CATEGORY_LABELS: Record<string, string> = Object.fromEntries(
  COMPONENT_CATEGORIES.map((c) => [c.value, c.label])
);

export function categoryLabel(value: string): string {
  return CATEGORY_LABELS[value] ?? value;
}
