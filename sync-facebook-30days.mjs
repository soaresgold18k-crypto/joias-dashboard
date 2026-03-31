// Configurações
const AD_ACCOUNT_ID = '365095627366047';
const TOKEN = process.env.FACEBOOK_CLIENT_TOKEN;

if (!TOKEN) {
  console.error('❌ FACEBOOK_CLIENT_TOKEN não configurado');
  process.exit(1);
}

// Calcular datas (últimos 30 dias)
const endDate = new Date();
const startDate = new Date();
startDate.setDate(startDate.getDate() - 30);

const formatDate = (date) => date.toISOString().split('T')[0];
const formattedStart = formatDate(startDate);
const formattedEnd = formatDate(endDate);

console.log(`📅 Sincronizando dados de ${formattedStart} a ${formattedEnd}`);
console.log(`📊 Conta de anúncios: ${AD_ACCOUNT_ID}`);

// Buscar dados do Facebook
const url = `https://graph.facebook.com/v25.0/act_${AD_ACCOUNT_ID}/insights?` +
  `fields=spend,impressions,clicks,conversions,date_start,date_stop&` +
  `time_range={"since":"${formattedStart}","until":"${formattedEnd}"}` +
  `&time_increment=1&` +
  `access_token=${TOKEN}`;

console.log('\n🔄 Buscando dados do Facebook Ads...\n');

try {
  const response = await fetch(url);
  const data = await response.json();

  if (!response.ok) {
    console.error('❌ Erro na API do Facebook:');
    console.error(JSON.stringify(data, null, 2));
    process.exit(1);
  }

  if (!data.data || data.data.length === 0) {
    console.warn('⚠️ Nenhum dado encontrado para este período');
    process.exit(0);
  }

  console.log(`✅ ${data.data.length} dias de dados encontrados\n`);

  let totalSpend = 0;
  let totalImpressions = 0;
  let totalClicks = 0;
  let totalConversions = 0;

  console.log('📊 DADOS POR DIA:');
  console.log('─'.repeat(80));

  data.data.forEach((item, index) => {
    const spend = parseFloat(item.spend) || 0;
    const impressions = parseInt(item.impressions) || 0;
    const clicks = parseInt(item.clicks) || 0;
    const conversions = parseInt(item.conversions) || 0;

    totalSpend += spend;
    totalImpressions += impressions;
    totalClicks += clicks;
    totalConversions += conversions;

    const spendBRL = new Intl.NumberFormat('pt-BR', {
      style: 'currency',
      currency: 'BRL',
    }).format(spend);

    console.log(`${item.date_start} | Gasto: ${spendBRL.padEnd(12)} | Impressões: ${impressions.toString().padEnd(6)} | Cliques: ${clicks.toString().padEnd(5)} | Conversões: ${conversions}`);
  });

  console.log('─'.repeat(80));

  const totalSpendBRL = new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: 'BRL',
  }).format(totalSpend);

  console.log('\n💰 RESUMO DOS ÚLTIMOS 30 DIAS:');
  console.log(`   Gasto Total:      ${totalSpendBRL}`);
  console.log(`   Impressões:       ${totalImpressions.toLocaleString('pt-BR')}`);
  console.log(`   Cliques:          ${totalClicks.toLocaleString('pt-BR')}`);
  console.log(`   Conversões:       ${totalConversions.toLocaleString('pt-BR')}`);

  if (totalClicks > 0) {
    const cpc = totalSpend / totalClicks;
    const cpcBRL = new Intl.NumberFormat('pt-BR', {
      style: 'currency',
      currency: 'BRL',
    }).format(cpc);
    console.log(`   CPC (Custo/Clique): ${cpcBRL}`);
  }

  if (totalImpressions > 0) {
    const cpm = (totalSpend / totalImpressions) * 1000;
    const cpmBRL = new Intl.NumberFormat('pt-BR', {
      style: 'currency',
      currency: 'BRL',
    }).format(cpm);
    console.log(`   CPM (Custo/1000 Impressões): ${cpmBRL}`);
  }

  console.log('\n✅ Dados sincronizados com sucesso!');

} catch (error) {
  console.error('❌ Erro ao buscar dados:', error.message);
  process.exit(1);
}
