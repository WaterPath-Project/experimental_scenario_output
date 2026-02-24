// Data processing utilities for pathogen emissions data

import { format } from 'd3-format';

/**
 * Load and process the consolidated JSON data
 */
export const loadData = async () => {
  try {
    console.log('Attempting to fetch data from /consolidated_data.json');
    const response = await fetch('/consolidated_data.json');
    
    if (!response.ok) {
      throw new Error(`HTTP error! status: ${response.status}`);
    }
    
    console.log('Response received, parsing JSON...');
    const rawData = await response.json();
    
    // Clean the data by removing unnamed columns
    const cleanedData = rawData.map(record => cleanRecord(record));
    
    console.log(`Data loaded and cleaned successfully: ${cleanedData.length} records`);
    console.log('Sample cleaned record keys:', Object.keys(cleanedData[0] || {}));
    
    return cleanedData;
  } catch (error) {
    console.error('Error loading data:', error);
    console.error('Error details:', {
      message: error.message,
      stack: error.stack
    });
    return [];
  }
};

/**
 * Get all pathogen emission columns from a record
 */
export const getPathogenColumns = (record) => {
  return Object.keys(record).filter(key => key.startsWith('pathogen_'));
};

/**
 * Clean record by removing unnamed/unlabeled columns
 */
export const cleanRecord = (record) => {
  const cleaned = {};
  Object.keys(record).forEach(key => {
    // Skip columns that start with "Unnamed" or are unlabeled
    if (!key.startsWith('Unnamed') && key.trim() !== '') {
      cleaned[key] = record[key];
    }
  });
  return cleaned;
};

/**
 * Calculate sewered systems emissions - sum all WWTP_sewer variables
 */
export const calculateSeweredSystems = (record) => {
  // Helper function to safely get numeric value
  const safeValue = (value) => (value !== null && value !== undefined && !isNaN(value)) ? value : 0;
  
  // Get all WWTP_sewer columns
  const wwtp_sewerColumns = Object.keys(record).filter(key => 
    key.includes('WWTP_sewer')
  );
  
  return wwtp_sewerColumns.reduce((sum, col) => {
    return sum + safeValue(record[col]);
  }, 0);
};

/**
 * Calculate non-sewered systems emissions - sum all "onsite" variables
 */
export const calculateNonSeweredSystems = (record) => {
  // Helper function to safely get numeric value
  const safeValue = (value) => (value !== null && value !== undefined && !isNaN(value)) ? value : 0;
  
  // Get all columns that contain "onsite" in their name
  const onsiteColumns = Object.keys(record).filter(key => 
    key.includes('onsite')
  );
  
  return onsiteColumns.reduce((sum, col) => {
    return sum + safeValue(record[col]);
  }, 0);
};

/**
 * Calculate livestock emissions (green category)  
 * Currently disabled - returns 0 to exclude from calculations while keeping category visible
 */
export const calculateLivestock = (record) => {
  // Livestock category is kept for display purposes but not included in calculations
  // Always return 0 to make the area invisible
  const result = 0;
  // Debug: Verify this is always 0
  if (result !== 0) {
    console.warn('Livestock calculation returned non-zero value:', result);
  }
  return result;
};

/**
 * Process data for chart visualization with years on x-axis
 */
export const processDataForChart = (data, filters = {}) => {
  // Always include baseline 2010 data as starting point
  let baselineData = data.filter(d => 
    d.source_scenario === 'baseline' && d.year === 2010
  );
  
  // Get selected future scenario data
  let futureData = [];
  const sources = getFilterOptions(data).sources;
  const selectedSourceId = filters.sourceId || sources[0]?.id;
  
  if (selectedSourceId) {
    const selectedSource = sources.find(s => s.id === selectedSourceId);
    if (selectedSource && selectedSource.scenario !== 'baseline') {
      futureData = data.filter(d => 
        d.source_scenario === selectedSource.scenario &&
        d.source_rcp === selectedSource.rcp &&
        d.source_model === selectedSource.model &&
        d.year === selectedSource.year
      );
    }
  }
  
  // Combine baseline and future data
  let combinedData = [...baselineData, ...futureData];
  
  // Only filter by countries if specifically selected by user
  if (filters.countries && filters.countries.length > 0) {
    combinedData = combinedData.filter(d => filters.countries.includes(d.countryname));
  }
  
  // Group by year and aggregate emissions across all selected areas
  const yearlyData = {};
  
  combinedData.forEach(record => {
    const year = record.year;
    if (!yearlyData[year]) {
      yearlyData[year] = {
        year,
        seweredSystems: 0,
        nonSeweredSystems: 0,
        livestock: 0,
        areaCount: 0
      };
    }
    
    yearlyData[year].seweredSystems += calculateSeweredSystems(record);
    yearlyData[year].nonSeweredSystems += calculateNonSeweredSystems(record);
    yearlyData[year].livestock += calculateLivestock(record);
    yearlyData[year].areaCount++;
  });
  
  // Convert to array and sort by year
  const result = Object.values(yearlyData).sort((a, b) => a.year - b.year);
  
  // Debug: Check if livestock values are truly 0
  const hasNonZeroLivestock = result.some(d => d.livestock !== 0);
  if (hasNonZeroLivestock) {
    console.warn('Found non-zero livestock values in processed data:', result.filter(d => d.livestock !== 0));
  } else {
    console.log('✓ All livestock values are 0 as expected');
  }
  
  return result;
};

/**
 * Process data for individual country/region analysis
 */
export const processDataByCountry = (data, filters = {}) => {
  // Apply filters
  let filteredData = data;
  
  if (filters.sourceFile) {
    filteredData = filteredData.filter(d => d.source_file === filters.sourceFile);
  }
  
  if (filters.scenario) {
    filteredData = filteredData.filter(d => d.source_scenario === filters.scenario);
  }
  
  if (filters.rcp) {
    filteredData = filteredData.filter(d => d.source_rcp === filters.rcp);
  }
  
  if (filters.model) {
    filteredData = filteredData.filter(d => d.source_model === filters.model);
  }
  
  if (filters.year) {
    filteredData = filteredData.filter(d => d.year === filters.year);
  }
  
  // Aggregate data by country and calculate emissions categories
  const aggregatedData = filteredData.map(record => ({
    country: record.countryname,
    iso: record.iso,
    scenario: record.source_scenario,
    rcp: record.source_rcp,
    model: record.source_model,
    year: record.year,
    seweredSystems: calculateSeweredSystems(record),
    nonSeweredSystems: calculateNonSeweredSystems(record),
    livestock: calculateLivestock(record),
  }));
  
  // Sort by country name for consistent ordering
  return aggregatedData.sort((a, b) => a.country.localeCompare(b.country));
};

/**
 * Create a meaningful source identifier combining scenario, RCP, and model
 */
export const createSourceId = (record) => {
  if (record.source_scenario === 'baseline') {
    return `${record.source_scenario}_${record.year}`;
  }
  return `${record.source_scenario}_${record.source_rcp}_${record.source_model}_${record.year}`;
};

/**
 * Create a human-readable source name
 */
export const createSourceName = (record) => {
  if (record.source_scenario === 'baseline') {
    return `Baseline ${record.year}`;
  }
  return `${record.source_scenario.toUpperCase()} ${record.year} - ${record.source_rcp.toUpperCase()} - ${record.source_model.toUpperCase()}`;
};

/**
 * Get unique values for each filter category
 */
export const getFilterOptions = (data) => {
  // Create source combinations instead of just filenames
  const sourceCombinations = [];
  const seenCombos = new Set();
  
  data.forEach(record => {
    const sourceId = createSourceId(record);
    // Skip baseline scenario since it will always be included as starting point
    if (record.source_scenario === 'baseline') {
      return;
    }
    
    if (!seenCombos.has(sourceId)) {
      seenCombos.add(sourceId);
      sourceCombinations.push({
        id: sourceId,
        name: createSourceName(record),
        scenario: record.source_scenario,
        rcp: record.source_rcp,
        model: record.source_model,
        year: record.year,
        originalFile: record.source_file
      });
    }
  });
  
  // Sort by scenario, RCP, model (no baseline since it's excluded)
  sourceCombinations.sort((a, b) => {
    if (a.scenario !== b.scenario) return a.scenario.localeCompare(b.scenario);
    if (a.rcp !== b.rcp) return a.rcp.localeCompare(b.rcp);
    return a.model.localeCompare(b.model);
  });

  const options = {
    sources: sourceCombinations,
    countries: [...new Set(data.map(d => d.countryname))].sort(),
    scenarios: [...new Set(data.map(d => d.source_scenario))].sort(),
    rcps: [...new Set(data.map(d => d.source_rcp))].sort(),
    models: [...new Set(data.map(d => d.source_model))].sort(),
    years: [...new Set(data.map(d => d.year))].sort()
  };
  
  return options;
};

/**
 * Get available filter options for a specific source combination
 */
export const getOptionsForSource = (data, sourceId) => {
  const sources = getFilterOptions(data).sources;
  const selectedSource = sources.find(s => s.id === sourceId);
  
  if (!selectedSource) {
    return {
      scenarios: [],
      rcps: [],
      models: [],
      years: []
    };
  }
  
  // Since each source is a specific combination, return just those values
  return {
    scenarios: [selectedSource.scenario],
    rcps: [selectedSource.rcp],
    models: [selectedSource.model],
    years: [selectedSource.year]
  };
};

/**
 * Get summary statistics for the data
 */
export const getDataSummary = (data) => {
  const uniqueScenarios = [...new Set(data.map(d => d.source_scenario))];
  const uniqueRCPs = [...new Set(data.map(d => d.source_rcp))];
  const uniqueModels = [...new Set(data.map(d => d.source_model))];
  const uniqueYears = [...new Set(data.map(d => d.year))];
  const uniqueCountries = [...new Set(data.map(d => d.countryname))];
  
  return {
    scenarios: uniqueScenarios.sort(),
    rcps: uniqueRCPs.sort(),
    models: uniqueModels.sort(),
    years: uniqueYears.sort(),
    countries: uniqueCountries.sort(),
    totalRecords: data.length
  };
};

/**
 * Format large numbers for display
 */
export const formatNumber = (value) => {
  if (value === 0) return '0';
  
  const formatters = {
    small: format(',.0f'),      // For values < 1,000
    thousands: format(',.1f'),   // For values in thousands
    millions: format('.2s'),     // Scientific notation for large values
    scientific: format('.2e')    // Scientific notation for very large values
  };
  
  const absValue = Math.abs(value);
  
  if (absValue < 1000) {
    return formatters.small(value);
  } else if (absValue < 1000000) {
    return formatters.thousands(value);
  } else if (absValue < 1e12) {
    return formatters.millions(value);
  } else {
    return formatters.scientific(value);
  }
};

/**
 * Get color scheme for the chart
 */
export const getColorScheme = () => ({
  seweredSystems: '#2E86C7',      // Blue
  nonSeweredSystems: '#FFC658',   // Orange/Yellow
  livestock: '#82CA9D'            // Green (kept for display but returns 0)
});

/**
 * Process data for SSP trend lines with averages across models
 */
export const processDataForSSPTrends = (data, filters = {}) => {
  // Always include baseline 2010 data as starting point
  const baselineData = data.filter(d => 
    d.source_scenario === 'baseline' && d.year === 2010
  );
  
  // Get all future scenario data (exclude baseline)
  const futureData = data.filter(d => d.source_scenario !== 'baseline');
  
  // Apply country filter if specified
  let filteredBaselineData = baselineData;
  let filteredFutureData = futureData;
  
  if (filters.countries && filters.countries.length > 0) {
    filteredBaselineData = baselineData.filter(d => filters.countries.includes(d.countryname));
    filteredFutureData = futureData.filter(d => filters.countries.includes(d.countryname));
  }
  
  // Group future data by SSP scenario, RCP, and year
  const sspGroups = {};
  
  filteredFutureData.forEach(record => {
    const sspKey = `${record.source_scenario}_${record.source_rcp}`;
    const year = record.year;
    
    if (!sspGroups[sspKey]) {
      sspGroups[sspKey] = {};
    }
    
    if (!sspGroups[sspKey][year]) {
      sspGroups[sspKey][year] = {
        records: [],
        scenario: record.source_scenario,
        rcp: record.source_rcp,
        year: year,
        models: new Set()
      };
    }
    
    sspGroups[sspKey][year].records.push(record);
    sspGroups[sspKey][year].models.add(record.source_model);
  });
  
  // Calculate averages for each SSP scenario and create trend lines
  const result = {
    baseline: {},
    sspTrends: {},
    individualModels: {}
  };
  
  // Process baseline data
  const baselineYearlyData = {};
  filteredBaselineData.forEach(record => {
    const year = record.year;
    if (!baselineYearlyData[year]) {
      baselineYearlyData[year] = {
        year,
        seweredSystems: 0,
        nonSeweredSystems: 0,
        livestock: 0,
        areaCount: 0
      };
    }
    
    baselineYearlyData[year].seweredSystems += calculateSeweredSystems(record);
    baselineYearlyData[year].nonSeweredSystems += calculateNonSeweredSystems(record);
    baselineYearlyData[year].livestock += calculateLivestock(record);
    baselineYearlyData[year].areaCount++;
  });
  
  result.baseline = Object.values(baselineYearlyData).sort((a, b) => a.year - b.year);
  
  // Process SSP trends (averaged across models)
  Object.keys(sspGroups).forEach(sspKey => {
    const sspData = sspGroups[sspKey];
    const [scenario, rcp] = sspKey.split('_');
    
    const trendData = [];
    
    Object.keys(sspData).forEach(year => {
      const yearData = sspData[year];
      const models = Array.from(yearData.models);
      
      // Calculate average for each model, then average across models
      const modelAverages = models.map(model => {
        const modelRecords = yearData.records.filter(r => r.source_model === model);
        
        const modelData = {
          seweredSystems: 0,
          nonSeweredSystems: 0,
          livestock: 0,
          areaCount: modelRecords.length
        };
        
        modelRecords.forEach(record => {
          modelData.seweredSystems += calculateSeweredSystems(record);
          modelData.nonSeweredSystems += calculateNonSeweredSystems(record);
          modelData.livestock += calculateLivestock(record);
        });
        
        return modelData;
      });
      
      // Average across models
      const avgData = {
        year: parseInt(year),
        scenario,
        rcp,
        models: models,
        seweredSystems: modelAverages.reduce((sum, m) => sum + m.seweredSystems, 0) / modelAverages.length,
        nonSeweredSystems: modelAverages.reduce((sum, m) => sum + m.nonSeweredSystems, 0) / modelAverages.length,
        livestock: modelAverages.reduce((sum, m) => sum + m.livestock, 0) / modelAverages.length,
        areaCount: modelAverages[0]?.areaCount || 0
      };
      
      trendData.push(avgData);
      
      // Store individual model data for background lines
      models.forEach(model => {
        const modelKey = `${sspKey}_${model}`;
        if (!result.individualModels[modelKey]) {
          result.individualModels[modelKey] = [];
        }
        
        const modelRecords = yearData.records.filter(r => r.source_model === model);
        const modelData = {
          year: parseInt(year),
          scenario,
          rcp,
          model,
          seweredSystems: 0,
          nonSeweredSystems: 0,
          livestock: 0,
          areaCount: modelRecords.length
        };
        
        modelRecords.forEach(record => {
          modelData.seweredSystems += calculateSeweredSystems(record);
          modelData.nonSeweredSystems += calculateNonSeweredSystems(record);
          modelData.livestock += calculateLivestock(record);
        });
        
        result.individualModels[modelKey].push(modelData);
      });
    });
    
    result.sspTrends[sspKey] = trendData.sort((a, b) => a.year - b.year);
  });
  
  // Sort individual model data
  Object.keys(result.individualModels).forEach(key => {
    result.individualModels[key].sort((a, b) => a.year - b.year);
  });
  
  return result;
};
