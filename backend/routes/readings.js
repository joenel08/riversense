
const express = require('express');
const router = express.Router();

// IMPORTANT:
// If your actual filename is models/reading.js (lowercase),
// use this exact lowercase import for Linux/Render compatibility.
const Reading = require('../models/reading');
const Sensor = require('../models/Sensor');

// ==========================================
// RIVERSENSE ALERT THRESHOLDS
// Edit these values when you update your limits.
// ==========================================
const THRESHOLDS = {
  ph: {
    warningMin: 6.5,
    warningMax: 8.5,
    criticalMin: 5.5,
    criticalMax: 9.5
  },

  turbidity: {
    warning: 5,
    critical: 10
  },

  orp: {
    warning: 200,
    critical: 100,
    direction: 'low'
  },

  temperature: {
    warning: 32,
    critical: 35
  },

  tds: {
    warning: 500,
    critical: 1000
  },

  ec: {
    warning: 1000,
    critical: 2000
  },

  co2: {
    warning: 1000,
    critical: 2000
  },

  co: {
    warning: 9,
    critical: 35
  }
};

// ==========================================
// HELPER: CHECK VALID SENSOR VALUES
// ==========================================
function getValidNumber(value) {
  if (
    value === null ||
    value === undefined ||
    value === ''
  ) {
    return null;
  }

  const number = Number(value);

  return Number.isFinite(number) ? number : null;
}

// ==========================================
// HELPER: GENERATE AUTOMATIC ALERTS
// ==========================================
function generateAlerts(reading) {
  const alerts = [];

  const values = {
    ph: getValidNumber(reading.ph),
    turbidity: getValidNumber(reading.turbidity),
    orp: getValidNumber(reading.orp),
    temperature: getValidNumber(reading.temperature),
    tds: getValidNumber(reading.tds),
    ec: getValidNumber(reading.ec),
    co2: getValidNumber(reading.co2),
    co: getValidNumber(reading.co)
  };

  // pH
  if (values.ph !== null) {
    const value = values.ph;
    const limit = THRESHOLDS.ph;

    if (
      value < limit.criticalMin ||
      value > limit.criticalMax
    ) {
      alerts.push(
        `CRITICAL: pH level is ${value}. Critically outside the provisional range.`
      );
    } else if (
      value < limit.warningMin ||
      value > limit.warningMax
    ) {
      alerts.push(
        `WARNING: pH level is ${value}. Outside the provisional normal range.`
      );
    }
  }

  // TURBIDITY
  if (values.turbidity !== null) {
    const value = values.turbidity;

    if (value > THRESHOLDS.turbidity.critical) {
      alerts.push(
        `CRITICAL: Turbidity is ${value} NTU.`
      );
    } else if (value > THRESHOLDS.turbidity.warning) {
      alerts.push(
        `WARNING: Turbidity is ${value} NTU.`
      );
    }
  }

  // ORP
  if (values.orp !== null) {
    const value = values.orp;

    if (value < THRESHOLDS.orp.critical) {
      alerts.push(
        `CRITICAL: ORP is ${value} mV. Very low oxidation-reduction potential detected.`
      );
    } else if (value < THRESHOLDS.orp.warning) {
      alerts.push(
        `WARNING: ORP is ${value} mV. Low oxidation-reduction potential detected.`
      );
    }
  }

  // WATER TEMPERATURE
  if (values.temperature !== null) {
    const value = values.temperature;

    if (value > THRESHOLDS.temperature.critical) {
      alerts.push(
        `CRITICAL: Water temperature is ${value} °C.`
      );
    } else if (value > THRESHOLDS.temperature.warning) {
      alerts.push(
        `WARNING: Water temperature is ${value} °C.`
      );
    }
  }

  // TDS
  if (values.tds !== null) {
    const value = values.tds;

    if (value > THRESHOLDS.tds.critical) {
      alerts.push(
        `CRITICAL: TDS is ${value} ppm.`
      );
    } else if (value > THRESHOLDS.tds.warning) {
      alerts.push(
        `WARNING: TDS is ${value} ppm.`
      );
    }
  }

  // EC
  if (values.ec !== null) {
    const value = values.ec;

    if (value > THRESHOLDS.ec.critical) {
      alerts.push(
        `CRITICAL: Electrical conductivity is ${value} µS/cm.`
      );
    } else if (value > THRESHOLDS.ec.warning) {
      alerts.push(
        `WARNING: Electrical conductivity is ${value} µS/cm.`
      );
    }
  }

  // CO2
  if (values.co2 !== null) {
    const value = values.co2;

    if (value > THRESHOLDS.co2.critical) {
      alerts.push(
        `CRITICAL: CO2 is ${value} ppm. Very high concentration; investigate ventilation.`
      );
    } else if (value > THRESHOLDS.co2.warning) {
      alerts.push(
        `WARNING: CO2 is ${value} ppm. Elevated concentration; check ventilation.`
      );
    }
  }

  // CO
  if (values.co !== null) {
    const value = values.co;

    if (value > THRESHOLDS.co.critical) {
      alerts.push(
        `CRITICAL: Carbon monoxide is ${value} ppm.`
      );
    } else if (value > THRESHOLDS.co.warning) {
      alerts.push(
        `WARNING: Carbon monoxide is ${value} ppm.`
      );
    }
  }

  return alerts;
}

// ==========================================
// HELPER: COMBINE HARDWARE AND BACKEND ALERTS
// ==========================================
function combineAlerts(hardwareAlerts, generatedAlerts) {
  const validHardwareAlerts = Array.isArray(hardwareAlerts)
    ? hardwareAlerts.filter(
        alert => typeof alert === 'string' && alert.trim() !== ''
      )
    : [];

  return [...new Set([
    ...validHardwareAlerts,
    ...generatedAlerts
  ])];
}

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
    if (!hardwareId) {
      return res.status(400).json({
        success: false,
        error: 'Hardware ID is required'
      });
    }

    const sensor = await Sensor.findOne({ hardwareId });

    if (!sensor) {
      return res.status(404).json({
        success: false,
        error: 'Hardware ID not registered in system'
      });
    }

    const sensorData = {
      ph,
      turbidity,
      orp,
      temperature,
      tds,
      ec,
      co2,
      co
    };

    // Automatically evaluate sensor readings.
    const generatedAlerts = generateAlerts(sensorData);

    // Combine generated alerts with optional hardware alerts.
    const finalAlerts = combineAlerts(
      alerts,
      generatedAlerts
    );

    const newReading = new Reading({
      sensorId: sensor._id,

      ph,
      turbidity,
      orp,
      temperature,
      tds,
      ec,
      co2,
      co,

      alerts: finalAlerts,
      timestamp: new Date()
    });

    await newReading.save();

    return res.status(201).json({
      success: true,
      message: 'Data saved successfully',
      reading: newReading,
      alerts: finalAlerts,
      alertCount: finalAlerts.length
    });

  } catch (err) {
    console.error('Error saving reading:', err);

    return res.status(500).json({
      success: false,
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

    return res.json(latest);

  } catch (err) {
    return res.status(500).json({
      success: false,
      msg: err.message
    });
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

    return res.json(readings);

  } catch (err) {
    return res.status(500).json({
      success: false,
      msg: err.message
    });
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
    const sensor = await Sensor.findById(sensorId);

    if (!sensor) {
      return res.status(404).json({
        success: false,
        error: 'Sensor not found'
      });
    }

    const sensorData = {
      ph,
      turbidity,
      orp,
      temperature,
      tds,
      ec,
      co2,
      co
    };

    const generatedAlerts = generateAlerts(sensorData);

    const finalAlerts = combineAlerts(
      alerts,
      generatedAlerts
    );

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
      alerts: finalAlerts
    });

    await reading.save();

    return res.status(201).json({
      success: true,
      message: 'Reading saved successfully',
      reading,
      alerts: finalAlerts,
      alertCount: finalAlerts.length
    });

  } catch (err) {
    return res.status(400).json({
      success: false,
      msg: err.message
    });
  }
});

module.exports = router;
