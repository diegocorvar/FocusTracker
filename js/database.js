const sqlite3 = require('sqlite3');
const { open } = require('sqlite');
const path = require('path');
const fs = require("fs");
const { app } = require('electron');

const userDataPath = app.getPath("userData");
const dbPath = path.join(userDataPath, "data.db");

if (!fs.existsSync(userDataPath)) {
    fs.mkdirSync(userDataPath, { recursive: true });
}

let db = null;

async function initializeDatabase() {
    if (db) return db;

    db = await open({
        filename: dbPath,
        driver: sqlite3.Database
    });

    console.log('connection established');

    await createTables();

    return db;
}

async function createTables() {
    await db.exec(`
        CREATE TABLE IF NOT EXISTS tasks (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            name TEXT NOT NULL,
            completed INTEGER DEFAULT 0,
            completionDate TEXT NULL,
            focusTimeInSec INTEGER DEFAULT 0
        );
    `);

    await db.exec(`
        CREATE TABLE IF NOT EXISTS currentFocusSesion (
            id INTEGER PRIMARY KEY,
            hours INTEGER DEFAULT 0 NOT NULL,
            minutes INTEGER DEFAULT 0 NOT NULL,
            seconds INTEGER DEFAULT 0 NOT NULL
        ); 
    `);

    await db.run(`
        INSERT INTO currentFocusSesion (id)
        VALUES (1) 
        ON CONFLICT(id) DO NOTHING;
    `)

    await migrateTables();
}

// CREATE TABLE IF NOT EXISTS never alters an existing table, so columns added
// after the first release are appended here without touching the stored data.
async function migrateTables() {
    const columns = await db.all(`PRAGMA table_info(tasks)`);
    const hasColumn = (name) => columns.some(column => column.name === name);

    if (!hasColumn('estimatedTimeInSec')) {
        await db.exec(`ALTER TABLE tasks ADD COLUMN estimatedTimeInSec INTEGER NULL`);
    }
}

module.exports = {initializeDatabase};