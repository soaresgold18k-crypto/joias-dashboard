import mysql from 'mysql2/promise';

const AD_ACCOUNT_ID = '365095627366047';
const TOKEN = process.env.FACEBOOK_CLIENT_TOKEN;
const DB_URL = process.env.DATABASE_URL;

if (!TOKEN) {
  console.error('❌ FACEBOOK_CLIENT_TOKEN não configurado');
  process.exit(1);
}

if (!DB_URL) {
  console.error('❌ DATABASE_URL não configurado');
  process.exit(1);
}

// Calcular datas (últimos 30 dias)
const endDate = new Date();
const startDate = new Date();
startDate.setDate(startDate.getDate() - 30);

const formatDate = (date) => date.toISOString().split('T')[0];
const formattedStart = formatDate(startDate);
const formattedEnd = formatDate(endDate);

console.log(`\n📅 Sincronizando dados de ${formattedStart} a ${formattedEnd}`);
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
    console.error('❌ Erro na API:', JSON.stringify(data, null, 2));
    process.exit(1);
  }

  if (!data.data || data.data.length === 0) {
    console.warn('⚠️ Nenhum dado encontrado');
    process.exit(0);
  }

  console.log(`✅ ${data.data.length} dias encontrados\n`);

  // Conectar ao banco
  const connection = await mysql.createConnection(DB_URL);
  
  // Limpar dados antigos
  await connection.execute('DELETE FROM facebookSpends');
  console.log('🗑️  Dados antigos removidos\n');

  let totalSpend = 0;
  let inserted = 0;

  // Inserir dados
  for (const item of data.data) {
    const spend = parseFloat(item.spend) || 0;
    const impressions = parseInt(item.impressions) || 0;
    const clicks = parseInt(item.clicks) || 0;
    const conversions = parseInt(item.conversions) || 0;

    totalSpend += spend;

    const spendCents = Math.round(spend * 100);

    await connection.execute(
      'INSERT INTO facebookSpends (date, spend, impressions, clicks, conversions) VALUES (?, ?, ?, ?, ?)',
      [item.date_start, spendCents, impressions, clicks, conversions]
    );

    inserted++;
    console.log(`✅ ${item.date_start}: R$ ${spend.toFixed(2)}`);
  }

  await connection.end();

  const totalBRL = new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: 'BRL',
  }).format(totalSpend);

  console.log(`\n✅ ${inserted} registros inseridos`);
  console.log(`💰 TOTAL: ${totalBRL}`);
  console.log(`📊 Esperado: R$ 6.080,93`);
  console.log(`⚠️  Diferença: R$ ${(totalSpend - 6080.93).toFixed(2)}`);
  console.log('\n✅ Sincronização concluída!');

} catch (error) {
  console.error('❌ Erro:', error.message);
  process.exit(1);
}
