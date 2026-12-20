// เส้นแบ่งหน่วยเงิน: UI ปัจจุบันใช้บาท แต่ฐานข้อมูลและฟังก์ชันฝั่ง server ใช้สตางค์ (integer) เท่านั้น
export const toSatang = (baht: number): number => Math.round(baht * 100);
export const fromSatang = (satang: number): number => satang / 100;
