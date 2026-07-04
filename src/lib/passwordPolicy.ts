// Kebijakan password bersama (dipakai form registrasi & ganti password profil).
// Aturan HARUS konsisten dengan util backend PasswordPolicy.java:
//   panjang 10–15, wajib huruf besar + huruf kecil + angka, tolak password sangat umum.

export const PASSWORD_MIN = 10;
export const PASSWORD_MAX = 15;

export const PASSWORD_HINT =
  '10–15 karakter, kombinasi huruf besar, huruf kecil, dan angka.';

// Daftar password paling umum (lowercase). Ditolak apa pun kombinasi kapitalnya.
// Bukan daftar lengkap — menangkap yang paling sering dipakai + varian yang lolos
// aturan panjang/kompleksitas (mis. "Password123").
export const COMMON_PASSWORDS: Set<string> = new Set([
  'password', 'password1', 'password12', 'password123', 'password1234',
  'passw0rd', 'passw0rd123', 'p@ssw0rd', 'p@ssword123', 'passwordpassword',
  '1234567890', '12345678901', '123456789012', '1234567890123',
  '0123456789', 'qwerty123', 'qwerty1234', 'qwertyuiop', 'qwerty12345',
  'asdfghjkl', 'zxcvbnm123', '1q2w3e4r5t', '1qaz2wsx3edc', 'q1w2e3r4t5',
  'admin123', 'admin1234', 'administrator', 'administrator1', 'root1234',
  'welcome123', 'welcome1234', 'letmein123', 'iloveyou123', 'sunshine123',
  'monkey12345', 'football123', 'baseball123', 'dragon12345', 'master1234',
  'superman123', 'batman12345', 'trustno1234', 'whatever123', 'freedom123',
  'abcd123456', 'abcdefghij', 'abc12345678', 'aaaaaaaaaa', 'aaaaaaaaaaaa',
  'garasin123', 'bengkel123', 'bengkel1234', 'indonesia123', 'jakarta123',
  'test1234567', 'testing1234', 'user1234567', 'default1234', 'changeme123',
  'secret12345', 'password!23', 'pass12345678', 'login123456', 'access1234',
  'qazwsxedc123', 'zaq12wsx3edc', '1234qwerasdf', 'asdf12345678', 'poiuytrewq1',
]);

/**
 * Validasi password terhadap kebijakan. Kembalikan pesan error (Indonesia)
 * atau null bila valid.
 */
export function validatePassword(pw: string): string | null {
  if (!pw || pw.length < PASSWORD_MIN) {
    return `Password minimal ${PASSWORD_MIN} karakter`;
  }
  if (pw.length > PASSWORD_MAX) {
    return `Password maksimal ${PASSWORD_MAX} karakter`;
  }
  if (!/[a-z]/.test(pw)) {
    return 'Password wajib mengandung huruf kecil';
  }
  if (!/[A-Z]/.test(pw)) {
    return 'Password wajib mengandung huruf besar';
  }
  if (!/[0-9]/.test(pw)) {
    return 'Password wajib mengandung angka';
  }
  if (COMMON_PASSWORDS.has(pw.toLowerCase())) {
    return 'Password terlalu umum, gunakan yang lebih sulit ditebak';
  }
  return null;
}
