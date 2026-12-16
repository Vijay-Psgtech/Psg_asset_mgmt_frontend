import { useRecordDetails } from '../context/RecordDetailsContext.jsx';

function getRecordLabel(record) {
  return record?.name
    || record?.title
    || record?.number
    || record?.asset?.name
    || record?.assetTag
    || record?.hostname
    || record?.entityLabel
    || record?.email
    || 'record';
}

export default function DetailTableRow({ record, title, children, className = '', ...props }) {
  const openDetails = useRecordDetails();
  const label = getRecordLabel(record);

  const handleClick = (event) => {
    if (event.target.closest('a, button, input, select, textarea, [role="button"], [role="link"]')) return;
    openDetails(record, title);
  };

  const handleKeyDown = (event) => {
    if (event.target !== event.currentTarget || !['Enter', ' '].includes(event.key)) return;
    event.preventDefault();
    openDetails(record, title);
  };

  return (
    <tr
      {...props}
      tabIndex={0}
      aria-label={`View details for ${label}`}
      aria-haspopup="dialog"
      title={`View details for ${label}`}
      onClick={handleClick}
      onKeyDown={handleKeyDown}
      className={`cursor-pointer focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-accent ${className}`}
    >
      {children}
    </tr>
  );
}
