// คัดลอก lib/money.ts ไปให้ Cloud Functions (deploy ส่งได้เฉพาะโฟลเดอร์ functions) CI จะตรวจว่าสองไฟล์ตรงกัน
import { copyFileSync } from 'node:fs';
copyFileSync('lib/money.ts', 'functions/src/money.ts');
console.log('synced lib/money.ts -> functions/src/money.ts');
