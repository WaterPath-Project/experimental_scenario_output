import React, { useState, useEffect } from 'react';
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer
} from 'recharts';
import { format } from 'd3-format';
import {
  loadData,
  processDataForSSPTrends,
  formatNumber
} from '../utils/dataProcessing';

const StatisticsLineChart = ({ filters = {} }) => {
  const [trendData, setTrendData] = useState(null);
  const [chartData, setChartData] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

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
        console.log('StatisticsLineChart: Loading emissions data for trends...');
        const emissionsData = await loadData();
        console.log('StatisticsLineChart: Data loaded:', emissionsData.length, 'records');
        
        // Process data for SSP trends
        const trends = processDataForSSPTrends(emissionsData, filters);
        console.log('StatisticsLineChart: Processed trends:', trends);
        setTrendData(trends);
        
        // Create chart data
        const chartData = createChartData(trends);
        setChartData(chartData);
      } catch (err) {
        const errorMsg = `Failed to load emissions data for trends: ${err.message}`;
        setError(errorMsg);
        console.error('StatisticsLineChart: Error loading data:', err);
      } finally {
        setLoading(false);
      }
    };

    loadDataAsync();
  }, [filters]);

  // Create chart data from trend data
  const createChartData = (trends) => {
    if (!trends || !trends.baseline || !trends.sspTrends) return [];
    
    // Create a map to store all years and their data
    const yearMap = new Map();
    
    // Add baseline data
    trends.baseline.forEach(item => {
      const totalConcentration = (item.seweredSystems || 0) + (item.nonSeweredSystems || 0) + (item.livestock || 0);
      yearMap.set(item.year, {
        year: item.year,
        baseline: totalConcentration
      });
    });
    
    // Add SSP trend data (averaged across models)
    Object.keys(trends.sspTrends).forEach(sspKey => {
      const [scenario, rcp] = sspKey.split('_');
      const trendName = `${scenario.toUpperCase()}-${rcp.toUpperCase()}`;
      
      trends.sspTrends[sspKey].forEach(item => {
        const totalConcentration = (item.seweredSystems || 0) + (item.nonSeweredSystems || 0) + (item.livestock || 0);
        
        if (!yearMap.has(item.year)) {
          yearMap.set(item.year, { year: item.year });
        }
        
        const yearData = yearMap.get(item.year);
        yearData[trendName] = totalConcentration;
        yearData[`${trendName}_models`] = item.models; // Store model names for legend
      });
    });
    
    // Add individual model data (for background lines)
    Object.keys(trends.individualModels).forEach(modelKey => {
      const [scenario, rcp, model] = modelKey.split('_');
      const modelName = `${scenario.toUpperCase()}-${rcp.toUpperCase()}-${model}`;
      
      trends.individualModels[modelKey].forEach(item => {
        const totalConcentration = (item.seweredSystems || 0) + (item.nonSeweredSystems || 0) + (item.livestock || 0);
        
        if (!yearMap.has(item.year)) {
          yearMap.set(item.year, { year: item.year });
        }
        
        const yearData = yearMap.get(item.year);
        yearData[`individual_${modelName}`] = totalConcentration;
      });
    });
    
    // Convert to array and sort by year
    return Array.from(yearMap.values()).sort((a, b) => a.year - b.year);
  };

  // Get unique data keys for rendering
  const getDataKeys = () => {
    if (chartData.length === 0) return { mainTrends: [], individualModels: [], baseline: 'baseline' };
    
    const allKeys = Object.keys(chartData[0]).filter(key => key !== 'year');
    const mainTrends = allKeys.filter(key => !key.includes('individual') && !key.includes('_models') && key !== 'baseline');
    const individualModels = allKeys.filter(key => key.includes('individual_'));
    
    return { mainTrends, individualModels, baseline: 'baseline' };
  };

  const { mainTrends, individualModels, baseline } = getDataKeys();

  // Custom legend formatter
  const formatLegendValue = (dataKey) => {
    if (dataKey === 'baseline') return 'Baseline (2010)';
    if (dataKey.includes('individual_')) return null; // Don't show individual models in legend
    
    // For main trends, show scenario with models in parentheses
    if (chartData.length > 0) {
      const modelsKey = `${dataKey}_models`;
      const models = chartData.find(d => d[modelsKey])?.[modelsKey];
      if (models && models.length > 0) {
        return `${dataKey} (${models.join(', ')})`;
      }
    }
    
    return dataKey;
  };

  // Custom tooltip formatter
  const CustomTooltip = ({ active, payload, label }) => {
    if (active && payload && payload.length) {
      return (
        <div className="chart-tooltip">
          <p className="tooltip-label">{`Year: ${label}`}</p>
          {payload.map((entry, index) => {
            const isMainTrend = !entry.dataKey.includes('individual');
            return (
              <p key={index} style={{ 
                color: entry.color,
                fontWeight: isMainTrend ? 'bold' : 'normal',
                opacity: isMainTrend ? 1 : 0.7
              }}>
                {`${formatLegendValue(entry.dataKey) || entry.dataKey}: ${formatNumber(entry.value)}`}
              </p>
            );
          })}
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
      </div>
      
      <ResponsiveContainer width="100%" height={500}>
        <LineChart
          data={chartData}
          margin={{
            top: 20,
            right: 30,
            left: 20,
            bottom: 5,
          }}
        >
          <CartesianGrid strokeDasharray="3 3" horizontal={false} />
          
          <XAxis 
            dataKey="year" 
            fontSize={12}
            tickFormatter={(year) => year.toString()}
            tick={{ fill: '#0b4159' }}
            axisLine={{ stroke: '#0b4159' }}
            tickLine={{ stroke: '#0b4159' }}
          />
          
          <YAxis 
            tickFormatter={formatNumber}
            fontSize={12}
            tick={{ fill: '#0b4159' }}
            axisLine={{ stroke: '#0b4159' }}
            tickLine={{ stroke: '#0b4159' }}
          />
          
          <Tooltip content={<CustomTooltip />} />
          
          <Legend 
            formatter={formatLegendValue}
            wrapperStyle={{
              paddingTop: '20px',
              fontSize: '14px',
              fontWeight: 'bold'
            }}
          />
          
          {/* Baseline line */}
          <Line
            type="monotone"
            dataKey={baseline}
            stroke={sspColors.baseline}
            strokeWidth={2}
            strokeDasharray="5 5"
            strokeOpacity={0.7}
            dot={{ fill: sspColors.baseline, strokeWidth: 0, r: 4 }}
            name="Baseline (2010)"
          />
          
          {/* Individual model lines (background, more transparent) */}
          {individualModels.map((modelKey, index) => {
            const scenario = modelKey.replace('individual_', '').split('-')[0].toLowerCase();
            const color = sspColors[scenario] || '#999999';
            
            return (
              <Line
                key={modelKey}
                type="monotone"
                dataKey={modelKey}
                stroke={color}
                strokeWidth={1}
                strokeOpacity={0.3}
                dot={false}
                name={null} // Don't show in legend
                legendType="none"
              />
            );
          })}
          
          {/* Main SSP trend lines (prominent) */}
          {mainTrends.map((trendKey, index) => {
            const scenario = trendKey.split('-')[0].toLowerCase();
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
              />
            );
          })}
        </LineChart>
      </ResponsiveContainer>
      
      <div className="chart-info">
        <p className="data-points">
          Displaying {chartData.length} years of trend data
          {trendData && trendData.baseline && trendData.baseline.length > 0 && trendData.baseline[0].areaCount && (
            <span> • {trendData.baseline[0].areaCount} areas</span>
          )}
        </p>
      </div>
    </div>
  );
};

export default StatisticsLineChart;
