'use client';

import React, { useState } from 'react';
import {
  Ban,
  ChevronDown,
  FileCheck2,
  KeyRound,
  Lock,
  Scale,
  ShieldAlert,
} from 'lucide-react';

interface PolicyAccordionItem {
  id: string;
  icon: React.ComponentType<{ className?: string }>;
  kicker: string;
  title: string;
  summary: string;
  points: Array<{ heading: string; body: string }>;
}

const POLICY_ITEMS: PolicyAccordionItem[] = [
  {
    id: 'pre-release',
    icon: Lock,
    kicker: 'ช่วงที่ 1 · ก่อนปล่อยเงิน',
    title: 'ความคุ้มครองระหว่างพักเงินในระบบกลาง (Pre-Release)',
    summary:
      'ครอบคลุมตั้งแต่ผู้ซื้อชำระเงินเข้าระบบจนถึงช่วงเวลาตรวจสอบบัญชี 24 ชั่วโมง ยอดเงินทั้งหมดจะถูกอายัดไว้ในบัญชีกลาง',
    points: [
      {
        heading: 'คุ้มครองเงินเต็มจำนวน 100%',
        body: 'หากพบว่าบัญชีเข้าไม่ได้ ข้อมูลไม่ตรงตามประกาศ หรือผู้ขายดึงรหัสกลับระหว่างตรวจสอบ ผู้ซื้อสามารถกดเปิดข้อพิพาทได้ทันที',
      },
      {
        heading: 'หยุดนาฬิกาและอายัดยอดอัตโนมัติ',
        body: 'เมื่อมีการเปิดข้อพิพาท ระบบจะหยุดนับถอยหลัง 24 ชั่วโมงทันที และไม่โอนเงินให้ผู้ขายจนกว่าทีมงานจะตรวจสอบหลักฐานเสร็จสิ้น',
      },
      {
        heading: 'คืนเงินเต็มจำนวนหากส่งมอบไม่สมบูรณ์',
        body: 'หากหลักฐานยืนยันว่าบัญชีไม่สามารถส่งมอบได้จริงหรือเกิดการดึงคืนระหว่างพักเงิน ระบบจะคืนยอดเต็มจำนวนให้ผู้ซื้อ',
      },
    ],
  },
  {
    id: 'post-release',
    icon: ShieldAlert,
    kicker: 'ช่วงที่ 2 · หลังปล่อยเงิน',
    title: 'กติกาหลังปิดดีลและปล่อยเงินแล้ว (Post-Release)',
    summary:
      'เริ่มนับทันทีเมื่อผู้ซื้อกดยืนยันรับบัญชี หรือครบกำหนดตรวจสอบ 24 ชั่วโมงโดยไม่มีการเปิดข้อพิพาท',
    points: [
      {
        heading: 'สิ้นสุดการถือครองเงินของระบบกลาง',
        body: 'ยอดสุทธิจะถูกโอนเข้ายอดพร้อมถอนของผู้ขายทันที แพลตฟอร์มไม่สามารถดึงเงินกลับคืนได้โดยอัตโนมัติหากผู้ขายถอนยอดออกไปแล้ว',
      },
      {
        heading: 'ยื่นหลักฐานเมื่อถูกดึงรหัสคืนภายหลัง',
        body: 'ผู้ซื้อสามารถส่งหลักฐานจากผู้ให้บริการเกม (เช่น อีเมลแจ้งการกู้คืนบัญชีหรือประวัติการเปลี่ยนรหัส) เพื่อให้ทีมงานบังคับใช้บทลงโทษต่อผู้ขาย',
      },
      {
        heading: 'อายัดยอดคงค้างของดีลอื่นทันที',
        body: 'หากผู้ขายที่กระทำผิดยังมียอดพักเงินหรือยอดรอถอนจากรายการอื่นในแพลตฟอร์ม ระบบจะสั่งอายัดยอดดังกล่าวไว้ตรวจสอบทันที',
      },
    ],
  },
  {
    id: 'credential-guidelines',
    icon: KeyRound,
    kicker: 'ข้อปฏิบัติบังคับ',
    title: 'ขั้นตอนเปลี่ยนข้อมูลความปลอดภัยก่อนกดรับบัญชี',
    summary:
      'ผู้ซื้อต้องเปลี่ยนข้อมูลยืนยันตัวตนทั้งหมดภายในระยะเวลาตรวจสอบ 24 ชั่วโมงก่อนกดยืนยันปล่อยเงิน',
    points: [
      {
        heading: '1. เปลี่ยนอีเมลหลักและรหัสผ่านอีเมลแรก',
        body: 'สลับอีเมลที่ผูกกับบัญชีเกมเป็นอีเมลส่วนตัวของผู้ซื้อ และเปลี่ยนรหัสผ่านอีเมลแรกทันทีหากเป็นดีลที่ส่งมอบพร้อมอีเมลเดิม',
      },
      {
        heading: '2. เปลี่ยนรหัสผ่านและล้างอุปกรณ์ทั้งหมด',
        body: 'ตั้งรหัสผ่านบัญชีเกมใหม่ที่ไม่ซ้ำกับรหัสเดิม และกดออกจากระบบทุกอุปกรณ์ที่เคยล็อกอินค้างไว้',
      },
      {
        heading: '3. เปิดใช้งานการยืนยันตัวตน 2 ชั้น (2FA)',
        body: 'ผูกแอปยืนยันตัวตนหรือเบอร์โทรศัพท์ของผู้ซื้อเองให้เรียบร้อยก่อนกดปุ่มยืนยันรับบัญชีในห้องคำสั่งซื้อ',
      },
    ],
  },
  {
    id: 'evidence-and-penalties',
    icon: Ban,
    kicker: 'การเก็บหลักฐานและบทลงโทษ',
    title: 'การบันทึกหลักฐานในระบบและมาตรการลงโทษผู้ดึงรหัสคืน',
    summary:
      'ทุกขั้นตอนการส่งมอบต้องเกิดขึ้นภายในห้องคำสั่งซื้อของแพลตฟอร์ม เพื่อใช้เป็นหลักฐานบังคับใช้บทลงโทษขั้นเด็ดขาด',
    points: [
      {
        heading: 'บันทึกหลักฐานในห้องคำสั่งซื้อเท่านั้น',
        body: 'ระบบบันทึกเวลาและประวัติการส่งรหัสทุกขั้นตอนไว้โดยอัตโนมัติ แนะนำให้ผู้ซื้ออัดวิดีโอหน้าจอขณะเข้าล็อกอินครั้งแรกและการเปลี่ยนรหัสผ่านเก็บไว้ด้วย',
      },
      {
        heading: 'อายัดยอดเงินและระงับบัญชีถาวร',
        body: 'หากตรวจสอบพบการดึงรหัสคืนจริง ระบบจะอายัดยอดเงินคงค้างทั้งหมดและระงับการใช้งานบัญชีผู้กระทำผิดอย่างถาวรทันที',
      },
      {
        heading: 'ขึ้นบัญชีดำสาธารณะเมื่อมีหลักฐานชัดเจน',
        body: 'เมื่อหลักฐานยืนยันครบถ้วน รายชื่อผู้กระทำผิดจะถูกเผยแพร่ในบัญชีดำสาธารณะและออกบันทึกหลักฐานเพื่อใช้ประกอบการดำเนินคดี',
      },
    ],
  },
  {
    id: 'platform-liability',
    icon: Scale,
    kicker: 'ขอบเขตความรับผิดชอบ',
    title: 'บทบาทและขอบเขตความรับผิดชอบของแพลตฟอร์ม',
    summary:
      'แพลตฟอร์มให้บริการระบบพักเงินกลางและบันทึกหลักฐาน มิใช่เจ้าของบัญชีเกมหรือตัวแทนผู้พัฒนาเกม',
    points: [
      {
        heading: 'คุ้มครองเฉพาะรายการที่พักเงินในระบบ',
        body: 'ความรับผิดชอบทางการเงินจำกัดอยู่ภายในมูลค่าคำสั่งซื้อที่ยังคงอยู่ในสถานะพักเงินในระบบกลางเท่านั้น',
      },
      {
        heading: 'ไม่คุ้มครองการซื้อขายนอกห้องคำสั่งซื้อ',
        body: 'กรณีตกลงโอนเงินหรือรับส่งข้อมูลนอกระบบ หรือละเลยไม่เปลี่ยนรหัสผ่านและเปิด 2FA ภายในเวลาที่กำหนด จะอยู่นอกเหนือความรับผิดชอบของแพลตฟอร์ม',
      },
      {
        heading: 'ข้อกำหนดของผู้พัฒนาเกม',
        body: 'แพลตฟอร์มไม่รับผิดชอบต่อการระงับบัญชีที่เกิดจากกฎข้อบังคับหรือการตรวจสอบของผู้ให้บริการเกมต้นทางเอง',
      },
    ],
  },
];

export default function PolicyView() {
  const [openIds, setOpenIds] = useState<string[]>(['pre-release']);

  const toggleItem = (id: string) => {
    setOpenIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  return (
    <div className="max-w-3xl mx-auto space-y-8">
      <header className="space-y-2">
        <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#991B1B] dark:text-red-400">
          <FileCheck2 className="w-4 h-4" />
          <span>นโยบายความปลอดภัยและระบบพักเงินกลาง</span>
        </div>
        <h1 className="text-2xl sm:text-3xl font-bold text-[#18181B] dark:text-[#F4F4F5] [text-wrap:balance]">
          การป้องกันการดึงรหัสคืนและความรับผิดชอบของแพลตฟอร์ม
        </h1>
        <p className="text-sm text-zinc-600 dark:text-zinc-400 leading-relaxed">
          คลิกเลือกหัวข้อด้านล่างเพื่ออ่านกติกาการคุ้มครองเงิน ขั้นตอนเปลี่ยนข้อมูลความปลอดภัย และมาตรการลงโทษเมื่อพบการดึงรหัสคืน
        </p>
      </header>

      {/* Clean Accordion FAQ List */}
      <div className="space-y-3">
        {POLICY_ITEMS.map((item) => {
          const Icon = item.icon;
          const isOpen = openIds.includes(item.id);

          return (
            <section
              key={item.id}
              className={`rounded-2xl border transition-colors bg-white dark:bg-[#18181B] overflow-hidden ${
                isOpen
                  ? 'border-[#991B1B]/45 dark:border-red-500/45'
                  : 'border-[#E4E4E7] dark:border-zinc-800'
              }`}
            >
              <button
                type="button"
                onClick={() => toggleItem(item.id)}
                aria-expanded={isOpen}
                className="w-full p-5 sm:p-6 flex items-start justify-between gap-4 text-left hover:bg-[#FAFAFA] dark:hover:bg-zinc-900/50 transition-colors cursor-pointer"
              >
                <div className="flex items-start gap-4">
                  <div
                    className={`p-2.5 rounded-xl shrink-0 mt-0.5 ${
                      isOpen
                        ? 'bg-[#FEF2F2] dark:bg-red-950/50 text-[#991B1B] dark:text-red-400'
                        : 'bg-[#FAFAFA] dark:bg-zinc-900 text-zinc-600 dark:text-zinc-400'
                    }`}
                  >
                    <Icon className="w-5 h-5" />
                  </div>
                  <div className="space-y-1">
                    <p className="text-xs font-semibold text-[#991B1B] dark:text-red-400">
                      {item.kicker}
                    </p>
                    <h2 className="text-base sm:text-lg font-bold text-[#18181B] dark:text-[#F4F4F5]">
                      {item.title}
                    </h2>
                    <p className="text-sm text-zinc-600 dark:text-zinc-400 leading-relaxed">
                      {item.summary}
                    </p>
                  </div>
                </div>

                <ChevronDown
                  className={`w-5 h-5 text-zinc-400 shrink-0 mt-1 transition-transform duration-150 ${
                    isOpen ? 'rotate-180 text-[#991B1B] dark:text-red-400' : ''
                  }`}
                />
              </button>

              {isOpen && (
                <div className="px-5 sm:px-6 pb-6 pt-2 border-t border-[#E4E4E7] dark:border-zinc-800 space-y-4">
                  {item.points.map((point, idx) => (
                    <div key={idx} className="space-y-1 pl-0 sm:pl-14">
                      <h3 className="text-sm font-semibold text-[#18181B] dark:text-[#F4F4F5]">
                        {point.heading}
                      </h3>
                      <p className="text-sm text-zinc-600 dark:text-zinc-300 leading-relaxed">
                        {point.body}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </section>
          );
        })}
      </div>
    </div>
  );
}
