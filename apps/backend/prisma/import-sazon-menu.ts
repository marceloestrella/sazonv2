// Imports the Sazón menu (prisma/sazon-menu.json, exported from the old
// sazon repo's seed) into one branch, ready for the guest table app
// (apps/diner). Safe to run again: everything is upserted by its Sazón id.
//
//   DATABASE_URL=... npx ts-node prisma/import-sazon-menu.ts --branch <branchId> [--tax 16] [--replace]
//
//   --tax      tax rate % included in the prices (default 0; Mexico IVA is 16)
//   --replace  hide this branch's categories/items that are not in the file
//
// Category ids are kept as in Sazón (desayuno, entradas, bebidas, ...): the
// guest app groups the menu by them. Ids are global, so this menu can live in
// one branch only. Dish photos ship with the guest app (apps/diner/public/menu)
// and are served at /mesa/menu/<id>.jpg.
import { PrismaClient } from '@prisma/client';
import { createHash } from 'crypto';
import { existsSync, readFileSync } from 'fs';
import { join } from 'path';

interface SazonMod {
  id: string;
  type: 'radio' | 'check';
  label: string;
  required?: boolean;
  options: { label: string; price: number }[];
}

interface SazonMenu {
  popularDrinks: string[];
  categories: {
    id: string;
    label: string;
    emoji: string | null;
    sortOrder: number;
    menuGroup: string;
  }[];
  dishes: {
    id: string;
    name: string;
    description: string;
    price: number;
    categoryId: string;
    tone: string;
    tags: string[];
    mods: SazonMod[];
    remove: string[];
    sortOrder: number;
    featured: boolean;
    image: string | null;
    subcategory: string | null;
    availableFrom: string | null;
    availableTo: string | null;
    adultsOnly: boolean;
  }[];
}

function arg(name: string) {
  const i = process.argv.indexOf(`--${name}`);
  return i === -1 ? undefined : process.argv[i + 1];
}

const prisma = new PrismaClient();
const PHOTOS_DIR = join(__dirname, '..', '..', 'diner', 'public', 'menu');

async function main() {
  const branchId = arg('branch');
  if (!branchId)
    throw new Error('Usage: --branch <branchId> [--tax 16] [--replace]');
  const taxRatePercent = Number(arg('tax') ?? 0);
  const replace = process.argv.includes('--replace');
  const menu = JSON.parse(
    readFileSync(join(__dirname, 'sazon-menu.json'), 'utf8'),
  ) as SazonMenu;
  // The Sazón seed has a choice group stored as a tag on one dish (refresco):
  // treat anything in `tags` that is not text as a choice group.
  for (const d of menu.dishes) {
    const misplaced = (d.tags as unknown[]).filter(
      (t): t is SazonMod => typeof t === 'object' && t !== null,
    );
    d.tags = (d.tags as unknown[]).filter(
      (t): t is string => typeof t === 'string',
    );
    d.mods = [...d.mods, ...misplaced];
  }

  await prisma.branch.findUniqueOrThrow({ where: { id: branchId } });
  const clash = await prisma.menuCategory.findFirst({
    where: {
      id: { in: menu.categories.map((c) => c.id) },
      branchId: { not: branchId },
    },
  });
  if (clash) {
    throw new Error(
      `Category "${clash.id}" already belongs to another branch (${clash.branchId}).`,
    );
  }

  for (const c of menu.categories) {
    const data = {
      name: c.label,
      emoji: c.emoji,
      menuGroup: c.menuGroup === 'bebida' ? 'bebida' : 'comida',
      sortOrder: c.sortOrder,
      isActive: true,
      showOnWebsite: true,
    };
    await prisma.menuCategory.upsert({
      where: { id: c.id },
      create: { id: c.id, branchId, ...data },
      update: data,
    });
  }

  // The same choice list ("Salsa: Roja / Verde") is one modifier group shared
  // by every dish that offers it.
  const groupIdFor = new Map<string, string>();
  for (const mod of menu.dishes.flatMap((d) => d.mods)) {
    const signature = JSON.stringify([
      mod.label,
      mod.type,
      !!mod.required,
      mod.options,
    ]);
    if (groupIdFor.has(signature)) continue;
    const id = `sazon-${mod.id}-${createHash('sha1').update(signature).digest('hex').slice(0, 8)}`;
    groupIdFor.set(signature, id);
    const data = {
      name: mod.label,
      minSelect: mod.required ? 1 : 0,
      maxSelect: mod.type === 'radio' ? 1 : mod.options.length,
      isRequired: !!mod.required,
    };
    await prisma.modifierGroup.upsert({
      where: { id },
      create: { id, branchId, ...data },
      update: data,
    });
    for (const [i, option] of mod.options.entries()) {
      const optionData = {
        name: option.label,
        priceAdjustment: option.price,
        sortOrder: i,
        isDefault: mod.type === 'radio' && !!mod.required && i === 0,
      };
      await prisma.modifier.upsert({
        where: { id: `${id}-${i}` },
        create: { id: `${id}-${i}`, groupId: id, ...optionData },
        update: optionData,
      });
    }
  }

  const popular = new Set(menu.popularDrinks);
  for (const d of menu.dishes) {
    const photo = d.image?.replace(/^\/menu\//, '') ?? null;
    const data = {
      branchId,
      categoryId: d.categoryId,
      name: d.name,
      description: d.description || null,
      price: d.price,
      taxRatePercent,
      tone: d.tone,
      tags: d.tags,
      removableIngredients: d.remove,
      subcategory: d.subcategory,
      isFeatured: d.featured,
      isPopularDrink: popular.has(d.id),
      adultsOnly: d.adultsOnly,
      availableFrom: d.availableFrom,
      availableTo: d.availableTo,
      imageUrl:
        // Outside the source tree (e.g. in the backend container) the photo
        // folder is not there to check; the guest app falls back to a tone.
        photo &&
        (!existsSync(PHOTOS_DIR) || existsSync(join(PHOTOS_DIR, photo)))
          ? `/mesa/menu/${photo}`
          : null,
      // Sazón had no veg flags; don't claim a dish is vegetarian.
      isVeg: false,
      sortOrder: d.sortOrder,
      isActive: true,
    };
    await prisma.menuItem.upsert({
      where: { id: d.id },
      create: { id: d.id, ...data },
      update: data,
    });
    await prisma.menuItemModifierGroup.deleteMany({
      where: { menuItemId: d.id },
    });
    for (const [i, mod] of d.mods.entries()) {
      const signature = JSON.stringify([
        mod.label,
        mod.type,
        !!mod.required,
        mod.options,
      ]);
      await prisma.menuItemModifierGroup.create({
        data: {
          menuItemId: d.id,
          modifierGroupId: groupIdFor.get(signature)!,
          sortOrder: i,
        },
      });
    }
  }

  if (replace) {
    const hiddenItems = await prisma.menuItem.updateMany({
      where: { branchId, id: { notIn: menu.dishes.map((d) => d.id) } },
      data: { isActive: false },
    });
    const hiddenCategories = await prisma.menuCategory.updateMany({
      where: { branchId, id: { notIn: menu.categories.map((c) => c.id) } },
      data: { isActive: false },
    });
    console.log(
      `Hidden: ${hiddenItems.count} items, ${hiddenCategories.count} categories.`,
    );
  }

  console.log(
    `Imported ${menu.categories.length} categories, ${menu.dishes.length} dishes and ${groupIdFor.size} modifier groups into ${branchId}.`,
  );
}

main()
  .catch((err) => {
    console.error(err instanceof Error ? err.message : err);
    process.exitCode = 1;
  })
  .finally(() => void prisma.$disconnect());
