const mongoose = require('mongoose');

const ReadingSchema = new mongoose.Schema({
  sensorId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Sensor',
    required: true
  },

  // Water quality parameters
  ph: Number,
  turbidity: Number,
  orp: Number,          // Oxidation-Reduction Potential (mV)
  temperature: Number,
  tds: Number,
  ec: Number,

  // Air quality parameters
  co2: Number,          // Carbon Dioxide (ppm)
  co: Number,           // Carbon Monoxide (ppm)

  // Alert flags
  alerts: [String],

  timestamp: {
    type: Date,
    default: Date.now
  }
});

module.exports = mongoose.model('Reading', ReadingSchema);