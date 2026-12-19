import { NextResponse } from 'next/server';
import { foodCatalog } from '@/lib/food';

export async function GET(
  _req: Request,
  context: { params: Promise<{ code: string }> }
) {
  const { code } = await context.params;
  const product = await foodCatalog.fetchByBarcode(code);

  if (!product) {
    return NextResponse.json({ error: 'Product not found' }, { status: 404 });
  }

  return NextResponse.json(product, {
    headers: {
      // Matches the 24-hour caching ceiling
      'Cache-Control': 'public, s-maxage=86400, stale-while-revalidate=3600',
    },
  });
}
