import logoImage from '../../assets/images/PSG.png.png';

export default function BrandMark({ compact = false, organizationName = '' }) {
  const label = organizationName || 'PSG Asset';
  return <div className={`brand-mark ${compact ? 'brand-mark-compact' : ''}`} aria-label={label}>
    <img src={logoImage} alt={label} className="brand-mark-logo" />
    <span className="brand-mark-copy"><strong>{organizationName || <>PSG <em>ASSET</em></>}</strong><small>Inventory control</small></span>
  </div>;
}
