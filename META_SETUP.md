# 🔌 คู่มือต่อ Meta Ads API จริง

โค้ดฝั่งเชื่อมต่อ (`MetaProvider`) เขียนพร้อมไว้แล้ว — พอบัญชีโฆษณาพร้อม แค่ทำ 3 ขั้นตอนนี้

---

## ✅ เช็คก่อนว่าบัญชีพร้อมไหม

บัญชีโฆษณาต้อง:
- **สถานะ ACTIVE** (ไม่ถูกระงับ/flag) — เช็คที่ Ads Manager → Account Quality
- มีแคมเปญ/แอดอยู่จริง (ถ้าว่างเปล่าก็ไม่มีข้อมูลให้ดึง)

> ⚠️ ตอนที่ทำ MVP นี้ บัญชี **HT 1 / HT 2** ถูก Facebook ระงับ (unusual activity) ต้องยื่นยืนยันตัวตนปลดล็อกก่อน

---

## ขั้นที่ 1 — ขอ Access Token

Token ต้องมีสิทธิ์ **`ads_read`** (อ่านรายงาน) และ **`ads_management`** (สั่งเปิด/ปิด)

**วิธีที่แนะนำสำหรับใช้งานจริง: System User Token (ไม่หมดอายุ)**
1. ไปที่ [Meta Business Settings](https://business.facebook.com/settings) → **Users → System Users**
2. สร้าง System User → **Add Assets** → เลือก Ad Account ที่จะใช้ (ให้สิทธิ์ Manage)
3. กด **Generate New Token** → เลือก App → ติ๊ก `ads_read` + `ads_management` → Copy token เก็บไว้

**วิธีเร็วสำหรับทดสอบ: [Graph API Explorer](https://developers.facebook.com/tools/explorer/)**
- เลือก App → Add Permissions `ads_read`, `ads_management` → Generate Access Token
- ⚠️ token แบบนี้อายุสั้น (~1-2 ชม.) เหมาะแค่ลองเล่น

---

## ขั้นที่ 2 — หาเลข Ad Account ID

- เปิด [Ads Manager](https://adsmanager.facebook.com) → มุมซ้ายบนจะเห็นเลขบัญชี เช่น `Account: 1286223500209738`
- ใส่ **เฉพาะตัวเลข** ไม่ต้องมี `act_` นำหน้า

---

## ขั้นที่ 3 — ใส่ค่าใน `.env` แล้วสลับโหมด

เปิดไฟล์ `.env` (อยู่ในโฟลเดอร์โปรเจกต์) แก้เป็น:

```env
ADS_DATA_SOURCE="meta"
META_ACCESS_TOKEN="วางtoken ที่ได้จากขั้นที่1"
META_AD_ACCOUNT_ID="1286223500209738"
```

บันทึกไฟล์ แล้ว **รีสตาร์ทเซิร์ฟเวอร์** (กด `Ctrl + C` ในหน้า PowerShell แล้วรัน `npm run dev` ใหม่)

---

## 🧪 ทดสอบว่าต่อติดไหม

เปิดเบราว์เซอร์ไปที่ **http://localhost:3000/api/meta-check**

- ✅ ต่อสำเร็จ → `{"source":"meta","connected":true,"account":"ชื่อบัญชี"}`
  และมุมล่างซ้ายของแอปจะขึ้น 🟢 **ต่อ Meta จริง**
- ❌ ต่อไม่ติด → จะบอกสาเหตุ (token หมดอายุ / สิทธิ์ไม่พอ / บัญชีถูกระงับ)

เสร็จแล้ว! หน้าแดชบอร์ด คำแนะนำ แจ้งเตือน และปุ่มเปิด/ปิด จะทำงานกับ **ข้อมูลแอดจริง** ทันที
ไม่ต้องแก้โค้ดส่วนอื่นเลย

---

## 🔁 อยากกลับไปใช้ข้อมูลจำลอง

แก้ `.env` เป็น `ADS_DATA_SOURCE="mock"` แล้วรีสตาร์ท

## 🗺️ Mapping ที่ใช้ (อ้างอิง)

| ในแอป | Meta Graph API |
|-------|----------------|
| โครงสร้าง | `GET /act_{id}/campaigns?fields=...adsets{...ads{...}}` |
| รายงานผล | `GET /act_{id}/insights?level=ad&fields=spend,impressions,clicks,actions,action_values` |
| conversion / ยอดขาย | จาก `actions` / `action_values` ที่ `action_type = purchase` (ปรับได้ด้วย `META_CONVERSION_ACTION`) |
| เปิด/ปิด | `POST /{entity_id}` body `status=ACTIVE\|PAUSED` |

> หมายเหตุ: `daily_budget` จาก Meta เป็นหน่วยเล็ก (สตางค์) อยู่แล้ว ตรงกับที่แอปใช้
