import { createContext, useContext, useEffect, useMemo } from 'react';
import { useAuth } from './AuthContext.jsx';

const DICTIONARIES = {
  hi: {
    Dashboard: 'डैशबोर्ड', 'Asset Management': 'एसेट प्रबंधन', 'Asset Inventory': 'एसेट सूची', 'Add Asset': 'एसेट जोड़ें',
    'Deployed Assets': 'आवंटित एसेट', 'Ready to Deploy': 'उपलब्ध एसेट', Pending: 'लंबित', Archived: 'संग्रहीत',
    Assignments: 'असाइनमेंट', Maintenance: 'रखरखाव', Reports: 'रिपोर्ट', People: 'लोग', Settings: 'सेटिंग्स',
    Calendar: 'कैलेंडर', Messages: 'संदेश', 'Predefined Kits': 'पूर्वनिर्धारित किट',
    'New Asset': 'नया एसेट', 'Edit Asset': 'एसेट संपादित करें', 'Save Asset': 'एसेट सहेजें', Name: 'नाम', Category: 'श्रेणी',
    Location: 'स्थान', Brand: 'ब्रांड', Model: 'मॉडल', 'Serial Number': 'सीरियल नंबर', Vendor: 'विक्रेता',
    'Purchase Date': 'खरीद की तारीख', 'Purchase Cost (USD)': 'खरीद लागत (USD)', 'Warranty Expiry': 'वारंटी समाप्ति',
    Notes: 'टिप्पणियाँ', 'Scan Asset Tag': 'एसेट टैग स्कैन करें', 'Use Light Mode': 'लाइट मोड', 'Use Dark Mode': 'डार्क मोड',
  },
  ta: {
    Dashboard: 'கட்டுப்பாட்டுப் பலகை', 'Asset Management': 'சொத்து மேலாண்மை', 'Asset Inventory': 'சொத்து பட்டியல்', 'Add Asset': 'சொத்தைச் சேர்',
    'Deployed Assets': 'ஒதுக்கப்பட்ட சொத்துகள்', 'Ready to Deploy': 'கிடைக்கும் சொத்துகள்', Pending: 'நிலுவையில்', Archived: 'காப்பகப்படுத்தப்பட்டது',
    Assignments: 'ஒதுக்கீடுகள்', Maintenance: 'பராமரிப்பு', Reports: 'அறிக்கைகள்', People: 'பயனர்கள்', Settings: 'அமைப்புகள்',
    Calendar: 'நாட்காட்டி', Messages: 'செய்திகள்', 'Predefined Kits': 'முன்வரையறுக்கப்பட்ட தொகுப்புகள்',
    'New Asset': 'புதிய சொத்து', 'Edit Asset': 'சொத்தைத் திருத்து', 'Save Asset': 'சொத்தைச் சேமி', Name: 'பெயர்', Category: 'வகை',
    Location: 'இடம்', Brand: 'பிராண்ட்', Model: 'மாதிரி', 'Serial Number': 'வரிசை எண்', Vendor: 'விற்பனையாளர்',
    'Purchase Date': 'வாங்கிய தேதி', 'Purchase Cost (USD)': 'வாங்கிய விலை (USD)', 'Warranty Expiry': 'உத்தரவாத முடிவு',
    Notes: 'குறிப்புகள்', 'Scan Asset Tag': 'சொத்து குறியீட்டை ஸ்கேன் செய்', 'Use Light Mode': 'ஒளி பயன்முறை', 'Use Dark Mode': 'இருள் பயன்முறை',
  },
};

const LocaleContext = createContext((value) => value);

export function LocaleProvider({ children }) {
  const { user } = useAuth();
  const locale = user?.preferences?.locale || 'en';
  useEffect(() => {
    document.documentElement.lang = locale;
    document.documentElement.dir = 'ltr';
  }, [locale]);
  const translate = useMemo(() => (value) => DICTIONARIES[locale]?.[value] || value, [locale]);
  return <LocaleContext.Provider value={translate}>{children}</LocaleContext.Provider>;
}

export const useTranslate = () => useContext(LocaleContext);
