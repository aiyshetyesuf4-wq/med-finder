const AM = {
  "Amoxicillin": "አሞክሲሲሊን",
  "Paracetamol": "ፓራሲታሞል",
  "Salbutamol": "ሳልቡታሞል",
  "Metformin": "ሜትፎርሚን",
  "Highland Care Pharmacy": "ሃይላንድ ኬር ፋርማሲ",
  "Tana Central Pharmacy": "ጣና ማዕከላዊ ፋርማሲ",
  "Mercy Health Dispensary": "መርሲ የጤና መድኃኒት መደብር",
  "Gondar Royal Pharmacy": "ጎንደር ሮያል ፋርማሲ",
  "Gondar": "ጎንደር",
  "Bahir Dar": "ባሕር ዳር",
  "Addis Ababa": "አዲስ አበባ",
  "Debark": "ደባርቅ",
  "Debre Tabor": "ደብረ ታቦር",
  "Dessie": "ደሴ",
  "Adama": "አዳማ",
  "Hawassa": "ሀዋሳ",
  "Mekelle": "መቀሌ",
};

export function tr(text, lang) {
  return lang === "am" ? AM[text] || text : text;
}

export function toEnglish(query) {
  const q = query.trim();
  const entries = Object.entries(AM);
  const exact = entries.find(([, am]) => am === q);
  if (exact) return exact[0];
  const partial = entries.filter(([, am]) => am.includes(q));
  return partial.length === 1 ? partial[0][0] : q;
}