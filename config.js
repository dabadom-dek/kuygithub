/**
 * Smart Farm Configuration
 * แยก API Key และค่าตั้งค่าระบบออกจากไฟล์หลัก
 */
const APP_CONFIG = Object.freeze({
  BLYNK_TEMPLATE_ID: "TMPL6TRJJH4uP",
  BLYNK_TEMPLATE_NAME: "New Template",
  BLYNK_BASE_URL: "https://sgp1.blynk.cloud/external/api",
  BLYNK_TOKEN: "QZg4HxKHOtoKFssIzCmb3N_p-Eddzik0",

  PINS: {
    LED1: "V0",      // สถานะไฟ LED1 (เปิด/ปิด)
    PUMP: "V1",      // สถานะปั๊มน้ำ LED2 (เปิด/ปิด)
    TEMP: "V2",      // อุณหภูมิ Temp1 (°C)
    HUMIDITY: "V3",  // ความชื้น Humidity (%)
    AUTH_USER: "V4", // ชื่อผู้ใช้สำหรับ Login
    AUTH_PASS: "V5"  // รหัสผ่านสำหรับ Login
  },

  SESSION: {
    COOKIE_NAME: "sf_auth_session",
    STORAGE_KEY: "sf_session_meta",
    TIMEOUT_MINUTES: 30 // อายุของเซสชันและคุกกี้ (นาที)
  },

  POLL_INTERVAL_MS: 3000 // ดึงข้อมูลอัปเดตจาก Blynk ทุก 3 วินาที
});
