'use client';

export default function OAuthConfig() {
  const baseUrl = typeof window !== 'undefined' ? window.location.origin : 'http://localhost:3001';
  const redirectUri = `${baseUrl}/api/auth/callback/google`;

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text);
    alert('Copied to clipboard!');
  };

  return (
    <div className="min-h-screen bg-gray-50 py-12 px-4 sm:px-6 lg:px-8">
      <div className="max-w-4xl mx-auto bg-white rounded-lg shadow-md p-8">
        <h1 className="text-3xl font-bold text-center mb-8 text-red-600">
          🔧 Google OAuth Configuration Helper
        </h1>
        
        <div className="space-y-6">
          <div className="bg-red-50 border border-red-200 rounded-lg p-6">
            <h2 className="text-xl font-semibold text-red-800 mb-4">
              ❌ Error 400: redirect_uri_mismatch
            </h2>
            <p className="text-red-700 mb-4">
              Masalah ini terjadi karena Redirect URI di Google Cloud Console tidak sesuai dengan yang digunakan aplikasi.
            </p>
          </div>

          <div className="bg-blue-50 border border-blue-200 rounded-lg p-6">
            <h2 className="text-xl font-semibold text-blue-800 mb-4">
              ✅ Solusi: Tambahkan Redirect URI ini di Google Cloud Console
            </h2>
            
            <div className="bg-white border rounded p-4 mb-4">
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Authorized Redirect URI:
              </label>
              <div className="flex items-center space-x-2">
                <code className="flex-1 bg-gray-100 px-3 py-2 rounded text-sm font-mono">
                  {redirectUri}
                </code>
                <button
                  onClick={() => copyToClipboard(redirectUri)}
                  className="px-3 py-2 bg-blue-500 text-white rounded text-sm hover:bg-blue-600"
                >
                  Copy
                </button>
              </div>
            </div>
          </div>

          <div className="bg-green-50 border border-green-200 rounded-lg p-6">
            <h2 className="text-xl font-semibold text-green-800 mb-4">
              📋 Langkah-langkah Perbaikan:
            </h2>
            <ol className="list-decimal list-inside space-y-2 text-green-700">
              <li>Buka <a href="https://console.cloud.google.com/" target="_blank" className="text-blue-600 underline">Google Cloud Console</a></li>
              <li>Pilih project <strong>mitrabengkel</strong></li>
              <li>Navigasi ke: <strong>APIs & Services → Credentials</strong></li>
              <li>Klik pada <strong>OAuth 2.0 Client ID</strong> yang sudah dibuat</li>
              <li>Di bagian <strong>"Authorized redirect URIs"</strong>, klik <strong>"ADD URI"</strong></li>
              <li>Paste URI di atas: <code className="bg-gray-100 px-1 rounded">{redirectUri}</code></li>
              <li>Klik <strong>Save</strong></li>
              <li>Tunggu beberapa menit untuk propagasi perubahan</li>
              <li>Test login Google lagi</li>
            </ol>
          </div>

          <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-6">
            <h2 className="text-xl font-semibold text-yellow-800 mb-4">
              ⚠️ Informasi Tambahan:
            </h2>
            <ul className="list-disc list-inside space-y-2 text-yellow-700">
              <li>Pastikan project yang dipilih di Google Cloud Console adalah <strong>mitrabengkel</strong></li>
              <li>Jika masih error, coba hapus cache browser atau gunakan incognito mode</li>
              <li>Untuk production, ganti <code>localhost:3001</code> dengan domain production Anda</li>
              <li>Client ID dan Client Secret sudah benar, hanya perlu perbaikan Redirect URI</li>
            </ul>
          </div>

          <div className="bg-gray-50 border border-gray-200 rounded-lg p-6">
            <h2 className="text-xl font-semibold text-gray-800 mb-4">
              🔍 Current Configuration:
            </h2>
            <div className="space-y-2 text-sm">
              <p><strong>Base URL:</strong> <code className="bg-gray-100 px-1 rounded">{baseUrl}</code></p>
              <p><strong>Client ID:</strong> <code className="bg-gray-100 px-1 rounded">785006128269-gr4n481rukmmgesvtbm14nf41s4lgokq.apps.googleusercontent.com</code></p>
              <p><strong>Required Redirect URI:</strong> <code className="bg-gray-100 px-1 rounded">{redirectUri}</code></p>
            </div>
          </div>

          <div className="text-center space-x-4">
            <a 
              href="/login" 
              className="inline-block px-6 py-3 bg-blue-500 text-white rounded hover:bg-blue-600"
            >
              Test Login Setelah Perbaikan
            </a>
            <a 
              href="/test-auth" 
              className="inline-block px-6 py-3 bg-green-500 text-white rounded hover:bg-green-600"
            >
              OAuth Test Page
            </a>
          </div>
        </div>
      </div>
    </div>
  );
}