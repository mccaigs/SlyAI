import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
  console.log('🌱 Seeding plans...');

  // Define plans with multi-currency pricing
  const plans = [
    {
      slug: 'pro',
      name: 'Pro',
      description: 'Perfect for students who need more power',
      isActive: true,
      isPublic: true,
      isHighlighted: false,
      isFairUse: false,
      displayOrder: 1,
      prices: [
        { currency: 'GBP', amount: 1900 }, // £19.00
        { currency: 'USD', amount: 2400 }, // $24.00
        { currency: 'EUR', amount: 2200 }, // €22.00
      ],
    },
    {
      slug: 'elite',
      name: 'Elite',
      description: 'For serious students and researchers',
      isActive: true,
      isPublic: true,
      isHighlighted: true,
      isFairUse: false,
      displayOrder: 2,
      prices: [
        { currency: 'GBP', amount: 2900 }, // £29.00
        { currency: 'USD', amount: 3600 }, // $36.00
        { currency: 'EUR', amount: 3400 }, // €34.00
      ],
    },
    {
      slug: 'ultimate',
      name: 'Ultimate',
      description: 'Maximum features for demanding workloads',
      isActive: true,
      isPublic: true,
      isHighlighted: false,
      isFairUse: false,
      displayOrder: 3,
      prices: [
        { currency: 'GBP', amount: 3900 }, // £39.00
        { currency: 'USD', amount: 4900 }, // $49.00
        { currency: 'EUR', amount: 4500 }, // €45.00
      ],
    },
    {
      slug: 'vip',
      name: 'VIP',
      description: 'Premium support and priority access',
      isActive: true,
      isPublic: true,
      isHighlighted: false,
      isFairUse: false,
      displayOrder: 4,
      prices: [
        { currency: 'GBP', amount: 4900 }, // £49.00
        { currency: 'USD', amount: 6200 }, // $62.00
        { currency: 'EUR', amount: 5700 }, // €57.00
      ],
    },
    {
      slug: 'max',
      name: 'Max',
      description: 'Fair-use unlimited plan for power users',
      isActive: true,
      isPublic: true,
      isHighlighted: false,
      isFairUse: true,
      displayOrder: 5,
      prices: [
        { currency: 'GBP', amount: 9900 }, // £99.00
        { currency: 'USD', amount: 12500 }, // $125.00
        { currency: 'EUR', amount: 11500 }, // €115.00
      ],
    },
  ];

  for (const planData of plans) {
    const { prices, ...planFields } = planData;

    // Create or update plan
    const plan = await prisma.plan.upsert({
      where: { slug: planData.slug },
      update: planFields,
      create: {
        ...planFields,
        // Provide defaults for removed fields if they still exist in DB
        ...(planFields as any),
      },
    });

    console.log(`✓ Created/updated plan: ${plan.name}`);

    // Create or update prices for this plan
    for (const priceData of prices) {
      await prisma.planPrice.upsert({
        where: {
          planId_currency: {
            planId: plan.id,
            currency: priceData.currency,
          },
        },
        update: {
          amount: priceData.amount,
          stripePriceId: null, // Will be set by admin
        },
        create: {
          planId: plan.id,
          currency: priceData.currency,
          amount: priceData.amount,
          stripePriceId: null,
        },
      });
    }
  }

  console.log('✅ Seeding complete!');
}

main()
  .catch((e) => {
    console.error('❌ Seeding failed:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
