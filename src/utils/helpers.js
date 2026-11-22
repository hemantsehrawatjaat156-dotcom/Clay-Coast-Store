const ApiError = require('./ApiError');

// Escapes user input so it is safe inside a RegExp search
const escapeRegex = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// Only keeps the keys we allow from the request body
const pick = (obj = {}, keys = []) =>
  keys.reduce((acc, key) => {
    if (obj[key] !== undefined) acc[key] = obj[key];
    return acc;
  }, {});

const findOrFail = async (Model, id, label = 'Record') => {
  const doc = await Model.findById(id);
  if (!doc) throw new ApiError(404, `${label} not found`);
  return doc;
};

// Money is kept to 2 decimal places to avoid floating point surprises
const roundMoney = (value) => Math.round((value + Number.EPSILON) * 100) / 100;

module.exports = { escapeRegex, pick, findOrFail, roundMoney };
