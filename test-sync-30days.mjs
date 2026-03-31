// Script para testar sincronização de apenas 30 dias
const AD_ACCOUNT_ID = '365095627366047';
const TOKEN = process.env.FACEBOOK_CLIENT_TOKEN;

if (!TOKEN) {
  console.error('❌ Token não configurado');
  process.exit(1);
}

// Calcular datas (últimos 30 dias)
const endDate = new Date();
const startDate = new Date();
startDate.setDate(startDate.getDate() - 30);

const formatDate = (date) => date.toISOString().split('T')[0];
const formattedStart = formatDate(startDate);
const formattedEnd = formatDate(endDate);

console.log(`\n📅 Buscando dados de ${formattedStart} a ${formattedEnd}`);
console.log(`📊 Conta: ${AD_ACCOUNT_ID}\n`);

// Buscar dados do Facebook
const url = `https://graph.facebook.com/v25.0/act_${AD_ACCOUNT_ID}/insights?` +
  `fields=spend,impressions,clicks,conversions,date_start,date_stop&` +
  `time_range={"since":"${formattedStart}","until":"${formattedEnd}"}` +
  `&time_increment=1&` +
  `access_token=${TOKEN}`;

try {
  const response = await fetch(url);
  const data = await response.json();

  if (!response.ok) {
    console.error('❌ Erro:', JSON.stringify(data, null, 2));
    process.exit(1);
  }

  if (!data.data || data.data.length === 0) {
    console.warn('⚠️ Nenhum dado encontrado');
    process.exit(0);
  }

  console.log(`✅ ${data.data.length} dias encontrados\n`);

  let totalSpend = 0;
  data.data.forEach((item) => {
    const spend = parseFloat(item.spend) || 0;
    totalSpend += spend;
    console.log(`${item.date_start}: R$ ${spend.toFixed(2)}`);
  });

  const totalBRL = new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: 'BRL',
  }).format(totalSpend);

  console.log(`\n💰 TOTAL: ${totalBRL}`);
  console.log(`✅ Esperado: R$ 6.005,16`);
  
  if (Math.abs(totalSpend - 6005.16) < 1) {
    console.log('✅ ✅ ✅ VALORES CORRESPONDEM! ✅ ✅ ✅');
  } else {
    console.log(`⚠️ Diferença: R$ ${(totalSpend - 6005.16).toFixed(2)}`);
  }

} catch (error) {
  console.error('❌ Erro:', error.message);
  process.exit(1);
}
