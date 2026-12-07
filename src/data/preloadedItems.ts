import { FoundItem, ItemCategory, ItemColor, ItemSize, ItemStatus } from '../types';

export const CATEGORIES: Array<'All' | ItemCategory> = [
  'All',
  'Jewelry',
  'Bags & Purses',
  'Electronics',
  'Footwear',
  'Accessories & IDs',
  'Other',
];

export const COLORS: Array<'All' | ItemColor> = [
  'All',
  'Gold',
  'Black',
  'Brown',
  'White',
  'Silver',
  'Blue',
  'Grey',
];

export const SIZES: Array<'All' | ItemSize> = ['All', 'Small', 'Medium', 'Large'];

export const ITEM_STATUSES: ItemStatus[] = ['Available', 'Claimed', 'Returned'];

export const ADMIN_EMAIL = 'mayurisingh392@gmail.com';

export const OWL_REFERENCE_IMAGE = '/assets/aistudio/images_e3bccdf3.jfif';
export const SAGE_UNIVERSITY_LOGO = '/assets/aistudio/images__3__5514ab81.jfif';

export interface CampusInfrastructureZone {
  id: string;
  name: string;
  group: 'Academic & Admin' | 'Library & Auditoriums' | 'Hostels & Dining' | 'Sports & Gates';
  summary: string;
  searchQuery: string;
}

export const SAGE_CAMPUS_INFRASTRUCTURE: CampusInfrastructureZone[] = [
  {
    id: 'admin-block',
    name: 'Administrative Block',
    group: 'Academic & Admin',
    summary: 'Central university admissions, registry, and the Main Lost & Found Office (Room A-04).',
    searchQuery: 'SAGE University Bhopal Administrative Block',
  },
  {
    id: 'academic-block-f',
    name: 'Academic Block F (Engineering & IT)',
    group: 'Academic & Admin',
    summary: 'Smart classrooms, coding & IT research laboratories, engineering workshops, and seminar rooms.',
    searchQuery: 'SAGE University Bhopal Academic Block',
  },
  {
    id: 'academic-block-b',
    name: 'Academic Block B & Design Studios',
    group: 'Academic & Admin',
    summary: 'ICT-enabled lecture halls, architecture & design studios, and departmental faculty wings.',
    searchQuery: 'SAGE University Bhopal School of Engineering',
  },
  {
    id: 'central-library',
    name: 'Central Library',
    group: 'Library & Auditoriums',
    summary: 'Multi-story academic library with quiet study booths, digital catalog terminals, and reference archives.',
    searchQuery: 'SAGE University Bhopal Library',
  },
  {
    id: 'royal-sage-hall',
    name: 'Royal SAGE Hall (Auditorium)',
    group: 'Library & Auditoriums',
    summary: '1,200-seat centrally air-conditioned auditorium for convocations, symposiums, and cultural festivals.',
    searchQuery: 'Royal SAGE Hall Auditorium SAGE University Bhopal',
  },
  {
    id: 'amphitheater',
    name: 'Open-Air Amphitheater',
    group: 'Library & Auditoriums',
    summary: 'Outdoor courtyard amphitheater connecting the main academic complex and student plazas.',
    searchQuery: 'SAGE University Bhopal Katara Hills',
  },
  {
    id: 'central-cafeteria',
    name: 'Central Cafeteria & Food Court',
    group: 'Hostels & Dining',
    summary: 'Main student dining plaza, indoor seating hall, and outdoor refreshment patio.',
    searchQuery: 'SAGE University Bhopal Canteen Cafeteria',
  },
  {
    id: 'hostels',
    name: 'Boys & Girls Hostel Complex',
    group: 'Hostels & Dining',
    summary: 'On-campus residential hostels with dining mess halls, common rooms, and 24/7 security desks.',
    searchQuery: 'SAGE University Bhopal Hostel',
  },
  {
    id: 'sports-complex',
    name: 'SAGE Sports Complex & Pool',
    group: 'Sports & Gates',
    summary: 'Football & cricket grounds, basketball/volleyball courts, gymnasium, and campus swimming pool.',
    searchQuery: 'SAGE University Bhopal Sports Ground',
  },
  {
    id: 'main-gate',
    name: 'Main Gate & Campus Bus Bay',
    group: 'Sports & Gates',
    summary: 'Sahara Bypass Road main entrance security cabin and university transport shuttle bays.',
    searchQuery: 'SAGE University Bhopal Main Gate Sahara Bypass Road',
  },
];

export const PRELOADED_ITEMS: FoundItem[] = [
  {
    id: 'preloaded_gold_earrings',
    title: 'Gold earrings',
    category: 'Jewelry',
    color: 'Gold',
    size: 'Small',
    locationFound: 'Royal SAGE Hall (Auditorium) — Registration Lobby',
    foundAt: 'Dec 5, 2026 · 4:40 PM',
    description:
      'Pair of delicate 18k yellow-gold small hoop/stud style earrings with butterfly clasp backs, found wrapped in a white tissue near the Royal SAGE Hall registration table.',
    status: 'Available',
    heldLocation: 'Administrative Block · Lost & Found Office (Room A-04)',
    posterLabel: 'Royal SAGE Hall Volunteer Desk',
    campusZone: 'royal-sage-hall',
    createdBy: 'system',
    isPreloaded: true,
  },
  {
    id: 'preloaded_gold_chain',
    title: 'Gold chain / pendant necklace',
    category: 'Jewelry',
    color: 'Gold',
    size: 'Small',
    locationFound: 'Royal SAGE Hall (Auditorium) — Main Seminar Entrance',
    foundAt: 'Dec 6, 2026 · 11:15 AM',
    description:
      'Thin gold chain necklace featuring a small geometric star/leaf pendant charm and spring-ring clasp; faint micro-scratch on the back of the charm.',
    status: 'Available',
    heldLocation: 'Administrative Block · Lost & Found Office (Room A-04)',
    posterLabel: 'Administrative Block Desk',
    campusZone: 'royal-sage-hall',
    createdBy: 'system',
    isPreloaded: true,
  },
  {
    id: 'preloaded_sling_purse',
    title: 'Sling/hand purse',
    category: 'Bags & Purses',
    color: 'Brown',
    size: 'Medium',
    locationFound: 'Central Cafeteria & Food Court — East Seating Patio',
    foundAt: 'Dec 6, 2026 · 1:25 PM',
    description:
      'Tan/brown faux-leather crossbody sling/hand purse with antique brass top zipper, adjustable strap, and a floral fabric key pouch tucked inside.',
    status: 'Available',
    heldLocation: 'Central Cafeteria Counter & Main Security Desk',
    posterLabel: 'Cafeteria Supervisor',
    campusZone: 'central-cafeteria',
    createdBy: 'system',
    isPreloaded: true,
  },
  {
    id: 'preloaded_smartphone',
    title: 'Smartphone',
    category: 'Electronics',
    color: 'Black',
    size: 'Small',
    locationFound: 'Central Library — Quiet Reading Wing (2nd Floor)',
    foundAt: 'Dec 6, 2026 · 3:10 PM',
    description:
      'Black smartphone housed in a transparent silicone case with a small circular metal ring stand on the back; matte screen protector shows light corner wear.',
    status: 'Available',
    heldLocation: 'Central Library Circulation & Archive Desk',
    posterLabel: 'Central Library Staff',
    campusZone: 'central-library',
    createdBy: 'system',
    isPreloaded: true,
  },
  {
    id: 'preloaded_running_shoes',
    title: 'Running shoes / sneakers',
    category: 'Footwear',
    color: 'White',
    size: 'Medium',
    locationFound: 'SAGE Sports Complex — Football & Athletics Pavilion',
    foundAt: 'Dec 5, 2026 · 6:30 PM',
    description:
      'Pair of white and navy athletic running sneakers (Size UK 7) inside a grey drawstring shoe sack left on the Sports Complex pavilion bench.',
    status: 'Available',
    heldLocation: 'SAGE Sports Complex Locker Office · Bin S-02',
    posterLabel: 'Sports Complex Attendant',
    campusZone: 'sports-complex',
    createdBy: 'system',
    isPreloaded: true,
  },
  {
    id: 'preloaded_laptop_backpack',
    title: 'Black laptop backpack',
    category: 'Bags & Purses',
    color: 'Black',
    size: 'Large',
    locationFound: 'Academic Block F (Engineering & IT) — 1st Floor Lab Corridor',
    foundAt: 'Dec 6, 2026 · 10:05 AM',
    description:
      'Large 15-inch padded black nylon laptop backpack with two mesh side bottle pockets, red luggage tag loop on the top handle, and a spiral notebook inside.',
    status: 'Available',
    heldLocation: 'Academic Block F · Ground Floor Security Desk',
    posterLabel: 'Block F Lab Coordinator',
    campusZone: 'academic-block-f',
    createdBy: 'system',
    isPreloaded: true,
  },
  {
    id: 'preloaded_water_bottle',
    title: 'Stainless steel water bottle',
    category: 'Other',
    color: 'Silver',
    size: 'Medium',
    locationFound: 'Open-Air Amphitheater — Student Courtyard Steps',
    foundAt: 'Dec 5, 2026 · 2:50 PM',
    description:
      '750ml brushed silver double-wall insulated stainless steel water bottle with two small dents near the bottom rim and a black screw-top loop cap.',
    status: 'Available',
    heldLocation: 'Administrative Block · Lost & Found Office (Room A-04)',
    posterLabel: 'Campus Grounds Steward',
    campusZone: 'amphitheater',
    createdBy: 'system',
    isPreloaded: true,
  },
  {
    id: 'preloaded_earbuds_case',
    title: 'Wireless earbuds charging case',
    category: 'Electronics',
    color: 'White',
    size: 'Small',
    locationFound: 'Academic Block B — Smart Classroom 204',
    foundAt: 'Dec 6, 2026 · 12:40 PM',
    description:
      'Compact glossy white wireless earbuds charging case with magnetic lid, tiny blue ink mark near the USB-C port, and one right earbud seated inside.',
    status: 'Available',
    heldLocation: 'Academic Block B · Ground Floor Reception',
    posterLabel: 'Block B Academic Coordinator',
    campusZone: 'academic-block-b',
    createdBy: 'system',
    isPreloaded: true,
  },
  {
    id: 'preloaded_student_id',
    title: 'Student ID card with lanyard',
    category: 'Accessories & IDs',
    color: 'Blue',
    size: 'Small',
    locationFound: 'Main Gate & Campus Bus Bay — Sahara Bypass Rd',
    foundAt: 'Dec 6, 2026 · 8:55 AM',
    description:
      'Royal blue woven SAGE University Bhopal lanyard attached to a clear vertical PVC badge sleeve holding a student campus ID card (partially smudged barcode).',
    status: 'Available',
    heldLocation: 'Main Gate Security Cabin · Tag ID-11',
    posterLabel: 'Main Gate Security Officer',
    campusZone: 'main-gate',
    createdBy: 'system',
    isPreloaded: true,
  },
  {
    id: 'preloaded_calculator',
    title: 'Scientific calculator',
    category: 'Electronics',
    color: 'Grey',
    size: 'Small',
    locationFound: 'Central Library — Digital Catalog & Study Booth 7',
    foundAt: 'Dec 5, 2026 · 5:10 PM',
    description:
      'Grey and black pocket scientific calculator with slide-on hard protective cover and multi-line LCD display. Initials "R.M." written faintly inside the slide cover.',
    status: 'Available',
    heldLocation: 'Central Library Circulation & Archive Desk',
    posterLabel: 'Central Library Evening Staff',
    campusZone: 'central-library',
    createdBy: 'system',
    isPreloaded: true,
  },
];

export const DEMO_FILL_SAMPLE = {
  description: 'thin gold necklace with a small charm on the chain, slight scratch on the back',
  lostLocation: 'near Royal SAGE Hall auditorium',
  category: 'Jewelry' as const,
  color: 'Gold' as const,
  size: 'Small' as const,
};
