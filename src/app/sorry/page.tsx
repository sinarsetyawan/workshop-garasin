'use client';

import Link from 'next/link';
import Layout from '../../components/Layout';

export default function SorryPage() {
  return (
    <Layout>
      <div className="min-h-screen flex items-center justify-center bg-gray-50 py-12 px-4 sm:px-6 lg:px-8">
        <div className="max-w-md w-full space-y-8 text-center">
          <div>
            <div className="mx-auto h-32 w-32 text-red-500 mb-8">
              <svg
                className="w-full h-full"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
                xmlns="http://www.w3.org/2000/svg"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={1.5}
                  d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-2.5L13.732 4c-.77-.833-1.964-.833-2.732 0L4.082 16.5c-.77.833.192 2.5 1.732 2.5z"
                />
              </svg>
            </div>
            <h1 className="text-4xl font-bold text-gray-900 mb-4">
              Maaf!
            </h1>
            <p className="text-lg text-gray-600 mb-8">
              Terjadi kesalahan atau halaman yang Anda cari tidak tersedia saat ini.
            </p>
          </div>
          
          <div className="space-y-4">
            <div className="bg-white p-6 rounded-lg shadow-md">
              <h3 className="text-lg font-semibold text-gray-800 mb-2">
                Apa yang bisa Anda lakukan?
              </h3>
              <ul className="text-left text-gray-600 space-y-2">
                <li className="flex items-center">
                  <span className="w-2 h-2 bg-blue-500 rounded-full mr-3"></span>
                  Kembali ke halaman sebelumnya
                </li>
                <li className="flex items-center">
                  <span className="w-2 h-2 bg-blue-500 rounded-full mr-3"></span>
                  Periksa URL yang Anda masukkan
                </li>
                <li className="flex items-center">
                  <span className="w-2 h-2 bg-blue-500 rounded-full mr-3"></span>
                  Hubungi tim support jika masalah berlanjut
                </li>
              </ul>
            </div>
            
            <div className="flex flex-col sm:flex-row gap-4 justify-center">
              <button
                onClick={() => window.history.back()}
                className="bg-blue-600 hover:bg-blue-700 text-white font-medium py-3 px-6 rounded-lg transition duration-200 ease-in-out transform hover:scale-105 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2"
              >
                Kembali
              </button>
              <Link
                href="/"
                className="bg-gray-600 hover:bg-gray-700 text-white font-medium py-3 px-6 rounded-lg transition duration-200 ease-in-out transform hover:scale-105 inline-block text-center focus:outline-none focus:ring-2 focus:ring-gray-500 focus:ring-offset-2"
              >
                Ke Dashboard
              </Link>
            </div>
            
            {/* Quick Navigation */}
            <div className="mt-6 p-4 bg-white rounded-lg shadow-sm border">
              <h4 className="text-sm font-semibold text-gray-800 mb-3">Navigasi Cepat</h4>
              <div className="flex flex-wrap gap-2 justify-center">
                <a href="/stocks" className="text-sm text-blue-600 hover:text-blue-800 px-3 py-1 rounded-full bg-blue-50 hover:bg-blue-100 transition-colors">
                  Stocks
                </a>
                <a href="/form-elements" className="text-sm text-blue-600 hover:text-blue-800 px-3 py-1 rounded-full bg-blue-50 hover:bg-blue-100 transition-colors">
                  Form Elements
                </a>
              </div>
            </div>
          </div>
          
          <div className="mt-8 text-sm text-gray-500">
            <p>Jika Anda memerlukan bantuan, silakan hubungi:</p>
            <p className="font-medium">support@tailadmin.com</p>
          </div>
        </div>
      </div>
    </Layout>
  );
}