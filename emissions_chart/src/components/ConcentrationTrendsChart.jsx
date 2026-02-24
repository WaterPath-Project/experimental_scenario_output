import React from 'react';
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
import { formatNumber, getColorScheme } from '../utils/dataProcessing';

const ConcentrationTrendsChart = ({ data, title = "ROTAVIRUS CONCENTRATIONS" }) => {
  const colors = getColorScheme();
  
  // Custom colors for SSP scenarios
  const sspColors = {
    'ssp1': '#2E7D32', // Dark green
    'ssp2': '#1565C0'  // Dark blue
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
                {`${entry.name}: ${formatNumber(entry.value)}`}
              </p>
            );
          })}
        </div>
      );
    }
    return null;
  };
  
  // Combine all data for the chart
  const createChartData = () => {
    if (!data || !data.baseline || !data.sspTrends) return [];
    
    // Create a map to store all years and their data
    const yearMap = new Map();
    
    // Add baseline data
    data.baseline.forEach(item => {
      const totalConcentration = (item.seweredSystems || 0) + (item.nonSeweredSystems || 0) + (item.livestock || 0);
      yearMap.set(item.year, {
        year: item.year,
        baseline: totalConcentration
      });
    });
    
    // Add SSP trend data (averaged across models)
    Object.keys(data.sspTrends).forEach(sspKey => {
      const [scenario, rcp] = sspKey.split('_');
      const trendName = `${scenario.toUpperCase()}-${rcp.toUpperCase()}`;
      
      data.sspTrends[sspKey].forEach(item => {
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
    Object.keys(data.individualModels).forEach(modelKey => {
      const [scenario, rcp, model] = modelKey.split('_');
      const modelName = `${scenario.toUpperCase()}-${rcp.toUpperCase()}-${model}`;
      
      data.individualModels[modelKey].forEach(item => {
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
  
  const chartData = createChartData();
  
  // Get unique SSP scenarios and individual models for rendering
  const getDataKeys = () => {
    if (chartData.length === 0) return { mainTrends: [], individualModels: [] };
    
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
  
  // Calculate total concentrations for display
  const totalConcentrations = chartData.reduce((sum, point) => {
    return sum + Object.keys(point).filter(key => key !== 'year' && !key.includes('_models')).reduce((pointSum, key) => {
      return pointSum + (point[key] || 0);
    }, 0);
  }, 0);

  return (
    <div className="emissions-chart-container">
      {/* Chart container with overlays */}
      <div className="chart-wrapper">
        {/* Top left title overlay */}
        <div className="chart-overlay chart-title-overlay">
          <h2 className="chart-title-inline">{title}<span>for every lt of water</span></h2>
        </div>
        
        {/* Top right total overlay */}
        <div className="chart-overlay chart-total-overlay">
          <div className="chart-total">
            <span className="total-value">{formatNumber(totalConcentrations)}</span>
            <span className="total-label">log10-transformed viral particles</span>
          </div>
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
              stroke="#666666"
              strokeWidth={2}
              strokeDasharray="5 5"
              strokeOpacity={0.7}
              dot={{ fill: '#666666', strokeWidth: 0, r: 4 }}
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
              const color = sspColors[scenario] || colors.nonSeweredSystems;
              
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
      </div>
      
      <div className="chart-info">
        <p className="data-points">
          Displaying {chartData.length} years of trend data
          {data.baseline && data.baseline.length > 0 && data.baseline[0].areaCount && (
            <span> • {data.baseline[0].areaCount} areas</span>
          )}
        </p>
      </div>
    </div>
  );
};

export default ConcentrationTrendsChart;
