export const DEFAULT_ASSET_CATEGORIES = ['Laptop', 'Desktop', 'Monitor', 'Phone', 'Tablet', 'Server', 'Networking', 'Peripheral', 'Software License', 'Other'];

export const ASSET_STATUSES = ['pending_deployment', 'available', 'assigned', 'in_maintenance', 'retired', 'lost', 'byod', 'archived', 'deleted', 'disposed'];

export const getAssetStatusLabel = (status, labels = []) => (
  labels.find((item) => item.status === status)?.label || String(status || '').replace(/_/g, ' ')
);

export const getAssetStatusColor = (status, labels = []) => labels.find((item) => item.status === status)?.color || '';
