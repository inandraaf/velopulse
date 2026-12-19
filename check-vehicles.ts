import { db } from './src/db/index';
import { vehicles } from './src/db/schema';

async function main() {
  const result = await db.select().from(vehicles);
  console.log(JSON.stringify(result, null, 2));
}

main().catch(console.error);