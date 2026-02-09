/**
 * =========================================================
 * APPLIANCE SCENARIOS CONFIGURATION
 * =========================================================
 * 
 * This object defines energy-usage scenarios for each appliance.
 * Each appliance contains an array of scenarios that:
 *  - evaluate usage/environment data via `condition`
 *  - generate a human-readable message if triggered
 * 
 * These scenarios are later used to:
 *  - generate alerts
 *  - calculate potential savings
 *  - build notifications & recommendations
 */
const APPLIANCE_SCENARIOS = {

  /**
   * ----------------------------
   * DRYER SCENARIOS
   * ----------------------------
   */
  dryer: [
    {
      // Visual severity indicator
      level: '🟥',

      // Used internally for priority handling
      priority: 'critical',

      // Short scenario description
      scenario: 'High energy per cycle',

      /**
       * Condition function
       * Returns true when this scenario should trigger
       */
      condition: ({ eaec, N }) => N > 0 && eaec > 4.5,

      /**
       * Message generator
       * Receives full usage data and returns a formatted string
       */
      message: (data) =>
        `⚠️ Your dryer used ${data.eaec.toFixed(2)} kWh this cycle — that's higher than normal. Try using a shorter or eco cycle to save energy. 💚 Health tip: Line-drying clothes in fresh air naturally sanitizes them and is better for sensitive skin!`
    },

    {
      level: '🟧',
      priority: 'warning',
      scenario: 'Daily consumption high',
      condition: ({ dailyEAEC, N }) => N > 0 && dailyEAEC > 7,
      message: (data) =>
        `💡 You've used the dryer ${data.dailyEAEC.toFixed(1)} kWh today. That's quite a bit! Consider air drying some items to save money. 🌿 Fresh air drying reduces static and chemical exposure from dryer sheets.`
    },

    {
      level: '🟦',
      priority: 'notice',
      scenario: 'Humidity spike adjustment',
      condition: ({ fH, N }) => N > 0 && fH > 1.15,
      message: (data) =>
        `💧 High humidity is making your dryer work ${Math.round((data.fH - 1) * 100)}% harder. Wait for a drier day or use a dehumidifier to save energy. 🏠 Lower humidity also reduces mold growth and improves respiratory health!`
    },

    {
      level: '🟨',
      priority: 'caution',
      scenario: 'Multiple cycles per day',
      condition: ({ N }) => N > 2,
      message: (data) =>
        `⚡ You've run the dryer ${data.N} times today. Try combining your laundry loads to save energy and money. 🧺 Fewer laundry sessions means less dust circulation in your home.`
    }
  ],

  /**
   * ------------------------------------------------
   * (Other appliances follow the same structure)
   * kettle, microwave, washingmachine, xbox, etc.
   * ------------------------------------------------
   */
};

/**
 * ---------------------------------------------------
 * ALIASES
 * ---------------------------------------------------
 * These allow multiple appliance keys to map
 * to the same scenario definitions.
 */
APPLIANCE_SCENARIOS.washing_machine = APPLIANCE_SCENARIOS.washingmachine;
APPLIANCE_SCENARIOS.gaming_console = APPLIANCE_SCENARIOS.xbox;
APPLIANCE_SCENARIOS.water_purifier = APPLIANCE_SCENARIOS.waterpurifier;

/**
 * ===================================================
 * BASE ENERGY CONSUMPTION (kWh per cycle/session)
 * ===================================================
 * Used as the baseline before applying
 * temperature, humidity, and pressure factors.
 */
const APPLIANCE_BASE_ENERGY = {
  dryer: 3.0,
  kettle: 0.12,
  microwave: 0.3,
  coffeemachine: 0.1,
  airfryer: 1.2,
  toaster: 0.08,
  dishwasher: 1.2,
  washingmachine: 0.9,
  washing_machine: 0.9,
  cooker: 0.25,
  xbox: 0.15,
  gaming_console: 0.15,
  waterpurifier: 0.25,
  water_purifier: 0.25
};

/**
 * ===================================================
 * ENERGY CALCULATOR CLASS
 * ===================================================
 * Central engine that:
 *  - evaluates scenarios
 *  - calculates environmental impact
 *  - generates alerts, recommendations & notifications
 */
class EnergyCalculator {

  /**
   * -----------------------------------------------
   * GENERATE ALERTS FOR AN APPLIANCE
   * -----------------------------------------------
   * Applies scenario conditions to usage data
   */
  static generate(applianceKey, data) {
    const scenarios = APPLIANCE_SCENARIOS[applianceKey];

    // Safety check
    if (!scenarios) {
      console.warn(`No scenarios found for appliance: ${applianceKey}`);
      return [];
    }

    return scenarios
      // Keep only triggered scenarios
      .filter(s => {
        try {
          return s.condition(data);
        } catch (error) {
          console.error(
            `Error evaluating condition for ${applianceKey} - ${s.scenario}:`,
            error
          );
          return false;
        }
      })
      // Map scenario to alert object
      .map(s => ({
        level: s.level,
        priority: s.priority,
        scenario: s.scenario,
        message:
          typeof s.message === 'function'
            ? s.message(data)
            : s.message
      }));
  }

  /**
   * ------------------------------------------------
   * MAIN OPTIMIZATION CALCULATION
   * ------------------------------------------------
   * Combines:
   *  - base energy
   *  - environmental correction factors
   *  - usage patterns
   */
  static calculateOptimization(
    applianceKey,
    temperature,
    humidity,
    pressure,
    usageData = {}
  ) {
    if (!APPLIANCE_BASE_ENERGY[applianceKey]) {
      throw new Error(`Unknown appliance: ${applianceKey}`);
    }

    // Environmental correction factors
    const fT = this.calculateTemperatureFactor(temperature, applianceKey);
    const fH = this.calculateHumidityFactor(humidity, applianceKey);
    const fP = this.calculatePressureFactor(pressure);

    // Adjusted energy calculation
    const baseEnergy = APPLIANCE_BASE_ENERGY[applianceKey];
    const adjustedEnergy = baseEnergy * fT * fH * fP;

    // Percentage efficiency loss
    const efficiencyLoss = Math.round(
      (1 - baseEnergy / adjustedEnergy) * 100
    );

    /**
     * Normalize all data fields so
     * scenarios never break due to undefined values
     */
    const data = {
      temperature,
      humidity,
      pressure,
      fT,
      fH,
      fP,
      eaec: usageData.eaec || adjustedEnergy,
      dailyEAEC: usageData.dailyEAEC || 0,
      N: usageData.N || 0,
      duration: usageData.duration || 0,
      shortUseCount: usageData.shortUseCount || 0,
      standbyTime: usageData.standbyTime || 0,
      standbyPower: usageData.standbyPower || 0,
      avgPower: usageData.avgPower || 0,
      lateNightHours: usageData.lateNightHours || 0,
      isPeakTime: usageData.isPeakTime || false,
      keepWarmTime: usageData.keepWarmTime || 0,
      ...usageData
    };

    // Generate alerts & insights
    const alerts = this.generate(applianceKey, data);

    // Estimate savings potential
    const potentialSavings =
      this.calculatePotentialSavings(alerts, efficiencyLoss);

    // Generate recommendations
    const recommendations =
      this.generateRecommendations(applianceKey, temperature, humidity, alerts);

    // Final optimization payload
    return {
      applianceKey,
      timestamp: new Date().toISOString(),

      conditions: {
        temperature: Math.round(temperature * 10) / 10,
        humidity: Math.round(humidity),
        pressure: Math.round(pressure)
      },

      factors: {
        fT: Math.round(fT * 100) / 100,
        fH: Math.round(fH * 100) / 100,
        fP: Math.round(fP * 100) / 100
      },

      baseEnergy: Math.round(baseEnergy * 1000) / 1000,
      adjustedEnergy: Math.round(adjustedEnergy * 1000) / 1000,
      efficiencyLoss: Math.abs(efficiencyLoss),
      efficiency: Math.max(0, 100 - Math.abs(efficiencyLoss)),

      alerts,
      recommendations,
      potentialSavings,
      usageData: data
    };
  }

  /**
   * ------------------------------------------------
   * POTENTIAL SAVINGS CALCULATION
   * ------------------------------------------------
   * Adds weight based on alert severity
   */
  static calculatePotentialSavings(alerts, efficiencyLoss) {
    let savings = Math.abs(efficiencyLoss);

    alerts.forEach(alert => {
      if (alert.priority === 'critical') savings += 20;
      else if (alert.priority === 'warning') savings += 10;
      else if (alert.priority === 'caution') savings += 5;
      else if (alert.priority === 'notice') savings += 2;
    });

    // Cap savings at 60%
    return Math.min(savings, 60);
  }

  /**
   * ------------------------------------------------
   * TEMPERATURE FACTOR CALCULATION
   * ------------------------------------------------
   * Adjusts energy based on ambient temperature
   */
  static calculateTemperatureFactor(temperature, applianceKey) {
    const normalizedKey = applianceKey.replace('_', '');

    switch (normalizedKey) {
      case 'kettle':
        if (temperature < 10) return 1.15;
        if (temperature < 15) return 1.1;
        if (temperature > 25) return 0.95;
        return 1.0;

      case 'dryer':
        if (temperature < 15) return 1.08;
        if (temperature < 18) return 1.05;
        return 1.0;

      case 'xbox':
      case 'gamingconsole':
        if (temperature > 28) return 1.10;
        if (temperature > 25) return 1.05;
        return 1.0;

      default:
        return 1.0;
    }
  }
}
