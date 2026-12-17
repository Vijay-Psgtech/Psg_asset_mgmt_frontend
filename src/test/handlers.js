import { http, HttpResponse } from 'msw';

export const handlers = [
  http.get('*/api/assets/configuration', () => HttpResponse.json({
    configuration: { assetCategories: [], assetModels: [], assetStatusLabels: [], assetCustomFields: [] },
  })),
  http.get('*/api/locations', () => HttpResponse.json({ locations: [] })),
];
