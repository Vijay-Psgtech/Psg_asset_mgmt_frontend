import { describe, expect, it } from 'vitest';
import { parseAssetCsv } from './assetCsv.js';

describe('parseAssetCsv', () => {
  it('handles quoted commas and normalizes costs and dates', () => {
    const [asset] = parseAssetCsv('name,category,notes,purchaseCost,purchaseDate\r\nLaptop,Laptop,"Desk, east",1299.5,2026-01-15');

    expect(asset).toEqual({
      name: 'Laptop',
      category: 'Laptop',
      notes: 'Desk, east',
      purchaseCost: 1299.5,
      purchaseDate: '2026-01-15T00:00:00.000Z',
    });
  });

  it('rejects duplicate headers and invalid numeric values', () => {
    expect(() => parseAssetCsv('name,name,category\nLaptop,Other,Laptop')).toThrow('headers must be non-empty and unique');
    expect(() => parseAssetCsv('name,category,purchaseCost\nLaptop,Laptop,-1')).toThrow('purchaseCost must be a non-negative number');
  });
});
