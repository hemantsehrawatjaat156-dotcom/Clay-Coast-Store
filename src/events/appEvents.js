const { EventEmitter } = require('events');

// The app's internal event bus. Controllers and services announce what happened,
// and listeners (events/listeners.js) decide who needs to hear about it.
const appEvents = new EventEmitter();

const EVENTS = {
  ORDER_PLACED: 'order:placed',
  ORDER_STATUS_CHANGED: 'order:status-changed',
  STOCK_LOW: 'stock:low',
};

module.exports = { appEvents, EVENTS };
