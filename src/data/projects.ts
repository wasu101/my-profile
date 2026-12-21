/**
 * Built-in projects. Shown on the site when the backend has no projects yet
 * (or cannot be reached), and used by the admin "import" button to seed the database.
 */
export interface SeedProject {
  title: string;
  descriptionTh: string;
  descriptionEn: string;
  tech: string[];
  demoLink: string;
}

export const seedProjects: SeedProject[] = [
  { title: "MKS Support System", descriptionTh: "ระบบ Support และบริการลูกค้าสำหรับ MKS พร้อมการจัดการคำร้องและติดตาม", descriptionEn: "MKS Support and customer service system with request management and tracking", tech: ["Next.js","FastAPI","PostgreSQL","TypeScript","Tailwind CSS"], demoLink: "https://mks.support" },
  { title: "Brandex Shop E-Commerce", descriptionTh: "แพลตฟอร์มอีคอมเมิร์ซสำหรับ Brandex พร้อมระบบการขายและจัดการสินค้า", descriptionEn: "E-commerce platform for Brandex with sales system and inventory management", tech: ["Next.js","FastAPI","PostgreSQL","TypeScript","Tailwind CSS","Docker"], demoLink: "https://shop.brandex.co.th" },
  { title: "Pages Thai Website", descriptionTh: "เว็บไซต์สำหรับบริการ Pages Thai พร้อมระบบจัดการเนื้อหาและผู้ใช้", descriptionEn: "Website for Pages Thai service with content management and user system", tech: ["Next.js","FastAPI","PostgreSQL","TypeScript","Material-UI"], demoLink: "https://pagesthai.com" },
  { title: "Brandex CRM System", descriptionTh: "ระบบ CRM สำหรับจัดการลูกค้าและการขายของ Brandex อย่างครบวงจร", descriptionEn: "Complete CRM system for Brandex customer and sales management", tech: ["Next.js","FastAPI","PostgreSQL","TypeScript","Docker"], demoLink: "https://crm.brandex.co.th" },
  { title: "MTNet Service Website", descriptionTh: "เว็บไซต์บริการ MTNet Service พร้อมข้อมูลบริการและระบบจัดการ", descriptionEn: "MTNet Service website with service information and management system", tech: ["Next.js","AWS Amplify","TypeScript","Tailwind CSS"], demoLink: "https://www.mtnetservice.com" },
  { title: "PP Electricity Corporate Website", descriptionTh: "เว็บไซต์องค์กรสำหรับ PP Electricity พร้อมข้อมูลบริษัทและบริการ", descriptionEn: "Corporate website for PP Electricity with company information and services", tech: ["Next.js","AWS Amplify","Amazon S3","AWS Cognito","Tailwind CSS"], demoLink: "https://pp-electricity.com" },
  { title: "PP Electricity Mail System", descriptionTh: "ระบบจัดการอีเมลสำหรับ PP Electricity พร้อม Webmail และการจัดการบัญชี", descriptionEn: "Email management system for PP Electricity with Webmail and account management", tech: ["Mailu","Amazon EC2","Docker"], demoLink: "https://mail.pp-electricity.com" },
  { title: "Siam Supercar Rental", descriptionTh: "แพลตฟอร์มเช่าซูเปอร์คาร์หรูระดับ VIP ในกรุงเทพฯ พร้อมระบบจองออนไลน์และกองยาน 50+ คัน", descriptionEn: "Premium supercar rental platform in Bangkok with online booking system and 50+ luxury fleet", tech: ["TypeScript","Tailwind CSS"], demoLink: "https://siamsupercarrental.com" },
  { title: "VIN Projects", descriptionTh: "เว็บไซต์โปรเจคและพอร์ตโฟลิโอสำหรับนำเสนอผลงานและบริการอย่างเป็นทางการ", descriptionEn: "Project portfolio and service showcase website with modern design and content management", tech: ["Next.js","TypeScript","Tailwind CSS"], demoLink: "https://vinprojects.org" },
  { title: "Homeward Stay", descriptionTh: "แพลตฟอร์มคัดสรรที่พักในเขาใหญ่ พร้อมระบบค้นหา แผนที่อินเตอร์แอคทีฟ และข้อมูลสถานที่ท่องเที่ยว", descriptionEn: "Curated villa booking platform for Khao Yai with interactive map, search system and attraction guides", tech: ["Next.js","TypeScript","Tailwind CSS"], demoLink: "https://homewardstay.com" },
  { title: "BUHOWEX Exhibition 2026", descriptionTh: "แพลตฟอร์มงานแสดงสินค้าอุตสาหกรรม Hospitality ระดับนานาชาติ พร้อมระบบลงทะเบียนและจับคู่ธุรกิจ", descriptionEn: "International hospitality industry exhibition platform with exhibitor registration and business matching system", tech: ["Next.js","FastAPI","PostgreSQL","TypeScript","Tailwind CSS","Docker"], demoLink: "https://buhowex.com" },
];
