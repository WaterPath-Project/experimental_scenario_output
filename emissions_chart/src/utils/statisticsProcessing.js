// Utility functions for processing consolidated statistics data

/**
 * Load and process the consolidated statistics CSV data
 */
export const loadStatisticsData = async () => {
  try {
    console.log('Fetching statistics CSV file...');
    const response = await fetch('/consolidated_statistics.csv');
    
    if (!response.ok) {
      throw new Error(`HTTP error! status: ${response.status}`);
    }
    
    console.log('Response received, reading CSV text...');
    const csvText = await response.text();
    console.log('CSV text length:', csvText.length);
    console.log('First 200 chars:', csvText.substring(0, 200));
    
    const data = parseCSV(csvText);
    
    console.log(`Statistics data parsed: ${data.length} records`);
    if (data.length > 0) {
      console.log('Sample record:', data[0]);
    }
    return data;
  } catch (error) {
    console.error('Error loading statistics data:', error);
    throw error; // Re-throw to let component handle it
  }
};

/**
 * Parse CSV text into array of objects with improved parsing
 */
const parseCSV = (csvText) => {
  // Handle different line endings and clean up
  const lines = csvText.trim().replace(/\r\n/g, '\n').replace(/\r/g, '\n').split('\n');
  
  if (lines.length < 2) {
    throw new Error('CSV file appears to be empty or malformed');
  }
  
  const headers = lines[0].split(',').map(h => h.trim());
  
  return lines.slice(1).map((line, index) => {
    if (!line.trim()) return null; // Skip empty lines
    
    const values = line.split(',');
    
    if (values.length !== headers.length) {
      console.warn(`Line ${index + 2} has ${values.length} values but expected ${headers.length}:`, line);
      return null;
    }
    
    const record = {};
    
    headers.forEach((header, headerIndex) => {
      const value = values[headerIndex]?.trim();
      
      // Convert numeric values
      if (header.includes('concentration') || header.includes('percentile')) {
        const numValue = parseFloat(value);
        record[header] = isNaN(numValue) ? 0 : numValue;
      } else {
        record[header] = value || '';
      }
    });
    
    return record;
  }).filter(record => record !== null); // Remove null entries
};

/**
 * Extract year from scenario name
 */
export const extractYear = (scenarioName) => {
  if (scenarioName.includes('baseline') || scenarioName.includes('2010-15')) {
    return 2015; // baseline year (end of baseline period)
  } else if (scenarioName.includes('2050')) {
    return 2050;
  }
  return null;
};

/**
 * Extract SSP type from scenario name
 */
export const extractSSPType = (scenarioName) => {
  if (scenarioName.includes('baseline')) {
    return 'baseline';
  } else if (scenarioName.includes('ssp1')) {
    return 'ssp1';
  } else if (scenarioName.includes('ssp2')) {
    return 'ssp2';
  }
  return 'unknown';
};

/**
 * Extract RCP and model info for grouping
 */
export const extractScenarioDetails = (scenarioName) => {
  const year = extractYear(scenarioName);
  const sspType = extractSSPType(scenarioName);
  
  let rcp = null;
  let model = null;
  
  if (scenarioName.includes('rcp2.6')) rcp = 'rcp2.6';
  else if (scenarioName.includes('rcp4.5')) rcp = 'rcp4.5';
  else if (scenarioName.includes('rcp6.0')) rcp = 'rcp6.0';
  
  if (scenarioName.includes('hadgem2-es')) model = 'hadgem2-es';
  else if (scenarioName.includes('miroc5')) model = 'miroc5';
  
  return { year, sspType, rcp, model };
};

/**
 * Process statistics data for line chart
 */
export const processStatisticsForChart = (data, selectedMetric) => {
  if (!data || data.length === 0 || !selectedMetric) {
    return [];
  }

  // Find baseline value
  let baselineValue = null;
  const baselineRecord = data.find(record => {
    const { sspType } = extractScenarioDetails(record.scenario_name);
    return sspType === 'baseline';
  });
  
  if (baselineRecord && baselineRecord[selectedMetric] !== undefined) {
    baselineValue = baselineRecord[selectedMetric];
  }

  // Group SSP scenarios by type (ssp1, ssp2) and create lines from baseline to each scenario
  const scenarioLines = [];
  
  data.forEach(record => {
    const { year, sspType, rcp, model } = extractScenarioDetails(record.scenario_name);
    
    if (!year || record[selectedMetric] === undefined || record[selectedMetric] === null) {
      return;
    }
    
    // Skip baseline since we already have it
    if (sspType === 'baseline') {
      return;
    }
    
    // Create a line from baseline (2015) to this scenario (2050)
    if (baselineValue !== null) {
      const seriesKey = `${sspType}_${rcp}_${model}`;
      
      scenarioLines.push({
        seriesKey,
        sspType,
        rcp,
        model,
        data: [
          { year: 2015, [seriesKey]: baselineValue },
          { year: 2050, [seriesKey]: record[selectedMetric] }
        ]
      });
    }
  });

  // Create combined chart data with all years and series
  const yearlyData = { 2015: { year: 2015 }, 2050: { year: 2050 } };
  
  // Add baseline values to both years for reference
  if (baselineValue !== null) {
    yearlyData[2015]['baseline'] = baselineValue;
    yearlyData[2050]['baseline'] = baselineValue; // Show baseline as flat line
  }
  
  // Add each scenario series
  scenarioLines.forEach(({ seriesKey, data: lineData }) => {
    lineData.forEach(point => {
      if (yearlyData[point.year]) {
        yearlyData[point.year][seriesKey] = point[seriesKey];
      }
    });
  });
  
  // Convert to array and sort by year
  return Object.values(yearlyData).sort((a, b) => a.year - b.year);
};

/**
 * Get available concentration metrics
 */
export const getAvailableMetrics = () => {
  return [
    { value: 'min_concentration', label: 'Minimum Concentrations' },
    { value: 'max_concentration', label: 'Maximum Concentrations' },
    { value: 'mean_concentration', label: 'Mean Concentrations' },
    { value: 'median_concentration', label: 'Median Concentrations' },
    { value: 'std_concentration', label: 'Standard Deviation' },
    { value: 'percentile_95', label: '95th Percentile' },
    { value: 'percentile_99', label: '99th Percentile' },
    { value: 'total_concentration', label: 'Total Concentrations' },
    { value: 'average_concentration', label: 'Average Concentrations' }
  ];
};

/**
 * Get all unique lines/series for the chart
 */
export const getChartSeries = (data) => {
  const series = new Set();
  
  data.forEach(record => {
    Object.keys(record).forEach(key => {
      if (key !== 'year') {
        series.add(key);
      }
    });
  });
  
  return Array.from(series).sort();
};
