# สถาปัตยกรรม

```
app/                 หน้า Next.js (App Router)
components/          UI แยกตามหน้า (Marketplace, CreateListing, OrderRoom, Chat, Wallet, Admin, Faq ฯลฯ)
lib/
  escrow.ts          ค่าธรรมเนียม/สถานะ/ข้อความของ UI ต้นแบบ (หน่วยบาท)
  money.ts           เอนจินเงินจริง (สตางค์, ledger) ใช้ร่วม Client + Functions
  games.ts           แคตตาล็อกเกมตั้งต้น
  firebase/client.ts เริ่ม Firebase เมื่อเรียกใช้เท่านั้น
types/
  schema.ts          โมเดลของ UI ต้นแบบ
  firestore.ts       โมเดลฐานข้อมูลจริง + state machine
functions/           Cloud Functions (ทุกอย่างที่แตะเงิน/สถานะ)
firestore.rules, storage.rules, firestore.indexes.json, firebase.json
.github/workflows/   CI + deploy rules/functions
```

หลักการ
1. **ลอจิกเงินอยู่ที่เดียว** (`lib/money.ts`) แล้วคัดลอกไป `functions/src/money.ts` ด้วย `npm run sync:money` CI ตรวจว่าตรงกัน
2. **Client ไม่เชื่อใจ**: ยอดเงิน สถานะ และเวลา คำนวณและตรวจที่ Functions เสมอ Rules ปิดการเขียนทั้งหมดที่เกี่ยวกับเงิน
3. **โหมดทดสอบ** `NEXT_PUBLIC_DEMO_MODE=true` เปิดปุ่มจำลอง/สลับบทบาท/หน้าแอดมินทดสอบ ในเว็บจริงต้องเป็น `false` และสิทธิ์แอดมินมาจาก custom claim
4. เพิ่มฟีเจอร์: เพิ่มชนิดใน `types/firestore.ts` → rules → index → Function → ค่อยทำ UI

ขั้นต่อ Firebase (ยังไม่ได้ทำ): Auth (อีเมล/โทรศัพท์), repository layer แทน state จำลองใน `EscrowMarketplaceApp.tsx`, Functions ที่ยังขาด (ส่งมอบรหัส, เปิดข้อพิพาท, ถอนเงิน, ต่อผู้ให้บริการชำระเงิน), การแจ้งเตือน
