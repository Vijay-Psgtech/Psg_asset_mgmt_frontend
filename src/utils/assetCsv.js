const ASSET_FIELDS = new Set([
  'assetTag',
  'name',
  'category',
  'brand',
  'model',
  'serialNumber',
  'status',
  'purchaseDate',
  'purchaseCost',
  'vendor',
  'warrantyExpiry',
  'location',
  'notes',
]);

function parseRows(text) {
  const rows = [];
  let row = [];
  let field = '';
  let quoted = false;
  for (let index = 0; index < text.length; index += 1) {
    const character = text[index];
    if (quoted && character === '"' && text[index + 1] === '"') {
      field += '"';
      index += 1;
    } else if (character === '"') {
      if (!quoted && field.length) throw new Error('CSV contains a quote in an unquoted field.');
      quoted = !quoted;
    } else if (!quoted && character === ',') {
      row.push(field);
      field = '';
    } else if (!quoted && (character === '\n' || character === '\r')) {
      if (character === '\r' && text[index + 1] === '\n') index += 1;
      row.push(field);
      if (row.some((cell) => cell.trim())) rows.push(row);
      row = [];
      field = '';
    } else {
      field += character;
    }
  }
  if (quoted) throw new Error('CSV contains an unclosed quoted field.');
  row.push(field);
  if (row.some((cell) => cell.trim())) rows.push(row);
  return rows;
}

function toIsoDate(value, field, rowNumber) {
  const date = new Date(value);
  if (!Number.isFinite(date.getTime())) throw new Error(`Row ${rowNumber}: ${field} must be a valid date.`);
  return date.toISOString();
}

export function parseAssetCsv(text) {
  const rows = parseRows(text.replace(/^\uFEFF/, ''));
  if (rows.length < 2) throw new Error('CSV must include a header and at least one asset.');
  const headers = rows[0].map((header) => header.trim());
  if (headers.some((header) => !header) || new Set(headers).size !== headers.length) {
    throw new Error('CSV headers must be non-empty and unique.');
  }
  const unsupported = headers.find((header) => !ASSET_FIELDS.has(header));
  if (unsupported) throw new Error(`Unsupported asset field: ${unsupported}`);
  if (!headers.includes('name') || !headers.includes('category')) {
    throw new Error('CSV must include name and category columns.');
  }

  return rows.slice(1).map((cells, index) => {
    if (cells.length !== headers.length) throw new Error(`Row ${index + 2}: expected ${headers.length} columns.`);
    const record = {};
    headers.forEach((header, cellIndex) => {
      const value = cells[cellIndex].trim();
      if (!value) return;
      if (header === 'purchaseCost') {
        const cost = Number(value);
        if (!Number.isFinite(cost) || cost < 0) throw new Error(`Row ${index + 2}: purchaseCost must be a non-negative number.`);
        record[header] = cost;
      } else if (header === 'purchaseDate' || header === 'warrantyExpiry') {
        record[header] = toIsoDate(value, header, index + 2);
      } else {
        record[header] = value;
      }
    });
    return record;
  });
}
