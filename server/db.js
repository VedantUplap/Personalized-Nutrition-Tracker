const path = require('path');
const dotenv = require('dotenv');

const envCandidates = [
    path.resolve(__dirname, '..', '.env'),
    path.resolve(__dirname, '..', '..', '.env')
];

let loadedEnv = false;
for (const envPath of envCandidates) {
    const result = dotenv.config({ path: envPath });
    if (!result || !result.error) {
        loadedEnv = true;
        break;
    }
}
if (!loadedEnv) {
    dotenv.config();
}

const mysql = require('mysql2/promise');

const pool = mysql.createPool({
    host: process.env.DB_HOST || 'localhost',
    port: process.env.DB_PORT || 3306,
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || '',
    database: process.env.DB_NAME || 'nutritrack',
    waitForConnections: true,
    connectionLimit: 10,
    queueLimit: 0,
    timezone: '+00:00',
    dateStrings: true
});

pool.getConnection()
    .then(conn => {
        console.log('✅ MySQL connected');
        conn.release();
    })
    .catch(err => {
        console.error('❌ MySQL connection failed:', err.message);
        console.error('   Make sure MySQL is running and .env is configured correctly.');
        process.exit(1);
    });

module.exports = pool;
