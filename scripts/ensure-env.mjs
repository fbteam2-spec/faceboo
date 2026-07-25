// สร้างไฟล์ .env จาก .env.example ให้อัตโนมัติถ้ายังไม่มี
// (กัน error "Environment variable not found: DATABASE_URL" ตอน setup ครั้งแรก)
import { existsSync, copyFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const env = join(root, ".env");
const example = join(root, ".env.example");

if (existsSync(env)) {
  console.log("✓ พบไฟล์ .env อยู่แล้ว");
} else if (existsSync(example)) {
  copyFileSync(example, env);
  console.log("✓ สร้าง .env จาก .env.example ให้แล้ว");
} else {
  console.warn("⚠ ไม่พบทั้ง .env และ .env.example");
}
