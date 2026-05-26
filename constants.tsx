
import { Category } from './types';

export const DEFAULT_EXPENSE_CATEGORIES: Category[] = [
  { id: 'cat_food', name: "Makan & Minum", type: 'expense', icon: 'fa-utensils', coaCode: '5100' },
  { id: 'cat_food_grocery', name: "Bahan Masakan", type: 'expense', parentId: 'cat_food', icon: 'fa-shopping-basket', coaCode: '5110' },
  { id: 'cat_food_out', name: "Makan di Luar", type: 'expense', parentId: 'cat_food', icon: 'fa-hamburger', coaCode: '5120' },
  { id: 'cat_food_snack', name: "Jajanan & Kopi", type: 'expense', parentId: 'cat_food', icon: 'fa-coffee', coaCode: '5130' },
  
  { id: 'cat_trans', name: "Transportasi", type: 'expense', icon: 'fa-car', coaCode: '5200' },
  { id: 'cat_trans_fuel', name: "Bensin", type: 'expense', parentId: 'cat_trans', icon: 'fa-gas-pump', coaCode: '5210' },
  { id: 'cat_trans_public', name: "Transportasi Umum", type: 'expense', parentId: 'cat_trans', icon: 'fa-bus', coaCode: '5220' },
  { id: 'cat_trans_online', name: "Ojek & Taksi Online", type: 'expense', parentId: 'cat_trans', icon: 'fa-motorcycle', coaCode: '5230' },
  { id: 'cat_trans_parking', name: "Parkir & Tol", type: 'expense', parentId: 'cat_trans', icon: 'fa-road', coaCode: '5240' },
  { id: 'cat_trans_service', name: "Perawatan Kendaraan", type: 'expense', parentId: 'cat_trans', icon: 'fa-tools', coaCode: '5250' },
  
  { id: 'cat_shop', name: "Belanja", type: 'expense', icon: 'fa-shopping-bag', coaCode: '5300' },
  { id: 'cat_shop_clothes', name: "Pakaian & Aksesoris", type: 'expense', parentId: 'cat_shop', icon: 'fa-tshirt', coaCode: '5310' },
  { id: 'cat_shop_elec', name: "Elektronik", type: 'expense', parentId: 'cat_shop', icon: 'fa-laptop', coaCode: '5320' },
  { id: 'cat_shop_home', name: "Kebutuhan Rumah", type: 'expense', parentId: 'cat_shop', icon: 'fa-house-chimney', coaCode: '5330' },
  { id: 'cat_shop_hobby', name: "Hobi", type: 'expense', parentId: 'cat_shop', icon: 'fa-palette', coaCode: '5340' },

  { id: 'cat_health', name: "Kesehatan", type: 'expense', icon: 'fa-heartbeat', coaCode: '5400' },
  { id: 'cat_health_med', name: "Obat & Suplemen", type: 'expense', parentId: 'cat_health', icon: 'fa-pills', coaCode: '5410' },
  { id: 'cat_health_doc', name: "Dokter & RS", type: 'expense', parentId: 'cat_health', icon: 'fa-user-md', coaCode: '5420' },
  { id: 'cat_health_gym', name: "Olahraga", type: 'expense', parentId: 'cat_health', icon: 'fa-dumbbell', coaCode: '5430' },

  { id: 'cat_edu', name: "Pendidikan", type: 'expense', icon: 'fa-graduation-cap', coaCode: '5500' },
  { id: 'cat_edu_course', name: "Kursus & Pelatihan", type: 'expense', parentId: 'cat_edu', icon: 'fa-book-reader', coaCode: '5510' },
  { id: 'cat_edu_book', name: "Buku & Alat Tulis", type: 'expense', parentId: 'cat_edu', icon: 'fa-book', coaCode: '5520' },

  { id: 'cat_fun', name: "Hiburan", type: 'expense', icon: 'fa-gamepad', coaCode: '5600' },
  { id: 'cat_fun_movie', name: "Bioskop & Streaming", type: 'expense', parentId: 'cat_fun', icon: 'fa-film', coaCode: '5610' },
  { id: 'cat_fun_travel', name: "Liburan & Travel", type: 'expense', parentId: 'cat_fun', icon: 'fa-plane', coaCode: '5620' },

  { id: 'cat_bill', name: "Tagihan & Utilitas", type: 'expense', icon: 'fa-file-invoice', coaCode: '5700' },
  { id: 'cat_bill_util', name: "Listrik & Air", type: 'expense', parentId: 'cat_bill', icon: 'fa-bolt', coaCode: '5710' },
  { id: 'cat_bill_wifi', name: "Internet & TV", type: 'expense', parentId: 'cat_bill', icon: 'fa-wifi', coaCode: '5720' },
  { id: 'cat_comm', name: "Pulsa & Data", type: 'expense', parentId: 'cat_bill', icon: 'fa-mobile-alt', coaCode: '5730' },
  { id: 'cat_bill_gas', name: "Gas LPG", type: 'expense', parentId: 'cat_bill', icon: 'fa-fire', coaCode: '5740' },
  { id: 'cat_bill_water', name: "Air Mineral / Galon", type: 'expense', parentId: 'cat_bill', icon: 'fa-droplet', coaCode: '5750' },

  { id: 'cat_debt', name: "Cicilan & Hutang", type: 'expense', icon: 'fa-credit-card', coaCode: '5800' },
  { id: 'cat_debt_home', name: "Cicilan Rumah", type: 'expense', parentId: 'cat_debt', icon: 'fa-house-user', coaCode: '5810' },
  { id: 'cat_debt_car', name: "Cicilan Kendaraan", type: 'expense', parentId: 'cat_debt', icon: 'fa-car-side', coaCode: '5820' },
  { id: 'cat_debt_cc', name: "Kartu Kredit", type: 'expense', parentId: 'cat_debt', icon: 'fa-credit-card', coaCode: '5830' },

  { id: 'cat_social', name: "Sosial & Donasi", type: 'expense', icon: 'fa-hand-holding-heart', coaCode: '5900' },
  { id: 'cat_social_zakat', name: "Zakat & Sedekah", type: 'expense', parentId: 'cat_social', icon: 'fa-hand-holding-usd', coaCode: '5910' },
  { id: 'cat_social_gift', name: "Hadiah & Kondangan", type: 'expense', parentId: 'cat_social', icon: 'fa-gift', coaCode: '5920' },

  { id: 'cat_personal', name: "Personal & Perawatan", type: 'expense', icon: 'fa-user-sparkles', coaCode: '6000' },
  { id: 'cat_personal_groom', name: "Kecantikan & Skincare", type: 'expense', parentId: 'cat_personal', icon: 'fa-magic', coaCode: '6010' },
  { id: 'cat_personal_hair', name: "Potong Rambut / Salon", type: 'expense', parentId: 'cat_personal', icon: 'fa-cut', coaCode: '6020' },
  { id: 'cat_personal_laundry', name: "Laundry", type: 'expense', parentId: 'cat_personal', icon: 'fa-tshirt', coaCode: '6030' },

  { id: 'cat_insurance', name: "Asuransi & Pajak", type: 'expense', icon: 'fa-shield-alt', coaCode: '6100' },
  { id: 'cat_ins_health', name: "Asuransi Kesehatan / BPJS", type: 'expense', parentId: 'cat_insurance', icon: 'fa-file-medical', coaCode: '6110' },
  { id: 'cat_ins_vehicle', name: "Asuransi Kendaraan", type: 'expense', parentId: 'cat_insurance', icon: 'fa-car-crash', coaCode: '6120' },
  { id: 'cat_tax', name: "Pajak (PBB/STNK)", type: 'expense', parentId: 'cat_insurance', icon: 'fa-file-invoice-dollar', coaCode: '6130' },

  { id: 'cat_family', name: "Keluarga & Anak", type: 'expense', icon: 'fa-users', coaCode: '6200' },
  { id: 'cat_fam_school', name: "Sekolah & Kursus Anak", type: 'expense', parentId: 'cat_family', icon: 'fa-school', coaCode: '6210' },
  { id: 'cat_fam_baby', name: "Kebutuhan Bayi (Susu/Popok)", type: 'expense', parentId: 'cat_family', icon: 'fa-baby', coaCode: '6220' },
  { id: 'cat_fam_allowance', name: "Uang Saku / Jajan Anak", type: 'expense', parentId: 'cat_family', icon: 'fa-wallet', coaCode: '6230' },

  { id: 'cat_pet', name: "Peliharaan", type: 'expense', icon: 'fa-paw', coaCode: '6300' },
  { id: 'cat_pet_food', name: "Makanan Peliharaan", type: 'expense', parentId: 'cat_pet', icon: 'fa-bone', coaCode: '6310' },
  { id: 'cat_pet_vet', name: "Kesehatan Peliharaan", type: 'expense', parentId: 'cat_pet', icon: 'fa-stethoscope', coaCode: '6320' },

  { id: 'cat_other_exp', name: "Lainnya", type: 'expense', icon: 'fa-ellipsis-h', coaCode: '6900' }
];

export const DEFAULT_TRANSFER_CATEGORIES: Category[] = [
  { id: 'cat_transfer', name: "Transfer Antar Akun", type: 'transfer', icon: 'fa-exchange-alt', coaCode: '3000' }
];

export const DEFAULT_INCOME_CATEGORIES: Category[] = [
  { id: 'cat_work', name: "Pekerjaan", type: 'income', icon: 'fa-briefcase', coaCode: '4100' },
  { id: 'cat_salary', name: "Gaji", type: 'income', parentId: 'cat_work', icon: 'fa-wallet', coaCode: '4110' },
  { id: 'cat_bonus', name: "Bonus & THR", type: 'income', parentId: 'cat_work', icon: 'fa-gift', coaCode: '4120' },
  { id: 'cat_commission', name: "Komisi", type: 'income', parentId: 'cat_work', icon: 'fa-percentage', coaCode: '4130' },

  { id: 'cat_biz', name: "Bisnis & Sampingan", type: 'income', icon: 'fa-store', coaCode: '4200' },
  { id: 'cat_sale', name: "Penjualan Produk", type: 'income', parentId: 'cat_biz', icon: 'fa-box', coaCode: '4210' },
  { id: 'cat_freelance', name: "Jasa / Freelance", type: 'income', parentId: 'cat_biz', icon: 'fa-laptop-code', coaCode: '4220' },

  { id: 'cat_inv', name: "Investasi", type: 'income', icon: 'fa-chart-line', coaCode: '4300' },
  { id: 'cat_dividen', name: "Dividen", type: 'income', parentId: 'cat_inv', icon: 'fa-coins', coaCode: '4310' },
  { id: 'cat_interest', name: "Bunga Bank", type: 'income', parentId: 'cat_inv', icon: 'fa-university', coaCode: '4320' },

  { id: 'cat_other_inc', name: "Lainnya (Pemasukan)", type: 'income', icon: 'fa-plus-circle', coaCode: '4400' },
  { id: 'cat_cashback', name: "Cashback", type: 'income', parentId: 'cat_other_inc', icon: 'fa-money-bill-wave', coaCode: '4410' },
  { id: 'cat_gift_inc', name: "Hadiah", type: 'income', parentId: 'cat_other_inc', icon: 'fa-box-open', coaCode: '4420' }
];

export const DEFAULT_CATEGORIES: Category[] = [...DEFAULT_EXPENSE_CATEGORIES, ...DEFAULT_INCOME_CATEGORIES, ...DEFAULT_TRANSFER_CATEGORIES];

export const APP_VERSION = "1.3.1";

// Payment Constants
export const QRIS_IMAGE_URL = "https://api.qrserver.com/v1/create-qr-code/?size=200x200&data=DIREKAPIN_PRO";
export const QRIS_DATA = "00020101021126570011ID.DANA.WWW011893600915300093691102090009369110303UMI51440014ID.CO.QRIS.WWW0215ID10264897116180303UMI5204737253033605802ID5909bremspace6010Kab. Pidie610543152630447EE"; 
export const ADMIN_WHATSAPP_NUMBER = "628111111931";
