import fetch from 'node-fetch';

const API_URL = 'http://localhost:3000/api/trpc';

// Testar sincronização de vendas
async function testSalesSync() {
  try {
    console.log('🔍 Testando sincronização de vendas do Bling...\n');
    
    // Chamar a procedure de sincronização
    const response = await fetch(`${API_URL}/products.syncSales`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        json: {
          startDate: new Date('2026-03-01'),
          endDate: new Date('2026-03-31')
        }
      })
    });

    const data = await response.json();
    console.log('📊 Resultado:', JSON.stringify(data, null, 2));
    
  } catch (error) {
    console.error('❌ Erro:', error.message);
  }
}

testSalesSync();
