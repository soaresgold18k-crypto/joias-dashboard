import mysql from 'mysql2/promise';

const url = process.env.DATABASE_URL;
if (!url) {
  console.error('DATABASE_URL not set');
  process.exit(1);
}

async function run() {
  const conn = await mysql.createConnection(url);
  
  try {
    // Check if columns already exist
    const [cols] = await conn.query("SHOW COLUMNS FROM settings LIKE 'averageDeliveryCost'");
    if (cols.length === 0) {
      await conn.query("ALTER TABLE `settings` ADD `averageDeliveryCost` int DEFAULT 4000");
      console.log('Added averageDeliveryCost column');
    } else {
      console.log('averageDeliveryCost column already exists');
    }
    
    const [cols2] = await conn.query("SHOW COLUMNS FROM settings LIKE 'taxRate'");
    if (cols2.length === 0) {
      await conn.query("ALTER TABLE `settings` ADD `taxRate` int DEFAULT 10");
      console.log('Added taxRate column');
    } else {
      console.log('taxRate column already exists');
    }
    
    console.log('Migration complete!');
  } catch (err) {
    console.error('Migration error:', err.message);
  } finally {
    await conn.end();
  }
}

run();
