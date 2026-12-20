# ขึ้นระบบด้วย GitHub + Vercel + Firebase (ไม่ต้องรันในเครื่อง)

## 1) GitHub
สร้าง repo แล้วอัปโหลดไฟล์ทั้งหมดในโฟลเดอร์นี้ขึ้น branch `main` (ผ่านหน้าเว็บหรือซิงก์จาก AI Studio) เมื่อ push แล้ว **CI** จะรันเช็กชนิดข้อมูล เทสต์เอนจินเงิน และ build ให้ ดูผลที่แท็บ Actions

## 2) Vercel (ตัวเว็บ)
1. Vercel → Add New Project → เลือก repo
2. Framework: Next.js (ตรวจจับอัตโนมัติ) Root Directory: `/`
3. Environment Variables: ใส่ตาม `.env.example` (ตอนเดโมตั้ง `NEXT_PUBLIC_DEMO_MODE=true`)
4. Deploy จากนี้ทุก push ที่ main จะขึ้นเว็บเอง

> เว็บยังไม่ต่อฐานข้อมูล: ข้อมูลและบัญชีผู้ใช้เป็นข้อมูลจำลองในเบราว์เซอร์ รีเฟรชแล้วรีเซ็ต

## 3) Firebase (หลังบ้าน)
1. สร้างโปรเจกต์ → เปิด Authentication, Firestore (แนะนำ `asia-southeast1`), Storage
2. Project settings → Your apps → Web → คัดลอก config ไปใส่ Vercel (`NEXT_PUBLIC_FIREBASE_*`)
3. แก้ `.firebaserc` ใส่ project id
4. สร้าง Service Account (Project settings → Service accounts → Generate new private key) ใส่ใน GitHub → Settings → Secrets → `FIREBASE_SERVICE_ACCOUNT` (เนื้อ JSON ทั้งไฟล์) และใส่ Variable `FIREBASE_PROJECT_ID`
5. push ไฟล์ rules/indexes → workflow **Deploy Firebase** ส่งขึ้นให้เอง
6. Cloud Functions ต้องอัปเกรดเป็นแพ็กเกจ **Blaze** (ใช้ฟรีภายในโควตา) และตั้ง secret `GATEWAY_WEBHOOK_SECRET` ก่อนใช้ webhook

## 4) ก่อนรับเงินจริง
- เลือกผู้ให้บริการรับชำระเงินที่ยอมรับตลาดซื้อขายบัญชีเกม และให้นักกฎหมายยืนยันเรื่องการถือเงินแทน/ใบอนุญาต
- ทำ KYC ผู้ขาย, ระยะกันเงินก่อนถอน, ปิด `NEXT_PUBLIC_DEMO_MODE`
- ทดสอบ rules ด้วย Firebase Emulator หรือ Rules Playground ก่อนเปิดใช้งาน
