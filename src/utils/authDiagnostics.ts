export interface AuthDiagnostic {
  code: string;
  title: string;
  explanation: string;
  suggestion: string;
  recommendNewTab: boolean;
}

function extractErrorCode(err: unknown): string {
  if (err && typeof err === 'object' && 'code' in err && typeof (err as { code?: unknown }).code === 'string') {
    return (err as { code: string }).code;
  }
  const msg = err instanceof Error ? err.message : String(err ?? '');
  const match = msg.match(/\((auth\/[a-z0-9-]+)\)/i) || msg.match(/\b(auth\/[a-z0-9-]+)\b/i);
  return match ? match[1].toLowerCase() : 'unknown';
}

export function diagnoseAuthError(err: unknown, hostname = ''): AuthDiagnostic {
  const code = extractErrorCode(err);
  const rawMessage = err instanceof Error ? err.message : String(err ?? '');

  switch (code) {
    case 'auth/popup-blocked':
      return {
        code,
        title: 'Popup Login Diblokir Browser / Preview',
        explanation:
          'Browser atau jendela preview memblokir popup Google Sign-In sehingga halaman login tidak dapat terbuka.',
        suggestion:
          'Klik "Buka App di Tab Baru" di bawah lalu login langsung dari tab baru tersebut, atau izinkan popup untuk situs ini.',
        recommendNewTab: true,
      };
    case 'auth/popup-closed-by-user':
      return {
        code,
        title: 'Jendela Login Ditutup Sebelum Selesai',
        explanation:
          'Popup login Google ditutup sebelum proses pilih akun selesai (sering terjadi di preview atau browser HP saat berpindah tab).',
        suggestion:
          'Klik "Coba Login Lagi", atau klik "Buka App di Tab Baru" agar login Google berjalan stabil tanpa terpotong iframe.',
        recommendNewTab: true,
      };
    case 'auth/cancelled-popup-request':
      return {
        code,
        title: 'Permintaan Login Sebelumnya Dibatalkan',
        explanation:
          'Ada dua permintaan popup login berjalan bersamaan sehingga permintaan sebelumnya dibatalkan otomatis.',
        suggestion: 'Tunggu sebentar lalu klik "Coba Login Lagi".',
        recommendNewTab: false,
      };
    case 'auth/unauthorized-domain':
      return {
        code,
        title: 'Domain Preview Belum Diizinkan di Firebase',
        explanation: `Domain "${hostname || 'saat ini'}" belum terdaftar sebagai Authorized Domain di Firebase Authentication.`,
        suggestion:
          'Buka app melalui tautan resmi AI Studio atau tambahkan domain ini ke Firebase Console > Authentication > Settings > Authorized domains.',
        recommendNewTab: true,
      };
    case 'auth/operation-not-allowed':
      return {
        code,
        title: 'Google Sign-In Belum Diaktifkan',
        explanation: 'Metode login Google belum diaktifkan di Firebase Console Authentication.',
        suggestion: 'Aktifkan provider Google di Firebase Console lalu coba login kembali.',
        recommendNewTab: false,
      };
    case 'auth/network-request-failed':
      return {
        code,
        title: 'Koneksi Jaringan Terputus',
        explanation: 'Gagal menghubungi server Google Authentication karena koneksi internet terganggu.',
        suggestion: 'Periksa koneksi internet Anda lalu klik "Coba Login Lagi".',
        recommendNewTab: false,
      };
    default:
      return {
        code,
        title: 'Gagal Menghubungkan Akun Google',
        explanation:
          rawMessage ||
          'Terjadi kendala saat membuka jendela autentikasi Google dari halaman ini.',
        suggestion:
          'Jika Anda membuka aplikasi di dalam preview atau browser HP, klik "Buka App di Tab Baru" lalu login ulang.',
        recommendNewTab: true,
      };
  }
}
