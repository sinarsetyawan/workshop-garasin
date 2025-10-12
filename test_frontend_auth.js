// Test script untuk menguji frontend authentication
// Jalankan di browser console atau sebagai Node.js script

const testFrontendAuth = async () => {
  console.log('=== Testing Frontend Authentication ===');
  
  // Test credentials
  const credentials = {
    email: 'test@bengkel.com',
    password: 'test123'
  };
  
  try {
    // 1. Test login
    console.log('\n1. Testing login...');
    const loginResponse = await fetch('http://localhost:8080/api/auth/login', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Accept': 'application/json'
      },
      body: JSON.stringify(credentials)
    });
    
    const loginData = await loginResponse.json();
    console.log('Login Response:', loginData);
    
    if (loginData.status && loginData.data?.access_token) {
      const token = loginData.data.access_token;
      console.log('\nToken obtained successfully!');
      
      // Store token in localStorage (simulate frontend behavior)
      if (typeof localStorage !== 'undefined') {
        localStorage.setItem('access_token', token);
        localStorage.setItem('refresh_token', loginData.data.refresh_token);
        console.log('Tokens stored in localStorage');
      }
      
      // 2. Test retur API with token
      console.log('\n2. Testing retur API with token...');
      const returResponse = await fetch('http://localhost:8080/api/retur?page=1&limit=10', {
        method: 'GET',
        headers: {
          'Content-Type': 'application/json',
          'Accept': 'application/json',
          'Authorization': `Bearer ${token}`
        }
      });
      
      const returData = await returResponse.json();
      console.log('Retur API Response:', returData);
      
      if (returData.status) {
        console.log('\n✅ API retur berhasil diakses!');
        console.log(`Data retur: ${returData.data.length} items`);
        console.log('Pagination:', returData.pagination);
      } else {
        console.log('\n❌ API retur gagal:', returData.message);
      }
      
      // 3. Test profile API
      console.log('\n3. Testing profile API...');
      const profileResponse = await fetch('http://localhost:8080/api/profile', {
        method: 'GET',
        headers: {
          'Content-Type': 'application/json',
          'Accept': 'application/json',
          'Authorization': `Bearer ${token}`
        }
      });
      
      const profileData = await profileResponse.json();
      console.log('Profile API Response:', profileData);
      
    } else {
      console.log('\n❌ Login gagal:', loginData.message);
    }
    
  } catch (error) {
    console.error('\n❌ Error during test:', error);
  }
  
  console.log('\n=== Test Complete ===');
};

// Untuk browser
if (typeof window !== 'undefined') {
  console.log('Running in browser environment');
  testFrontendAuth();
}

// Untuk Node.js
if (typeof module !== 'undefined' && module.exports) {
  module.exports = testFrontendAuth;
}

// Instructions untuk penggunaan
console.log(`
=== INSTRUKSI PENGGUNAAN ===

1. Untuk test di browser:
   - Buka Developer Tools (F12)
   - Paste script ini di Console
   - Jalankan: testFrontendAuth()

2. Untuk test di Node.js:
   - Install node-fetch: npm install node-fetch
   - Jalankan: node test_frontend_auth.js

3. Kredensial test:
   - Email: test@bengkel.com
   - Password: test123

4. Jika berhasil, token akan disimpan di localStorage
   dan API retur akan dapat diakses.
`);