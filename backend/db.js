
require("dotenv").config();

const { Pool } = require("pg");

// Si existe DATABASE_URL, usar PostgreSQL en la nube.
// Si no existe, utilizar PostgreSQL local.

const pool = process.env.DATABASE_URL
    ? new Pool({
        connectionString: process.env.DATABASE_URL,
        max: 5,
        connectionTimeoutMillis: 10000
    })
    : new Pool({
        host: process.env.DB_HOST,
        port: Number(process.env.DB_PORT || 5432),
        database: process.env.DB_NAME,
        user: process.env.DB_USER,
        password: process.env.DB_PASSWORD
    });

module.exports = pool;
