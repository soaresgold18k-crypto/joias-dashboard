import { config } from 'dotenv';
config();

const token = process.env.FACEBOOK_CLIENT_TOKEN;
const adAccountId = process.env.FACEBOOK_AD_ACCOUNT_ID;

if (!token || !adAccountId) {
  console.error('Missing FACEBOOK_CLIENT_TOKEN or FACEBOOK_AD_ACCOUNT_ID');
  process.exit(1);
}

const formattedAdAccountId = adAccountId.startsWith('act_') ? adAccountId : `act_${adAccountId}`;

console.log('🔍 Facebook Ads API Debug');
console.log('========================');
console.log(`Ad Account ID: ${formattedAdAccountId}`);
console.log(`Token: ${token.substring(0, 20)}...`);
console.log('');

// Test 1: Check if account exists
console.log('Test 1: Checking if account exists...');
try {
  const response = await fetch(
    `https://graph.facebook.com/v25.0/${formattedAdAccountId}?fields=id,name,currency&access_token=${token}`
  );
  
  const data = await response.json();
  console.log(`Status: ${response.status}`);
  console.log(`Response:`, JSON.stringify(data, null, 2));
  console.log('');
} catch (error) {
  console.error('Error:', error.message);
}

// Test 2: Get insights with daily breakdown
console.log('Test 2: Getting daily insights...');
try {
  const today = new Date();
  const startDate = new Date(today.getTime() - 30 * 24 * 60 * 60 * 1000); // 30 days ago
  
  const formatDate = (date) => date.toISOString().split('T')[0];
  
  const url = `https://graph.facebook.com/v25.0/${formattedAdAccountId}/insights?` +
    `fields=spend,impressions,clicks,conversions,date_start,date_stop&` +
    `time_range={"since":"${formatDate(startDate)}","until":"${formatDate(today)}"}` +
    `&time_increment=1&` +
    `access_token=${token}`;
  
  console.log(`URL: ${url.substring(0, 100)}...`);
  console.log('');
  
  const response = await fetch(url);
  const data = await response.json();
  
  console.log(`Status: ${response.status}`);
  console.log(`Response:`, JSON.stringify(data, null, 2));
  console.log('');
} catch (error) {
  console.error('Error:', error.message);
}

// Test 3: Get total spend
console.log('Test 3: Getting total spend...');
try {
  const url = `https://graph.facebook.com/v25.0/${formattedAdAccountId}/insights?` +
    `fields=spend&` +
    `access_token=${token}`;
  
  const response = await fetch(url);
  const data = await response.json();
  
  console.log(`Status: ${response.status}`);
  console.log(`Response:`, JSON.stringify(data, null, 2));
} catch (error) {
  console.error('Error:', error.message);
}
