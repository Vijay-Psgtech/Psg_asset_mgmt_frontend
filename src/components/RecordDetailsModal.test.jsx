import { fireEvent, screen } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { render } from '../test-utils.jsx';
import RecordDetailsModal from './RecordDetailsModal.jsx';

it('shows nested record fields while withholding secret values', () => {
  const onClose = vi.fn();
  render(
    <RecordDetailsModal
      title="Asset details"
      record={{
        name: 'ThinkPad',
        assetTag: 'AST-001',
        serialNumber: 'SERIAL-001',
        licenseKey: 'do-not-show',
        refreshToken: 'do-not-show-either',
        qrCode: 'private-qr-payload',
        institution: { name: 'PSG Medical' },
      }}
      onClose={onClose}
    />
  );

  expect(screen.getByRole('dialog')).toBeInTheDocument();
  expect(screen.getByText('Asset Tag')).toBeInTheDocument();
  expect(screen.getByText('Institution / Name')).toBeInTheDocument();
  expect(screen.getByText('PSG Medical')).toBeInTheDocument();
  expect(screen.queryByText(/do-not-show|private-qr-payload/)).not.toBeInTheDocument();

  fireEvent.keyDown(document, { key: 'Escape' });
  expect(onClose).toHaveBeenCalledOnce();
});
