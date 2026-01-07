/**
 * Test script for Phase 1 Observability
 * 
 * Verifies:
 * - Request correlation IDs are generated and returned
 * - Metrics endpoint is accessible
 * - Logging works correctly
 */

async function testObservability() {
  const baseUrl = 'http://localhost:3000';
  
  console.log('🧪 Testing Phase 1 Observability Features\n');
  
  // Test 1: Check if x-request-id is returned on public routes
  console.log('Test 1: Checking x-request-id on public route...');
  try {
    const response = await fetch(`${baseUrl}/`);
    const requestId = response.headers.get('x-request-id');
    
    if (requestId) {
      console.log('✅ Request ID found:', requestId);
      console.log('   Format valid:', requestId.startsWith('req_'));
    } else {
      console.log('❌ No x-request-id header found');
    }
  } catch (error) {
    console.log('❌ Test 1 failed:', error);
  }
  
  console.log('\nTest 2: Checking x-request-id on API route...');
  try {
    const response = await fetch(`${baseUrl}/api/plans`);
    const requestId = response.headers.get('x-request-id');
    
    if (requestId) {
      console.log('✅ Request ID found on API route:', requestId);
    } else {
      console.log('❌ No x-request-id header found on API route');
    }
  } catch (error) {
    console.log('❌ Test 2 failed:', error);
  }
  
  console.log('\nTest 3: Checking metrics endpoint (requires auth)...');
  try {
    const response = await fetch(`${baseUrl}/api/admin/metrics/latency`);
    console.log('   Status:', response.status);
    
    if (response.status === 401) {
      console.log('✅ Metrics endpoint exists and requires authentication');
    } else if (response.status === 200) {
      const data = await response.json();
      console.log('✅ Metrics endpoint accessible');
      console.log('   Metrics count:', data.data?.metrics?.length || 0);
    }
  } catch (error) {
    console.log('❌ Test 3 failed:', error);
  }
  
  console.log('\nTest 4: Multiple requests should have unique IDs...');
  try {
    const ids = new Set();
    for (let i = 0; i < 5; i++) {
      const response = await fetch(`${baseUrl}/`);
      const requestId = response.headers.get('x-request-id');
      if (requestId) {
        ids.add(requestId);
      }
    }
    
    if (ids.size === 5) {
      console.log('✅ All 5 requests have unique IDs');
    } else {
      console.log('❌ Duplicate IDs found. Unique count:', ids.size);
    }
  } catch (error) {
    console.log('❌ Test 4 failed:', error);
  }
  
  console.log('\n✨ Phase 1 Observability Tests Complete\n');
}

testObservability().catch(console.error);
