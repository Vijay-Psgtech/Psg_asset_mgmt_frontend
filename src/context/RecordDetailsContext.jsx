import { createContext, useCallback, useContext, useState } from 'react';
import RecordDetailsModal from '../components/RecordDetailsModal.jsx';

const RecordDetailsContext = createContext(null);

export function RecordDetailsProvider({ children }) {
  const [selection, setSelection] = useState(null);
  const closeDetails = useCallback(() => setSelection(null), []);
  const openDetails = useCallback((record, title) => {
    setSelection({ record, title });
  }, []);

  return (
    <RecordDetailsContext.Provider value={openDetails}>
      {children}
      {selection && (
        <RecordDetailsModal
          record={selection.record}
          title={selection.title}
          onClose={closeDetails}
        />
      )}
    </RecordDetailsContext.Provider>
  );
}

export function useRecordDetails() {
  const openDetails = useContext(RecordDetailsContext);
  if (!openDetails) {
    throw new Error('useRecordDetails must be used within a RecordDetailsProvider');
  }
  return openDetails;
}
