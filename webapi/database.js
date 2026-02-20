import initSqlJs from "sql.js";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const dbPath = path.join(__dirname, "persons.db");
let db;

// Helper function to generate unique IDs
function generateId() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
}

// Initialize database
// async: its I/O bound, not blocking any threads, not parallel processing
async function initDatabase() {
  // utilitiy to create the database based off a database file that exists (SQLite) and interact with it
  const SQL = await initSqlJs(); // call global function, await can only be used in an async function

  if (fs.existsSync(dbPath)) {
    // if true, path to database file exists
    const buffer = fs.readFileSync(dbPath);

    db = new SQL.Database(buffer); // create a new database from the buffer in memory
  } else {
    db = new SQL.Database(); // create a new in-memory database
  }

  // use db object to run statements to do things
  // create people table (if it doesn't exist)
  db.run(`
    CREATE TABLE IF NOT EXISTS people (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      age INTEGER NOT NULL,
      email TEXT NOT NULL UNIQUE
    )
  `);

  // check if there is seed data or if the table is empty
  const result = db.exec("SELECT COUNT(1) as count FROM people");

  // read from result set, read from the first row, read from the first column
  const count = result[0]?.values[0]?.[0] || 0; // array of result sets (if null, result is 0)

  if (count === 0) {
    const seedData = [
      {
        id: generateId(),
        name: "Alice Johnson",
        age: 29,
        email: "alice@example.com",
      },
      {
        id: generateId(),
        name: "Ben Thompson",
        age: 34,
        email: "ben.t@example.com",
      },
      {
        id: generateId(),
        name: "Carla Mendez",
        age: 22,
        email: "carla.m@example.com",
      },
    ];

    for (const person of seedData) {
      db.run("INSERT INTO people (id, name, age, email) VALUES (?, ?, ?, ?)", [
        person.id,
        person.name,
        person.age,
        person.email,
      ]);
    }

    saveDatabase();
    console.log("Database initialized with sample data");
  }
}

// whatever is on memeory, we want in the file system
function saveDatabase() {
  if (db) {
    // all data related to the database placed into the "data" varaiable
    const data = db.export();
    // get into buffer format
    const buffer = Buffer.from(data);
    // over write to get all the latest memory
    fs.writeFileSync(dbPath, buffer);
  }
}

// define enum to create a dictonary
// field specific to person table
const fields = { id: 0, name: 1, age: 2, email: 3 };

// need to define CRUD operations (Create, Read, Update, Delete) for the people table
const personOperations = {
  getAll() {
    // retrieve all records from the table
    const result = db.exec("SELECT * FROM people ORDER BY name"); // order by name alphabetically
    if (!result[0]) {
      return []; // return empty array since nothing came back
    }

    return result[0].values.map((row) => ({
      // list of rows come back in result set to then map rows to something else
      // creating object with 4 parameters, using fields helper
      id: row[fields.id],
      name: row[fields.name],
      age: row[fields.age],
      email: row[fields.email],
      // return an array of person object
    }));
  },

  search(query) {
    // search if something exists in the database
    // retrieve stuff that matches a certain condition
    const pattern = `%${query}%`; // JS does string entirpulation using back ticks
    const result = db.exec(
      // only have to match one to be returned in this result set
      "SELECT * FROM people WHERE name LIKE ? OR email LIKE ? ORDER BY name",
      [pattern, pattern], // place holders for the ? in the query
    );

    if (!result[0]) {
      return []; // return empty array since nothing came back becuase were expecting every result set to be an array
    }

    return result[0].values.map((row) => ({
      // bringing back an array of rows
      // doesnt matteer the order of properties (id, name, age, email), as long as theyre matched correctly
      id: row[fields.id],
      name: row[fields.name],
      age: row[fields.age],
      email: row[fields.email],
    }));
  },

  getById(id) {
    const result = db.exec("SELECT * FROM people WHERE id = ?", [id]);
    if (!result[0] || !result[0].values[0]) {
      return null; // only one row should come back, so no array
    }

    const row = result[0].values[0];

    return {
      id: row[fields.id],
      name: row[fields.name],
      age: row[fields.age],
      email: row[fields.email],
    };
  },

  insert(id, name, age, email) {
    db.run(
      "INSERT INTO people (id, name, age, email) VALUES (?, ?, ?, ?)",
      [id, name, age, email], // array of things we are inserting
    );

    saveDatabase(); // since we made a change to the data, we need to save
    return this.getById(id); // return the person that was just inserted
  },

  update(id, name, age, email) {
    db.run(
      "UPDATE people SET name = ?, age = ?, email = ? WHERE id = ?", // place holder for the values, and for the condition (WHERE id = ?)
      [name, age, email, id],
    );

    saveDatabase(); // save because our cahnges wont be there if database crashes
    return this.getById(id); // return the person that was just updated
  },

  delete(id) {
    db.run("DELETE FROM people WHERE id = ?", [id]);
    saveDatabase();
  },
};

// make publically available outside of class/service
export { initDatabase, personOperations, generateId };
