import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const migrationPath = path.resolve(__dirname, '../../../supabase/migrations/20261206000001_main_app.sql');

console.log('Apply this migration in your Supabase SQL Editor:');
console.log(migrationPath);
if (fs.existsSync(migrationPath)) {
  console.log('\n--- SQL ---\n' + fs.readFileSync(migrationPath, 'utf8'));
}
