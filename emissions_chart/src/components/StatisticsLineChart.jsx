import React, { useState, useEffect } from 'react';
import {
  ComposedChart,
  Line,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer
} from 'recharts';
import { format } from 'd3-format';
import {
  loadStatisticsData,
  processStatisticsForChart,
  getAvailableMetrics
} from '../utils/statisticsProcessing';

const StatisticsLineChart = ({ filters = {} }) => {
  const [data, setData] = useState([]);
  const [chartData, setChartData] = useState([]);
  const [selectedMetric, setSelectedMetric] = useState('total_concentration');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  
  // Filter state for scenarios
  const [visibleScenarios, setVisibleScenarios] = useState(new Set(['ssp1', 'ssp2']));
  
  // Log scale toggle state
  const [isLogScale, setIsLogScale] = useState(false);

  // Custom colors for SSP scenarios
  const sspColors = {
    baseline: '#666666',      // Gray for baseline
    ssp1: '#2E7D32',         // Dark green for SSP1
    ssp2: '#1565C0'          // Dark blue for SSP2
  };

  // Load data on component mount
  useEffect(() => {
    const loadDataAsync = async () => {
      try {
        setLoading(true);
        setError(null);
        console.log('StatisticsLineChart: Loading statistics data...');
        const statisticsData = await loadStatisticsData();
        console.log('StatisticsLineChart: Data loaded:', statisticsData.length, 'records');
        setData(statisticsData);
      } catch (err) {
        const errorMsg = `Failed to load statistics data: ${err.message}`;
        setError(errorMsg);
        console.error('StatisticsLineChart: Error loading data:', err);
      } finally {
        setLoading(false);
      }
    };

    loadDataAsync();
  }, []);

  // Process data when metric or data changes
  useEffect(() => {
    if (data.length > 0 && selectedMetric) {
      console.log('Processing chart data for metric:', selectedMetric);
      const processedData = processStatisticsForChart(data, selectedMetric);
      console.log('Processed chart data:', processedData);
      
      // Create trend data with individual models and SSP averages
      // Pass isLogScale to recalculate averages in log space if needed
      const trendData = createSSPTrends(processedData, selectedMetric, isLogScale);
      
      setChartData(trendData);
    }
  }, [data, selectedMetric, isLogScale]);

  // Format values for display (handles log scale)
  const formatValue = (value) => {
    if (isLogScale) {
      // Convert back from log scale for display
      const originalValue = Math.pow(10, value);
      return format('.3e')(originalValue);
    }
    return format('.3e')(value);
  };

  // Format values for tooltip display (shows transformed values in log mode)
  const formatTooltipValue = (value) => {
    if (isLogScale) {
      // Show the log-transformed value
      return `${value.toFixed(2)} (log₁₀)`;
    }
    return format('.3e')(value);
  };

  // Create SSP trend data with individual models and averages
  const createSSPTrends = (processedData, metric, useLogScale = false) => {
    if (!processedData || processedData.length === 0) return [];

    // Group data by SSP scenario and year
    const sspGroups = {};
    const yearMap = new Map();

    processedData.forEach(item => {
      const year = item.year;
      
      // Initialize year in map
      if (!yearMap.has(year)) {
        yearMap.set(year, { year });
      }
      
      Object.keys(item).forEach(key => {
        if (key === 'year') return;
        
        const value = item[key];
        if (value === null || value === undefined) return;

        // Determine SSP scenario from key
        let sspScenario = 'baseline';
        if (key.includes('ssp1')) sspScenario = 'ssp1';
        else if (key.includes('ssp2')) sspScenario = 'ssp2';

        // Store individual model data
        const yearData = yearMap.get(year);
        
        // Transform to log scale if needed for individual values
        const displayValue = useLogScale && value > 0 ? Math.log10(value) : value;
        yearData[key] = displayValue;

        // Group for averaging and range calculation (exclude baseline)
        if (sspScenario !== 'baseline') {
          if (!sspGroups[sspScenario]) {
            sspGroups[sspScenario] = {};
          }
          if (!sspGroups[sspScenario][year]) {
            sspGroups[sspScenario][year] = { values: [], keys: [] };
          }
          // Store original values for averaging, then transform if needed
          const valueForAveraging = useLogScale && value > 0 ? Math.log10(value) : value;
          sspGroups[sspScenario][year].values.push(valueForAveraging);
          sspGroups[sspScenario][year].keys.push(key);
        }
      });
    });

    // Calculate SSP averages, min, max and add to year data
    Object.keys(sspGroups).forEach(sspScenario => {
      Object.keys(sspGroups[sspScenario]).forEach(year => {
        const group = sspGroups[sspScenario][year];
        const values = group.values;
        const average = values.reduce((sum, val) => sum + val, 0) / values.length;
        const min = Math.min(...values);
        const max = Math.max(...values);
        
        const yearData = yearMap.get(parseInt(year));
        if (yearData) {
          yearData[`${sspScenario}_average`] = average;
          yearData[`${sspScenario}_min`] = min;
          yearData[`${sspScenario}_max`] = max;
          yearData[`${sspScenario}_range`] = max - min; // Range for stacking
          yearData[`${sspScenario}_models`] = group.keys; // Store model info for legend
        }
      });
    });

    // Convert to array and sort by year
    return Array.from(yearMap.values()).sort((a, b) => a.year - b.year);
  };

  // Get unique data keys for rendering
  const getDataKeys = () => {
    if (chartData.length === 0) return { mainTrends: [], individualModels: [], ranges: [] };
    
    const allKeys = Object.keys(chartData[0]).filter(key => key !== 'year');
    const mainTrends = allKeys.filter(key => key.includes('_average'));
    const individualModels = allKeys.filter(key => !key.includes('_average') && !key.includes('_models') && !key.includes('_min') && !key.includes('_max') && !key.includes('_range'));
    const ranges = allKeys.filter(key => key.includes('_min')).map(key => key.replace('_min', '')).filter(scenario => scenario !== 'baseline');
    
    return { mainTrends, individualModels, ranges };
  };

  // Handle scenario selection (show only selected scenario)
  const selectScenario = (scenario) => {
    setVisibleScenarios(new Set([scenario]));
  };

  // Show all scenarios
  const showAllScenarios = () => {
    setVisibleScenarios(new Set(['ssp1', 'ssp2']));
  };

  // Calculate Y domain based on visible scenarios
  const getYDomain = () => {
    // For log scale, use fixed domain
    if (isLogScale) {
      return [0, 16];
    }
    
    if (!chartData.length) return ['dataMin', 'dataMax'];
    
    let min = Infinity;
    let max = -Infinity;
    
    chartData.forEach(item => {
      Object.keys(item).forEach(key => {
        if (key === 'year') return;
        
        const value = item[key];
        if (typeof value !== 'number' || isNaN(value)) return;
        
        // Determine which scenario this key belongs to
        let keyScenario = 'baseline';
        if (key.includes('ssp1')) keyScenario = 'ssp1';
        else if (key.includes('ssp2')) keyScenario = 'ssp2';
        
        // Only include data from visible scenarios
        if (keyScenario === 'baseline' || visibleScenarios.has(keyScenario)) {
          min = Math.min(min, value);
          max = Math.max(max, value);
        }
      });
    });
    
    if (min === Infinity || max === -Infinity) {
      return ['dataMin', 'dataMax'];
    }
    
    // Add 5% padding
    const padding = (max - min) * 0.05;
    return [Math.max(0, min - padding), max + padding];
  };

  const { mainTrends, individualModels, ranges } = getDataKeys();

  // Custom legend formatter
  const formatLegendValue = (dataKey) => {
    if (dataKey.includes('_average')) {
      const scenario = dataKey.replace('_average', '').toUpperCase();
      // Show models in parentheses for averaged lines
      if (chartData.length > 0) {
        const modelsKey = `${dataKey.replace('_average', '')}_models`;
        const models = chartData.find(d => d[modelsKey])?.[modelsKey];
        if (models && models.length > 0) {
          return `${scenario} Average (${models.length} models)`;
        }
      }
      return `${scenario} Average`;
    }
    return null; // Don't show individual models in legend
  };

  // Custom legend component with click functionality
  const CustomLegend = (props) => {
    const { payload } = props;
    return (
      <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', gap: '20px', paddingTop: '20px' }}>
        {mainTrends.filter(trendKey => !trendKey.includes('baseline')).map((trendKey) => {
          const scenario = trendKey.replace('_average', '');
          const isVisible = visibleScenarios.has(scenario);
          const color = sspColors[scenario] || '#0b4159';
          const label = formatLegendValue(trendKey);
          
          return (
            <div 
              key={trendKey} 
              style={{ 
                display: 'flex', 
                alignItems: 'center', 
                gap: '5px',
                cursor: 'pointer',
                opacity: isVisible ? 1 : 0.4,
                padding: '5px 8px',
                borderRadius: '4px',
                backgroundColor: isVisible ? 'transparent' : '#f5f5f5'
              }}
              onClick={() => selectScenario(scenario)}
            >
              <div 
                style={{ 
                  width: '12px', 
                  height: '3px', 
                  backgroundColor: color 
                }}
              />
              <span style={{ fontSize: '14px', fontWeight: 'bold', color: '#0b4159' }}>
                {label}
              </span>
            </div>
          );
        })}
        
        {/* Show All button */}
        <button 
          onClick={showAllScenarios}
          style={{
            padding: '5px 10px',
            backgroundColor: visibleScenarios.size > 1 ? '#0b4159' : '#ccc',
            color: 'white',
            border: 'none',
            borderRadius: '4px',
            cursor: 'pointer',
            fontSize: '12px',
            marginLeft: '10px'
          }}
        >
          Show All
        </button>
      </div>
    );
  };

  // Custom tooltip formatter
  const CustomTooltip = ({ active, payload, label }) => {
    if (active && payload && payload.length) {
      // Group payload by scenario
      const groupedData = {
        ssp1: { average: null, models: [] },
        ssp2: { average: null, models: [] },
        baseline: []
      };

      payload.forEach(entry => {
        const dataKey = entry.dataKey;
        
        // Skip internal data like ranges and empty areas
        if (dataKey.includes('_range') || dataKey.includes('_min') || dataKey.includes('_max') || 
            dataKey.includes('_models') || entry.value === null || entry.value === undefined) {
          return;
        }

        // Determine scenario
        let scenario = 'baseline';
        if (dataKey.includes('ssp1')) scenario = 'ssp1';
        else if (dataKey.includes('ssp2')) scenario = 'ssp2';

        if (scenario === 'baseline') {
          groupedData.baseline.push(entry);
        } else {
          if (dataKey.includes('_average')) {
            groupedData[scenario].average = entry;
          } else {
            groupedData[scenario].models.push(entry);
          }
        }
      });

      return (
        <div className="chart-tooltip">
          <p className="tooltip-label" style={{ marginBottom: '8px', fontWeight: 'bold' }}>
            {`Year: ${label}`}
          </p>
          
          {/* SSP1 Group */}
          {(groupedData.ssp1.average || groupedData.ssp1.models.length > 0) && (
            <div style={{ marginBottom: '6px' }}>
              {groupedData.ssp1.average && (
                <p style={{ 
                  color: sspColors.ssp1, 
                  fontWeight: 'bold', 
                  margin: '2px 0',
                  fontSize: '14px'
                }}>
                  SSP1 Average: {formatTooltipValue(groupedData.ssp1.average.value)}
                </p>
              )}
              {groupedData.ssp1.models.map((entry, index) => (
                <p key={index} style={{ 
                  color: sspColors.ssp1, 
                  margin: '1px 0 1px 12px',
                  fontSize: '11px',
                  opacity: 0.8
                }}>
                  {entry.dataKey}: {formatTooltipValue(entry.value)}
                </p>
              ))}
            </div>
          )}

          {/* SSP2 Group */}
          {(groupedData.ssp2.average || groupedData.ssp2.models.length > 0) && (
            <div style={{ marginBottom: '6px' }}>
              {groupedData.ssp2.average && (
                <p style={{ 
                  color: sspColors.ssp2, 
                  fontWeight: 'bold', 
                  margin: '2px 0',
                  fontSize: '14px'
                }}>
                  SSP2 Average: {formatTooltipValue(groupedData.ssp2.average.value)}
                </p>
              )}
              {groupedData.ssp2.models.map((entry, index) => (
                <p key={index} style={{ 
                  color: sspColors.ssp2, 
                  margin: '1px 0 1px 12px',
                  fontSize: '11px',
                  opacity: 0.8
                }}>
                  {entry.dataKey}: {formatTooltipValue(entry.value)}
                </p>
              ))}
            </div>
          )}

          {/* Baseline Group */}
          {groupedData.baseline.length > 0 && (
            <div>
              {groupedData.baseline.map((entry, index) => (
                <p key={index} style={{ 
                  color: sspColors.baseline, 
                  margin: '2px 0',
                  fontSize: '12px'
                }}>
                  {entry.dataKey}: {formatTooltipValue(entry.value)}
                </p>
              ))}
            </div>
          )}
        </div>
      );
    }
    return null;
  };

  if (loading) {
    return (
      <div className="statistics-chart-container">
        <div className="loading">Loading concentration trends...</div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="statistics-chart-container">
        <div className="error">Error: {error}</div>
      </div>
    );
  }

  return (
    <div className="statistics-chart-container">
      <div className="chart-header">
        <h2>Concentration Trends by SSP Scenario</h2>
        <p>Averaged trend lines across climate models with individual model backgrounds</p>
        
        <div style={{ display: 'flex', alignItems: 'center', gap: '20px', flexWrap: 'wrap' }}>
          {/* Metric Selection Dropdown */}
          <div className="metric-selector">
            <label htmlFor="metric-select">Select Metric:</label>
            <select
              id="metric-select"
              value={selectedMetric}
              onChange={(e) => setSelectedMetric(e.target.value)}
            >
              {getAvailableMetrics().map((metric) => (
                <option key={metric.value} value={metric.value}>
                  {metric.label}
                </option>
              ))}
            </select>
          </div>
          
          {/* Log Scale Toggle */}
          <div className="log-scale-toggle">
            <label style={{ display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer' }}>
              <input
                type="checkbox"
                checked={isLogScale}
                onChange={(e) => setIsLogScale(e.target.checked)}
                style={{ cursor: 'pointer' }}
              />
              <span style={{ fontSize: '14px', fontWeight: '500', color: '#0b4159', fontFamily: 'Inter, sans-serif' }}>
                Log Scale (Y-axis)
              </span>
            </label>
          </div>
        </div>
      </div>
      
      <ResponsiveContainer width="100%" height={500}>
        <ComposedChart
          data={chartData}
          margin={{
            top: 20,
            right: 30,
            left: 80,
            bottom: 5,
          }}
        >
          <defs>
            {/* Define gradients for the range areas */}
            {ranges.map(scenario => (
              <linearGradient key={`${scenario}Gradient`} id={`${scenario}RangeGradient`} x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor={sspColors[scenario]} stopOpacity={0.3}/>
                <stop offset="95%" stopColor={sspColors[scenario]} stopOpacity={0.1}/>
              </linearGradient>
            ))}
          </defs>
          
          <CartesianGrid strokeDasharray="3 3" horizontal={false} />
          
          <XAxis 
            dataKey="year" 
            fontSize={12}
            tickFormatter={(year) => year.toString()}
            tick={{ fill: '#0b4159' }}
            axisLine={{ stroke: '#0b4159' }}
            tickLine={{ stroke: '#0b4159' }}
            label={{ 
              value: 'Year', 
              position: 'insideBottom', 
              offset: -10,
              style: { textAnchor: 'middle', fill: '#0b4159', fontSize: '14px', fontWeight: '600' }
            }}
          />
          
          <YAxis 
            tickFormatter={(value) => isLogScale ? value.toFixed(1) : format('.2e')(value)}
            fontSize={12}
            tick={{ fill: '#0b4159' }}
            axisLine={{ stroke: '#0b4159' }}
            tickLine={{ stroke: '#0b4159' }}
            domain={getYDomain()}
            label={{ 
              value: isLogScale ? 'Concentrations (log₁₀ scale)' : 'Concentrations (viral particles/L)', 
              angle: -90, 
              position: 'insideLeft',
              style: { textAnchor: 'middle', fill: '#0b4159', fontSize: '14px', fontWeight: '600' }
            }}
          />
          
          <Tooltip content={<CustomTooltip />} />
          
          <Legend content={<CustomLegend />} />
          
          {/* Range areas between min and max for each SSP scenario */}
          {ranges.filter(scenario => visibleScenarios.has(scenario)).map(scenario => [
            // Bottom area (from 0 to min) - transparent to create baseline
            <Area
              key={`${scenario}_min_area`}
              type="monotone"
              dataKey={`${scenario}_min`}
              stroke="none"
              fill="transparent"
              name={null}
              legendType="none"
              stackId={`${scenario}_stack`}
            />,
            // Range area (stacked on top of min)
            <Area
              key={`${scenario}_range_area`}
              type="monotone"
              dataKey={`${scenario}_range`}
              stroke="none"
              fill={`url(#${scenario}RangeGradient)`}
              name={null}
              legendType="none"
              stackId={`${scenario}_stack`}
            />
          ]).flat()}
          
          {/* Individual model lines (background, more transparent) */}
          {individualModels.map((modelKey, index) => {
            // Determine scenario from the key name
            let scenario = 'baseline';
            if (modelKey.includes('ssp1')) scenario = 'ssp1';
            else if (modelKey.includes('ssp2')) scenario = 'ssp2';
            
            // Only show if scenario is visible
            if (scenario !== 'baseline' && !visibleScenarios.has(scenario)) {
              return null;
            }
            
            const color = sspColors[scenario] || '#999999';
            
            return (
              <Line
                key={modelKey}
                type="monotone"
                dataKey={modelKey}
                stroke={color}
                strokeWidth={1}
                strokeOpacity={0.2}
                dot={false}
                name={null} // Don't show in legend
                legendType="none"
                onClick={() => {
                  if (scenario !== 'baseline') {
                    selectScenario(scenario);
                  }
                }}
                style={{ cursor: scenario !== 'baseline' ? 'pointer' : 'default' }}
              />
            );
          })}
          
          {/* Main SSP trend lines (prominent) */}
          {mainTrends.map((trendKey, index) => {
            const scenario = trendKey.replace('_average', '');
            
            // Only show if scenario is visible
            if (!visibleScenarios.has(scenario)) {
              return null;
            }
            
            const color = sspColors[scenario] || '#0b4159';
            
            return (
              <Line
                key={trendKey}
                type="monotone"
                dataKey={trendKey}
                stroke={color}
                strokeWidth={3}
                strokeOpacity={1}
                dot={{ fill: color, strokeWidth: 0, r: 5 }}
                name={formatLegendValue(trendKey)}
                legendType="none" // Use custom legend instead
                onClick={() => selectScenario(scenario)}
                style={{ cursor: 'pointer' }}
              />
            );
          })}
        </ComposedChart>
      </ResponsiveContainer>
      
      <div className="chart-info">
        <p className="data-points">
          Displaying {chartData.length} years of trend data
        </p>
      </div>
    </div>
  );
};

export default StatisticsLineChart;
