import React from 'react';
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer
} from 'recharts';
import { formatNumber, getColorScheme } from '../utils/dataProcessing';

const EmissionsChart = ({ data, title = "ROTAVIRUS CONCENTRATIONS" }) => {
  const colors = getColorScheme();
  
  // Custom tooltip formatter
  const CustomTooltip = ({ active, payload, label }) => {
    if (active && payload && payload.length) {
      const totalEmissions = payload.reduce((sum, entry) => sum + entry.value, 0);
      const areaCount = payload[0]?.payload?.areaCount;
      
      return (
        <div className="chart-tooltip">
          <p className="tooltip-label">{`Year: ${label}`}</p>
          {payload.map((entry, index) => (
            <p key={index} style={{ color: entry.color }}>
              {`${formatLegendValue(entry.dataKey)}: ${formatNumber(entry.value)}`}
            </p>
          ))}
          <hr style={{ margin: '0.5rem 0', opacity: 0.3 }} />
          <p className="tooltip-total">
            <strong>Total: {formatNumber(totalEmissions)}</strong>
          </p>
          {areaCount && (
            <p className="tooltip-areas">
              Aggregated from {areaCount} areas
            </p>
          )}
        </div>
      );
    }
    return null;
  };
  
  // Custom legend formatter
  const formatLegendValue = (dataKey) => {
    const labels = {
      seweredSystems: 'SEWERED SYSTEMS',
      nonSeweredSystems: 'NON-SEWERED SYSTEMS',
      livestock: 'LIVESTOCK'
    };
    return labels[dataKey] || dataKey;
  };
  
  // Calculate total concentrations across all data points
  const totalConcentrations = data.reduce((sum, point) => {
    return sum + (point.seweredSystems || 0) + (point.nonSeweredSystems || 0) + (point.livestock || 0);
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
        <AreaChart
          data={data}
          margin={{
            top: 20,
            right: 30,
            left: 20,
            bottom: 5,
          }}
        >
          <defs>
            <linearGradient id="seweredGradient" x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor={colors.seweredSystems} stopOpacity={0.9}/>
              <stop offset="95%" stopColor={colors.seweredSystems} stopOpacity={0.6}/>
            </linearGradient>
            <linearGradient id="nonSeweredGradient" x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor={colors.nonSeweredSystems} stopOpacity={0.9}/>
              <stop offset="95%" stopColor={colors.nonSeweredSystems} stopOpacity={0.6}/>
            </linearGradient>
            <linearGradient id="livestockGradient" x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor={colors.livestock} stopOpacity={0.9}/>
              <stop offset="95%" stopColor={colors.livestock} stopOpacity={0.6}/>
            </linearGradient>
          </defs>
          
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
          
          <Area
            type="monotone"
            dataKey="seweredSystems"
            stackId="1"
            stroke="none"
            fill="url(#seweredGradient)"
            name="SEWERED SYSTEMS"
          />
          
          <Area
            type="monotone"
            dataKey="nonSeweredSystems"
            stackId="1"
            stroke="none"
            fill="url(#nonSeweredGradient)"
            name="NON-SEWERED SYSTEMS"
          />
          
          <Area
            type="monotone"
            dataKey="livestock"
            stackId="1"
            stroke="none"
            fill="url(#livestockGradient)"
            name="LIVESTOCK"
          />
          
        </AreaChart>
        </ResponsiveContainer>
      </div>
      
      <div className="chart-info">
        <p className="data-points">
          Displaying {data.length} years of data
          {data.length > 0 && data[0].areaCount && (
            <span> • {data[0].areaCount} areas</span>
          )}
        </p>
      </div>
    </div>
  );
};

export default EmissionsChart;
