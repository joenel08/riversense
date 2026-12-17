const express = require('express');
const router = express.Router();

const Reading = require('../models/Reading');
const Sensor = require('../models/Sensor');

// ==========================================
// INGEST SENSOR DATA USING HARDWARE MAC
// ==========================================
router.post('/ingest', async (req, res) => {
  const {
    hardwareId,
    ph,
    turbidity,
    orp,
    temperature,
    tds,
    ec,
    co2,
    co,
    alerts
  } = req.body;

  try {
    const sensor = await Sensor.findOne({ hardwareId });

    if (!sensor) {
      return res.status(404).json({
        error: 'Hardware ID not registered in system'
      });
    }

    const newReading = new Reading({
      sensorId: sensor._id,

      // Water parameters
      ph,
      turbidity,
      orp,
      temperature,
      tds,
      ec,

      // Air parameters
      co2,
      co,

      alerts: Array.isArray(alerts) ? alerts : [],
      timestamp: new Date()
    });

    await newReading.save();

    res.status(201).json({
      success: true,
      message: 'Data saved successfully'
    });

  } catch (err) {
    console.error('Error saving reading:', err);

    res.status(500).json({
      error: 'Server error saving reading'
    });
  }
});

// ==========================================
// GET LATEST READING FOR EACH SENSOR
// ==========================================
router.get('/latest', async (req, res) => {
  try {
    const latest = await Reading.aggregate([
      { $sort: { timestamp: -1 } },
      {
        $group: {
          _id: '$sensorId',
          doc: { $first: '$$ROOT' }
        }
      },
      { $replaceRoot: { newRoot: '$doc' } }
    ]);

    res.json(latest);

  } catch (err) {
    res.status(500).json({ msg: err.message });
  }
});

// ==========================================
// GET SENSOR READING HISTORY
// ==========================================
router.get('/sensor/:sensorId', async (req, res) => {
  try {
    const readings = await Reading.find({
      sensorId: req.params.sensorId
    })
      .sort({ timestamp: -1 })
      .limit(50);

    res.json(readings);

  } catch (err) {
    res.status(500).json({ msg: err.message });
  }
});

// ==========================================
// ADD READING DIRECTLY USING SENSOR ID
// ==========================================
router.post('/', async (req, res) => {
  const {
    sensorId,
    ph,
    turbidity,
    orp,
    temperature,
    tds,
    ec,
    co2,
    co,
    alerts
  } = req.body;

  try {
    const reading = new Reading({
      sensorId,
      ph,
      turbidity,
      orp,
      temperature,
      tds,
      ec,
      co2,
      co,
      alerts: Array.isArray(alerts) ? alerts : []
    });

    await reading.save();

    res.status(201).json(reading);

  } catch (err) {
    res.status(400).json({ msg: err.message });
  }
});

module.exports = router;