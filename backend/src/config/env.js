const dotenv = require('dotenv');
dotenv.config();
const required = ['JWT_SECRET','DB_HOST','DB_USER','DB_PASSWORD','DB_NAME'];
for (const key of required) if (!process.env[key]) throw new Error(`Missing required environment variable: ${key}`);
if (process.env.JWT_SECRET.length < 32) throw new Error('JWT_SECRET must contain at least 32 characters.');
module.exports = {port:Number(process.env.PORT || 5000), nodeEnv:process.env.NODE_ENV || 'development', origins:(process.env.APP_ORIGIN || '').split(',').map(x=>x.trim()).filter(Boolean)};
