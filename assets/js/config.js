/* Konfigurasi TU SMANCAR — Mode Supabase (produksi).
 *
 * Terhubung ke project Supabase TU SMANCAR sekolah. Publishable key
 * di bawah adalah kunci publik aplikasi web dan memang untuk ditanam
 * di frontend; keamanan data dijaga Row Level Security di database.
 *
 * Jangan pernah menulis secret key / service_role key di file ini,
 * karena file ini terkirim ke browser setiap pengguna.
 */
window.TU_CONFIG = {
  SUPABASE_URL: 'https://rcwizouwvtgnnzdmveps.supabase.co',
  SUPABASE_ANON_KEY: 'sb_publishable_dpQFyX8BLTJopN1IcK2Gdg_uDeqos1K'
};
