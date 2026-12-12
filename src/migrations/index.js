// Every migration, in order. A new one goes at the end with the next id.
// Never edit a migration that already ran on a real database: add a new one instead.
module.exports = [require('./001-baseline'), require('./002-modes')];
