# 🛡️ Ads Guardian

เครื่องมือช่วย **ตัดสินใจ** สำหรับคนยิงแอด — ไม่ใช่แค่รายงานตัวเลข แต่บอกได้ว่า
**"แอดตัวไหนควรปิด ตัวไหนควรไปต่อ ตัวไหนควรเพิ่มงบ"**

> MVP นี้ทำงานด้วย **ข้อมูลจำลอง (Mock Data)** และออกแบบให้ต่อ **Meta Ads API** ได้ทันทีในอนาคต

---

## ✨ ฟีเจอร์

| หน้า | ทำอะไร |
|------|--------|
| 📊 **แดชบอร์ด** | รายงานผลรวม + แยกตาม แคมเปญ → ชุดโฆษณา → โฆษณา (ใช้จ่าย, ยอดขาย, ROAS, CPA, CPC, CTR, CPM, Conversion, กำไรโดยประมาณ) |
| 🎯 **คำแนะนำ** | จัดกลุ่มแอดเป็น *ควรปิด / เพิ่มงบ / เฝ้าดู / ไปต่อ* พร้อมเหตุผลและความน่าจะเป็น |
| 🔔 **แจ้งเตือน** | ใช้เงินแล้วไม่มียอดขาย, CPA เกินเป้า, ROAS ต่ำกว่าจุดคุ้มทุน, กำไรดีผิดปกติ |
| ⚙️ **กฎอัตโนมัติ** | ตั้งเงื่อนไขให้ระบบช่วยจับ (โหมด **แนะนำ** — ยังไม่สั่งปิด/เปิดเอง) |
| 🕑 **ประวัติการสั่งงาน** | ใครสั่งเปิด/ปิดอะไร เมื่อไร เพราะอะไร |
| 🛠️ **ตั้งค่า** | ต้นทุน, ราคาขาย, CPA เป้าหมาย, ROAS เป้าหมาย, งบสูงสุด/วัน, เงื่อนไขแจ้งเตือน |

### ระบบเปิด/ปิดแอด
- เปิด/ปิดได้ทั้งระดับ Campaign, Ad Set, Ad
- **มีหน้ายืนยันก่อนสั่งจริง** + ช่องกรอกเหตุผล
- บันทึกลงประวัติทุกครั้ง

### ระบบให้คะแนนความน่าลงทุน (0–100)
ถ่วงน้ำหนักหลายมิติ: ROAS เทียบเป้า (35%) · CPA เทียบเป้า (20%) · โอกาสทำกำไร (20%) ·
คุณภาพ funnel CTR+CVR (15%) · ความมั่นใจของข้อมูล (10%)

### การประเมินความน่าจะเป็น (Bayesian + Monte Carlo)
- โมเดล conversion rate เป็น `Beta(conv+1, clicks-conv+1)` แล้วจำลอง 2,000 รอบ
- ตอบว่า **โอกาสถึงเป้า ROAS** และ **โอกาสทำกำไร** เท่าไร + ช่วงความเชื่อมั่นของ ROAS

---

## 🚀 เริ่มใช้งาน

```bash
npm install
npm run setup      # generate client + สร้าง DB (SQLite) + ใส่ข้อมูลจำลอง
npm run dev        # เปิด http://localhost:3000
```

รีเซ็ตข้อมูลจำลองใหม่: `npm run db:reset`

---

## 🧱 Tech Stack

- **Next.js 14 (App Router) + TypeScript** — fullstack ตัวเดียว (UI + API routes)
- **Prisma + SQLite** (dev) → สลับเป็น **PostgreSQL** ได้โดยแก้ `provider` ใน `prisma/schema.prisma` และ `DATABASE_URL`
- **Tailwind CSS**

## 📁 โครงสร้างสำคัญ

```
prisma/
  schema.prisma       # โมเดลข้อมูล (Campaign/AdSet/Ad/Metric/Settings/ActionLog/AutomationRule)
  seed.ts             # ข้อมูลจำลอง (winner/loser/no-sale/scaling ฯลฯ)
src/lib/
  metrics.ts          # คำนวณ derived metrics + คะแนน + ความน่าจะเป็น + คำแนะนำ
  alerts.ts           # ตรรกะการแจ้งเตือน
  service.ts          # ประกอบ tree + วิเคราะห์ทุกระดับ
  provider/           # ⭐ ชั้นเชื่อมต่อข้อมูล
    types.ts          #   interface AdsDataProvider
    mock.ts           #   MockProvider (อ่าน/เขียน DB)  ← ใช้อยู่ตอนนี้
    meta.ts           #   MetaProvider (โครงไว้ต่อ Meta Ads API จริง)
src/app/              # หน้าเว็บ + API routes
```

---

## 🔌 ต่อ Meta Ads API จริง (อนาคต)

สถาปัตยกรรมแยกชั้น **Data Provider** ไว้แล้ว — เปลี่ยนแหล่งข้อมูลได้โดยไม่ต้องแก้ UI/ตรรกะ:

1. ใส่ค่าใน `.env`:
   ```
   ADS_DATA_SOURCE="meta"
   META_ACCESS_TOKEN="..."
   META_AD_ACCOUNT_ID="..."
   ```
2. Implement เมธอดใน `src/lib/provider/meta.ts` (getStructure / getMetrics / setStatus)
   - ยิง Graph API `/act_{id}/insights` ตรง ๆ **หรือ**
   - เรียกผ่าน Facebook MCP tools (`ads_get_ad_entities`, `ads_activate_entity`, `ads_update_entity`)

ทุกอย่างที่เหลือ (คะแนน, คำแนะนำ, แจ้งเตือน, กราฟ) ใช้ซ้ำได้ทันที

---

## ⚠️ หมายเหตุความปลอดภัย

ระบบกฎอัตโนมัติเป็นโหมด **"แนะนำ"** เท่านั้น — การเปิด/ปิดจริงต้องกดยืนยันเองเสมอ
เพื่อกัน budget เสียหายจากกฎที่ตั้งพลาด
