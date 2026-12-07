export const EMOJIS = ['🌻','🏃','💧','📚','🧘','🌿','✍️','🎯','🏋️','🍎','🎨','🎵','😴','🧹','💻','🌞','🚴','🧃','🛁','🌱','💊','🥗','💪','🧠','🫁']
export const NOTE_COLORS = ['#FEF9C3','#FED7AA','#D1FAE5','#DBEAFE','#F3E8FF','#FFE4E6','#ECFCCB','#CFFAFE']
export const MONTHS = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec']
export const DAYS = ['Sun','Mon','Tue','Wed','Thu','Fri','Sat']
export const DLBL = ['S','M','T','W','T','F','S']
export const EVT_EMOJIS = ['💕','💼','🎓','🏠','✈️','🎮','🏋️','🎨','🎵','💻','🌍','🤝','👨‍👩‍👧','💊','🏆','📖','🌱','💡','🎯','⚽','🎸','🏖️','🏔️','🚀','🎭','🍜','🐾','💰','🎧','💑','👶','🐶','🏢','🚗','🌙','❄️','🔥','🍺','🎓','🧠']
export const EVT_COLORS = ['#F472B6','#60A5FA','#34D399','#FBBF24','#F97316','#EF4444','#A78BFA','#22D3EE','#FB923C','#4ADE80','#E879F9','#38BDF8','#94A3B8','#FCD34D','#2DD4BF','#F87171']

export const EXPENSE_CATEGORIES = [
  { key: 'food',      label: 'Makanan',    icon: '🍔', color: '#F97316' },
  { key: 'transport', label: 'Transport',  icon: '🚗', color: '#3B82F6' },
  { key: 'shopping',  label: 'Belanja',    icon: '🛍️', color: '#EC4899' },
  { key: 'bills',     label: 'Tagihan',    icon: '🧾', color: '#EF4444' },
  { key: 'fun',       label: 'Hiburan',    icon: '🎮', color: '#8B5CF6' },
  { key: 'health',    label: 'Kesehatan',  icon: '💊', color: '#22C55E' },
  { key: 'education', label: 'Pendidikan', icon: '📚', color: '#6366F1' },
  { key: 'other_exp', label: 'Lainnya',    icon: '📦', color: '#94A3B8' },
]

export const INCOME_CATEGORIES = [
  { key: 'salary',    label: 'Gaji',      icon: '💼', color: '#22C55E' },
  { key: 'bonus',     label: 'Bonus',     icon: '🎁', color: '#F59E0B' },
  { key: 'gift',      label: 'Hadiah',    icon: '💝', color: '#EC4899' },
  { key: 'invest',    label: 'Investasi', icon: '📈', color: '#0EA5E9' },
  { key: 'other_inc', label: 'Lainnya',   icon: '📦', color: '#94A3B8' },
]

// Balancing entry written by "Reset saldo": moves the balance, never counts as income or spending
export const ADJUST_CATEGORY = { key: 'adjust', label: 'Reset saldo', icon: '🔄', color: '#64748B' }

export const WARDROBE_CATEGORIES = [
  { key: 'top',       label: 'Atasan',        icon: '👚', color: '#EC4899' },
  { key: 'tshirt',    label: 'Kaos',          icon: '👕', color: '#3B82F6' },
  { key: 'shirt',     label: 'Kemeja',        icon: '👔', color: '#6366F1' },
  { key: 'outer',     label: 'Outer/Jaket',   icon: '🧥', color: '#8B5CF6' },
  { key: 'bottom',    label: 'Bawahan',       icon: '👖', color: '#0EA5E9' },
  { key: 'dress',     label: 'Dress',         icon: '👗', color: '#F472B6' },
  { key: 'shoes',     label: 'Sepatu',        icon: '👟', color: '#F97316' },
  { key: 'bag',       label: 'Tas',           icon: '👜', color: '#A16207' },
  { key: 'accessory', label: 'Aksesoris',     icon: '💍', color: '#F59E0B' },
  { key: 'innerwear', label: 'Pakaian Dalam', icon: '🩲', color: '#FB7185' },
  { key: 'sport',     label: 'Olahraga',      icon: '🎽', color: '#22C55E' },
  { key: 'sleep',     label: 'Tidur',         icon: '🩳', color: '#14B8A6' },
  { key: 'other',     label: 'Lainnya',       icon: '📦', color: '#94A3B8' },
]

export const ARCHIVE_REASONS = [
  { key: 'tidak_muat',   label: 'Tidak muat',   icon: '📏' },
  { key: 'tidak_suka',   label: 'Sudah gak betah', icon: '😐' },
  { key: 'rusak',        label: 'Rusak',        icon: '🩹' },
  { key: 'mau_dijual',   label: 'Mau dijual',   icon: '🏷️' },
  { key: 'mau_didonasi', label: 'Mau didonasi', icon: '🤲' },
  { key: 'lainnya',      label: 'Lainnya',      icon: '📦' },
]

export const WARDROBE_COLORS = [
  { key: 'black',  label: 'Hitam',   hex: '#1F2937' },
  { key: 'white',  label: 'Putih',   hex: '#FFFFFF' },
  { key: 'grey',   label: 'Abu',     hex: '#9CA3AF' },
  { key: 'navy',   label: 'Navy',    hex: '#1E3A8A' },
  { key: 'blue',   label: 'Biru',    hex: '#3B82F6' },
  { key: 'green',  label: 'Hijau',   hex: '#22C55E' },
  { key: 'olive',  label: 'Olive',   hex: '#65A30D' },
  { key: 'yellow', label: 'Kuning',  hex: '#FACC15' },
  { key: 'orange', label: 'Oranye',  hex: '#F97316' },
  { key: 'red',    label: 'Merah',   hex: '#EF4444' },
  { key: 'pink',   label: 'Pink',    hex: '#F9A8D4' },
  { key: 'purple', label: 'Ungu',    hex: '#A855F7' },
  { key: 'brown',  label: 'Cokelat', hex: '#92400E' },
  { key: 'beige',  label: 'Krem',    hex: '#E7D7B9' },
  { key: 'multi',  label: 'Motif',   hex: 'conic-gradient(#EF4444,#FACC15,#22C55E,#3B82F6,#A855F7,#EF4444)' },
]

export const WARDROBE_SEASONS = [
  { key: 'all',   label: 'Semua',   icon: '🌤️' },
  { key: 'dry',   label: 'Kemarau', icon: '☀️' },
  { key: 'rainy', label: 'Hujan',   icon: '🌧️' },
]

export const BOOK_STATUSES = [
  { key: 'reading', label: 'Sedang Baca', icon: '📖', color: '#F59E0B' },
  { key: 'want',    label: 'Mau Baca',    icon: '🔖', color: '#3B82F6' },
  { key: 'done',    label: 'Selesai',     icon: '✅', color: '#22C55E' },
  { key: 'dnf',     label: 'Berhenti',    icon: '⏸️', color: '#94A3B8' },
]

export const BOOK_FORMATS = [
  { key: 'physical',  label: 'Fisik',     icon: '📚' },
  { key: 'ebook',     label: 'Ebook',     icon: '📱' },
  { key: 'audiobook', label: 'Audiobook', icon: '🎧' },
]

export const BOOK_GENRES = [
  'Fiksi', 'Non-fiksi', 'Self-improvement', 'Bisnis', 'Psikologi', 'Sejarah', 'Sains',
  'Fantasi', 'Romance', 'Misteri/Thriller', 'Biografi', 'Agama', 'Komik/Manga', 'Puisi', 'Lainnya',
]
