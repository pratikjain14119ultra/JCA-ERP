import { LineItem, CatalogProduct } from '../types';

export const STANDARD_PRODUCT_CATEGORIES = [
  'HM-HDPE',
  'Printed Poly',
  'Laminated Pouch',
  'LDPE',
  'PP Bags',
  'BOPP & Tapes',
  'Stretch & Shrink Film',
  'Courier Bags',
  'Garbage Bags',
];

export interface CategorySuggestion {
  category: string;
  matchedKeyword: string;
  confidence: 'high' | 'medium';
}

export function detectProductCategory(
  items: LineItem[],
  catalogProducts: CatalogProduct[] = []
): CategorySuggestion | null {
  if (!items || items.length === 0) return null;

  // 1. First check catalog product exact matches if available
  if (catalogProducts && catalogProducts.length > 0) {
    for (const item of items) {
      if (!item.description) continue;
      const descLower = item.description.toLowerCase().trim();
      const matchedCatalog = catalogProducts.find((cp) => {
        const pName = cp.productName.toLowerCase().trim();
        return pName && (descLower.includes(pName) || pName.includes(descLower));
      });
      if (matchedCatalog && matchedCatalog.category) {
        return {
          category: matchedCatalog.category,
          matchedKeyword: matchedCatalog.productName,
          confidence: 'high',
        };
      }
    }
  }

  // 2. Keyword detection rules
  const fullText = items
    .map(
      (i) =>
        `${i.description || ''} ${i.bagSize || ''} ${i.micronGauge || ''} ${i.materialType || ''} ${i.dyeCode || ''}`
    )
    .join(' ')
    .toLowerCase();

  if (!fullText.trim()) return null;

  // Rule checks ordered by priority
  if (
    fullText.includes('printed') ||
    fullText.includes('printing') ||
    fullText.includes('print') ||
    fullText.includes('flexo') ||
    fullText.includes('rotogravure') ||
    fullText.includes('multicolor')
  ) {
    return {
      category: 'Printed Poly',
      matchedKeyword: 'Printed / Flexo',
      confidence: 'high',
    };
  }

  if (
    fullText.includes('hm-hdpe') ||
    fullText.includes('hm/hdpe') ||
    fullText.includes('hm hdpe') ||
    fullText.includes('hdpe') ||
    fullText.includes('hm')
  ) {
    return {
      category: 'HM-HDPE',
      matchedKeyword: 'HM-HDPE',
      confidence: 'high',
    };
  }

  if (
    fullText.includes('laminated') ||
    fullText.includes('lamination') ||
    fullText.includes('pouch') ||
    fullText.includes('zipper') ||
    fullText.includes('standup') ||
    fullText.includes('stand-up') ||
    fullText.includes('3 layer') ||
    fullText.includes('2 layer')
  ) {
    return {
      category: 'Laminated Pouch',
      matchedKeyword: 'Laminated / Pouch',
      confidence: 'high',
    };
  }

  if (
    fullText.includes('ldpe') ||
    fullText.includes('low density') ||
    fullText.includes('ld liner') ||
    fullText.includes('ld bags') ||
    fullText.includes('ld')
  ) {
    return {
      category: 'LDPE',
      matchedKeyword: 'LDPE',
      confidence: 'medium',
    };
  }

  if (
    fullText.includes('pp bags') ||
    fullText.includes('pp bag') ||
    fullText.includes('polypropylene') ||
    fullText.includes('pp') ||
    fullText.includes('woven')
  ) {
    return {
      category: 'PP Bags',
      matchedKeyword: 'PP Bags',
      confidence: 'medium',
    };
  }

  if (
    fullText.includes('bopp') ||
    fullText.includes('tape') ||
    fullText.includes('adhesive')
  ) {
    return {
      category: 'BOPP & Tapes',
      matchedKeyword: 'BOPP / Tape',
      confidence: 'medium',
    };
  }

  if (
    fullText.includes('stretch') ||
    fullText.includes('shrink') ||
    fullText.includes('film') ||
    fullText.includes('roll')
  ) {
    return {
      category: 'Stretch & Shrink Film',
      matchedKeyword: 'Stretch / Film',
      confidence: 'medium',
    };
  }

  if (
    fullText.includes('courier') ||
    fullText.includes('tamper') ||
    fullText.includes('pod bag')
  ) {
    return {
      category: 'Courier Bags',
      matchedKeyword: 'Courier',
      confidence: 'medium',
    };
  }

  if (
    fullText.includes('garbage') ||
    fullText.includes('trash') ||
    fullText.includes('bin liner')
  ) {
    return {
      category: 'Garbage Bags',
      matchedKeyword: 'Garbage Bags',
      confidence: 'medium',
    };
  }

  return null;
}
