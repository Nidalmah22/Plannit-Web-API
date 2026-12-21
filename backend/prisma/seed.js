// prisma/seed.js
// Seeds the initial marketplace categories (Phase 2A). Creates NO users, providers or listings.
//
// Safe to run any number of times:
//   - a category whose slug does not exist yet is created;
//   - an existing category is left exactly as it is (never overwritten), so later edits
//     (e.g. renaming or deactivating a category) are not undone by re-running the seed.
//
// Run with: npm run db:seed   (also runs automatically after `prisma migrate reset`)
//
// Slugs are stable identifiers used in URLs. Where a category matches one of the frontend's
// existing demo categories, the same slug is reused (venues, dresses, menswear, decor,
// catering, planners) so links such as /explore/venues keep working.

require("dotenv").config({ quiet: true });

const { PrismaClient } = require("@prisma/client");

const CATEGORIES = [
  {
    slug: "venues",
    nameEn: "Venues & Halls",
    nameAr: "القاعات وأماكن المناسبات",
    descriptionEn: "Wedding halls, ballrooms, gardens and rooftops for every occasion.",
    descriptionAr: "قاعات أفراح وصالات فاخرة وحدائق وتراسات لكل المناسبات.",
  },
  {
    slug: "photography",
    nameEn: "Photography",
    nameAr: "التصوير الفوتوغرافي",
    descriptionEn: "Professional photographers for weddings, engagements and events.",
    descriptionAr: "مصورون محترفون للأعراس والخطوبات والمناسبات.",
  },
  {
    slug: "videography",
    nameEn: "Videography",
    nameAr: "تصوير الفيديو",
    descriptionEn: "Cinematic event films, highlights and drone coverage.",
    descriptionAr: "أفلام سينمائية للمناسبات ولقطات مميزة وتصوير جوي.",
  },
  {
    slug: "dresses",
    nameEn: "Wedding Dresses",
    nameAr: "فساتين الزفاف",
    descriptionEn: "Bridal gowns and evening dresses for sale or rent.",
    descriptionAr: "فساتين زفاف وسهرة للبيع أو الإيجار.",
  },
  {
    slug: "menswear",
    nameEn: "Men's Suits",
    nameAr: "البدلات الرجالية",
    descriptionEn: "Tuxedos and tailored suits for grooms and guests.",
    descriptionAr: "بدلات توكسيدو وبدلات مفصّلة للعرسان والضيوف.",
  },
  {
    slug: "beauty-makeup",
    nameEn: "Beauty & Makeup",
    nameAr: "التجميل والمكياج",
    descriptionEn: "Makeup artists, hair stylists and beauty salons.",
    descriptionAr: "خبيرات مكياج وتصفيف شعر وصالونات تجميل.",
  },
  {
    slug: "decor",
    nameEn: "Decoration",
    nameAr: "الديكور والتزيين",
    descriptionEn: "Stage design, lighting and event decoration.",
    descriptionAr: "تصميم الكوشة والإضاءة وتزيين المناسبات.",
  },
  {
    slug: "catering",
    nameEn: "Catering",
    nameAr: "الضيافة والتموين",
    descriptionEn: "Buffets, plated dinners and hospitality services.",
    descriptionAr: "بوفيهات وعشاء رسمي وخدمات ضيافة.",
  },
  {
    slug: "cakes-sweets",
    nameEn: "Cakes & Sweets",
    nameAr: "الكيك والحلويات",
    descriptionEn: "Wedding cakes, desserts and sweet tables.",
    descriptionAr: "كيك الأعراس والحلويات وطاولات الضيافة الحلوة.",
  },
  {
    slug: "flowers",
    nameEn: "Flowers",
    nameAr: "الزهور",
    descriptionEn: "Bridal bouquets, floral arrangements and installations.",
    descriptionAr: "باقات العروس وتنسيقات وتصاميم الزهور.",
  },
  {
    slug: "djs-music",
    nameEn: "DJs & Music",
    nameAr: "دي جي والموسيقى",
    descriptionEn: "DJs, live bands, zaffeh and sound systems.",
    descriptionAr: "دي جي وفرق موسيقية وزفّة وأنظمة صوت.",
  },
  {
    slug: "studios",
    nameEn: "Studios",
    nameAr: "الاستوديوهات",
    descriptionEn: "Photo and video studios for sessions and shoots.",
    descriptionAr: "استوديوهات تصوير فوتوغرافي وفيديو للجلسات.",
  },
  {
    slug: "planners",
    nameEn: "Wedding Planning",
    nameAr: "تنظيم حفلات الزفاف",
    descriptionEn: "Full-service planners and day-of coordinators.",
    descriptionAr: "منظمو حفلات بخدمة كاملة وتنسيق يوم الحفل.",
  },
  {
    slug: "invitations",
    nameEn: "Invitations",
    nameAr: "بطاقات الدعوة",
    descriptionEn: "Printed and digital invitation cards.",
    descriptionAr: "بطاقات دعوة مطبوعة وإلكترونية.",
  },
  {
    slug: "transportation",
    nameEn: "Transportation",
    nameAr: "النقل والمواصلات",
    descriptionEn: "Wedding cars, limousines and guest transport.",
    descriptionAr: "سيارات الزفاف والليموزين ونقل الضيوف.",
  },
];

async function seedCategories(prisma) {
  let created = 0;
  let kept = 0;

  await prisma.$transaction(async (tx) => {
    for (const [index, category] of CATEGORIES.entries()) {
      const existing = await tx.category.findUnique({
        where: { slug: category.slug },
        select: { id: true },
      });
      if (existing) {
        kept += 1;
        continue;
      }
      await tx.category.create({
        data: { ...category, sortOrder: (index + 1) * 10, isActive: true },
      });
      created += 1;
    }
  });

  return { created, kept, total: CATEGORIES.length };
}

async function main() {
  const prisma = new PrismaClient();
  try {
    const result = await seedCategories(prisma);
    console.log(
      `Categories: ${result.created} created, ${result.kept} already existed (${result.total} defined).`
    );
  } finally {
    await prisma.$disconnect();
  }
}

if (require.main === module) {
  main().catch((err) => {
    console.error("Seeding failed:", err.message);
    process.exitCode = 1;
  });
}

module.exports = { CATEGORIES, seedCategories };
