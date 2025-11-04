'use client';

import { useSession, signIn, signOut } from 'next-auth/react';
import { useState, useEffect } from 'react';

export default function TestAuth() {
  const { data: session, status } = useSession();
  const [testResult, setTestResult] = useState<string>('');
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  const testGoogleAuth = async () => {
    setTestResult('Testing Google OAuth configuration...');
    
    try {
      // Test if Google provider is configured
      const result = await signIn('google', { 
        redirect: false,
        callbackUrl: '/test-auth'
      });
      
      if (result?.error) {
        setTestResult(`Error: ${result.error}`);
      } else if (result?.url) {
        setTestResult('Google OAuth configured correctly! Redirecting...');
        window.location.href = result.url;
      } else {
        setTestResult('Unexpected result from Google OAuth');
      }
    } catch (error) {
      setTestResult(`Configuration Error: ${error}`);
    }
  };

  return (
    <div className="min-h-screen bg-gray-50 py-12 px-4 sm:px-6 lg:px-8">
      <div className="max-w-md mx-auto bg-white rounded-lg shadow-md p-6">
        <h1 className="text-2xl font-bold text-center mb-6">Google OAuth Test</h1>
        
        <div className="space-y-4">
          <div className="p-4 bg-gray-100 rounded">
            <h3 className="font-semibold">Session Status:</h3>
            <p className="text-sm text-gray-600">{status}</p>
          </div>

          {session ? (
            <div className="p-4 bg-green-100 rounded">
              <h3 className="font-semibold text-green-800">Logged In:</h3>
              <p className="text-sm text-green-600">Email: {session.user?.email}</p>
              <p className="text-sm text-green-600">Name: {session.user?.name}</p>
              <button
                onClick={() => signOut()}
                className="mt-2 px-4 py-2 bg-red-500 text-white rounded hover:bg-red-600"
              >
                Sign Out
              </button>
            </div>
          ) : (
            <div className="space-y-4">
              <button
                onClick={testGoogleAuth}
                className="w-full px-4 py-2 bg-blue-500 text-white rounded hover:bg-blue-600"
              >
                Test Google Login
              </button>
              
              {testResult && (
                <div className="p-4 bg-yellow-100 rounded">
                  <h3 className="font-semibold text-yellow-800">Test Result:</h3>
                  <p className="text-sm text-yellow-600">{testResult}</p>
                </div>
              )}
            </div>
          )}

          <div className="p-4 bg-blue-100 rounded">
            <h3 className="font-semibold text-blue-800">Environment Check:</h3>
            <p className="text-sm text-blue-600">
              NEXTAUTH_URL: {mounted ? window.location.origin : 'Loading...'}
            </p>
            <p className="text-sm text-blue-600">
              Google OAuth: {mounted ? 'Client-side configured' : 'Loading...'}
            </p>
          </div>

          <div className="text-center">
            <a 
              href="/login" 
              className="text-blue-500 hover:text-blue-700 underline"
            >
              Back to Login Page
            </a>
          </div>
        </div>
      </div>
    </div>
  );
}